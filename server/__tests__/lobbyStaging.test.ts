import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { io as connect, type Socket } from "socket.io-client";
import { createRealtimeServer, type RealtimeServerHandle } from "../realtime";
import {
  REALTIME_EVENTS,
  createClientSetupSnapshot,
  type ClientToServerEvents,
  type LobbyChatMessagePayload,
  type ServerLobbyErrorPayload,
  type ServerLobbyStatePayload,
  type ServerRoomClosedPayload,
  type ServerRoomKickedPayload,
  type ServerRoomStatePayload,
  type ServerRoomStagingStatePayload,
  type ServerToClientEvents,
} from "../events";
import { LOCAL_MAP_IDS } from "../../src/game/maps";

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

describe("lobby room staging", () => {
  it("tracks display names, lobby presence, and socket-count separation", async () => {
    const { first, second } = await createLobbyServer();

    const lobbyStatePromise = waitForLobbyState(first, (payload) =>
      payload.players.some((player) => player.displayName === "Alice") &&
      payload.players.some((player) => player.displayName.startsWith("Player ")),
    );
    first.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: " Alice " });
    second.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "   " });
    const lobbyState = await lobbyStatePromise;

    expect(lobbyState.players.length).toBeGreaterThanOrEqual(2);
    expect(lobbyState).not.toHaveProperty("connectedClients");
    expect(lobbyState.players.some((player) => player.displayName.startsWith("Player "))).toBe(true);
  });

  it("does not count diagnostic realtime sockets as lobby players", async () => {
    const { first, second, server } = await createLobbyServer();

    first.emit(REALTIME_EVENTS.CLIENT_HELLO, {
      clientVersion: "phase-2-local",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    second.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Lobby Player" });

    await waitForLobbyState(second, (payload) =>
      payload.players.some((player) => player.displayName === "Lobby Player"),
    );

    const lobbyState = server.lobby.getLobbyStateForTest();
    expect(lobbyState.players).toHaveLength(1);
    expect(lobbyState.players[0]).toMatchObject({
      clientId: second.id,
      displayName: "Lobby Player",
    });
  });

  it("does not close lobby rooms when diagnostic-only sockets disconnect", async () => {
    const { first, second, server } = await createLobbyServer();
    const roomId = await createRoom(first, "Alpha");

    second.emit(REALTIME_EVENTS.CLIENT_HELLO, {
      clientVersion: "phase-2-local",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    await nextSocketTurn();
    expect(server.lobby.getLobbyStateForTest().players).toHaveLength(1);

    second.disconnect();
    await nextSocketTurn();

    expect(server.lobby.getRoomStagingStateForTest(roomId)).toMatchObject({
      roomId,
      roomName: "Alpha",
      participants: [expect.objectContaining({ clientId: first.id })],
    });
  });

  it("broadcasts non-empty lobby chat and ignores empty lobby chat", async () => {
    const { first, second } = await createLobbyServer({
      now: () => new Date("2026-06-09T10:00:00.000Z"),
    });
    first.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Alice" });
    await waitForLobbyState(second, (payload) =>
      payload.players.some((player) => player.displayName === "Alice"),
    );

    const chatPromise = waitForEvent<LobbyChatMessagePayload>(
      second,
      REALTIME_EVENTS.SERVER_LOBBY_CHAT_MESSAGE,
    );
    first.emit(REALTIME_EVENTS.CLIENT_SEND_LOBBY_CHAT, { message: " ready? " });
    const chat = await chatPromise;

    expect(chat).toMatchObject({
      clientId: first.id,
      displayName: "Alice",
      message: "ready?",
      sentAt: "2026-06-09T10:00:00.000Z",
    });

    let emptyBroadcasted = false;
    second.once(REALTIME_EVENTS.SERVER_LOBBY_CHAT_MESSAGE, () => {
      emptyBroadcasted = true;
    });
    first.emit(REALTIME_EVENTS.CLIENT_SEND_LOBBY_CHAT, { message: "   " });
    await nextSocketTurn();
    expect(emptyBroadcasted).toBe(false);
  });

  it("creates joinable rooms, validates capacity, and starts gameplay after full ready staging", async () => {
    const { first, second, third, fourth, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "fortress-grid", [
      "training-yard",
      "crossfire",
      "fortress-grid",
      "split-field",
    ]);

    const invalidErrorPromise = waitForEvent<ServerLobbyErrorPayload>(
      first,
      REALTIME_EVENTS.SERVER_LOBBY_ERROR,
    );
    first.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Bad",
      capacity: 3,
      setup,
    });
    const invalidError = await invalidErrorPromise;
    expect(invalidError).toMatchObject({
      code: "invalid-payload",
    });
    expect(server.lobby.getLobbyStateForTest().rooms).toEqual([]);

    const hostStagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
      first,
      REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
    );
    first.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Alpha",
      capacity: 4,
      setup,
    });
    const hostStaging = await hostStagingPromise;
    const roomId = hostStaging.roomId;

    expect(hostStaging).toMatchObject({
      roomName: "Alpha",
      capacity: 4,
      hostClientId: first.id,
      selectedStartingMapId: "fortress-grid",
      status: "waiting",
    });
    expect(hostStaging.participants).toEqual([
      expect.objectContaining({
        clientId: first.id,
        hoster: true,
        ready: false,
      }),
    ]);

    for (const [index, client] of [second, third, fourth].entries()) {
      client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
      await waitForStagingState(
        first,
        (payload) => payload.roomId === roomId && payload.participants.length === index + 2,
      );
    }
    const fullRoom = server.lobby.getRoomStagingStateForTest(roomId)!;
    expect(fullRoom.status).toBe("waiting");
    expect(server.lobby.getLobbyStateForTest().rooms[0]).toMatchObject({
      roomId,
      capacity: 4,
      joinedCount: 4,
      selectedStartingMapId: "fortress-grid",
      status: "waiting",
    });

    const gameplayPromise = waitForRoomState(
      first,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );

    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    third.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const waitingAfterThreeReady = await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.readyClientIds.length === 3,
    );
    expect(waitingAfterThreeReady.status).toBe("waiting");

    fourth.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    const readyToStart = await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.status === "ready-to-start",
    );
    expect(readyToStart.readyClientIds).toHaveLength(4);
    const gameplay = await gameplayPromise;
    expect(gameplay.players.map((player) => player.clientId)).toEqual([
      first.id,
      second.id,
      third.id,
      fourth.id,
    ]);
    expect(gameplay.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(gameplay.gameState).toMatchObject({
      status: "playing",
      playerIds: ["p1", "p2", "p3", "p4"],
      matchConfig: { roundsPerMap: 3 },
      currentMapId: "fortress-grid",
      round: 1,
      mapCycle: 1,
    });
    expect(Object.keys(gameplay.gameState!.tanks)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("playing");
  });

  it("normalizes unsupported create-room selected map before lobby and staging broadcast", async () => {
    const { first, server } = await createLobbyServer();
    const unsupportedSetup = createClientSetupSnapshot(3, "unknown-map" as never, [
      "training-yard",
      "unknown-map" as never,
    ]);

    const stagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
      first,
      REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
    );
    first.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Fallback",
      capacity: 4,
      setup: unsupportedSetup,
    });
    const staging = await stagingPromise;
    const lobbyRoom = server.lobby.getLobbyStateForTest().rooms.find(
      (room) => room.roomId === staging.roomId,
    );

    expect(staging.selectedStartingMapId).toBe("training-yard");
    expect(staging.selectedStartingMapId).not.toBe("unknown-map");
    expect(lobbyRoom).toMatchObject({
      roomId: staging.roomId,
      selectedStartingMapId: "training-yard",
    });
  });

  it("broadcasts server-accepted package map selections in lobby and staging", async () => {
    const { first, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "desert-base", LOCAL_MAP_IDS);

    const stagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
      first,
      REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
    );
    first.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Package Alpha",
      capacity: 4,
      setup,
    });
    const staging = await stagingPromise;
    const lobbyRoom = server.lobby.getLobbyStateForTest().rooms.find(
      (room) => room.roomId === staging.roomId,
    );

    expect(staging.selectedStartingMapId).toBe("desert-base");
    expect(lobbyRoom).toMatchObject({
      roomId: staging.roomId,
      selectedStartingMapId: "desert-base",
    });
  });

  it("starts gameplay from at least two ready current participants without waiting for capacity", async () => {
    const { first, second, third, server, url } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const capacityFourRoomId = await createRoom(first, "Partial Four", setup, 4);

    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: capacityFourRoomId });
    await waitForCondition(() =>
      server.lobby.getRoomStagingStateForTest(capacityFourRoomId)?.readyClientIds.length === 1,
    );
    expect(server.lobby.getRoomStagingStateForTest(capacityFourRoomId)?.status).toBe("waiting");
    expect(server.rooms.getRoomStateForTest(capacityFourRoomId)).toBeNull();

    const partialFourPlayingPromise = waitForRoomState(
      first,
      (payload) =>
        payload.roomId === capacityFourRoomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.playerIds.length === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId: capacityFourRoomId });
    await waitForStagingState(
      first,
      (payload) => payload.roomId === capacityFourRoomId && payload.participants.length === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: capacityFourRoomId });
    const partialFourPlaying = await partialFourPlayingPromise;

    expect(partialFourPlaying.players.map((player) => player.playerId)).toEqual(["p1", "p2"]);
    expect(partialFourPlaying.players.map((player) => player.clientId)).toEqual([first.id, second.id]);
    expect(partialFourPlaying.gameState?.playerIds).toEqual(["p1", "p2"]);
    expect(Object.keys(partialFourPlaying.gameState!.tanks)).toEqual(["p1", "p2"]);
    expect(server.lobby.getLobbyStateForTest().rooms.find((room) => room.roomId === capacityFourRoomId)).toMatchObject({
      joinedCount: 2,
      status: "playing",
    });

    const capacityFiveRoomId = await createRoom(third, "Partial Five", setup, 5);
    const fourth = createClient(url);
    const fifth = createClient(url);
    await Promise.all([waitForConnect(fourth), waitForConnect(fifth)]);
    fourth.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId: capacityFiveRoomId });
    fifth.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId: capacityFiveRoomId });
    await waitForStagingState(
      third,
      (payload) => payload.roomId === capacityFiveRoomId && payload.participants.length === 3,
    );

    const partialFivePlayingPromise = waitForRoomState(
      third,
      (payload) =>
        payload.roomId === capacityFiveRoomId &&
        payload.roomStatus === "playing" &&
        payload.gameState?.playerIds.length === 3,
    );
    for (const client of [third, fourth, fifth]) {
      client.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: capacityFiveRoomId });
    }
    const partialFivePlaying = await partialFivePlayingPromise;
    expect(partialFivePlaying.players.map((player) => player.playerId)).toEqual(["p1", "p2", "p3"]);
    expect(partialFivePlaying.gameState?.playerIds).toEqual(["p1", "p2", "p3"]);
  });

  it("abandons playing rooms when the hoster explicitly leaves instead of closing staging", async () => {
    const { first, second, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const roomId = await createRoom(first, "Alpha", setup, 4);

    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.participants.length === 2,
    );

    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );
    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    await playingPromise;

    let closedPayload: ServerRoomClosedPayload | null = null;
    second.once(REALTIME_EVENTS.SERVER_ROOM_CLOSED, (payload) => {
      closedPayload = payload;
    });

    const abandonedPromise = waitForRoomState(
      second,
      (payload) => payload.roomId === roomId && payload.roomStatus === "abandoned",
    );
    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    const abandoned = await abandonedPromise;
    await nextSocketTurn();

    expect(closedPayload).toBeNull();
    expect(abandoned.players).toEqual([
      expect.objectContaining({ playerId: "p2", clientId: second.id, connected: true }),
    ]);
    expect(abandoned.newSessionRequest).toBeNull();
    expect(server.rooms.getRoomStateForTest(roomId)?.roomStatus).toBe("abandoned");
  });

  it("updates lobby occupancy when an active player leaves a continuing gameplay room", async () => {
    const { first, second, third, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const roomId = await createRoom(first, "Alpha", setup, 4);

    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    third.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.participants.length === 3,
    );

    const playingPromise = waitForRoomState(
      second,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );
    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    third.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    await playingPromise;

    const continuedPromise = waitForRoomState(
      second,
      (payload) =>
        payload.roomId === roomId &&
        payload.roomStatus === "playing" &&
        payload.players.every((player) => player.clientId !== first.id),
    );
    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    const continued = await continuedPromise;

    expect(continued.players.map((player) => player.clientId)).toEqual([second.id, third.id]);
    await waitForCondition(() => {
      const room = server.lobby.getLobbyStateForTest().rooms.find((candidate) => candidate.roomId === roomId);
      return room?.joinedCount === 2 && room.status === "playing";
    });
    expect(server.lobby.getLobbyStateForTest().rooms.find((room) => room.roomId === roomId)).toMatchObject({
      roomId,
      joinedCount: 2,
      status: "playing",
    });
  });

  it("removes an empty gameplay room from the lobby room list", async () => {
    const { first, second, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const roomId = await createRoom(first, "Alpha", setup, 4);

    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.participants.length === 2,
    );

    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );
    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    await playingPromise;

    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      second,
      (payload) => payload.roomId === roomId && payload.roomStatus === "abandoned",
    );
    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });

    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().rooms.every((room) => room.roomId !== roomId),
    );
    expect(server.lobby.getLobbyStateForTest().rooms).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ roomId })]),
    );
    expect(server.rooms.getRoomStateForTest(roomId)).toBeNull();
  });

  it("removes named validation residue from lobby players and room list after disconnect cleanup", async () => {
    const { first, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);

    first.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Persist A" });
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().players.some((player) => player.displayName === "Persist A"),
    );
    await createRoom(first, "Persistent Vertical 178134569453", setup, 4);
    expect(server.lobby.getLobbyStateForTest()).toMatchObject({
      players: [expect.objectContaining({ displayName: "Persist A" })],
      rooms: [expect.objectContaining({ roomName: "Persistent Vertical 178134569453" })],
    });

    first.disconnect();
    await waitForCondition(() => {
      const lobbyState = server.lobby.getLobbyStateForTest();
      return (
        lobbyState.players.every((player) => player.displayName !== "Persist A") &&
        lobbyState.rooms.every((room) => room.roomName !== "Persistent Vertical 178134569453")
      );
    });

    expect(server.lobby.getLobbyStateForTest().players).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ displayName: "Persist A" })]),
    );
    expect(server.lobby.getLobbyStateForTest().rooms).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ roomName: "Persistent Vertical 178134569453" }),
      ]),
    );
  });

  it("keeps a playing room listed while only a spectator remains and removes it after spectator exit", async () => {
    const { first, second, third, fourth, server, url } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const roomId = await createRoom(first, "Spectated", setup, 4);

    for (const client of [second, third, fourth]) {
      client.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    }
    await waitForStagingState(
      first,
      (payload) => payload.roomId === roomId && payload.participants.length === 4,
    );

    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );
    for (const client of [first, second, third, fourth]) {
      client.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    }
    await playingPromise;

    const spectator = createClient(url);
    await waitForConnect(spectator);
    const spectatorJoinedPromise = waitForRoomState(
      spectator,
      (payload) =>
        payload.roomId === roomId &&
        payload.spectators.some((candidate) => candidate.clientId === spectator.id),
    );
    spectator.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await spectatorJoinedPromise;

    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      second,
      (payload) => payload.roomId === roomId && payload.players.every((player) => player.clientId !== first.id),
    );
    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      third,
      (payload) => payload.roomId === roomId && payload.players.every((player) => player.clientId !== second.id),
    );
    third.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForRoomState(
      fourth,
      (payload) => payload.roomId === roomId && payload.roomStatus === "abandoned",
    );
    fourth.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });

    await waitForCondition(() => {
      const room = server.lobby.getLobbyStateForTest().rooms.find((candidate) => candidate.roomId === roomId);
      return room?.status === "playing";
    });
    expect(server.rooms.getRoomStateForTest(roomId)?.spectators).toEqual([
      expect.objectContaining({ clientId: spectator.id }),
    ]);

    spectator.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().rooms.every((room) => room.roomId !== roomId),
    );
    expect(server.rooms.getRoomStateForTest(roomId)).toBeNull();
  });

  it("handles hoster kick rules, non-hoster exit, hoster close, and disconnect cleanup", async () => {
    const { first, second, third, server } = await createLobbyServer();
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const roomId = await createRoom(first, "Alpha", setup);
    const threeParticipantsPromise = waitForStagingState(first, (payload) =>
      payload.roomId === roomId && payload.participants.length === 3,
    );
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    third.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await threeParticipantsPromise;

    const nonHostErrorPromise = waitForEvent<ServerLobbyErrorPayload>(
      second,
      REALTIME_EVENTS.SERVER_LOBBY_ERROR,
    );
    second.emit(REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER, {
      roomId,
      targetClientId: third.id!,
    });
    expect(await nonHostErrorPromise).toMatchObject({
      code: "not-room-hoster",
      roomId,
    });

    third.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    await waitForCondition(() =>
      Boolean(server.lobby.getRoomStagingStateForTest(roomId)?.readyClientIds.includes(third.id!)),
    );
    const readyKickErrorPromise = waitForEvent<ServerLobbyErrorPayload>(
      first,
      REALTIME_EVENTS.SERVER_LOBBY_ERROR,
    );
    first.emit(REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER, {
      roomId,
      targetClientId: third.id!,
    });
    expect(await readyKickErrorPromise).toMatchObject({
      code: "invalid-room-state",
      roomId,
    });

    const kickedPromise = waitForEvent<ServerRoomKickedPayload>(
      second,
      REALTIME_EVENTS.SERVER_ROOM_KICKED,
    );
    first.emit(REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER, {
      roomId,
      targetClientId: second.id!,
    });
    expect(await kickedPromise).toMatchObject({
      roomId,
      targetClientId: second.id,
    });
    await waitForCondition(() => server.lobby.getRoomStagingStateForTest(roomId)?.participants.length === 2);
    const afterKick = server.lobby.getRoomStagingStateForTest(roomId)!;
    expect(afterKick.participants.map((participant) => participant.clientId)).not.toContain(second.id);

    third.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForCondition(() => server.lobby.getRoomStagingStateForTest(roomId)?.participants.length === 1);
    const afterExit = server.lobby.getRoomStagingStateForTest(roomId)!;
    expect(afterExit.participants[0].clientId).toBe(first.id);
    expect(server.lobby.getLobbyStateForTest().rooms[0]).toMatchObject({
      roomId,
      joinedCount: 1,
    });

    const secondRoomId = await createRoom(first, "Beta", setup);
    const betaJoinedPromise = waitForStagingState(first, (payload) =>
      payload.roomId === secondRoomId && payload.participants.length === 2,
    );
    third.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId: secondRoomId });
    await betaJoinedPromise;
    const closedPromise = waitForEvent<ServerRoomClosedPayload>(
      third,
      REALTIME_EVENTS.SERVER_ROOM_CLOSED,
    );
    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId: secondRoomId });
    expect(await closedPromise).toMatchObject({
      roomId: secondRoomId,
      reason: "host-exit",
    });
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().rooms.every((room) => room.roomId !== secondRoomId),
    );

    const disconnectRoomId = await createRoom(third, "Gamma", setup);
    const gammaJoinedPromise = waitForStagingState(third, (payload) =>
      payload.roomId === disconnectRoomId && payload.participants.length === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId: disconnectRoomId });
    await gammaJoinedPromise;
    const disconnectedClosePromise = waitForEvent<ServerRoomClosedPayload>(
      second,
      REALTIME_EVENTS.SERVER_ROOM_CLOSED,
    );
    third.disconnect();
    expect(await disconnectedClosePromise).toMatchObject({
      roomId: disconnectRoomId,
      reason: "host-disconnect",
    });
    await waitForCondition(() => server.lobby.getRoomStagingStateForTest(disconnectRoomId) === null);
  });
});

async function createLobbyServer(options: { now?: () => Date } = {}) {
  const distDir = await createDistFixture("<main>TankWar lobby smoke</main>");
  const server = trackServer(
    createRealtimeServer({
      autoStartRoomLoop: false,
      distDir,
      roomNow: options.now,
    }),
  );
  const { url } = await server.listen({ port: 0 });
  const first = createClient(url);
  const second = createClient(url);
  const third = createClient(url);
  const fourth = createClient(url);
  await Promise.all([
    waitForConnect(first),
    waitForConnect(second),
    waitForConnect(third),
    waitForConnect(fourth),
  ]);

  return { first, second, third, fourth, server, url };
}

async function createRoom(
  client: TestClient,
  roomName: string,
  setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
  capacity = 4,
): Promise<string> {
  const stagingPromise = waitForEvent<ServerRoomStagingStatePayload>(
    client,
    REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
  );
  client.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
    roomName,
    capacity,
    setup,
  });
  return (await stagingPromise).roomId;
}

async function createDistFixture(indexHtml: string): Promise<string> {
  const distDir = await createTempDir();
  await writeFile(path.join(distDir, "index.html"), indexHtml, "utf8");
  return distDir;
}

async function createTempDir(): Promise<string> {
  const tempPath = await mkdtemp(path.join(tmpdir(), "tankwar-lobby-"));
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

function waitForLobbyState(
  client: TestClient,
  predicate: (payload: ServerLobbyStatePayload) => boolean,
): Promise<ServerLobbyStatePayload> {
  return new Promise((resolve) => {
    client.on(REALTIME_EVENTS.SERVER_LOBBY_STATE, (payload) => {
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

async function waitForCondition(predicate: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function nextSocketTurn(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
