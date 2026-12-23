import { GRID_COLS, GRID_ROWS, COLORS, TEMP_INFO, DIR_DX, DIR_DY } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 900;
    this.height = 600;
    this.tileSize = 80;
    this.offsetX = 0;
    this.offsetY = 0;
    this.parchmentPattern = null;
    this.embers = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      size: 1 + (i % 3) * 0.7,
      speed: 0.012 + (i % 5) * 0.004,
      phase: i * 1.17,
    }));
    this.particles = [];
    this.buildParchmentTexture();
    this.resize();
  }

  spawnBurst(gx, gy, color = '#f5d896', count = 12) {
    const { cx, cy } = this.tileCenter(gx, gy);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 35 + Math.random() * 75;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 1.8 + Math.random() * 2.2,
        color,
      });
    }
    if (this.particles.length > 140) {
      this.particles.splice(0, this.particles.length - 140);
    }
  }

  buildParchmentTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const pctx = c.getContext('2d');

    pctx.fillStyle = '#261c14';
    pctx.fillRect(0, 0, 256, 256);

    // Subtle sepia mottling patches
    for (let i = 0; i < 90; i++) {
      const rx = (i * 59) % 256;
      const ry = (i * 97) % 256;
      const rr = 14 + (i % 24);
      const grad = pctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(138, 100, 44, 0.08)' : 'rgba(15, 10, 6, 0.09)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pctx.fillStyle = grad;
      pctx.beginPath();
      pctx.arc(rx, ry, rr, 0, Math.PI * 2);
      pctx.fill();
    }

    // Fine vellum grain fibers
    pctx.strokeStyle = 'rgba(243, 230, 203, 0.035)';
    pctx.lineWidth = 1;
    for (let i = 0; i < 120; i++) {
      const x = (i * 37) % 256;
      const y = (i * 83) % 256;
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x + ((i % 7) - 3) * 4, y + ((i % 5) - 2) * 3);
      pctx.stroke();
    }

    this.parchmentPattern = this.ctx.createPattern(c, 'repeat');
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width || 900));
    const h = Math.max(200, Math.floor(rect.height || 600));
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;

    const padX = Math.max(24, Math.floor(w * 0.04));
    const padY = Math.max(20, Math.floor(h * 0.05));
    const maxTileW = (w - padX * 2) / GRID_COLS;
    const maxTileH = (h - padY * 2) / GRID_ROWS;
    this.tileSize = Math.max(32, Math.floor(Math.min(maxTileW, maxTileH)));
    this.offsetX = Math.floor((w - this.tileSize * GRID_COLS) / 2);
    this.offsetY = Math.floor((h - this.tileSize * GRID_ROWS) / 2);
  }

  screenToGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.offsetX;
    const y = clientY - rect.top - this.offsetY;
    const gx = Math.floor(x / this.tileSize);
    const gy = Math.floor(y / this.tileSize);
    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) {
      return null;
    }
    return { x: gx, y: gy };
  }

  tileCenter(gx, gy) {
    return {
      cx: this.offsetX + (gx + 0.5) * this.tileSize,
      cy: this.offsetY + (gy + 0.5) * this.tileSize,
    };
  }

  render(state, timeSec) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this.drawBackdrop(ctx, timeSec);
    this.drawBoard(ctx, state.hoverCell, state.selectedCell, state.tiles, timeSec);
    this.drawKilnGlows(ctx, state.tiles, timeSec);
    this.drawBeams(ctx, state.beamResult.segments, timeSec);
    this.drawTiles(ctx, state.tiles, state.beamResult.crucibleStates, state.kilnTemps, state.coreMeltRatios, state.hoverCell, state.waterLevel || 0, timeSec);
    this.drawRisingWater(ctx, state.waterLevel || 0, timeSec);
    this.drawMarginaliaInk(ctx, state.inkCondition ?? 100, timeSec);
    this.drawParticles(ctx);
    this.drawAtmosphericOverlay(ctx, state.tiles, timeSec);
  }

  drawBackdrop(ctx, timeSec) {
    const grad = ctx.createRadialGradient(
      this.width / 2,
      this.height * 0.45,
      this.tileSize * 0.8,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    grad.addColorStop(0, '#332418');
    grad.addColorStop(0.55, '#1b130d');
    grad.addColorStop(1, '#0c0805');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle astrolabe halo on the workbench behind the folio
    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.rotate(timeSec * 0.015);
    ctx.strokeStyle = 'rgba(212, 166, 87, 0.06)';
    ctx.lineWidth = 1;
    const outerR = Math.min(this.width, this.height) * 0.48;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawBoard(ctx, hoverCell, selectedCell, tiles) {
    const bw = GRID_COLS * this.tileSize;
    const bh = GRID_ROWS * this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;

    // Soft drop shadow beneath the illuminated folio
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#1f160f';
    ctx.fillRect(ox - 12, oy - 12, bw + 24, bh + 24);
    ctx.restore();

    // Parchment texture base inside the folio
    ctx.fillStyle = this.parchmentPattern || COLORS.boardBg;
    ctx.fillRect(ox - 10, oy - 10, bw + 20, bh + 20);

    // Double gilded ancient manuscript border
    ctx.strokeStyle = 'rgba(245, 216, 150, 0.52)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(ox - 10, oy - 10, bw + 20, bh + 20);

    ctx.strokeStyle = 'rgba(212, 166, 87, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 4, oy - 4, bw + 8, bh + 8);

    // Decorative corner rosettes
    const corners = [
      [ox - 10, oy - 10],
      [ox + bw + 10, oy - 10],
      [ox - 10, oy + bh + 10],
      [ox + bw + 10, oy + bh + 10],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#2a1d12';
      ctx.strokeStyle = COLORS.brassBright;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.brassBright;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Checkerboard vellum cells
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const px = ox + x * this.tileSize;
        const py = oy + y * this.tileSize;
        ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(243, 230, 203, 0.035)' : 'rgba(18, 12, 8, 0.16)';
        ctx.fillRect(px, py, this.tileSize, this.tileSize);
        ctx.strokeStyle = COLORS.tileLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, this.tileSize - 1, this.tileSize - 1);
      }
    }

    // Subtle compass rose watermark in center of the manuscript
    ctx.save();
    const midX = ox + bw / 2;
    const midY = oy + bh / 2;
    const wr = Math.min(bw, bh) * 0.3;
    ctx.strokeStyle = 'rgba(212, 166, 87, 0.07)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(midX, midY, wr, 0, Math.PI * 2);
    ctx.arc(midX, midY, wr * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(midX + Math.cos(a) * wr * 0.25, midY + Math.sin(a) * wr * 0.25);
      ctx.lineTo(midX + Math.cos(a) * wr * 1.08, midY + Math.sin(a) * wr * 1.08);
      ctx.stroke();
    }
    ctx.restore();

    // Hover highlight for rotatable tiles
    if (hoverCell) {
      const tile = tiles.find((t) => t.x === hoverCell.x && t.y === hoverCell.y);
      if (tile && (tile.type === 'mirror' || tile.type === 'lens')) {
        const px = ox + hoverCell.x * this.tileSize;
        const py = oy + hoverCell.y * this.tileSize;
        ctx.fillStyle = 'rgba(245, 216, 150, 0.12)';
        ctx.fillRect(px + 1, py + 1, this.tileSize - 2, this.tileSize - 2);
        ctx.strokeStyle = 'rgba(245, 216, 150, 0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, this.tileSize - 4, this.tileSize - 4);
      }
    }

    // Selected control point bracket highlight (mouse & keyboard selection)
    if (selectedCell) {
      const px = ox + selectedCell.x * this.tileSize;
      const py = oy + selectedCell.y * this.tileSize;
      const b = 10;
      ctx.save();
      ctx.strokeStyle = '#f5d896';
      ctx.lineWidth = 2.5;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 4 + b);
      ctx.lineTo(px + 4, py + 4);
      ctx.lineTo(px + 4 + b, py + 4);
      // Top-right
      ctx.moveTo(px + this.tileSize - 4 - b, py + 4);
      ctx.lineTo(px + this.tileSize - 4, py + 4);
      ctx.lineTo(px + this.tileSize - 4, py + 4 + b);
      // Bottom-left
      ctx.moveTo(px + 4, py + this.tileSize - 4 - b);
      ctx.lineTo(px + 4, py + this.tileSize - 4);
      ctx.lineTo(px + 4 + b, py + this.tileSize - 4);
      // Bottom-right
      ctx.moveTo(px + this.tileSize - 4 - b, py + this.tileSize - 4);
      ctx.lineTo(px + this.tileSize - 4, py + this.tileSize - 4);
      ctx.lineTo(px + this.tileSize - 4, py + this.tileSize - 4 - b);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawKilnGlows(ctx, tiles, timeSec) {
    const flicker = 0.94 + Math.sin(timeSec * 4.3) * 0.06;
    ctx.save();
    for (const tile of tiles) {
      if (tile.type === 'emitter' || tile.type === 'crucible') {
        const { cx, cy } = this.tileCenter(tile.x, tile.y);
        const r = this.tileSize * (tile.type === 'emitter' ? 1.35 : 1.05) * flicker;
        const info = TEMP_INFO[tile.temp || tile.targetTemp] || TEMP_INFO[2];
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        grad.addColorStop(0, info.dim);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawRisingWater(ctx, waterLevel, timeSec) {
    const pct = Math.max(0, Math.min(100, waterLevel)) / 100;
    if (pct <= 0.005) return;

    const bw = GRID_COLS * this.tileSize;
    const bh = GRID_ROWS * this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const waterHeight = bh * pct * 0.42; // rises smoothly up the lower portion of the folio
    const surfaceY = oy + bh - waterHeight;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox - 4, oy - 4, bw + 8, bh + 8);
    ctx.clip();

    // Animated wave path
    ctx.beginPath();
    ctx.moveTo(ox - 6, oy + bh + 6);
    ctx.lineTo(ox - 6, surfaceY);
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wx = ox - 6 + (bw + 12) * t;
      const wy =
        surfaceY +
        Math.sin(t * Math.PI * 5 + timeSec * 2.6) * 3.5 +
        Math.cos(t * Math.PI * 3 - timeSec * 1.8) * 1.8;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(ox + bw + 6, oy + bh + 6);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, surfaceY, 0, oy + bh);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    grad.addColorStop(0.5, 'rgba(14, 116, 144, 0.34)');
    grad.addColorStop(1, 'rgba(8, 47, 73, 0.46)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Shimmering crest line
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }

  drawMarginaliaInk(ctx, inkCondition, timeSec) {
    const ratio = Math.max(0, Math.min(100, inkCondition)) / 100;
    const bw = GRID_COLS * this.tileSize;
    const bh = GRID_ROWS * this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;

    ctx.save();
    // Fading marginalia script ticks along the left & right folio margins
    const alpha = Math.max(0.04, ratio * 0.52);
    ctx.strokeStyle = `rgba(245, 216, 150, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.5;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const ly = oy + ((i + 0.5) / count) * bh;
      const len = 6 + (i % 3) * 3;
      // Left margin flourish
      ctx.beginPath();
      ctx.moveTo(ox - 14 - len, ly);
      ctx.lineTo(ox - 12, ly);
      ctx.stroke();
      // Right margin flourish
      ctx.beginPath();
      ctx.moveTo(ox + bw + 12, ly);
      ctx.lineTo(ox + bw + 14 + len, ly);
      ctx.stroke();
    }

    // Critical fading warning pulse around the folio border when ink <= 25%
    if (ratio <= 0.25) {
      const pulse = 0.25 + Math.sin(timeSec * 8) * 0.2;
      ctx.strokeStyle = `rgba(245, 158, 11, ${Math.max(0.08, pulse).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(ox - 12, oy - 12, bw + 24, bh + 24);
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    if (!this.particles.length) return;
    ctx.save();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * 0.016;
      p.y += p.vy * 0.016;
      p.vy += 28 * 0.016; // gentle gravity
      p.life -= 0.016;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawAtmosphericOverlay(ctx, tiles, timeSec) {
    // Rising warm embers / dust motes
    ctx.save();
    for (const e of this.embers) {
      const y = (e.y - timeSec * e.speed) % 1;
      const py = (y < 0 ? y + 1 : y) * this.height;
      const px = e.x * this.width + Math.sin(timeSec * 0.8 + e.phase) * 14;
      const alpha = 0.16 + Math.sin(timeSec * 2.2 + e.phase) * 0.12;
      ctx.fillStyle = `rgba(255, 214, 140, ${Math.max(0.03, alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, e.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft candlelit edge vignette
    const vig = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.32,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.68
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 5, 3, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  drawBeams(ctx, segments, timeSec) {
    const pulse = 0.92 + Math.sin(timeSec * 6) * 0.08;
    ctx.save();
    ctx.lineCap = 'round';

    for (const seg of segments) {
      const info = TEMP_INFO[seg.temp] || TEMP_INFO[1];
      const { cx: x1, cy: y1 } = this.tileCenter(seg.x1, seg.y1);
      const { cx: x2, cy: y2 } = this.tileCenter(seg.x2, seg.y2);

      // Soft outer glow
      ctx.strokeStyle = info.dim;
      ctx.lineWidth = info.width * 2.4 * pulse;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Mid glow
      ctx.strokeStyle = info.glow;
      ctx.lineWidth = info.width * pulse;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Bright core
      ctx.strokeStyle = info.core;
      ctx.lineWidth = Math.max(2, info.width * 0.42);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated energy pulse dashes
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 18]);
      ctx.lineDashOffset = -timeSec * 48;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  drawTiles(ctx, tiles, crucibleStates, kilnTemps, coreMeltRatios, hoverCell, waterLevel, timeSec) {
    const surfaceRow = GRID_ROWS - GRID_ROWS * (Math.max(0, Math.min(100, waterLevel)) / 100) * 0.42;
    for (const tile of tiles) {
      const { cx, cy } = this.tileCenter(tile.x, tile.y);
      const isHovered = hoverCell && hoverCell.x === tile.x && hoverCell.y === tile.y;
      const isSubmerged = (tile.type === 'mirror' || tile.type === 'lens') && tile.y + 0.55 >= surfaceRow;

      switch (tile.type) {
        case 'wall':
          this.drawWall(ctx, cx, cy);
          break;
        case 'emitter':
          this.drawEmitter(ctx, cx, cy, tile, timeSec);
          break;
        case 'mirror':
          this.drawMirror(ctx, cx, cy, tile, isHovered && !isSubmerged);
          break;
        case 'splitter':
          this.drawSplitter(ctx, cx, cy);
          break;
        case 'lens':
          this.drawLens(ctx, cx, cy, tile, isHovered && !isSubmerged);
          break;
        case 'crucible':
          this.drawCrucible(
            ctx,
            cx,
            cy,
            tile,
            crucibleStates.get(`${tile.x},${tile.y}`),
            kilnTemps ? kilnTemps.get(`${tile.x},${tile.y}`) : null,
            coreMeltRatios ? coreMeltRatios.get(`${tile.x},${tile.y}`) || 0 : 0,
            timeSec
          );
          break;
      }

      if (isSubmerged) {
        ctx.save();
        ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
        ctx.beginPath();
        ctx.arc(cx, cy, this.tileSize * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.font = `700 ${Math.max(8, Math.round(this.tileSize * 0.11))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LOCKED', cx, cy + this.tileSize * 0.39);
        ctx.restore();
      }
    }
  }

  drawWall(ctx, cx, cy) {
    const s = this.tileSize * 0.78;
    ctx.fillStyle = COLORS.obsidian;
    ctx.strokeStyle = COLORS.obsidianEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - s / 2, cy - s / 2, s, s, 8);
    ctx.fill();
    ctx.stroke();

    // Inner bevel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - s * 0.34, cy - s * 0.34, s * 0.68, s * 0.68);
  }

  drawEmitter(ctx, cx, cy, tile, timeSec) {
    const r = this.tileSize * 0.34;
    const info = TEMP_INFO[tile.temp];

    // Brass base plate
    ctx.fillStyle = '#2d2217';
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nozzle direction
    const dx = DIR_DX[tile.dir];
    const dy = DIR_DY[tile.dir];
    ctx.strokeStyle = COLORS.brassBright;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * r * 1.15, cy + dy * r * 1.15);
    ctx.stroke();

    // Furnace core
    const pulse = 1 + Math.sin(timeSec * 5) * 0.08;
    ctx.fillStyle = info.glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.48 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = info.core;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Temp digit
    ctx.fillStyle = '#1b1208';
    ctx.font = `700 ${Math.round(this.tileSize * 0.18)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tile.temp), cx, cy + 1);
  }

  drawMirror(ctx, cx, cy, tile, isHovered) {
    const r = this.tileSize * 0.34;

    // Brass mount ring
    ctx.fillStyle = 'rgba(42, 33, 24, 0.9)';
    ctx.strokeStyle = isHovered ? COLORS.brassBright : 'rgba(212, 166, 87, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mirror angle: rot 0 -> '/', rot 1 -> '\'
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tile.rot === 0 ? -Math.PI / 4 : Math.PI / 4);

    // Backing brass bar
    ctx.fillStyle = COLORS.brassDark;
    ctx.fillRect(-r, -5, r * 2, 10);

    // Reflective glass face
    ctx.fillStyle = isHovered ? '#fff6e0' : '#dce6f2';
    ctx.fillRect(-r, -2.5, r * 2, 5);

    // End caps
    ctx.fillStyle = COLORS.brassBright;
    ctx.beginPath();
    ctx.arc(-r, 0, 4, 0, Math.PI * 2);
    ctx.arc(r, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSplitter(ctx, cx, cy) {
    const r = this.tileSize * 0.32;

    // Diamond prism
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(212, 166, 87, 0.16)';
    ctx.strokeStyle = COLORS.brassBright;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crystal cross
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, 0);
    ctx.lineTo(r * 0.45, 0);
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(0, r * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  drawLens(ctx, cx, cy, tile, isHovered) {
    const r = this.tileSize * 0.34;
    const isHeat = tile.delta > 0;
    const color = isHeat ? COLORS.lensHeat : COLORS.lensCool;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tile.rot === 0 ? 0 : Math.PI / 2);

    // Brass pass-through bracket
    ctx.fillStyle = 'rgba(28, 22, 16, 0.9)';
    ctx.strokeStyle = isHovered ? COLORS.brassBright : color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.85, -r * 0.56, r * 1.7, r * 1.12, 8);
    ctx.fill();
    ctx.stroke();

    // Inner lens glass strip
    ctx.fillStyle = isHeat ? 'rgba(255, 107, 53, 0.28)' : 'rgba(76, 201, 240, 0.25)';
    ctx.fillRect(-r * 0.58, -r * 0.44, r * 1.16, r * 0.88);

    // Label (+1 / -1)
    ctx.rotate(tile.rot === 0 ? 0 : -Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(this.tileSize * 0.22)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isHeat ? '+1' : '-1', 0, 1);

    ctx.restore();
  }

  drawCrucible(ctx, cx, cy, tile, state, kilnTemp, meltRatio, timeSec) {
    const r = this.tileSize * 0.34;
    const info = TEMP_INFO[tile.targetTemp];
    const satisfied = state && state.satisfied;
    const hasBeam = state && state.receivedTemps && state.receivedTemps.length > 0;
    const mismatch = hasBeam && !satisfied;
    const isDanger = meltRatio > 0.01;
    const shakeX = isDanger ? Math.sin(timeSec * 36) * (1 + meltRatio * 2.5) : 0;
    const shakeY = isDanger ? Math.cos(timeSec * 29) * (0.5 + meltRatio * 1.5) : 0;
    const dx = cx + shakeX;
    const dy = cy + shakeY;

    // Success halo
    if (satisfied) {
      const pulse = 1 + Math.sin(timeSec * 5) * 0.08;
      ctx.fillStyle = 'rgba(91, 214, 154, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.32 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (mismatch) {
      // pulsing crimson warning halo for wrong filament color/temp
      const pulse = 1 + Math.sin(timeSec * 10) * 0.1;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.28 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer brass crucible bowl
    ctx.fillStyle = mismatch || isDanger ? '#331515' : '#241b13';
    ctx.strokeStyle = satisfied ? COLORS.success : mismatch || isDanger ? '#ef4444' : info.glow;
    ctx.lineWidth = satisfied || mismatch || isDanger ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Meltdown countdown arc when fragile core is overheating
    if (isDanger) {
      ctx.save();
      ctx.strokeStyle = meltRatio > 0.6 ? '#ff2a2a' : '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(dx, dy, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - meltRatio));
      ctx.stroke();
      ctx.restore();
    }

    // Inner fragile core fill
    if (satisfied) {
      ctx.fillStyle = info.glow;
    } else if (mismatch || isDanger) {
      const wrongInfo = hasBeam ? TEMP_INFO[state.receivedTemps[state.receivedTemps.length - 1]] || info : info;
      ctx.fillStyle = wrongInfo.dim;
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    }
    ctx.beginPath();
    ctx.arc(dx, dy, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Target temp number inside the fragile core
    ctx.fillStyle = satisfied ? '#15110c' : mismatch || isDanger ? '#fca5a5' : info.core;
    ctx.font = `800 ${Math.round(this.tileSize * 0.28)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tile.targetTemp), dx, dy + 1);

    // Subtle label under crucible
    ctx.fillStyle = satisfied ? COLORS.success : isDanger ? '#ff5555' : mismatch ? '#f87171' : COLORS.muted;
    ctx.font = `700 ${Math.max(9, Math.round(this.tileSize * 0.13))}px system-ui, sans-serif`;
    const tempSuffix = kilnTemp != null ? ` · ${Math.round(kilnTemp)}°C` : '';
    const statusText = satisfied ? 'MATCHED' : isDanger ? 'MELTING' : mismatch ? 'OVERHEAT' : info.name;
    ctx.fillText(statusText + tempSuffix, cx, cy + r + 11);
  }
}
