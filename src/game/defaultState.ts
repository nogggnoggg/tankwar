import { DEFAULT_ROUNDS_PER_MAP, LOCAL_PLAYER_IDS, cloneVector } from "./constants";
import { cloneMapVoteState } from "./mapVoting";
import { DEFAULT_MAP_ID, LOCAL_MAP_IDS, getMapById } from "./maps";
import type {
  GameState,
  MapDefinition,
  MapId,
  MatchConfig,
  PlayerId,
  PlayerStateMap,
  TankState,
} from "./types";

export function createTank(playerId: PlayerId, map: MapDefinition = getMapById(DEFAULT_MAP_ID)): TankState {
  const spawn = map.spawns[playerId];

  return {
    playerId,
    position: cloneVector(spawn.position),
    rotation: spawn.rotation,
    alive: true,
    reloadMs: 0,
  };
}

export function createInitialGameState(): GameState {
  return createRoundState({
    playerIds: [...LOCAL_PLAYER_IDS],
    scores: createScoreMap(LOCAL_PLAYER_IDS),
    round: 1,
    mapCycle: 1,
    nextProjectileId: 1,
    status: "pre-match",
    matchConfig: { roundsPerMap: DEFAULT_ROUNDS_PER_MAP },
    currentMapId: DEFAULT_MAP_ID,
    roundWinnerId: null,
    mapVote: null,
  });
}

export function createConfiguredMatch(
  roundsPerMap: number,
  mapId: MapId = DEFAULT_MAP_ID,
  playerIds: PlayerId[] = [...LOCAL_PLAYER_IDS],
): GameState {
  return createRoundState({
    playerIds,
    scores: createScoreMap(playerIds),
    round: 1,
    mapCycle: 1,
    nextProjectileId: 1,
    status: "playing",
    matchConfig: { roundsPerMap },
    currentMapId: mapId,
    roundWinnerId: null,
    mapVote: null,
  });
}

export function createRoundState(
  options: Pick<
    GameState,
    | "scores"
    | "playerIds"
    | "round"
    | "mapCycle"
    | "nextProjectileId"
    | "status"
    | "matchConfig"
    | "currentMapId"
    | "roundWinnerId"
    | "mapVote"
  >,
): GameState {
  const map = getMapById(options.currentMapId);
  const playerIds = [...options.playerIds];
  const scores = ensureScoreMapForPlayers(options.scores, playerIds);

  return {
    arena: { ...map.arena },
    playerIds,
    tanks: createTankMap(playerIds, map),
    projectiles: [],
    obstacles: map.obstacles.map((obstacle) => ({
      obstacleId: obstacle.obstacleId,
      position: cloneVector(obstacle.position),
      size: cloneVector(obstacle.size),
    })),
    scores,
    round: options.round,
    mapCycle: options.mapCycle,
    status: options.status,
    matchConfig: cloneMatchConfig(options.matchConfig),
    currentMapId: options.currentMapId,
    availableMapIds: [...LOCAL_MAP_IDS],
    roundWinnerId: options.roundWinnerId,
    mapVote: options.mapVote ? cloneMapVoteState(options.mapVote) : null,
    nextProjectileId: options.nextProjectileId,
  };
}

export function cloneGameState(state: GameState): GameState {
  return {
    arena: { ...state.arena },
    playerIds: [...state.playerIds],
    tanks: state.playerIds.reduce(
      (tanks, playerId) => {
        const tank = state.tanks[playerId];
        if (!tank) {
          return tanks;
        }
        tanks[playerId] = {
          ...tank,
          position: cloneVector(tank.position),
        };
        return tanks;
      },
      {} as GameState["tanks"],
    ),
    projectiles: state.projectiles.map((projectile) => ({
      ...projectile,
      position: cloneVector(projectile.position),
      velocity: cloneVector(projectile.velocity),
    })),
    obstacles: state.obstacles.map((obstacle) => ({
      ...obstacle,
      position: cloneVector(obstacle.position),
      size: cloneVector(obstacle.size),
    })),
    scores: clonePlayerStateMap(state.scores),
    round: state.round,
    mapCycle: state.mapCycle,
    status: state.status,
    matchConfig: cloneMatchConfig(state.matchConfig),
    currentMapId: state.currentMapId,
    availableMapIds: [...state.availableMapIds],
    roundWinnerId: state.roundWinnerId,
    mapVote: state.mapVote ? cloneMapVoteState(state.mapVote) : null,
    nextProjectileId: state.nextProjectileId,
  };
}

function cloneMatchConfig(matchConfig: MatchConfig): MatchConfig {
  return {
    roundsPerMap: matchConfig.roundsPerMap,
  };
}

function createScoreMap(playerIds: PlayerId[]): PlayerStateMap<number> {
  return ensureScoreMapForPlayers({ p1: 0, p2: 0 }, playerIds);
}

function ensureScoreMapForPlayers(
  scores: PlayerStateMap<number>,
  playerIds: PlayerId[],
): PlayerStateMap<number> {
  return playerIds.reduce(
    (scores, playerId) => {
      scores[playerId] = scores[playerId] ?? 0;
      return scores;
    },
    clonePlayerStateMap(scores),
  );
}

function createTankMap(playerIds: PlayerId[], map: MapDefinition): PlayerStateMap<TankState> {
  return playerIds.reduce(
    (tanks, playerId) => {
      tanks[playerId] = createTank(playerId, map);
      return tanks;
    },
    {
      p1: createTank("p1", map),
      p2: createTank("p2", map),
    } as PlayerStateMap<TankState>,
  );
}

function clonePlayerStateMap<T>(stateMap: PlayerStateMap<T>): PlayerStateMap<T> {
  return { ...stateMap };
}
