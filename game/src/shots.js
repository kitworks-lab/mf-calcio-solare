// Deterministic Screenshot Scene Director & Debug Hooks
import { WORLD } from './config.js';
import { resetBall } from './ball.js';

function placePlayer(engine, id, x, y, facing, ex = {}) {
  const p = engine.players.find((pl) => pl.id === id);
  if (!p) return null;
  p.x = x; p.y = y; p.facing = facing;
  p.vx = ex.vx ?? 0; p.vy = ex.vy ?? 0;
  p.stamina = ex.stamina ?? 82;
  p.sprinting = Boolean(ex.sprinting);
  p.exhausted = p.stamina < 25;
  p.stridePhase = ex.stridePhase ?? 0.9;
  p.kickAnim = ex.kickAnim ?? 0;
  p.diveTimer = ex.diveTimer ?? 0;
  p.diveDirY = ex.diveDirY ?? 0;
  p.celebrateTimer = ex.celebrateTimer ?? 0;
  p.runBoostTimer = ex.runBoostTimer ?? 0;
  p.runTargetX = ex.runTargetX ?? x;
  p.runTargetY = ex.runTargetY ?? y;
  return p;
}

export function applyShotPreset(engine, shotName) {
  engine.paused = false;
  engine.leftNet.reset();
  engine.rightNet.reset();
  engine.particles.length = 0;
  engine.crowd.confetti.length = 0;
  engine.crowd.waveActive = false;
  engine.crowd.celebratingTeam = null;
  engine.crowd.floodSweep = 0;
  engine.crowd.excitement = 0.24;
  engine.teamPressActive = false;
  engine.activePresserId = null;
  engine.passPreviewTargetId = null;
  engine.activeCharge = { type: null, value: 0 };

  if (shotName === 'cover') {
    Object.assign(engine, {
      state: 'playing', half: 2, matchElapsed: 64 * 60 + 18, score: { home: 1, away: 1 },
      formationId: 'balanced', controlledId: 'home_10', aimDir: { x: 0.92, y: -0.39 },
      passPreviewTargetId: 'home_9', time: 12.4,
    });
    placePlayer(engine, 'home_1', -46.5, 0.5, 0, { stamina: 96, stridePhase: 0.2 });
    placePlayer(engine, 'home_4', -21.0, 2.5, 0.08, { vx: 5, stamina: 88, stridePhase: 1.1 });
    placePlayer(engine, 'home_7', 3.5, -17.5, 0.14, { vx: 9.2, vy: 1.5, stamina: 66, sprinting: true, stridePhase: 2.1, runBoostTimer: 1.6, runTargetX: 24.5, runTargetY: -13.5 });
    placePlayer(engine, 'home_10', -2.5, 11.5, -0.4, { vx: 6.4, vy: -2.4, stamina: 82, stridePhase: 0.6, kickAnim: 0.16 });
    placePlayer(engine, 'home_9', 19.5, -2.5, 0.1, { vx: 8.2, vy: -0.8, stamina: 48, sprinting: true, stridePhase: 1.8 });
    placePlayer(engine, 'away_1', 46.8, -0.8, Math.PI, { stamina: 95, stridePhase: 0.3 });
    placePlayer(engine, 'away_3', 27.5, -1.5, Math.PI - 0.1, { vx: -4.5, stamina: 76, stridePhase: 1.4 });
    placePlayer(engine, 'away_6', 11.5, -14.5, Math.PI + 0.25, { vx: -7.2, stamina: 54, sprinting: true, stridePhase: 2.4 });
    placePlayer(engine, 'away_8', 8.0, 12.5, Math.PI - 0.35, { vx: -6.8, stamina: 38, sprinting: true, stridePhase: 0.9 });
    placePlayer(engine, 'away_11', -11.5, -4.5, Math.PI, { vx: -3.2, stamina: 78, stridePhase: 2.9 });

    resetBall(engine.ball, 7.8, 5.1, 0.68);
    Object.assign(engine.ball, { vx: 23.5, vy: -9.4, vz: 1.4, isShot: false, passActive: true, lastTouchTeam: 'home', lastTouchPlayerId: 'home_10', trail: [] });
    for (let i = 0; i < 13; i++) {
      const f = i / 12;
      engine.ball.trail.push({ x: -0.8 + 8.6 * f, y: 10.6 - 5.5 * f, z: 0.44 + Math.sin(f * Math.PI) * 0.4, speed: 24, isShot: false });
    }
    engine.camera.setImmediate(0, 0, 1.0);
    return true;
  }

  if (shotName === 'rising') {
    Object.assign(engine, {
      state: 'playing', half: 2, matchElapsed: 77 * 60 + 42, score: { home: 1, away: 1 },
      formationId: 'highPress', controlledId: 'home_9', aimDir: { x: 0.94, y: -0.34 },
      activeCharge: { type: 'shot', value: 0.88 }, teamPressActive: true, activePresserId: 'home_7', time: 26.8,
    });
    engine.crowd.excitement = 0.78;
    placePlayer(engine, 'home_1', -45.0, 0.5, 0, { stamina: 94 });
    placePlayer(engine, 'home_4', -2.0, 4.0, 0, { vx: 5, stamina: 79, stridePhase: 1.2 });
    placePlayer(engine, 'home_7', 16.5, -14.5, 0.25, { vx: 9.5, stamina: 44, sprinting: true, stridePhase: 2.3 });
    placePlayer(engine, 'home_10', 14.0, 14.5, -0.3, { vx: 7.5, stamina: 71, sprinting: true, stridePhase: 0.8 });
    placePlayer(engine, 'home_9', 24.8, 4.4, -0.34, { vx: 4.5, vy: -2.2, stamina: 21, stridePhase: 1.5, kickAnim: 0.21 });
    placePlayer(engine, 'away_1', 49.1, -2.0, Math.PI, { stamina: 88, diveTimer: 0.34, diveDirY: -1 });
    placePlayer(engine, 'away_3', 32.5, 2.5, -0.45, { vx: 6.5, vy: -3, stamina: 54, sprinting: true, stridePhase: 2.0 });
    placePlayer(engine, 'away_6', 25.5, -10.5, 0.2, { vx: 7.2, stamina: 62, sprinting: true, stridePhase: 0.5 });
    placePlayer(engine, 'away_8', 17.5, 14.0, -0.25, { vx: 5, stamina: 58, stridePhase: 1.7 });
    placePlayer(engine, 'away_11', 2.5, -3.5, 0.1, { vx: 3, stamina: 75, stridePhase: 2.8 });

    resetBall(engine.ball, 42.6, -2.5, 3.65);
    Object.assign(engine.ball, { vx: 34.0, vy: -8.5, vz: 3.2, spinZ: -4.2, isShot: true, shotTeam: 'home', lastTouchTeam: 'home', lastTouchPlayerId: 'home_9', trail: [] });
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      engine.ball.trail.push({
        x: 26.5 + 16.1 * t, y: 3.8 - 6.3 * t + Math.sin(t * Math.PI) * 2.5,
        z: 0.48 + Math.pow(t, 0.8) * 3.17, speed: 36, isShot: true,
      });
    }
    engine.camera.setImmediate(17.5, -0.6, 1.18);
    return true;
  }

  if (shotName === 'goal') {
    const g3 = { team: 'home', clubName: 'SOLARE SC', scorerName: 'V. Rossi', scorerShort: 'Rossi', number: 9, minute: 78, half: 2 };
    Object.assign(engine, {
      state: 'goal', half: 2, matchElapsed: 78 * 60 + 4, score: { home: 2, away: 1 },
      formationId: 'highPress', controlledId: 'home_9', time: 29.2, lastGoal: g3,
      goals: [
        { team: 'home', clubName: 'SOLARE SC', scorerName: 'V. Rossi', scorerShort: 'Rossi', number: 9, minute: 22, half: 1 },
        { team: 'away', clubName: 'MISTRAL FC', scorerName: 'I. Kovac', scorerShort: 'Kovac', number: 3, minute: 53, half: 2 },
        g3,
      ],
    });
    placePlayer(engine, 'home_1', -38.0, 0, 0, { celebrateTimer: 2.2, stridePhase: 1.1 });
    placePlayer(engine, 'home_4', 8.5, 4.0, 0, { celebrateTimer: 2.2, stridePhase: 1.9 });
    placePlayer(engine, 'home_7', 33.5, -11.5, 0.35, { celebrateTimer: 2.4, stridePhase: 0.7 });
    placePlayer(engine, 'home_10', 31.5, 11.5, -0.35, { celebrateTimer: 2.4, stridePhase: 1.4 });
    placePlayer(engine, 'home_9', 38.2, -3.2, -0.1, { celebrateTimer: 2.6, stridePhase: 2.2 });
    placePlayer(engine, 'away_1', 49.4, 1.8, Math.PI, { diveTimer: 0.16, diveDirY: -1 });
    placePlayer(engine, 'away_3', 39.5, 5.8, 0.2, { stridePhase: 0.4 });
    placePlayer(engine, 'away_6', 25.0, -8.5, 0.1, { stridePhase: 1.0 });
    placePlayer(engine, 'away_8', 22.0, 9.0, -0.2, { stridePhase: 2.1 });
    placePlayer(engine, 'away_11', 2.0, -2.0, 0, { stridePhase: 0.3 });

    resetBall(engine.ball, WORLD.halfW + 3.45, -2.1, 2.05);
    Object.assign(engine.ball, { inGoal: 'right', isShot: true, trail: [] });
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      engine.ball.trail.push({ x: 46.5 + (WORLD.halfW + 3.45 - 46.5) * t, y: -1.2 - 0.9 * t, z: 2.65 - 0.6 * t, speed: 34, isShot: true });
    }
    engine.rightNet.applyImpact(-2.1, 2.05, 42, -4, 4);
    engine.rightNet.applyImpact(-1.7, 2.15, 30, -2, 2);
    engine.crowd.triggerGoalCelebration('home');
    engine.crowd.step(0.35);
    engine.camera.setImmediate(20.5, -0.8, 1.22);
    return true;
  }

  if (shotName === 'fulltime') {
    const goals = [
      { team: 'home', clubName: 'SOLARE SC', scorerName: 'V. Rossi', scorerShort: 'Rossi', number: 9, minute: 22, half: 1 },
      { team: 'away', clubName: 'MISTRAL FC', scorerName: 'I. Kovac', scorerShort: 'Kovac', number: 3, minute: 39, half: 1 },
      { team: 'away', clubName: 'MISTRAL FC', scorerName: 'T. Laurent', scorerShort: 'Laurent', number: 6, minute: 61, half: 2 },
      { team: 'home', clubName: 'SOLARE SC', scorerName: 'V. Rossi', scorerShort: 'Rossi', number: 9, minute: 78, half: 2 },
      { team: 'home', clubName: 'SOLARE SC', scorerName: 'A. De Luca', scorerShort: 'De Luca', number: 10, minute: 86, half: 2 },
    ];
    Object.assign(engine, {
      state: 'fulltime', half: 2, matchElapsed: 5400, score: { home: 3, away: 2 },
      formationId: 'balanced', time: 42.0, goals, lastGoal: goals[goals.length - 1],
      stats: {
        possessionTicks: { home: 57, away: 43 }, shots: { home: 9, away: 6 }, shotsOnTarget: { home: 6, away: 4 },
        passesAttempted: { home: 36, away: 32 }, passesCompleted: { home: 31, away: 25 },
        staminaSum: { home: 8400, away: 7100 }, staminaCount: { home: 100, away: 100 },
      },
    });
    for (const [id, x, y, f, ex] of [
      ['home_1', -42, 0, 0, { celebrateTimer: 1 }], ['home_4', -14, -7, 0.2, { celebrateTimer: 1 }],
      ['home_7', -5, -16, 0.3, { celebrateTimer: 1 }], ['home_10', 8, 10, -0.3, { celebrateTimer: 1 }],
      ['home_9', 14, -4, 0, { celebrateTimer: 1 }], ['away_1', 43, 0, Math.PI, {}],
      ['away_3', 24, 5, Math.PI, {}], ['away_6', 16, -13, Math.PI, {}],
      ['away_8', 2, 14, Math.PI, {}], ['away_11', -8, 6, Math.PI, {}],
    ]) placePlayer(engine, id, x, y, f, ex);
    resetBall(engine.ball, 0, 0);
    engine.camera.setImmediate(0, 0, 1.0);
    return true;
  }
  return false;
}

export function createDebugBridge(engine, syncHud, renderFrame) {
  return {
    getState: () => engine.getSnapshot(),
    startMatch(options = {}) { engine.startMatch(options); syncHud(); renderFrame(); return engine.getSnapshot(); },
    triggerGoal(team = 'home') { engine.triggerGoal(team); syncHud(); renderFrame(); return engine.getSnapshot(); },
    finishMatch() { engine.finishMatch(); syncHud(); renderFrame(); return engine.getSnapshot(); },
    stepFrames(count = 1, dt = 1 / 60) {
      for (let i = 0; i < count; i++) engine.step(dt);
      syncHud(); renderFrame(); return engine.getSnapshot();
    },
    applyShot(shotName) { const ok = applyShotPreset(engine, shotName); syncHud(); renderFrame(); return ok; },
  };
}
