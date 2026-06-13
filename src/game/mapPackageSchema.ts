import { PLAYER_IDS } from "./constants";
import type { MapDefinition, MapDifficulty, MapId, ObstacleState, PlayerId, TankState } from "./types";

export const STARTER_MAP_IDS = [
  "training-yard",
  "crossfire",
  "fortress-grid",
  "split-field",
] as const;

export interface RawMapCatalog {
  version: number;
  defaultMapId: string;
  maps: Array<{
    mapId: string;
    manifest: string;
  }>;
}

export interface RawMapPackageManifest {
  mapId: string;
  name: string;
  difficulty: string;
  arena: {
    width: number;
    height: number;
  };
  assets?: {
    background?: string;
    preview?: string;
  };
  spawns: Record<string, Pick<TankState, "position" | "rotation"> | undefined>;
  obstacles: ObstacleState[];
}

export interface MapMetadata {
  mapId: MapId;
  name: string;
  difficulty: MapDifficulty;
  assets?: MapDefinition["assets"];
}

export interface MapRegistry {
  defaultMapId: MapId;
  diagnostics: string[];
  mapIds: MapId[];
  maps: MapDefinition[];
  metadata: MapMetadata[];
  getMapById: (mapId: string) => MapDefinition;
  isSupportedMapId: (mapId: string) => mapId is MapId;
}

type ValidationResult<T> =
  | {
      ok: true;
      value: T;
    }
  | {
      ok: false;
      errors: string[];
    };

export type MapManifestValidationResult =
  | {
      ok: true;
      map: MapDefinition;
    }
  | {
      ok: false;
      errors: string[];
    };

export type MapCatalogValidationResult =
  | {
      ok: true;
      diagnostics: string[];
      registry: MapRegistry;
    }
  | {
      ok: false;
      errors: string[];
    };

export function validateMapPackageManifest(
  manifest: unknown,
  packageBasePath = "",
): MapManifestValidationResult {
  if (!isObject(manifest)) {
    return { ok: false, errors: ["manifest must be an object"] };
  }

  const errors: string[] = [];
  const raw = manifest as Partial<RawMapPackageManifest>;

  if (!isNonEmptyString(raw.mapId)) {
    errors.push("mapId must be a non-empty string");
  }
  if (!isNonEmptyString(raw.name)) {
    errors.push(`${raw.mapId ?? "map"} name must be a non-empty string`);
  }
  if (!isDifficulty(raw.difficulty)) {
    errors.push(`${raw.mapId ?? "map"} difficulty must be easy, normal, or hard`);
  }

  const arena = validateArena(raw.mapId, raw.arena);
  if (!arena.ok) {
    errors.push(...arena.errors);
  }

  const spawns = validateSpawns(raw.mapId, raw.spawns);
  if (!spawns.ok) {
    errors.push(...spawns.errors);
  }

  const obstacles = validateObstacles(raw.mapId, raw.obstacles);
  if (!obstacles.ok) {
    errors.push(...obstacles.errors);
  }

  if (errors.length > 0 || !arena.ok || !spawns.ok || !obstacles.ok) {
    return { ok: false, errors };
  }

  const assets = resolveAssets(raw.assets, packageBasePath);
  return {
    ok: true,
    map: {
      mapId: raw.mapId!,
      name: raw.name!,
      difficulty: raw.difficulty as MapDifficulty,
      arena: arena.value,
      spawns: spawns.value,
      obstacles: obstacles.value,
      ...(assets ? { assets } : {}),
    },
  };
}

export function validateMapCatalog(
  catalog: unknown,
  manifestsByMapId: Record<string, unknown>,
): MapCatalogValidationResult {
  if (!isObject(catalog)) {
    return { ok: false, errors: ["catalog must be an object"] };
  }

  const raw = catalog as Partial<RawMapCatalog>;
  const errors: string[] = [];
  const diagnostics: string[] = [];
  const maps: MapDefinition[] = [];
  const seen = new Set<string>();

  if (!Number.isInteger(raw.version) || raw.version! <= 0) {
    errors.push("catalog version must be a positive integer");
  }
  if (!isNonEmptyString(raw.defaultMapId)) {
    errors.push("catalog defaultMapId must be a non-empty string");
  }
  if (!Array.isArray(raw.maps)) {
    errors.push("catalog maps must be an array");
  }

  if (errors.length > 0 || !Array.isArray(raw.maps)) {
    return { ok: false, errors };
  }

  for (const entry of raw.maps) {
    if (!isObject(entry) || !isNonEmptyString(entry.mapId) || !isNonEmptyString(entry.manifest)) {
      diagnostics.push("invalid catalog entry skipped");
      continue;
    }
    if (seen.has(entry.mapId)) {
      diagnostics.push(`duplicate mapId ${entry.mapId} skipped`);
      continue;
    }
    seen.add(entry.mapId);

    const manifest = manifestsByMapId[entry.mapId];
    const result = validateMapPackageManifest(manifest, packageBasePathFor(entry.manifest));
    if (!result.ok) {
      const message = `${entry.mapId} invalid: ${result.errors.join("; ")}`;
      if (entry.mapId === raw.defaultMapId) {
        errors.push(`default map ${message}`);
      } else {
        diagnostics.push(message);
      }
      continue;
    }

    maps.push(result.map);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  if (!raw.defaultMapId || !maps.some((map) => map.mapId === raw.defaultMapId)) {
    return { ok: false, errors: [`default map ${raw.defaultMapId ?? ""} is not valid`] };
  }

  return {
    ok: true,
    diagnostics,
    registry: createValidatedMapRegistry(maps, raw.defaultMapId, diagnostics),
  };
}

export function createValidatedMapRegistry(
  maps: MapDefinition[],
  defaultMapId: MapId,
  diagnostics: string[] = [],
): MapRegistry {
  const clonedMaps = maps.map(cloneMapDefinition);
  const mapIds = clonedMaps.map((map) => map.mapId);
  const defaultMap = clonedMaps.find((map) => map.mapId === defaultMapId) ?? clonedMaps[0];

  if (!defaultMap) {
    throw new Error("map registry requires at least one valid map");
  }

  return {
    defaultMapId: defaultMap.mapId,
    diagnostics: [...diagnostics],
    mapIds,
    maps: clonedMaps.map(cloneMapDefinition),
    metadata: clonedMaps.map((map) => ({
      mapId: map.mapId,
      name: map.name,
      difficulty: map.difficulty,
      ...(map.assets ? { assets: { ...map.assets } } : {}),
    })),
    getMapById(mapId) {
      return cloneMapDefinition(
        clonedMaps.find((map) => map.mapId === mapId) ??
          clonedMaps.find((map) => map.mapId === defaultMap.mapId)!,
      );
    },
    isSupportedMapId(mapId): mapId is MapId {
      return mapIds.includes(mapId);
    },
  };
}

export function cloneMapDefinition(map: MapDefinition): MapDefinition {
  return {
    ...map,
    arena: { ...map.arena },
    spawns: Object.fromEntries(
      Object.entries(map.spawns).map(([playerId, spawn]) => [
        playerId,
        {
          position: { ...spawn.position },
          rotation: spawn.rotation,
        },
      ]),
    ) as Record<PlayerId, Pick<TankState, "position" | "rotation">>,
    obstacles: map.obstacles.map((obstacle) => ({
      obstacleId: obstacle.obstacleId,
      position: { ...obstacle.position },
      size: { ...obstacle.size },
    })),
    ...(map.assets ? { assets: { ...map.assets } } : {}),
  };
}

function validateArena(mapId: unknown, arena: unknown): ValidationResult<MapDefinition["arena"]> {
  if (!isObject(arena)) {
    return { ok: false, errors: [`${mapId ?? "map"} arena must be an object`] };
  }
  const width = (arena as { width?: unknown }).width;
  const height = (arena as { height?: unknown }).height;
  const errors: string[] = [];
  if (!isPositiveFinite(width)) {
    errors.push(`${mapId ?? "map"} arena width must be positive`);
  }
  if (!isPositiveFinite(height)) {
    errors.push(`${mapId ?? "map"} arena height must be positive`);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value: { width, height } as MapDefinition["arena"] };
}

function validateSpawns(
  mapId: unknown,
  spawns: unknown,
): ValidationResult<Record<PlayerId, Pick<TankState, "position" | "rotation">>> {
  if (!isObject(spawns)) {
    return { ok: false, errors: [`${mapId ?? "map"} spawns must be an object`] };
  }

  const errors: string[] = [];
  const validated: Partial<Record<PlayerId, Pick<TankState, "position" | "rotation">>> = {};
  for (const playerId of PLAYER_IDS) {
    const spawn = (spawns as Record<string, unknown>)[playerId];
    if (!isObject(spawn)) {
      errors.push(`${mapId ?? "map"} missing ${playerId} spawn`);
      continue;
    }
    const position = (spawn as { position?: unknown }).position;
    const rotation = (spawn as { rotation?: unknown }).rotation;
    if (!isObject(position) || !isFiniteNumber((position as { x?: unknown }).x) || !isFiniteNumber((position as { y?: unknown }).y)) {
      errors.push(`${mapId ?? "map"} ${playerId} spawn position must be finite`);
      continue;
    }
    if (!isFiniteNumber(rotation)) {
      errors.push(`${mapId ?? "map"} ${playerId} spawn rotation must be finite`);
      continue;
    }
    validated[playerId] = {
      position: {
        x: (position as { x: number }).x,
        y: (position as { y: number }).y,
      },
      rotation,
    };
  }

  return errors.length > 0
    ? { ok: false, errors }
    : {
        ok: true,
        value: validated as Record<PlayerId, Pick<TankState, "position" | "rotation">>,
      };
}

function validateObstacles(mapId: unknown, obstacles: unknown): ValidationResult<ObstacleState[]> {
  if (!Array.isArray(obstacles)) {
    return { ok: false, errors: [`${mapId ?? "map"} obstacles must be an array`] };
  }

  const errors: string[] = [];
  const validated: ObstacleState[] = [];
  for (const [index, obstacle] of obstacles.entries()) {
    if (!isObject(obstacle) || !isNonEmptyString((obstacle as { obstacleId?: unknown }).obstacleId)) {
      errors.push(`${mapId ?? "map"} obstacle ${index} must have an obstacleId`);
      continue;
    }
    const position = (obstacle as { position?: unknown }).position;
    const size = (obstacle as { size?: unknown }).size;
    if (!isObject(position) || !isFiniteNumber((position as { x?: unknown }).x) || !isFiniteNumber((position as { y?: unknown }).y)) {
      errors.push(`${mapId ?? "map"} obstacle ${index} position must be finite`);
      continue;
    }
    if (!isObject(size) || !isPositiveFinite((size as { x?: unknown }).x) || !isPositiveFinite((size as { y?: unknown }).y)) {
      errors.push(`${mapId ?? "map"} obstacle ${index} size must be positive`);
      continue;
    }
    validated.push({
      obstacleId: (obstacle as { obstacleId: string }).obstacleId,
      position: {
        x: (position as { x: number }).x,
        y: (position as { y: number }).y,
      },
      size: {
        x: (size as { x: number }).x,
        y: (size as { y: number }).y,
      },
    });
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, value: validated };
}

function resolveAssets(
  assets: RawMapPackageManifest["assets"],
  packageBasePath: string,
): MapDefinition["assets"] | undefined {
  if (!assets) {
    return undefined;
  }
  const resolved: NonNullable<MapDefinition["assets"]> = {};
  if (isNonEmptyString(assets.background)) {
    resolved.background = resolveAssetPath(packageBasePath, assets.background);
  }
  if (isNonEmptyString(assets.preview)) {
    resolved.preview = resolveAssetPath(packageBasePath, assets.preview);
  }
  return Object.keys(resolved).length > 0 ? resolved : undefined;
}

function packageBasePathFor(manifestPath: string): string {
  const index = manifestPath.lastIndexOf("/");
  return index >= 0 ? `/maps/${manifestPath.slice(0, index + 1)}` : "/maps/";
}

function resolveAssetPath(packageBasePath: string, assetPath: string): string {
  const base = packageBasePath.endsWith("/") ? packageBasePath : `${packageBasePath}/`;
  return assetPath.startsWith("/") ? assetPath : `${base}${assetPath}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isDifficulty(value: unknown): value is MapDifficulty {
  return value === "easy" || value === "normal" || value === "hard";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPositiveFinite(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}
