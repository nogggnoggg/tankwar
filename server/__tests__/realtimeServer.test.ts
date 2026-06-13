import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { io as connect, type Socket } from "socket.io-client";
import { createRealtimeServer, type RealtimeServerHandle } from "../realtime";
import { FileMatchRecordRepository } from "../matchRecords";
import { startConfiguredMatch } from "../../src/game/match";
import {
  REALTIME_EVENTS,
  createClientSetupSnapshot,
  type ClientToServerEvents,
  type ServerClientCountPayload,
  type ServerMatchRecordsStatePayload,
  type ServerRoomStatePayload,
  type ServerTestMessagePayload,
  type ServerToClientEvents,
  type ServerWelcomePayload,
} from "../events";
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

describe("realtime server", () => {
  it("starts on an ephemeral local port and serves built frontend assets", async () => {
    const distDir = await createDistFixture("<main>TankWar realtime smoke</main>");
    const server = trackServer(createRealtimeServer({ distDir }));
    const { url, port } = await server.listen({ port: 0 });

    const healthResponse = await fetch(`${url}/health`);
    const indexResponse = await fetch(url);

    expect(port).toBeGreaterThan(0);
    expect(healthResponse.ok).toBe(true);
    expect(await healthResponse.json()).toMatchObject({
      ok: true,
      connectedClients: 0,
    });
    expect(indexResponse.ok).toBe(true);
    expect(await indexResponse.text()).toContain("TankWar realtime smoke");
  });

  it("reports missing frontend build output clearly", async () => {
    const missingDist = path.join(await createTempDir(), "missing-dist");
    const server = trackServer(createRealtimeServer({ distDir: missingDist }));
    const { url } = await server.listen({ port: 0 });

    const response = await fetch(url);
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(text).toContain("TankWar build output is missing");
    expect(text).toContain(missingDist);
  });

  it("uses environment host and port when listen options do not override them", async () => {
    const previousHost = process.env.HOST;
    const previousPort = process.env.PORT;
    process.env.HOST = "0.0.0.0";
    process.env.PORT = "0";

    try {
      const distDir = await createDistFixture("<main>TankWar env listen smoke</main>");
      const server = trackServer(createRealtimeServer({ distDir }));
      const result = await server.listen();

      expect(result.host).toBe("0.0.0.0");
      expect(result.port).toBeGreaterThan(0);
      expect(result.url).toBe(`http://0.0.0.0:${result.port}`);
    } finally {
      restoreEnvValue("HOST", previousHost);
      restoreEnvValue("PORT", previousPort);
    }
  });

  it("lets explicit listen options override environment host and port", async () => {
    const previousHost = process.env.HOST;
    const previousPort = process.env.PORT;
    process.env.HOST = "0.0.0.0";
    process.env.PORT = "65535";

    try {
      const distDir = await createDistFixture("<main>TankWar explicit listen smoke</main>");
      const server = trackServer(createRealtimeServer({ distDir }));
      const result = await server.listen({ host: "127.0.0.1", port: 0 });
      const response = await fetch(`${result.url}/health`);

      expect(result.host).toBe("127.0.0.1");
      expect(result.port).toBeGreaterThan(0);
      expect(result.port).not.toBe(65535);
      expect(response.ok).toBe(true);
      expect(await response.json()).toMatchObject({
        ok: true,
        connectedClients: 0,
      });
    } finally {
      restoreEnvValue("HOST", previousHost);
      restoreEnvValue("PORT", previousPort);
    }
  });

  it("welcomes two clients, broadcasts counts, exchanges test messages, and updates on disconnect", async () => {
    const distDir = await createDistFixture("<main>TankWar realtime smoke</main>");
    const server = trackServer(createRealtimeServer({ distDir }));
    const { url } = await server.listen({ port: 0 });
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);

    const first = createClient(url);
    const firstWelcomePromise = waitForEvent<ServerWelcomePayload>(
      first,
      REALTIME_EVENTS.SERVER_WELCOME,
    );
    await waitForConnect(first);
    first.emit(REALTIME_EVENTS.CLIENT_HELLO, { setup });
    const firstWelcome = await firstWelcomePromise;

    const countTwoPromise = waitForClientCount(first, 2);
    const second = createClient(url);
    const secondWelcomePromise = waitForEvent<ServerWelcomePayload>(
      second,
      REALTIME_EVENTS.SERVER_WELCOME,
    );
    await waitForConnect(second);
    second.emit(REALTIME_EVENTS.CLIENT_HELLO, { setup });
    const secondWelcome = await secondWelcomePromise;
    const countTwo = await countTwoPromise;

    expect(firstWelcome).toMatchObject({
      clientId: first.id,
      connectedClients: 1,
      setup,
    });
    expect(typeof firstWelcome.serverTime).toBe("string");
    expect(secondWelcome).toMatchObject({
      clientId: second.id,
      connectedClients: 2,
      setup,
    });
    expect(countTwo).toMatchObject({
      connectedClients: 2,
    });
    const expectedTwoClientIds = [first.id, second.id]
      .filter((id): id is string => typeof id === "string")
      .sort();
    expect(countTwo.clientIds).toEqual(expectedTwoClientIds);
    expect(countTwo.connectedClients).toBe(countTwo.clientIds.length);

    const messagePromise = waitForEvent<ServerTestMessagePayload>(
      second,
      REALTIME_EVENTS.SERVER_TEST_MESSAGE,
    );
    first.emit(REALTIME_EVENTS.CLIENT_TEST_MESSAGE, {
      message: "phase-2-smoke",
      sentAt: "2026-06-08T13:00:00.000Z",
    });
    const message = await messagePromise;

    expect(message).toMatchObject({
      clientId: first.id,
      message: "phase-2-smoke",
      sentAt: "2026-06-08T13:00:00.000Z",
    });
    expect(Date.parse(message.receivedAt)).not.toBeNaN();

    let emptyBroadcasted = false;
    second.once(REALTIME_EVENTS.SERVER_TEST_MESSAGE, () => {
      emptyBroadcasted = true;
    });
    first.emit(REALTIME_EVENTS.CLIENT_TEST_MESSAGE, {
      message: "   ",
      sentAt: "2026-06-08T13:00:00.000Z",
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(emptyBroadcasted).toBe(false);

    const countOnePromise = waitForClientCount(first, 1);
    second.disconnect();
    const countOne = await countOnePromise;

    expect(countOne.connectedClients).toBe(1);
    expect(countOne.clientIds).toEqual([first.id]);
    expect(countOne.connectedClients).toBe(countOne.clientIds.length);
  });

  it("responds to match record requests and broadcasts after a new record is saved", async () => {
    let nowMs = Date.parse("2026-06-13T10:00:00.000Z");
    const distDir = await createDistFixture("<main>TankWar realtime smoke</main>");
    const matchRecords = new FileMatchRecordRepository({
      filePath: path.join(await createTempDir(), "match-records.json"),
      now: () => new Date("2026-06-13T10:04:00.000Z"),
    });
    const server = trackServer(
      createRealtimeServer({
        autoStartRoomLoop: false,
        distDir,
        matchRecords,
        roomNow: () => new Date(nowMs),
      }),
    );
    const { url } = await server.listen({ port: 0 });
    const observer = createClient(url);
    const first = createClient(url);
    const second = createClient(url);
    await Promise.all([waitForConnect(observer), waitForConnect(first), waitForConnect(second)]);

    const emptyRecordsPromise = waitForEvent<ServerMatchRecordsStatePayload>(
      observer,
      REALTIME_EVENTS.SERVER_MATCH_RECORDS_STATE,
    );
    observer.emit(REALTIME_EVENTS.CLIENT_MATCH_RECORDS_REQUEST, { limit: 2 });
    const emptyRecords = await emptyRecordsPromise;
    expect(emptyRecords.records).toEqual([]);
    expect(Date.parse(emptyRecords.generatedAt)).not.toBeNaN();

    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomStatus === "playing" && payload.gameState !== null,
    );
    first.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, { roomId: "alpha", setup });
    await playingPromise;

    const broadcastPromise = waitForEvent<ServerMatchRecordsStatePayload>(
      observer,
      REALTIME_EVENTS.SERVER_MATCH_RECORDS_STATE,
    );
    server.rooms.setRoomGameStateForTest("alpha", createHitState("p1", { p1: 1, p2: 0 }, 3));
    nowMs = Date.parse("2026-06-13T10:03:00.000Z");
    server.rooms.tickRoom("alpha", 16);
    const broadcast = await broadcastPromise;

    expect(broadcast.records).toHaveLength(1);
    expect(broadcast.records[0]).toMatchObject({
      roomId: "alpha",
      winnerPlayerId: "p1",
      endingMapId: "training-yard",
      mapCycle: 1,
      createdAt: "2026-06-13T10:04:00.000Z",
    });
    expect(Date.parse(broadcast.generatedAt)).not.toBeNaN();
  });

  it("cleans session state across explicit leave, disconnect fallback, and fresh reconnect", async () => {
    const distDir = await createDistFixture("<main>TankWar realtime cleanup smoke</main>");
    const server = trackServer(createRealtimeServer({ autoStartRoomLoop: false, distDir }));
    const { url } = await server.listen({ port: 0 });
    const first = createClient(url);
    const second = createClient(url);
    await Promise.all([waitForConnect(first), waitForConnect(second)]);

    first.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Alice" });
    second.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Bob" });
    await waitForCondition(() => server.lobby.getLobbyStateForTest().players.length === 2);

    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    first.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Cleanup Alpha",
      capacity: 4,
      setup,
    });
    await waitForCondition(() => server.lobby.getLobbyStateForTest().rooms.length === 1);
    const roomId = server.lobby.getLobbyStateForTest().rooms[0].roomId;
    second.emit(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, { roomId });
    await waitForCondition(
      () => server.lobby.getRoomStagingStateForTest(roomId)?.participants.length === 2,
    );

    const playingPromise = waitForRoomState(
      first,
      (payload) => payload.roomId === roomId && payload.roomStatus === "playing",
    );
    first.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    second.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, { roomId });
    await playingPromise;

    first.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForCondition(() =>
      server.rooms
        .getRoomStateForTest(roomId)
        ?.players.every((player) => player.clientId !== first.id),
    );
    first.disconnect();
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().players.every((player) => player.clientId !== first.id),
    );

    second.emit(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, { roomId });
    await waitForCondition(() => server.rooms.getRoomStateForTest(roomId) === null);
    expect(server.lobby.getLobbyStateForTest().rooms).toEqual([]);

    const abrupt = createClient(url);
    await waitForConnect(abrupt);
    abrupt.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Abrupt" });
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().players.some((player) => player.clientId === abrupt.id),
    );
    abrupt.emit(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
      roomName: "Abrupt Room",
      capacity: 4,
      setup,
    });
    await waitForCondition(() =>
      server.lobby.getLobbyStateForTest().rooms.some((room) => room.roomName === "Abrupt Room"),
    );
    abrupt.disconnect();
    await waitForCondition(() => {
      const lobbyState = server.lobby.getLobbyStateForTest();
      return (
        lobbyState.players.every((player) => player.displayName !== "Abrupt") &&
        lobbyState.rooms.every((room) => room.roomName !== "Abrupt Room")
      );
    });

    const reconnected = createClient(url);
    await waitForConnect(reconnected);
    reconnected.emit(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, { displayName: "Alice Reconnected" });
    await waitForCondition(() =>
      server.lobby
        .getLobbyStateForTest()
        .players.some((player) => player.clientId === reconnected.id && player.inRoomId === null),
    );

    expect(server.lobby.getLobbyStateForTest().players).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          clientId: reconnected.id,
          displayName: "Alice Reconnected",
          inRoomId: null,
        }),
      ]),
    );
    expect(server.lobby.getLobbyStateForTest().rooms).toEqual([]);
  });
});

async function createDistFixture(indexHtml: string): Promise<string> {
  const distDir = await createTempDir();
  await writeFile(path.join(distDir, "index.html"), indexHtml, "utf8");
  return distDir;
}

async function createTempDir(): Promise<string> {
  const tempPath = await mkdtemp(path.join(tmpdir(), "tankwar-realtime-"));
  tempPaths.push(tempPath);
  return tempPath;
}

function trackServer(server: RealtimeServerHandle): RealtimeServerHandle {
  servers.push(server);
  return server;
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

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function waitForConnect(client: TestClient): Promise<void> {
  return new Promise((resolve, reject) => {
    client.once("connect", () => resolve());
    client.once("connect_error", reject);
    client.connect();
  });
}

function waitForEvent<T>(client: TestClient, eventName: keyof ServerToClientEvents): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${eventName}.`));
    }, 1000);

    client.once(eventName, (payload: unknown) => {
      clearTimeout(timer);
      resolve(payload as T);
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

function waitForClientCount(
  client: TestClient,
  connectedClients: number,
): Promise<ServerClientCountPayload> {
  return new Promise((resolve) => {
    client.on(REALTIME_EVENTS.SERVER_CLIENT_COUNT, (payload) => {
      if (payload.connectedClients === connectedClients) {
        resolve(payload);
      }
    });
  });
}

async function waitForCondition(predicate: () => boolean | undefined): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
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
