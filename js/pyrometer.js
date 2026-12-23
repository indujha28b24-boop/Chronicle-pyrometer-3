import { traceBeams } from './beam.js';
import { TEMP_INFO } from './config.js';

/**
 * Returns all interactive control points (mirrors and tempering lenses)
 * currently on the parchment-seal board.
 */
export function getControlPoints(tiles) {
  return tiles.filter((t) => t.type === 'mirror' || t.type === 'lens');
}

/**
 * Finds an interactive control point at the given grid coordinate.
 */
export function findInteractiveControl(tiles, cell) {
  if (!cell) return null;
  return (
    tiles.find(
      (t) =>
        t.x === cell.x &&
        t.y === cell.y &&
        (t.type === 'mirror' || t.type === 'lens')
    ) || null
  );
}

/**
 * Checks whether a canvas-space pointer position (px, py) falls within
 * the interactive radius of a control tile's center.
 */
export function isPointWithinControl(tile, px, py, tileCenterFn, tileSize, radiusFactor = 0.46) {
  if (!tile) return false;
  const { cx, cy } = tileCenterFn(tile.x, tile.y);
  return Math.hypot(px - cx, py - cy) <= tileSize * radiusFactor;
}

/**
 * Cycles the filament / optic position of a control point.
 * Returns true if the control point was updated.
 */
export function rotateControlPoint(tile, delta = 1) {
  if (!tile) return false;
  if (tile.type === 'mirror' || tile.type === 'lens') {
    tile.rot = (tile.rot + delta + 2) % 2;
    return true;
  }
  return false;
}

/**
 * Computes the active filament positions, kiln connections, and target indicators
 * for the parchment-seal pyrometer mechanism.
 */
export function evaluatePyrometer(tiles) {
  const beamResult = traceBeams(tiles);
  const controlPoints = getControlPoints(tiles);
  const kilnConnections = beamResult.segments.map((seg, idx) => ({
    id: idx,
    from: { x: seg.x1, y: seg.y1 },
    to: { x: seg.x2, y: seg.y2 },
    temp: seg.temp,
    color: (TEMP_INFO[seg.temp] || TEMP_INFO[1]).glow,
  }));

  const targetIndicators = tiles
    .filter((t) => t.type === 'crucible')
    .map((t) => {
      const status = beamResult.crucibleStates.get(`${t.x},${t.y}`);
      const received = status ? status.receivedTemps : [];
      const currentTemp = received.length ? received[received.length - 1] : 0;
      return {
        x: t.x,
        y: t.y,
        targetTemp: t.targetTemp,
        currentTemp,
        satisfied: Boolean(status && status.satisfied),
        label: (TEMP_INFO[t.targetTemp] || TEMP_INFO[1]).name,
      };
    });

  return {
    ...beamResult,
    controlPoints,
    kilnConnections,
    targetIndicators,
  };
}
