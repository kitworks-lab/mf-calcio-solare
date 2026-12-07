// Match State Machine: Clock, Score, Tactical Controls, Stats, Particles & Set Pieces
import { WORLD, PHYSICS, STAMINA, CLUBS, DIFFICULTIES, FORMATIONS, MATCH_LENGTHS } from './config.js';
import { createRng } from './rng.js';
import { createBall, resetBall, kickBall, passBall, stepBall } from './ball.js';
import { createSquads, resetFormationPositions, movePlayerWithPhysics, attemptTackle, stepPlayersPostMovement } from './players.js';
import { findBestPassTarget, selectActiveDefender, triggerForwardRun, stepTeamAI } from './tactics.js';
import { CrowdSystem } from './crowd.js';
import { BroadcastCamera } from './camera.js';
import { GoalNet } from './pitch-art.js';
import { createNeutralInput } from './input.js';

export class MatchEngine {
  constructor(options = {}) {
    this.seed = options.seed ?? 20261208;
    this.rng = createRng(this.seed);
    this.sound = options.sound || null;
    this.difficultyId = options.difficulty || 'derby';
    this.matchLengthId = options.matchLength || '2m';
    this.formationId = 'balanced';
    this.state = 'title';
    this.paused = false;
    this.half = 1;
    this.realDuration = this._getRealDuration();
    this.matchElapsed = 0;
    this.stateTimer = 0;
    this.kickoffTeam = 'home';
    this.restartState = null;
    this.score = { home: 0, away: 0 };
    this.goals = [];
    this.lastGoal = null;
    this.ball = createBall();
    this.players = createSquads();
    this.controlledId = 'home_9';
    this.teamPressActive = false;
    this.activePresserId = null;
    this.aimDir = { x: 1, y: 0 };
    this.passPreviewTargetId = null;
    this.activeCharge = { type: null, value: 0 };
    this.crowd = new CrowdSystem(this.seed + 17);
    this.camera = new BroadcastCamera();
    this.leftNet = new GoalNet('left');
    this.rightNet = new GoalNet('right');
    this.particles = [];
    this.time = 0;
    this.stats = this._createEmptyStats();
    this._setupWarmupScrimmage();
  }

  _getRealDuration() {
    const found = MATCH_LENGTHS.find((m) => m.id === this.matchLengthId);
    return found ? found.realSeconds : 120;
  }

  _createEmptyStats() {
    return {
      possessionTicks: { home: 1, away: 1 },
      shots: { home: 0, away: 0 },
      shotsOnTarget: { home: 0, away: 0 },
      passesAttempted: { home: 0, away: 0 },
      passesCompleted: { home: 0, away: 0 },
      staminaSum: { home: 0, away: 0 },
      staminaCount: { home: 0, away: 0 },
    };
  }

  _setupWarmupScrimmage() {
    resetFormationPositions(this.players, 'home', 'balanced');
    resetBall(this.ball, 0, 0);
    this.controlledId = 'home_9';
    this.ball.ownerId = 'home_9';
    this.camera.setImmediate(0, 0, 1.0);
  }

  setOptions({ difficulty, matchLength }) {
    if (difficulty && DIFFICULTIES[difficulty]) this.difficultyId = difficulty;
    if (matchLength && MATCH_LENGTHS.some((m) => m.id === matchLength)) {
      this.matchLengthId = matchLength;
      this.realDuration = this._getRealDuration();
    }
  }

  setFormation(formationId) {
    if (FORMATIONS[formationId]) this.formationId = formationId;
  }

  startMatch(options = {}) {
    this.setOptions(options);
    this.rng = createRng(this.seed + Math.floor(this.time * 100));
    this.score = { home: 0, away: 0 };
    this.goals = [];
    this.lastGoal = null;
    this.stats = this._createEmptyStats();
    this.half = 1;
    this.matchElapsed = 0;
    this.paused = false;
    this.kickoffTeam = 'home';
    this.restartState = null;
    this.particles.length = 0;
    this.leftNet.reset();
    this.rightNet.reset();
    for (const p of this.players) { p.stamina = STAMINA.max; p.exhausted = false; }
    this._enterKickoff('home');
    this.sound?.playWhistle('kickoff');
  }

  startGoldenGoal() {
    this.half = 3;
    this.paused = false;
    this.state = 'kickoff';
    this.stateTimer = 0.9;
    this.kickoffTeam = 'home';
    for (const p of this.players) {
      p.stamina = Math.min(STAMINA.max, p.stamina + 45);
      p.exhausted = false;
    }
    this._enterKickoff('home');
    this.sound?.playWhistle('kickoff');
  }

  _enterKickoff(team) {
    this.kickoffTeam = team;
    this.state = 'kickoff';
    this.stateTimer = 0.85;
    resetFormationPositions(this.players, team, this.formationId);
    resetBall(this.ball, 0, 0);
    this.controlledId = 'home_9';
    this.activeCharge = { type: null, value: 0 };
    const striker = this.players.find((p) => p.team === team && p.role === 'FWD');
    if (striker) { striker.x = team === 'home' ? -1.4 : 1.4; striker.y = 0; }
  }

  getControlledPlayer() {
    return this.players.find((p) => p.id === this.controlledId) || this.players[4];
  }

  getVirtualMinute() {
    return Math.min(90, Math.floor(this.matchElapsed / 60) + 1);
  }

  getFormattedClock() {
    const c = Math.min(5400, Math.max(0, Math.floor(this.matchElapsed)));
    return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
  }

  getHalfLabel() {
    if (this.state === 'fulltime') return 'FT';
    if (this.state === 'halftime') return 'HT';
    if (this.half === 3) return 'GG';
    return this.half === 1 ? '1ST' : '2ND';
  }

  getSummaryStats() {
    const s = this.stats;
    const totalPoss = s.possessionTicks.home + s.possessionTicks.away || 1;
    const homePoss = Math.round((s.possessionTicks.home / totalPoss) * 100);
    const passAcc = (t) => {
      const att = s.passesAttempted[t];
      return att <= 0 ? 82 : Math.min(99, Math.max(40, Math.round((s.passesCompleted[t] / att) * 100)));
    };
    const stamEff = (t) => {
      const n = s.staminaCount[t];
      return n <= 0 ? 84 : Math.min(99, Math.max(35, Math.round(s.staminaSum[t] / n)));
    };
    return {
      possession: { home: homePoss, away: 100 - homePoss },
      shots: { home: s.shots.home, away: s.shots.away },
      shotsOnTarget: { home: s.shotsOnTarget.home, away: s.shotsOnTarget.away },
      passAccuracy: { home: passAcc('home'), away: passAcc('away') },
      staminaEfficiency: { home: stamEff('home'), away: stamEff('away') },
    };
  }

  triggerGoal(scoringTeam, scorerOverride = null) {
    if (this.state === 'goal' || this.state === 'fulltime') return;
    this.score[scoringTeam] += 1;
    let scorer = scorerOverride;
    if (!scorer) {
      scorer =
        this.players.find((p) => p.id === this.ball.lastTouchPlayerId && p.team === scoringTeam) ||
        this.players.find((p) => p.team === scoringTeam && p.role === 'FWD');
    }
    const record = {
      team: scoringTeam,
      clubName: CLUBS[scoringTeam].name,
      scorerName: scorer ? scorer.name : 'V. Rossi',
      scorerShort: scorer ? scorer.short : 'Rossi',
      number: scorer ? scorer.number : 9,
      minute: this.getVirtualMinute(),
      half: this.half,
    };
    this.goals.push(record);
    this.lastGoal = record;
    this.state = 'goal';
    this.stateTimer = 2.65;
    this.crowd.triggerGoalCelebration(scoringTeam);
    this.camera.addShake(0.65);
    for (const p of this.players) { if (p.team === scoringTeam) p.celebrateTimer = 2.6; }
    this.sound?.playWhistle('goal');
    this.sound?.playCrowdGoal();
  }

  finishMatch() {
    this.state = 'fulltime';
    this.matchElapsed = 5400;
    this.stateTimer = 0;
    this.ball.ownerId = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.sound?.playWhistle('fulltime');
  }

  _spawnParticles(x, y, count, color, speed = 5.5, life = 0.42) {
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(speed * 0.35, speed);
      this.particles.push({
        x, y, z: 0.25,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: this.rng.range(1.2, 4.2),
        size: this.rng.range(0.18, 0.42), color,
        life: this.rng.range(life * 0.65, life), maxLife: life,
      });
    }
  }

  _handleOutOfBounds(oob) {
    const nextTeam = this.ball.lastTouchTeam === 'home' ? 'away' : 'home';
    const restartX = oob.type === 'goalkick'
      ? (oob.side === 'left' ? -WORLD.halfW + 6.2 : WORLD.halfW - 6.2)
      : oob.x;
    const restartY = oob.type === 'goalkick' ? 0 : oob.y;
    resetBall(this.ball, restartX, restartY);
    const taker = oob.type === 'goalkick'
      ? this.players.find((p) => p.team === (oob.side === 'left' ? 'home' : 'away') && p.role === 'GK')
      : this.players
          .filter((p) => p.team === nextTeam && p.role !== 'GK')
          .sort((a, b) => Math.hypot(a.x - restartX, a.y - restartY) - Math.hypot(b.x - restartX, b.y - restartY))[0];
    if (taker) {
      taker.x = restartX - Math.sign(restartX || 1) * 0.8;
      taker.y = restartY * 0.94;
      taker.vx = 0;
      taker.vy = 0;
      this.ball.ownerId = taker.id;
      this.ball.lastTouchTeam = taker.team;
      this.ball.lastTouchPlayerId = taker.id;
      if (taker.team === 'home' && taker.role !== 'GK') this.controlledId = taker.id;
      if (taker.role === 'GK') taker.gkHoldTimer = 0.45;
    }
  }

  _stepControlledPlayer(input, dt, events) {
    const p = this.getControlledPlayer();
    if (!p) return;
    const hasBall = this.ball.ownerId === p.id;
    this.teamPressActive = input.teamPress && !hasBall;

    if (input.switchRequested) {
      if (hasBall) {
        triggerForwardRun(p, this.players);
      } else {
        const nextDef = selectActiveDefender(this.players, this.ball, null);
        if (nextDef) this.controlledId = nextDef.id;
      }
    }
    if (this.ball.ownerId && this.ball.ownerId.startsWith('home_')) {
      const owner = this.players.find((pl) => pl.id === this.ball.ownerId);
      if (owner && owner.role !== 'GK') this.controlledId = owner.id;
    }

    const active = this.getControlledPlayer();
    const activeHasBall = this.ball.ownerId === active.id;
    let aimX = Math.cos(active.facing);
    let aimY = Math.sin(active.facing);
    if (input.mouseActive) {
      const mdx = input.mouseWorldX - active.x;
      const mdy = input.mouseWorldY - active.y;
      const mlen = Math.hypot(mdx, mdy);
      if (mlen > 0.6) { aimX = mdx / mlen; aimY = mdy / mlen; }
    } else if (input.moveActive) {
      aimX = input.moveX;
      aimY = input.moveY;
    }
    this.aimDir = { x: aimX, y: aimY };

    if (activeHasBall) {
      const preview = findBestPassTarget(active, this.players, aimX, aimY);
      this.passPreviewTargetId = preview ? preview.id : null;
    } else {
      this.passPreviewTargetId = null;
    }

    if (active.slideTimer <= 0 && active.stunTimer <= 0) {
      const moveSpeed = active.pace * (input.sprint ? STAMINA.sprintMultiplier : 1);
      movePlayerWithPhysics(active, input.moveX * moveSpeed, input.moveY * moveSpeed, input.sprint && input.moveActive, dt);
      if (!input.moveActive && activeHasBall && input.mouseActive) active.facing = Math.atan2(aimY, aimX);
    }

    if (activeHasBall && input.shootHeld) {
      this.activeCharge = { type: 'shot', value: input.shootCharge };
      active.chargeAnim = input.shootCharge;
    } else if (activeHasBall && input.passHeld) {
      this.activeCharge = { type: 'pass', value: input.passCharge };
      active.chargeAnim = input.passCharge;
    } else {
      this.activeCharge = { type: null, value: 0 };
      active.chargeAnim = 0;
    }

    if (activeHasBall && input.shootReleased) {
      const charge = Math.max(0.15, input.shootReleaseCharge);
      const sideVel = active.vx * -aimY + active.vy * aimX;
      const curl = Math.max(-5.2, Math.min(5.2, sideVel * 0.42));
      const spread = active.exhausted ? this.rng.signed() * STAMINA.tiredShotSpread : 0;
      const res = kickBall(this.ball, active, aimX, aimY, charge, curl, spread);
      active.kickAnim = 0.28;
      active.facing = Math.atan2(aimY, aimX);
      this.stats.shots.home += 1;
      if (this.ball.shotOnTarget) this.stats.shotsOnTarget.home += 1;
      this.crowd.pulseExcitement(0.35 + charge * 0.4);
      events.kicks.push({ power: charge, isPass: false, team: 'home', x: active.x, y: active.y });
      this._spawnParticles(this.ball.x, this.ball.y, 7, '#f8e6b8', 6.5, 0.32);
      if (res.power > 0.72) this.camera.addShake(0.18);
    } else if (!activeHasBall && input.shootJustPressed) {
      const isSlide = input.sprint && Math.hypot(active.vx, active.vy) > 6.5;
      attemptTackle(active, this.players, this.ball, isSlide, events);
    }

    if (activeHasBall && input.passReleased) {
      const charge = Math.max(0.08, input.passReleaseCharge);
      const target = findBestPassTarget(active, this.players, aimX, aimY);
      let dx = aimX;
      let dy = aimY;
      if (target) {
        const lead = charge > 0.34 ? 0.48 : 0.24;
        dx = target.x + target.vx * lead + (target.runBoostTimer > 0 ? 4.2 : 0) - active.x;
        dy = target.y + target.vy * lead - active.y;
      }
      passBall(this.ball, active, dx, dy, charge, target);
      active.kickAnim = 0.22;
      active.facing = Math.atan2(dy, dx);
      this.stats.passesAttempted.home += 1;
      events.kicks.push({ power: charge, isPass: true, team: 'home', x: active.x, y: active.y });
    }
  }

  step(dt = PHYSICS.fixedDt, rawInput = null) {
    const input = rawInput || createNeutralInput();
    this.time += dt;
    if (input.pauseRequested && (this.state === 'playing' || this.state === 'kickoff')) this.paused = !this.paused;
    if (input.formationRequest) this.setFormation(input.formationRequest);
    if (input.rematchRequested && this.state !== 'title') { this.startMatch(); return; }
    if (this.paused) return;

    const diff = DIFFICULTIES[this.difficultyId] || DIFFICULTIES.derby;
    const events = { kicks: [], slideSkids: [], tackleWon: null, gkSave: null, passCompleted: null };
    this._stepParticles(dt);
    this.leftNet.step(dt);
    this.rightNet.step(dt);
    this.crowd.step(dt);

    if (this.state === 'title') {
      const common = { players: this.players, ball: this.ball, formationId: 'balanced', diff: DIFFICULTIES.derby, rng: this.rng, dt, controlledId: null, teamPressActive: false, events };
      stepTeamAI({ teamId: 'home', ...common });
      stepTeamAI({ teamId: 'away', ...common });
      const bEv = stepBall(this.ball, dt);
      if (bEv.goalScored || bEv.outOfBounds) {
        resetBall(this.ball, 0, 0);
        resetFormationPositions(this.players, 'home', 'balanced');
      }
      stepPlayersPostMovement(this.players, this.ball, dt, events);
      this.camera.update(this.ball, 'title', dt);
      return;
    }

    if (this.state === 'fulltime') {
      this.camera.update(this.ball, 'fulltime', dt);
      return;
    }

    if (this.state === 'halftime') {
      this.stateTimer -= dt;
      this.camera.update(this.ball, 'halftime', dt);
      if (this.stateTimer <= 0) {
        this.half = 2;
        for (const p of this.players) { p.stamina = Math.min(STAMINA.max, p.stamina + 35); p.exhausted = false; }
        this._enterKickoff('away');
        this.sound?.playWhistle('kickoff');
      }
      return;
    }

    if (this.state === 'goal') {
      this.stateTimer -= dt;
      const bEv = stepBall(this.ball, dt);
      if (bEv.netHit) {
        const net = bEv.netHit.side === 'right' ? this.rightNet : this.leftNet;
        net.applyImpact(bEv.netHit.y, bEv.netHit.z, bEv.netHit.vx, bEv.netHit.vy, bEv.netHit.vz);
      }
      for (const p of this.players) {
        if (p.celebrateTimer > 0) { p.stridePhase += dt * 7.5; p.vx *= 0.92; p.vy *= 0.92; }
        else { p.vx *= 0.85; p.vy *= 0.85; }
      }
      this.camera.update(this.ball, 'goal', dt);
      if (this.stateTimer <= 0) {
        if (this.half === 3) {
          this.finishMatch();
        } else {
          this._enterKickoff(this.lastGoal?.team === 'home' ? 'away' : 'home');
          this.sound?.playWhistle('kickoff');
        }
      }
      return;
    }

    if (this.state === 'kickoff') {
      this.stateTimer -= dt;
      this.camera.update(this.ball, 'playing', dt);
      if (this.stateTimer <= 0) {
        this.state = 'playing';
        const striker = this.players.find((p) => p.team === this.kickoffTeam && p.role === 'FWD');
        if (striker) {
          this.ball.ownerId = striker.id;
          this.ball.lastTouchTeam = striker.team;
          this.ball.lastTouchPlayerId = striker.id;
          if (striker.team === 'home') this.controlledId = striker.id;
        }
      }
      return;
    }

    this.matchElapsed += dt * (5400 / this.realDuration);
    if (this.half === 1 && this.matchElapsed >= 2700) {
      this.matchElapsed = 2700;
      this.state = 'halftime';
      this.stateTimer = 1.65;
      this.sound?.playWhistle('halftime');
      return;
    }
    if (this.half === 2 && this.matchElapsed >= 5400) {
      this.finishMatch();
      return;
    }

    const owner = this.players.find((p) => p.id === this.ball.ownerId);
    const possTeam = owner ? owner.team : this.ball.lastTouchTeam;
    if (possTeam === 'home' || possTeam === 'away') this.stats.possessionTicks[possTeam] += 1;
    for (const p of this.players) {
      if (p.role !== 'GK') {
        this.stats.staminaSum[p.team] += p.stamina;
        this.stats.staminaCount[p.team] += 1;
      }
    }

    this._stepControlledPlayer(input, dt, events);
    const homeRes = stepTeamAI({
      teamId: 'home', players: this.players, ball: this.ball, formationId: this.formationId,
      diff, rng: this.rng, dt, controlledId: this.controlledId, teamPressActive: this.teamPressActive, events,
    });
    this.activePresserId = homeRes.activePresser ? homeRes.activePresser.id : null;
    stepTeamAI({
      teamId: 'away', players: this.players, ball: this.ball,
      formationId: this.score.away < this.score.home ? 'highPress' : 'balanced',
      diff, rng: this.rng, dt, controlledId: null, teamPressActive: false, events,
    });

    for (const k of events.kicks) {
      if (k.team === 'away') {
        if (k.isPass) {
          this.stats.passesAttempted.away += 1;
        } else {
          this.stats.shots.away += 1;
          if (this.ball.shotOnTarget) this.stats.shotsOnTarget.away += 1;
        }
      }
      this.sound?.playKick(k.power, k.isPass);
    }

    const ballEvents = stepBall(this.ball, dt);
    if (ballEvents.postHit) {
      this.sound?.playPostClang();
      this.camera.addShake(0.32);
      this.crowd.pulseExcitement(0.65);
      this._spawnParticles(ballEvents.postHit.x, ballEvents.postHit.y, 10, '#fff7d6', 8, 0.35);
    }
    if (ballEvents.netHit) {
      const nh = ballEvents.netHit;
      (nh.side === 'right' ? this.rightNet : this.leftNet).applyImpact(nh.y, nh.z, nh.vx, nh.vy, nh.vz);
      this.sound?.playNetSwish();
    }
    if (ballEvents.goalScored) { this.triggerGoal(ballEvents.goalScored); return; }
    if (ballEvents.outOfBounds) this._handleOutOfBounds(ballEvents.outOfBounds);

    stepPlayersPostMovement(this.players, this.ball, dt, events);
    if (events.passCompleted) this.stats.passesCompleted[events.passCompleted.team] += 1;
    if (events.gkSave) {
      this.crowd.pulseExcitement(0.62);
      this.sound?.playKick(0.55, false);
      this._spawnParticles(this.ball.x, this.ball.y, 8, '#e2f4ff', 6, 0.32);
    }
    if (events.tackleWon) this.sound?.playTackle(events.tackleWon.isSlide);
    for (const sk of events.slideSkids) this._spawnParticles(sk.x, sk.y, 2, '#5c7c3e', 3.4, 0.42);

    if (!this.ball.ownerId?.startsWith('home_') && !input.moveActive) {
      const nearest = selectActiveDefender(this.players, this.ball, this.controlledId);
      if (nearest) this.controlledId = nearest.id;
    }
    this.camera.update(this.ball, this.state, dt);
  }

  _stepParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.vz -= 12 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0.05, pt.z + pt.vz * dt);
      pt.vx *= 0.94;
      pt.vy *= 0.94;
    }
  }

  getSnapshot() {
    return {
      state: this.state,
      paused: this.paused,
      half: this.half,
      halfLabel: this.getHalfLabel(),
      clock: this.getFormattedClock(),
      minute: this.getVirtualMinute(),
      score: { ...this.score },
      formationId: this.formationId,
      formationLabel: FORMATIONS[this.formationId]?.label || '1-2-1 BALANCED',
      difficultyId: this.difficultyId,
      matchLengthId: this.matchLengthId,
      goals: this.goals.map((g) => ({ ...g })),
      lastGoal: this.lastGoal ? { ...this.lastGoal } : null,
      stats: this.getSummaryStats(),
      ball: { x: this.ball.x, y: this.ball.y, z: this.ball.z, ownerId: this.ball.ownerId },
      controlledId: this.controlledId,
    };
  }
}
