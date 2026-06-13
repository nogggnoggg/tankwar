import { io, type Socket } from "socket.io-client";
import type { MapId, PlayerId, PlayerInput } from "../game/types";
import {
  REALTIME_EVENTS,
  type ClientSetupSnapshot,
  type ClientToServerEvents,
  type LobbyChatMessagePayload,
  type LobbyRoomCapacity,
  type RoomRole,
  type ServerLobbyErrorPayload,
  type ServerLobbyStatePayload,
  type ServerMatchEndedPayload,
  type ServerMatchRecordsStatePayload,
  type ServerRoomClosedPayload,
  type ServerRoomErrorPayload,
  type ServerRoomKickedPayload,
  type ServerRoomStatePayload,
  type ServerRoomStagingStatePayload,
  type ServerToClientEvents,
} from "./events";

export type LobbyClientStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "staging"
  | "ready-to-start"
  | "error"
  | "disconnected";

export interface LobbyClientState {
  clientId: string | null;
  errorMessage: string | null;
  lastChatMessage: LobbyChatMessagePayload | null;
  lastClosed: ServerRoomClosedPayload | null;
  lastKicked: ServerRoomKickedPayload | null;
  lobbyState: ServerLobbyStatePayload | null;
  matchEnded: ServerMatchEndedPayload | null;
  matchRecordsState: ServerMatchRecordsStatePayload | null;
  playerId: PlayerId | null;
  reservedPlayerId: PlayerId | null;
  role: RoomRole | null;
  roomId: string | null;
  roomState: ServerRoomStatePayload | null;
  stagingState: ServerRoomStagingStatePayload | null;
  status: LobbyClientStatus;
}

export interface LobbyClientOptions {
  getSetupSnapshot: () => ClientSetupSnapshot;
  onStateChange: (state: LobbyClientState) => void;
}

export interface LobbyClient {
  agreeNewSession: () => void;
  connect: () => void;
  createRoom: (
    roomName: string,
    capacity: LobbyRoomCapacity,
    setupOverride?: ClientSetupSnapshot,
  ) => void;
  disconnect: () => void;
  joinRoom: (roomId: string) => void;
  kickPlayer: (targetClientId: string) => void;
  leaveRoom: () => void;
  requestMatchRecords: (limit?: number) => void;
  requestNewSession: () => void;
  sendMapVote: (mapId: MapId) => void;
  sendChat: (message: string) => void;
  sendPlayerInput: (input: PlayerInput) => void;
  sendReady: () => void;
  setDisplayName: (displayName: string) => void;
}

type LobbySocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const INITIAL_LOBBY_CLIENT_STATE: LobbyClientState = {
  clientId: null,
  errorMessage: null,
  lastChatMessage: null,
  lastClosed: null,
  lastKicked: null,
  lobbyState: null,
  matchEnded: null,
  matchRecordsState: null,
  playerId: null,
  reservedPlayerId: null,
  role: null,
  roomId: null,
  roomState: null,
  stagingState: null,
  status: "idle",
};

export function createLobbyClient(options: LobbyClientOptions): LobbyClient {
  const socket: LobbySocket = io("/", {
    autoConnect: false,
    forceNew: true,
    reconnectionAttempts: 2,
    timeout: 1500,
  });
  let state = { ...INITIAL_LOBBY_CLIENT_STATE };
  let sequence = 0;

  const updateState = (nextState: Partial<LobbyClientState>) => {
    state = {
      ...state,
      ...nextState,
    };
    options.onStateChange(state);
  };

  const clearRoomMembership = (): Partial<LobbyClientState> => ({
    matchEnded: null,
    playerId: null,
    reservedPlayerId: null,
    role: null,
    roomId: null,
    roomState: null,
    stagingState: null,
  });

  const emitIfConnected = (eventName: keyof ClientToServerEvents, payload: unknown) => {
    if (!socket.connected) {
      return;
    }

    socket.emit(eventName, payload as never);
  };

  const requestMatchRecords = (limit = 10) => {
    emitIfConnected(REALTIME_EVENTS.CLIENT_MATCH_RECORDS_REQUEST, { limit });
  };

  socket.on("connect", () => {
    updateState({
      clientId: socket.id ?? null,
      errorMessage: null,
      status: "connected",
    });
    requestMatchRecords();
  });

  socket.on("connect_error", (error) => {
    updateState({
      clientId: null,
      errorMessage: error.message,
      status: "error",
    });
  });

  socket.on("disconnect", () => {
    updateState({
      clientId: null,
      ...clearRoomMembership(),
      status: "disconnected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_LOBBY_STATE, (payload) => {
    const currentPlayer = socket.id
      ? payload.players.find((player) => player.clientId === socket.id)
      : null;
    const currentRoom = state.roomId
      ? payload.rooms.find((room) => room.roomId === state.roomId)
      : null;
    const lostRoomMembership =
      Boolean(state.roomId) &&
      (!currentPlayer ||
        currentPlayer.inRoomId !== state.roomId ||
        (Boolean(state.stagingState) && !currentRoom));

    updateState({
      errorMessage: null,
      lobbyState: payload,
      ...(lostRoomMembership
        ? {
            lastClosed: null,
            lastKicked: null,
            ...clearRoomMembership(),
          }
        : {}),
      status: lostRoomMembership || !state.stagingState ? "connected" : state.status,
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_LOBBY_CHAT_MESSAGE, (payload) => {
    updateState({
      lastChatMessage: payload,
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_MATCH_RECORDS_STATE, (payload) => {
    updateState({
      matchRecordsState: payload,
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, (payload) => {
    updateState({
      errorMessage: null,
      lastClosed: null,
      lastKicked: null,
      matchEnded: null,
      playerId: null,
      reservedPlayerId: null,
      role: null,
      roomId: payload.roomId,
      roomState: null,
      stagingState: payload,
      status: payload.status === "ready-to-start" ? "ready-to-start" : "staging",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_CLOSED, (payload) => {
    updateState({
      errorMessage: null,
      lastClosed: payload,
      matchEnded: null,
      playerId: null,
      reservedPlayerId: null,
      role: null,
      roomId: null,
      roomState: null,
      stagingState: null,
      status: "connected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_KICKED, (payload) => {
    updateState({
      errorMessage: null,
      lastKicked: payload,
      matchEnded: null,
      playerId: null,
      reservedPlayerId: null,
      role: null,
      roomId: null,
      roomState: null,
      stagingState: null,
      status: "connected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_LOBBY_ERROR, (payload: ServerLobbyErrorPayload) => {
    updateState({
      errorMessage: payload.message,
      status: "error",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_JOINED, (payload) => {
    sequence = 0;
    updateState({
      errorMessage: null,
      lastClosed: null,
      lastKicked: null,
      matchEnded: null,
      playerId: payload.playerId,
      reservedPlayerId: payload.reservedPlayerId ?? null,
      role: payload.role,
      roomId: payload.roomId,
      stagingState: null,
      status: "connected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_ROOM_STATE, (payload) => {
    updateState({
      errorMessage: payload.errorMessage ?? null,
      roomId: payload.roomId,
      roomState: payload,
      stagingState: null,
      status: "connected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_MATCH_ENDED, (payload) => {
    updateState({
      errorMessage: null,
      matchEnded: payload,
      roomId: payload.roomId,
      status: "connected",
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
      if (!canSendPlayerRoomCommand(socket.connected, state)) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE, {
        roomId: state.roomId,
      });
    },
    connect: () => {
      if (!socket.connected) {
        updateState({ status: "connecting" });
        socket.connect();
      }
    },
    createRoom: (roomName, capacity, setupOverride) => {
      emitIfConnected(REALTIME_EVENTS.CLIENT_CREATE_ROOM, {
        roomName,
        capacity,
        setup: setupOverride ?? options.getSetupSnapshot(),
      });
    },
    disconnect: () => {
      socket.disconnect();
    },
    joinRoom: (roomId) => {
      const normalizedRoomId = normalizeText(roomId);
      if (!normalizedRoomId) {
        updateState({
          errorMessage: "Room id is required.",
          status: "error",
        });
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM, {
        roomId: normalizedRoomId,
      });
    },
    kickPlayer: (targetClientId) => {
      if (!state.roomId || !normalizeText(targetClientId)) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER, {
        roomId: state.roomId,
        targetClientId,
      });
    },
    leaveRoom: () => {
      if (!state.roomId) {
        return;
      }

      const leavingRoomId = state.roomId;
      emitIfConnected(REALTIME_EVENTS.CLIENT_LEAVE_ROOM, {
        roomId: leavingRoomId,
      });
      updateState({
        lastClosed: null,
        lastKicked: null,
        ...clearRoomMembership(),
        status: socket.connected ? "connected" : "disconnected",
      });
    },
    requestMatchRecords,
    requestNewSession: () => {
      if (!canSendPlayerRoomCommand(socket.connected, state)) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST, {
        roomId: state.roomId,
      });
    },
    sendMapVote: (mapId) => {
      if (!canSendPlayerRoomCommand(socket.connected, state)) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_MAP_VOTE, {
        roomId: state.roomId,
        mapId,
      });
    },
    sendChat: (message) => {
      if (message.trim().length === 0) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_SEND_LOBBY_CHAT, {
        message,
      });
    },
    sendPlayerInput: (input) => {
      if (
        !canSendPlayerRoomCommand(socket.connected, state) ||
        !state.playerId ||
        state.matchEnded
      ) {
        return;
      }

      sequence += 1;
      emitIfConnected(REALTIME_EVENTS.CLIENT_PLAYER_INPUT, {
        roomId: state.roomId,
        input,
        sequence,
        sentAt: new Date().toISOString(),
      });
    },
    sendReady: () => {
      if (!state.roomId) {
        return;
      }

      if (state.roomState && (state.role !== "player" || state.matchEnded)) {
        return;
      }

      emitIfConnected(REALTIME_EVENTS.CLIENT_ROOM_READY, {
        roomId: state.roomId,
      });
    },
    setDisplayName: (displayName) => {
      emitIfConnected(REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE, {
        displayName,
      });
    },
  };
}

function canSendPlayerRoomCommand(connected: boolean, state: LobbyClientState): state is LobbyClientState & {
  roomId: string;
  role: "player";
  matchEnded: null;
} {
  return Boolean(connected && state.roomId && state.role === "player" && !state.matchEnded);
}

function normalizeText(value: string): string {
  return value.trim();
}
