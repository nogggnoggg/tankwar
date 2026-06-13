import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PROJECTILE_RADIUS,
  TANK_HEIGHT,
  TANK_WIDTH,
} from "./constants";
import type { GameState, TankState } from "./types";

export interface RenderAssets {
  background?: CanvasImageSource;
}

const PLAYER_COLORS = {
  p1: {
    body: "#38bdf8",
    turret: "#e0f2fe",
  },
  p2: {
    body: "#f97316",
    turret: "#ffedd5",
  },
  p3: {
    body: "#22c55e",
    turret: "#dcfce7",
  },
  p4: {
    body: "#a855f7",
    turret: "#f3e8ff",
  },
  p5: {
    body: "#eab308",
    turret: "#fef9c3",
  },
  p6: {
    body: "#ef4444",
    turret: "#fee2e2",
  },
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: RenderAssets = {},
): void {
  ctx.save();
  ctx.clearRect(0, 0, state.arena.width, state.arena.height);
  drawArena(ctx, state, assets);
  drawObstacles(ctx, state);
  drawProjectiles(ctx, state);
  for (const playerId of state.playerIds) {
    const tank = state.tanks[playerId];
    if (tank) {
      drawTank(ctx, tank);
    }
  }
  drawScoreboard(ctx, state);
  ctx.restore();
}

function drawArena(ctx: CanvasRenderingContext2D, state: GameState, assets: RenderAssets): void {
  if (assets.background) {
    ctx.drawImage(assets.background, 0, 0, state.arena.width, state.arena.height);
  } else {
    ctx.fillStyle = "#172033";
    ctx.fillRect(0, 0, state.arena.width, state.arena.height);
  }

  ctx.strokeStyle = "#26364f";
  ctx.lineWidth = 1;
  for (let x = 40; x < state.arena.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, state.arena.height);
    ctx.stroke();
  }
  for (let y = 40; y < state.arena.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(state.arena.width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, state.arena.width - 3, state.arena.height - 3);
}

function drawObstacles(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#475569";
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  for (const obstacle of state.obstacles) {
    ctx.fillRect(obstacle.position.x, obstacle.position.y, obstacle.size.x, obstacle.size.y);
    ctx.strokeRect(obstacle.position.x, obstacle.position.y, obstacle.size.x, obstacle.size.y);
  }
}

function drawProjectiles(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = "#fde68a";
  for (const projectile of state.projectiles) {
    ctx.beginPath();
    ctx.arc(projectile.position.x, projectile.position.y, PROJECTILE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTank(ctx: CanvasRenderingContext2D, tank: TankState): void {
  const colors = PLAYER_COLORS[tank.playerId];

  ctx.save();
  ctx.globalAlpha = tank.alive ? 1 : 0.42;
  ctx.translate(tank.position.x, tank.position.y);
  ctx.rotate(tank.rotation);

  ctx.fillStyle = colors.body;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-TANK_WIDTH / 2, -TANK_HEIGHT / 2, TANK_WIDTH, TANK_HEIGHT, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colors.turret;
  ctx.fillRect(0, -4, TANK_WIDTH / 2 + 12, 8);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawScoreboard(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(12, 12, 184, 44 + state.playerIds.length * 22);

  ctx.globalAlpha = 1;
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "14px sans-serif";
  ctx.fillText(
    `Round ${state.round}/${state.matchConfig.roundsPerMap}  Map ${state.currentMapId}`,
    24,
    38,
  );
  ctx.fillText(`Cycle ${state.mapCycle}`, 24, 60);

  for (const [index, playerId] of state.playerIds.entries()) {
    const tank = state.tanks[playerId];
    const label = playerId.toUpperCase();
    const score = state.scores[playerId] ?? 0;
    const status = tank?.alive ? "ACTIVE" : "SPECTATING";

    ctx.fillStyle = PLAYER_COLORS[playerId].body;
    ctx.fillText(`${label}  ${score}  ${status}`, 24, 88 + index * 22);
  }

  ctx.restore();
}
