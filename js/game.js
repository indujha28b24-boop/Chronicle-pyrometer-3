import { GAME_STATES } from './config.js';
import { LEVELS } from './levels.js';
import {
  evaluatePyrometer,
  findInteractiveControl,
  getControlPoints,
  isPointWithinControl,
  rotateControlPoint,
} from './pyrometer.js';
import { Renderer } from './renderer.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const renderer = new Renderer(canvas);

const elLevelSelectGrid = document.getElementById('level-select-grid');
const elWarningToast = document.getElementById('warning-toast');
const elSubtitle = document.getElementById('level-subtitle');
const elLevelHud = document.getElementById('hud-level');
const elCrucibles = document.getElementById('hud-crucibles');
const elScore = document.getElementById('hud-score');
const elTimer = document.getElementById('hud-timer');
const elMoves = document.getElementById('hud-moves');
const elLevelIndicator = document.getElementById('level-indicator');
const elHint = document.getElementById('level-hint');

const elKilnTemp = document.getElementById('hud-kiln-temp');
const barKilnTemp = document.getElementById('bar-kiln-temp');
const elWater = document.getElementById('hud-water');
const barWater = document.getElementById('bar-water');
const elCore = document.getElementById('hud-core');
const barCore = document.getElementById('bar-core');
const elInk = document.getElementById('hud-ink');
const barInk = document.getElementById('bar-ink');

const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const elVolumeSlider = document.getElementById('volume-slider');
const btnStart = document.getElementById('btn-start');
const btnHowto = document.getElementById('btn-howto');
const btnHowtoBack = document.getElementById('btn-howto-back');
const overlayHowto = document.getElementById('overlay-howto');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnNextLevel = document.getElementById('btn-next-level');
const btnRetry = document.getElementById('btn-retry');
const btnGameoverMenu = document.getElementById('btn-gameover-menu');
const btnReplay = document.getElementById('btn-replay');

const overlayTitle = document.getElementById('overlay-title');
const overlayPaused = document.getElementById('overlay-paused');
const overlayComplete = document.getElementById('overlay-complete');
const overlayGameover = document.getElementById('overlay-gameover');
const overlayVictory = document.getElementById('overlay-victory');

const elCompleteTitle = document.getElementById('complete-title');
const elCompleteDesc = document.getElementById('complete-desc');
const elCompleteMoves = document.getElementById('complete-moves');
const elCompleteScore = document.getElementById('complete-score');
const elGameoverScore = document.getElementById('gameover-score');
const elVictoryScore = document.getElementById('victory-score');
const elTotalMoves = document.getElementById('total-moves');

const SAFE_TEMP_THRESHOLD = 390;
const MELT_LIMIT_SEC = 5.0;

const state = {
  phase: GAME_STATES.MENU,
  levelIndex: 0,
  unlockedLevel: 0,
  tiles: [],
  beamResult: null,
  moves: 0,
  totalMoves: 0,
  score: 0,
  levelScore: 0,
  levelScores: [0, 0, 0, 0],
  timeRemaining: LEVELS[0].timeLimit,
  kilnTemp: 240,
  kilnTemps: new Map(),
  coreMeltRatios: new Map(),
  waterLevel: 0,
  coreCondition: 100,
  inkCondition: 100,
  prevSatisfied: 0,
  lastSurgeStep: 0,
  warnedLowTime: false,
  warnedOverheat: false,
  warnedLowInk: false,
  toastTimer: null,
  hoverCell: null,
  selectedCell: null,
  dragState: null,
  completeTimer: null,
  lastFrameMs: 0,
};

function cloneTiles(tiles) {
  return tiles.map((t) => ({ ...t }));
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function setState(nextState) {
  state.phase = nextState;

  overlayTitle.classList.toggle('visible', nextState === GAME_STATES.MENU);
  if (overlayHowto) overlayHowto.classList.remove('visible');
  overlayPaused.classList.toggle('visible', nextState === GAME_STATES.PAUSED);
  overlayComplete.classList.toggle('visible', nextState === GAME_STATES.LEVEL_COMPLETE);
  overlayGameover.classList.toggle('visible', nextState === GAME_STATES.GAME_OVER);
  overlayVictory.classList.toggle('visible', nextState === GAME_STATES.FINAL_VICTORY);

  btnPause.textContent = nextState === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
  btnPause.disabled = nextState !== GAME_STATES.PLAYING && nextState !== GAME_STATES.PAUSED;
  btnReset.disabled = nextState === GAME_STATES.MENU;

  if (nextState === GAME_STATES.MENU) {
    renderLevelSelect();
  }

  updateHud();
}

function renderLevelSelect() {
  if (!elLevelSelectGrid) return;
  elLevelSelectGrid.innerHTML = '';
  LEVELS.forEach((lvl, idx) => {
    const unlocked = idx <= state.unlockedLevel;
    const btn = document.createElement('button');
    btn.className = 'level-card';
    btn.disabled = !unlocked;
    const best = state.levelScores[idx] || 0;
    btn.innerHTML = `
      <span class="level-card-top">
        <span>Level ${lvl.roman}</span>
        <span>${unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
      </span>
      <span class="level-card-title">${lvl.title}</span>
      <span class="level-card-score">${best > 0 ? `Best: ${best}` : unlocked ? 'Ready' : 'Complete prev'}</span>
    `;
    btn.addEventListener('click', () => {
      if (!unlocked) return;
      sound.unlock();
      loadLevel(idx, GAME_STATES.PLAYING);
      sound.playRotate();
    });
    elLevelSelectGrid.appendChild(btn);
  });
}

function showWarning(message) {
  if (!elWarningToast) return;
  elWarningToast.textContent = message;
  elWarningToast.classList.add('visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    elWarningToast.classList.remove('visible');
  }, 2800);
}

function loadLevel(index, nextPhase = GAME_STATES.PLAYING) {
  clearTimeout(state.completeTimer);
  clearTimeout(state.toastTimer);
  if (elWarningToast) elWarningToast.classList.remove('visible');
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  const level = LEVELS[state.levelIndex];
  state.tiles = cloneTiles(level.tiles);
  state.moves = 0;
  state.levelScore = 0;
  state.timeRemaining = level.timeLimit;
  state.kilnTemp = 180 + level.id * 35;
  state.kilnTemps = new Map();
  state.coreMeltRatios = new Map();
  for (const t of state.tiles) {
    if (t.type === 'crucible') {
      state.kilnTemps.set(`${t.x},${t.y}`, 150 + t.targetTemp * 40);
      state.coreMeltRatios.set(`${t.x},${t.y}`, 0);
    }
  }
  state.waterLevel = 0;
  state.coreCondition = 100;
  state.inkCondition = 100;
  state.prevSatisfied = 0;
  state.lastSurgeStep = 0;
  state.warnedLowTime = false;
  state.warnedOverheat = false;
  state.warnedLowInk = false;
  const controls = getControlPoints(state.tiles);
  state.selectedCell = controls.length ? { x: controls[0].x, y: controls[0].y } : null;
  state.dragState = null;

  updateBeams(false);
  setState(nextPhase);
}

function computeLevelScore(level) {
  const base = 500;
  const timeBonus = Math.round(state.timeRemaining * 10);
  const parDiff = Math.max(0, level.parMoves - state.moves);
  const efficiencyBonus = parDiff * 100 + (state.moves <= level.parMoves ? 250 : 0);
  return base + timeBonus + efficiencyBonus;
}

function updateBeams(playEffects = true) {
  state.beamResult = evaluatePyrometer(state.tiles);

  if (playEffects && state.phase === GAME_STATES.PLAYING) {
    if (state.beamResult.satisfiedCount > state.prevSatisfied) {
      sound.playCrucibleLock();
      for (const ind of state.beamResult.targetIndicators || []) {
        if (ind.satisfied) renderer.spawnBurst(ind.x, ind.y, '#5bd69a', 14);
      }
    }
    if (state.beamResult.allSatisfied) {
      const level = LEVELS[state.levelIndex];
      state.levelScore = computeLevelScore(level);
      state.levelScores[state.levelIndex] = Math.max(
        state.levelScores[state.levelIndex] || 0,
        state.levelScore
      );
      state.score += state.levelScore;
      state.totalMoves += state.moves;
      if (state.levelIndex + 1 > state.unlockedLevel) {
        state.unlockedLevel = Math.min(LEVELS.length - 1, state.levelIndex + 1);
      }
      sound.playLevelComplete();
      state.completeTimer = setTimeout(() => {
        if (state.levelIndex === LEVELS.length - 1) {
          elVictoryScore.textContent = String(state.score);
          elTotalMoves.textContent = String(state.totalMoves);
          setState(GAME_STATES.FINAL_VICTORY);
        } else {
          elCompleteTitle.textContent = `Level ${level.roman} Sealed`;
          elCompleteDesc.textContent = `${level.title} reached thermal equilibrium.`;
          elCompleteMoves.textContent = String(state.moves);
          elCompleteScore.textContent = `+${state.levelScore}`;
          setState(GAME_STATES.LEVEL_COMPLETE);
        }
      }, 420);
    }
  }

  state.prevSatisfied = state.beamResult.satisfiedCount;
  updateHud();
}

function updateHud() {
  const level = LEVELS[state.levelIndex];
  elSubtitle.textContent = `Level ${level.roman} — ${level.title}`;
  elHint.textContent = level.hint;
  elLevelHud.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  elLevelIndicator.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  elScore.textContent = String(state.score);
  elMoves.textContent = String(state.moves);
  elTimer.textContent = formatTime(state.timeRemaining);
  elTimer.classList.toggle('warning', state.timeRemaining <= 15 && state.phase === GAME_STATES.PLAYING);
  elCrucibles.textContent = `${state.beamResult.satisfiedCount} / ${state.beamResult.totalCrucibles}`;
  btnPrev.disabled = state.levelIndex === 0;
  btnNext.disabled = state.levelIndex >= state.unlockedLevel;

  const kilnPct = Math.max(0, Math.min(100, ((state.kilnTemp - 100) / 400) * 100));
  elKilnTemp.textContent = `${Math.round(state.kilnTemp)}°C`;
  elKilnTemp.classList.toggle('warning', state.kilnTemp >= 390);
  barKilnTemp.style.width = `${kilnPct.toFixed(1)}%`;

  elWater.textContent = `${Math.round(state.waterLevel)}%`;
  barWater.style.width = `${Math.max(0, Math.min(100, state.waterLevel)).toFixed(1)}%`;

  elCore.textContent = `${Math.round(state.coreCondition)}%`;
  barCore.style.width = `${Math.max(0, Math.min(100, state.coreCondition)).toFixed(1)}%`;

  elInk.textContent = `${Math.round(state.inkCondition)}%`;
  elInk.classList.toggle('warning', state.inkCondition <= 25);
  barInk.style.width = `${Math.max(0, Math.min(100, state.inkCondition)).toFixed(1)}%`;
}

function getWaterSurfaceRow(waterLevel) {
  const pct = Math.max(0, Math.min(100, waterLevel)) / 100;
  return 6 - 6 * pct * 0.42;
}

function isTileSubmerged(tile, waterLevel) {
  if (!tile) return false;
  return tile.y + 0.55 >= getWaterSurfaceRow(waterLevel);
}

function rotateTileAt(cell, delta = 1) {
  if (!cell || state.phase !== GAME_STATES.PLAYING) return;
  const tile = findInteractiveControl(state.tiles, cell);
  if (!tile || isTileSubmerged(tile, state.waterLevel)) return;
  if (rotateControlPoint(tile, delta)) {
    sound.unlock();
    state.moves++;
    sound.playRotate();
    renderer.spawnBurst(tile.x, tile.y, '#f5d896', 8);
    updateBeams(true);
  }
}

function togglePause() {
  if (state.phase === GAME_STATES.PLAYING) {
    setState(GAME_STATES.PAUSED);
  } else if (state.phase === GAME_STATES.PAUSED) {
    setState(GAME_STATES.PLAYING);
  }
}

function cycleSelectedControl(step = 1) {
  const controls = getControlPoints(state.tiles);
  if (!controls.length) return;
  let idx = -1;
  if (state.selectedCell) {
    idx = controls.findIndex((t) => t.x === state.selectedCell.x && t.y === state.selectedCell.y);
  }
  const next = controls[(idx + step + controls.length) % controls.length];
  state.selectedCell = { x: next.x, y: next.y };
  sound.unlock();
  sound.playRotate();
}

function moveSelectionByDir(dx, dy) {
  const controls = getControlPoints(state.tiles);
  if (!controls.length) return;
  if (!state.selectedCell) {
    state.selectedCell = { x: controls[0].x, y: controls[0].y };
    return;
  }
  let best = null;
  let bestScore = Infinity;
  for (const t of controls) {
    if (t.x === state.selectedCell.x && t.y === state.selectedCell.y) continue;
    const vx = t.x - state.selectedCell.x;
    const vy = t.y - state.selectedCell.y;
    const dot = vx * dx + vy * dy;
    if (dot <= 0) continue;
    const distSq = vx * vx + vy * vy;
    const score = distSq / dot;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  if (best) {
    state.selectedCell = { x: best.x, y: best.y };
  }
}

function getHitControl(clientX, clientY) {
  const cell = renderer.screenToGrid(clientX, clientY);
  const tile = findInteractiveControl(state.tiles, cell);
  if (!tile) return null;
  const rect = canvas.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  if (!isPointWithinControl(tile, px, py, (x, y) => renderer.tileCenter(x, y), renderer.tileSize)) {
    return null;
  }
  return { cell, tile };
}

// Event bindings
canvas.addEventListener('pointerdown', (e) => {
  if (state.phase !== GAME_STATES.PLAYING) return;
  const hit = getHitControl(e.clientX, e.clientY);
  if (hit && !isTileSubmerged(hit.tile, state.waterLevel)) {
    state.selectedCell = { x: hit.tile.x, y: hit.tile.y };
    state.dragState = {
      cell: { x: hit.tile.x, y: hit.tile.y },
      startX: e.clientX,
      startY: e.clientY,
      rotatedOnDrag: false,
    };
  }
});

canvas.addEventListener('pointermove', (e) => {
  state.hoverCell = renderer.screenToGrid(e.clientX, e.clientY);
  if (state.dragState && state.phase === GAME_STATES.PLAYING && !state.dragState.rotatedOnDrag) {
    const dist = Math.hypot(e.clientX - state.dragState.startX, e.clientY - state.dragState.startY);
    if (dist >= 18) {
      rotateTileAt(state.dragState.cell, 1);
      state.dragState.rotatedOnDrag = true;
    }
  }
});

canvas.addEventListener('pointerup', () => {
  state.dragState = null;
});

canvas.addEventListener('pointerleave', () => {
  state.hoverCell = null;
  state.dragState = null;
});

canvas.addEventListener('click', (e) => {
  if (state.dragState && state.dragState.rotatedOnDrag) {
    state.dragState = null;
    return;
  }
  const hit = getHitControl(e.clientX, e.clientY);
  if (!hit || isTileSubmerged(hit.tile, state.waterLevel)) return;
  state.selectedCell = { x: hit.cell.x, y: hit.cell.y };
  rotateTileAt(hit.cell, 1);
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const hit = getHitControl(e.clientX, e.clientY);
  if (!hit || isTileSubmerged(hit.tile, state.waterLevel)) return;
  state.selectedCell = { x: hit.cell.x, y: hit.cell.y };
  rotateTileAt(hit.cell, -1);
});

btnStart.addEventListener('click', () => {
  sound.unlock();
  state.score = 0;
  state.totalMoves = 0;
  loadLevel(0, GAME_STATES.PLAYING);
  sound.playRotate();
});

if (btnHowto && overlayHowto) {
  btnHowto.addEventListener('click', () => {
    sound.unlock();
    overlayTitle.classList.remove('visible');
    overlayHowto.classList.add('visible');
  });
}

if (btnHowtoBack && overlayHowto) {
  btnHowtoBack.addEventListener('click', () => {
    sound.unlock();
    overlayHowto.classList.remove('visible');
    overlayTitle.classList.add('visible');
  });
}

btnResume.addEventListener('click', () => togglePause());
btnPause.addEventListener('click', () => togglePause());

btnPauseRestart.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state.levelIndex, GAME_STATES.PLAYING);
});

btnPauseMenu.addEventListener('click', () => {
  loadLevel(0, GAME_STATES.MENU);
});

btnNextLevel.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state.levelIndex + 1, GAME_STATES.PLAYING);
});

btnRetry.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state.levelIndex, GAME_STATES.PLAYING);
});

btnGameoverMenu.addEventListener('click', () => {
  loadLevel(0, GAME_STATES.MENU);
});

btnReplay.addEventListener('click', () => {
  sound.unlock();
  state.score = 0;
  state.totalMoves = 0;
  state.unlockedLevel = 0;
  loadLevel(0, GAME_STATES.PLAYING);
});

btnPrev.addEventListener('click', () => {
  sound.unlock();
  if (state.levelIndex > 0) loadLevel(state.levelIndex - 1, GAME_STATES.PLAYING);
});

btnNext.addEventListener('click', () => {
  sound.unlock();
  if (state.levelIndex < state.unlockedLevel) loadLevel(state.levelIndex + 1, GAME_STATES.PLAYING);
});

btnReset.addEventListener('click', () => {
  sound.unlock();
  if (state.phase !== GAME_STATES.MENU) loadLevel(state.levelIndex, GAME_STATES.PLAYING);
});

btnMute.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

if (elVolumeSlider) {
  elVolumeSlider.addEventListener('input', (e) => {
    sound.unlock();
    const vol = Number(e.target.value) / 100;
    sound.setVolume(vol);
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    togglePause();
  } else if (e.key === 'r' || e.key === 'R') {
    if (state.phase === GAME_STATES.PLAYING || state.phase === GAME_STATES.PAUSED || state.phase === GAME_STATES.GAME_OVER) {
      loadLevel(state.levelIndex, GAME_STATES.PLAYING);
    }
  } else if (e.key === 'm' || e.key === 'M') {
    sound.unlock();
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  } else if (state.phase === GAME_STATES.PLAYING) {
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleSelectedControl(e.shiftKey ? -1 : 1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      moveSelectionByDir(1, 0);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      moveSelectionByDir(-1, 0);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      moveSelectionByDir(0, 1);
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      moveSelectionByDir(0, -1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      rotateTileAt(state.selectedCell, e.shiftKey ? -1 : 1);
    } else if (e.key === 'q' || e.key === 'Q') {
      rotateTileAt(state.selectedCell, -1);
    }
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
});

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(canvas);
}

// Initialize Level 1 behind the MENU overlay
loadLevel(0, GAME_STATES.MENU);

// Main loop with timer ticking during PLAYING state
function loop(nowMs) {
  const dt = state.lastFrameMs ? Math.min(0.1, (nowMs - state.lastFrameMs) / 1000) : 0;
  state.lastFrameMs = nowMs;

  if (state.phase === GAME_STATES.PLAYING && !state.beamResult.allSatisfied) {
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);

    // Dynamic workshop telemetry
    const level = LEVELS[state.levelIndex];
    const progressRatio = 1 - state.timeRemaining / level.timeLimit;
    const beamLoad = state.beamResult.segments.length;
    const satisfiedRatio = state.beamResult.totalCrucibles
      ? state.beamResult.satisfiedCount / state.beamResult.totalCrucibles
      : 0;

    // Independent kiln temperature regulation per crucible
    let peakTemp = 180 + level.id * 25;
    for (const t of state.tiles) {
      if (t.type !== 'crucible') continue;
      const key = `${t.x},${t.y}`;
      const cState = state.beamResult.crucibleStates.get(key);
      const current = state.kilnTemps.get(key) ?? (150 + t.targetTemp * 40);
      const idealTemp = 160 + t.targetTemp * 65; // WARM: 225, HOT: 290, SEARING: 355
      const hasBeam = cState && cState.receivedTemps.length > 0;
      const satisfied = Boolean(cState && cState.satisfied);

      let nextTemp = current;
      if (satisfied) {
        // Regulate smoothly toward ideal temperature
        nextTemp += (idealTemp - current) * Math.min(1, dt * 1.8);
      } else if (hasBeam) {
        // Incorrect match: overheat rapidly!
        nextTemp = Math.min(500, current + dt * 26);
      } else {
        // Unlit: drift slowly toward ambient heat
        nextTemp += (170 - current) * Math.min(1, dt * 0.25);
      }

      state.kilnTemps.set(key, nextTemp);
      if (nextTemp > peakTemp) peakTemp = nextTemp;

      // Fragile core melt exposure tracking
      const prevMelt = state.coreMeltRatios.get(key) ?? 0;
      let nextMelt = prevMelt;
      if (nextTemp >= SAFE_TEMP_THRESHOLD) {
        nextMelt = Math.min(1, prevMelt + dt / MELT_LIMIT_SEC);
      } else {
        nextMelt = Math.max(0, prevMelt - dt / (MELT_LIMIT_SEC * 1.6));
      }
      state.coreMeltRatios.set(key, nextMelt);
    }

    let maxMelt = 0;
    for (const m of state.coreMeltRatios.values()) {
      if (m > maxMelt) maxMelt = m;
    }

    state.kilnTemp = peakTemp + Math.sin(nowMs / 350) * 3;
    // Dynamic rising-water level synchronized to 10-second timer surges
    const elapsedSec = Math.max(0, level.timeLimit - state.timeRemaining);
    const surgeStep = Math.floor(elapsedSec / 10);
    if (surgeStep > state.lastSurgeStep) {
      state.lastSurgeStep = surgeStep;
      sound.playWaterSurge();
      showWarning('Water surge! Lower levers submerging.');
    }
    const targetWater = Math.min(100, surgeStep * 20);
    state.waterLevel += (targetWater - state.waterLevel) * Math.min(1, dt * 2.5);
    state.coreCondition = Math.max(0, 100 * (1 - maxMelt));
    const inkFadeRate = 100 / Math.max(25, level.timeLimit * 1.15) + (state.kilnTemp > 360 ? 1.4 : 0);
    state.inkCondition = Math.max(0, state.inkCondition - inkFadeRate * dt);

    // One-shot warning notifications
    if (state.timeRemaining <= 15 && !state.warnedLowTime) {
      state.warnedLowTime = true;
      showWarning('15 seconds remaining!');
    } else if (maxMelt > 0.12 && !state.warnedOverheat) {
      state.warnedOverheat = true;
      sound.playOverheatWarning();
      showWarning('Warning: Fragile kiln core overheating!');
    } else if (state.inkCondition <= 25 && !state.warnedLowInk) {
      state.warnedLowInk = true;
      sound.playOverheatWarning();
      showWarning('Warning: Marginalia ink fading fast!');
    }

    updateHud();

    if (maxMelt >= 1) {
      sound.playGameOver();
      const goDesc = document.querySelector('#overlay-gameover .overlay-desc');
      if (goDesc) {
        goDesc.innerHTML = `A fragile kiln core melted under excessive heat. Score so far: <strong id="gameover-score">${state.score}</strong>.`;
      }
      setState(GAME_STATES.GAME_OVER);
    } else if (state.inkCondition <= 0) {
      sound.playGameOver();
      const goDesc = document.querySelector('#overlay-gameover .overlay-desc');
      if (goDesc) {
        goDesc.innerHTML = `The marginalia ink faded beyond legibility. Score so far: <strong id="gameover-score">${state.score}</strong>.`;
      }
      setState(GAME_STATES.GAME_OVER);
    } else if (state.timeRemaining <= 0) {
      sound.playGameOver();
      const goDesc = document.querySelector('#overlay-gameover .overlay-desc');
      if (goDesc) {
        goDesc.innerHTML = `Time expired before all crucibles reached equilibrium. Score so far: <strong id="gameover-score">${state.score}</strong>.`;
      }
      setState(GAME_STATES.GAME_OVER);
    }
  }

  renderer.render(state, nowMs / 1000);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
