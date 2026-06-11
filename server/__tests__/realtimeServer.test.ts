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
  type ServerClientCountPayload,
  type ServerTestMessagePayload,
  type ServerToClientEvents,
  type ServerWelcomePayload,
} from "../events";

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
