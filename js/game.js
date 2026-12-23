import { LEVELS } from './levels.js';
import { traceBeams } from './beam.js';
import { Renderer } from './renderer.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const renderer = new Renderer(canvas);

const elSubtitle = document.getElementById('level-subtitle');
const elCrucibles = document.getElementById('hud-crucibles');
const elMoves = document.getElementById('hud-moves');
const elLevelIndicator = document.getElementById('level-indicator');
const elHint = document.getElementById('level-hint');

const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const btnStart = document.getElementById('btn-start');
const btnNextLevel = document.getElementById('btn-next-level');
const btnReplay = document.getElementById('btn-replay');

const overlayTitle = document.getElementById('overlay-title');
const overlayComplete = document.getElementById('overlay-complete');
const overlayVictory = document.getElementById('overlay-victory');
const elCompleteTitle = document.getElementById('complete-title');
const elCompleteDesc = document.getElementById('complete-desc');
const elCompleteMoves = document.getElementById('complete-moves');
const elTotalMoves = document.getElementById('total-moves');

const state = {
  levelIndex: 0,
  tiles: [],
  beamResult: null,
  moves: 0,
  totalMoves: 0,
  prevSatisfied: 0,
  hoverCell: null,
  phase: 'title', // 'title' | 'playing' | 'complete' | 'victory'
  completeTimer: null,
};

function cloneTiles(tiles) {
  return tiles.map((t) => ({ ...t }));
}

function loadLevel(index, keepPhase = false) {
  clearTimeout(state.completeTimer);
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  const level = LEVELS[state.levelIndex];
  state.tiles = cloneTiles(level.tiles);
  state.moves = 0;
  state.prevSatisfied = 0;
  if (!keepPhase) {
    state.phase = 'playing';
  }

  overlayComplete.classList.remove('visible');
  overlayVictory.classList.remove('visible');

  updateBeams(false);
  updateHud();
}

function updateBeams(playEffects = true) {
  state.beamResult = traceBeams(state.tiles);

  if (playEffects && state.phase === 'playing') {
    if (state.beamResult.satisfiedCount > state.prevSatisfied) {
      sound.playCrucibleLock();
    }
    if (state.beamResult.allSatisfied) {
      state.phase = 'complete';
      state.totalMoves += state.moves;
      sound.playLevelComplete();
      state.completeTimer = setTimeout(() => {
        showCompleteOverlay();
      }, 450);
    }
  }

  state.prevSatisfied = state.beamResult.satisfiedCount;
  updateHud();
}

function showCompleteOverlay() {
  const level = LEVELS[state.levelIndex];
  if (state.levelIndex === LEVELS.length - 1) {
    state.phase = 'victory';
    elTotalMoves.textContent = String(state.totalMoves);
    overlayVictory.classList.add('visible');
  } else {
    elCompleteTitle.textContent = `Level ${level.roman} Sealed`;
    elCompleteDesc.textContent = `${level.title} reached thermal equilibrium.`;
    elCompleteMoves.textContent = String(state.moves);
    overlayComplete.classList.add('visible');
  }
}

function updateHud() {
  const level = LEVELS[state.levelIndex];
  elSubtitle.textContent = `Level ${level.roman} — ${level.title}`;
  elHint.textContent = level.hint;
  elLevelIndicator.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  elMoves.textContent = String(state.moves);
  elCrucibles.textContent = `${state.beamResult.satisfiedCount} / ${state.beamResult.totalCrucibles}`;
  btnPrev.disabled = state.levelIndex === 0;
  btnNext.disabled = state.levelIndex === LEVELS.length - 1;
}

function rotateTileAt(cell, delta = 1) {
  if (!cell || state.phase !== 'playing') return;
  const tile = state.tiles.find((t) => t.x === cell.x && t.y === cell.y);
  if (!tile) return;

  if (tile.type === 'mirror' || tile.type === 'lens') {
    sound.unlock();
    tile.rot = (tile.rot + delta + 2) % 2;
    state.moves++;
    sound.playRotate();
    updateBeams(true);
  }
}

// Event bindings
canvas.addEventListener('pointermove', (e) => {
  state.hoverCell = renderer.screenToGrid(e.clientX, e.clientY);
});

canvas.addEventListener('pointerleave', () => {
  state.hoverCell = null;
});

canvas.addEventListener('click', (e) => {
  const cell = renderer.screenToGrid(e.clientX, e.clientY);
  rotateTileAt(cell, 1);
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const cell = renderer.screenToGrid(e.clientX, e.clientY);
  rotateTileAt(cell, -1);
});

btnStart.addEventListener('click', () => {
  sound.unlock();
  overlayTitle.classList.remove('visible');
  state.phase = 'playing';
  sound.playRotate();
});

btnNextLevel.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state.levelIndex + 1);
});

btnReplay.addEventListener('click', () => {
  sound.unlock();
  state.totalMoves = 0;
  loadLevel(0);
});

btnPrev.addEventListener('click', () => {
  sound.unlock();
  if (state.levelIndex > 0) loadLevel(state.levelIndex - 1);
});

btnNext.addEventListener('click', () => {
  sound.unlock();
  if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1);
});

btnReset.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state.levelIndex);
});

btnMute.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    if (state.phase === 'playing') loadLevel(state.levelIndex);
  } else if (e.key === 'm' || e.key === 'M') {
    sound.unlock();
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
});

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(canvas);
}

// Initialize Level 1 behind the title overlay
loadLevel(0, true);
state.phase = 'title';

// Main render loop
function loop(nowMs) {
  renderer.render(state, nowMs / 1000);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
