import catalog from "../../public/maps/catalog.json";
import crossfire from "../../public/maps/crossfire/map.json";
import desertBase from "../../public/maps/desert-base/map.json";
import fortressGrid from "../../public/maps/fortress-grid/map.json";
import splitField from "../../public/maps/split-field/map.json";
import trainingYard from "../../public/maps/training-yard/map.json";
import {
  cloneMapDefinition,
  createValidatedMapRegistry,
  validateMapCatalog,
  type MapRegistry,
} from "./mapPackageSchema";
import type { MapDefinition, MapId } from "./types";

const BUILT_IN_MANIFESTS: Record<string, unknown> = {
  "training-yard": trainingYard,
  crossfire,
  "fortress-grid": fortressGrid,
  "split-field": splitField,
  "desert-base": desertBase,
};

const validation = validateMapCatalog(catalog, BUILT_IN_MANIFESTS);

if (!validation.ok) {
  throw new Error(`Invalid map package catalog: ${validation.errors.join("; ")}`);
}

const DEFAULT_REGISTRY = validation.registry;

export const DEFAULT_MAP_ID: MapId = DEFAULT_REGISTRY.defaultMapId;
export const LOCAL_MAPS: MapDefinition[] = DEFAULT_REGISTRY.maps.map(cloneMapDefinition);
export const LOCAL_MAP_IDS: MapId[] = [...DEFAULT_REGISTRY.mapIds];
export const LOCAL_MAP_METADATA = DEFAULT_REGISTRY.metadata.map((metadata) => ({
  ...metadata,
  ...(metadata.assets ? { assets: { ...metadata.assets } } : {}),
}));

export function createMapRegistry(
  maps: MapDefinition[],
  defaultMapId: MapId = DEFAULT_MAP_ID,
): MapRegistry {
  return createValidatedMapRegistry(maps, defaultMapId);
}

export function getMapById(mapId: MapId): MapDefinition {
  return DEFAULT_REGISTRY.getMapById(mapId);
}

export function isSupportedMapId(mapId: string): mapId is MapId {
  return DEFAULT_REGISTRY.isSupportedMapId(mapId);
}

export { cloneMapDefinition };
