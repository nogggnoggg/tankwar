import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialGameState } from "../../game/defaultState";
import { sampleRoomClientInput } from "../../game/input";
import { REALTIME_EVENTS, createClientSetupSnapshot } from "../events";
import { createRoomClient } from "../roomClient";

type Listener = (payload?: unknown) => void;

const mockRuntime = vi.hoisted(() => {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const listeners = new Map<string, Listener[]>();
  const socket = {
    connected: false,
    id: "room-socket-1",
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
      socket.id = "room-socket-1";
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

describe("room browser client", () => {
  beforeEach(() => {
    mockRuntime.reset();
  });

  it("joins a room with the latest setup snapshot after connecting", () => {
    let setupSnapshot = createClientSetupSnapshot(3, "training-yard", [
      "training-yard",
      "crossfire",
    ]);
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => setupSnapshot,
      onStateChange,
    });

    setupSnapshot = createClientSetupSnapshot(7, "crossfire", ["training-yard", "crossfire"]);
    client.joinRoom(" alpha ");
    mockRuntime.socket.connected = true;
    mockRuntime.trigger("connect");

    expect(mockRuntime.socket.connect).toHaveBeenCalled();
    expect(mockRuntime.emitted).toContainEqual({
      event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
      payload: {
        roomId: "alpha",
        setup: setupSnapshot,
      },
    });
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        roomId: "alpha",
        status: "joining",
      }),
    );
  });

  it("sends assigned player input, ready, and map vote commands", () => {
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p1",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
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
    client.requestNewSession();
    client.agreeNewSession();

    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
        payload: {
          roomId: "alpha",
          setup: createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
        },
      },
      {
        event: REALTIME_EVENTS.CLIENT_PLAYER_INPUT,
        payload: expect.objectContaining({
          roomId: "alpha",
          input: {
            moveForward: true,
            moveBackward: false,
            turnLeft: false,
            turnRight: false,
            fire: false,
          },
          sequence: 1,
        }),
      },
      {
        event: REALTIME_EVENTS.CLIENT_ROOM_READY,
        payload: { roomId: "alpha" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_MAP_VOTE,
        payload: { roomId: "alpha", mapId: "crossfire" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST,
        payload: { roomId: "alpha" },
      },
      {
        event: REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE,
        payload: { roomId: "alpha" },
      },
    ]);
  });

  it("sends WASD room client input after receiving a p2 assignment", () => {
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p2",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });

    client.sendPlayerInput(sampleRoomClientInput(["KeyW", "Space"]));

    expect(mockRuntime.emitted).toContainEqual({
      event: REALTIME_EVENTS.CLIENT_PLAYER_INPUT,
      payload: expect.objectContaining({
        roomId: "alpha",
        input: {
          moveForward: true,
          moveBackward: false,
          turnLeft: false,
          turnRight: false,
          fire: true,
        },
        sequence: 1,
      }),
    });
  });

  it("disconnects safely and clears a pending room join", () => {
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });

    client.joinRoom("alpha");
    expect(() => client.disconnect()).not.toThrow();
    expect(() => client.disconnect()).not.toThrow();

    mockRuntime.socket.connected = true;
    mockRuntime.trigger("connect");

    expect(mockRuntime.socket.disconnect).toHaveBeenCalledTimes(2);
    expect(mockRuntime.emitted).not.toContainEqual(
      expect.objectContaining({
        event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
      }),
    );
  });

  it("tracks spectator role and suppresses gameplay commands", () => {
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "spectator",
      playerId: null,
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });

    client.sendPlayerInput(sampleRoomClientInput(["KeyW", "Space"]));
    client.sendReady();
    client.sendMapVote("crossfire");
    client.requestNewSession();
    client.agreeNewSession();

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: null,
        role: "spectator",
        roomId: "alpha",
        status: "joined",
      }),
    );
    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
        payload: {
          roomId: "alpha",
          setup: createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
        },
      },
    ]);
  });

  it("tracks pending-player reserved slot and suppresses gameplay commands", () => {
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "pending-player",
      playerId: null,
      reservedPlayerId: "p3",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });

    client.sendPlayerInput(sampleRoomClientInput(["KeyW", "Space"]));
    client.sendReady();
    client.sendMapVote("crossfire");
    client.requestNewSession();
    client.agreeNewSession();

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: null,
        reservedPlayerId: "p3",
        role: "pending-player",
        roomId: "alpha",
        status: "joined",
      }),
    );
    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
        payload: {
          roomId: "alpha",
          setup: createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
        },
      },
    ]);
  });

  it("updates state from room state, match ended, and room error events", () => {
    const onStateChange = vi.fn();
    createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    const gameState = createInitialGameState();

    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p2",
      roomStatus: "waiting",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STATE, {
      roomId: "alpha",
      roomStatus: "playing",
      players: [
        {
          playerId: "p1",
          clientId: "room-socket-1",
          displayName: "Alice",
          connected: true,
          roundStatus: "active",
        },
        {
          playerId: "p2",
          clientId: "room-socket-2",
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
      newSessionRequest: {
        requestedByPlayerId: "p1",
        requestedByClientId: "room-socket-1",
        requestedAt: "2026-06-08T10:00:01.000Z",
        requiredPlayerIds: ["p1", "p2"],
        agreedPlayerIds: ["p1"],
      },
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_MATCH_ENDED, {
      roomId: "alpha",
      winnerPlayerId: "p1",
      winnerClientId: "room-socket-1",
      participants: [
        {
          playerId: "p1",
          clientId: "room-socket-1",
          displayName: "Alice",
          score: 2,
          placement: 1,
        },
        {
          playerId: "p2",
          clientId: "room-socket-2",
          displayName: "Bob",
          score: 1,
          placement: 2,
        },
      ],
      startedAt: "2026-06-08T10:00:00.000Z",
      endedAt: "2026-06-08T10:02:15.250Z",
      durationMs: 135250,
      finalScores: { p1: 2, p2: 1 },
      roundsPerMap: 3,
      endingMapId: "training-yard",
      mapCycle: 1,
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_ERROR, {
      roomId: "alpha",
      code: "room-full",
      message: "Room alpha is full.",
    });

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: "p2",
        roomId: "alpha",
        status: "joined",
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        roomState: expect.objectContaining({
          roomId: "alpha",
          roomStatus: "playing",
          gameState,
          newSessionRequest: expect.objectContaining({
            requiredPlayerIds: ["p1", "p2"],
            agreedPlayerIds: ["p1"],
          }),
        }),
        status: "joined",
      }),
    );
    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        matchEnded: expect.objectContaining({
          durationMs: 135250,
          winnerPlayerId: "p1",
        }),
        status: "ended",
      }),
    );
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        errorMessage: "Room alpha is full.",
        status: "error",
      }),
    );
  });

  it("does not send new-session commands after a room ends or disconnects", () => {
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p1",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_MATCH_ENDED, {
      roomId: "alpha",
      winnerPlayerId: "p1",
      winnerClientId: "room-socket-1",
      participants: [
        {
          playerId: "p1",
          clientId: "room-socket-1",
          displayName: "Alice",
          score: 2,
          placement: 1,
        },
      ],
      startedAt: "2026-06-08T10:00:00.000Z",
      endedAt: "2026-06-08T10:02:15.250Z",
      durationMs: 135250,
      finalScores: { p1: 2 },
      roundsPerMap: 3,
      endingMapId: "training-yard",
      mapCycle: 1,
    });

    client.requestNewSession();
    client.agreeNewSession();
    mockRuntime.trigger("disconnect");
    client.requestNewSession();
    client.agreeNewSession();

    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_JOIN_ROOM,
        payload: {
          roomId: "alpha",
          setup: createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
        },
      },
    ]);
  });

  it("keeps abandoned room state joined so the UI can offer lobby return", () => {
    const onStateChange = vi.fn();
    createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p2",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });

    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STATE, {
      roomId: "alpha",
      roomStatus: "abandoned",
      players: [
        {
          playerId: "p2",
          clientId: "room-socket-1",
          displayName: "Bob",
          connected: true,
          roundStatus: "active",
        },
      ],
      pendingPlayers: [],
      spectators: [],
      tick: 2,
      serverTime: "2026-06-08T10:00:01.000Z",
      gameState: createInitialGameState(),
      readyPlayerIds: [],
      newSessionRequest: null,
    });

    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        matchEnded: null,
        playerId: "p2",
        role: "player",
        roomId: "alpha",
        roomState: expect.objectContaining({ roomStatus: "abandoned" }),
        status: "joined",
      }),
    );
  });

  it("clears stale room state when the room socket disconnects", () => {
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });
    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "room-socket-1",
      role: "player",
      playerId: "p1",
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_STATE, {
      roomId: "alpha",
      roomStatus: "abandoned",
      players: [
        {
          playerId: "p1",
          clientId: null,
          displayName: "Alice",
          connected: false,
          roundStatus: "active",
        },
      ],
      pendingPlayers: [],
      spectators: [],
      tick: 1,
      serverTime: "2026-06-08T10:00:00.000Z",
      gameState: createInitialGameState(),
      readyPlayerIds: [],
      newSessionRequest: null,
    });

    mockRuntime.trigger("disconnect");

    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        errorMessage: null,
        matchEnded: null,
        playerId: null,
        reservedPlayerId: null,
        role: null,
        roomId: null,
        roomState: null,
        status: "disconnected",
      }),
    );
  });
});
