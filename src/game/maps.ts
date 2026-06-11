import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBSTACLES,
  SPAWN_POINTS,
  cloneVector,
} from "./constants";
import type { MapDefinition, MapId, ObstacleState, PlayerId, TankState } from "./types";

export const DEFAULT_MAP_ID: MapId = "training-yard";

export const LOCAL_MAPS: MapDefinition[] = [
  {
    mapId: "training-yard",
    name: "Training Yard",
    difficulty: "easy",
    arena: {
      width: ARENA_WIDTH,
      height: ARENA_HEIGHT,
    },
    spawns: cloneSpawns(SPAWN_POINTS),
    obstacles: cloneObstacles(OBSTACLES),
  },
  {
    mapId: "crossfire",
    name: "Crossfire",
    difficulty: "normal",
    arena: {
      width: ARENA_WIDTH,
      height: ARENA_HEIGHT,
    },
    spawns: {
      p1: {
        position: { x: 120, y: ARENA_HEIGHT - 130 },
        rotation: -Math.PI / 8,
      },
      p2: {
        position: { x: ARENA_WIDTH - 120, y: 130 },
        rotation: Math.PI - Math.PI / 8,
      },
      p3: {
        position: { x: ARENA_WIDTH / 2, y: 120 },
        rotation: Math.PI / 2,
      },
      p4: {
        position: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT - 120 },
        rotation: -Math.PI / 2,
      },
      p5: {
        position: { x: 130, y: ARENA_HEIGHT / 2 },
        rotation: 0,
      },
      p6: {
        position: { x: ARENA_WIDTH - 130, y: ARENA_HEIGHT / 2 },
        rotation: Math.PI,
      },
    },
    obstacles: [
      {
        obstacleId: "crossfire-north-left",
        position: { x: 245, y: 110 },
        size: { x: 88, y: 160 },
      },
      {
        obstacleId: "crossfire-south-right",
        position: { x: ARENA_WIDTH - 333, y: ARENA_HEIGHT - 270 },
        size: { x: 88, y: 160 },
      },
      {
        obstacleId: "crossfire-center",
        position: { x: ARENA_WIDTH / 2 - 54, y: ARENA_HEIGHT / 2 - 42 },
        size: { x: 108, y: 84 },
      },
      {
        obstacleId: "crossfire-south-left",
        position: { x: 250, y: ARENA_HEIGHT - 175 },
        size: { x: 170, y: 46 },
      },
      {
        obstacleId: "crossfire-north-right",
        position: { x: ARENA_WIDTH - 420, y: 130 },
        size: { x: 170, y: 46 },
      },
    ],
  },
];

export const LOCAL_MAP_IDS: MapId[] = LOCAL_MAPS.map((map) => map.mapId);

export function getMapById(mapId: MapId): MapDefinition {
  return cloneMapDefinition(
    LOCAL_MAPS.find((map) => map.mapId === mapId) ??
      LOCAL_MAPS.find((map) => map.mapId === DEFAULT_MAP_ID)!,
  );
}

export function cloneMapDefinition(map: MapDefinition): MapDefinition {
  return {
    ...map,
    arena: { ...map.arena },
    spawns: cloneSpawns(map.spawns),
    obstacles: cloneObstacles(map.obstacles),
  };
}

function cloneSpawns(
  spawns: Record<PlayerId, Pick<TankState, "position" | "rotation">>,
): Record<PlayerId, Pick<TankState, "position" | "rotation">> {
  return Object.fromEntries(
    Object.entries(spawns).map(([playerId, spawn]) => [
      playerId,
      {
        position: cloneVector(spawn.position),
        rotation: spawn.rotation,
      },
    ]),
  ) as Record<PlayerId, Pick<TankState, "position" | "rotation">>;
}

function cloneObstacles(obstacles: ObstacleState[]): ObstacleState[] {
  return obstacles.map((obstacle) => ({
    obstacleId: obstacle.obstacleId,
    position: cloneVector(obstacle.position),
    size: cloneVector(obstacle.size),
  }));
}
