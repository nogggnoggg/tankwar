import type { Server as SocketIOServer, Socket } from "socket.io";
import { LOCAL_PLAYER_IDS, getPlayerIdsForCapacity, type SupportedRoomCapacity } from "../src/game/constants";
import { cloneGameState } from "../src/game/defaultState";
import type { GameState, MapId, PlayerId } from "../src/game/types";
import {
  REALTIME_EVENTS,
  type ClientJoinRoomPayload,
  type ClientMapVotePayload,
  type ClientNewSessionAgreePayload,
  type ClientNewSessionRequestPayload,
  type ClientPlayerInputPayload,
  type ClientToServerEvents,
  type InterServerEvents,
  type LobbyParticipantPayload,
  type RoomNewSessionRequestSnapshot,
  type RoomPendingPlayerSnapshot,
  type RoomPlayersSnapshot,
  type RoomRole,
  type RoomSpectatorSnapshot,
  type ServerMatchEndedPayload,
  type ServerRoomStatePayload,
  type ServerToClientEvents,
  type SocketData,
} from "./events";
import { RoomGame, normalizeRoomSetup } from "./gameLoop";
import type { MatchRecordRepository } from "./matchRecords";

type RoomSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type RoomIo = SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type RoomTimer = ReturnType<typeof setInterval>;

export interface RoomManagerOptions {
  autoTick?: boolean;
  chooseTiedMap?: (tiedMapIds: MapId[]) => MapId;
  matchRecords?: MatchRecordRepository;
  now?: () => Date;
  onMatchRecordSaved?: () => void | Promise<void>;
  tickMs?: number;
}

export interface RoomManager {
  attachSocket: (socket: RoomSocket) => void;
  close: () => void;
  getRoomStateForTest: (roomId: string) => ServerRoomStatePayload | null;
  joinPlayingRoom: (options: JoinRoomSpectatorOptions) => JoinPlayingRoomResult | null;
  joinSpectator: (options: JoinRoomSpectatorOptions) => ServerRoomStatePayload | null;
  leavePlayingRoom: (options: LeavePlayingRoomOptions) => void;
  setRoomGameStateForTest: (roomId: string, state: GameState) => void;
  startRoomFromStaging: (options: StartRoomFromStagingOptions) => ServerRoomStatePayload | null;
  tickRoom: (roomId: string, deltaMs?: number) => ServerRoomStatePayload | null;
}

interface RoomRecord {
  capacity: number;
  game: RoomGame;
  playerIds: PlayerId[];
  players: Partial<Record<PlayerId, string | null>>;
  playerDisplayNames: Partial<Record<PlayerId, string>>;
  roomId: string;
  newSessionRequest: RoomNewSessionRequestSnapshot | null;
  pendingPlayers: RoomPendingPlayerSnapshot[];
  spectators: RoomSpectatorSnapshot[];
  timer: RoomTimer | null;
}

export interface JoinRoomSpectatorOptions {
  clientId: string;
  displayName: string;
  roomId: string;
}

export interface JoinPlayingRoomResult {
  role: RoomRole;
  state: ServerRoomStatePayload;
}

export interface LeavePlayingRoomOptions {
  clientId: string;
  roomId: string;
}

export interface StartRoomFromStagingOptions {
  capacity: SupportedRoomCapacity;
  participants: LobbyParticipantPayload[];
  roomId: string;
  setup: ClientJoinRoomPayload["setup"];
}

const DEFAULT_ROOM_TICK_MS = 33;

export function createRoomManager(io: RoomIo, options: RoomManagerOptions = {}): RoomManager {
  const manager = new InMemoryRoomManager(io, options);
  return {
    attachSocket: (socket) => manager.attachSocket(socket),
    close: () => manager.close(),
    getRoomStateForTest: (roomId) => manager.getRoomState(roomId),
    joinPlayingRoom: (options) => manager.joinPlayingRoom(options),
    joinSpectator: (options) => manager.joinSpectator(options),
    leavePlayingRoom: (options) => manager.leavePlayingRoom(options),
    setRoomGameStateForTest: (roomId, state) => manager.setRoomGameState(roomId, state),
    startRoomFromStaging: (options) => manager.startRoomFromStaging(options),
    tickRoom: (roomId, deltaMs) => manager.tickRoom(roomId, deltaMs),
  };
}

class InMemoryRoomManager {
  private readonly autoTick: boolean;
  private readonly chooseTiedMap: (tiedMapIds: MapId[]) => MapId;
  private readonly io: RoomIo;
  private readonly matchRecords: MatchRecordRepository | null;
  private readonly now: () => Date;
  private readonly onMatchRecordSaved: (() => void | Promise<void>) | null;
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly tickMs: number;

  constructor(io: RoomIo, options: RoomManagerOptions) {
    this.autoTick = options.autoTick ?? true;
    this.chooseTiedMap = options.chooseTiedMap ?? ((tiedMapIds) => tiedMapIds[0]);
    this.io = io;
    this.matchRecords = options.matchRecords ?? null;
    this.now = options.now ?? (() => new Date());
    this.onMatchRecordSaved = options.onMatchRecordSaved ?? null;
    this.tickMs = options.tickMs ?? DEFAULT_ROOM_TICK_MS;
  }

  attachSocket(socket: RoomSocket): void {
    socket.on(REALTIME_EVENTS.CLIENT_JOIN_ROOM, (payload) => this.joinRoom(socket, payload));
    socket.on(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, (payload) =>
      this.applyPlayerInput(socket, payload),
    );
    socket.on(REALTIME_EVENTS.CLIENT_ROOM_READY, (payload) =>
      this.markPlayerReady(socket, payload.roomId),
    );
    socket.on(REALTIME_EVENTS.CLIENT_MAP_VOTE, (payload) => this.submitMapVote(socket, payload));
    socket.on(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, (payload) =>
      this.requestNewSession(socket, payload),
    );
    socket.on(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, (payload) =>
      this.agreeNewSession(socket, payload),
    );
    socket.on("disconnect", () => this.disconnectSocket(socket));
  }

  close(): void {
    for (const room of this.rooms.values()) {
      this.stopRoomLoop(room);
    }
    this.rooms.clear();
  }

  getRoomState(roomId: string): ServerRoomStatePayload | null {
    const room = this.rooms.get(roomId);
    return room ? this.createRoomStatePayload(room) : null;
  }

  joinSpectator(options: JoinRoomSpectatorOptions): ServerRoomStatePayload | null {
    return this.joinAsSpectator(options)?.state ?? null;
  }

  joinPlayingRoom(options: JoinRoomSpectatorOptions): JoinPlayingRoomResult | null {
    const room = this.rooms.get(options.roomId);
    if (!room || room.game.currentStatus === "waiting") {
      return null;
    }

    const reservedPlayerId = firstOpenReservedPlayerId(room);
    if (!reservedPlayerId) {
      return this.joinAsSpectator(options);
    }

    const pendingSocket = this.io.sockets.sockets.get(options.clientId) as RoomSocket | undefined;
    if (!pendingSocket) {
      return null;
    }

    this.leaveCurrentRoom(pendingSocket);
    room.pendingPlayers = [
      ...room.pendingPlayers.filter((pendingPlayer) => pendingPlayer.clientId !== options.clientId),
      {
        clientId: options.clientId,
        displayName: options.displayName,
        connected: true,
        reservedPlayerId,
        joinedAt: this.now().toISOString(),
      },
    ];
    pendingSocket.data.roomId = room.roomId;
    pendingSocket.data.roomRole = "pending-player";
    pendingSocket.data.playerId = undefined;
    pendingSocket.data.reservedPlayerId = reservedPlayerId;
    pendingSocket.join(room.roomId);
    pendingSocket.emit(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: room.roomId,
      clientId: options.clientId,
      role: "pending-player",
      playerId: null,
      reservedPlayerId,
      roomStatus: room.game.currentStatus,
      setup: room.game.setup,
    });
    this.broadcastRoomState(room);

    return {
      role: "pending-player",
      state: this.createRoomStatePayload(room),
    };
  }

  leavePlayingRoom(options: LeavePlayingRoomOptions): void {
    const room = this.rooms.get(options.roomId);
    const socket = this.io.sockets.sockets.get(options.clientId) as RoomSocket | undefined;
    if (!room) {
      return;
    }

    if (socket?.data.roomId && socket.data.roomId !== options.roomId) {
      return;
    }

    this.cleanupClientFromRoom(room, options.clientId, socket);
  }

  private joinAsSpectator(options: JoinRoomSpectatorOptions): JoinPlayingRoomResult | null {
    const room = this.rooms.get(options.roomId);
    if (!room || room.game.currentStatus === "waiting") {
      return null;
    }

    const spectatorSocket = this.io.sockets.sockets.get(options.clientId) as RoomSocket | undefined;
    if (!spectatorSocket) {
      return null;
    }

    this.leaveCurrentRoom(spectatorSocket);
    room.spectators = [
      ...room.spectators.filter((spectator) => spectator.clientId !== options.clientId),
      {
        clientId: options.clientId,
        displayName: options.displayName,
        connected: true,
      },
    ];
    spectatorSocket.data.roomId = room.roomId;
    spectatorSocket.data.roomRole = "spectator";
    spectatorSocket.data.playerId = undefined;
    spectatorSocket.data.reservedPlayerId = undefined;
    spectatorSocket.join(room.roomId);
    spectatorSocket.emit(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: room.roomId,
      clientId: options.clientId,
      role: "spectator",
      playerId: null,
      roomStatus: room.game.currentStatus,
      setup: room.game.setup,
    });
    this.broadcastRoomState(room);

    return {
      role: "spectator",
      state: this.createRoomStatePayload(room),
    };
  }

  setRoomGameState(roomId: string, state: GameState): void {
    const room = this.rooms.get(roomId);
    if (!room) {
      return;
    }

    room.game.setGameStateForTest(cloneGameState(state));
    room.newSessionRequest = null;
    this.broadcastRoomState(room);
  }

  startRoomFromStaging(options: StartRoomFromStagingOptions): ServerRoomStatePayload | null {
    if (options.participants.length < 2 || options.participants.length > options.capacity) {
      return null;
    }
    const playerIds = getPlayerIdsForCapacity(options.capacity).slice(0, options.participants.length);

    const existing = this.rooms.get(options.roomId);
    if (existing) {
      this.stopRoomLoop(existing);
    }

    const room = this.createRoom(
      options.roomId,
      { roomId: options.roomId, setup: options.setup },
      playerIds,
      options.capacity,
    );
    for (const [index, participant] of options.participants.entries()) {
      const playerId = playerIds[index];
      const participantSocket = this.io.sockets.sockets.get(participant.clientId) as RoomSocket | undefined;

      room.players[playerId] = participant.clientId;
      room.playerDisplayNames[playerId] = participant.displayName;

      if (participantSocket) {
        this.leaveCurrentRoom(participantSocket);
        participantSocket.data.roomId = room.roomId;
        participantSocket.data.playerId = playerId;
        participantSocket.data.roomRole = "player";
        participantSocket.join(room.roomId);
        participantSocket.emit(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
          roomId: room.roomId,
          clientId: participant.clientId,
          role: "player",
          playerId,
          roomStatus: room.game.currentStatus,
          setup: room.game.setup,
        });
      }
    }

    if (room.game.start()) {
      this.startRoomLoop(room);
    }
    this.broadcastRoomState(room);
    return this.createRoomStatePayload(room);
  }

  tickRoom(roomId: string, deltaMs = this.tickMs): ServerRoomStatePayload | null {
    const room = this.rooms.get(roomId);
    if (!room) {
      return null;
    }

    const result = room.game.tick(deltaMs, room.players, room.playerDisplayNames);
    if (result.matchEnded) {
      this.stopRoomLoop(room);
      this.io.to(room.roomId).emit(REALTIME_EVENTS.SERVER_MATCH_ENDED, result.matchEnded);
      this.saveMatchRecord(result.matchEnded);
    }

    if (result.changed) {
      this.broadcastRoomState(room);
    }

    return this.createRoomStatePayload(room);
  }

  private applyPlayerInput(socket: RoomSocket, payload: ClientPlayerInputPayload): void {
    const room = this.rooms.get(payload.roomId);
    const playerId = this.playerIdForSocket(room, socket);

    if (!room || !playerId) {
      this.emitError(socket, payload.roomId, "not-in-room", "Only assigned room players can send input.");
      return;
    }

    if (!room.game.applyInput(playerId, payload)) {
      this.emitError(socket, payload.roomId, "invalid-room-state", "Room is not accepting player input.");
    }
  }

  private broadcastRoomState(room: RoomRecord): void {
    this.io.to(room.roomId).emit(REALTIME_EVENTS.SERVER_ROOM_STATE, this.createRoomStatePayload(room));
  }

  private saveMatchRecord(payload: ServerMatchEndedPayload): void {
    if (!this.matchRecords) {
      return;
    }

    void this.matchRecords
      .saveMatchEnded(payload)
      .then(async (result) => {
        if (result.inserted && this.onMatchRecordSaved) {
          await this.onMatchRecordSaved();
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to persist match record.", error);
      });
  }

  private cleanupEmptyRoom(room: RoomRecord): boolean {
    const hasConnectedPlayers = room.playerIds.some((playerId) => room.players[playerId] !== null);
    if (hasConnectedPlayers || room.pendingPlayers.length > 0 || room.spectators.length > 0) {
      return false;
    }

    this.stopRoomLoop(room);
    this.rooms.delete(room.roomId);
    return true;
  }

  private createRoom(
    roomId: string,
    payload: ClientJoinRoomPayload,
    playerIds: PlayerId[] = [...LOCAL_PLAYER_IDS],
    capacity = playerIds.length,
  ): RoomRecord {
    const room: RoomRecord = {
      capacity,
      game: new RoomGame({
        chooseTiedMap: this.chooseTiedMap,
        now: this.now,
        playerIds,
        roomId,
        setup: normalizeRoomSetup(payload.setup),
      }),
      newSessionRequest: null,
      playerDisplayNames: Object.fromEntries(playerIds.map((playerId) => [playerId, playerId.toUpperCase()])),
      playerIds,
      pendingPlayers: [],
      players: Object.fromEntries(playerIds.map((playerId) => [playerId, null])),
      roomId,
      spectators: [],
      timer: null,
    };
    this.rooms.set(roomId, room);
    return room;
  }

  private createRoomStatePayload(room: RoomRecord): ServerRoomStatePayload {
    return {
      roomId: room.roomId,
      roomStatus: room.game.currentStatus,
      players: createPlayersSnapshot(room),
      pendingPlayers: room.pendingPlayers.map((pendingPlayer) => ({ ...pendingPlayer })),
      spectators: room.spectators.map((spectator) => ({ ...spectator })),
      tick: room.game.currentTick,
      serverTime: this.now().toISOString(),
      gameState: room.game.currentGameState,
      readyPlayerIds: room.game.currentReadyPlayerIds,
      newSessionRequest: room.newSessionRequest
        ? {
            ...room.newSessionRequest,
            requiredPlayerIds: [...room.newSessionRequest.requiredPlayerIds],
            agreedPlayerIds: [...room.newSessionRequest.agreedPlayerIds],
          }
        : null,
    };
  }

  private disconnectSocket(socket: RoomSocket): void {
    const roomId = socket.data.roomId;

    if (!roomId) {
      return;
    }

    const room = this.rooms.get(roomId);
    if (!room) {
      this.clearSocketRoomData(socket);
      return;
    }

    this.cleanupClientFromRoom(room, socket.id, socket);
  }

  private cleanupClientFromRoom(
    room: RoomRecord,
    clientId: string,
    socket?: RoomSocket,
  ): boolean {
    let changed = false;
    const spectatorCount = room.spectators.length;
    room.spectators = room.spectators.filter((spectator) => spectator.clientId !== clientId);
    changed = changed || room.spectators.length !== spectatorCount;

    const pendingPlayerCount = room.pendingPlayers.length;
    room.pendingPlayers = room.pendingPlayers.filter(
      (pendingPlayer) => pendingPlayer.clientId !== clientId,
    );
    changed = changed || room.pendingPlayers.length !== pendingPlayerCount;

    const playerId = this.playerIdForClient(room, clientId);
    if (playerId) {
      room.newSessionRequest = null;
      delete room.players[playerId];
      delete room.playerDisplayNames[playerId];
      room.game.removeActivePlayer(playerId);
      room.playerIds = room.game.currentPlayerIds;
      changed = true;
    }

    if (socket?.data.roomId === room.roomId) {
      this.clearSocketRoomData(socket);
      socket.leave(room.roomId);
    }

    if (!changed) {
      return false;
    }

    if (this.cleanupEmptyRoom(room)) {
      return true;
    }

    if (playerId && room.game.currentStatus !== "playing") {
      this.stopRoomLoop(room);
    }

    this.broadcastRoomState(room);
    return true;
  }

  private clearSocketRoomData(socket: RoomSocket): void {
    socket.data.roomId = undefined;
    socket.data.playerId = undefined;
    socket.data.reservedPlayerId = undefined;
    socket.data.roomRole = undefined;
  }

  private playerIdForClient(room: RoomRecord, clientId: string): PlayerId | null {
    return room.playerIds.find((candidate) => room.players[candidate] === clientId) ?? null;
  }

  private emitError(
    socket: RoomSocket,
    roomId: string | undefined,
    code: "room-full" | "room-not-found" | "not-in-room" | "invalid-room-state" | "invalid-payload",
    message: string,
  ): void {
    socket.emit(REALTIME_EVENTS.SERVER_ROOM_ERROR, {
      roomId,
      code,
      message,
    });
  }

  private joinRoom(socket: RoomSocket, payload: ClientJoinRoomPayload): void {
    const roomId = normalizeRoomId(payload.roomId);
    if (!roomId) {
      this.emitError(socket, payload.roomId, "invalid-payload", "Room id is required.");
      return;
    }

    const existingRoom = this.rooms.get(roomId);
    const room = existingRoom ?? this.createRoom(roomId, payload);
    const playerId = firstOpenPlayerId(room.players);

    if (!playerId) {
      this.emitError(socket, roomId, "room-full", `Room ${roomId} is full.`);
      return;
    }

    this.leaveCurrentRoom(socket);
    room.players[playerId] = socket.id;
    room.playerDisplayNames[playerId] = socket.data.displayName ?? playerId.toUpperCase();
    socket.data.roomId = roomId;
    socket.data.playerId = playerId;
    socket.data.roomRole = "player";
    socket.join(roomId);

    socket.emit(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId,
      clientId: socket.id,
      role: "player",
      playerId,
      roomStatus: room.game.currentStatus,
      setup: room.game.setup,
    });

    if (hasAllAssignedPlayers(room) && room.game.start()) {
      this.startRoomLoop(room);
    }

    this.broadcastRoomState(room);
  }

  private leaveCurrentRoom(socket: RoomSocket): void {
    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    const roomRole = socket.data.roomRole;
    if (!roomId || !playerId) {
      if (roomId && roomRole === "spectator") {
        const room = this.rooms.get(roomId);
        if (room) {
          room.spectators = room.spectators.filter((spectator) => spectator.clientId !== socket.id);
          socket.leave(roomId);
        }
        socket.data.roomId = undefined;
        socket.data.roomRole = undefined;
      }
      if (roomId && roomRole === "pending-player") {
        const room = this.rooms.get(roomId);
        if (room) {
          room.pendingPlayers = room.pendingPlayers.filter((pendingPlayer) => pendingPlayer.clientId !== socket.id);
          socket.leave(roomId);
        }
        socket.data.roomId = undefined;
        socket.data.roomRole = undefined;
        socket.data.reservedPlayerId = undefined;
      }
      return;
    }

    const room = this.rooms.get(roomId);
    if (room?.players[playerId] === socket.id) {
      delete room.players[playerId];
      delete room.playerDisplayNames[playerId];
      room.game.removeActivePlayer(playerId);
      room.playerIds = room.game.currentPlayerIds;
      room.newSessionRequest = null;
    }
    socket.leave(roomId);
    socket.data.roomId = undefined;
    socket.data.playerId = undefined;
    socket.data.reservedPlayerId = undefined;
    socket.data.roomRole = undefined;
  }

  private markPlayerReady(socket: RoomSocket, roomId: string): void {
    const room = this.rooms.get(roomId);
    const playerId = this.playerIdForSocket(room, socket);

    if (!room || !playerId) {
      if (!room && socket.data.stagingRoomId === roomId) {
        return;
      }
      this.emitError(socket, roomId, "not-in-room", "Only assigned room players can ready.");
      return;
    }

    const result = room.game.markReady(playerId, playerIdsWithPending(room));
    if (!result.changed) {
      this.emitError(socket, roomId, "invalid-room-state", "Room is not waiting for ready.");
      return;
    }

    this.promotePendingPlayers(room, result.promotedPlayerIds ?? []);
    if (room.game.currentStatus === "playing") {
      this.startRoomLoop(room);
    }
    this.broadcastRoomState(room);
  }

  private playerIdForSocket(room: RoomRecord | undefined, socket: RoomSocket): PlayerId | null {
    if (!room) {
      return null;
    }

    return room.playerIds.find((playerId) => room.players[playerId] === socket.id) ?? null;
  }

  private startRoomLoop(room: RoomRecord): void {
    if (!this.autoTick || room.timer !== null) {
      return;
    }

    room.timer = setInterval(() => {
      if (room.game.currentStatus !== "playing") {
        return;
      }
      this.tickRoom(room.roomId, this.tickMs);
    }, this.tickMs);
  }

  private stopRoomLoop(room: RoomRecord): void {
    if (room.timer === null) {
      return;
    }

    clearInterval(room.timer);
    room.timer = null;
  }

  private submitMapVote(socket: RoomSocket, payload: ClientMapVotePayload): void {
    const room = this.rooms.get(payload.roomId);
    const playerId = this.playerIdForSocket(room, socket);

    if (!room || !playerId) {
      this.emitError(socket, payload.roomId, "not-in-room", "Only assigned room players can vote.");
      return;
    }

    const result = room.game.submitMapVote(playerId, payload, playerIdsWithPending(room));
    if (!result.changed) {
      this.emitError(socket, payload.roomId, "invalid-room-state", "Room is not accepting map votes.");
      return;
    }

    this.promotePendingPlayers(room, result.promotedPlayerIds ?? []);
    if (room.game.currentStatus === "playing") {
      this.startRoomLoop(room);
    }
    this.broadcastRoomState(room);
  }

  private requestNewSession(socket: RoomSocket, payload: ClientNewSessionRequestPayload): void {
    const room = this.rooms.get(payload.roomId);
    const playerId = this.playerIdForSocket(room, socket);

    if (!room || !playerId) {
      this.emitError(
        socket,
        payload.roomId,
        "not-in-room",
        "Only active room players can request New Session.",
      );
      return;
    }

    if (!this.roomCanRestart(room)) {
      this.emitError(socket, payload.roomId, "invalid-room-state", "Room cannot restart from this state.");
      return;
    }

    if (!room.newSessionRequest) {
      room.newSessionRequest = {
        requestedByPlayerId: playerId,
        requestedByClientId: socket.id,
        requestedAt: this.now().toISOString(),
        requiredPlayerIds: [...room.playerIds],
        agreedPlayerIds: [playerId],
      };
    } else {
      this.addNewSessionAgreement(room, playerId);
    }

    this.completeNewSessionIfReady(room);
    this.broadcastRoomState(room);
  }

  private agreeNewSession(socket: RoomSocket, payload: ClientNewSessionAgreePayload): void {
    const room = this.rooms.get(payload.roomId);
    const playerId = this.playerIdForSocket(room, socket);

    if (!room || !playerId) {
      this.emitError(
        socket,
        payload.roomId,
        "not-in-room",
        "Only active room players can agree to New Session.",
      );
      return;
    }

    if (!this.roomCanRestart(room)) {
      this.emitError(socket, payload.roomId, "invalid-room-state", "Room cannot restart from this state.");
      return;
    }

    if (!room.newSessionRequest) {
      this.emitError(socket, payload.roomId, "invalid-room-state", "No New Session request is pending.");
      return;
    }

    this.addNewSessionAgreement(room, playerId);
    this.completeNewSessionIfReady(room);
    this.broadcastRoomState(room);
  }

  private addNewSessionAgreement(room: RoomRecord, playerId: PlayerId): void {
    if (
      !room.newSessionRequest ||
      !room.newSessionRequest.requiredPlayerIds.includes(playerId) ||
      room.newSessionRequest.agreedPlayerIds.includes(playerId)
    ) {
      return;
    }

    room.newSessionRequest = {
      ...room.newSessionRequest,
      agreedPlayerIds: [...room.newSessionRequest.agreedPlayerIds, playerId],
    };
  }

  private completeNewSessionIfReady(room: RoomRecord): void {
    const request = room.newSessionRequest;
    if (!request) {
      return;
    }

    const agreed = new Set(request.agreedPlayerIds);
    if (!request.requiredPlayerIds.every((playerId) => agreed.has(playerId))) {
      return;
    }

    const result = room.game.restart(playerIdsWithPending(room));
    if (!result.changed) {
      return;
    }

    room.newSessionRequest = null;
    this.promotePendingPlayers(room, result.promotedPlayerIds ?? []);
    if (room.game.currentStatus === "playing") {
      this.startRoomLoop(room);
    }
  }

  private roomCanRestart(room: RoomRecord): boolean {
    return (
      room.game.currentStatus !== "waiting" &&
      room.game.currentStatus !== "ended" &&
      room.game.currentStatus !== "abandoned"
    );
  }

  private promotePendingPlayers(room: RoomRecord, promotedPlayerIds: PlayerId[]): void {
    if (promotedPlayerIds.length === 0) {
      return;
    }

    const promotedSet = new Set(promotedPlayerIds);
    const promotedPendingPlayers = room.pendingPlayers.filter((pendingPlayer) =>
      promotedSet.has(pendingPlayer.reservedPlayerId),
    );

    if (promotedPendingPlayers.length === 0) {
      return;
    }

    room.playerIds = room.game.currentPlayerIds;
    for (const pendingPlayer of promotedPendingPlayers) {
      const playerId = pendingPlayer.reservedPlayerId;
      const socket = this.io.sockets.sockets.get(pendingPlayer.clientId) as RoomSocket | undefined;
      room.players[playerId] = pendingPlayer.clientId;
      room.playerDisplayNames[playerId] = pendingPlayer.displayName;

      if (socket) {
        socket.data.roomId = room.roomId;
        socket.data.playerId = playerId;
        socket.data.roomRole = "player";
        socket.data.reservedPlayerId = undefined;
        socket.join(room.roomId);
        socket.emit(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
          roomId: room.roomId,
          clientId: pendingPlayer.clientId,
          role: "player",
          playerId,
          roomStatus: room.game.currentStatus,
          setup: room.game.setup,
        });
      }
    }

    room.pendingPlayers = room.pendingPlayers.filter(
      (pendingPlayer) => !promotedSet.has(pendingPlayer.reservedPlayerId),
    );
  }
}

function createPlayersSnapshot(room: RoomRecord): RoomPlayersSnapshot {
  const gameState = room.game.currentGameState;

  return room.playerIds.map((playerId) => ({
    playerId,
    clientId: room.players[playerId] ?? null,
    displayName: room.playerDisplayNames[playerId] ?? playerId.toUpperCase(),
    connected: room.players[playerId] !== null,
    roundStatus: gameState?.tanks[playerId]?.alive === false ? "spectating" : "active",
  }));
}

function firstOpenPlayerId(players: Partial<Record<PlayerId, string | null>>): PlayerId | null {
  return (Object.keys(players) as PlayerId[]).find((playerId) => players[playerId] === null) ?? null;
}

function firstOpenReservedPlayerId(room: RoomRecord): PlayerId | null {
  if (!isSupportedPendingCapacity(room.capacity)) {
    return null;
  }

  const occupiedPlayerIds = new Set<PlayerId>([
    ...room.playerIds,
    ...room.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId),
  ]);

  return getPlayerIdsForCapacity(room.capacity).find((playerId) => !occupiedPlayerIds.has(playerId)) ?? null;
}

function playerIdsWithPending(room: RoomRecord): PlayerId[] {
  return [
    ...room.playerIds,
    ...room.pendingPlayers.map((pendingPlayer) => pendingPlayer.reservedPlayerId),
  ];
}

function hasAllAssignedPlayers(room: RoomRecord): boolean {
  return room.playerIds.every((playerId) => room.players[playerId] !== null);
}

function isSupportedPendingCapacity(capacity: number): capacity is SupportedRoomCapacity {
  return capacity === 4 || capacity === 5 || capacity === 6;
}

function normalizeRoomId(roomId: string | undefined): string {
  return typeof roomId === "string" ? roomId.trim() : "";
}
