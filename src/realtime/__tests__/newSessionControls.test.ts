import { describe, expect, it } from "vitest";
import type { RoomClientState } from "../roomClient";
import { getNewSessionControlState } from "../newSessionControls";

const baseState: RoomClientState = {
  errorMessage: null,
  matchEnded: null,
  playerId: null,
  reservedPlayerId: null,
  role: null,
  roomId: null,
  roomState: null,
  status: "idle",
};

describe("new session controls", () => {
  it("keeps Local Practice New Session as an immediate local reset", () => {
    expect(getNewSessionControlState(baseState)).toEqual({
      action: "local-reset",
      disabled: false,
      label: "New Session",
      statusText: null,
    });
  });

  it("lets an active room player request New Session when no consensus is pending", () => {
    expect(
      getNewSessionControlState({
        ...baseState,
        playerId: "p1",
        role: "player",
        roomId: "alpha",
        status: "joined",
        roomState: {
          roomId: "alpha",
          roomStatus: "playing",
          players: [],
          pendingPlayers: [],
          spectators: [],
          tick: 1,
          serverTime: "2026-06-08T10:00:00.000Z",
          gameState: null,
          readyPlayerIds: [],
          newSessionRequest: null,
        },
      }),
    ).toEqual({
      action: "request",
      disabled: false,
      label: "Request New Session",
      statusText: null,
    });
  });

  it("shows Agree New Session only to required active players who have not agreed", () => {
    expect(
      getNewSessionControlState({
        ...baseState,
        playerId: "p2",
        role: "player",
        roomId: "alpha",
        status: "joined",
        roomState: {
          roomId: "alpha",
          roomStatus: "playing",
          players: [],
          pendingPlayers: [],
          spectators: [],
          tick: 1,
          serverTime: "2026-06-08T10:00:00.000Z",
          gameState: null,
          readyPlayerIds: [],
          newSessionRequest: {
            requestedByPlayerId: "p1",
            requestedByClientId: "socket-1",
            requestedAt: "2026-06-08T10:00:01.000Z",
            requiredPlayerIds: ["p1", "p2"],
            agreedPlayerIds: ["p1"],
          },
        },
      }),
    ).toEqual({
      action: "agree",
      disabled: false,
      label: "Agree New Session",
      statusText: "New Session requested by P1: 1/2 agreed",
    });
  });

  it("keeps already-agreed active players in room while waiting for others", () => {
    expect(
      getNewSessionControlState({
        ...baseState,
        playerId: "p1",
        role: "player",
        roomId: "alpha",
        status: "joined",
        roomState: {
          roomId: "alpha",
          roomStatus: "playing",
          players: [],
          pendingPlayers: [],
          spectators: [],
          tick: 1,
          serverTime: "2026-06-08T10:00:00.000Z",
          gameState: null,
          readyPlayerIds: [],
          newSessionRequest: {
            requestedByPlayerId: "p1",
            requestedByClientId: "socket-1",
            requestedAt: "2026-06-08T10:00:01.000Z",
            requiredPlayerIds: ["p1", "p2"],
            agreedPlayerIds: ["p1"],
          },
        },
      }),
    ).toEqual({
      action: "waiting",
      disabled: true,
      label: "Agreed",
      statusText: "New Session requested by P1: 1/2 agreed",
    });
  });

  it("does not expose consensus actions to pending players or spectators", () => {
    const roomState = {
      roomId: "alpha",
      roomStatus: "playing" as const,
      players: [],
      pendingPlayers: [],
      spectators: [],
      tick: 1,
      serverTime: "2026-06-08T10:00:00.000Z",
      gameState: null,
      readyPlayerIds: [],
      newSessionRequest: {
        requestedByPlayerId: "p1" as const,
        requestedByClientId: "socket-1",
        requestedAt: "2026-06-08T10:00:01.000Z",
        requiredPlayerIds: ["p1" as const, "p2" as const],
        agreedPlayerIds: ["p1" as const],
      },
    };

    expect(
      getNewSessionControlState({
        ...baseState,
        reservedPlayerId: "p3",
        role: "pending-player",
        roomId: "alpha",
        roomState,
        status: "joined",
      }),
    ).toMatchObject({
      action: "disabled",
      disabled: true,
      label: "New Session Pending",
    });

    expect(
      getNewSessionControlState({
        ...baseState,
        role: "spectator",
        roomId: "alpha",
        roomState,
        status: "joined",
      }),
    ).toMatchObject({
      action: "disabled",
      disabled: true,
      label: "New Session Pending",
    });
  });
});
