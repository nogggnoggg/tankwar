import type { PlayerId } from "../game/types";
import type { RoomNewSessionRequestSnapshot } from "./events";
import type { RoomClientState } from "./roomClient";

export type NewSessionControlAction = "local-reset" | "request" | "agree" | "waiting" | "disabled";

export interface NewSessionControlState {
  action: NewSessionControlAction;
  disabled: boolean;
  label: string;
  statusText: string | null;
}

export function getNewSessionControlState(roomClientState: RoomClientState): NewSessionControlState {
  if (!roomClientState.roomId) {
    return {
      action: "local-reset",
      disabled: false,
      label: "New Session",
      statusText: null,
    };
  }

  const request = roomClientState.roomState?.newSessionRequest ?? null;
  if (roomClientState.role !== "player" || !roomClientState.playerId || roomClientState.status === "ended") {
    return {
      action: "disabled",
      disabled: true,
      label: request ? "New Session Pending" : "New Session",
      statusText: createStatusText(request),
    };
  }

  if (!request) {
    return {
      action: "request",
      disabled: false,
      label: "Request New Session",
      statusText: null,
    };
  }

  if (
    request.requiredPlayerIds.includes(roomClientState.playerId) &&
    !request.agreedPlayerIds.includes(roomClientState.playerId)
  ) {
    return {
      action: "agree",
      disabled: false,
      label: "Agree New Session",
      statusText: createStatusText(request),
    };
  }

  return {
    action: "waiting",
    disabled: true,
    label: "Agreed",
    statusText: createStatusText(request),
  };
}

function createStatusText(request: RoomNewSessionRequestSnapshot | null): string | null {
  if (!request) {
    return null;
  }

  return `New Session requested by ${formatPlayerId(request.requestedByPlayerId)}: ${request.agreedPlayerIds.length}/${request.requiredPlayerIds.length} agreed`;
}

function formatPlayerId(playerId: PlayerId): string {
  return playerId.toUpperCase();
}
