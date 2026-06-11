import { PROJECTILE_RADIUS, TANK_HEIGHT, TANK_WIDTH } from "./constants";
import type { ArenaState, ObstacleState, TankState, Vector2 } from "./types";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function tankRect(tank: TankState): Rect {
  return {
    x: tank.position.x - TANK_WIDTH / 2,
    y: tank.position.y - TANK_HEIGHT / 2,
    width: TANK_WIDTH,
    height: TANK_HEIGHT,
  };
}

export function obstacleRect(obstacle: ObstacleState): Rect {
  return {
    x: obstacle.position.x,
    y: obstacle.position.y,
    width: obstacle.size.x,
    height: obstacle.size.y,
  };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function circleIntersectsRect(center: Vector2, radius: number, rect: Rect): boolean {
  const closestX = clamp(center.x, rect.x, rect.x + rect.width);
  const closestY = clamp(center.y, rect.y, rect.y + rect.height);
  const dx = center.x - closestX;
  const dy = center.y - closestY;

  return dx * dx + dy * dy <= radius * radius;
}

export function keepTankInArena(position: Vector2, arena: ArenaState): Vector2 {
  return {
    x: clamp(position.x, TANK_WIDTH / 2, arena.width - TANK_WIDTH / 2),
    y: clamp(position.y, TANK_HEIGHT / 2, arena.height - TANK_HEIGHT / 2),
  };
}

export function isTankBlockedByObstacle(
  tank: TankState,
  obstacles: ObstacleState[],
): boolean {
  const footprint = tankRect(tank);
  return obstacles.some((obstacle) => rectsOverlap(footprint, obstacleRect(obstacle)));
}

export function resolveTankPosition(
  proposedTank: TankState,
  previousPosition: Vector2,
  arena: ArenaState,
  obstacles: ObstacleState[],
): Vector2 {
  const clampedPosition = keepTankInArena(proposedTank.position, arena);
  const clampedTank = {
    ...proposedTank,
    position: clampedPosition,
  };

  if (isTankBlockedByObstacle(clampedTank, obstacles)) {
    return keepTankInArena(previousPosition, arena);
  }

  return clampedPosition;
}

export function projectileIsOutsideArena(position: Vector2, arena: ArenaState): boolean {
  return (
    position.x < -PROJECTILE_RADIUS ||
    position.x > arena.width + PROJECTILE_RADIUS ||
    position.y < -PROJECTILE_RADIUS ||
    position.y > arena.height + PROJECTILE_RADIUS
  );
}

export function projectileHitsObstacle(
  position: Vector2,
  obstacles: ObstacleState[],
): boolean {
  return obstacles.some((obstacle) =>
    circleIntersectsRect(position, PROJECTILE_RADIUS, obstacleRect(obstacle)),
  );
}

export function projectileHitsTank(position: Vector2, tank: TankState): boolean {
  return circleIntersectsRect(position, PROJECTILE_RADIUS, tankRect(tank));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
