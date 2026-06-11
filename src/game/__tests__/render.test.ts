import { describe, expect, it } from "vitest";
import { getPlayerIdsForCapacity } from "../constants";
import { createConfiguredMatch } from "../defaultState";
import { renderGame } from "../render";

type CanvasCallLog = {
  arc: Array<[number, number]>;
  fillText: string[];
  translate: Array<[number, number]>;
};

describe("renderGame", () => {
  it.each(["training-yard", "crossfire"] as const)(
    "does not mutate the %s GameState it renders",
    (mapId) => {
      const state = createConfiguredMatch(3, mapId);
      state.projectiles = [
        {
          projectileId: "visible",
          ownerId: "p1",
          position: { x: 200, y: 200 },
          velocity: { x: 100, y: 0 },
          active: true,
        },
      ];
      const before = JSON.parse(JSON.stringify(state));

      renderGame(createCanvasContextMock(), state);

      expect(state).toEqual(before);
    },
  );

  it("renders multiplayer scores and alive or spectating state for every player slot", () => {
    const state = createConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(6));
    state.scores.p1 = 2;
    state.scores.p2 = 1;
    state.scores.p5 = 4;
    state.tanks.p2.alive = false;
    state.tanks.p6!.alive = false;
    state.projectiles = [
      {
        projectileId: "visible",
        ownerId: "p5",
        position: { x: 200, y: 200 },
        velocity: { x: 100, y: 0 },
        active: true,
      },
    ];
    const ctx = createCanvasContextMock();

    renderGame(ctx, state);

    const calls = getCanvasCalls(ctx);
    expect(calls.fillText).toEqual(
      expect.arrayContaining([
        "P1  2  ACTIVE",
        "P2  1  SPECTATING",
        "P3  0  ACTIVE",
        "P4  0  ACTIVE",
        "P5  4  ACTIVE",
        "P6  0  SPECTATING",
      ]),
    );
    expect(calls.arc).toContainEqual([200, 200]);
    expect(calls.translate).toEqual(
      expect.arrayContaining([
        [state.tanks.p1.position.x, state.tanks.p1.position.y],
        [state.tanks.p6!.position.x, state.tanks.p6!.position.y],
      ]),
    );
  });
});

function createCanvasContextMock(): CanvasRenderingContext2D {
  const callLog: CanvasCallLog = {
    arc: [],
    fillText: [],
    translate: [],
  };
  const calls = {
    arc: (x: number, y: number) => {
      callLog.arc.push([x, y]);
    },
    beginPath: () => undefined,
    clearRect: () => undefined,
    fill: () => undefined,
    fillRect: () => undefined,
    fillText: (text: string) => {
      callLog.fillText.push(text);
    },
    lineTo: () => undefined,
    moveTo: () => undefined,
    restore: () => undefined,
    rotate: () => undefined,
    roundRect: () => undefined,
    save: () => undefined,
    stroke: () => undefined,
    strokeRect: () => undefined,
    translate: (x: number, y: number) => {
      callLog.translate.push([x, y]);
    },
  };

  return {
    ...calls,
    __calls: callLog,
    fillStyle: "",
    font: "",
    globalAlpha: 1,
    lineWidth: 1,
    strokeStyle: "",
  } as unknown as CanvasRenderingContext2D;
}

function getCanvasCalls(ctx: CanvasRenderingContext2D): {
  arc: Array<[number, number]>;
  fillText: string[];
  translate: Array<[number, number]>;
} {
  return (ctx as unknown as { __calls: CanvasCallLog }).__calls;
}
