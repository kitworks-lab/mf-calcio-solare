// 5v5 Player Entities, Stamina Economy, Dribbling, Tackles & Goalkeeper Saves
import { WORLD, PHYSICS, STAMINA, CLUBS, FORMATIONS } from './config.js';
import { passBall } from './ball.js';

export function createSquads() {
  const players = [];
  for (const teamId of ['home', 'away']) {
    const club = CLUBS[teamId];
    for (let i = 0; i < club.roster.length; i++) {
      const r = club.roster[i];
      players.push({
        id: `${teamId}_${r.number}`, team: teamId, index: i,
        number: r.number, name: r.name, short: r.short, role: r.role,
        skin: r.skin, hair: r.hair, pace: r.pace, shot: r.shot, pass: r.pass, tackle: r.tackle,
        x: 0, y: 0, vx: 0, vy: 0, facing: teamId === 'home' ? 0 : Math.PI,
        stamina: STAMINA.max, sprinting: false, exhausted: false, stridePhase: i * 1.3,
        kickAnim: 0, tackleTimer: 0, tackleCooldown: 0,
        slideTimer: 0, slideDirX: 0, slideDirY: 0, stunTimer: 0,
        diveTimer: 0, diveDirY: 0, diveReach: 0, gkHoldTimer: 0,
        celebrateTimer: 0, runBoostTimer: 0, runTargetX: 0, runTargetY: 0,
        aiDecisionTimer: 0.12 * i, chargeAnim: 0,
      });
    }
  }
  return players;
}

export function resetFormationPositions(players, kickoffTeam = 'home', formationId = 'balanced') {
  const form = FORMATIONS[formationId] || FORMATIONS.balanced;
  for (const p of players) {
    const sign = p.team === 'home' ? 1 : -1;
    const base = form.defendAnchors[p.role] || { x: -12, y: 0 };
    let x = p.team === 'home' ? Math.min(-2.4, base.x * sign) : Math.max(2.4, base.x * sign);
    let y = base.y * sign;
    if (p.role === 'FWD') {
      x = (p.team === kickoffTeam ? -1.6 : -10.5) * sign;
      y = 0;
    } else if (p.role === 'MID_R' && p.team === kickoffTeam) {
      x = -7.5 * sign; y = 9.5 * sign;
    } else if (p.role === 'MID_L' && p.team === kickoffTeam) {
      x = -7.5 * sign; y = -9.5 * sign;
    }
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.sprinting = false; p.kickAnim = 0; p.tackleTimer = 0; p.tackleCooldown = 0;
    p.slideTimer = 0; p.stunTimer = 0; p.diveTimer = 0; p.diveDirY = 0; p.diveReach = 0;
    p.gkHoldTimer = 0; p.celebrateTimer = 0; p.runBoostTimer = 0; p.chargeAnim = 0;
  }
}

export function movePlayerWithPhysics(p, desiredVx, desiredVy, wantsSprint, dt) {
  const speedReq = Math.hypot(desiredVx, desiredVy);
  const canSprint = wantsSprint && p.stamina > 2 && speedReq > 0.5 && p.stunTimer <= 0;
  p.sprinting = canSprint;
  if (canSprint) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  else if (speedReq > 0.5) p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.jogRecover * dt);
  else p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.idleRecover * dt);

  p.exhausted = p.stamina < STAMINA.lowThreshold;
  let maxSpeed = p.pace;
  if (p.exhausted) maxSpeed *= STAMINA.tiredSpeedScale;
  else if (canSprint) maxSpeed *= STAMINA.sprintMultiplier;

  let targetVx = desiredVx;
  let targetVy = desiredVy;
  if (speedReq > maxSpeed) {
    const s = maxSpeed / speedReq;
    targetVx *= s;
    targetVy *= s;
  }

  const accel = p.stunTimer > 0 ? 5.0 : canSprint ? 15.5 : 13.5;
  const blend = 1 - Math.exp(-accel * dt);
  p.vx += (targetVx - p.vx) * blend;
  p.vy += (targetVy - p.vy) * blend;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const maxX = WORLD.halfW + 1.8;
  const maxY = WORLD.halfH + 1.5;
  if (p.x < -maxX) { p.x = -maxX; p.vx = Math.max(0, p.vx); }
  else if (p.x > maxX) { p.x = maxX; p.vx = Math.min(0, p.vx); }
  if (p.y < -maxY) { p.y = -maxY; p.vy = Math.max(0, p.vy); }
  else if (p.y > maxY) { p.y = maxY; p.vy = Math.min(0, p.vy); }

  const actualSpeed = Math.hypot(p.vx, p.vy);
  if (actualSpeed > 0.45 && p.slideTimer <= 0 && p.diveTimer <= 0) {
    let diff = Math.atan2(p.vy, p.vx) - p.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.facing += diff * Math.min(1, dt * 14);
    p.stridePhase += actualSpeed * dt * 1.05;
  }
}

export function attemptTackle(tackler, players, ball, isSlide, events) {
  if (tackler.tackleCooldown > 0 || tackler.stunTimer > 0) return false;
  const dirX = Math.cos(tackler.facing);
  const dirY = Math.sin(tackler.facing);
  tackler.tackleCooldown = isSlide ? PHYSICS.tackleCooldown * 1.45 : PHYSICS.tackleCooldown;

  if (isSlide) {
    tackler.slideTimer = PHYSICS.slideDuration;
    tackler.slideDirX = dirX;
    tackler.slideDirY = dirY;
    tackler.vx = dirX * PHYSICS.slideSpeed;
    tackler.vy = dirY * PHYSICS.slideSpeed;
    events.slideSkids.push({ x: tackler.x, y: tackler.y, dx: dirX, dy: dirY });
  } else {
    tackler.tackleTimer = 0.24;
    tackler.vx += dirX * 4.5;
    tackler.vy += dirY * 4.5;
  }

  const reach = isSlide ? PHYSICS.slideRange : PHYSICS.tackleRange;
  if (Math.hypot(ball.x - tackler.x, ball.y - tackler.y) <= reach && ball.z <= 1.75) {
    const prevOwner = players.find((pl) => pl.id === ball.ownerId);
    if (!prevOwner || prevOwner.team !== tackler.team) {
      if (prevOwner) prevOwner.stunTimer = isSlide ? PHYSICS.stunDuration * 1.35 : PHYSICS.stunDuration;
      ball.ownerId = tackler.id;
      ball.kickLockTimer = 0.16;
      ball.isShot = false;
      ball.passActive = false;
      ball.lastTouchTeam = tackler.team;
      ball.lastTouchPlayerId = tackler.id;
      events.tackleWon = { tackler, isSlide };
      return true;
    }
  }
  return false;
}

export function stepGoalkeeper(gk, ball, players, diff, dt, events) {
  const isHome = gk.team === 'home';
  const goalX = isHome ? -WORLD.halfW : WORLD.halfW;
  const sign = isHome ? 1 : -1;

  if (ball.ownerId === gk.id) {
    gk.gkHoldTimer -= dt;
    gk.vx *= Math.exp(-10 * dt);
    gk.vy *= Math.exp(-10 * dt);
    gk.facing = isHome ? 0 : Math.PI;
    if (gk.gkHoldTimer <= 0) {
      const teammates = players.filter((pl) => pl.team === gk.team && pl.id !== gk.id);
      let best = teammates[0];
      let bestScore = -1e9;
      for (const mate of teammates) {
        const forward = (mate.x - gk.x) * sign;
        const dist = Math.hypot(mate.x - gk.x, mate.y - gk.y);
        let nearestOpp = 99;
        for (const opp of players) {
          if (opp.team !== gk.team) nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
        }
        const score = nearestOpp * 2.4 + Math.min(30, forward) * 0.6 - Math.abs(dist - 24) * 0.35;
        if (score > bestScore) { bestScore = score; best = mate; }
      }
      if (best) {
        passBall(ball, gk, best.x + best.vx * 0.25 - gk.x, best.y + best.vy * 0.25 - gk.y, 0.48, best);
        gk.kickAnim = 0.25;
        events.kicks.push({ power: 0.42, isPass: true, x: gk.x, y: gk.y });
      }
    }
    return;
  }

  if (gk.diveTimer > 0) {
    gk.diveTimer = Math.max(0, gk.diveTimer - dt);
    gk.y = Math.max(-WORLD.goalHalfMouth - 0.8, Math.min(WORLD.goalHalfMouth + 0.8, gk.y + gk.diveDirY * 13.5 * dt));
    gk.vx *= Math.exp(-6 * dt);
    gk.vy = gk.diveDirY * 8.5;
    gk.facing = isHome ? 0 : Math.PI;
    return;
  }

  const movingTowardGoal = isHome ? ball.vx < -9.5 : ball.vx > 9.5;
  if (movingTowardGoal && Math.abs(ball.x - goalX) < 34 && ball.ownerId === null && !ball.inGoal) {
    const timeToLine = (goalX - ball.x) / ball.vx;
    if (timeToLine > 0.04 && timeToLine < 1.35) {
      const predY = ball.y + ball.vy * timeToLine;
      const predZ = Math.max(WORLD.ballRadius, ball.z + ball.vz * timeToLine - 0.5 * PHYSICS.gravity * timeToLine * timeToLine);
      if (Math.abs(predY) < WORLD.goalHalfMouth + 1.8 && predZ < WORLD.goalHeight + 1.1) {
        const dy = predY - gk.y;
        const reflexWindow = 0.28 + (1 - diff.gkReflex) * 0.14;
        if (Math.abs(dy) > 1.35 && timeToLine < 0.65 && Math.abs(dy) < 5.6 && timeToLine > reflexWindow * 0.35) {
          gk.diveTimer = 0.44;
          gk.diveDirY = Math.sign(dy);
          gk.diveReach = Math.min(1, Math.abs(dy) / 4.2);
          return;
        }
        const targetX = goalX + sign * 2.4;
        const targetY = Math.max(-WORLD.goalHalfMouth + 0.6, Math.min(WORLD.goalHalfMouth - 0.6, predY));
        movePlayerWithPhysics(gk, (targetX - gk.x) * 8.5, (targetY - gk.y) * 9.5, true, dt);
        gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
        return;
      }
    }
  }

  const ballDist = Math.hypot(ball.x - goalX, ball.y);
  const advance = Math.max(2.1, Math.min(7.4, 2.2 + (1 - Math.min(1, ballDist / 44)) * 5.2));
  const targetX = goalX + sign * advance;
  const clampedBallY = Math.max(-WORLD.penaltyHalfW, Math.min(WORLD.penaltyHalfW, ball.y));
  const targetY = (clampedBallY / WORLD.penaltyHalfW) * (WORLD.goalHalfMouth - 0.85);
  const dx = targetX - gk.x;
  const dy = targetY - gk.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.18) {
    const speed = Math.min(gk.pace, dist * 5.2);
    movePlayerWithPhysics(gk, (dx / dist) * speed, (dy / dist) * speed, dist > 4.2, dt);
  } else {
    movePlayerWithPhysics(gk, 0, 0, false, dt);
  }
  gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
}

export function stepPlayersPostMovement(players, ball, dt, events) {
  for (const p of players) {
    if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt);
    if (p.tackleTimer > 0) p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.celebrateTimer > 0) p.celebrateTimer = Math.max(0, p.celebrateTimer - dt);
    if (p.runBoostTimer > 0) p.runBoostTimer = Math.max(0, p.runBoostTimer - dt);
    if (p.slideTimer > 0) {
      p.slideTimer = Math.max(0, p.slideTimer - dt);
      const decay = Math.exp(-4.2 * dt);
      p.vx *= decay; p.vy *= decay;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (Math.hypot(p.vx, p.vy) > 5.5) events.slideSkids.push({ x: p.x, y: p.y, dx: p.slideDirX, dy: p.slideDirY });
    }
  }

  const minSep = WORLD.playerRadius * 2.05;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minSep && dist > 1e-4) {
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }

  if (!ball.inGoal && ball.ownerId === null && ball.kickLockTimer <= 0) {
    let bestGrab = null;
    let bestDist = Infinity;
    for (const p of players) {
      if (p.stunTimer > 0) continue;
      const isGk = p.role === 'GK';
      const grabR = isGk ? (p.diveTimer > 0 ? 2.85 : 2.15) : (p.slideTimer > 0 ? 2.45 : PHYSICS.dribbleGrabRadius);
      const maxZ = isGk ? (p.diveTimer > 0 ? 2.95 : 2.35) : 1.75;
      if (ball.z > maxZ) continue;
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d <= grabR && d < bestDist) { bestDist = d; bestGrab = p; }
    }
    if (bestGrab) {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (bestGrab.role === 'GK' && ballSpeed > 23 && ball.shotTeam && ball.shotTeam !== bestGrab.team) {
        const outSign = bestGrab.team === 'home' ? 1 : -1;
        const wingSign = ball.y >= bestGrab.y ? 1 : -1;
        ball.vx = outSign * (11 + ballSpeed * 0.28);
        ball.vy = wingSign * (9.5 + Math.abs(ball.vy) * 0.35);
        ball.vz = 5.4;
        ball.kickLockTimer = 0.24;
        ball.isShot = false;
        ball.lastTouchTeam = bestGrab.team;
        ball.lastTouchPlayerId = bestGrab.id;
        events.gkSave = { gk: bestGrab, parry: true };
      } else {
        const wasPass = ball.passActive && ball.passTeam === bestGrab.team && ball.lastTouchPlayerId !== bestGrab.id;
        ball.ownerId = bestGrab.id;
        ball.vx = bestGrab.vx; ball.vy = bestGrab.vy; ball.vz = 0;
        ball.z = WORLD.ballRadius; ball.spinZ = 0;
        ball.isShot = false; ball.passActive = false; ball.passTargetId = null;
        ball.prevTouchPlayerId = ball.lastTouchPlayerId;
        ball.lastTouchTeam = bestGrab.team;
        ball.lastTouchPlayerId = bestGrab.id;
        if (wasPass) events.passCompleted = { team: bestGrab.team, receiver: bestGrab };
        if (bestGrab.role === 'GK') {
          bestGrab.gkHoldTimer = 0.65;
          if (ballSpeed > 12) events.gkSave = { gk: bestGrab, parry: false };
        }
      }
    }
  }

  if (ball.ownerId !== null && !ball.inGoal) {
    const owner = players.find((p) => p.id === ball.ownerId);
    if (owner) {
      const dist = PHYSICS.dribbleDist + Math.sin(owner.stridePhase * 1.4) * 0.16;
      const follow = 1 - Math.exp(-26 * dt);
      ball.x += (owner.x + Math.cos(owner.facing) * dist - ball.x) * follow;
      ball.y += (owner.y + Math.sin(owner.facing) * dist - ball.y) * follow;
      ball.z = WORLD.ballRadius;
      ball.vx = owner.vx; ball.vy = owner.vy; ball.vz = 0;
      const spd = Math.hypot(owner.vx, owner.vy);
      if (spd > 0.2) ball.rollAngle += (spd * dt) / WORLD.ballRadius;
    } else {
      ball.ownerId = null;
    }
  }
}
