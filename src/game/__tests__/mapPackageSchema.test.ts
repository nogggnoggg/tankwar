import { describe, expect, it } from "vitest";
import { PLAYER_IDS } from "../constants";
import {
  DEFAULT_MAP_ID,
  LOCAL_MAP_IDS,
  createMapRegistry,
  getMapById,
  isSupportedMapId,
} from "../maps";
import {
  STARTER_MAP_IDS,
  validateMapCatalog,
  validateMapPackageManifest,
  type RawMapCatalog,
  type RawMapPackageManifest,
} from "../mapPackageSchema";

const validDesertBase: RawMapPackageManifest = {
  mapId: "desert-base",
  name: "Desert Base",
  difficulty: "normal",
  arena: { width: 960, height: 640 },
  assets: {
    background: "background.png",
    preview: "preview.png",
  },
  spawns: {
    p1: { position: { x: 120, y: 520 }, rotation: -0.5 },
    p2: { position: { x: 840, y: 120 }, rotation: 2.6 },
    p3: { position: { x: 120, y: 120 }, rotation: 0.5 },
    p4: { position: { x: 840, y: 520 }, rotation: -2.6 },
    p5: { position: { x: 480, y: 100 }, rotation: 1.57 },
    p6: { position: { x: 480, y: 540 }, rotation: -1.57 },
  },
  obstacles: [
    {
      obstacleId: "desert-base-center-wall",
      position: { x: 420, y: 280 },
      size: { x: 120, y: 80 },
    },
  ],
};

function catalogFor(mapIds: string[]): RawMapCatalog {
  return {
    version: 1,
    defaultMapId: "training-yard",
    maps: mapIds.map((mapId) => ({ mapId, manifest: `${mapId}/map.json` })),
  };
}

describe("map package schema", () => {
  it("loads the starter map package catalog in order", () => {
    expect(DEFAULT_MAP_ID).toBe("training-yard");
    expect(STARTER_MAP_IDS).toEqual(["training-yard", "crossfire", "fortress-grid", "split-field"]);
    expect(LOCAL_MAP_IDS.slice(0, STARTER_MAP_IDS.length)).toEqual(STARTER_MAP_IDS);
    expect(LOCAL_MAP_IDS).toContain("desert-base");
  });

  it("validates a package manifest with gameplay data and optional assets", () => {
    const result = validateMapPackageManifest(validDesertBase, "/maps/desert-base/");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.map.mapId).toBe("desert-base");
    expect(result.map.assets).toEqual({
      background: "/maps/desert-base/background.png",
      preview: "/maps/desert-base/preview.png",
    });
    expect(Object.keys(result.map.spawns)).toEqual(PLAYER_IDS);
  });

  it.each([
    ["missing p6 spawn", { ...validDesertBase, spawns: { ...validDesertBase.spawns, p6: undefined } }],
    [
      "zero-width obstacle",
      {
        ...validDesertBase,
        obstacles: [
          {
            obstacleId: "bad-wall",
            position: { x: 10, y: 10 },
            size: { x: 0, y: 20 },
          },
        ],
      },
    ],
  ] as const)("rejects invalid package data: %s", (_label, manifest) => {
    const result = validateMapPackageManifest(manifest, "/maps/desert-base/");

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("excludes duplicate map ids and invalid non-default packages while requiring a valid default", () => {
    const invalidNoP6 = {
      ...validDesertBase,
      mapId: "broken-map",
      spawns: { ...validDesertBase.spawns, p6: undefined },
    };
    const duplicateCrossfire = { ...validDesertBase, mapId: "crossfire", name: "Duplicate Crossfire" };
    const result = validateMapCatalog(catalogFor(["training-yard", "crossfire", "broken-map", "crossfire"]), {
      "training-yard": getMapById("training-yard"),
      crossfire: getMapById("crossfire"),
      "broken-map": invalidNoP6,
      "crossfire#duplicate": duplicateCrossfire,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.registry.mapIds).toEqual(["training-yard", "crossfire"]);
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.stringContaining("broken-map"),
        expect.stringContaining("duplicate"),
      ]),
    );
  });

  it("fails catalog validation when the default map is invalid", () => {
    const result = validateMapCatalog(catalogFor(["training-yard"]), {
      "training-yard": { ...validDesertBase, mapId: "training-yard", spawns: { ...validDesertBase.spawns, p6: undefined } },
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining("default")]));
  });
});

describe("map registry", () => {
  it("provides clone-safe definitions from the validated starter catalog", () => {
    const first = getMapById("split-field");
    first.obstacles[0].position.x = -999;
    first.spawns.p1.position.x = -999;

    const second = getMapById("split-field");

    expect(second.obstacles[0].position.x).not.toBe(-999);
    expect(second.spawns.p1.position.x).not.toBe(-999);
  });

  it("accepts a valid additional package without changing a hard-coded MapId union", () => {
    const desertBase = validateMapPackageManifest(validDesertBase, "/maps/desert-base/");
    expect(desertBase.ok).toBe(true);
    if (!desertBase.ok) {
      return;
    }
    const registry = createMapRegistry([getMapById("training-yard"), desertBase.map], "training-yard");

    expect(registry.mapIds).toEqual(["training-yard", "desert-base"]);
    expect(registry.isSupportedMapId("desert-base")).toBe(true);
    expect(registry.getMapById("desert-base").name).toBe("Desert Base");
    expect(isSupportedMapId("desert-base")).toBe(true);
  });
});
