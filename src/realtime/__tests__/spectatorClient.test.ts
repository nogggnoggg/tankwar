import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleRoomClientInput } from "../../game/input";
import { REALTIME_EVENTS, createClientSetupSnapshot } from "../events";
import { createRoomClient } from "../roomClient";

type Listener = (payload?: unknown) => void;

const mockRuntime = vi.hoisted(() => {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const listeners = new Map<string, Listener[]>();
  const socket = {
    connected: false,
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

describe("spectator room client", () => {
  beforeEach(() => {
    mockRuntime.reset();
  });

  it("keeps spectator playerId null and does not emit gameplay commands", () => {
    const onStateChange = vi.fn();
    const client = createRoomClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange,
    });

    mockRuntime.socket.connected = true;
    client.joinRoom("alpha");
    mockRuntime.trigger(REALTIME_EVENTS.SERVER_ROOM_JOINED, {
      roomId: "alpha",
      clientId: "spectator-1",
      role: "spectator",
      playerId: null,
      roomStatus: "playing",
      setup: createClientSetupSnapshot(3, "training-yard", ["training-yard", "crossfire"]),
    });

    client.sendPlayerInput(sampleRoomClientInput(["KeyW", "Space"]));
    client.sendReady();
    client.sendMapVote("crossfire");

    expect(onStateChange).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: null,
        role: "spectator",
        roomId: "alpha",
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
});
