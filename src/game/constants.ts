import type { LocalPlayerId, ObstacleState, PlayerId, PlayerInput, TankState, Vector2 } from "./types";

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 640;
export const SUPPORTED_ROUNDS_PER_MAP = [3, 5, 7] as const;
export const DEFAULT_ROUNDS_PER_MAP = 3;

export const TANK_WIDTH = 42;
export const TANK_HEIGHT = 34;
export const TANK_SPEED = 180;
export const TANK_TURN_SPEED = Math.PI * 1.7;
export const TANK_RELOAD_MS = 420;

export const PROJECTILE_RADIUS = 5;
export const PROJECTILE_SPEED = 430;
export const PROJECTILE_SPAWN_OFFSET = TANK_WIDTH / 2 + PROJECTILE_RADIUS + 2;

export const MAX_DELTA_MS = 40;

export const PLAYER_IDS: PlayerId[] = ["p1", "p2", "p3", "p4", "p5", "p6"];
export const LOCAL_PLAYER_IDS: LocalPlayerId[] = ["p1", "p2"];
export type SupportedRoomCapacity = 4 | 5 | 6;

export const EMPTY_PLAYER_INPUT: PlayerInput = {
  moveForward: false,
  moveBackward: false,
  turnLeft: false,
  turnRight: false,
  fire: false,
};

export function getPlayerIdsForCapacity(capacity: SupportedRoomCapacity): PlayerId[] {
  return PLAYER_IDS.slice(0, capacity);
}

export const SPAWN_POINTS: Record<PlayerId, Pick<TankState, "position" | "rotation">> = {
  p1: {
    position: { x: 120, y: ARENA_HEIGHT / 2 },
    rotation: 0,
  },
  p2: {
    position: { x: ARENA_WIDTH - 120, y: ARENA_HEIGHT / 2 },
    rotation: Math.PI,
  },
  p3: {
    position: { x: ARENA_WIDTH / 2, y: 110 },
    rotation: Math.PI / 2,
  },
  p4: {
    position: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT - 110 },
    rotation: -Math.PI / 2,
  },
  p5: {
    position: { x: 140, y: 120 },
    rotation: Math.PI / 4,
  },
  p6: {
    position: { x: ARENA_WIDTH - 140, y: ARENA_HEIGHT - 120 },
    rotation: -Math.PI * 0.75,
  },
};

export const OBSTACLES: ObstacleState[] = [
  {
    obstacleId: "center-wall-top",
    position: { x: ARENA_WIDTH / 2 - 30, y: 130 },
    size: { x: 60, y: 140 },
  },
  {
    obstacleId: "center-wall-bottom",
    position: { x: ARENA_WIDTH / 2 - 30, y: ARENA_HEIGHT - 270 },
    size: { x: 60, y: 140 },
  },
  {
    obstacleId: "mid-block-left",
    position: { x: 290, y: ARENA_HEIGHT / 2 - 40 },
    size: { x: 74, y: 80 },
  },
  {
    obstacleId: "mid-block-right",
    position: { x: ARENA_WIDTH - 364, y: ARENA_HEIGHT / 2 - 40 },
    size: { x: 74, y: 80 },
  },
];

export function cloneVector(vector: Vector2): Vector2 {
  return { x: vector.x, y: vector.y };
}
