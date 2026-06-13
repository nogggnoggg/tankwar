import express, { type Express } from "express";
import { existsSync } from "node:fs";
import { createServer, type Server as HttpServer } from "node:http";
import { type AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Server as SocketIOServer, type Socket } from "socket.io";
import {
  REALTIME_EVENTS,
  hasMessageText,
  type ClientHelloPayload,
  type ClientMatchRecordsRequestPayload,
  type ClientSetupSnapshot,
  type ClientTestMessagePayload,
  type ClientToServerEvents,
  type InterServerEvents,
  type ServerClientCountPayload,
  type ServerMatchRecordsStatePayload,
  type ServerToClientEvents,
  type SocketData,
} from "./events";
import { normalizeRoomSetup } from "./gameLoop";
import { createLobbyManager, type LobbyManager } from "./lobby";
import {
  DEFAULT_MATCH_RECORD_LIMIT,
  createDefaultMatchRecordRepository,
  type MatchRecordRepository,
} from "./matchRecords";
import { createRoomManager, type RoomManager } from "./rooms";

type RealtimeSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export interface RealtimeServerOptions {
  autoStartRoomLoop?: boolean;
  chooseTiedMap?: (tiedMapIds: ClientSetupSnapshot["selectedStartingMapId"][]) => ClientSetupSnapshot["selectedStartingMapId"];
  distDir?: string;
  matchRecords?: MatchRecordRepository;
  roomNow?: () => Date;
  roomTickMs?: number;
}

export interface RealtimeServerListenOptions {
  host?: string;
  port?: number;
}

export interface RealtimeServerListenResult {
  host: string;
  port: number;
  url: string;
}

export interface RealtimeServerHandle {
  app: Express;
  distDir: string;
  httpServer: HttpServer;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  lobby: LobbyManager;
  rooms: RoomManager;
  close: () => Promise<void>;
  listen: (options?: RealtimeServerListenOptions) => Promise<RealtimeServerListenResult>;
}

export function createRealtimeServer(options: RealtimeServerOptions = {}): RealtimeServerHandle {
  const app = express();
  const httpServer = createServer(app);
  const io = new SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer);
  const distDir = options.distDir ?? path.resolve(projectRoot(), "dist");
  const matchRecords = options.matchRecords ?? createDefaultMatchRecordRepository();
  const broadcastMatchRecords = () => broadcastMatchRecordState(io, matchRecords);
  const rooms = createRoomManager(io, {
    autoTick: options.autoStartRoomLoop,
    chooseTiedMap: options.chooseTiedMap,
    matchRecords,
    now: options.roomNow,
    onMatchRecordSaved: broadcastMatchRecords,
    tickMs: options.roomTickMs,
  });
  const lobby = createLobbyManager(io, {
    joinPlayingRoom: (joinOptions) => rooms.joinPlayingRoom(joinOptions),
    leavePlayingRoom: (leaveOptions) => rooms.leavePlayingRoom(leaveOptions),
    now: options.roomNow,
    startGameplay: (startOptions) => {
      rooms.startRoomFromStaging(startOptions);
    },
  });

  app.get("/health", (_request, response) => {
    response.json({
      ok: true,
      connectedClients: createClientCountPayload(io).connectedClients,
    });
  });

  configureStaticAssets(app, distDir);
  configureRealtime(io, rooms, lobby, matchRecords);

  return {
    app,
    distDir,
    httpServer,
    io,
    lobby,
    rooms,
    close: () => closeServer(httpServer, io, rooms, lobby),
    listen: (listenOptions = {}) => listen(httpServer, listenOptions),
  };
}

function configureStaticAssets(app: Express, distDir: string): void {
  const indexPath = path.join(distDir, "index.html");

  if (!existsSync(indexPath)) {
    app.use((_request, response) => {
      response
        .status(503)
        .type("text/plain")
        .send(`TankWar build output is missing. Run npm run build before serving: ${distDir}`);
    });
    return;
  }

  app.use(express.static(distDir));
  app.use((_request, response) => {
    response.sendFile(indexPath);
  });
}

function configureRealtime(
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>,
  rooms: RoomManager,
  lobby: LobbyManager,
  matchRecords: MatchRecordRepository,
): void {
  io.on("connection", (socket) => {
    broadcastClientCount(io);
    lobby.attachSocket(socket);
    rooms.attachSocket(socket);

    socket.on(REALTIME_EVENTS.CLIENT_HELLO, (payload: ClientHelloPayload) => {
      const setupSnapshot = normalizeSetupSnapshot(payload.setup);
      socket.data.setupSnapshot = setupSnapshot;
      socket.emit(REALTIME_EVENTS.SERVER_WELCOME, {
        clientId: socket.id,
        connectedClients: createClientCountPayload(io).connectedClients,
        serverTime: new Date().toISOString(),
        setup: setupSnapshot,
      });
    });

    socket.on(REALTIME_EVENTS.CLIENT_TEST_MESSAGE, (payload: ClientTestMessagePayload) => {
      if (!hasMessageText(payload)) {
        return;
      }

      io.emit(REALTIME_EVENTS.SERVER_TEST_MESSAGE, {
        clientId: socket.id,
        message: payload.message.trim(),
        sentAt: payload.sentAt,
        receivedAt: new Date().toISOString(),
      });
    });

    socket.on(
      REALTIME_EVENTS.CLIENT_MATCH_RECORDS_REQUEST,
      (payload: ClientMatchRecordsRequestPayload) => {
        void emitMatchRecordState(socket, matchRecords, payload?.limit).catch((error: unknown) => {
          console.error("Failed to read match records.", error);
        });
      },
    );

    socket.on("disconnect", () => {
      broadcastClientCount(io);
    });
  });
}

async function emitMatchRecordState(
  socket: RealtimeSocket,
  matchRecords: MatchRecordRepository,
  limit: unknown,
): Promise<void> {
  socket.emit(
    REALTIME_EVENTS.SERVER_MATCH_RECORDS_STATE,
    await createMatchRecordStatePayload(matchRecords, limit),
  );
}

async function broadcastMatchRecordState(
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>,
  matchRecords: MatchRecordRepository,
): Promise<void> {
  io.emit(
    REALTIME_EVENTS.SERVER_MATCH_RECORDS_STATE,
    await createMatchRecordStatePayload(matchRecords, DEFAULT_MATCH_RECORD_LIMIT),
  );
}

async function createMatchRecordStatePayload(
  matchRecords: MatchRecordRepository,
  limit: unknown,
): Promise<ServerMatchRecordsStatePayload> {
  return {
    records: await matchRecords.readRecent(limit),
    generatedAt: new Date().toISOString(),
  };
}

function broadcastClientCount(
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>,
): void {
  io.emit(REALTIME_EVENTS.SERVER_CLIENT_COUNT, createClientCountPayload(io));
}

function createClientCountPayload(
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>,
): ServerClientCountPayload {
  const clientIds = Array.from(io.sockets.sockets.keys()).sort();

  return {
    connectedClients: clientIds.length,
    clientIds,
  };
}

function normalizeSetupSnapshot(snapshot: ClientSetupSnapshot | undefined): ClientSetupSnapshot {
  return normalizeRoomSetup(snapshot);
}

function listen(
  httpServer: HttpServer,
  options: RealtimeServerListenOptions,
): Promise<RealtimeServerListenResult> {
  const host = options.host ?? process.env.HOST ?? "127.0.0.1";
  const port = options.port ?? Number(process.env.PORT ?? 3000);

  return new Promise((resolve, reject) => {
    const rejectOnError = (error: Error) => {
      httpServer.off("listening", resolveOnListening);
      reject(error);
    };
    const resolveOnListening = () => {
      httpServer.off("error", rejectOnError);
      const address = httpServer.address() as AddressInfo;
      resolve({
        host,
        port: address.port,
        url: `http://${host}:${address.port}`,
      });
    };

    httpServer.once("error", rejectOnError);
    httpServer.once("listening", resolveOnListening);
    httpServer.listen(port, host);
  });
}

function closeServer(
  httpServer: HttpServer,
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>,
  rooms: RoomManager,
  lobby: LobbyManager,
): Promise<void> {
  return new Promise((resolve, reject) => {
    lobby.close();
    rooms.close();
    io.close();

    if (!httpServer.listening) {
      resolve();
      return;
    }

    httpServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function projectRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
}
