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
  type ServerMatchEndedPayload,
  type ServerRoomErrorPayload,
  type ServerRoomJoinedPayload,
  type ServerRoomStatePayload,
  type ServerToClientEvents,
} from "../events";
import { RoomGame } from "../gameLoop";
import { FileMatchRecordRepository, type MatchRecordRepository } from "../matchRecords";
import { enterMapVote, startConfiguredMatch } from "../../src/game/match";
import { LOCAL_MAP_IDS, getMapById } from "../../src/game/maps";
import type { GameState, PlayerId } from "../../src/game/types";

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

describe("room game loop", () => {
  it("produces equivalent states for equal deterministic ticks", () => {
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const firstGame = new RoomGame({
      roomId: "alpha",
      setup,
      now: () => new Date("2026-06-08T10:00:00.000Z"),
    });
    const secondGame = new RoomGame({
      roomId: "alpha",
      setup,
      now: () => new Date("2026-06-08T10:00:00.000Z"),
    });
    const input = {
      roomId: "alpha",
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: false,
        turnRight: false,
        fire: false,
      },
      sequence: 1,
      sentAt: "2026-06-08T10:00:00.000Z",
    };

    firstGame.start();
    secondGame.start();
    firstGame.applyInput("p1", input);
    secondGame.applyInput("p1", input);

    const firstResult = firstGame.tick(40, { p1: "socket-1", p2: "socket-2" });
    const secondResult = secondGame.tick(40, { p1: "socket-1", p2: "socket-2" });

    expect(firstResult).toEqual(secondResult);
    expect(firstGame.currentGameState).toEqual(secondGame.currentGameState);
  });

  it("assigns p1 and p2, starts the match, rejects a third client, and normalizes setup", async () => {
    const { first, second, server, url } = await createRoomServer();
    const invalidSetup = createClientSetupSnapshot(4, "unknown-map" as never, [
      "unknown-map" as never,
    ]);

    const firstJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      first,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const firstWaitingPromise = waitForRoomState(first, (payload) => payload.roomStatus === "waiting");
    first.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup: invalidSetup });
    const firstJoined = await firstJoinedPromise;
    const firstWaiting = await firstWaitingPromise;

    expect(firstJoined).toMatchObject({
      roomId: "alpha",
      clientId: first.id,
      playerId: "p1",
      roomStatus: "waiting",
      setup: {
        roundsPerMap: 3,
        selectedStartingMapId: "training-yard",
      },
    });
    expect(firstWaiting.gameState).toBeNull();

    const firstPlayingPromise = waitForRoomState(first, (payload) => payload.roomStatus === "playing");
    const secondJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      second,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, {
      roomId: "alpha",
      setup: createClientSetupSnapshot(7, "crossfire", ["training-yard", "crossfire"]),
    });
    const secondJoined = await secondJoinedPromise;
    const firstPlaying = await firstPlayingPromise;

    expect(secondJoined).toMatchObject({
      roomId: "alpha",
      clientId: second.id,
      playerId: "p2",
      roomStatus: "waiting",
      setup: firstJoined.setup,
    });
    expect(firstPlaying).toMatchObject({
      roomId: "alpha",
      roomStatus: "playing",
    });
    expect(firstPlaying.players).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ playerId: "p1", clientId: first.id, connected: true }),
        expect.objectContaining({ playerId: "p2", clientId: second.id, connected: true }),
      ]),
    );
    expect(firstPlaying.gameState).toMatchObject({
      status: "playing",
      round: 1,
      mapCycle: 1,
      currentMapId: "training-yard",
    });

    const third = createClient(url);
    await waitForConnect(third);
    const errorPromise = waitForEvent<ServerRoomErrorPayload>(
      third,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    third.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, {
      roomId: "alpha",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    const error = await errorPromise;

    expect(error).toMatchObject({
      roomId: "alpha",
      code: "room-full",
    });
    expect(server.rooms.getRoomStateForTest("alpha")?.players).toEqual(firstPlaying.players);
  });

  it("starts direct room gameplay on selected package map and carries catalog map vote choices", async () => {
    const { first, second, server } = await createRoomServer();
    const setup = createClientSetupSnapshot(3, "desert-base", LOCAL_MAP_IDS);

    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "playing" && payload.gameState !== null,
    );
    first.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
    const playing = await playingPromise;

    expect(playing.gameState).toMatchObject({
      currentMapId: "desert-base",
      availableMapIds: LOCAL_MAP_IDS,
      round: 1,
      mapCycle: 1,
    });
    const desertBase = getMapById("desert-base");
    expect(playing.gameState?.obstacles).toEqual(desertBase.obstacles);
    expect(playing.gameState?.tanks.p1.position).toEqual(desertBase.spawns.p1.position);

    const roundOver = startConfiguredMatch(3, "desert-base");
    roundOver.status = "round-over";
    roundOver.round = 2;
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    roundOver.availableMapIds = LOCAL_MAP_IDS;
    server.rooms.setRoomGameStateForTest("alpha", roundOver);

    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: "alpha" });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: "alpha" });
    await waitForCondition(() => server.rooms.getRoomStateForTest("alpha")?.roomStatus === "playing");
    expect(server.rooms.getRoomStateForTest("alpha")?.roomStatus).toBe("playing");
    expect(server.rooms.getRoomStateForTest("alpha")?.gameState?.currentMapId).toBe("desert-base");

    const tiedFinalRound = startConfiguredMatch(3, "desert-base");
    tiedFinalRound.status = "round-over";
    tiedFinalRound.round = 3;
    tiedFinalRound.roundWinnerId = "p1";
    tiedFinalRound.scores = { p1: 1, p2: 1 };
    tiedFinalRound.availableMapIds = LOCAL_MAP_IDS;
    server.rooms.setRoomGameStateForTest("alpha", enterMapVote(tiedFinalRound));
    const mapVote = await waitForRoomState(
      first,
      (payload) => payload.roomStatus === "map-vote" && payload.gameState?.mapVote !== null,
    );
    expect(mapVote.gameState?.mapVote?.eligibleMapIds).toEqual(LOCAL_MAP_IDS);

    first.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, {
      roomId: "alpha",
      mapId: "unknown-map" as never,
    });
    await nextSocketTurn();
    expect(server.rooms.getRoomStateForTest("alpha")?.roomStatus).toBe("map-vote");
    expect(server.rooms.getRoomStateForTest("alpha")?.gameState?.mapVote?.votes).toEqual({});

    const nextCyclePromise = waitForRoomState(
      second,
      (payload) => payload.roomStatus === "playing" && payload.gameState?.mapCycle === 2,
    );
    first.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId: "alpha", mapId: "desert-base" });
    second.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId: "alpha", mapId: "desert-base" });
    const nextCycle = await nextCyclePromise;
    expect(nextCycle.gameState?.currentMapId).toBe("desert-base");
  });

  it("applies assigned player input on deterministic ticks and rejects unassigned input", async () => {
    const { first, second, third, server } = await createStartedRoom();
    const initialState = server.rooms.getRoomStateForTest("alpha")!;
    const initialP1X = initialState.gameState!.tanks.p1.position.x;

    first.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId: "alpha",
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: false,
        turnRight: false,
        fire: false,
      },
      sequence: 1,
      sentAt: "2026-06-08T10:00:00.000Z",
    });
    const movedState = await tickUntil(server, "alpha", (payload) =>
      Boolean(payload.gameState && payload.gameState.tanks.p1.position.x > initialP1X),
    );

    expect(movedState.gameState!.tanks.p1.position.x).toBeGreaterThan(initialP1X);
    expect(movedState.gameState!.tanks.p2.position).toEqual(initialState.gameState!.tanks.p2.position);

    const beforeUnassigned = server.rooms.getRoomStateForTest("alpha")!.gameState;
    const errorPromise = waitForEvent<ServerRoomErrorPayload>(
      third,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    third.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId: "alpha",
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: false,
        turnRight: false,
        fire: false,
      },
      sequence: 1,
      sentAt: "2026-06-08T10:00:00.000Z",
    });
    const error = await errorPromise;

    expect(error).toMatchObject({
      roomId: "alpha",
      code: "not-in-room",
    });
    expect(server.rooms.getRoomStateForTest("alpha")!.gameState).toEqual(beforeUnassigned);
  });

  it("ignores current-round input from eliminated players", async () => {
    const { second, server } = await createStartedRoom();
    const eliminated = startConfiguredMatch(3);
    eliminated.tanks.p2.alive = false;
    server.rooms.setRoomGameStateForTest("alpha", eliminated);
    const beforeInput = server.rooms.getRoomStateForTest("alpha")!.gameState!;

    second.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId: "alpha",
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
    const afterTick = await tickUntil(
      server,
      "alpha",
      (payload) => payload.tick > 0 && payload.gameState !== null,
    );

    expect(afterTick.gameState?.tanks.p2.position).toEqual(beforeInput.tanks.p2.position);
    expect(afterTick.gameState?.tanks.p2.alive).toBe(false);
    expect(afterTick.gameState?.projectiles.some((projectile) => projectile.ownerId === "p2")).toBe(
      false,
    );
  });

  it("gates non-final next rounds behind both ready players", async () => {
    const { first, second, server } = await createStartedRoom();
    const roundOver = startConfiguredMatch(3);
    roundOver.status = "round-over";
    roundOver.round = 1;
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    server.rooms.setRoomGameStateForTest("alpha", roundOver);

    const oneReadyPromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "round-over" && payload.readyPlayerIds.includes("p1"),
    );
    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: "alpha" });
    const oneReady = await oneReadyPromise;

    expect(oneReady.gameState).toMatchObject({
      status: "round-over",
      round: 1,
      scores: { p1: 1, p2: 0 },
    });

    const nextRoundPromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "playing" && payload.gameState?.round === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId: "alpha" });
    const nextRound = await nextRoundPromise;

    expect(nextRound.gameState).toMatchObject({
      status: "playing",
      round: 2,
      mapCycle: 1,
      currentMapId: "training-yard",
      scores: { p1: 1, p2: 0 },
      projectiles: [],
    });
  });

  it("uses map voting for tied map-cycle completion", async () => {
    const { first, second, server } = await createStartedRoom();
    server.rooms.setRoomGameStateForTest("alpha", createHitState("p1", { p1: 0, p2: 1 }, 3));

    const mapVotePromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "map-vote" && payload.gameState?.scores.p1 === 1,
    );
    server.rooms.tickRoom("alpha", 16);
    const mapVote = await mapVotePromise;

    expect(mapVote.gameState).toMatchObject({
      status: "map-vote",
      round: 3,
      scores: { p1: 1, p2: 1 },
    });
    expect(mapVote.gameState?.mapVote).toMatchObject({
      requiredVoterIds: ["p1", "p2"],
      votes: {},
    });

    const afterFirstVotePromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "map-vote" && Boolean(payload.gameState?.mapVote?.votes.p1),
    );
    first.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId: "alpha", mapId: "crossfire" });
    const afterFirstVote = await afterFirstVotePromise;
    expect(afterFirstVote.gameState?.mapVote?.votes).toEqual({ p1: "crossfire" });

    const nextCyclePromise = waitForRoomState(
      second,
      (payload) => payload.roomStatus === "playing" && payload.gameState?.mapCycle === 2,
    );
    second.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, { roomId: "alpha", mapId: "crossfire" });
    const nextCycle = await nextCyclePromise;

    expect(nextCycle.gameState).toMatchObject({
      status: "playing",
      round: 1,
      mapCycle: 2,
      currentMapId: "crossfire",
      scores: { p1: 1, p2: 1 },
      projectiles: [],
    });
  });

  it("emits match-ended exactly once with server timestamps and rejects ended-room input", async () => {
    let nowMs = Date.parse("2026-06-08T10:00:00.000Z");
    const { first, second, server } = await createStartedRoom({
      now: () => new Date(nowMs),
    });
    server.rooms.setRoomGameStateForTest("alpha", createHitState("p1", { p1: 1, p2: 0 }, 3));
    nowMs = Date.parse("2026-06-08T10:02:15.250Z");

    let matchEndedCount = 0;
    first.on(REALTIME_EVENTS.SERVER_MATCH_ENDED, () => {
      matchEndedCount += 1;
    });
    const endedPromise = waitForEvent<ServerMatchEndedPayload>(
      second,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    server.rooms.tickRoom("alpha", 16);
    server.rooms.tickRoom("alpha", 16);
    const ended = await endedPromise;

    expect(ended).toEqual({
      roomId: "alpha",
      winnerPlayerId: "p1",
      winnerClientId: first.id,
      participants: [
        {
          playerId: "p1",
          clientId: first.id,
          displayName: "P1",
          score: 2,
          placement: 1,
        },
        {
          playerId: "p2",
          clientId: second.id,
          displayName: "P2",
          score: 0,
          placement: 2,
        },
      ],
      startedAt: "2026-06-08T10:00:00.000Z",
      endedAt: "2026-06-08T10:02:15.250Z",
      durationMs: 135250,
      finalScores: { p1: 2, p2: 0 },
      roundsPerMap: 3,
      endingMapId: "training-yard",
      mapCycle: 1,
    });
    await waitForCondition(() => matchEndedCount === 1);
    expect(matchEndedCount).toBe(1);
    expect(server.rooms.getRoomStateForTest("alpha")?.roomStatus).toBe("ended");

    const errorPromise = waitForEvent<ServerRoomErrorPayload>(
      first,
      REALTIME_EVENTS.SERVER_ROOM_ERROR,
    );
    first.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
      roomId: "alpha",
      input: {
        moveForward: true,
        moveBackward: false,
        turnLeft: false,
        turnRight: false,
        fire: false,
      },
      sequence: 2,
      sentAt: "2026-06-08T10:02:16.000Z",
    });
    const error = await errorPromise;

    expect(error).toMatchObject({
      roomId: "alpha",
      code: "invalid-room-state",
    });
  });

  it("persists the emitted match-ended payload exactly once", async () => {
    let nowMs = Date.parse("2026-06-08T10:00:00.000Z");
    const matchRecords = new FileMatchRecordRepository({
      filePath: path.join(await createTempDir(), "match-records.json"),
      now: () => new Date("2026-06-08T10:02:16.000Z"),
    });
    const { first, second, server } = await createStartedRoom({
      matchRecords,
      now: () => new Date(nowMs),
    });
    server.rooms.setRoomGameStateForTest("alpha", createHitState("p1", { p1: 1, p2: 0 }, 3));
    nowMs = Date.parse("2026-06-08T10:02:15.250Z");

    const endedPromise = waitForEvent<ServerMatchEndedPayload>(
      second,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    server.rooms.tickRoom("alpha", 16);
    server.rooms.tickRoom("alpha", 16);
    const ended = await endedPromise;
    await waitForCondition(async () => (await matchRecords.readRecent(10)).length === 1);

    const records = await matchRecords.readRecent(10);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      ...ended,
      createdAt: "2026-06-08T10:02:16.000Z",
    });
    expect(records[0].participants).toEqual(ended.participants);
    expect(ended.winnerClientId).toBe(first.id);
  });

  it("keeps match-ended delivery and ended state when match record writes fail", async () => {
    let nowMs = Date.parse("2026-06-08T10:00:00.000Z");
    let saveAttempts = 0;
    const failingMatchRecords: MatchRecordRepository = {
      readRecent: async () => [],
      saveMatchEnded: async () => {
        saveAttempts += 1;
        throw new Error("disk full");
      },
    };
    const { first, second, server } = await createStartedRoom({
      matchRecords: failingMatchRecords,
      now: () => new Date(nowMs),
    });
    server.rooms.setRoomGameStateForTest("alpha", createHitState("p1", { p1: 1, p2: 0 }, 3));
    nowMs = Date.parse("2026-06-08T10:02:15.250Z");

    const endedPromise = waitForEvent<ServerMatchEndedPayload>(
      second,
      REALTIME_EVENTS.SERVER_MATCH_ENDED,
    );
    expect(() => server.rooms.tickRoom("alpha", 16)).not.toThrow();
    const ended = await endedPromise;

    expect(ended.roomId).toBe("alpha");
    expect(ended.winnerClientId).toBe(first.id);
    await waitForCondition(() => saveAttempts === 1);
    expect(saveAttempts).toBe(1);
    expect(server.rooms.getRoomStateForTest("alpha")?.roomStatus).toBe("ended");
  });

  it("broadcasts abandoned state, ignores unassigned disconnects, and removes empty rooms", async () => {
    const { first, second, server, third, url } = await createStartedRoom();
    const beforeUnassignedDisconnect = server.rooms.getRoomStateForTest("alpha")!;
    third.disconnect();
    await nextSocketTurn();
    const afterUnassignedDisconnect = server.rooms.getRoomStateForTest("alpha")!;

    expect(afterUnassignedDisconnect.roomStatus).toBe(beforeUnassignedDisconnect.roomStatus);
    expect(afterUnassignedDisconnect.players).toEqual(beforeUnassignedDisconnect.players);
    expect(afterUnassignedDisconnect.gameState).toEqual(beforeUnassignedDisconnect.gameState);

    let abandoned: ServerRoomStatePayload | null = null;
    first.on(REALTIME_EVENTS.SERVER_ROOM_STATE, (payload) => {
      if (payload.roomStatus === "abandoned") {
        abandoned = payload;
      }
    });
    second.disconnect();
    await waitForCondition(
      () => server.rooms.getRoomStateForTest("alpha")?.roomStatus === "abandoned",
    );
    await nextSocketTurn();

    expect(abandoned).not.toBeNull();
    expect(playerSnapshot(abandoned!, "p1")).toMatchObject({
      clientId: first.id,
      connected: true,
    });
    expect(playerSnapshot(abandoned!, "p2")).toBeUndefined();

    first.disconnect();
    await waitForCondition(() => server.rooms.getRoomStateForTest("alpha") === null);
    expect(server.rooms.getRoomStateForTest("alpha")).toBeNull();

    const replacement = createClient(url);
    await waitForConnect(replacement);
    const replacementJoinedPromise = waitForEvent<ServerRoomJoinedPayload>(
      replacement,
      REALTIME_EVENTS.SERVER_ROOM_JOINED,
    );
    const replacementWaitingPromise = waitForRoomState(
      replacement,
      (payload) => payload.roomStatus === "waiting",
    );
    replacement.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, {
      roomId: "alpha",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    const replacementJoined = await replacementJoinedPromise;
    const replacementWaiting = await replacementWaitingPromise;

    expect(replacementJoined).toMatchObject({
      roomId: "alpha",
      clientId: replacement.id,
      playerId: "p1",
      roomStatus: "waiting",
    });
    expect(replacementWaiting.players).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ playerId: "p1", clientId: replacement.id, connected: true }),
        expect.objectContaining({ playerId: "p2", clientId: null, connected: false }),
      ]),
    );
  });

  it("removes a room when the last connected spectator leaves after players disconnect", async () => {
    const { first, second, server, third } = await createStartedRoom();
    const spectatorState = server.rooms.joinSpectator({
      clientId: third.id!,
      displayName: "Third",
      roomId: "alpha",
    });
    expect(spectatorState?.spectators).toEqual([
      expect.objectContaining({ clientId: third.id, connected: true }),
    ]);

    second.disconnect();
    await waitForCondition(
      () => server.rooms.getRoomStateForTest("alpha")?.roomStatus === "abandoned",
    );
    first.disconnect();
    await nextSocketTurn();
    expect(server.rooms.getRoomStateForTest("alpha")).not.toBeNull();

    third.disconnect();
    await waitForCondition(() => server.rooms.getRoomStateForTest("alpha") === null);
    expect(server.rooms.getRoomStateForTest("alpha")).toBeNull();
  });
});

async function createRoomServer(
  options: { matchRecords?: MatchRecordRepository; now?: () => Date } = {},
) {
  const distDir = await createDistFixture("<main>TankWar room smoke</main>");
  const matchRecords =
    options.matchRecords ??
    new FileMatchRecordRepository({
      filePath: path.join(await createTempDir(), "default-match-records.json"),
    });
  const server = trackServer(
    createRealtimeServer({
      autoStartRoomLoop: false,
      distDir,
      matchRecords,
      roomNow: options.now,
    }),
  );
  const { url } = await server.listen({ port: 0 });
  const first = createClient(url);
  const second = createClient(url);
  await Promise.all([waitForConnect(first), waitForConnect(second)]);

  return { first, second, server, url };
}

async function createStartedRoom(
  options: { matchRecords?: MatchRecordRepository; now?: () => Date } = {},
) {
  const { first, second, server, url } = await createRoomServer(options);
  const third = createClient(url);
  await waitForConnect(third);
  const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
  const playingPromise = waitForRoomState(
    first,
    (payload) => payload.roomStatus === "playing" && payload.gameState !== null,
  );
  first.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
  second.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
  await playingPromise;

  return { first, second, server, third, url };
}

function createHitState(
  shooterId: PlayerId,
  scores: Partial<Record<PlayerId, number>>,
  round: number,
): GameState {
  const state = startConfiguredMatch(3);
  const targetId = shooterId === "p1" ? "p2" : "p1";
  state.round = round;
  state.scores = { ...state.scores, ...scores };
  state.projectiles = [
    {
      projectileId: `${shooterId}-hit`,
      ownerId: shooterId,
      position: { ...state.tanks[targetId].position },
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
  const tempPath = await mkdtemp(path.join(tmpdir(), "tankwar-room-"));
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

async function waitForCondition(predicate: () => boolean | Promise<boolean>): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (await predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function nextSocketTurn(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function playerSnapshot(payload: ServerRoomStatePayload, playerId: PlayerId) {
  return payload.players.find((player) => player.playerId === playerId);
}

async function tickUntil(
  server: RealtimeServerHandle,
  roomId: string,
  predicate: (payload: ServerRoomStatePayload) => boolean,
): Promise<ServerRoomStatePayload> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await nextSocketTurn();
    const payload = server.rooms.tickRoom(roomId, 40);
    if (payload && predicate(payload)) {
      return payload;
    }
  }

  throw new Error(`Room ${roomId} did not reach expected state after explicit ticks.`);
}
