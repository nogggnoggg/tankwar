import { EMPTY_PLAYER_INPUT, LOCAL_PLAYER_IDS, SUPPORTED_ROUNDS_PER_MAP } from "../src/game/constants";
import { cloneGameState } from "../src/game/defaultState";
import {
  createNextRoundState,
  enterMapVote,
  findUniqueScoreLeader,
  isMapCycleComplete,
  isSupportedMapId,
  rankPlayerScores,
  startConfiguredMatch,
  submitMapVote,
} from "../src/game/match";
import { DEFAULT_MAP_ID, LOCAL_MAP_IDS } from "../src/game/maps";
import { updateGameState } from "../src/game/update";
import type { GameState, MapId, PlayerId, PlayerInput } from "../src/game/types";
import type {
  ClientMapVotePayload,
  ClientPlayerInputPayload,
  ClientSetupSnapshot,
  RoomStatus,
  ServerMatchEndedPayload,
} from "./events";

export interface RoomGameOptions {
  chooseTiedMap?: (tiedMapIds: MapId[]) => MapId;
  now?: () => Date;
  playerIds?: PlayerId[];
  roomId: string;
  setup: ClientSetupSnapshot;
}

export interface RoomTickResult {
  changed: boolean;
  matchEnded: ServerMatchEndedPayload | null;
  promotedPlayerIds?: PlayerId[];
}

export class RoomGame {
  readonly roomId: string;
  readonly setup: ClientSetupSnapshot;
  private readonly chooseTiedMap: (tiedMapIds: MapId[]) => MapId;
  private readonly now: () => Date;
  private playerIds: PlayerId[];
  private gameState: GameState | null = null;
  private inputSequences: Partial<Record<PlayerId, number>>;
  private latestInputs: Partial<Record<PlayerId, PlayerInput>>;
  private matchEndedPayload: ServerMatchEndedPayload | null = null;
  private readyPlayerIds = new Set<PlayerId>();
  private status: RoomStatus = "waiting";
  private startedAt: string | null = null;
  private tickSequence = 0;

  constructor(options: RoomGameOptions) {
    this.roomId = options.roomId;
    this.setup = normalizeRoomSetup(options.setup);
    this.chooseTiedMap = options.chooseTiedMap ?? ((tiedMapIds) => tiedMapIds[0]);
    this.now = options.now ?? (() => new Date());
    this.playerIds = [...(options.playerIds ?? LOCAL_PLAYER_IDS)];
    this.inputSequences = createInputSequences(this.playerIds);
    this.latestInputs = cloneInputMap(this.playerIds);
  }

  get currentGameState(): GameState | null {
    return this.gameState ? cloneGameState(this.gameState) : null;
  }

  get currentMatchEndedPayload(): ServerMatchEndedPayload | null {
    return this.matchEndedPayload ? { ...this.matchEndedPayload } : null;
  }

  get currentReadyPlayerIds(): PlayerId[] {
    return this.playerIds.filter((playerId) => this.readyPlayerIds.has(playerId));
  }

  get currentPlayerIds(): PlayerId[] {
    return [...this.playerIds];
  }

  get currentStatus(): RoomStatus {
    return this.status;
  }

  get currentTick(): number {
    return this.tickSequence;
  }

  abandon(): boolean {
    if (this.status === "ended" || this.status === "waiting") {
      return false;
    }

    this.status = "abandoned";
    return true;
  }

  applyInput(playerId: PlayerId, payload: ClientPlayerInputPayload): boolean {
    if (this.status !== "playing" || this.gameState === null) {
      return false;
    }

    if (!this.playerIds.includes(playerId)) {
      return false;
    }

    if (payload.sequence < (this.inputSequences[playerId] ?? 0)) {
      return false;
    }

    this.inputSequences[playerId] = payload.sequence;
    this.latestInputs[playerId] = sanitizePlayerInput(payload.input);
    return true;
  }

  markReady(playerId: PlayerId, nextPlayerIds: PlayerId[] = this.playerIds): RoomTickResult {
    if (this.status !== "round-over" || this.gameState === null) {
      return unchangedResult();
    }

    if (!this.playerIds.includes(playerId)) {
      return unchangedResult();
    }

    this.readyPlayerIds.add(playerId);
    if (!allPlayersInSet(this.playerIds, this.readyPlayerIds)) {
      return { changed: true, matchEnded: null };
    }

    const promotedPlayerIds = getPromotedPlayerIds(this.playerIds, nextPlayerIds);
    this.playerIds = [...nextPlayerIds];
    this.gameState = createNextRoundState(this.gameState, this.playerIds);
    this.status = "playing";
    this.readyPlayerIds.clear();
    this.inputSequences = createInputSequences(this.playerIds);
    this.latestInputs = cloneInputMap(this.playerIds);
    this.tickSequence += 1;
    return { changed: true, matchEnded: null, promotedPlayerIds };
  }

  restart(nextPlayerIds: PlayerId[] = this.playerIds): RoomTickResult {
    if (this.status === "waiting" || this.status === "ended" || this.status === "abandoned") {
      return unchangedResult();
    }

    const promotedPlayerIds = getPromotedPlayerIds(this.playerIds, nextPlayerIds);
    this.playerIds = [...nextPlayerIds];
    const gameState = startConfiguredMatch(
      this.setup.roundsPerMap,
      this.setup.selectedStartingMapId,
      this.playerIds,
    );
    gameState.availableMapIds = [...this.setup.availableMapIds];
    this.gameState = gameState;
    this.startedAt = this.now().toISOString();
    this.status = "playing";
    this.matchEndedPayload = null;
    this.readyPlayerIds.clear();
    this.inputSequences = createInputSequences(this.playerIds);
    this.latestInputs = cloneInputMap(this.playerIds);
    this.tickSequence += 1;
    return { changed: true, matchEnded: null, promotedPlayerIds };
  }

  removeActivePlayer(playerId: PlayerId): RoomTickResult {
    if (!this.playerIds.includes(playerId)) {
      return unchangedResult();
    }

    this.playerIds = this.playerIds.filter((candidate) => candidate !== playerId);
    delete this.inputSequences[playerId];
    delete this.latestInputs[playerId];
    this.readyPlayerIds.delete(playerId);
    this.matchEndedPayload = null;

    if (this.gameState) {
      const nextState = cloneGameState(this.gameState);
      nextState.playerIds = nextState.playerIds.filter((candidate) => candidate !== playerId);
      delete nextState.tanks[playerId];
      delete nextState.scores[playerId];
      nextState.projectiles = nextState.projectiles.filter(
        (projectile) => projectile.ownerId !== playerId,
      );

      if (nextState.mapVote) {
        const votes = { ...nextState.mapVote.votes };
        delete votes[playerId];
        nextState.mapVote = {
          ...nextState.mapVote,
          requiredVoterIds: nextState.mapVote.requiredVoterIds.filter(
            (candidate) => candidate !== playerId,
          ),
          votes,
        };
      }

      this.gameState = nextState;
    }

    if (this.playerIds.length < 2) {
      return {
        changed: this.abandon(),
        matchEnded: null,
      };
    }

    this.tickSequence += 1;
    return { changed: true, matchEnded: null };
  }

  setGameStateForTest(state: GameState): void {
    this.gameState = cloneGameState(state);
    this.status = deriveRoomStatus(state.status);
    this.matchEndedPayload = null;
  }

  start(): boolean {
    if (this.status !== "waiting") {
      return false;
    }

    const gameState = startConfiguredMatch(
      this.setup.roundsPerMap,
      this.setup.selectedStartingMapId,
      this.playerIds,
    );
    gameState.availableMapIds = [...this.setup.availableMapIds];
    this.gameState = gameState;
    this.startedAt = this.now().toISOString();
    this.status = "playing";
    this.tickSequence = 0;
    return true;
  }

  submitMapVote(
    playerId: PlayerId,
    payload: ClientMapVotePayload,
    nextPlayerIds: PlayerId[] = this.playerIds,
  ): RoomTickResult {
    if (this.status !== "map-vote" || this.gameState === null) {
      return unchangedResult();
    }

    if (!this.playerIds.includes(playerId)) {
      return unchangedResult();
    }

    const nextState = submitMapVote(
      this.gameState,
      playerId,
      payload.mapId,
      this.chooseTiedMap,
      nextPlayerIds,
    );
    const changed = JSON.stringify(nextState.mapVote) !== JSON.stringify(this.gameState.mapVote);
    this.gameState = nextState;
    this.status = deriveRoomStatus(nextState.status);
    const promotedPlayerIds =
      this.status === "playing" ? getPromotedPlayerIds(this.playerIds, nextPlayerIds) : [];

    if (this.status === "playing") {
      this.playerIds = [...nextPlayerIds];
      this.inputSequences = createInputSequences(this.playerIds);
      this.latestInputs = cloneInputMap(this.playerIds);
      this.readyPlayerIds.clear();
      this.tickSequence += 1;
    }

    return { changed: changed || this.status === "playing", matchEnded: null, promotedPlayerIds };
  }

  tick(
    deltaMs: number,
    clientIds: Partial<Record<PlayerId, string | null>>,
    displayNames: Partial<Record<PlayerId, string>> = {},
  ): RoomTickResult {
    if (this.status !== "playing" || this.gameState === null) {
      return unchangedResult();
    }

    const previousState = this.gameState;
    const nextState = updateGameState(previousState, this.latestInputs, deltaMs);
    this.tickSequence += 1;
    this.gameState = nextState;

    if (previousState.status === "playing" && nextState.status === "round-over") {
      return this.resolveRoundOver(clientIds, displayNames);
    }

    return { changed: true, matchEnded: null };
  }

  private resolveRoundOver(
    clientIds: Partial<Record<PlayerId, string | null>>,
    displayNames: Partial<Record<PlayerId, string>>,
  ): RoomTickResult {
    if (this.gameState === null) {
      return unchangedResult();
    }

    this.latestInputs = cloneInputMap(this.playerIds);

    if (!isMapCycleComplete(this.gameState)) {
      this.status = "round-over";
      return { changed: true, matchEnded: null };
    }

    const leader = findUniqueScoreLeader(this.gameState);
    if (leader === null) {
      this.gameState = enterMapVote(this.gameState);
      this.status = "map-vote";
      this.readyPlayerIds.clear();
      return { changed: true, matchEnded: null };
    }

    const endedAt = this.now().toISOString();
    this.status = "ended";
    this.matchEndedPayload =
      this.matchEndedPayload ??
      createMatchEndedPayload({
        endedAt,
        clientIds,
        displayNames,
        roomId: this.roomId,
        startedAt: this.startedAt ?? endedAt,
        state: this.gameState,
        winnerClientId: clientIds[leader] ?? "",
        winnerPlayerId: leader,
      });
    return { changed: true, matchEnded: this.matchEndedPayload };
  }
}

export function normalizeRoomSetup(snapshot: ClientSetupSnapshot | undefined): ClientSetupSnapshot {
  const requestedRounds = snapshot?.roundsPerMap;
  const roundsPerMap = SUPPORTED_ROUNDS_PER_MAP.includes(
    requestedRounds as (typeof SUPPORTED_ROUNDS_PER_MAP)[number],
  )
    ? (requestedRounds as number)
    : SUPPORTED_ROUNDS_PER_MAP[0];
  const availableMapIds = normalizeAvailableMapIds(snapshot?.availableMapIds);
  const requestedStartingMapId = snapshot?.selectedStartingMapId;
  const selectedStartingMapId =
    isSupportedMapId(String(requestedStartingMapId)) &&
    availableMapIds.includes(requestedStartingMapId as MapId)
      ? (requestedStartingMapId as MapId)
      : DEFAULT_MAP_ID;

  return {
    roundsPerMap,
    selectedStartingMapId,
    availableMapIds: availableMapIds.includes(selectedStartingMapId)
      ? availableMapIds
      : [selectedStartingMapId, ...availableMapIds],
  };
}

function normalizeAvailableMapIds(mapIds: MapId[] | undefined): MapId[] {
  const unique = new Set<MapId>();

  for (const mapId of mapIds ?? []) {
    if (isSupportedMapId(String(mapId))) {
      unique.add(mapId);
    }
  }

  return unique.size > 0 ? [...unique] : [...LOCAL_MAP_IDS];
}

function allPlayersInSet(requiredPlayerIds: PlayerId[], playerIds: Set<PlayerId>): boolean {
  return requiredPlayerIds.every((playerId) => playerIds.has(playerId));
}

function createInputSequences(playerIds: PlayerId[]): Partial<Record<PlayerId, number>> {
  return Object.fromEntries(playerIds.map((playerId) => [playerId, 0]));
}

function getPromotedPlayerIds(
  previousPlayerIds: PlayerId[],
  nextPlayerIds: PlayerId[],
): PlayerId[] {
  const previous = new Set(previousPlayerIds);
  return nextPlayerIds.filter((playerId) => !previous.has(playerId));
}

function cloneInputMap(playerIds: PlayerId[]): Partial<Record<PlayerId, PlayerInput>> {
  return Object.fromEntries(playerIds.map((playerId) => [playerId, { ...EMPTY_PLAYER_INPUT }]));
}

function createMatchEndedPayload(options: {
  clientIds: Partial<Record<PlayerId, string | null>>;
  displayNames: Partial<Record<PlayerId, string>>;
  endedAt: string;
  roomId: string;
  startedAt: string;
  state: GameState;
  winnerClientId: string;
  winnerPlayerId: PlayerId;
}): ServerMatchEndedPayload {
  return {
    roomId: options.roomId,
    winnerPlayerId: options.winnerPlayerId,
    winnerClientId: options.winnerClientId,
    participants: rankPlayerScores(options.state).map((result) => ({
      playerId: result.playerId,
      clientId: options.clientIds[result.playerId] ?? "",
      displayName: options.displayNames[result.playerId] ?? result.playerId.toUpperCase(),
      score: result.score,
      placement: result.placement,
    })),
    startedAt: options.startedAt,
    endedAt: options.endedAt,
    durationMs: Math.max(0, Date.parse(options.endedAt) - Date.parse(options.startedAt)),
    finalScores: { ...options.state.scores },
    roundsPerMap: options.state.matchConfig.roundsPerMap,
    endingMapId: options.state.currentMapId,
    mapCycle: options.state.mapCycle,
  };
}

function deriveRoomStatus(status: GameState["status"]): RoomStatus {
  return status === "pre-match" ? "waiting" : status;
}

function sanitizePlayerInput(input: PlayerInput): PlayerInput {
  return {
    moveForward: Boolean(input.moveForward),
    moveBackward: Boolean(input.moveBackward),
    turnLeft: Boolean(input.turnLeft),
    turnRight: Boolean(input.turnRight),
    fire: Boolean(input.fire),
  };
}

function unchangedResult(): RoomTickResult {
  return { changed: false, matchEnded: null };
}
