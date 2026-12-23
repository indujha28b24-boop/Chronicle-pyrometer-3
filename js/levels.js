/**
 * Four handcrafted levels for Chronicle Pyrometer (9 x 6 grid).
 *
 * Tile definitions:
 * - emitter:  { type: 'emitter', x, y, dir, temp }
 * - mirror:   { type: 'mirror', x, y, rot }        // rot 0: '/', rot 1: '\'
 * - splitter: { type: 'splitter', x, y }           // splits incoming beam perpendicularly
 * - lens:     { type: 'lens', x, y, rot, delta }   // rot 0: E-W, rot 1: N-S, delta: +1 or -1
 * - wall:     { type: 'wall', x, y }
 * - crucible: { type: 'crucible', x, y, targetTemp }
 */
export const LEVELS = [
  {
    id: 1,
    roman: 'I',
    title: 'The First Seal',
    timeLimit: 120,
    parMoves: 3,
    hint: 'Tutorial: Click each brass mirror to guide the Hot (2) beam into the kiln crucible before water rises or ink fades.',
    tiles: [
      { type: 'emitter', x: 0, y: 4, dir: 1, temp: 2 },
      { type: 'mirror', x: 3, y: 4, rot: 1 },
      { type: 'mirror', x: 3, y: 1, rot: 1 },
      { type: 'mirror', x: 7, y: 1, rot: 0 },
      { type: 'crucible', x: 7, y: 4, targetTemp: 2 },
      { type: 'wall', x: 5, y: 4 },
      { type: 'wall', x: 5, y: 3 },
    ],
  },
  {
    id: 2,
    roman: 'II',
    title: 'The Rising Flood',
    timeLimit: 70,
    parMoves: 4,
    hint: 'Two split lanes: align the lower levers quickly before the 10-second water surge submerges them!',
    tiles: [
      { type: 'emitter', x: 0, y: 2, dir: 1, temp: 2 },
      { type: 'splitter', x: 3, y: 2 },
      { type: 'mirror', x: 3, y: 0, rot: 1 },
      { type: 'lens', x: 5, y: 0, rot: 1, delta: 1 },
      { type: 'crucible', x: 7, y: 0, targetTemp: 3 },
      { type: 'mirror', x: 3, y: 4, rot: 0 },
      { type: 'lens', x: 5, y: 4, rot: 1, delta: -1 },
      { type: 'crucible', x: 7, y: 4, targetTemp: 1 },
      { type: 'wall', x: 6, y: 2 },
      { type: 'wall', x: 8, y: 2 },
    ],
  },
  {
    id: 3,
    roman: 'III',
    title: 'The Fading Manuscript',
    timeLimit: 80,
    parMoves: 6,
    hint: 'Balance all three kiln zones (Warm, Hot, Searing) before the marginalia ink fades completely!',
    tiles: [
      { type: 'emitter', x: 0, y: 3, dir: 1, temp: 2 },
      { type: 'splitter', x: 2, y: 3 },
      { type: 'mirror', x: 2, y: 1, rot: 1 },
      { type: 'lens', x: 4, y: 1, rot: 1, delta: -1 },
      { type: 'crucible', x: 6, y: 1, targetTemp: 1 },
      { type: 'mirror', x: 2, y: 4, rot: 0 },
      { type: 'splitter', x: 4, y: 4 },
      { type: 'mirror', x: 4, y: 2, rot: 1 },
      { type: 'crucible', x: 7, y: 2, targetTemp: 2 },
      { type: 'mirror', x: 4, y: 5, rot: 0 },
      { type: 'lens', x: 6, y: 5, rot: 1, delta: 1 },
      { type: 'crucible', x: 8, y: 5, targetTemp: 3 },
      { type: 'wall', x: 0, y: 0 },
      { type: 'wall', x: 8, y: 0 },
      { type: 'wall', x: 6, y: 3 },
    ],
  },
  {
    id: 4,
    roman: 'IV',
    title: 'Grand Chronicle',
    timeLimit: 120,
    parMoves: 6,
    hint: 'Combine mirrors, splitters, and both lenses to balance all three pyrometers.',
    tiles: [
      { type: 'emitter', x: 0, y: 3, dir: 1, temp: 2 },
      { type: 'splitter', x: 2, y: 3 },
      { type: 'mirror', x: 2, y: 1, rot: 1 },
      { type: 'lens', x: 4, y: 1, rot: 1, delta: -1 },
      { type: 'crucible', x: 6, y: 1, targetTemp: 1 },
      { type: 'mirror', x: 2, y: 4, rot: 0 },
      { type: 'splitter', x: 4, y: 4 },
      { type: 'mirror', x: 4, y: 2, rot: 1 },
      { type: 'crucible', x: 7, y: 2, targetTemp: 2 },
      { type: 'mirror', x: 4, y: 5, rot: 0 },
      { type: 'lens', x: 6, y: 5, rot: 1, delta: 1 },
      { type: 'crucible', x: 8, y: 5, targetTemp: 3 },
      { type: 'wall', x: 0, y: 0 },
      { type: 'wall', x: 8, y: 0 },
      { type: 'wall', x: 6, y: 3 },
    ],
  },
];
