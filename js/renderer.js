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
    this.resize();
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

    this.drawBackdrop(ctx);
    this.drawBoard(ctx, state.hoverCell, state.tiles);
    this.drawBeams(ctx, state.beamResult.segments, timeSec);
    this.drawTiles(ctx, state.tiles, state.beamResult.crucibleStates, state.hoverCell, timeSec);
  }

  drawBackdrop(ctx) {
    const grad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.tileSize,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.7
    );
    grad.addColorStop(0, '#241c14');
    grad.addColorStop(1, '#100c09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBoard(ctx, hoverCell, tiles) {
    const bw = GRID_COLS * this.tileSize;
    const bh = GRID_ROWS * this.tileSize;

    // Outer brass frame
    ctx.fillStyle = COLORS.boardBg;
    ctx.fillRect(this.offsetX - 6, this.offsetY - 6, bw + 12, bh + 12);
    ctx.strokeStyle = 'rgba(212, 166, 87, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.offsetX - 6, this.offsetY - 6, bw + 12, bh + 12);

    // Grid tiles
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const px = this.offsetX + x * this.tileSize;
        const py = this.offsetY + y * this.tileSize;
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1b1611' : '#17120e';
        ctx.fillRect(px, py, this.tileSize, this.tileSize);
        ctx.strokeStyle = COLORS.tileLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, this.tileSize - 1, this.tileSize - 1);
      }
    }

    // Hover highlight for rotatable tiles
    if (hoverCell) {
      const tile = tiles.find((t) => t.x === hoverCell.x && t.y === hoverCell.y);
      if (tile && (tile.type === 'mirror' || tile.type === 'lens')) {
        const px = this.offsetX + hoverCell.x * this.tileSize;
        const py = this.offsetY + hoverCell.y * this.tileSize;
        ctx.fillStyle = 'rgba(242, 207, 133, 0.1)';
        ctx.fillRect(px + 1, py + 1, this.tileSize - 2, this.tileSize - 2);
        ctx.strokeStyle = 'rgba(242, 207, 133, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, this.tileSize - 4, this.tileSize - 4);
      }
    }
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

  drawTiles(ctx, tiles, crucibleStates, hoverCell, timeSec) {
    for (const tile of tiles) {
      const { cx, cy } = this.tileCenter(tile.x, tile.y);
      const isHovered = hoverCell && hoverCell.x === tile.x && hoverCell.y === tile.y;

      switch (tile.type) {
        case 'wall':
          this.drawWall(ctx, cx, cy);
          break;
        case 'emitter':
          this.drawEmitter(ctx, cx, cy, tile, timeSec);
          break;
        case 'mirror':
          this.drawMirror(ctx, cx, cy, tile, isHovered);
          break;
        case 'splitter':
          this.drawSplitter(ctx, cx, cy);
          break;
        case 'lens':
          this.drawLens(ctx, cx, cy, tile, isHovered);
          break;
        case 'crucible':
          this.drawCrucible(ctx, cx, cy, tile, crucibleStates.get(`${tile.x},${tile.y}`), timeSec);
          break;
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

  drawCrucible(ctx, cx, cy, tile, state, timeSec) {
    const r = this.tileSize * 0.34;
    const info = TEMP_INFO[tile.targetTemp];
    const satisfied = state && state.satisfied;

    // Success halo
    if (satisfied) {
      const pulse = 1 + Math.sin(timeSec * 5) * 0.08;
      ctx.fillStyle = 'rgba(91, 214, 154, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.28 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer brass crucible bowl
    ctx.fillStyle = '#241b13';
    ctx.strokeStyle = satisfied ? COLORS.success : info.glow;
    ctx.lineWidth = satisfied ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner core fill
    ctx.fillStyle = satisfied ? info.glow : 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Target temp number
    ctx.fillStyle = satisfied ? '#15110c' : info.core;
    ctx.font = `800 ${Math.round(this.tileSize * 0.28)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tile.targetTemp), cx, cy + 1);

    // Subtle label under crucible
    ctx.fillStyle = satisfied ? COLORS.success : COLORS.muted;
    ctx.font = `600 ${Math.max(9, Math.round(this.tileSize * 0.13))}px system-ui, sans-serif`;
    ctx.fillText(satisfied ? 'SEALED' : info.name, cx, cy + r + 11);
  }
}
