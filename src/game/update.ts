import {
  EMPTY_PLAYER_INPUT,
  MAX_DELTA_MS,
  PROJECTILE_SPAWN_OFFSET,
  PROJECTILE_SPEED,
  TANK_RELOAD_MS,
  TANK_SPEED,
  TANK_TURN_SPEED,
} from "./constants";
import { cloneGameState } from "./defaultState";
import {
  projectileHitsObstacle,
  projectileHitsTank,
  projectileIsOutsideArena,
  resolveTankPosition,
} from "./collision";
import type {
  GameState,
  PlayerId,
  PlayerInput,
  ProjectileState,
  TankState,
  Vector2,
} from "./types";

export function updateGameState(
  state: GameState,
  inputs: Partial<Record<PlayerId, PlayerInput>>,
  deltaMs: number,
): GameState {
  if (state.status !== "playing") {
    return cloneGameState(state);
  }

  const stepMs = Math.min(Math.max(deltaMs, 0), MAX_DELTA_MS);
  const stepSeconds = stepMs / 1000;
  const next = cloneGameState(state);
  const newlyFired: ProjectileState[] = [];

  for (const playerId of next.playerIds) {
    const tank = next.tanks[playerId];
    if (!tank) {
      continue;
    }
    if (!tank.alive) {
      next.tanks[playerId] = { ...tank };
      continue;
    }
    const input = inputs[playerId] ?? EMPTY_PLAYER_INPUT;
    const updatedTank = updateTank(tank, input, stepMs, stepSeconds);
    updatedTank.position = resolveTankPosition(
      updatedTank,
      tank.position,
      next.arena,
      next.obstacles,
    );

    if (input.fire && updatedTank.reloadMs <= 0) {
      newlyFired.push(createProjectile(updatedTank, next.nextProjectileId));
      next.nextProjectileId += 1;
      updatedTank.reloadMs = TANK_RELOAD_MS;
    }

    next.tanks[playerId] = updatedTank;
  }

  const movedProjectiles = next.projectiles
    .map((projectile) => moveProjectile(projectile, stepSeconds))
    .filter((projectile) => {
      if (projectileIsOutsideArena(projectile.position, next.arena)) {
        return false;
      }

      if (projectileHitsObstacle(projectile.position, next.obstacles)) {
        return false;
      }

      return projectile.active;
    });
  next.projectiles = [...movedProjectiles, ...newlyFired];

  const hit = findProjectileHit(next);
  if (hit) {
    return applyHit(next, hit.projectile.ownerId, hit.targetId);
  }

  return next;
}

function updateTank(
  tank: TankState,
  input: PlayerInput,
  stepMs: number,
  stepSeconds: number,
): TankState {
  const turnDirection = Number(input.turnRight) - Number(input.turnLeft);
  const moveDirection = Number(input.moveForward) - Number(input.moveBackward);
  const rotation = tank.rotation + turnDirection * TANK_TURN_SPEED * stepSeconds;

  return {
    ...tank,
    rotation,
    position: {
      x: tank.position.x + Math.cos(rotation) * moveDirection * TANK_SPEED * stepSeconds,
      y: tank.position.y + Math.sin(rotation) * moveDirection * TANK_SPEED * stepSeconds,
    },
    reloadMs: Math.max(0, tank.reloadMs - stepMs),
  };
}

function createProjectile(tank: TankState, nextProjectileId: number): ProjectileState {
  const direction = directionFromRotation(tank.rotation);

  return {
    projectileId: `${tank.playerId}-${nextProjectileId}`,
    ownerId: tank.playerId,
    position: {
      x: tank.position.x + direction.x * PROJECTILE_SPAWN_OFFSET,
      y: tank.position.y + direction.y * PROJECTILE_SPAWN_OFFSET,
    },
    velocity: {
      x: direction.x * PROJECTILE_SPEED,
      y: direction.y * PROJECTILE_SPEED,
    },
    active: true,
  };
}

function moveProjectile(projectile: ProjectileState, stepSeconds: number): ProjectileState {
  return {
    ...projectile,
    position: {
      x: projectile.position.x + projectile.velocity.x * stepSeconds,
      y: projectile.position.y + projectile.velocity.y * stepSeconds,
    },
  };
}

type ProjectileHit = {
  projectile: ProjectileState;
  targetId: PlayerId;
};

function findProjectileHit(state: GameState): ProjectileHit | null {
  for (const projectile of state.projectiles) {
    for (const targetId of state.playerIds) {
      if (targetId === projectile.ownerId) {
        continue;
      }
      const target = state.tanks[targetId];
      if (target?.alive && projectileHitsTank(projectile.position, target)) {
        return { projectile, targetId };
      }
    }
  }

  return null;
}

function applyHit(state: GameState, shooterId: PlayerId, targetId: PlayerId): GameState {
  const next = cloneGameState(state);
  const scores = {
    ...state.scores,
    [shooterId]: (state.scores[shooterId] ?? 0) + 1,
  };
  const target = next.tanks[targetId];

  if (target) {
    next.tanks[targetId] = {
      ...target,
      alive: false,
    };
  }

  const activePlayerIds = next.playerIds.filter((playerId) => next.tanks[playerId]?.alive);

  return {
    ...next,
    scores,
    projectiles: [],
    status: activePlayerIds.length <= 1 ? "round-over" : "playing",
    roundWinnerId: activePlayerIds.length <= 1 ? (activePlayerIds[0] ?? shooterId) : null,
    mapVote: null,
  };
}

function directionFromRotation(rotation: number): Vector2 {
  return {
    x: Math.cos(rotation),
    y: Math.sin(rotation),
  };
}
