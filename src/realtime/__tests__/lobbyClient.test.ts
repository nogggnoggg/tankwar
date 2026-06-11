import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialGameState } from "../../game/defaultState";
import { REALTIME_EVENTS, createClientSetupSnapshot } from "../events";
import { createLobbyClient } from "../lobbyClient";

type Listener = (payload?: unknown) => void;

const mockRuntime = vi.hoisted(() => {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const listeners = new Map<string, Listener[]>();
  const socket = {
    connected: false,
    id: "lobby-socket-1",
    connect: vi.fn(() => socket),
    disconnect: vi.fn(() => socket),
    emit: vi.fn((event: string, payload: unknown) => {
      emitted.push({ event, payload });
      return socket;
    }),
    on: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return socket;
    }),
  };

  return {
    emitted,
    reset: () => {
      emitted.splice(0);
      listeners.clear();
      socket.connected = false;
      socket.id = "lobby-socket-1";
      socket.connect.mockClear();
      socket.disconnect.mockClear();
      socket.emit.mockClear();
      socket.on.mockClear();
    },
    socket,
    trigger: (event: string, payload?: unknown) => {
      for (const listener of listeners.get(event) ?? []) {
        listener(payload);
      }
    },
  };
});

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => mockRuntime.socket),
}));

describe("lobby browser client", () => {
  beforeEach(() => {
    mockRuntime.reset();
  });

  it("connects, updates profile, sends chat, creates and joins rooms", () => {
    const setup = createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]);
    const onStateChange = vi.fn();
    const client = createLobbyClient({
      getSetupSnapshot: () => setup,
      onStateChange,
    });

    client.connect();
    mockRuntime.socket.connected = true;
    mockRuntime.trigger("connect");
    client.setDisplayName("Alice");
    client.sendChat(" ready? ");
    client.sendChat("   ");
    client.createRoom("Alpha", 4);
    client.joinRoom(" room-1 ");

    expect(mockRuntime.socket.connect).toHaveBeenCalled();
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: "lobby-socket-1",
        status: "connected",
      }),
    );
    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_SET_PLAYER_PROFILE,
        payload: { displayName: "Alice" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_SEND_LOBBY_CHAT,
        payload: { message: " ready? " },
      },
      {
        event: REALTIME_EVENTS.CLIENT_CREATE_ROOM,
        payload: { roomName: "Alpha", capacity: 4, setup },
      },
      {
        event: REALTIME_EVENTS.CLIENT_JOIN_LOBBY_ROOM,
        payload: { roomId: "room-1" },
      },
    ]);
  });

  it("sends staging ready, leave, and kick after room staging state arrives", () => {
    const client = createLobbyClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });
    mockRuntime.socket.connected = true;
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, {
      roomId: "room-1",
      roomName: "Alpha",
      capacity: 4,
      hostClientId: "lobby-socket-1",
      participants: [
        {
          clientId: "lobby-socket-1",
          displayName: "Alice",
          ready: false,
          hoster: true,
        },
      ],
      readyClientIds: [],
      status: "waiting",
    });

    client.sendReady();
    client.kickPlayer("target-socket");
    client.leaveRoom();

    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_ROOM_READY,
        payload: { roomId: "room-1" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_KICK_ROOM_PLAYER,
        payload: { roomId: "room-1", targetClientId: "target-socket" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_LEAVE_ROOM,
        payload: { roomId: "room-1" },
      },
    ]);
  });

  it("uses the lobby socket for lobby-started gameplay room state and commands", () => {
    const onStateChange = vi.fn();
    const client = createLobbyClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    const gameState = createInitialGameState();
    mockRuntime.socket.connected = true;
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, {
      roomId: "room-1",
      roomName: "Alpha",
      capacity: 4,
      hostClientId: "lobby-socket-1",
      participants: [
        {
          clientId: "lobby-socket-1",
          displayName: "Alice",
          ready: true,
          hoster: true,
        },
      ],
      readyClientIds: ["lobby-socket-1"],
      status: "ready-to-start",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "room-1",
      clientId: "lobby-socket-1",
      role: "player",
      playerId: "p1",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STATE, {
      roomId: "room-1",
      roomStatus: "playing",
      players: [
        {
          playerId: "p1",
          clientId: "lobby-socket-1",
          displayName: "Alice",
          connected: true,
          roundStatus: "active",
        },
        {
          playerId: "p2",
          clientId: "lobby-socket-2",
          displayName: "Bob",
          connected: true,
          roundStatus: "active",
        },
      ],
      pendingPlayers: [],
      spectators: [],
      tick: 1,
      serverTime: "2026-06-08T10:00:00.000Z",
      gameState,
      readyPlayerIds: [],
    });

    client.sendPlayerInput({
      moveForward: true,
      moveBackward: false,
      turnLeft: false,
      turnRight: false,
      fire: false,
    });
    client.sendReady();
    client.sendMapVote("crossfire");

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: "p1",
        role: "player",
        roomId: "room-1",
        roomState: expect.objectContaining({ gameState }),
        stagingState: null,
      }),
    );
    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_PLAYER_INPUT,
        payload: expect.objectContaining({
          roomId: "room-1",
          sequence: 1,
        }),
      },
      {
        event: REALTIME_EVENTS.CLIENT_ROOM_READY,
        payload: { roomId: "room-1" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_MAP_VOTE,
        payload: { roomId: "room-1", mapId: "crossfire" },
      },
    ]);
  });

  it("clears stale staging state when a lobby state confirms membership loss", () => {
    const onStateChange = vi.fn();
    createLobbyClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, {
      roomId: "room-1",
      roomName: "Alpha",
      capacity: 4,
      hostClientId: "host",
      participants: [
        {
          clientId: "lobby-socket-1",
          displayName: "Bob",
          ready: false,
          hoster: false,
        },
      ],
      readyClientIds: [],
      status: "waiting",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_LOBBY_STATE, {
      players: [{ clientId: "lobby-socket-1", displayName: "Bob", inRoomId: null }],
      rooms: [],
      recentChatMessages: [],
    });

    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        roomId: null,
        stagingState: null,
        status: "connected",
      }),
    );
  });

  it("updates state from lobby, chat, staging, closed, kicked, and error events", () => {
    const onStateChange = vi.fn();
    createLobbyClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });

    mockRuntime.trigger(REALTIME_EVENTS.SERVER_LOBBY_STATE, {
      players: [{ clientId: "lobby-socket-1", displayName: "Alice", inRoomId: null }],
      rooms: [],
      recentChatMessages: [],
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_LOBBY_CHAT_MESSAGE, {
      messageId: "msg-1",
      clientId: "lobby-socket-1",
      displayName: "Alice",
      message: "ready?",
      sentAt: "2026-06-09T10:00:00.000Z",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STAGING_STATE, {
      roomId: "room-1",
      roomName: "Alpha",
      capacity: 4,
      hostClientId: "lobby-socket-1",
      participants: [],
      readyClientIds: [],
      status: "ready-to-start",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_CLOSED, {
      roomId: "room-1",
      reason: "host-exit",
      message: "Room closed.",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_KICKED, {
      roomId: "room-2",
      targetClientId: "lobby-socket-1",
      message: "Removed.",
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_LOBBY_ERROR, {
      roomId: "room-3",
      code: "room-full",
      message: "Room is full.",
    });

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        lobbyState: expect.objectContaining({
          players: [expect.objectContaining({ displayName: "Alice" })],
        }),
        status: "connected",
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        lastChatMessage: expect.objectContaining({ message: "ready?" }),
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        roomId: "room-1",
        status: "ready-to-start",
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        lastClosed: expect.objectContaining({ roomId: "room-1" }),
        roomId: null,
        status: "connected",
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        lastKicked: expect.objectContaining({ roomId: "room-2" }),
        roomId: null,
        status: "connected",
      }),
    );
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        errorMessage: "Room is full.",
        status: "error",
      }),
    );
  });

  it("handles unavailable realtime and disconnect without throwing", () => {
    const onStateChange = vi.fn();
    const client = createLobbyClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });

    client.connect();
    mockRuntime.trigger("connect_error", new Error("offline"));
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        errorMessage: "offline",
        status: "error",
      }),
    );

    expect(() => client.disconnect()).not.toThrow();
    mockRuntime.trigger("disconnect");
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        clientId: null,
        status: "disconnected",
      }),
    );
  });
});
