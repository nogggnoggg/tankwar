import { LOCAL_PLAYER_IDS, SUPPORTED_ROUNDS_PER_MAP } from "./constants";
import {
  createMapVoteState,
  resolveMapVote,
  submitMapVote as submitVoteToState,
  type ChooseTiedMap,
} from "./mapVoting";
import { DEFAULT_MAP_ID, LOCAL_MAP_IDS } from "./maps";
import {
  cloneGameState,
  createConfiguredMatch,
  createInitialGameState,
  createRoundState,
} from "./defaultState";
import type { GameState, MapId, PlayerId } from "./types";

export type RankedPlayerScore = {
  playerId: PlayerId;
  placement: number;
  score: number;
};

export function isSupportedRoundCount(roundsPerMap: number): boolean {
  return isSupportedRoundsPerMap(roundsPerMap);
}

export function isSupportedRoundsPerMap(roundsPerMap: number): boolean {
  return SUPPORTED_ROUNDS_PER_MAP.includes(
    roundsPerMap as (typeof SUPPORTED_ROUNDS_PER_MAP)[number],
  );
}

export function isSupportedMapId(mapId: string): mapId is MapId {
  return LOCAL_MAP_IDS.includes(mapId as MapId);
}

export function startConfiguredMatch(
  roundsPerMap: number,
  startingMapId: MapId = DEFAULT_MAP_ID,
  playerIds: PlayerId[] = [...LOCAL_PLAYER_IDS],
): GameState {
  if (!isSupportedRoundsPerMap(roundsPerMap) || !isSupportedMapId(startingMapId)) {
    return createInitialGameState();
  }

  return createConfiguredMatch(roundsPerMap, startingMapId, playerIds);
}

export function isMapCycleComplete(state: GameState): boolean {
  return state.round >= state.matchConfig.roundsPerMap;
}

export function findUniqueScoreLeader(state: GameState): PlayerId | null {
  const rankedScores = rankPlayerScores(state);
  const leader = rankedScores[0];
  const runnerUp = rankedScores[1];

  if (!leader || leader.score === runnerUp?.score) {
    return null;
  }

  return leader.playerId;
}

export function rankPlayerScores(state: GameState): RankedPlayerScore[] {
  const sortedScores = state.playerIds
    .map((playerId) => ({
      playerId,
      score: state.scores[playerId] ?? 0,
    }))
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return state.playerIds.indexOf(left.playerId) - state.playerIds.indexOf(right.playerId);
    });

  const rankedScores: RankedPlayerScore[] = [];

  for (const [index, entry] of sortedScores.entries()) {
    const previous = rankedScores[index - 1];
    const placement = previous && previous.score === entry.score ? previous.placement : index + 1;

    rankedScores.push({
      ...entry,
      placement,
    });
  }

  return rankedScores;
}

export function enterMapVote(state: GameState): GameState {
  if (state.status !== "round-over" || !isMapCycleComplete(state)) {
    return cloneGameState(state);
  }

  return {
    ...cloneGameState(state),
    status: "map-vote",
    mapVote: createMapVoteState(state.availableMapIds, state.playerIds),
  };
}

export function submitMapVote(
  state: GameState,
  voterId: PlayerId,
  mapId: MapId,
  chooseTiedMap: ChooseTiedMap,
  nextPlayerIds: PlayerId[] = state.playerIds,
): GameState {
  if (state.status !== "map-vote" || state.mapVote === null) {
    return cloneGameState(state);
  }

  const nextVoteState = submitVoteToState(state.mapVote, voterId, mapId);
  const resolution = resolveMapVote(nextVoteState, chooseTiedMap);

  if (resolution.status === "pending") {
    return {
      ...cloneGameState(state),
      mapVote: nextVoteState,
    };
  }

  return createNextMapCycleState(state, resolution.selectedMapId, nextPlayerIds);
}

export function createNextRoundState(
  state: GameState,
  nextPlayerIds: PlayerId[] = state.playerIds,
): GameState {
  return createRoundState({
    scores: state.scores,
    playerIds: nextPlayerIds,
    round: state.round + 1,
    mapCycle: state.mapCycle,
    nextProjectileId: state.nextProjectileId,
    status: "playing",
    matchConfig: state.matchConfig,
    currentMapId: state.currentMapId,
    roundWinnerId: null,
    mapVote: null,
  });
}

export function createNextMapCycleState(
  state: GameState,
  mapId: MapId,
  nextPlayerIds: PlayerId[] = state.playerIds,
): GameState {
  return createRoundState({
    scores: state.scores,
    playerIds: nextPlayerIds,
    round: 1,
    mapCycle: state.mapCycle + 1,
    nextProjectileId: state.nextProjectileId,
    status: "playing",
    matchConfig: state.matchConfig,
    currentMapId: mapId,
    roundWinnerId: null,
    mapVote: null,
  });
}
