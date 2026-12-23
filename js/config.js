export const GRID_COLS = 9;
export const GRID_ROWS = 6;

export const GAME_STATES = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  FINAL_VICTORY: 'FINAL_VICTORY',
};

// Directions: 0 = North, 1 = East, 2 = South, 3 = West
export const DIR_DX = [0, 1, 0, -1];
export const DIR_DY = [-1, 0, 1, 0];

export const TEMP_INFO = {
  1: {
    name: 'WARM',
    core: '#fde68a',
    glow: '#f59e0b',
    dim: 'rgba(245, 158, 11, 0.35)',
    width: 5,
  },
  2: {
    name: 'HOT',
    core: '#ffd1b8',
    glow: '#ef5326',
    dim: 'rgba(239, 83, 38, 0.42)',
    width: 7,
  },
  3: {
    name: 'SEARING',
    core: '#ffffff',
    glow: '#ffe89c',
    dim: 'rgba(255, 232, 156, 0.55)',
    width: 9,
  },
};

export const COLORS = {
  bg: '#14100c',
  boardBg: '#1a1510',
  tileLine: 'rgba(212, 166, 87, 0.14)',
  brass: '#d4a657',
  brassBright: '#f2cf85',
  brassDark: '#6b4e23',
  obsidian: '#2b241e',
  obsidianEdge: '#4a3d30',
  lensHeat: '#ff6b35',
  lensCool: '#4cc9f0',
  success: '#5bd69a',
  text: '#efe5d1',
  muted: '#a69882',
};
