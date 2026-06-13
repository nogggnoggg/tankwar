import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ServerMatchEndedPayload } from "../events";
import {
  FileMatchRecordRepository,
  createMatchRecordId,
  normalizeMatchRecordLimit,
} from "../matchRecords";

const tempPaths: string[] = [];

afterEach(async () => {
  for (const tempPath of tempPaths.splice(0)) {
    await rm(tempPath, { force: true, recursive: true });
  }
});

describe("match records repository", () => {
  it("persists a completed match payload with a deterministic record id", async () => {
    const filePath = await createRecordsFilePath();
    const repository = new FileMatchRecordRepository({
      filePath,
      now: () => new Date("2026-06-13T10:04:00.000Z"),
    });
    const payload = createMatchEndedPayload();

    const result = await repository.saveMatchEnded(payload);
    const stored = JSON.parse(await readFile(filePath, "utf8")) as unknown;

    expect(result.inserted).toBe(true);
    expect(result.record.recordId).toBe(createMatchRecordId(payload));
    expect(result.record).toMatchObject({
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
    });
    expect(stored).toEqual({
      schemaVersion: 1,
      records: [result.record],
    });
    expect(JSON.parse(JSON.stringify(result.record))).toEqual(result.record);
  });

  it("suppresses duplicate completions and returns recent records newest first", async () => {
    const repository = new FileMatchRecordRepository({
      filePath: await createRecordsFilePath(),
      now: () => new Date("2026-06-13T10:30:00.000Z"),
    });
    const oldest = createMatchEndedPayload({
      roomId: "oldest",
      startedAt: "2026-06-13T10:00:00.000Z",
      endedAt: "2026-06-13T10:03:00.000Z",
    });
    const middle = createMatchEndedPayload({
      roomId: "middle",
      startedAt: "2026-06-13T10:05:00.000Z",
      endedAt: "2026-06-13T10:08:00.000Z",
    });
    const newest = createMatchEndedPayload({
      roomId: "newest",
      startedAt: "2026-06-13T10:10:00.000Z",
      endedAt: "2026-06-13T10:13:00.000Z",
    });

    await repository.saveMatchEnded(oldest);
    const firstMiddle = await repository.saveMatchEnded(middle);
    const duplicateMiddle = await repository.saveMatchEnded(middle);
    await repository.saveMatchEnded(newest);

    expect(duplicateMiddle).toEqual({
      inserted: false,
      record: firstMiddle.record,
    });
    await expect(repository.readRecent(2)).resolves.toEqual([
      expect.objectContaining({ roomId: "newest" }),
      expect.objectContaining({ roomId: "middle" }),
    ]);
    await expect(repository.readRecent(10)).resolves.toEqual([
      expect.objectContaining({ roomId: "newest" }),
      expect.objectContaining({ roomId: "middle" }),
      expect.objectContaining({ roomId: "oldest" }),
    ]);
  });

  it("normalizes recent read limits", () => {
    expect(normalizeMatchRecordLimit()).toBe(10);
    expect(normalizeMatchRecordLimit(0)).toBe(1);
    expect(normalizeMatchRecordLimit(-3)).toBe(1);
    expect(normalizeMatchRecordLimit(3.8)).toBe(3);
    expect(normalizeMatchRecordLimit(99)).toBe(20);
  });

  it("starts empty when the storage file is missing and creates parent directories on first write", async () => {
    const filePath = path.join(await createTempDir(), "nested", "records.json");
    const repository = new FileMatchRecordRepository({ filePath });

    await expect(repository.readRecent()).resolves.toEqual([]);
    await repository.saveMatchEnded(createMatchEndedPayload());

    const stored = JSON.parse(await readFile(filePath, "utf8")) as { records: unknown[] };
    expect(stored.records).toHaveLength(1);
    await expect(repository.readRecent()).resolves.toEqual([
      expect.objectContaining({ roomId: "alpha" }),
    ]);
  });

  it("uses MATCH_RECORDS_FILE when no explicit file path is supplied", async () => {
    const previousPath = process.env.MATCH_RECORDS_FILE;
    const filePath = path.join(await createTempDir(), "mounted", "match-records.json");
    process.env.MATCH_RECORDS_FILE = filePath;

    try {
      const repository = new FileMatchRecordRepository({
        now: () => new Date("2026-06-13T10:04:00.000Z"),
      });

      await expect(repository.readRecent()).resolves.toEqual([]);
      await repository.saveMatchEnded(createMatchEndedPayload());

      const stored = JSON.parse(await readFile(filePath, "utf8")) as {
        records: Array<{ roomId: string }>;
      };
      expect(stored.records).toHaveLength(1);
      expect(stored.records[0].roomId).toBe("alpha");
    } finally {
      restoreEnvValue("MATCH_RECORDS_FILE", previousPath);
    }
  });

  it("fails loudly for corrupt or non-array storage without erasing the file", async () => {
    const filePath = path.join(await createTempDir(), "match-records.json");
    await writeFile(filePath, JSON.stringify({ schemaVersion: 1, records: {} }), "utf8");
    const repository = new FileMatchRecordRepository({ filePath });

    await expect(repository.readRecent()).rejects.toThrow(/match records/i);
    await expect(readFile(filePath, "utf8")).resolves.toBe(
      JSON.stringify({ schemaVersion: 1, records: {} }),
    );
  });

  it("retains only the fifty newest records by endedAt", async () => {
    const filePath = await createRecordsFilePath();
    const repository = new FileMatchRecordRepository({ filePath });

    for (let index = 0; index < 51; index += 1) {
      const endedAt = new Date(Date.UTC(2026, 5, 13, 10, index)).toISOString();
      const startedAt = new Date(Date.UTC(2026, 5, 13, 9, index + 57)).toISOString();
      await repository.saveMatchEnded(
        createMatchEndedPayload({
          roomId: `room-${index}`,
          startedAt,
          endedAt,
        }),
      );
    }

    const stored = JSON.parse(await readFile(filePath, "utf8")) as {
      records: Array<{ roomId: string }>;
    };
    expect(stored.records).toHaveLength(50);
    expect(stored.records.map((record) => record.roomId)).not.toContain("room-0");
    expect(await repository.readRecent(20)).toEqual(
      Array.from({ length: 20 }, (_, offset) =>
        expect.objectContaining({ roomId: `room-${50 - offset}` }),
      ),
    );
  });
});

async function createRecordsFilePath(): Promise<string> {
  return path.join(await createTempDir(), "records", "match-records.json");
}

async function createTempDir(): Promise<string> {
  const tempPath = await mkdtemp(path.join(tmpdir(), "tankwar-match-records-"));
  tempPaths.push(tempPath);
  return tempPath;
}

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function createMatchEndedPayload(
  overrides: Partial<ServerMatchEndedPayload> = {},
): ServerMatchEndedPayload {
  return {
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
    ...overrides,
  };
}
