import type { Server as SocketIOServer, Socket } from "socket.io";
import {
  REALTIME_EVENTS,
  hasLobbyChatText,
  isSupportedLobbyRoomCapacity,
  type ClientCreateRoomPayload,
  type ClientKickRoomPlayerPayload,
  type ClientSetupSnapshot,
  type ClientToServerEvents,
  type InterServerEvents,
  type LobbyChatMessagePayload,
  type LobbyErrorCode,
  type LobbyParticipantPayload,
  type LobbyPlayerSnapshot,
  type LobbyRoomCapacity,
  type LobbyRoomStatus,
  type LobbyRoomSummaryPayload,
  type RoomRole,
  type ServerLobbyStatePayload,
  type ServerRoomClosedPayload,
  type ServerRoomStagingStatePayload,
  type ServerToClientEvents,
  type SocketData,
} from "./events";
import { normalizeRoomSetup } from "./gameLoop";

type LobbySocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type LobbyIo = SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export interface LobbyManagerOptions {
  joinPlayingRoom?: (options: JoinPlayingRoomFromLobbyOptions) => JoinPlayingRoomFromLobbyResult | null;
  leavePlayingRoom?: (options: LeavePlayingRoomFromLobbyOptions) => void;
  now?: () => Date;
  startGameplay?: (options: StartGameplayFromLobbyOptions) => void;
}

export interface LobbyManager {
  attachSocket: (socket: LobbySocket) => void;
  close: () => void;
  getLobbyStateForTest: () => ServerLobbyStatePayload;
  getRoomStagingStateForTest: (roomId: string) => ServerRoomStagingStatePayload | null;
}

interface LobbyPlayerRecord {
  clientId: string;
  displayName: string;
  inRoomId: string | null;
}

interface LobbyRoomRecord {
  capacity: LobbyRoomCapacity;
  hostClientId: string;
  pendingClientIds: string[];
  participantIds: string[];
  readyClientIds: Set<string>;
  roomId: string;
  roomName: string;
  setup: ClientSetupSnapshot;
  spectatorClientIds: string[];
  status: LobbyRoomStatus;
}

export interface StartGameplayFromLobbyOptions {
  capacity: LobbyRoomCapacity;
  participants: LobbyParticipantPayload[];
  roomId: string;
  setup: ClientSetupSnapshot;
}

export interface JoinPlayingRoomFromLobbyOptions {
  clientId: string;
  displayName: string;
  roomId: string;
}

export interface JoinPlayingRoomFromLobbyResult {
  role: RoomRole;
}

export interface LeavePlayingRoomFromLobbyOptions {
  clientId: string;
  roomId: string;
}

const DEFAULT_ROOM_CAPACITY: LobbyRoomCapacity = 4;
const MAX_DISPLAY_NAME_LENGTH = 24;
const MAX_ROOM_NAME_LENGTH = 32;
const MAX_RECENT_CHAT_MESSAGES = 50;

export function createLobbyManager(io: LobbyIo, options: LobbyManagerOptions = {}): LobbyManager {
  const manager = new InMemoryLobbyManager(io, options);
  return {
    attachSocket: (socket) => manager.attachSocket(socket),
    close: () => manager.close(),
    getLobbyStateForTest: () => manager.createLobbyStatePayload(),
    getRoomStagingStateForTest: (roomId) => manager.getRoomStagingState(roomId),
  };
}

class InMemoryLobbyManager {
  private chatSequence = 0;
  private readonly chatMessages: LobbyChatMessagePayload[] = [];
  private readonly io: LobbyIo;
  private readonly joinPlayingRoom?: (options: JoinPlayingRoomFromLobbyOptions) => JoinPlayingRoomFromLobbyResult | null;
  private readonly leavePlayingRoom?: (options: LeavePlayingRoomFromLobbyOptions) => void;
  private readonly now: () => Date;
  private readonly startGameplay?: (options: StartGameplayFromLobbyOptions) => void;
  private roomSequence = 0;
  private readonly players = new Map<string, LobbyPlayerRecord>();
  private readonly rooms = new Map<string, LobbyRoomRecord>();

  constructor(io: LobbyIo, options: LobbyManagerOptions) {
    this.io = io;
    this.joinPlayingRoom = options.joinPlayingRoom;
    this.leavePlayingRoom = options.leavePlayingRoom;
    this.now = options.now ?? (() => new Date());
    this.startGameplay = options.startGameplay;
  }

  attachSocket(socket: LobbySocket): void {
    socket.emit(REALTIME_EVENTS.SERVER_LOBBY_STATE, this.createLobbyStatePayload());

    socket.on(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, (payload) => {
      const player = this.ensurePlayer(socket);
      const nextName = normalizeDisplayName(payload.displayName, socket.id);
      player.displayName = nextName;
      socket.data.displayName = nextName;
      this.broadcastRoomIfNeeded(player.inRoomId);
      this.broadcastLobbyState();
    });

    socket.on(REALTIME_EVENTS.CLIENT_SEND_LOBBY_CHAT, (payload) => {
      if (!hasLobbyChatText(payload)) {
        return;
      }

      const player = this.ensurePlayer(socket);
      const message: LobbyChatMessagePayload = {
        messageId: `msg-${++this.chatSequence}`,
        clientId: socket.id,
        displayName: player.displayName,
        message: payload.message.trim(),
        sentAt: this.now().toISOString(),
      };
      this.chatMessages.push(message);
      if (this.chatMessages.length > MAX_RECENT_CHAT_MESSAGES) {
        this.chatMessages.shift();
      }
      this.io.emit(REALTIME_EVENTS.SERVER_LOBBY_CHAT_MESSAGE, message);
      this.broadcastLobbyState();
    });

    socket.on(REALTIME_EVENTS.CLIENT_CREATE_ROOM, (payload) =>
      this.createRoom(socket, this.ensurePlayer(socket), payload),
    );
    socket.on(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, (payload) =>
      this.joinRoom(socket, this.ensurePlayer(socket), payload.roomId),
    );
    socket.on(REALTIME_EVENTS.CLIENT_ROOM_READY, (payload) => {
      const player = this.players.get(socket.id);
      if (player) {
        this.markReady(socket, player, payload.roomId);
      }
    });
    socket.on(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, (payload) => {
      const player = this.players.get(socket.id);
      if (player) {
        this.leaveRoom(socket, player, payload.roomId, "client-exit");
      }
    });
    socket.on(REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER, (payload) => {
      const player = this.players.get(socket.id);
      if (player) {
        this.kickPlayer(socket, player, payload);
      }
    });
    socket.on("disconnect", () => this.disconnectSocket(socket));
  }

  close(): void {
    this.players.clear();
    this.rooms.clear();
    this.chatMessages.length = 0;
  }

  createLobbyStatePayload(): ServerLobbyStatePayload {
    return {
      players: Array.from(this.players.values())
        .map((player): LobbyPlayerSnapshot => ({ ...player }))
        .sort((left, right) => left.clientId.localeCompare(right.clientId)),
      rooms: Array.from(this.rooms.values())
        .map((room) => this.createRoomSummary(room))
        .sort((left, right) => left.roomId.localeCompare(right.roomId)),
      recentChatMessages: [...this.chatMessages],
    };
  }

  getRoomStagingState(roomId: string): ServerRoomStagingStatePayload | null {
    const room = this.rooms.get(roomId);
    return room ? this.createRoomStagingPayload(room) : null;
  }

  private createRoom(
    socket: LobbySocket,
    player: LobbyPlayerRecord,
    payload: ClientCreateRoomPayload,
  ): void {
    const capacity = isSupportedLobbyRoomCapacity(payload.capacity)
      ? payload.capacity
      : DEFAULT_ROOM_CAPACITY;

    if (!isSupportedLobbyRoomCapacity(payload.capacity)) {
      this.emitError(socket, undefined, "invalid-payload", "Room capacity must be 4, 5, or 6.");
      return;
    }

    this.leaveCurrentRoom(socket, player, "create-room");

    const roomId = `room-${++this.roomSequence}`;
    const roomName = normalizeRoomName(payload.roomName, roomId);
    const room: LobbyRoomRecord = {
      capacity,
      hostClientId: socket.id,
      pendingClientIds: [],
      participantIds: [socket.id],
      readyClientIds: new Set<string>(),
      roomId,
      roomName,
      setup: normalizeRoomSetup(payload.setup),
      spectatorClientIds: [],
      status: "waiting",
    };
    this.rooms.set(roomId, room);
    player.inRoomId = roomId;
    socket.data.stagingRoomId = roomId;
    socket.join(roomChannel(roomId));

    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private joinRoom(socket: LobbySocket, player: LobbyPlayerRecord, roomId: string): void {
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (!room) {
      this.emitError(socket, roomId, "room-not-found", "Room was not found.");
      return;
    }

    if (room.status === "playing") {
      this.leaveCurrentRoom(socket, player, "join-room");
      const result = this.joinPlayingRoom?.({
        clientId: socket.id,
        displayName: player.displayName,
        roomId: room.roomId,
      });

      if (!result) {
        this.emitError(socket, room.roomId, "invalid-room-state", "Room is not accepting players.");
        return;
      }

      player.inRoomId = room.roomId;
      if (result.role === "pending-player" && !room.pendingClientIds.includes(socket.id)) {
        room.pendingClientIds.push(socket.id);
      }
      if (result.role === "spectator" && !room.spectatorClientIds.includes(socket.id)) {
        room.spectatorClientIds.push(socket.id);
      }
      this.broadcastLobbyState();
      return;
    }

    if (room.status !== "waiting") {
      this.emitError(socket, room.roomId, "invalid-room-state", "Room is not accepting players.");
      return;
    }

    if (room.participantIds.length >= room.capacity) {
      this.emitError(socket, room.roomId, "room-full", "Room is full.");
      return;
    }

    this.leaveCurrentRoom(socket, player, "join-room");

    room.participantIds.push(socket.id);
    room.readyClientIds.delete(socket.id);
    player.inRoomId = room.roomId;
    socket.data.stagingRoomId = room.roomId;
    socket.join(roomChannel(room.roomId));

    this.updateRoomStatus(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private markReady(socket: LobbySocket, player: LobbyPlayerRecord, roomId: string): void {
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (room?.status === "playing") {
      return;
    }

    if (!room || !room.participantIds.includes(socket.id)) {
      if (player.inRoomId === null) {
        return;
      }
      this.emitError(socket, roomId, "not-in-room", "Only room participants can ready.");
      return;
    }

    room.readyClientIds.add(socket.id);
    const previousStatus = room.status;
    this.updateRoomStatus(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
    if (previousStatus !== "ready-to-start" && room.status === "ready-to-start") {
      this.startGameplay?.({
        capacity: room.capacity,
        participants: this.createRoomStagingPayload(room).participants,
        roomId: room.roomId,
        setup: room.setup,
      });
      room.status = "playing";
      this.broadcastLobbyState();
    }
  }

  private kickPlayer(
    socket: LobbySocket,
    _player: LobbyPlayerRecord,
    payload: ClientKickRoomPlayerPayload,
  ): void {
    const room = this.rooms.get(normalizeRoomId(payload.roomId));
    if (!room || !room.participantIds.includes(socket.id)) {
      this.emitError(socket, payload.roomId, "not-in-room", "Only room participants can kick.");
      return;
    }

    if (room.hostClientId !== socket.id) {
      this.emitError(socket, room.roomId, "not-room-hoster", "Only the room hoster can kick players.");
      return;
    }

    if (room.readyClientIds.has(payload.targetClientId)) {
      this.emitError(socket, room.roomId, "invalid-room-state", "Ready players cannot be kicked.");
      return;
    }

    if (!room.participantIds.includes(payload.targetClientId) || payload.targetClientId === socket.id) {
      this.emitError(socket, room.roomId, "not-in-room", "Kick target is not in the room.");
      return;
    }

    this.removeParticipant(room, payload.targetClientId);
    const targetSocket = this.io.sockets.sockets.get(payload.targetClientId) as LobbySocket | undefined;
    targetSocket?.emit(REALTIME_EVENTS.SERVER_ROOM_KICKED, {
      roomId: room.roomId,
      targetClientId: payload.targetClientId,
      message: "You were removed from the room.",
    });
    this.updateRoomStatus(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private leaveRoom(
    socket: LobbySocket,
    player: LobbyPlayerRecord,
    roomId: string,
    reason: "client-exit" | "disconnect",
  ): void {
    const normalizedRoomId = normalizeRoomId(roomId);
    if (player.inRoomId !== normalizedRoomId) {
      this.emitError(socket, normalizedRoomId, "not-in-room", "Only room participants can leave.");
      return;
    }

    this.leaveCurrentRoom(socket, player, reason);
  }

  private leaveCurrentRoom(
    socket: LobbySocket,
    player: LobbyPlayerRecord,
    reason: "client-exit" | "disconnect" | "create-room" | "join-room",
  ): void {
    const roomId = player.inRoomId;
    if (!roomId) {
      return;
    }

    const room = this.rooms.get(roomId);
    if (!room) {
      this.leavePlayingRoom?.({ clientId: socket.id, roomId });
      player.inRoomId = null;
      socket.data.stagingRoomId = undefined;
      this.broadcastLobbyState();
      return;
    }

    if (room.status === "playing") {
      this.removeParticipant(room, socket.id);
      this.leavePlayingRoom?.({ clientId: socket.id, roomId: room.roomId });
      if (
        room.participantIds.length === 0 &&
        room.pendingClientIds.length === 0 &&
        room.spectatorClientIds.length === 0
      ) {
        this.rooms.delete(room.roomId);
      }
      this.broadcastLobbyState();
      return;
    }

    if (room.hostClientId === socket.id) {
      const closeReason = reason === "disconnect" ? "host-disconnect" : "host-exit";
      this.closeRoom(room, closeReason);
      return;
    }

    this.removeParticipant(room, socket.id);
    socket.leave(roomChannel(room.roomId));
    player.inRoomId = null;
    socket.data.stagingRoomId = undefined;
    this.updateRoomStatus(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private closeRoom(room: LobbyRoomRecord, reason: ServerRoomClosedPayload["reason"]): void {
    const payload: ServerRoomClosedPayload = {
      roomId: room.roomId,
      reason,
      message: reason === "host-disconnect" ? "Room closed because the hoster disconnected." : "Room closed because the hoster left.",
    };

    for (const clientId of room.participantIds) {
      const player = this.players.get(clientId);
      if (player) {
        player.inRoomId = null;
      }
      const participantSocket = this.io.sockets.sockets.get(clientId) as LobbySocket | undefined;
      if (participantSocket) {
        participantSocket.data.stagingRoomId = undefined;
        participantSocket.leave(roomChannel(room.roomId));
        participantSocket.emit(REALTIME_EVENTS.SERVER_ROOM_CLOSED, payload);
      }
    }

    this.rooms.delete(room.roomId);
    this.broadcastLobbyState();
  }

  private disconnectSocket(socket: LobbySocket): void {
    const player = this.players.get(socket.id);
    if (!player) {
      return;
    }

    if (player.inRoomId) {
      this.leaveCurrentRoom(socket, player, "disconnect");
    }

    this.players.delete(socket.id);
    this.broadcastLobbyState();
  }

  private removeParticipant(room: LobbyRoomRecord, clientId: string): void {
    room.participantIds = room.participantIds.filter((participantId) => participantId !== clientId);
    room.pendingClientIds = room.pendingClientIds.filter((pendingClientId) => pendingClientId !== clientId);
    room.spectatorClientIds = room.spectatorClientIds.filter(
      (spectatorClientId) => spectatorClientId !== clientId,
    );
    room.readyClientIds.delete(clientId);
    const player = this.players.get(clientId);
    if (player?.inRoomId === room.roomId) {
      player.inRoomId = null;
    }
    const participantSocket = this.io.sockets.sockets.get(clientId) as LobbySocket | undefined;
    if (participantSocket?.data.stagingRoomId === room.roomId) {
      participantSocket.data.stagingRoomId = undefined;
      participantSocket.leave(roomChannel(room.roomId));
    }
  }

  private updateRoomStatus(room: LobbyRoomRecord): void {
    room.status =
      room.participantIds.length >= 2 &&
      room.participantIds.every((clientId) => room.readyClientIds.has(clientId))
        ? "ready-to-start"
        : "waiting";
  }

  private broadcastLobbyState(): void {
    this.io.emit(REALTIME_EVENTS.SERVER_LOBBY_STATE, this.createLobbyStatePayload());
  }

  private broadcastRoomIfNeeded(roomId: string | null): void {
    if (!roomId) {
      return;
    }

    const room = this.rooms.get(roomId);
    if (room) {
      this.broadcastRoom(room);
    }
  }

  private broadcastRoom(room: LobbyRoomRecord): void {
    this.io.to(roomChannel(room.roomId)).emit(
      REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE,
      this.createRoomStagingPayload(room),
    );
  }

  private createRoomSummary(room: LobbyRoomRecord): LobbyRoomSummaryPayload {
    const host = this.players.get(room.hostClientId);
    const joinedCount =
      room.status === "playing"
        ? room.participantIds.length + room.pendingClientIds.length
        : room.participantIds.length;

    return {
      roomId: room.roomId,
      roomName: room.roomName,
      hostClientId: room.hostClientId,
      hostDisplayName: host?.displayName ?? defaultDisplayName(room.hostClientId),
      capacity: room.capacity,
      joinedCount,
      selectedStartingMapId: room.setup.selectedStartingMapId,
      status: room.status,
    };
  }

  private createRoomStagingPayload(room: LobbyRoomRecord): ServerRoomStagingStatePayload {
    return {
      roomId: room.roomId,
      roomName: room.roomName,
      capacity: room.capacity,
      hostClientId: room.hostClientId,
      selectedStartingMapId: room.setup.selectedStartingMapId,
      participants: room.participantIds.map((clientId): LobbyParticipantPayload => {
        const player = this.players.get(clientId);
        return {
          clientId,
          displayName: player?.displayName ?? defaultDisplayName(clientId),
          ready: room.readyClientIds.has(clientId),
          hoster: clientId === room.hostClientId,
        };
      }),
      readyClientIds: room.participantIds.filter((clientId) => room.readyClientIds.has(clientId)),
      status: room.status,
    };
  }

  private emitError(
    socket: LobbySocket,
    roomId: string | undefined,
    code: LobbyErrorCode,
    message: string,
  ): void {
    socket.emit(REALTIME_EVENTS.SERVER_LOBBY_ERROR, {
      roomId,
      code,
      message,
    });
  }

  private ensurePlayer(socket: LobbySocket): LobbyPlayerRecord {
    const existing = this.players.get(socket.id);
    if (existing) {
      return existing;
    }

    const player: LobbyPlayerRecord = {
      clientId: socket.id,
      displayName: defaultDisplayName(socket.id),
      inRoomId: null,
    };
    this.players.set(socket.id, player);
    return player;
  }
}

function defaultDisplayName(clientId: string): string {
  return `Player ${clientId.slice(0, 4) || "new"}`;
}

function normalizeDisplayName(displayName: string, clientId: string): string {
  const trimmed = displayName.trim();
  return trimmed.length > 0 ? trimmed.slice(0, MAX_DISPLAY_NAME_LENGTH) : defaultDisplayName(clientId);
}

function normalizeRoomName(roomName: string | undefined, fallback: string): string {
  const trimmed = roomName?.trim() ?? "";
  return trimmed.length > 0 ? trimmed.slice(0, MAX_ROOM_NAME_LENGTH) : fallback;
}

function normalizeRoomId(roomId: string | undefined): string {
  return typeof roomId === "string" ? roomId.trim() : "";
}

function roomChannel(roomId: string): string {
  return `lobby-room:${roomId}`;
}
