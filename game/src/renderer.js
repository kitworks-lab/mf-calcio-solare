// Painterly 2.5D Broadcast Stadium & Match Renderer
import { WORLD, CLUBS, STAMINA, CANVAS_LOGICAL } from './config.js';
import { PitchArtwork } from './pitch-art.js';

export class MatchRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.pitchArt = new PitchArtwork();
    this.dpr = 1;
    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(CANVAS_LOGICAL.width * this.dpr);
    const h = Math.round(CANVAS_LOGICAL.height * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  render(engine) {
    const ctx = this.ctx, cam = engine.camera;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._drawCachedStadium(ctx, cam);
    this._drawCornerFlags(ctx, cam, engine.time);
    this._drawCrowdSection(ctx, cam, engine.crowd, ['north', 'west', 'east']);
    this._drawGoalInterior(ctx, cam, 'left');
    this._drawGoalInterior(ctx, cam, 'right');
    this._drawTacticalOverlays(ctx, cam, engine);
    this._drawParticles(ctx, cam, engine.particles);
    this._drawEntitiesDepthSorted(ctx, cam, engine);
    this._drawGoalNetAndFrame(ctx, cam, engine.leftNet, 'left');
    this._drawGoalNetAndFrame(ctx, cam, engine.rightNet, 'right');
    this._drawCrowdSection(ctx, cam, engine.crowd, ['south']);
    this._drawConfetti(ctx, cam, engine.crowd.confetti);
    this._drawAtmosphere(ctx, cam, engine);
    ctx.restore();
  }

  _drawCachedStadium(ctx, cam) {
    const cache = this.pitchArt.ensureCache();
    if (!cache) return;
    const hx = this.pitchArt.worldSpanX * 0.5, hy = this.pitchArt.worldSpanY * 0.5;
    const tl = cam.worldToScreen(-hx, -hy, 0), br = cam.worldToScreen(hx, hy, 0);
    ctx.drawImage(cache, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  }

  _drawCornerFlags(ctx, cam, time) {
    const corners = [
      [-WORLD.halfW, -WORLD.halfH, '#c82032', '#f7c948'], [WORLD.halfW, -WORLD.halfH, '#1858c8', '#ffffff'],
      [-WORLD.halfW, WORLD.halfH, '#c82032', '#f7c948'], [WORLD.halfW, WORLD.halfH, '#1858c8', '#ffffff'],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [cx, cy, color, trim] = corners[i];
      const base = cam.worldToScreen(cx, cy, 0), top = cam.worldToScreen(cx, cy, 2.2);
      const flutter = Math.sin(time * 5.2 + i * 1.7) * 3.5;
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + 12, top.y + 3 + flutter * 0.5); ctx.lineTo(top.x, top.y + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 1.1; ctx.stroke();
    }
  }

  _drawCrowdSection(ctx, cam, crowd, allowedStands) {
    const t = crowd.time, celeb = crowd.waveActive, scale = cam.zoom;
    for (const s of crowd.spectators) {
      if (!allowedStands.includes(s.stand)) continue;
      let jump = Math.sin(t * 2.6 + s.phase) * 0.14 * (0.5 + crowd.excitement);
      if (celeb) {
        const wave = Math.max(0, Math.sin(s.angle - crowd.waveTime * 3.6));
        jump = (0.55 + wave * 1.35 + Math.abs(Math.sin(t * 10.5 + s.phase)) * 0.72) * (s.team === crowd.celebratingTeam ? 1.85 : 1.05);
      }
      const pt = cam.worldToScreen(s.x, s.y, 0.85 + jump);
      if (pt.x < -20 || pt.x > CANVAS_LOGICAL.width + 20 || pt.y < -20 || pt.y > CANVAS_LOGICAL.height + 24) continue;
      const w = 6.2 * scale, h = 5.6 * scale;
      ctx.fillStyle = s.shirt; ctx.fillRect(pt.x - w * 0.5, pt.y - h * 0.32, w, h);
      ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(pt.x, pt.y - h * 0.66, 2.55 * scale, 0, Math.PI * 2); ctx.fill();
      if (s.hasScarf && (celeb || crowd.excitement > 0.55)) {
        const sway = Math.sin(t * 11.5 + s.phase) * 3.8 * scale;
        const sy = pt.y - h * (celeb ? 1.55 : 1.28), sw = (celeb ? 11.5 : 8.2) * scale;
        ctx.lineCap = 'round';
        ctx.strokeStyle = s.team === 'home' ? '#c82032' : '#1858c8';
        ctx.lineWidth = (celeb ? 3.2 : 2.1) * scale;
        ctx.beginPath(); ctx.moveTo(pt.x - sw * 0.5, sy + sway * 0.25); ctx.quadraticCurveTo(pt.x, sy - 2.6 * scale - sway * 0.3, pt.x + sw * 0.5, sy - sway * 0.25); ctx.stroke();
        ctx.strokeStyle = s.team === 'home' ? '#f7c948' : '#e0f2fe';
        ctx.lineWidth = (celeb ? 1.5 : 1.0) * scale;
        ctx.beginPath(); ctx.moveTo(pt.x - sw * 0.45, sy + sway * 0.2); ctx.quadraticCurveTo(pt.x, sy - 2.4 * scale - sway * 0.25, pt.x + sw * 0.45, sy - sway * 0.2); ctx.stroke();
      }
    }
  }

  _drawGoalInterior(ctx, cam, side) {
    const sign = side === 'right' ? 1 : -1;
    const gx = sign * WORLD.halfW, bx = sign * (WORLD.halfW + WORLD.goalDepth);
    const y0 = -WORLD.goalHalfMouth, y1 = WORLD.goalHalfMouth;
    const p0 = cam.worldToScreen(gx, y0, 0), p1 = cam.worldToScreen(bx, y0, 0);
    const p2 = cam.worldToScreen(bx, y1, 0), p3 = cam.worldToScreen(gx, y1, 0);
    ctx.fillStyle = 'rgba(10, 32, 18, 0.34)';
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath(); ctx.fill();

    const sp0 = cam.worldToScreen(gx + 2.6, y0 + 1.7, 0), sp1 = cam.worldToScreen(gx + 2.6, y1 + 1.7, 0);
    ctx.save();
    ctx.strokeStyle = 'rgba(8, 26, 14, 0.36)'; ctx.lineWidth = 4.6 * cam.zoom; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(sp0.x, sp0.y); ctx.lineTo(sp1.x, sp1.y); ctx.lineTo(p3.x, p3.y); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(222, 230, 236, 0.78)'; ctx.lineWidth = 2.3 * cam.zoom;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.stroke();
  }

  _drawGoalNetAndFrame(ctx, cam, net, side) {
    const sign = side === 'right' ? 1 : -1;
    const gx = sign * WORLD.halfW, y0 = -WORLD.goalHalfMouth, y1 = WORLD.goalHalfMouth, gh = WORLD.goalHeight;
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 251, 255, 0.72)'; ctx.lineWidth = 1.15 * cam.zoom;
    for (let r = 0; r < net.rows; r++) {
      ctx.beginPath();
      for (let c = 0; c < net.cols; c++) {
        const w = net.getBackPoint(c, r), s = cam.worldToScreen(w.x, w.y, w.z);
        if (c === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
    for (let c = 0; c < net.cols; c++) {
      ctx.beginPath();
      for (let r = 0; r < net.rows; r++) {
        const w = net.getBackPoint(c, r), s = cam.worldToScreen(w.x, w.y, w.z);
        if (r === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(248, 251, 255, 0.44)';
    for (let r = 0; r < net.rows - 1; r++) {
      for (let c = 0; c < net.cols - 1; c++) {
        const a = net.getBackPoint(c, r), b = net.getBackPoint(c + 1, r + 1);
        const sa = cam.worldToScreen(a.x, a.y, a.z), sb = cam.worldToScreen(b.x, b.y, b.z);
        ctx.beginPath(); ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(248, 251, 255, 0.6)';
    for (let c = 0; c < net.cols; c++) {
      const f = cam.worldToScreen(gx, y0 + (c / (net.cols - 1)) * WORLD.goalMouthW, gh);
      const bW = net.getBackPoint(c, net.rows - 1), b = cam.worldToScreen(bW.x, bW.y, bW.z);
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const col of [0, net.cols - 1]) {
      const ey = col === 0 ? y0 : y1;
      for (let r = 0; r < net.rows; r++) {
        const f = cam.worldToScreen(gx, ey, (r / (net.rows - 1)) * gh);
        const bW = net.getBackPoint(col, r), b = cam.worldToScreen(bW.x, bW.y, bW.z);
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    const tb0 = net.getBackPoint(0, net.rows - 1), tb1 = net.getBackPoint(net.cols - 1, net.rows - 1);
    const sTB0 = cam.worldToScreen(tb0.x, tb0.y, tb0.z), sTB1 = cam.worldToScreen(tb1.x, tb1.y, tb1.z);
    const sBB0 = cam.worldToScreen(sign * (WORLD.halfW + WORLD.goalDepth), y0, 0);
    const sBB1 = cam.worldToScreen(sign * (WORLD.halfW + WORLD.goalDepth), y1, 0);
    ctx.strokeStyle = 'rgba(228, 236, 242, 0.88)'; ctx.lineWidth = 2.2 * cam.zoom;
    ctx.beginPath(); ctx.moveTo(sBB0.x, sBB0.y); ctx.lineTo(sTB0.x, sTB0.y); ctx.lineTo(sTB1.x, sTB1.y); ctx.lineTo(sBB1.x, sBB1.y); ctx.stroke();

    const pb0 = cam.worldToScreen(gx, y0, 0), pt0 = cam.worldToScreen(gx, y0, gh);
    const pb1 = cam.worldToScreen(gx, y1, 0), pt1 = cam.worldToScreen(gx, y1, gh);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [style, lw] of [['rgba(14, 22, 32, 0.6)', 6.8], ['#ffffff', 4.4]]) {
      ctx.strokeStyle = style; ctx.lineWidth = lw * cam.zoom;
      ctx.beginPath(); ctx.moveTo(pb0.x, pb0.y); ctx.lineTo(pt0.x, pt0.y); ctx.lineTo(pt1.x, pt1.y); ctx.lineTo(pb1.x, pb1.y); ctx.stroke();
    }
    ctx.restore();
  }

  _drawTacticalOverlays(ctx, cam, engine) {
    if (engine.state === 'title' || engine.state === 'fulltime') return;
    const controlled = engine.getControlledPlayer(), ball = engine.ball, sc = cam.zoom;

    if (engine.teamPressActive && engine.activePresserId) {
      const presser = engine.players.find((p) => p.id === engine.activePresserId);
      if (presser) {
        const pPt = cam.worldToScreen(presser.x, presser.y, 0.05), bPt = cam.worldToScreen(ball.x, ball.y, 0.05);
        ctx.save();
        ctx.setLineDash([8 * sc, 5 * sc]); ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)'; ctx.lineWidth = 3.0 * sc;
        ctx.beginPath(); ctx.moveTo(pPt.x, pPt.y); ctx.lineTo(bPt.x, bPt.y); ctx.stroke();
        ctx.setLineDash([]);
        const mx = (pPt.x + bPt.x) * 0.5, my = (pPt.y + bPt.y) * 0.5;
        ctx.fillStyle = 'rgba(200, 32, 50, 0.9)'; ctx.fillRect(mx - 34 * sc, my - 9 * sc, 68 * sc, 16 * sc);
        ctx.fillStyle = '#fff9e6'; ctx.font = `800 ${Math.round(9.2 * sc)}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TEAM PRESS', mx, my - 0.5 * sc);
        ctx.restore();
      }
    }

    for (const p of engine.players) {
      if (p.team === 'home' && p.runBoostTimer > 0) {
        const s0 = cam.worldToScreen(p.x, p.y, 0.05), s1 = cam.worldToScreen(p.runTargetX, p.runTargetY, 0.05);
        ctx.save();
        ctx.setLineDash([7 * sc, 5 * sc]); ctx.strokeStyle = 'rgba(134, 239, 172, 0.84)'; ctx.lineWidth = 2.5 * sc;
        ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
        ctx.restore();
      }
    }

    if (engine.passPreviewTargetId && engine.state === 'playing') {
      const target = engine.players.find((p) => p.id === engine.passPreviewTargetId);
      if (target) {
        const tp = cam.worldToScreen(target.x, target.y, 0.05), r = 18.5 * sc, cy = tp.y - 16 * sc;
        ctx.save();
        ctx.setLineDash([6 * sc, 4 * sc]); ctx.strokeStyle = 'rgba(247, 201, 72, 0.92)'; ctx.lineWidth = 2.8 * sc;
        ctx.beginPath(); ctx.ellipse(tp.x, tp.y, r, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f7c948';
        ctx.beginPath(); ctx.moveTo(tp.x, cy + 7 * sc); ctx.lineTo(tp.x - 7 * sc, cy - 3 * sc); ctx.lineTo(tp.x + 7 * sc, cy - 3 * sc); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    for (const p of engine.players) {
      const isCtrl = controlled && p.id === controlled.id, isPresser = p.id === engine.activePresserId;
      const isSprinting = p.sprinting || Math.hypot(p.vx, p.vy) > 6.8 || p.runBoostTimer > 0 || p.exhausted;
      if (!isCtrl && !isPresser && (!isSprinting || p.role === 'GK')) continue;

      const sp = cam.worldToScreen(p.x, p.y, 0.04);
      const rx = (isCtrl ? 22.0 : 16.5) * sc, ry = rx * 0.65;
      const frac = Math.max(0, Math.min(1, p.stamina / STAMINA.max)), low = p.stamina < STAMINA.lowThreshold;
      const pulse = low ? 0.68 + 0.32 * Math.sin(engine.time * 14) : 1;

      ctx.save();
      ctx.strokeStyle = isCtrl ? 'rgba(11, 18, 30, 0.68)' : 'rgba(11, 18, 30, 0.42)';
      ctx.lineWidth = (isCtrl ? 5.6 : 3.4) * sc;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = low ? `rgba(239, 68, 68, ${pulse})` : frac < 0.55 ? '#f59e0b' : '#22c55e';
      ctx.lineWidth = (isCtrl ? 4.3 : 2.6) * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, rx, ry, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac); ctx.stroke();

      if (isCtrl && engine.state === 'playing') {
        const ang = Math.atan2(engine.aimDir.y, engine.aimDir.x);
        const ax = sp.x + Math.cos(ang) * (rx + 10 * sc), ay = sp.y + Math.sin(ang) * (ry + 7 * sc);
        ctx.fillStyle = '#f7c948';
        ctx.beginPath();
        ctx.moveTo(ax + Math.cos(ang) * 8 * sc, ay + Math.sin(ang) * 6 * sc);
        ctx.lineTo(ax + Math.cos(ang + 2.35) * 6.5 * sc, ay + Math.sin(ang + 2.35) * 5 * sc);
        ctx.lineTo(ax + Math.cos(ang - 2.35) * 6.5 * sc, ay + Math.sin(ang - 2.35) * 5 * sc);
        ctx.closePath(); ctx.fill();

        if (engine.activeCharge.type && engine.activeCharge.value > 0.03) {
          const ch = engine.activeCharge.value, isShot = engine.activeCharge.type === 'shot';
          const gaugeR = 34 * sc, span = Math.PI * 0.88, a0 = ang - span * 0.5;
          ctx.strokeStyle = 'rgba(11, 17, 28, 0.82)'; ctx.lineWidth = 8.5 * sc; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(sp.x, sp.y - 16 * sc, gaugeR, a0, a0 + span); ctx.stroke();

          const g = ctx.createLinearGradient(sp.x - gaugeR, sp.y - 36 * sc, sp.x + gaugeR, sp.y + 4 * sc);
          if (isShot) { g.addColorStop(0, '#f7c948'); g.addColorStop(0.55, '#f97316'); g.addColorStop(1, '#ef4444'); }
          else { g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#f7c948'); }
          ctx.strokeStyle = g; ctx.lineWidth = 6.2 * sc;
          ctx.beginPath(); ctx.arc(sp.x, sp.y - 16 * sc, gaugeR, a0, a0 + span * ch); ctx.stroke();

          const lw = 76 * sc, lh = 16 * sc, lx = sp.x - lw * 0.5, ly = sp.y + 24 * sc;
          ctx.fillStyle = 'rgba(11, 17, 28, 0.9)'; ctx.fillRect(lx, ly, lw, lh);
          ctx.strokeStyle = isShot ? '#f7c948' : '#38bdf8'; ctx.lineWidth = 1.4 * sc; ctx.strokeRect(lx, ly, lw, lh);
          ctx.fillStyle = '#fff9ea'; ctx.font = `900 ${Math.round(9.5 * sc)}px "Segoe UI", system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(isShot ? 'SHOT LOFT' : ch > 0.34 ? 'LOFT PASS' : 'PASS', sp.x, ly + lh * 0.52);
        }
      }
      ctx.restore();
    }
  }

  _drawParticles(ctx, cam, particles) {
    for (const pt of particles) {
      const sp = cam.worldToScreen(pt.x, pt.y, pt.z);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * 0.85;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, pt.size * 7 * cam.zoom, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawEntitiesDepthSorted(ctx, cam, engine) {
    this._drawBallShadowAndTrail(ctx, cam, engine.ball);
    const list = engine.players.map((p) => ({ kind: 'player', sortY: p.y, entity: p }));
    list.push({ kind: 'ball', sortY: engine.ball.y + (engine.ball.z > 1.3 ? 12 : 0.4), entity: engine.ball });
    list.sort((a, b) => a.sortY - b.sortY);
    for (const item of list) {
      if (item.kind === 'player') this._drawPlayer(ctx, cam, item.entity, engine);
      else this._drawBall(ctx, cam, item.entity);
    }
  }

  _drawPlayer(ctx, cam, p, engine) {
    const kit = CLUBS[p.team].kit, isGk = p.role === 'GK';
    const scale = cam.zoom, ps = scale * 1.25, speed = Math.hypot(p.vx, p.vy);
    const bounce = p.celebrateTimer > 0 ? Math.abs(Math.sin(p.stridePhase * 1.3)) * 0.62
      : speed > 0.8 ? Math.abs(Math.sin(p.stridePhase * 2)) * 0.14 : 0;
    const foot = cam.worldToScreen(p.x, p.y, 0), body = cam.worldToScreen(p.x, p.y, bounce);

    ctx.save();
    ctx.fillStyle = 'rgba(8, 18, 10, 0.45)';
    ctx.beginPath();
    ctx.ellipse(foot.x + 3.2 * scale, foot.y + 1.8 * scale, (p.diveTimer > 0 ? 22 : p.slideTimer > 0 ? 19 : 13.5) * ps * 0.88, 6.8 * ps * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.diveTimer > 0) {
      ctx.translate(body.x, body.y - 14 * ps); ctx.rotate((p.diveDirY >= 0 ? 1 : -1) * 1.22);
      this._drawPlayerBodyShape(ctx, p, kit, isGk, ps, 0, true, false);
      ctx.restore(); return;
    }
    if (p.slideTimer > 0) {
      ctx.translate(body.x, body.y - 8 * ps); ctx.rotate(p.slideDirX >= 0 ? -0.68 : 0.68);
      this._drawPlayerBodyShape(ctx, p, kit, isGk, ps, 0.8, false, false);
      ctx.restore(); return;
    }
    ctx.translate(body.x, body.y);
    this._drawPlayerBodyShape(ctx, p, kit, isGk, ps, speed > 0.7 ? Math.sin(p.stridePhase) : 0, false, p.celebrateTimer > 0);
    ctx.restore();

    if (p.id === engine.controlledId && engine.state === 'playing' && !engine.activeCharge.type) {
      ctx.save();
      ctx.font = `800 ${Math.round(10.5 * scale)}px "Segoe UI", system-ui, sans-serif`; ctx.textAlign = 'center';
      const tagW = 54 * scale;
      ctx.fillStyle = 'rgba(11, 17, 28, 0.82)'; ctx.fillRect(foot.x - tagW * 0.5, foot.y + 14 * scale, tagW, 14 * scale);
      ctx.fillStyle = '#fde68a'; ctx.fillText(p.short.toUpperCase(), foot.x, foot.y + 24 * scale);
      ctx.restore();
    }
  }

  _drawPlayerBodyShape(ctx, p, kit, isGk, ps, stride, isDiving, isCelebrating) {
    const legSwing = stride * 5.2 * ps;
    const kickExt = p.kickAnim > 0 ? Math.sin((p.kickAnim / 0.28) * Math.PI) * 6.8 * ps : 0;
    const ly = -2 * ps + legSwing * 0.35, ry = -2 * ps - legSwing * 0.35;
    const lx = -3.8 * ps - legSwing * 0.45, rx = 3.8 * ps + legSwing * 0.45 + kickExt * (Math.cos(p.facing) >= 0 ? 1 : -1);

    ctx.strokeStyle = isGk ? kit.gkSecondary : kit.socks; ctx.lineWidth = 3.6 * ps; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3.4 * ps, -10.2 * ps); ctx.lineTo(lx, ly); ctx.moveTo(3.4 * ps, -10.2 * ps); ctx.lineTo(rx, ry); ctx.stroke();

    ctx.fillStyle = '#151922';
    ctx.beginPath(); ctx.ellipse(lx, ly + 1.2 * ps, 3.3 * ps, 2.0 * ps, 0, 0, Math.PI * 2); ctx.ellipse(rx, ry + 1.2 * ps, 3.3 * ps, 2.0 * ps, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = isGk ? '#131d2a' : kit.shorts;
    ctx.beginPath(); ctx.roundRect(-7.4 * ps, -14.8 * ps, 14.8 * ps, 6.8 * ps, 2.4 * ps); ctx.fill();

    const armY = -22.5 * ps;
    ctx.strokeStyle = isGk ? kit.gkPrimary : p.skin; ctx.lineWidth = 3.4 * ps;
    ctx.beginPath();
    if (isDiving) { ctx.moveTo(-6.6 * ps, armY); ctx.lineTo(-10.8 * ps, -39.5 * ps); ctx.moveTo(6.6 * ps, armY); ctx.lineTo(10.8 * ps, -39.5 * ps); }
    else if (isCelebrating) { ctx.moveTo(-8.0 * ps, armY); ctx.lineTo(-14.2 * ps, -35.5 * ps); ctx.moveTo(8.0 * ps, armY); ctx.lineTo(14.2 * ps, -35.5 * ps); }
    else { ctx.moveTo(-8.4 * ps, armY); ctx.lineTo(-10.6 * ps, -14.5 * ps + legSwing * 0.45); ctx.moveTo(8.4 * ps, armY); ctx.lineTo(10.6 * ps, -14.5 * ps - legSwing * 0.45); }
    ctx.stroke();

    if (isGk) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.0 * ps;
      const gpts = isDiving ? [[-10.8 * ps, -40.5 * ps, 4.1 * ps], [10.8 * ps, -40.5 * ps, 4.1 * ps]]
        : [[-10.6 * ps, -14.0 * ps + legSwing * 0.45, 3.0 * ps], [10.6 * ps, -14.0 * ps - legSwing * 0.45, 3.0 * ps]];
      for (const [gx, gy, gr] of gpts) { ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }

    const jx = -8.6 * ps, jy = -26.8 * ps, jw = 17.2 * ps, jh = 13.6 * ps;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, 4.4 * ps); ctx.clip();
    ctx.fillStyle = isGk ? kit.gkPrimary : kit.primary; ctx.fillRect(jx, jy, jw, jh);
    if (!isGk && kit.pattern === 'stripes') {
      ctx.fillStyle = kit.secondary;
      const sw = jw / 5;
      ctx.fillRect(jx + sw * 0.95, jy, sw * 0.96, jh); ctx.fillRect(jx + sw * 3.08, jy, sw * 0.96, jh);
      ctx.fillStyle = '#7c121e'; ctx.fillRect(jx, jy, jw, 2.0 * ps);
    } else if (!isGk && kit.pattern === 'sash') {
      ctx.fillStyle = kit.secondary;
      ctx.beginPath(); ctx.moveTo(jx - 1, jy + 0.5); ctx.lineTo(jx + 6.0 * ps, jy); ctx.lineTo(jx + jw + 1, jy + jh - 0.5); ctx.lineTo(jx + jw - 6.0 * ps, jy + jh); ctx.closePath(); ctx.fill();
      ctx.fillRect(jx, jy, jw, 2.3 * ps);
    } else if (isGk) {
      ctx.fillStyle = kit.gkSecondary; ctx.fillRect(jx, jy + 2.6 * ps, jw, 3.0 * ps);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(12, 16, 24, 0.72)'; ctx.lineWidth = 1.45 * ps;
    ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, 4.4 * ps); ctx.stroke();

    ctx.font = `900 ${Math.round(9.4 * ps)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 2.8 * ps;
    ctx.strokeStyle = isGk ? 'rgba(8, 16, 28, 0.9)' : kit.numberStroke;
    ctx.strokeText(String(p.number), 0, jy + jh * 0.55);
    ctx.fillStyle = isGk ? '#ffffff' : kit.numberColor;
    ctx.fillText(String(p.number), 0, jy + jh * 0.55);

    const headY = -31.2 * ps, headR = 5.1 * ps;
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, headY - 0.85 * ps, headR * 0.97, Math.PI * 0.96, Math.PI * 2.04); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(14, 18, 26, 0.52)'; ctx.lineWidth = 1.1 * ps;
    ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.stroke();
  }

  _drawBallShadowAndTrail(ctx, cam, ball) {
    const scale = cam.zoom, alt = Math.max(0, ball.z - WORLD.ballRadius);
    const groundPt = cam.worldToScreen(ball.x, ball.y, 0);
    ctx.save();
    ctx.fillStyle = `rgba(6, 18, 10, ${Math.max(0.24, 0.54 - alt * 0.055)})`;
    ctx.beginPath(); ctx.ellipse(groundPt.x, groundPt.y + 1.8 * scale, (8.2 + alt * 1.65) * scale, (4.9 + alt * 0.95) * scale, 0, 0, Math.PI * 2); ctx.fill();

    if (alt > 0.65 && ball.trail.length > 2) {
      ctx.setLineDash([5 * scale, 4 * scale]); ctx.strokeStyle = 'rgba(10, 30, 18, 0.36)'; ctx.lineWidth = 2.0 * scale;
      ctx.beginPath();
      for (let i = 0; i < ball.trail.length; i++) {
        const gp = cam.worldToScreen(ball.trail[i].x, ball.trail[i].y, 0);
        if (i === 0) ctx.moveTo(gp.x, gp.y); else ctx.lineTo(gp.x, gp.y);
      }
      ctx.lineTo(groundPt.x, groundPt.y); ctx.stroke(); ctx.setLineDash([]);
    }

    if (ball.trail.length >= 2) {
      for (let i = 1; i < ball.trail.length; i++) {
        const prev = ball.trail[i - 1], curr = ball.trail[i], t = i / ball.trail.length;
        const p0 = cam.worldToScreen(prev.x, prev.y, prev.z), p1 = cam.worldToScreen(curr.x, curr.y, curr.z);
        const isShot = curr.isShot || ball.isShot;
        ctx.strokeStyle = isShot ? `rgba(255, 224, 112, ${t * 0.88})` : `rgba(255, 252, 236, ${t * 0.68})`;
        ctx.lineWidth = (2.2 + t * (isShot ? 9.8 : 5.8)) * scale; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      const last = ball.trail[ball.trail.length - 1];
      const lp = cam.worldToScreen(last.x, last.y, last.z), bp = cam.worldToScreen(ball.x, ball.y, ball.z);
      ctx.strokeStyle = ball.isShot ? 'rgba(255, 244, 180, 0.92)' : 'rgba(255, 255, 248, 0.78)';
      ctx.lineWidth = (ball.isShot ? 10.2 : 6.2) * scale;
      ctx.beginPath(); ctx.moveTo(lp.x, lp.y); ctx.lineTo(bp.x, bp.y); ctx.stroke();
    }
    ctx.restore();
  }

  _drawBall(ctx, cam, ball) {
    const scale = cam.zoom, alt = Math.max(0, ball.z - WORLD.ballRadius);
    const pt = cam.worldToScreen(ball.x, ball.y, ball.z);
    const r = (8.15 + Math.min(3.1, alt * 0.62)) * scale;
    ctx.save();
    ctx.translate(pt.x, pt.y);

    if (alt > 0.6 || Math.hypot(ball.vx, ball.vy) > 15) {
      const halo = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 2.3);
      halo.addColorStop(0, 'rgba(255, 244, 192, 0.52)'); halo.addColorStop(1, 'rgba(255, 244, 192, 0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, r * 2.3, 0, Math.PI * 2); ctx.fill();
    }

    const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.68, '#f1f5f9'); grad.addColorStop(1, '#aebac8');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    const rot = ball.rollAngle * 0.55, cx = Math.cos(rot) * r * 0.16, cy = Math.sin(rot) * r * 0.16;
    ctx.strokeStyle = 'rgba(30, 38, 50, 0.45)'; ctx.lineWidth = 1.0 * scale;
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
    }
    ctx.fillStyle = '#11161f';
    this._drawPentagon(ctx, cx, cy, r * 0.38, rot);
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      this._drawPentagon(ctx, Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.33, a);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 250, 224, 0.85)'; ctx.lineWidth = 1.5 * scale;
    ctx.beginPath(); ctx.arc(0, 0, r - 1.2 * scale, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
    ctx.strokeStyle = '#0e141c'; ctx.lineWidth = 1.75 * scale;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  _drawPentagon(ctx, cx, cy, radius, angle) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = angle + (i * Math.PI * 2) / 5, x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  }

  _drawConfetti(ctx, cam, confetti) {
    for (const c of confetti) {
      const pt = cam.worldToScreen(c.x, c.y, c.z);
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life / 0.8) * 0.96; ctx.fillStyle = c.color;
      const w = c.size * 10.5 * cam.zoom, h = c.size * 5.0 * cam.zoom;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  _drawAtmosphere(ctx, cam, engine) {
    const w = CANVAS_LOGICAL.width, h = CANVAS_LOGICAL.height;
    const sunGrad = ctx.createLinearGradient(0, 0, w, h);
    const tw = engine.state === 'fulltime' ? 0.24 : Math.min(0.14, (engine.matchElapsed / 5400) * 0.14);
    sunGrad.addColorStop(0, `rgba(255, 212, 128, ${0.15 - tw * 0.3})`);
    sunGrad.addColorStop(0.5, 'rgba(255, 224, 170, 0.02)');
    sunGrad.addColorStop(1, `rgba(18, 30, 56, ${0.1 + tw})`);
    ctx.fillStyle = sunGrad; ctx.fillRect(0, 0, w, h);

    const sweep = engine.crowd.floodSweep, isGoal = engine.state === 'goal';
    const goalNetPt = cam.worldToScreen(WORLD.halfW + 1.5, -1.5, 1.5);
    const beamAlpha = 0.085 + sweep * 0.135, sway = Math.sin(engine.time * 4.5) * 65 * sweep;
    const cones = isGoal ? [
      { ox: 0, oy: 0, tx: goalNetPt.x - 40, ty: goalNetPt.y }, { ox: w, oy: 0, tx: goalNetPt.x + 20, ty: goalNetPt.y + 10 },
      { ox: w, oy: h, tx: goalNetPt.x + 10, ty: goalNetPt.y - 25 }, { ox: 0, oy: h, tx: goalNetPt.x - 160, ty: goalNetPt.y + 30 },
    ] : [
      { ox: 0, oy: 0, tx: w * 0.38 + sway, ty: h * 0.44 }, { ox: w, oy: 0, tx: w * 0.64 - sway, ty: h * 0.44 },
      { ox: 0, oy: h, tx: w * 0.34 - sway * 0.6, ty: h * 0.56 }, { ox: w, oy: h, tx: w * 0.68 + sway * 0.6, ty: h * 0.54 },
    ];

    ctx.save();
    for (const c of cones) {
      const grad = ctx.createRadialGradient(c.ox, c.oy, 10, c.tx, c.ty, isGoal ? 520 : 440);
      grad.addColorStop(0, `rgba(255, 242, 194, ${beamAlpha * 1.55})`);
      grad.addColorStop(0.55, `rgba(255, 220, 138, ${beamAlpha * 0.55})`);
      grad.addColorStop(1, 'rgba(255, 220, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(c.ox, c.oy); ctx.lineTo(c.tx - 115, c.ty + 95); ctx.lineTo(c.tx + 115, c.ty - 95); ctx.closePath(); ctx.fill();
    }
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.38, w * 0.5, h * 0.5, w * 0.66);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)'); vig.addColorStop(1, 'rgba(12, 10, 18, 0.34)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
