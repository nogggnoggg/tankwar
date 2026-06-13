import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RecentMatchRecordsPanel } from "../RecentMatchRecordsPanel";
import type { MatchRecordPayload } from "../realtime/events";

describe("recent match records panel", () => {
  it("renders an empty state without throwing", () => {
    const markup = renderToStaticMarkup(<RecentMatchRecordsPanel records={[]} />);

    expect(markup).toContain("Recent Results");
    expect(markup).toContain("No completed matches yet");
  });

  it("renders recent records newest first", () => {
    const markup = renderToStaticMarkup(
      <RecentMatchRecordsPanel
        records={[
          createRecord({ roomId: "alpha", endedAt: "2026-06-13T10:03:00.000Z" }),
          createRecord({
            recordId: "match-bravo",
            roomId: "bravo",
            endedAt: "2026-06-13T10:08:00.000Z",
          }),
        ]}
      />,
    );

    expect(markup.indexOf("Room bravo")).toBeLessThan(markup.indexOf("Room alpha"));
  });

  it("renders winner, map, duration, map cycle, and ranking summary", () => {
    const markup = renderToStaticMarkup(
      <RecentMatchRecordsPanel records={[createRecord()]} />,
    );

    expect(markup).toContain("Bob wins");
    expect(markup).toContain("Split Field");
    expect(markup).toContain("3:00");
    expect(markup).toContain("Cycle 2");
    expect(markup).toContain("#1 Bob 3");
    expect(markup).toContain("#2 Alice 1");
  });
});

function createRecord(overrides: Partial<MatchRecordPayload> = {}): MatchRecordPayload {
  return {
    recordId: "match-alpha",
    roomId: "alpha",
    winnerPlayerId: "p2",
    winnerClientId: "socket-bob",
    participants: [
      {
        playerId: "p2",
        clientId: "socket-bob",
        displayName: "Bob",
        score: 3,
        placement: 1,
      },
      {
        playerId: "p1",
        clientId: "socket-alice",
        displayName: "Alice",
        score: 1,
        placement: 2,
      },
    ],
    startedAt: "2026-06-13T10:00:00.000Z",
    endedAt: "2026-06-13T10:03:00.000Z",
    durationMs: 180000,
    finalScores: { p1: 1, p2: 3 },
    roundsPerMap: 3,
    endingMapId: "split-field",
    mapCycle: 2,
    createdAt: "2026-06-13T10:04:00.000Z",
    ...overrides,
  };
}
