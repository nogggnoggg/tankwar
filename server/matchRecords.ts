import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  MatchRecordPayload,
  ServerMatchEndedPayload,
  ServerMatchParticipantResultPayload,
} from "./events";

export const MATCH_RECORDS_SCHEMA_VERSION = 1;
export const MAX_STORED_MATCH_RECORDS = 50;
export const DEFAULT_MATCH_RECORD_LIMIT = 10;
export const MAX_MATCH_RECORD_LIMIT = 20;

export interface MatchRecordSaveResult {
  inserted: boolean;
  record: MatchRecordPayload;
}

export interface MatchRecordRepository {
  readRecent: (limit?: unknown) => Promise<MatchRecordPayload[]>;
  saveMatchEnded: (payload: ServerMatchEndedPayload) => Promise<MatchRecordSaveResult>;
}

export interface FileMatchRecordRepositoryOptions {
  filePath?: string;
  now?: () => Date;
}

interface MatchRecordStoreFile {
  schemaVersion: typeof MATCH_RECORDS_SCHEMA_VERSION;
  records: MatchRecordPayload[];
}

export class FileMatchRecordRepository implements MatchRecordRepository {
  private readonly filePath: string;
  private readonly now: () => Date;
  private records: MatchRecordPayload[] | null = null;
  private saveQueue: Promise<void> = Promise.resolve();

  constructor(options: FileMatchRecordRepositoryOptions = {}) {
    this.filePath = resolveMatchRecordsFilePath(options.filePath);
    this.now = options.now ?? (() => new Date());
  }

  async readRecent(limit?: unknown): Promise<MatchRecordPayload[]> {
    await this.saveQueue.catch(() => undefined);
    const records = await this.loadRecords();
    return sortRecordsNewestFirst(records)
      .slice(0, normalizeMatchRecordLimit(limit))
      .map(cloneMatchRecord);
  }

  async saveMatchEnded(payload: ServerMatchEndedPayload): Promise<MatchRecordSaveResult> {
    const operation = this.saveQueue
      .catch(() => undefined)
      .then(() => this.saveMatchEndedNow(payload));

    this.saveQueue = operation.then(
      () => undefined,
      () => undefined,
    );

    return operation;
  }

  private async saveMatchEndedNow(
    payload: ServerMatchEndedPayload,
  ): Promise<MatchRecordSaveResult> {
    const records = await this.loadRecords();
    const recordId = createMatchRecordId(payload);
    const existingRecord = records.find((record) => record.recordId === recordId);

    if (existingRecord) {
      return {
        inserted: false,
        record: cloneMatchRecord(existingRecord),
      };
    }

    const record = createMatchRecord(payload, this.now().toISOString());
    const nextRecords = trimStoredRecords([record, ...records]);
    await this.writeRecords(nextRecords);
    this.records = nextRecords;

    return {
      inserted: true,
      record: cloneMatchRecord(record),
    };
  }

  private async loadRecords(): Promise<MatchRecordPayload[]> {
    if (this.records) {
      return this.records;
    }

    let rawFile: string;
    try {
      rawFile = await readFile(this.filePath, "utf8");
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        this.records = [];
        return this.records;
      }

      throw error;
    }

    const storeFile = parseMatchRecordStoreFile(rawFile, this.filePath);
    this.records = trimStoredRecords(storeFile.records);
    return this.records;
  }

  private async writeRecords(records: MatchRecordPayload[]): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const storeFile: MatchRecordStoreFile = {
      schemaVersion: MATCH_RECORDS_SCHEMA_VERSION,
      records,
    };
    await writeFile(this.filePath, `${JSON.stringify(storeFile, null, 2)}\n`, "utf8");
  }
}

export function createDefaultMatchRecordRepository(
  options: Omit<FileMatchRecordRepositoryOptions, "filePath"> = {},
): FileMatchRecordRepository {
  return new FileMatchRecordRepository(options);
}

export function createMatchRecord(
  payload: ServerMatchEndedPayload,
  createdAt: string,
): MatchRecordPayload {
  return {
    recordId: createMatchRecordId(payload),
    roomId: payload.roomId,
    winnerPlayerId: payload.winnerPlayerId,
    winnerClientId: payload.winnerClientId,
    participants: payload.participants.map(cloneParticipant),
    startedAt: payload.startedAt,
    endedAt: payload.endedAt,
    durationMs: payload.durationMs,
    finalScores: { ...payload.finalScores },
    roundsPerMap: payload.roundsPerMap,
    endingMapId: payload.endingMapId,
    mapCycle: payload.mapCycle,
    createdAt,
  };
}

export function createMatchRecordId(payload: ServerMatchEndedPayload): string {
  const source = JSON.stringify([
    payload.roomId,
    payload.startedAt,
    payload.endedAt,
    payload.winnerPlayerId,
    payload.mapCycle,
  ]);
  return `match_${createHash("sha256").update(source).digest("hex").slice(0, 32)}`;
}

export function normalizeMatchRecordLimit(limit?: unknown): number {
  if (limit === undefined || limit === null) {
    return DEFAULT_MATCH_RECORD_LIMIT;
  }

  const numericLimit = typeof limit === "number" ? limit : Number(limit);
  if (!Number.isFinite(numericLimit)) {
    return 1;
  }

  const integerLimit = Math.trunc(numericLimit);
  return Math.min(MAX_MATCH_RECORD_LIMIT, Math.max(1, integerLimit));
}

function resolveMatchRecordsFilePath(filePath: string | undefined): string {
  const configuredPath = filePath ?? process.env.MATCH_RECORDS_FILE;
  return path.resolve(configuredPath && configuredPath.trim() ? configuredPath : ".data/match-records.json");
}

function parseMatchRecordStoreFile(rawFile: string, filePath: string): MatchRecordStoreFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawFile);
  } catch (error) {
    throw new Error(`Invalid match records file at ${filePath}: JSON parsing failed.`, {
      cause: error,
    });
  }

  if (!isMatchRecordStoreFile(parsed)) {
    throw new Error(
      `Invalid match records file at ${filePath}: expected schemaVersion 1 and a records array.`,
    );
  }

  return parsed;
}

function isMatchRecordStoreFile(value: unknown): value is MatchRecordStoreFile {
  return (
    isPlainObject(value) &&
    value.schemaVersion === MATCH_RECORDS_SCHEMA_VERSION &&
    Array.isArray(value.records) &&
    value.records.every(isMatchRecordPayload)
  );
}

function isMatchRecordPayload(value: unknown): value is MatchRecordPayload {
  return (
    isPlainObject(value) &&
    typeof value.recordId === "string" &&
    typeof value.roomId === "string" &&
    typeof value.winnerPlayerId === "string" &&
    typeof value.winnerClientId === "string" &&
    Array.isArray(value.participants) &&
    value.participants.every(isMatchRecordParticipant) &&
    typeof value.startedAt === "string" &&
    typeof value.endedAt === "string" &&
    typeof value.durationMs === "number" &&
    isNumberRecord(value.finalScores) &&
    typeof value.roundsPerMap === "number" &&
    typeof value.endingMapId === "string" &&
    typeof value.mapCycle === "number" &&
    typeof value.createdAt === "string"
  );
}

function isMatchRecordParticipant(value: unknown): value is ServerMatchParticipantResultPayload {
  return (
    isPlainObject(value) &&
    typeof value.playerId === "string" &&
    typeof value.clientId === "string" &&
    typeof value.displayName === "string" &&
    typeof value.score === "number" &&
    typeof value.placement === "number"
  );
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  return (
    isPlainObject(value) &&
    Object.values(value).every((entry) => typeof entry === "number" && Number.isFinite(entry))
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimStoredRecords(records: MatchRecordPayload[]): MatchRecordPayload[] {
  return sortRecordsNewestFirst(records).slice(0, MAX_STORED_MATCH_RECORDS).map(cloneMatchRecord);
}

function sortRecordsNewestFirst(records: MatchRecordPayload[]): MatchRecordPayload[] {
  return [...records].sort((first, second) => {
    const secondTime = Date.parse(second.endedAt);
    const firstTime = Date.parse(first.endedAt);
    const timeDifference = finiteTime(secondTime) - finiteTime(firstTime);

    if (timeDifference !== 0) {
      return timeDifference;
    }

    const endedAtDifference = second.endedAt.localeCompare(first.endedAt);
    if (endedAtDifference !== 0) {
      return endedAtDifference;
    }

    return second.recordId.localeCompare(first.recordId);
  });
}

function finiteTime(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function cloneMatchRecord(record: MatchRecordPayload): MatchRecordPayload {
  return {
    ...record,
    participants: record.participants.map(cloneParticipant),
    finalScores: { ...record.finalScores },
  };
}

function cloneParticipant(
  participant: ServerMatchParticipantResultPayload,
): ServerMatchParticipantResultPayload {
  return { ...participant };
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
