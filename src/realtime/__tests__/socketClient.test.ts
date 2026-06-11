import { beforeEach, describe, expect, it, vi } from "vitest";
import { REALTIME_EVENTS, createClientSetupSnapshot } from "../events";
import { createRealtimeClient } from "../socketClient";

type Listener = (payload?: unknown) => void;

const mockRuntime = vi.hoisted(() => {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const listeners = new Map<string, Listener[]>();
  const socket = {
    connected: false,
    id: "socket-1",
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
      socket.id = "socket-1";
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

describe("realtime browser client", () => {
  beforeEach(() => {
    mockRuntime.reset();
  });

  it("emits the latest setup snapshot when the socket connects", () => {
    let setupSnapshot = createClientSetupSnapshot(3, "training-yard", [
      "training-yard",
      "crossfire",
    ]);
    const onStateChange = vi.fn();
    const client = createRealtimeClient({
      getSetupSnapshot: () => setupSnapshot,
      onStateChange,
    });

    setupSnapshot = createClientSetupSnapshot(7, "crossfire", ["training-yard", "crossfire"]);
    client.connect();
    mockRuntime.socket.connected = true;
    mockRuntime.trigger("connect");

    expect(mockRuntime.emitted).toContainEqual({
      event: REALTIME_EVENTS.CLIENT_HELLO,
      payload: {
        clientVersion: "phase-2-local",
        setup: setupSnapshot,
      },
    });
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        clientId: "socket-1",
        status: "connected",
      }),
    );
  });

  it("sends changed local setup choices through client hello while connected", () => {
    const client = createRealtimeClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });
    const changedSetup = createClientSetupSnapshot(5, "crossfire", [
      "training-yard",
      "crossfire",
    ]);

    mockRuntime.socket.connected = true;
    client.sendHello(changedSetup);

    expect(mockRuntime.emitted).toEqual([
      {
        event: REALTIME_EVENTS.CLIENT_HELLO,
        payload: {
          clientVersion: "phase-2-local",
          setup: changedSetup,
        },
      },
    ]);
  });

  it("disconnects safely before and after connection", () => {
    const client = createRealtimeClient({
      getSetupSnapshot: () => createClientSetupSnapshot(3, "training-yard", ["training-yard"]),
      onStateChange: vi.fn(),
    });

    expect(() => client.disconnect()).not.toThrow();
    expect(() => client.disconnect()).not.toThrow();

    client.connect();
    mockRuntime.socket.connected = true;
    mockRuntime.trigger("connect");

    expect(() => client.disconnect()).not.toThrow();
    expect(() => client.disconnect()).not.toThrow();
    expect(mockRuntime.socket.disconnect).toHaveBeenCalledTimes(4);
  });
});
