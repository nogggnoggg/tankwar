export type LocalPlayerId = "p1" | "p2";
export type PlayerId = LocalPlayerId | "p3" | "p4" | "p5" | "p6";
export type PlayerStateMap<T> = Partial<Record<PlayerId, T>> & Record<LocalPlayerId, T>;
export type MapId = string;
export type MapDifficulty = "easy" | "normal" | "hard";

export interface Vector2 {
  x: number;
  y: number;
}

export interface PlayerInput {
  moveForward: boolean;
  moveBackward: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  fire: boolean;
}

export interface ArenaState {
  width: number;
  height: number;
}

export interface TankState {
  playerId: PlayerId;
  position: Vector2;
  rotation: number;
  alive: boolean;
  reloadMs: number;
}

export interface ProjectileState {
  projectileId: string;
  ownerId: PlayerId;
  position: Vector2;
  velocity: Vector2;
  active: boolean;
}

export interface ObstacleState {
  obstacleId: string;
  position: Vector2;
  size: Vector2;
}

export interface MapDefinition {
  mapId: MapId;
  name: string;
  difficulty: MapDifficulty;
  arena: ArenaState;
  spawns: Record<PlayerId, Pick<TankState, "position" | "rotation">>;
  obstacles: ObstacleState[];
  assets?: {
    background?: string;
    preview?: string;
  };
}

export interface MatchConfig {
  roundsPerMap: number;
}

export interface MapVoteState {
  eligibleMapIds: MapId[];
  requiredVoterIds: string[];
  votes: Partial<Record<string, MapId>>;
  selectedMapId: MapId | null;
}

export type MapVoteResolution =
  | {
      status: "pending";
      selectedMapId: null;
      tiedMapIds: MapId[];
    }
  | {
      status: "resolved";
      selectedMapId: MapId;
      tiedMapIds: MapId[];
    };

export type GameStatus = "pre-match" | "playing" | "round-over" | "map-vote";

export interface GameState {
  arena: ArenaState;
  playerIds: PlayerId[];
  tanks: PlayerStateMap<TankState>;
  projectiles: ProjectileState[];
  obstacles: ObstacleState[];
  scores: PlayerStateMap<number>;
  round: number;
  mapCycle: number;
  status: GameStatus;
  matchConfig: MatchConfig;
  currentMapId: MapId;
  availableMapIds: MapId[];
  roundWinnerId: PlayerId | null;
  mapVote: MapVoteState | null;
  nextProjectileId: number;
}
