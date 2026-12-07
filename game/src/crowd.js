// Stadium Crowd System: Dense 4-Stand Spectators, Celebration Waves, Scarves & Confetti

import { WORLD } from './config.js';
import { createRng } from './rng.js';

export class CrowdSystem {
  constructor(seed = 80421) {
    this.rng = createRng(seed);
    this.spectators = [];
    this.confetti = [];
    this.excitement = 0.15;
    this.waveTime = 0;
    this.waveActive = false;
    this.celebratingTeam = null;
    this.floodSweep = 0;
    this.time = 0;
    this._populateStands();
  }

  _populateStands() {
    const homePal = ['#c82032', '#f7c948', '#a61828', '#ffe184', '#1d2d44', '#e03142'];
    const awayPal = ['#f8fafc', '#1858c8', '#2f6fe0', '#dbeafe', '#263954'];
    const neutPal = ['#e9dfd0', '#c9a97c', '#6c7a89', '#d8b48c', '#3c4a5c', '#b7684b'];
    const skins = ['#f0cdb0', '#e3b896', '#d39f77', '#ba835a', '#f4d9c4'];

    const addSection = (xMin, xMax, yMin, yMax, yCount, xCount, stand, bias) => {
      for (let iy = 0; iy < yCount; iy++) {
        for (let ix = 0; ix < xCount; ix++) {
          const tx = (ix + 0.25 + this.rng.next() * 0.5) / xCount;
          const ty = (iy + 0.25 + this.rng.next() * 0.5) / yCount;
          const x = xMin + (xMax - xMin) * tx;
          const y = yMin + (yMax - yMin) * ty;
          const roll = this.rng.next();
          let team = 'neutral';
          let shirt = this.rng.pick(neutPal);
          if (bias === 'home' && roll < 0.78) {
            team = 'home';
            shirt = this.rng.pick(homePal);
          } else if (bias === 'away' && roll < 0.72) {
            team = 'away';
            shirt = this.rng.pick(awayPal);
          } else if (bias === 'eastMix') {
            if (roll < 0.52) { team = 'home'; shirt = this.rng.pick(homePal); }
            else if (roll < 0.84) { team = 'away'; shirt = this.rng.pick(awayPal); }
          } else if (bias === 'mixed') {
            if (roll < 0.5) { team = 'home'; shirt = this.rng.pick(homePal); }
            else if (roll < 0.78) { team = 'away'; shirt = this.rng.pick(awayPal); }
          }
          this.spectators.push({
            x, y, stand, team, shirt,
            skin: this.rng.pick(skins),
            hasScarf: team !== 'neutral' && this.rng.chance(0.54),
            phase: this.rng.range(0, Math.PI * 2),
            angle: Math.atan2(y, x),
          });
        }
      }
    };

    // North main grandstand (4 packed tiers across top)
    addSection(-63, 63, -WORLD.halfH - 12.2, -WORLD.halfH - 4.0, 4, 72, 'north', 'mixed');
    // South foreground terrace (3 packed rows across bottom)
    addSection(-63, 63, WORLD.halfH + 4.0, WORLD.halfH + 10.6, 3, 68, 'south', 'mixed');
    // West Curva Solare behind left goal (34 seats along Y x 5 deep tiers in X)
    addSection(-WORLD.halfW - 14.5, -WORLD.halfW - 5.2, -33, 33, 34, 5, 'west', 'home');
    // East Curva behind right goal (34 seats along Y x 5 deep tiers in X)
    addSection(WORLD.halfW + 5.2, WORLD.halfW + 14.5, -33, 33, 34, 5, 'east', 'eastMix');
  }

  triggerGoalCelebration(team) {
    this.celebratingTeam = team;
    this.excitement = 1.0;
    this.waveActive = true;
    this.waveTime = 0;
    this.floodSweep = 1.0;

    const colors = team === 'home'
      ? ['#c82032', '#f7c948', '#fff8e2', '#ef4444', '#fbbf24']
      : ['#1858c8', '#ffffff', '#60a5fa', '#e0f2fe', '#f7c948'];

    const focusX = team === 'home' ? WORLD.halfW - 2 : -WORLD.halfW + 2;
    for (let i = 0; i < 155; i++) {
      const inBoxOrStand = i < 115;
      const sx = inBoxOrStand
        ? focusX + this.rng.range(-20, 15)
        : this.rng.range(-50, 50);
      const sy = inBoxOrStand
        ? this.rng.range(-30, 30)
        : this.rng.chance(0.6)
          ? -WORLD.halfH - this.rng.range(3, 9)
          : WORLD.halfH + this.rng.range(3, 8);

      this.confetti.push({
        x: sx, y: sy, z: this.rng.range(3.5, 16),
        vx: this.rng.range(-6.5, 6.5), vy: this.rng.range(-4.5, 4.5),
        vz: this.rng.range(2.8, 10.2), rot: this.rng.range(0, Math.PI * 2),
        vrot: this.rng.range(-9, 9), size: this.rng.range(0.62, 1.25),
        color: this.rng.pick(colors), life: this.rng.range(2.8, 4.8), maxLife: 4.8,
      });
    }
  }

  pulseExcitement(amount = 0.45) {
    this.excitement = Math.min(1, Math.max(this.excitement, amount));
  }

  step(dt) {
    this.time += dt;
    this.excitement = Math.max(0.14, this.excitement - dt * 0.22);
    if (this.waveActive) {
      this.waveTime += dt;
      if (this.waveTime > 4.2) {
        this.waveActive = false;
        this.celebratingTeam = null;
      }
    }
    if (this.floodSweep > 0) this.floodSweep = Math.max(0, this.floodSweep - dt * 0.26);

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0) { this.confetti.splice(i, 1); continue; }
      c.vz -= 6.5 * dt;
      c.vx += Math.sin(this.time * 4 + c.rot) * 2.2 * dt;
      c.vy += Math.cos(this.time * 3 + c.rot) * 1.4 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z = Math.max(0.1, c.z + c.vz * dt);
      c.rot += c.vrot * dt;
      if (c.z <= 0.12) { c.vx *= 0.86; c.vy *= 0.86; c.vz = 0; }
    }
  }
}
