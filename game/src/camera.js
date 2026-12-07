// Broadcast Stadium Camera: Wide Tactical Pitch Framing, Goal Zoom & Impact Shake

import { WORLD, CANVAS_LOGICAL } from './config.js';

export class BroadcastCamera {
  constructor() {
    this.width = CANVAS_LOGICAL.width;
    this.height = CANVAS_LOGICAL.height;
    this.x = 0;
    this.y = 0;
    this.zoom = 1.0;
    this.targetX = 0;
    this.targetY = 0;
    this.targetZoom = 1.0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.baseScaleX = 9.75;
    this.baseScaleY = 8.45;
    this.zScale = 11.4;
    this.centerYOffset = 8;
  }

  addShake(intensity) {
    this.shake = Math.min(1.0, this.shake + intensity);
  }

  setImmediate(x = 0, y = 0, zoom = 1.0) {
    this.x = this.targetX = x;
    this.y = this.targetY = y;
    this.zoom = this.targetZoom = zoom;
    this.shake = this.shakeX = this.shakeY = 0;
  }

  update(ball, state, dt) {
    if (state === 'goal') {
      this.targetX = ball.x > 0 ? 18.5 : -18.5;
      this.targetY = Math.max(-6, Math.min(6, ball.y * 0.35));
      this.targetZoom = 1.18;
    } else if (state === 'fulltime' || state === 'title') {
      this.targetX = 0;
      this.targetY = 0;
      this.targetZoom = 1.0;
    } else {
      this.targetX = Math.max(-7.5, Math.min(7.5, ball.x * 0.14 + ball.vx * 0.035));
      this.targetY = Math.max(-3.2, Math.min(3.2, ball.y * 0.1));
      this.targetZoom = 1.015;
    }

    const smooth = 1 - Math.exp(-4.6 * dt);
    this.x += (this.targetX - this.x) * smooth;
    this.y += (this.targetY - this.y) * smooth;
    this.zoom += (this.targetZoom - this.zoom) * smooth;

    if (this.shake > 0.001) {
      this.shake = Math.max(0, this.shake - dt * 2.8);
      const amp = this.shake * 10;
      this.shakeX = Math.sin(this.shake * 67.3) * amp;
      this.shakeY = Math.cos(this.shake * 89.1) * amp * 0.7;
    } else {
      this.shakeX = this.shakeY = 0;
    }
  }

  worldToScreen(wx, wy, wz = 0) {
    return {
      x: this.width * 0.5 + (wx - this.x) * this.baseScaleX * this.zoom + this.shakeX,
      y: this.height * 0.5 + this.centerYOffset + (wy - this.y) * this.baseScaleY * this.zoom - wz * this.zScale * this.zoom + this.shakeY,
    };
  }

  screenToWorld(sx, sy) {
    const wx = (sx - this.width * 0.5 - this.shakeX) / (this.baseScaleX * this.zoom) + this.x;
    const wy = (sy - this.height * 0.5 - this.centerYOffset - this.shakeY) / (this.baseScaleY * this.zoom) + this.y;
    return {
      x: Math.max(-WORLD.halfW - 6, Math.min(WORLD.halfW + 6, wx)),
      y: Math.max(-WORLD.halfH - 6, Math.min(WORLD.halfH + 6, wy)),
    };
  }
}
