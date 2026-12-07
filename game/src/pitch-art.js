// Stadium Pitch Artwork & Spring-Mesh 3D Goal Nets
import { WORLD, SPONSORS } from './config.js';
import { createRng } from './rng.js';

export class GoalNet {
  constructor(side) {
    this.side = side;
    this.rows = 5;
    this.cols = 9;
    this.nodes = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.nodes.push({ u: c / (this.cols - 1), v: r / (this.rows - 1), dx: 0, dy: 0, dz: 0, vx: 0, vy: 0, vz: 0 });
      }
    }
    this.rippleEnergy = 0;
  }

  reset() {
    for (const n of this.nodes) n.dx = n.dy = n.dz = n.vx = n.vy = n.vz = 0;
    this.rippleEnergy = 0;
  }

  applyImpact(ballY, ballZ, impVx, impVy, impVz) {
    const sign = this.side === 'right' ? 1 : -1;
    const uHit = (ballY + WORLD.goalHalfMouth) / WORLD.goalMouthW;
    const vHit = Math.max(0, Math.min(1, ballZ / WORLD.goalHeight));
    const power = Math.min(1.85, Math.hypot(impVx, impVy, impVz) / 17);
    this.rippleEnergy = Math.min(1.5, this.rippleEnergy + power);
    for (const n of this.nodes) {
      const dist = Math.hypot((n.u - uHit) * 1.35, (n.v - vHit) * 1.1);
      const weight = Math.exp(-dist * dist * 4.0) * (0.35 + 0.65 * Math.sin(Math.min(1, Math.max(0, n.u)) * Math.PI));
      n.vx += sign * Math.max(6.5, Math.abs(impVx) * 0.58) * weight;
      n.vy += impVy * 0.25 * weight;
      n.vz += (impVz * 0.2 + 2.4) * weight;
      n.dx += sign * Math.min(2.35, power * 1.48) * weight;
    }
  }

  step(dt) {
    const k = 42, damp = 5.4;
    let energy = 0;
    for (const n of this.nodes) {
      n.vx += (-k * n.dx - damp * n.vx) * dt;
      n.vy += (-k * n.dy - damp * n.vy) * dt;
      n.vz += (-k * n.dz - damp * n.vz) * dt;
      n.dx += n.vx * dt;
      n.dy += n.vy * dt;
      n.dz += n.vz * dt;
      energy += Math.abs(n.dx) + Math.abs(n.vx) * 0.1;
    }
    this.rippleEnergy = Math.max(0, Math.min(1.5, energy / 14));
  }

  getBackPoint(uIndex, vIndex) {
    const n = this.nodes[vIndex * this.cols + uIndex];
    const sign = this.side === 'right' ? 1 : -1;
    return {
      x: sign * (WORLD.halfW + WORLD.goalDepth) + n.dx,
      y: -WORLD.goalHalfMouth + n.u * WORLD.goalMouthW + n.dy * 0.35,
      z: Math.max(0, n.v * WORLD.goalHeight + n.dz * 0.25),
    };
  }
}

export class PitchArtwork {
  constructor() {
    this.cacheCanvas = null;
    this.cacheScaleX = 11;
    this.cacheScaleY = 9.5;
    this.worldSpanX = WORLD.pitchW + 42;
    this.worldSpanY = WORLD.pitchH + 34;
  }

  ensureCache() {
    if (this.cacheCanvas) return this.cacheCanvas;
    if (typeof document === 'undefined') return null;
    const w = Math.ceil(this.worldSpanX * this.cacheScaleX);
    const h = Math.ceil(this.worldSpanY * this.cacheScaleY);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    this._paintStaticStadium(canvas.getContext('2d'), w, h);
    this.cacheCanvas = canvas;
    return canvas;
  }

  _w2c(wx, wy, w, h) {
    return { x: w * 0.5 + wx * this.cacheScaleX, y: h * 0.5 + wy * this.cacheScaleY };
  }

  _paintStaticStadium(ctx, w, h) {
    const rng = createRng(991042);
    const bowlGrad = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.16, w * 0.5, h * 0.5, w * 0.65);
    bowlGrad.addColorStop(0, '#785543');
    bowlGrad.addColorStop(0.55, '#5b3f33');
    bowlGrad.addColorStop(1, '#2b1e1b');
    ctx.fillStyle = bowlGrad;
    ctx.fillRect(0, 0, w, h);

    const tierShades = ['#694a3c', '#7a5846', '#8d6752', '#a17a61', '#b48c70', '#c7a283'];
    for (let t = 0; t < tierShades.length; t++) {
      const padX = WORLD.halfW + 17.2 - t * 2.1, padY = WORLD.halfH + 14.2 - t * 1.75;
      const tl = this._w2c(-padX, -padY, w, h), br = this._w2c(padX, padY, w, h);
      ctx.fillStyle = tierShades[t];
      this._roundRect(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 28 - t * 3.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 215, 0.24)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(232, 212, 184, 0.28)';
    for (const ax of [-44, -22, 0, 22, 44]) {
      const n0 = this._w2c(ax - 0.8, -WORLD.halfH - 14.5, w, h), n1 = this._w2c(ax + 0.8, -WORLD.halfH - 4.0, w, h);
      ctx.fillRect(n0.x, n0.y, n1.x - n0.x, n1.y - n0.y);
      const s0 = this._w2c(ax - 0.8, WORLD.halfH + 4.0, w, h), s1 = this._w2c(ax + 0.8, WORLD.halfH + 12.5, w, h);
      ctx.fillRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
    }
    for (const ay of [-22, 0, 22]) {
      for (const side of [-1, 1]) {
        const a0 = this._w2c(side * (WORLD.halfW + 4.8), ay - 0.8, w, h);
        const a1 = this._w2c(side * (WORLD.halfW + 16.2), ay + 0.8, w, h);
        ctx.fillRect(Math.min(a0.x, a1.x), a0.y, Math.abs(a1.x - a0.x), a1.y - a0.y);
      }
    }

    const apronTL = this._w2c(-WORLD.halfW - 4.8, -WORLD.halfH - 3.9, w, h);
    const apronBR = this._w2c(WORLD.halfW + 4.8, WORLD.halfH + 3.9, w, h);
    const apronGrad = ctx.createLinearGradient(0, apronTL.y, 0, apronBR.y);
    apronGrad.addColorStop(0, '#9a5a40');
    apronGrad.addColorStop(0.5, '#ad684b');
    apronGrad.addColorStop(1, '#824b35');
    ctx.fillStyle = apronGrad;
    this._roundRect(ctx, apronTL.x, apronTL.y, apronBR.x - apronTL.x, apronBR.y - apronTL.y, 12);
    ctx.fill();
    ctx.strokeStyle = '#e7cfa8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const turfTL = this._w2c(-WORLD.halfW - 2.3, -WORLD.halfH - 2.0, w, h);
    const turfBR = this._w2c(WORLD.halfW + 2.3, WORLD.halfH + 2.0, w, h);
    ctx.fillStyle = '#205b32';
    ctx.fillRect(turfTL.x, turfTL.y, turfBR.x - turfTL.x, turfBR.y - turfTL.y);

    const pTL = this._w2c(-WORLD.halfW, -WORLD.halfH, w, h);
    const pBR = this._w2c(WORLD.halfW, WORLD.halfH, w, h);
    const pitchPxW = pBR.x - pTL.x, pitchPxH = pBR.y - pTL.y, stripeW = pitchPxW / 14;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#27743c' : '#38934e';
      ctx.fillRect(pTL.x + i * stripeW, pTL.y, stripeW + 0.6, pitchPxH);
    }

    const bandH = pitchPxH / 6;
    for (let j = 0; j < 6; j++) {
      ctx.fillStyle = j % 2 === 0 ? 'rgba(255, 245, 200, 0.042)' : 'rgba(10, 35, 18, 0.042)';
      ctx.fillRect(pTL.x, pTL.y + j * bandH, pitchPxW, bandH);
    }
    for (let k = 0; k < 2400; k++) {
      ctx.fillStyle = rng.chance(0.52) ? 'rgba(190, 238, 156, 0.09)' : 'rgba(14, 48, 24, 0.09)';
      ctx.fillRect(pTL.x + rng.next() * pitchPxW, pTL.y + rng.next() * pitchPxH, rng.range(1.2, 3.0), rng.range(1.0, 2.2));
    }

    for (const side of [-1, 1]) {
      const gm = this._w2c(side * (WORLD.halfW - 2.3), 0, w, h);
      const wear = ctx.createRadialGradient(gm.x, gm.y, 4, gm.x, gm.y, 48);
      wear.addColorStop(0, 'rgba(156, 128, 70, 0.34)');
      wear.addColorStop(0.6, 'rgba(148, 124, 72, 0.14)');
      wear.addColorStop(1, 'rgba(148, 124, 72, 0)');
      ctx.fillStyle = wear;
      ctx.beginPath(); ctx.ellipse(gm.x, gm.y, 32, 54, 0, 0, Math.PI * 2); ctx.fill();
      const ps = this._w2c(side * (WORLD.halfW - WORLD.penaltySpotDist), 0, w, h);
      ctx.fillStyle = 'rgba(152, 126, 74, 0.2)';
      ctx.beginPath(); ctx.ellipse(ps.x, ps.y, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(250, 252, 247, 0.94)';
    ctx.fillStyle = 'rgba(250, 252, 247, 0.96)';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeRect(pTL.x, pTL.y, pitchPxW, pitchPxH);

    const midTop = this._w2c(0, -WORLD.halfH, w, h), midBot = this._w2c(0, WORLD.halfH, w, h);
    ctx.beginPath(); ctx.moveTo(midTop.x, midTop.y); ctx.lineTo(midBot.x, midBot.y); ctx.stroke();

    const center = this._w2c(0, 0, w, h);
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, WORLD.centerCircleR * this.cacheScaleX, WORLD.centerCircleR * this.cacheScaleY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(center.x, center.y, 4.4, 0, Math.PI * 2); ctx.fill();

    for (const side of [-1, 1]) {
      const gx = side * WORLD.halfW;
      const penA = this._w2c(Math.min(gx, side * (WORLD.halfW - WORLD.penaltyDepth)), -WORLD.penaltyHalfW, w, h);
      const penB = this._w2c(Math.max(gx, side * (WORLD.halfW - WORLD.penaltyDepth)), WORLD.penaltyHalfW, w, h);
      ctx.strokeRect(penA.x, penA.y, penB.x - penA.x, penB.y - penA.y);

      const sixA = this._w2c(Math.min(gx, side * (WORLD.halfW - WORLD.sixYardDepth)), -WORLD.sixYardHalfW, w, h);
      const sixB = this._w2c(Math.max(gx, side * (WORLD.halfW - WORLD.sixYardDepth)), WORLD.sixYardHalfW, w, h);
      ctx.strokeRect(sixA.x, sixA.y, sixB.x - sixA.x, sixB.y - sixA.y);

      const spot = this._w2c(side * (WORLD.halfW - WORLD.penaltySpotDist), 0, w, h);
      ctx.beginPath(); ctx.arc(spot.x, spot.y, 3.6, 0, Math.PI * 2); ctx.fill();

      const sAng = side === -1 ? -0.68 : Math.PI - 0.68;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, 8.4 * this.cacheScaleX, 8.4 * this.cacheScaleY, 0, sAng, sAng + 1.36);
      ctx.stroke();
    }

    for (const [cx, cy, a0] of [
      [-WORLD.halfW, -WORLD.halfH, 0], [WORLD.halfW, -WORLD.halfH, Math.PI * 0.5],
      [WORLD.halfW, WORLD.halfH, Math.PI], [-WORLD.halfW, WORLD.halfH, Math.PI * 1.5],
    ]) {
      const pt = this._w2c(cx, cy, w, h);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, WORLD.cornerArcR * this.cacheScaleX, WORLD.cornerArcR * this.cacheScaleY, 0, a0, a0 + Math.PI * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    this._paintAdBoards(ctx, w, h);
    this._paintClubBanners(ctx, w, h);
    this._paintDugouts(ctx, w, h);
    this._paintFloodlightPylons(ctx, w, h);
  }

  _paintAdBoards(ctx, w, h) {
    const count = 8, span = WORLD.pitchW - 4, bwW = span / count, by = -WORLD.halfH - 2.65;
    for (let i = 0; i < count; i++) {
      const sp = SPONSORS[i % SPONSORS.length];
      const tl = this._w2c(-span * 0.5 + i * bwW + 0.35, by - 0.85, w, h);
      const br = this._w2c(-span * 0.5 + (i + 1) * bwW - 0.35, by + 0.65, w, h);
      const bw = br.x - tl.x, bh = br.y - tl.y;
      ctx.fillStyle = 'rgba(12, 16, 20, 0.38)';
      ctx.fillRect(tl.x + 2, tl.y + 3, bw, bh);
      ctx.fillStyle = sp.bg;
      ctx.fillRect(tl.x, tl.y, bw, bh);
      ctx.fillStyle = sp.accent;
      ctx.fillRect(tl.x, tl.y, bw, 3.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tl.x, tl.y, bw, bh);
      ctx.fillStyle = sp.fg;
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.name, tl.x + bw * 0.5, tl.y + bh * 0.58);
    }

    for (const side of [-1, 1]) {
      for (const seg of [{ y0: -27, y1: -9.5, idx: 0 }, { y0: 9.5, y1: 27, idx: 3 }]) {
        const sp = SPONSORS[(seg.idx + (side > 0 ? 1 : 0)) % SPONSORS.length];
        const wx = side * (WORLD.halfW + 3.2);
        const tl = this._w2c(wx - 0.65, seg.y0, w, h), br = this._w2c(wx + 0.65, seg.y1, w, h);
        ctx.fillStyle = sp.bg;
        ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
        ctx.strokeStyle = sp.accent;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      }
    }
  }

  _paintClubBanners(ctx, w, h) {
    // Vertical draped club banners along West & East behind-goal retaining walls
    const endBanners = [
      { x: -WORLD.halfW - 4.7, y0: -25, y1: -8, text: 'FORZA SOLARE', bg: '#b81d2c', fg: '#fde68a', trim: '#f7c948', rot: -Math.PI * 0.5 },
      { x: -WORLD.halfW - 4.7, y0: 8, y1: 25, text: 'STADIO SOLARE', bg: '#162436', fg: '#f7c948', trim: '#c82032', rot: -Math.PI * 0.5 },
      { x: WORLD.halfW + 4.7, y0: -25, y1: -8, text: 'FORZA SOLARE', bg: '#b81d2c', fg: '#fde68a', trim: '#f7c948', rot: Math.PI * 0.5 },
      { x: WORLD.halfW + 4.7, y0: 8, y1: 25, text: 'MISTRAL FC', bg: '#1858c8', fg: '#ffffff', trim: '#93c5fd', rot: Math.PI * 0.5 },
    ];
    for (const b of endBanners) {
      const tl = this._w2c(b.x - 0.55, b.y0, w, h), br = this._w2c(b.x + 0.55, b.y1, w, h);
      ctx.fillStyle = b.bg;
      ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      ctx.strokeStyle = b.trim;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      ctx.save();
      ctx.translate((tl.x + br.x) * 0.5, (tl.y + br.y) * 0.5);
      ctx.rotate(b.rot);
      ctx.fillStyle = b.fg;
      ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, 0, 0.5);
      ctx.restore();
    }
  }

  _paintDugouts(ctx, w, h) {
    for (const d of [{ x0: -20, x1: -9, color: '#c82032', trim: '#f7c948' }, { x0: 9, x1: 20, color: '#1858c8', trim: '#ffffff' }]) {
      const tl = this._w2c(d.x0, WORLD.halfH + 1.8, w, h), br = this._w2c(d.x1, WORLD.halfH + 3.4, w, h);
      ctx.fillStyle = 'rgba(20, 28, 40, 0.88)';
      ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      ctx.fillStyle = d.color;
      ctx.fillRect(tl.x, tl.y, br.x - tl.x, 4);
      ctx.strokeStyle = d.trim;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    }
  }

  _paintFloodlightPylons(ctx, w, h) {
    for (const [cx, cy] of [
      [-WORLD.halfW - 11.5, -WORLD.halfH - 10.5], [WORLD.halfW + 11.5, -WORLD.halfH - 10.5],
      [-WORLD.halfW - 11.5, WORLD.halfH + 9.2], [WORLD.halfW + 11.5, WORLD.halfH + 9.2],
    ]) {
      const pt = this._w2c(cx, cy, w, h);
      const glow = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 52);
      glow.addColorStop(0, 'rgba(255, 244, 202, 0.96)');
      glow.addColorStop(0.4, 'rgba(255, 214, 138, 0.4)');
      glow.addColorStop(1, 'rgba(255, 214, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
