import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { WORLD, STAMINA, PHYSICS } from '../game/src/config.js';
import { createBall, kickBall, stepBall } from '../game/src/ball.js';
import { createSquads, movePlayerWithPhysics } from '../game/src/players.js';
import { findBestPassTarget, getFormationAnchor } from '../game/src/tactics.js';
import { MatchEngine } from '../game/src/match.js';
import { applyShotPreset } from '../game/src/shots.js';

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

test('3D ball rising curled shot lifts in Z, curves with Magnus spin, and detects goal-line crossing', () => {
  const ball = createBall();
  const shooter = { id: 'home_9', team: 'home', x: 34, y: 1.5, shot: 0.98 };
  const res = kickBall(ball, shooter, 1, -0.06, 0.72, -3.5, 0);

  assert.ok(res.speed > 30, 'charged shot should have high speed');
  assert.ok(res.loftVz > 6, 'charged shot should lift vertically');

  let maxZ = ball.z;
  let scoredTeam = null;
  let netImpacted = false;

  for (let i = 0; i < 120; i++) {
    const ev = stepBall(ball, PHYSICS.fixedDt);
    if (ball.z > maxZ) maxZ = ball.z;
    if (ev.goalScored) scoredTeam = ev.goalScored;
    if (ev.netHit) netImpacted = true;
    if (scoredTeam && netImpacted) break;
  }

  assert.ok(maxZ > 1.35, `expected ball to rise significantly, got maxZ=${maxZ.toFixed(2)}`);
  assert.equal(scoredTeam, 'home', 'shot into right goal must award goal to home');
  assert.equal(ball.inGoal, 'right');
});

test('Stamina drains while sprinting, triggers tired speed penalty below 25%, and recovers when jogging/idle', () => {
  const [gk, defender] = createSquads();
  assert.equal(gk.role, 'GK');
  const p = defender;
  p.x = 0;
  p.y = 0;
  p.stamina = STAMINA.max;

  // Sprint for 3.6 seconds -> should drop below lowThreshold (25)
  for (let i = 0; i < 220; i++) {
    movePlayerWithPhysics(p, p.pace * 1.4, 0, true, PHYSICS.fixedDt);
  }
  assert.ok(p.stamina < STAMINA.lowThreshold, `expected stamina < 25 after prolonged sprint, got ${p.stamina}`);
  assert.equal(p.exhausted, true);

  // Measure tired top speed vs fresh sprint speed
  const tiredSpeed = Math.hypot(p.vx, p.vy);
  assert.ok(tiredSpeed <= p.pace * STAMINA.tiredSpeedScale + 0.5, 'exhausted player speed should be capped');

  // Recover while standing idle for 2 seconds
  const lowStamina = p.stamina;
  for (let i = 0; i < 120; i++) {
    movePlayerWithPhysics(p, 0, 0, false, PHYSICS.fixedDt);
  }
  assert.ok(p.stamina > lowStamina + 20, 'stamina should recover noticeably while idle');
});

test('Tactics formation anchors shift cleanly and pass target selection picks aligned open teammate', () => {
  const players = createSquads();
  const homeMid = players.find((p) => p.id === 'home_10');
  const homeFwd = players.find((p) => p.id === 'home_9');
  const homeLeft = players.find((p) => p.id === 'home_7');

  const anchorAttack = getFormationAnchor(homeFwd, 'highPress', true, 15, 0);
  const anchorDefend = getFormationAnchor(homeFwd, 'counter', false, -15, 0);
  assert.ok(anchorAttack.x > anchorDefend.x + 15, 'highPress attack anchor must sit far higher than counter defend anchor');

  homeMid.x = 0;
  homeMid.y = 8;
  homeFwd.x = 18;
  homeFwd.y = 2;
  homeLeft.x = 4;
  homeLeft.y = -20;

  // Aim toward homeFwd
  const chosen = findBestPassTarget(homeMid, players, 18, -6);
  assert.equal(chosen?.id, 'home_9', 'pass targeting should select the forward along the aim vector');
});

test('Full MatchEngine progression: title -> kickoff -> playing -> goal -> halftime -> fulltime', () => {
  const engine = new MatchEngine({ seed: 42, matchLength: '2m', difficulty: 'derby' });
  assert.equal(engine.state, 'title');

  engine.startMatch({ matchLength: '2m', difficulty: 'derby' });
  assert.equal(engine.state, 'kickoff');

  // Step past kickoff countdown
  for (let i = 0; i < 70; i++) engine.step(PHYSICS.fixedDt);
  assert.equal(engine.state, 'playing');

  // Trigger a home goal and verify state, score, crowd celebration, and return to kickoff
  engine.triggerGoal('home');
  assert.equal(engine.state, 'goal');
  assert.equal(engine.score.home, 1);
  assert.equal(engine.goals.length, 1);
  assert.equal(engine.crowd.waveActive, true);

  for (let i = 0; i < 180; i++) engine.step(PHYSICS.fixedDt);
  assert.ok(engine.state === 'kickoff' || engine.state === 'playing');

  // Fast-forward to halftime (virtual clock 45:00 = 2700s)
  engine.state = 'playing';
  engine.half = 1;
  engine.matchElapsed = 2698;
  for (let i = 0; i < 20; i++) engine.step(PHYSICS.fixedDt);
  assert.equal(engine.state, 'halftime');

  // Step through halftime break into second half
  for (let i = 0; i < 120; i++) engine.step(PHYSICS.fixedDt);
  assert.equal(engine.half, 2);

  // Fast-forward to full-time (virtual clock 90:00 = 5400s)
  engine.state = 'playing';
  engine.matchElapsed = 5398;
  for (let i = 0; i < 20; i++) engine.step(PHYSICS.fixedDt);
  assert.equal(engine.state, 'fulltime');
  assert.equal(engine.getFormattedClock(), '90:00');
});

test('Deterministic shot presets configure all 4 showcase scenes accurately', () => {
  const engine = new MatchEngine();

  assert.equal(applyShotPreset(engine, 'cover'), true);
  assert.equal(engine.state, 'playing');
  assert.equal(engine.getFormattedClock(), '64:18');
  assert.deepEqual(engine.score, { home: 1, away: 1 });

  assert.equal(applyShotPreset(engine, 'rising'), true);
  assert.ok(engine.ball.z > 2.8, 'rising shot preset should elevate ball high in Z');
  assert.ok(engine.ball.trail.length >= 10, 'rising shot preset should have curved flight trail');

  assert.equal(applyShotPreset(engine, 'goal'), true);
  assert.equal(engine.state, 'goal');
  assert.equal(engine.ball.inGoal, 'right');
  assert.ok(engine.rightNet.rippleEnergy > 0.5, 'goal preset should visibly bulge the net');
  assert.ok(engine.crowd.confetti.length > 30, 'goal preset should spawn confetti streamers');

  assert.equal(applyShotPreset(engine, 'fulltime'), true);
  assert.equal(engine.state, 'fulltime');
  assert.equal(engine.getFormattedClock(), '90:00');
  assert.deepEqual(engine.score, { home: 3, away: 2 });
  assert.equal(engine.goals.length, 5);
});

test('Static compliance: zero external URLs, zero eval/Function, LF-only, and source size under 163,840 bytes', () => {
  const gameDir = join(process.cwd(), 'game');
  const files = walkFiles(gameDir);
  assert.ok(files.length >= 15, `expected at least 15 game files, found ${files.length}`);

  let totalBytes = 0;
  for (const file of files) {
    const raw = readFileSync(file);
    totalBytes += statSync(file).size;
    const text = raw.toString('utf8');

    assert.equal(text.includes(String.fromCharCode(13)), false, `CRLF detected in ${file}; all files must be LF-only`);
    assert.equal(/https?:\/\//i.test(text), false, `External URL detected in ${file}`);
    assert.equal(/\beval\s*\(/.test(text), false, `eval() detected in ${file}`);
    assert.equal(/\bnew\s+Function\b/.test(text), false, `new Function detected in ${file}`);
  }

  assert.ok(
    totalBytes < 163840,
    `game/ total bytes (${totalBytes}) must stay strictly under 163,840 bytes`
  );
  assert.ok(
    totalBytes > 50000,
    `game/ total bytes (${totalBytes}) should represent a complete, detailed implementation`
  );
});
