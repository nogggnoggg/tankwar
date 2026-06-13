import { LOCAL_MAPS } from "./game/maps";
import type { MapId } from "./game/types";
import type { MatchRecordPayload } from "./realtime/events";

export interface RecentMatchRecordsPanelProps {
  records: MatchRecordPayload[];
}

export function RecentMatchRecordsPanel({ records }: RecentMatchRecordsPanelProps) {
  const sortedRecords = sortRecordsNewestFirst(records);

  return (
    <section
      className="recent-records-panel"
      aria-label="Recent match records"
      data-testid="recent-match-records-panel"
    >
      <div className="lobby-section-heading">
        <span className="label">Recent Results</span>
      </div>
      <div className="recent-record-list">
        {sortedRecords.length > 0 ? (
          sortedRecords.map((record) => (
            <article className="recent-record-row" key={record.recordId}>
              <div className="recent-record-primary">
                <strong>{winnerName(record)} wins</strong>
                <span>Room {record.roomId}</span>
              </div>
              <div className="recent-record-meta">
                <span>{mapName(record.endingMapId)}</span>
                <span>{formatDuration(record.durationMs)}</span>
                <span>Cycle {record.mapCycle}</span>
              </div>
              <span className="recent-record-ranking">{rankingSummary(record)}</span>
            </article>
          ))
        ) : (
          <span className="lobby-muted">No completed matches yet</span>
        )}
      </div>
    </section>
  );
}

function sortRecordsNewestFirst(records: MatchRecordPayload[]): MatchRecordPayload[] {
  return [...records].sort((first, second) => {
    const byEndedAt = Date.parse(second.endedAt) - Date.parse(first.endedAt);
    return byEndedAt === 0 ? second.recordId.localeCompare(first.recordId) : byEndedAt;
  });
}

function winnerName(record: MatchRecordPayload): string {
  return (
    record.participants.find((participant) => participant.playerId === record.winnerPlayerId)
      ?.displayName ?? record.winnerPlayerId.toUpperCase()
  );
}

function mapName(mapId: MapId): string {
  return LOCAL_MAPS.find((map) => map.mapId === mapId)?.name ?? mapId;
}

function rankingSummary(record: MatchRecordPayload): string {
  return [...record.participants]
    .sort((first, second) => first.placement - second.placement)
    .map((participant) => `#${participant.placement} ${participant.displayName} ${participant.score}`)
    .join(" | ");
}

function formatDuration(durationMs: number): string {
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
