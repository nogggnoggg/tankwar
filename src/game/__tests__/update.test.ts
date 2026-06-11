import { describe, expect, it } from "vitest";
import {
  getPlayerIdsForCapacity,
  PROJECTILE_SPAWN_OFFSET,
  TANK_HEIGHT,
  TANK_RELOAD_MS,
  TANK_WIDTH,
} from "../constants";
import { createConfiguredMatch, createInitialGameState } from "../defaultState";
import { isTankBlockedByObstacle } from "../collision";
import { createNextMapCycleState, createNextRoundState } from "../match";
import { getMapById } from "../maps";
import { updateGameState } from "../update";
import type { PlayerInput } from "../types";

const idle: PlayerInput = {
  moveForward: false,
  moveBackward: false,
  turnLeft: false,
  turnRight: false,
  fire: false,
};

describe("updateGameState", () => {
  it("returns equivalent next states for equal inputs and elapsed time", () => {
    const state = createConfiguredMatch(3);
    const input = {
      p1: { ...idle, moveForward: true, turnRight: true },
      p2: { ...idle, moveBackward: true },
    };

    const nextA = updateGameState(state, input, 16);
    const nextB = updateGameState(state, input, 16);

    expect(nextA).toEqual(nextB);
    expect(state).toEqual(createConfiguredMatch(3));
  });

  it("rotates and moves a tank from player input", () => {
    const state = createConfiguredMatch(3);
    const next = updateGameState(
      state,
      {
        p1: { ...idle, moveForward: true, turnRight: true },
      },
      40,
    );

    expect(next.tanks.p1.rotation).toBeGreaterThan(state.tanks.p1.rotation);
    expect(next.tanks.p1.position.x).toBeGreaterThan(state.tanks.p1.position.x);
    expect(next.tanks.p1.position.y).toBeGreaterThan(state.tanks.p1.position.y);
  });

  it("keeps tanks inside arena bounds when movement would leave the arena", () => {
    const state = createConfiguredMatch(3);
    state.tanks.p1.position = { x: TANK_WIDTH / 2 + 1, y: TANK_HEIGHT / 2 + 4 };
    state.tanks.p1.rotation = Math.PI;

    const next = updateGameState(
      state,
      {
        p1: { ...idle, moveForward: true },
      },
      40,
    );

    expect(next.tanks.p1.position.x).toBeGreaterThanOrEqual(TANK_WIDTH / 2);
    expect(next.tanks.p1.position.y).toBeGreaterThanOrEqual(TANK_HEIGHT / 2);
    expect(next.tanks.p1.alive).toBe(true);
  });

  it("prevents tanks from overlapping blocking obstacles", () => {
    const state = createConfiguredMatch(3);
    const obstacle = state.obstacles.find((item) => item.obstacleId === "mid-block-left");
    expect(obstacle).toBeDefined();

    state.tanks.p1.position = {
      x: obstacle!.position.x - TANK_WIDTH / 2 - 1,
      y: obstacle!.position.y + obstacle!.size.y / 2,
    };
    state.tanks.p1.rotation = 0;

    const next = updateGameState(
      state,
      {
        p1: { ...idle, moveForward: true },
      },
      40,
    );

    expect(next.tanks.p1.position).toEqual(state.tanks.p1.position);
    expect(isTankBlockedByObstacle(next.tanks.p1, next.obstacles)).toBe(false);
    expect(next.tanks.p1.alive).toBe(true);
  });

  it("creates a projectile at the tank muzzle and applies reload", () => {
    const state = createConfiguredMatch(3);
    const next = updateGameState(
      state,
      {
        p1: { ...idle, fire: true },
      },
      0,
    );

    expect(next.projectiles).toHaveLength(1);
    expect(next.projectiles[0]).toMatchObject({
      projectileId: "p1-1",
      ownerId: "p1",
      active: true,
    });
    expect(next.projectiles[0].position).toEqual({
      x: state.tanks.p1.position.x + PROJECTILE_SPAWN_OFFSET,
      y: state.tanks.p1.position.y,
    });
    expect(next.tanks.p1.reloadMs).toBe(TANK_RELOAD_MS);

    const repeated = updateGameState(
      next,
      {
        p1: { ...idle, fire: true },
      },
      0,
    );
    expect(repeated.projectiles).toHaveLength(1);
  });

  it("removes projectiles that leave the arena or hit obstacles", () => {
    const arenaExit = createConfiguredMatch(3);
    arenaExit.projectiles = [
      {
        projectileId: "leaving",
        ownerId: "p1",
        position: { x: -2, y: 80 },
        velocity: { x: -430, y: 0 },
        active: true,
      },
    ];

    expect(updateGameState(arenaExit, {}, 40).projectiles).toHaveLength(0);

    const obstacleHit = createConfiguredMatch(3);
    const obstacle = obstacleHit.obstacles[0];
    obstacleHit.projectiles = [
      {
        projectileId: "blocked",
        ownerId: "p1",
        position: {
          x: obstacle.position.x + obstacle.size.x / 2,
          y: obstacle.position.y + obstacle.size.y / 2,
        },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    expect(updateGameState(obstacleHit, {}, 0).projectiles).toHaveLength(0);
  });

  it("scores a projectile hit and pauses at round-over", () => {
    const state = createConfiguredMatch(3);
    state.projectiles = [
      {
        projectileId: "hit",
        ownerId: "p1",
        position: { ...state.tanks.p2.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    const next = updateGameState(state, {}, 0);

    expect(next.scores.p1).toBe(1);
    expect(next.scores.p2).toBe(0);
    expect(next.round).toBe(1);
    expect(next.projectiles).toHaveLength(0);
    expect(next.status).toBe("round-over");
    expect(next.roundWinnerId).toBe("p1");
    expect(next.tanks.p1.position).toEqual(state.tanks.p1.position);
    expect(next.tanks.p2.position).toEqual(state.tanks.p2.position);
  });

  it("eliminates only the hit player and continues a multiplayer round while two tanks remain", () => {
    const state = createConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(6));
    state.projectiles = [
      {
        projectileId: "hit-p2",
        ownerId: "p1",
        position: { ...state.tanks.p2.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    const next = updateGameState(state, {}, 0);

    expect(next.status).toBe("playing");
    expect(next.roundWinnerId).toBeNull();
    expect(next.scores.p1).toBe(1);
    expect(next.tanks.p2.alive).toBe(false);
    expect(next.tanks.p1.alive).toBe(true);
    expect(next.tanks.p3?.alive).toBe(true);
    expect(next.tanks.p4?.alive).toBe(true);
    expect(next.tanks.p5?.alive).toBe(true);
    expect(next.tanks.p6?.alive).toBe(true);
    expect(next.projectiles).toHaveLength(0);
  });

  it("ends a multiplayer round when one active tank remains and resets all slots next round", () => {
    const state = createConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(4));
    state.tanks.p2.alive = false;
    state.tanks.p3!.alive = false;
    state.projectiles = [
      {
        projectileId: "hit-p4",
        ownerId: "p1",
        position: { ...state.tanks.p4!.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    const roundOver = updateGameState(state, {}, 0);
    const nextRound = createNextRoundState(roundOver);

    expect(roundOver.status).toBe("round-over");
    expect(roundOver.roundWinnerId).toBe("p1");
    expect(roundOver.scores.p1).toBe(1);
    expect(roundOver.tanks.p4?.alive).toBe(false);
    expect(nextRound.playerIds).toEqual(["p1", "p2", "p3", "p4"]);
    expect(nextRound.tanks.p1.alive).toBe(true);
    expect(nextRound.tanks.p2.alive).toBe(true);
    expect(nextRound.tanks.p3?.alive).toBe(true);
    expect(nextRound.tanks.p4?.alive).toBe(true);
    expect(nextRound.scores.p1).toBe(1);
  });

  it("uses the last active tank as the round winner for a five-player room", () => {
    const state = createConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(5));
    state.tanks.p1.alive = false;
    state.tanks.p2.alive = false;
    state.tanks.p3!.alive = false;
    state.projectiles = [
      {
        projectileId: "hit-p5",
        ownerId: "p4",
        position: { ...state.tanks.p5!.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    const roundOver = updateGameState(state, {}, 0);

    expect(roundOver.status).toBe("round-over");
    expect(roundOver.roundWinnerId).toBe("p4");
    expect(roundOver.scores.p4).toBe(1);
    expect(roundOver.tanks.p5?.alive).toBe(false);
  });

  it("ignores input from eliminated players until the round resets", () => {
    const state = createConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(4));
    state.tanks.p2.alive = false;

    const next = updateGameState(
      state,
      {
        p2: { ...idle, moveForward: true, fire: true },
      },
      40,
    );

    expect(next.tanks.p2.position).toEqual(state.tanks.p2.position);
    expect(next.tanks.p2.reloadMs).toBe(state.tanks.p2.reloadMs);
    expect(next.projectiles).toHaveLength(0);
    expect(next.status).toBe("playing");
  });

  it.each(["training-yard", "crossfire"] as const)(
    "resets the next round on the same %s map before map-cycle completion",
    (mapId) => {
      const state = createConfiguredMatch(3, mapId);
      state.status = "round-over";
      state.roundWinnerId = "p1";
      state.scores.p1 = 1;
      state.round = 1;
      state.projectiles = [
        {
          projectileId: "stale",
          ownerId: "p1",
          position: { x: 300, y: 300 },
          velocity: { x: 1, y: 0 },
          active: true,
        },
      ];

      const next = createNextRoundState(state);
      const currentMap = getMapById(mapId);

      expect(next.status).toBe("playing");
      expect(next.currentMapId).toBe(mapId);
      expect(next.round).toBe(2);
      expect(next.mapCycle).toBe(1);
      expect(next.scores.p1).toBe(1);
      expect(next.projectiles).toHaveLength(0);
      expect(next.obstacles).toEqual(currentMap.obstacles);
      expect(next.tanks.p1.position).toEqual(currentMap.spawns.p1.position);
      expect(next.tanks.p2.position).toEqual(currentMap.spawns.p2.position);
    },
  );

  it.each(["training-yard", "crossfire"] as const)(
    "starts the next map cycle with the selected %s map data",
    (selectedMapId) => {
      const state = createConfiguredMatch(3);
      state.status = "map-vote";
      state.roundWinnerId = "p1";
      state.scores.p1 = 1;
      state.round = 3;
      state.mapCycle = 1;
      state.projectiles = [
        {
          projectileId: "stale",
          ownerId: "p1",
          position: { x: 300, y: 300 },
          velocity: { x: 1, y: 0 },
          active: true,
        },
      ];

      const next = createNextMapCycleState(state, selectedMapId);
      const selectedMap = getMapById(selectedMapId);

      expect(next.status).toBe("playing");
      expect(next.currentMapId).toBe(selectedMapId);
      expect(next.round).toBe(1);
      expect(next.mapCycle).toBe(2);
      expect(next.scores.p1).toBe(1);
      expect(next.projectiles).toHaveLength(0);
      expect(next.obstacles).toEqual(selectedMap.obstacles);
      expect(next.tanks.p1.position).toEqual(selectedMap.spawns.p1.position);
      expect(next.tanks.p2.position).toEqual(selectedMap.spawns.p2.position);
    },
  );

  it("does not produce match-over on the final round of a map cycle", () => {
    const state = createConfiguredMatch(3);
    state.round = 3;
    state.scores.p1 = 1;
    state.scores.p2 = 1;
    state.projectiles = [
      {
        projectileId: "winner",
        ownerId: "p1",
        position: { ...state.tanks.p2.position },
        velocity: { x: 0, y: 0 },
        active: true,
      },
    ];

    const roundOver = updateGameState(state, {}, 0);
    const afterInput = updateGameState(
      roundOver,
      {
        p1: { ...idle, moveForward: true, fire: true },
        p2: { ...idle, moveBackward: true, fire: true },
      },
      40,
    );

    expect(roundOver.status).toBe("round-over");
    expect(roundOver.roundWinnerId).toBe("p1");
    expect(roundOver.scores.p1).toBe(2);
    expect(roundOver.round).toBe(3);
    expect(roundOver.mapVote).toBeNull();
    expect(afterInput).toEqual(roundOver);
  });

  it("does not advance simulation outside playing status", () => {
    const state = createInitialGameState();
    const next = updateGameState(
      state,
      {
        p1: { ...idle, moveForward: true, fire: true },
      },
      40,
    );

    expect(state.status).toBe("pre-match");
    expect(next).toEqual(state);
  });
});
