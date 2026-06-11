import { io, type Socket } from "socket.io-client";
import {
  REALTIME_EVENTS,
  type ClientSetupSnapshot,
  type ClientToServerEvents,
  type ServerTestMessagePayload,
  type ServerToClientEvents,
} from "./events";

export type RealtimeConnectionStatus = "connecting" | "connected" | "disconnected" | "unavailable";

export interface RealtimeClientState {
  clientId: string | null;
  connectedClients: number;
  errorMessage: string | null;
  lastMessage: ServerTestMessagePayload | null;
  status: RealtimeConnectionStatus;
}

export interface RealtimeClientOptions {
  getSetupSnapshot: () => ClientSetupSnapshot;
  onStateChange: (state: RealtimeClientState) => void;
}

export interface RealtimeClient {
  connect: () => void;
  disconnect: () => void;
  sendHello: (setup: ClientSetupSnapshot) => void;
  sendTestMessage: (message: string) => void;
}

type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const INITIAL_REALTIME_STATE: RealtimeClientState = {
  clientId: null,
  connectedClients: 0,
  errorMessage: null,
  lastMessage: null,
  status: "connecting",
};

export function createRealtimeClient(options: RealtimeClientOptions): RealtimeClient {
  const socket: RealtimeSocket = io("/", {
    autoConnect: false,
    forceNew: true,
    reconnectionAttempts: 2,
    timeout: 1500,
  });
  let state = { ...INITIAL_REALTIME_STATE };

  const updateState = (nextState: Partial<RealtimeClientState>) => {
    state = {
      ...state,
      ...nextState,
    };
    options.onStateChange(state);
  };

  const sendHello = (setup: ClientSetupSnapshot) => {
    if (!socket.connected) {
      return;
    }

    socket.emit(REALTIME_EVENTS.CLIENT_HELLO, {
      clientVersion: "phase-2-local",
      setup,
    });
  };

  socket.on("connect", () => {
    updateState({
      clientId: socket.id ?? null,
      errorMessage: null,
      status: "connected",
    });
    sendHello(options.getSetupSnapshot());
  });

  socket.on("connect_error", (error) => {
    updateState({
      clientId: null,
      connectedClients: 0,
      errorMessage: error.message,
      status: "unavailable",
    });
  });

  socket.on("disconnect", () => {
    updateState({
      clientId: null,
      connectedClients: 0,
      status: "disconnected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_WELCOME, (payload) => {
    updateState({
      clientId: payload.clientId,
      connectedClients: payload.connectedClients,
      errorMessage: null,
      status: "connected",
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_CLIENT_COUNT, (payload) => {
    updateState({
      connectedClients: payload.connectedClients,
    });
  });

  socket.on(REALTIME_EVENTS.SERVER_TEST_MESSAGE, (payload) => {
    updateState({
      lastMessage: payload,
    });
  });

  return {
    connect: () => {
      updateState({ status: "connecting" });
      socket.connect();
    },
    disconnect: () => socket.disconnect(),
    sendHello,
    sendTestMessage: (message: string) => {
      if (!socket.connected || message.trim().length === 0) {
        return;
      }

      socket.emit(REALTIME_EVENTS.CLIENT_TEST_MESSAGE, {
        message,
        sentAt: new Date().toISOString(),
      });
    },
  };
}
