import { describe, expect, it } from "vitest";

import { summarizeLobbyPresence, type LobbyPlayerSnapshot } from "../events";

describe("lobby presence summary", () => {
  it("derives total, lobby, and in-room counts from lobby player snapshots", () => {
    const players: LobbyPlayerSnapshot[] = [
      { clientId: "alice", displayName: "Alice", inRoomId: null },
      { clientId: "bob", displayName: "Bob", inRoomId: "alpha" },
      { clientId: "carol", displayName: "Carol", inRoomId: "alpha" },
    ];

    expect(summarizeLobbyPresence(players)).toEqual({
      totalPlayers: 3,
      lobbyPlayers: 1,
      inRoomPlayers: 2,
    });
  });
});
