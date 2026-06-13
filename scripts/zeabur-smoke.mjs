import { io } from "socket.io-client";

const EVENTS = {
  CLIENT_HELLO: "client:hello",
  CLIENT_MATCH_RECORDS_REQUEST: "client:match-records-request",
  SERVER_CLIENT_COUNT: "server:client-count",
  SERVER_MATCH_RECORDS_STATE: "server:match-records-state",
  SERVER_WELCOME: "server:welcome",
};

const DEFAULT_SETUP = {
  roundsPerMap: 3,
  selectedStartingMapId: "training-yard",
  availableMapIds: [
    "training-yard",
    "crossfire",
    "fortress-grid",
    "split-field",
    "desert-base",
  ],
};

const baseUrl = normalizeBaseUrl(
  process.argv[2] ?? process.env.TANKWAR_BASE_URL ?? process.env.ZEABUR_PUBLIC_URL,
);

if (!baseUrl) {
  fail(
    "usage",
    "Pass a base URL as the first argument, or set TANKWAR_BASE_URL or ZEABUR_PUBLIC_URL.",
  );
}

const clients = [];

try {
  await checkRoot(baseUrl);
  await checkHealth(baseUrl);
  await checkRealtime(baseUrl);
  console.log(`TankWar Zeabur smoke passed: ${baseUrl}`);
} catch (error) {
  fail("smoke", formatError(error));
} finally {
  for (const client of clients) {
    client.disconnect();
  }
}

function formatError(error) {
  if (!(error instanceof Error)) {
    return String(error);
  }

  const cause =
    error.cause instanceof Error
      ? `; cause: ${error.cause.message}`
      : error.cause
        ? `; cause: ${String(error.cause)}`
        : "";
  return `${error.message}${cause}`;
}

async function checkRoot(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`root check failed for ${url}: HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  if (!contentType.includes("text/html") && !text.includes("<!doctype html")) {
    throw new Error(`root check failed for ${url}: response is not HTML`);
  }
}

async function checkHealth(url) {
  const healthUrl = new URL("/health", url).toString();
  const response = await fetch(healthUrl);
  if (!response.ok) {
    throw new Error(`/health check failed for ${healthUrl}: HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (payload?.ok !== true || typeof payload.connectedClients !== "number") {
    throw new Error(`/health check failed for ${healthUrl}: unexpected payload`);
  }
}

async function checkRealtime(url) {
  const first = createClient(url);
  await waitForConnect(first, "first Socket.IO client");
  const firstWelcome = waitForEvent(first, EVENTS.SERVER_WELCOME, "first welcome");
  first.emit(EVENTS.CLIENT_HELLO, { setup: DEFAULT_SETUP });
  await firstWelcome;

  const countTwo = waitForEvent(
    first,
    EVENTS.SERVER_CLIENT_COUNT,
    "two-client socket count",
    (payload) => payload?.connectedClients >= 2,
  );
  const second = createClient(url);
  await waitForConnect(second, "second Socket.IO client");
  const secondWelcome = waitForEvent(second, EVENTS.SERVER_WELCOME, "second welcome");
  second.emit(EVENTS.CLIENT_HELLO, { setup: DEFAULT_SETUP });
  await Promise.all([secondWelcome, countTwo]);

  const recordsState = waitForEvent(
    first,
    EVENTS.SERVER_MATCH_RECORDS_STATE,
    "recent match records state",
    (payload) => Array.isArray(payload?.records) && typeof payload?.generatedAt === "string",
  );
  first.emit(EVENTS.CLIENT_MATCH_RECORDS_REQUEST, { limit: 2 });
  await recordsState;
}

function createClient(url) {
  const client = io(url, {
    autoConnect: false,
    forceNew: true,
    timeout: 5000,
    transports: ["websocket"],
  });
  clients.push(client);
  return client;
}

function waitForConnect(client, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} did not connect before timeout`));
    }, 7000);

    client.once("connect", () => {
      clearTimeout(timer);
      resolve();
    });
    client.once("connect_error", (error) => {
      clearTimeout(timer);
      reject(new Error(`${label} connection failed: ${error.message}`));
    });
    client.connect();
  });
}

function waitForEvent(client, eventName, label, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} did not receive ${eventName} before timeout`));
    }, 7000);

    const listener = (payload) => {
      if (!predicate(payload)) {
        return;
      }

      clearTimeout(timer);
      client.off(eventName, listener);
      resolve(payload);
    };

    client.on(eventName, listener);
  });
}

function normalizeBaseUrl(value) {
  if (!value || value.trim().length === 0) {
    return null;
  }

  const url = new URL(value);
  url.pathname = url.pathname.replace(/\/+$/, "");
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

function fail(check, message) {
  console.error(`[${check}] ${message}`);
  process.exit(1);
}
