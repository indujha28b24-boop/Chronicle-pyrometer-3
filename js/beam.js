import { GRID_COLS, GRID_ROWS, DIR_DX, DIR_DY } from './config.js';

function reflectMirror(dir, rot) {
  // rot 0: '/'  (N<->E, S<->W)
  // rot 1: '\'  (N<->W, S<->E)
  if (rot === 0) {
    return [1, 0, 3, 2][dir];
  }
  return [3, 2, 1, 0][dir];
}

function clampTemp(t) {
  return Math.max(1, Math.min(3, t));
}

export function traceBeams(tiles) {
  const tileMap = new Map();
  const crucibleStates = new Map();

  for (const t of tiles) {
    tileMap.set(`${t.x},${t.y}`, t);
    if (t.type === 'crucible') {
      crucibleStates.set(`${t.x},${t.y}`, {
        targetTemp: t.targetTemp,
        receivedTemps: [],
        satisfied: false,
      });
    }
  }

  const segments = [];
  const visited = new Set();
  const queue = [];

  for (const t of tiles) {
    if (t.type === 'emitter') {
      queue.push({ x: t.x, y: t.y, dir: t.dir, temp: t.temp });
    }
  }

  while (queue.length > 0) {
    const ray = queue.shift();
    const stateKey = `${ray.x},${ray.y},${ray.dir},${ray.temp}`;
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    let cx = ray.x;
    let cy = ray.y;
    const dx = DIR_DX[ray.dir];
    const dy = DIR_DY[ray.dir];

    let nx = cx + dx;
    let ny = cy + dy;

    while (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
      const hit = tileMap.get(`${nx},${ny}`);
      if (!hit) {
        cx = nx;
        cy = ny;
        nx += dx;
        ny += dy;
        continue;
      }

      // Record segment from ray origin center to hit tile center
      segments.push({
        x1: ray.x,
        y1: ray.y,
        x2: nx,
        y2: ny,
        temp: ray.temp,
      });

      if (hit.type === 'wall' || hit.type === 'emitter') {
        break;
      }

      if (hit.type === 'crucible') {
        const cState = crucibleStates.get(`${nx},${ny}`);
        if (cState) {
          cState.receivedTemps.push(ray.temp);
          cState.satisfied = cState.receivedTemps.some((rt) => rt === cState.targetTemp);
        }
        break;
      }

      if (hit.type === 'mirror') {
        const newDir = reflectMirror(ray.dir, hit.rot);
        queue.push({ x: nx, y: ny, dir: newDir, temp: ray.temp });
        break;
      }

      if (hit.type === 'splitter') {
        const perpA = (ray.dir + 1) % 4;
        const perpB = (ray.dir + 3) % 4;
        queue.push({ x: nx, y: ny, dir: perpA, temp: ray.temp });
        queue.push({ x: nx, y: ny, dir: perpB, temp: ray.temp });
        break;
      }

      if (hit.type === 'lens') {
        const isHorizontal = ray.dir === 1 || ray.dir === 3;
        const lensHorizontal = hit.rot === 0;
        if (isHorizontal === lensHorizontal) {
          const nextTemp = clampTemp(ray.temp + hit.delta);
          queue.push({ x: nx, y: ny, dir: ray.dir, temp: nextTemp });
        }
        break;
      }

      break;
    }

    // If ray left the grid without hitting anything
    if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) {
      segments.push({
        x1: ray.x,
        y1: ray.y,
        x2: cx + dx * 0.5,
        y2: cy + dy * 0.5,
        temp: ray.temp,
      });
    }
  }

  let satisfiedCount = 0;
  for (const state of crucibleStates.values()) {
    if (state.satisfied) satisfiedCount++;
  }

  const totalCrucibles = crucibleStates.size;
  return {
    segments,
    crucibleStates,
    satisfiedCount,
    totalCrucibles,
    allSatisfied: totalCrucibles > 0 && satisfiedCount === totalCrucibles,
  };
}
