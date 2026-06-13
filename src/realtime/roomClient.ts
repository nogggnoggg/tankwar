import { io, type Socket } from "socket.io-client";
import type { MapId, PlayerId, PlayerInput } from "../game/types";
import {
  REALTIME_EVENTS,
  type ClientSetupSnapshot,
  type ClientToServerEvents,
  type RoomRole,
  type ServerMatchEndedPayload,
  type ServerRoomErrorPayload,
  type ServerRoomStatePayload,
  type ServerToClientEvents,
} from "./events";

export type RoomClientStatus =
  | "idle"
  | "joining"
  | "joined"
  | "ended"
  | "error"
  | "disconnected";

export interface RoomClientState {
  errorMessage: string | null;
  matchEnded: ServerMatchEndedPayload | null;
  playerId: PlayerId | null;
  reservedPlayerId: PlayerId | null;
  role: RoomRole | null;
  roomId: string | null;
  roomState: ServerRoomStatePayload | null;
  status: RoomClientStatus;
}

export interface RoomClientOptions {
  getSetupSnapshot: () => ClientSetupSnapshot;
  onStateChange: (state: RoomClientState) => void;
}

export interface RoomClient {
  agreeNewSession: () => void;
  connect: () => void;
  disconnect: () => void;
  joinRoom: (roomId: string) => void;
  requestNewSession: () => void;
  sendMapVote: (mapId: MapId) => void;
  sendPlayerInput: (input: PlayerInput) => void;
  sendReady: () => void;
}

type RoomSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const INITIAL_ROOM_CLIENT_STATE: RoomClientState = {
  errorMessage: null,
  matchEnded: null,
  playerId: null,
  reservedPlayerId: null,
  role: null,
  roomId: null,
  roomState: null,
  status: "idle",
};

export function createRoomClient(options: RoomClientOptions): RoomClient {
  const socket: RoomSocket = io("/", {
    autoConnect: false,
    forceNew: true,
    reconnectionAttempts: 2,
    timeout: 1500,
  });
  let pendingRoomId: string | null = null;
  let sequence = 0;
  let state = { ...INITIAL_ROOM_CLIENT_STATE };

  const updateState = (nextState: Partial<RoomClientState>) => {
    state = {
      ...state,
      ...nextState,
    };
    options.onStateChange(state);
  };

  const clearRoomMembership = (): Partial<RoomClientState> => ({
    matchEnded: null,
    playerId: null,
    reservedPlayerId: null,
    role: null,
    roomId: null,
    roomState: null,
  });

  const emitJoinRoom = (roomId: string) => {
    const normalizedRoomId = normalizeRoomId(roomId);
    if (!normalizedRoomId) {
      updateState({
        errorMessage: "Room id is required.",
        status: "error",
      });
      return;
    }

    socket.emit(REALTIME_EVENTS.CLIENT_JOIN_ROOM, {
      roomId: normalizedRoomId,
      setup: options.getSetupSnapshot(),
    });
  };

  socket.on("connect", () => {
    if (pendingRoomId) {
      emitJoinRoom(pendingRoomId);
    } else {
      updateState({ errorMessage: null, status: "idle" });
    }
  });

  socket.on("connect_error", (error) => {
    updateState({
      errorMessage: error.message,
      status: "error",
    });
  });

  socket.on("disconnect", () => {
    updateState({
      ...clearRoomMembership(),
      status: "disconnected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_JOINED, (payload) => {
    pendingRoomId = null;
    sequence = 0;
    updateState({
      errorMessage: null,
      matchEnded: null,
      playerId: payload.playerId,
      reservedPlayerId: payload.reservedPlayerId ?? null,
      role: payload.role,
      roomId: payload.roomId,
      status: "joined",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_STATE, (payload) => {
    updateState({
      errorMessage: payload.errorMessage ?? null,
      roomId: payload.roomId,
      roomState: payload,
      status: payload.roomStatus === "ended" ? "ended" : "joined",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_MATCH_ENDED, (payload) => {
    updateState({
      errorMessage: null,
      matchEnded: payload,
      roomId: payload.roomId,
      status: "ended",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_ERROR, (payload: ServerRoomErrorPayload) => {
    updateState({
      errorMessage: payload.message,
      roomId: payload.roomId ?? state.roomId,
      status: "error",
    });
  });

  return {
    agreeNewSession: () => {
      if (!canSendPlayerRoomCommand(socket, state)) {
        return;
      }

      socket.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, {
        roomId: state.roomId,
      });
    },
    connect: () => {
      if (!socket.connected) {
        socket.connect();
      }
    },
    disconnect: () => {
      pendingRoomId = null;
      socket.disconnect();
    },
    joinRoom: (roomId: string) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      if (!normalizedRoomId) {
        updateState({
          errorMessage: "Room id is required.",
          status: "error",
        });
        return;
      }

      pendingRoomId = normalizedRoomId;
      updateState({
        errorMessage: null,
        matchEnded: null,
        playerId: null,
        reservedPlayerId: null,
        role: null,
        roomId: normalizedRoomId,
        roomState: null,
        status: "joining",
      });

      if (socket.connected) {
        emitJoinRoom(normalizedRoomId);
        return;
      }

      socket.connect();
    },
    requestNewSession: () => {
      if (!canSendPlayerRoomCommand(socket, state)) {
        return;
      }

      socket.emit(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, {
        roomId: state.roomId,
      });
    },
    sendMapVote: (mapId: MapId) => {
      if (!canSendPlayerRoomCommand(socket, state)) {
        return;
      }

      socket.emit(REALTIME_EVENTS.CLIENT_MAP_VOTE, {
        roomId: state.roomId,
        mapId,
      });
    },
    sendPlayerInput: (input: PlayerInput) => {
      if (
        !canSendPlayerRoomCommand(socket, state) ||
        !state.playerId ||
        state.status === "ended"
      ) {
        return;
      }

      sequence += 1;
      socket.emit(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
        roomId: state.roomId,
        input,
        sequence,
        sentAt: new Date().toISOString(),
      });
    },
    sendReady: () => {
      if (!canSendPlayerRoomCommand(socket, state)) {
        return;
      }

      socket.emit(REALTIME_EVENTS.CLIENT_ROOM_READY, {
        roomId: state.roomId,
      });
    },
  };
}

function canSendPlayerRoomCommand(socket: RoomSocket, state: RoomClientState): state is RoomClientState & {
  roomId: string;
  role: "player";
} {
  return Boolean(socket.connected && state.roomId && state.role === "player" && state.status === "joined");
}

function normalizeRoomId(roomId: string): string {
  return roomId.trim();
}
