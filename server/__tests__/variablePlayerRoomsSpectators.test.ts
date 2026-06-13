import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { io as connect, type Socket } from "socket.io-client";
import { createRealtimeServer, type RealtimeServerHandle } from "../realtime";
import { FileMatchRecordRepository } from "../matchRecords";
import { getPlayerIdsForCapacity } from "../../src/game/constants";
import { enterMapVote, startConfiguredMatch } from "../../src/game/match";
import { LOCAL_MAP_IDS } from "../../src/game/maps";
import {
  REALTIME_EVENTS,
  createClientSetupSnapshot,
  type ClientToServerEvents,
  type ServerMatchEndedPayload,
  type ServerRoomErrorPayload,
  type ServerRoomJoinedPayload,
  type ServerRoomStatePayload,
  type ServerRoomStagingStatePayload,
  type ServerToClientEvents,
} from "../events";
import type { PlayerId } from "../../src/game/types";

type TestClient = Socket<ServerToClientEvents, ClientToServerEvents>;

const tempPaths: string[] = [];
const servers: RealtimeServerHandle[] = [];
const clients: TestClient[] = [];

afterEach(async () => {
  for (const client of clients.splice(0)) {
    client.disconnect();
  }

  for (const server of servers.splice(0)) {
    await server.close();
  }

  for (const tempPath of tempPaths.splice(0)) {
    await rm(tempPath, { force: true, recursive: true });
  }
});

describe("variable-player rooms and spectators", () => {
  it("reserves pending player slots for late joiners until capacity is filled", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);

    const carolJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const carolStatePromise = waitForRoomState(
      carol,
      (payload) =>
        payload.roomId === roomId &&
        payload.pendingPlayers.some((pendingPlayer) => pendingPlayer.clientId === carol.id),
    );
    carol.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    const carolJoined = await carolJoinedPromise;
    const carolState = await carolStatePromise;

    expect(carolJoined).toMatchObject({
      roomId,
      clientId: carol.id,
      role: "pending-player",
      playerId: null,
      reservedPlayerId: "p3",
      roomStatus: "playing",
    });
    expect(carolState.players.map((player) => player.playerId)).toEqual(["p1", "p2"]);
    expect(carolState.pendingPlayers).toEqual([
      expect.objectContaining({
        clientId: carol.id,
        connected: true,
        reservedPlayerId: "p3",
      }),
    ]);
    expect(carolState.spectators).toEqual([]);

    const danaJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      dana,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const danaStatePromise = waitForRoomState(
      dana,
      (payload) =>
        payload.roomId === roomId &&
        payload.pendingPlayers.some((pendingPlayer) => pendingPlayer.clientId === dana.id),
    );
    dana.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    const danaJoined = await danaJoinedPromise;
    const danaState = await danaStatePromise;

    expect(danaJoined).toMatchObject({
      roomId,
      clientId: dana.id,
      role: "pending-player",
      playerId: null,
      reservedPlayerId: "p4",
      roomStatus: "playing",
    });
    expect(danaState.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId)).toEqual([
      "p3",
      "p4",
    ]);
    expect(danaState.gameState?.playerIds).toEqual(["p1", "p2"]);

    const eveJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      eve,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const eveStatePromise = waitForRoomState(
      eve,
      (payload) =>
        payload.roomId === roomId &&
        payload.spectators.some((spectator) => spectator.clientId === eve.id),
    );
    eve.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    const eveJoined = await eveJoinedPromise;
    const eveState = await eveStatePromise;

    expect(eveJoined).toMatchObject({
      roomId,
      clientId: eve.id,
      role: "spectator",
      playerId: null,
      roomStatus: "playing",
    });
    expect(eveJoined).not.toHaveProperty("reservedPlayerId");
    expect(eveState.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId)).toEqual([
      "p3",
      "p4",
    ]);
    expect(eveState.spectators).toEqual([
      expect.objectContaining({
        clientId: eve.id,
        connected: true,
      }),
    ]);
    expect(server.rooms.getRoomStateForTest(roomId)?.gameState?.playerIds).toEqual(["p1", "p2"]);
  });

  it("rejects pending and spectator commands without mutating authoritative state", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");
    await joinLateClientAsSpectator(eve, roomId);

    const beforeCommands = server.rooms.getRoomStateForTest(roomId)!;
    const beforeGameState = beforeCommands.gameState;

    const pendingInputErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    carol.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId,
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: false,
        turnRight: false,
        fire: true,
      },
      sequence: 1,
      sentAt: "2026-06-08T10:00:00.000Z",
    });
    expect(await pendingInputErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    const spectatorInputErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      eve,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    eve.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId,
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: true,
        turnRight: false,
        fire: true,
      },
      sequence: 1,
      sentAt: "2026-06-08T10:00:01.000Z",
    });
    expect(await spectatorInputErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    const pendingReadyErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    carol.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    expect(await pendingReadyErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    const spectatorVoteErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      eve,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    eve.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId, mapId: "crossfire" });
    expect(await spectatorVoteErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    server.rooms.tickRoom(roomId, 16);
    const afterCommands = server.rooms.getRoomStateForTest(roomId)!;
    expect(afterCommands.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId)).toEqual([
      "p3",
      "p4",
    ]);
    expect(afterCommands.spectators).toEqual([
      expect.objectContaining({ clientId: eve.id, connected: true }),
    ]);
    expect(afterCommands.readyPlayerIds).toEqual([]);
    expect(afterCommands.gameState?.playerIds).toEqual(["p1", "p2"]);
    expect(afterCommands.gameState?.tanks).not.toHaveProperty("p3");
    expect(afterCommands.gameState?.projectiles.some((projectile) => projectile.ownerId === "p3")).toBe(
      false,
    );
    expect(afterCommands.gameState?.scores).toEqual(beforeGameState?.scores);
  });

  it("restarts the same room only after active-player new-session consensus", async () => {
    const { sockets, server } = await createSocketServer(2);
    const [host, second] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    const progressedState = startConfiguredMatch(3, "training-yard", ["p1", "p2"]);
    progressedState.round = 2;
    progressedState.scores.p1 = 2;
    server.rooms.setRoomGameStateForTest(roomId, progressedState);
    const beforeRequest = server.rooms.getRoomStateForTest(roomId)!;

    const requestStatePromise = waitForRoomState(
      second,
      (payload) =>
        payload.roomId === roomId &&
        payload.newSessionRequest?.agreedPlayerIds.includes("p1") === true,
    );
    host.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, { roomId });
    const requestState = await requestStatePromise;

    expect(requestState.roomId).toBe(roomId);
    expect(requestState.gameState).toEqual(beforeRequest.gameState);
    expect(requestState.players.map((player) => player.playerId)).toEqual(["p1", "p2"]);
    expect(requestState.newSessionRequest).toMatchObject({
      requestedByPlayerId: "p1",
      requestedByClientId: host.id,
      requiredPlayerIds: ["p1", "p2"],
      agreedPlayerIds: ["p1"],
    });

    const restartedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.newSessionRequest === null &&
        payload.gameState?.round === 1 &&
        payload.gameState.scores.p1 === 0,
    );
    second.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, { roomId });
    const restarted = await restartedPromise;

    expect(restarted.roomId).toBe(roomId);
    expect(restarted.roomStatus).toBe("playing");
    expect(restarted.players.map((player) => player.clientId)).toEqual([host.id, second.id]);
    expect(restarted.pendingPlayers).toEqual([]);
    expect(restarted.gameState).toMatchObject({
      status: "playing",
      round: 1,
      mapCycle: 1,
      currentMapId: "training-yard",
      scores: { p1: 0, p2: 0 },
      playerIds: ["p1", "p2"],
      projectiles: [],
    });
    expect(restarted.readyPlayerIds).toEqual([]);
  });

  it("requires every request-time active player before new-session restart", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    const progressedState = startConfiguredMatch(3, "training-yard", ["p1", "p2", "p3"]);
    progressedState.round = 2;
    progressedState.scores.p2 = 1;
    server.rooms.setRoomGameStateForTest(roomId, progressedState);

    const requestPromise = waitForRoomState(
      host,
      (payload) => payload.roomId === roomId && payload.newSessionRequest !== null,
    );
    host.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, { roomId });
    const requested = await requestPromise;
    expect(requested.newSessionRequest).toMatchObject({
      requiredPlayerIds: ["p1", "p2", "p3"],
      agreedPlayerIds: ["p1"],
    });

    const secondAgreePromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.newSessionRequest?.agreedPlayerIds.includes("p2") === true,
    );
    second.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, { roomId });
    const secondAgreed = await secondAgreePromise;
    expect(secondAgreed.gameState?.scores.p2).toBe(1);
    expect(secondAgreed.newSessionRequest).toMatchObject({
      requiredPlayerIds: ["p1", "p2", "p3"],
      agreedPlayerIds: ["p1", "p2"],
    });

    const restartedPromise = waitForRoomState(
      third,
      (payload) =>
        payload.roomId === roomId &&
        payload.newSessionRequest === null &&
        payload.gameState?.scores.p2 === 0,
    );
    third.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, { roomId });
    const restarted = await restartedPromise;
    expect(restarted.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3"]);
    expect(restarted.gameState?.playerIds).toEqual(["p1", "p2", "p3"]);
  });

  it("promotes pending players when new-session consensus restarts a room", async () => {
    const { sockets } = await createSocketServer(3);
    const [host, second, carol] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");

    host.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, { roomId });
    await waitForRoomState(
      host,
      (payload) => payload.roomId === roomId && payload.newSessionRequest !== null,
    );

    const carolPromotedPromise = waitForEvent<ServerRoomJoinedPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const restartedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.newSessionRequest === null &&
        payload.players.some((player) => player.playerId === "p3"),
    );
    second.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, { roomId });
    const [carolPromoted, restarted] = await Promise.all([
      carolPromotedPromise,
      restartedPromise,
    ]);

    expect(carolPromoted).toMatchObject({
      roomId,
      clientId: carol.id,
      role: "player",
      playerId: "p3",
    });
    expect(restarted.pendingPlayers).toEqual([]);
    expect(restarted.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3"]);
    expect(restarted.gameState).toMatchObject({
      status: "playing",
      round: 1,
      scores: { p1: 0, p2: 0, p3: 0 },
      playerIds: ["p1", "p2", "p3"],
    });
  });

  it("rejects pending-player and spectator new-session consensus commands", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");
    await joinLateClientAsSpectator(eve, roomId);
    const beforeCommands = server.rooms.getRoomStateForTest(roomId)!;

    const pendingRequestErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    carol.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, { roomId });
    expect(await pendingRequestErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    const spectatorAgreeErrorPromise = waitForEvent<ServerRoomErrorPayload>(
      eve,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    eve.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, { roomId });
    expect(await spectatorAgreeErrorPromise).toMatchObject({
      roomId,
      code: "not-in-room",
    });

    const afterCommands = server.rooms.getRoomStateForTest(roomId)!;
    expect(afterCommands.newSessionRequest).toBeNull();
    expect(afterCommands.gameState).toEqual(beforeCommands.gameState);
    expect(afterCommands.readyPlayerIds).toEqual(beforeCommands.readyPlayerIds);
    expect(afterCommands.pendingPlayers).toEqual(beforeCommands.pendingPlayers);
    expect(afterCommands.spectators).toEqual(beforeCommands.spectators);
  });

  it("promotes pending players at the next same-map round boundary", async () => {
    const { sockets, server } = await createSocketServer(4);
    const [host, second, carol, dana] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");

    const roundOver = startConfiguredMatch(3, "training-yard", ["p1", "p2"]);
    roundOver.status = "round-over";
    roundOver.round = 1;
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    server.rooms.setRoomGameStateForTest(roomId, roundOver);

    const oneReadyPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "round-over" &&
        payload.readyPlayerIds.includes("p1"),
    );
    host.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const oneReady = await oneReadyPromise;
    expect(oneReady.readyPlayerIds).toEqual(["p1"]);
    expect(oneReady.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId)).toEqual([
      "p3",
      "p4",
    ]);
    expect(oneReady.gameState?.playerIds).toEqual(["p1", "p2"]);

    const carolPromotedPromise = waitForEvent<ServerRoomJoinedPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const danaPromotedPromise = waitForEvent<ServerRoomJoinedPayload>(
      dana,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const nextRoundPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.round === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const [carolPromoted, danaPromoted, nextRound] = await Promise.all([
      carolPromotedPromise,
      danaPromotedPromise,
      nextRoundPromise,
    ]);

    expect(carolPromoted).toMatchObject({
      roomId,
      clientId: carol.id,
      role: "player",
      playerId: "p3",
    });
    expect(danaPromoted).toMatchObject({
      roomId,
      clientId: dana.id,
      role: "player",
      playerId: "p4",
    });
    expect(nextRound.pendingPlayers).toEqual([]);
    expect(nextRound.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(nextRound.players.map((player) => player.clientId)).toEqual([
      host.id,
      second.id,
      carol.id,
      dana.id,
    ]);
    expect(nextRound.gameState).toMatchObject({
      status: "playing",
      round: 2,
      mapCycle: 1,
      currentMapId: "training-yard",
      scores: { p1: 1, p2: 0, p3: 0, p4: 0 },
      playerIds: ["p1", "p2", "p3", "p4"],
      projectiles: [],
    });
  });

  it("promotes pending players at the next map-cycle boundary", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, carol] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");

    const tiedFinalRound = startConfiguredMatch(3, "training-yard", ["p1", "p2"]);
    tiedFinalRound.status = "round-over";
    tiedFinalRound.round = 3;
    tiedFinalRound.roundWinnerId = "p1";
    tiedFinalRound.scores = { p1: 1, p2: 1 };
    server.rooms.setRoomGameStateForTest(roomId, enterMapVote(tiedFinalRound));

    const firstVotePromise = waitForRoomState(
      host,
      (payload) => payload.roomId === roomId && Boolean(payload.gameState?.mapVote?.votes.p1),
    );
    host.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId, mapId: "crossfire" });
    const firstVote = await firstVotePromise;
    expect(firstVote.roomStatus).toBe("map-vote");
    expect(firstVote.gameState?.mapVote?.requiredVoterIds).toEqual(["p1", "p2"]);
    expect(firstVote.gameState?.playerIds).toEqual(["p1", "p2"]);

    const carolPromotedPromise = waitForEvent<ServerRoomJoinedPayload>(
      carol,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const nextCyclePromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.mapCycle === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId, mapId: "crossfire" });
    const [carolPromoted, nextCycle] = await Promise.all([carolPromotedPromise, nextCyclePromise]);

    expect(carolPromoted).toMatchObject({
      roomId,
      clientId: carol.id,
      role: "player",
      playerId: "p3",
    });
    expect(nextCycle.pendingPlayers).toEqual([]);
    expect(nextCycle.gameState).toMatchObject({
      status: "playing",
      round: 1,
      mapCycle: 2,
      currentMapId: "crossfire",
      scores: { p1: 1, p2: 1, p3: 0 },
      playerIds: ["p1", "p2", "p3"],
      projectiles: [],
    });
  });

  it("excludes unpromoted pending players from match-ended results", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4, "split-field");
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");
    await joinLateClientAsSpectator(eve, roomId);

    server.rooms.setRoomGameStateForTest(
      roomId,
      createFinalHitState("p1", { p1: 1, p2: 0 }, 3, "split-field"),
    );

    const pendingEndedPromise = waitForEvent<ServerMatchEndedPayload>(
      carol,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    const spectatorEndedPromise = waitForEvent<ServerMatchEndedPayload>(
      eve,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    server.rooms.tickRoom(roomId, 16);
    const [pendingEnded, spectatorEnded] = await Promise.all([
      pendingEndedPromise,
      spectatorEndedPromise,
    ]);

    expect(spectatorEnded).toEqual(pendingEnded);
    expect(pendingEnded).toMatchObject({
      roomId,
      winnerPlayerId: "p1",
      winnerClientId: host.id,
      finalScores: {
        p1: 2,
        p2: 0,
      },
      participants: [
        expect.objectContaining({ playerId: "p1", clientId: host.id, score: 2, placement: 1 }),
        expect.objectContaining({ playerId: "p2", clientId: second.id, score: 0, placement: 2 }),
      ],
      roundsPerMap: 3,
      endingMapId: "split-field",
      mapCycle: 1,
    });
    expect(pendingEnded.participants.map((participant) => participant.playerId)).toEqual(["p1", "p2"]);
    expect(pendingEnded.finalScores).not.toHaveProperty("p3");
    expect(pendingEnded.finalScores).not.toHaveProperty("p4");
    expect(server.rooms.getRoomStateForTest(roomId)).toMatchObject({
      roomStatus: "ended",
      pendingPlayers: [
        expect.objectContaining({ clientId: carol.id, reservedPlayerId: "p3" }),
        expect.objectContaining({ clientId: dana.id, reservedPlayerId: "p4" }),
      ],
    });
  });

  it("releases a pending reservation on disconnect without abandoning active gameplay", async () => {
    const { sockets, server } = await createSocketServer(4);
    const [host, second, carol, dana] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    const beforeDisconnect = server.rooms.getRoomStateForTest(roomId)!.gameState;
    const carolId = carol.id;

    const pendingRemovedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.pendingPlayers.every((pendingPlayer) => pendingPlayer.clientId !== carolId),
    );
    carol.disconnect();
    const pendingRemoved = await pendingRemovedPromise;

    expect(pendingRemoved.pendingPlayers).toEqual([]);
    expect(pendingRemoved.gameState).toEqual(beforeDisconnect);
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("playing");

    const danaJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      dana,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    dana.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    expect(await danaJoinedPromise).toMatchObject({
      roomId,
      clientId: dana.id,
      role: "pending-player",
      playerId: null,
      reservedPlayerId: "p3",
    });
  });

  it("removes spectator records on disconnect without changing active or pending state", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");
    await joinLateClientAsSpectator(eve, roomId);
    const beforeDisconnect = server.rooms.getRoomStateForTest(roomId)!;
    const eveId = eve.id;

    const spectatorRemovedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.spectators.every((spectator) => spectator.clientId !== eveId),
    );
    eve.disconnect();
    const spectatorRemoved = await spectatorRemovedPromise;

    expect(spectatorRemoved.players).toEqual(beforeDisconnect.players);
    expect(spectatorRemoved.pendingPlayers).toEqual(beforeDisconnect.pendingPlayers);
    expect(spectatorRemoved.gameState).toEqual(beforeDisconnect.gameState);
    expect(spectatorRemoved.spectators).toEqual([]);
  });

  it("continues a playing room when an active player disconnects and at least two active players remain", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    const secondId = second.id;

    const continuedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.players.every((player) => player.clientId !== secondId),
    );
    second.disconnect();
    const continued = await continuedPromise;

    expect(continued.roomStatus).toBe("playing");
    expect(continued.players.map((player) => player.playerId)).toEqual(["p1", "p3"]);
    expect(continued.players.map((player) => player.clientId)).toEqual([host.id, third.id]);
    expect(continued.gameState?.playerIds).toEqual(["p1", "p3"]);
    expect(continued.gameState?.tanks).not.toHaveProperty("p2");
    expect(continued.newSessionRequest).toBeNull();

    server.rooms.tickRoom(roomId, 16);
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("playing");
  });

  it("abandons a playing room when an active player disconnect leaves fewer than two active players", async () => {
    const { sockets, server } = await createSocketServer(2);
    const [host, second] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    const hostId = host.id;

    const abandonedPromise = waitForRoomState(
      second,
      (payload) => payload.roomId === roomId && payload.players.every((player) => player.clientId !== hostId),
    );
    host.disconnect();
    const abandoned = await abandonedPromise;

    expect(abandoned.roomStatus).toBe("abandoned");
    expect(abandoned.players).toEqual([
      expect.objectContaining({ playerId: "p2", clientId: second.id, connected: true }),
    ]);
    expect(abandoned.gameState?.playerIds).toEqual(["p2"]);
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("abandoned");
  });

  it("handles duplicate active leave and disconnect cleanup without removing remaining players", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    const secondId = second.id;

    const continuedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.players.every((player) => player.clientId !== secondId),
    );
    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await continuedPromise;
    second.disconnect();
    await nextSocketTurn();

    const state = server.rooms.getRoomStateForTest(roomId);
    expect(state?.roomStatus).toBe("playing");
    expect(state?.players.map((player) => player.playerId)).toEqual(["p1", "p3"]);
    expect(state?.players.map((player) => player.clientId)).toEqual([host.id, third.id]);
  });

  it("recalculates round ready requirements after an active player leaves", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    const roundOver = startConfiguredMatch(3, "training-yard", ["p1", "p2", "p3"]);
    roundOver.status = "round-over";
    roundOver.round = 1;
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    server.rooms.setRoomGameStateForTest(roomId, roundOver);

    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "round-over" &&
        payload.players.every((player) => player.clientId !== second.id),
    );

    const oneReadyPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "round-over" &&
        payload.readyPlayerIds.includes("p1"),
    );
    host.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const oneReady = await oneReadyPromise;
    expect(oneReady.readyPlayerIds).toEqual(["p1"]);

    const nextRoundPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.round === 2,
    );
    third.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const nextRound = await nextRoundPromise;
    expect(nextRound.players.map((player) => player.playerId)).toEqual(["p1", "p3"]);
    expect(nextRound.gameState?.playerIds).toEqual(["p1", "p3"]);
  });

  it("recalculates map vote requirements after an active player leaves", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    const tiedFinalRound = startConfiguredMatch(3, "training-yard", ["p1", "p2", "p3"]);
    tiedFinalRound.status = "round-over";
    tiedFinalRound.round = 3;
    tiedFinalRound.roundWinnerId = "p1";
    tiedFinalRound.scores = { p1: 1, p2: 1, p3: 0 };
    server.rooms.setRoomGameStateForTest(roomId, enterMapVote(tiedFinalRound));

    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    const afterLeave = await waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "map-vote" &&
        payload.players.every((player) => player.clientId !== second.id),
    );
    expect(afterLeave.gameState?.mapVote?.requiredVoterIds).toEqual(["p1", "p3"]);

    const firstVotePromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "map-vote" &&
        payload.gameState?.mapVote?.votes.p1 === "crossfire",
    );
    host.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId, mapId: "crossfire" });
    expect((await firstVotePromise).gameState?.mapVote?.requiredVoterIds).toEqual(["p1", "p3"]);

    const nextCyclePromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.mapCycle === 2,
    );
    third.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId, mapId: "crossfire" });
    const nextCycle = await nextCyclePromise;
    expect(nextCycle.gameState?.playerIds).toEqual(["p1", "p3"]);
  });

  it("excludes departed active players from later match-ended results", async () => {
    const { sockets, server } = await createSocketServer(3);
    const [host, second, third] = sockets;
    const roomId = await createPartialGameplayRoom([host, second, third], 4);
    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.players.every((player) => player.clientId !== second.id),
    );

    const finalRound = startConfiguredMatch(3, "training-yard", ["p1", "p3"]);
    finalRound.round = 3;
    finalRound.scores.p1 = 1;
    finalRound.scores.p3 = 0;
    delete (finalRound.scores as Partial<Record<PlayerId, number>>).p2;
    finalRound.projectiles = [
      {
        projectileId: "p1-final",
        ownerId: "p1",
        position: { ...finalRound.tanks.p3!.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];
    server.rooms.setRoomGameStateForTest(roomId, finalRound);

    const endedPromise = waitForEvent<ServerMatchEndedPayload>(
      third,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    server.rooms.tickRoom(roomId, 16);
    const ended = await endedPromise;

    expect(ended.participants.map((participant) => participant.playerId)).toEqual(["p1", "p3"]);
    expect(ended.finalScores).toEqual({ p1: 2, p3: 0 });
    expect(ended.finalScores).not.toHaveProperty("p2");
    expect(ended.participants.every((participant) => participant.clientId !== second.id)).toBe(true);
  });

  it("removes pending and spectator records on explicit leave without changing active gameplay", async () => {
    const { sockets, server } = await createSocketServer(5);
    const [host, second, carol, dana, eve] = sockets;
    const roomId = await createPartialGameplayRoom([host, second], 4);
    await joinLateClientAsPending(carol, roomId, "p3");
    await joinLateClientAsPending(dana, roomId, "p4");
    await joinLateClientAsSpectator(eve, roomId);
    const beforeLeave = server.rooms.getRoomStateForTest(roomId)!;

    const pendingRemovedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.pendingPlayers.every((pendingPlayer) => pendingPlayer.clientId !== carol.id),
    );
    carol.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    const pendingRemoved = await pendingRemovedPromise;

    expect(pendingRemoved.roomStatus).toBe("playing");
    expect(pendingRemoved.players).toEqual(beforeLeave.players);
    expect(pendingRemoved.pendingPlayers).toEqual([
      expect.objectContaining({ clientId: dana.id, reservedPlayerId: "p4" }),
    ]);
    expect(pendingRemoved.spectators).toEqual(beforeLeave.spectators);
    expect(pendingRemoved.gameState).toEqual(beforeLeave.gameState);
    expect(pendingRemoved.readyPlayerIds).toEqual(beforeLeave.readyPlayerIds);

    const spectatorRemovedPromise = waitForRoomState(
      host,
      (payload) =>
        payload.roomId === roomId &&
        payload.spectators.every((spectator) => spectator.clientId !== eve.id),
    );
    eve.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    const spectatorRemoved = await spectatorRemovedPromise;

    expect(spectatorRemoved.roomStatus).toBe("playing");
    expect(spectatorRemoved.players).toEqual(beforeLeave.players);
    expect(spectatorRemoved.pendingPlayers).toEqual([
      expect.objectContaining({ clientId: dana.id, reservedPlayerId: "p4" }),
    ]);
    expect(spectatorRemoved.spectators).toEqual([]);
    expect(spectatorRemoved.gameState).toEqual(beforeLeave.gameState);
    expect(spectatorRemoved.readyPlayerIds).toEqual(beforeLeave.readyPlayerIds);
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("playing");
  });

  it("lists playing rooms as spectatable and assigns late joiners to spectator role", async () => {
    const { clients: roomClients, lateClient, server } = await createSpectatorServer(5);
    const [host, second, third, fourth] = roomClients;
    const roomId = await createFourPlayerGameplayRoom([host, second, third, fourth]);

    const lobbyState = server.lobby.getLobbyStateForTest();
    expect(lobbyState.rooms).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          roomId,
          capacity: 4,
          joinedCount: 4,
          status: "playing",
        }),
      ]),
    );

    const joinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      lateClient,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const statePromise = waitForRoomState(
      lateClient,
      (payload) =>
        payload.roomId === roomId &&
        payload.spectators.some((spectator) => spectator.clientId === lateClient.id),
    );
    lateClient.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });

    const joined = await joinedPromise;
    const state = await statePromise;

    expect(joined).toMatchObject({
      roomId,
      clientId: lateClient.id,
      role: "spectator",
      playerId: null,
      roomStatus: "playing",
    });
    expect(state.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(state.players.map((player) => player.clientId)).toEqual([
      host.id,
      second.id,
      third.id,
      fourth.id,
    ]);
    expect(state.spectators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          clientId: lateClient.id,
          connected: true,
        }),
      ]),
    );
    expect(server.rooms.getRoomStateForTest(roomId)?.gameState?.playerIds).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
    ]);
  });

  it.each([4, 5, 6] as const)(
    "starts capacity-%i gameplay on an additional package map",
    async (capacity) => {
      const { sockets, server } = await createSocketServer(capacity);
      const roomId = await createGameplayRoom(sockets, capacity, "desert-base");
      const state = server.rooms.getRoomStateForTest(roomId)?.gameState;
      const expectedPlayerIds = getPlayerIdsForCapacity(capacity);

      expect(state?.currentMapId).toBe("desert-base");
      expect(state?.availableMapIds).toEqual(LOCAL_MAP_IDS);
      expect(state?.playerIds).toEqual(expectedPlayerIds);
      expect(Object.keys(state?.tanks ?? {})).toEqual(expectedPlayerIds);
      expect(Object.keys(state?.scores ?? {})).toEqual(expectedPlayerIds);
    },
  );

  it("starts capacity-six gameplay and emits ranked match results", async () => {
    const { sockets, server } = await createSocketServer(6);
    const roomId = await createGameplayRoom(sockets, 6, "desert-base");
    const state = startConfiguredMatch(3, "desert-base", getPlayerIdsForCapacity(6));
    state.round = 3;
    state.scores = {
      p1: 2,
      p2: 3,
      p3: 2,
      p4: 0,
      p5: 3,
      p6: 0,
    };
    for (const playerId of ["p1", "p2", "p3", "p4"] as PlayerId[]) {
      state.tanks[playerId]!.alive = false;
    }
    state.projectiles = [
      {
        projectileId: "p5-final",
        ownerId: "p5",
        position: { ...state.tanks.p6!.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];
    server.rooms.setRoomGameStateForTest(roomId, state);

    const endedPromise = waitForEvent<ServerMatchEndedPayload>(
      sockets[0],
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    server.rooms.tickRoom(roomId, 16);
    const ended = await endedPromise;

    expect(server.rooms.getRoomStateForTest(roomId)?.players.map((player) => player.playerId)).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
      "p5",
      "p6",
    ]);
    expect(ended).toMatchObject({
      roomId,
      winnerPlayerId: "p5",
      finalScores: {
        p1: 2,
        p2: 3,
        p3: 2,
        p4: 0,
        p5: 4,
        p6: 0,
      },
      participants: [
        expect.objectContaining({ playerId: "p5", score: 4, placement: 1 }),
        expect.objectContaining({ playerId: "p2", score: 3, placement: 2 }),
        expect.objectContaining({ playerId: "p1", score: 2, placement: 3 }),
        expect.objectContaining({ playerId: "p3", score: 2, placement: 3 }),
        expect.objectContaining({ playerId: "p4", score: 0, placement: 5 }),
        expect.objectContaining({ playerId: "p6", score: 0, placement: 5 }),
      ],
    });
    expect(ended.endingMapId).toBe("desert-base");
  });
});

async function createSpectatorServer(clientCount: number) {
  const { sockets, server } = await createSocketServer(clientCount);
  return {
    clients: sockets.slice(0, 4),
    lateClient: sockets[4],
    server,
  };
}

async function createSocketServer(clientCount: number) {
  const distDir = await createDistFixture("<main>TankWar spectator smoke</main>");
  const matchRecords = new FileMatchRecordRepository({
    filePath: path.join(await createTempDir(), "match-records.json"),
  });
  const server = trackServer(
    createRealtimeServer({
      autoStartRoomLoop: false,
      distDir,
      matchRecords,
    }),
  );
  const { url } = await server.listen({ port: 0 });
  const sockets = Array.from({ length: clientCount }, () => createClient(url));
  await Promise.all(sockets.map(waitForConnect));

  return {
    sockets,
    server,
  };
}

async function createFourPlayerGameplayRoom(clients: TestClient[]): Promise<string> {
  return createGameplayRoom(clients, 4);
}

async function joinLateClientAsPending(
  client: TestClient,
  roomId: string,
  reservedPlayerId: PlayerId,
): Promise<ServerRoomStatePayload> {
  const joinedPromise = waitForEvent<ServerRoomJoinedPayload>(
    client,
    REALTIME_EVENTS.SERVER_ROOM_JOINED,
  );
  const statePromise = waitForRoomState(
    client,
    (payload) =>
      payload.roomId === roomId &&
      payload.pendingPlayers.some((pendingPlayer) => pendingPlayer.clientId === client.id),
  );
  client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
  const joined = await joinedPromise;
  expect(joined).toMatchObject({
    roomId,
    clientId: client.id,
    role: "pending-player",
    playerId: null,
    reservedPlayerId,
  });
  return statePromise;
}

async function joinLateClientAsSpectator(
  client: TestClient,
  roomId: string,
): Promise<ServerRoomStatePayload> {
  const joinedPromise = waitForEvent<ServerRoomJoinedPayload>(
    client,
    REALTIME_EVENTS.SERVER_ROOM_JOINED,
  );
  const statePromise = waitForRoomState(
    client,
    (payload) =>
      payload.roomId === roomId &&
      payload.spectators.some((spectator) => spectator.clientId === client.id),
  );
  client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
  const joined = await joinedPromise;
  expect(joined).toMatchObject({
    roomId,
    clientId: client.id,
    role: "spectator",
    playerId: null,
  });
  expect(joined).not.toHaveProperty("reservedPlayerId");
  return statePromise;
}

async function createPartialGameplayRoom(
  clients: TestClient[],
  capacity: 4 | 5 | 6,
  selectedStartingMapId = "training-yard",
): Promise<string> {
  const [host] = clients;
  const setup = createClientSetupSnapshot(3, selectedStartingMapId, LOCAL_MAP_IDS);
  const stagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
    host,
    REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
  );
  host.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
    roomName: "Alpha",
    capacity,
    setup,
  });
  const roomId = (await stagingPromise).roomId;

  for (const [index, client] of clients.slice(1).entries()) {
    client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForStagingState(
      host,
      (payload) => payload.roomId === roomId && payload.participants.length === index + 2,
    );
  }

  const playingPromise = waitForRoomState(
    host,
    (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
  );
  for (const client of clients) {
    client.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
  }
  await playingPromise;

  return roomId;
}

async function createGameplayRoom(
  clients: TestClient[],
  capacity: 4 | 5 | 6,
  selectedStartingMapId = "training-yard",
): Promise<string> {
  const [host] = clients;
  const setup = createClientSetupSnapshot(3, selectedStartingMapId, LOCAL_MAP_IDS);
  const stagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
    host,
    REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
  );
  host.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
    roomName: "Alpha",
    capacity,
    setup,
  });
  const roomId = (await stagingPromise).roomId;

  for (const [index, client] of clients.slice(1).entries()) {
    client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForStagingState(
      host,
      (payload) => payload.roomId === roomId && payload.participants.length === index + 2,
    );
  }

  const playingPromise = waitForRoomState(
    host,
    (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
  );
  for (const client of clients) {
    client.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
  }
  await playingPromise;

  return roomId;
}

function createFinalHitState(
  shooterId: PlayerId,
  scores: Partial<Record<PlayerId, number>>,
  round: number,
  mapId = "training-yard",
): ReturnType<typeof startConfiguredMatch> {
  const state = startConfiguredMatch(3, mapId, ["p1", "p2"]);
  const targetId = shooterId === "p1" ? "p2" : "p1";
  state.round = round;
  state.scores = { ...state.scores, ...scores };
  state.projectiles = [
    {
      projectileId: `${shooterId}-final`,
      ownerId: shooterId,
      position: { ...state.tanks[targetId]!.position },
      velocity: { x: 0, y: 0 },
      active: true,
    },
  ];
  return state;
}

async function createDistFixture(indexHtml: string): Promise<string> {
  const distDir = await createTempDir();
  await writeFile(path.join(distDir, "index.html"), indexHtml, "utf8");
  return distDir;
}

async function createTempDir(): Promise<string> {
  const tempPath = await mkdtemp(path.join(tmpdir(), "tankwar-spectator-"));
  tempPaths.push(tempPath);
  return tempPath;
}

function createClient(url: string): TestClient {
  const client: TestClient = connect(url, {
    autoConnect: false,
    forceNew: true,
    transports: ["websocket"],
  });
  clients.push(client);
  return client;
}

function trackServer(server: RealtimeServerHandle): RealtimeServerHandle {
  servers.push(server);
  return server;
}

function waitForConnect(client: TestClient): Promise<void> {
  return new Promise((resolve, reject) => {
    client.once("connect", () => resolve());
    client.once("connect_error", reject);
    client.connect();
  });
}

function waitForEvent<T>(client: TestClient, eventName: keyof ServerToClientEvents): Promise<T> {
  return new Promise((resolve) => {
    client.once(eventName, (payload: unknown) => resolve(payload as T));
  });
}

function waitForRoomState(
  client: TestClient,
  predicate: (payload: ServerRoomStatePayload) => boolean,
): Promise<ServerRoomStatePayload> {
  return new Promise((resolve) => {
    client.on(REALTIME_EVENTS.SERVER_ROOM_STATE, (payload) => {
      if (predicate(payload)) {
        resolve(payload);
      }
    });
  });
}

function waitForStagingState(
  client: TestClient,
  predicate: (payload: ServerRoomStagingStatePayload) => boolean,
): Promise<ServerRoomStagingStatePayload> {
  return new Promise((resolve) => {
    client.on(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, (payload) => {
      if (predicate(payload)) {
        resolve(payload);
      }
    });
  });
}

function nextSocketTurn(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
