// 3D Ball Physics: Magnus Curl, Bounce, Post/Crossbar Collisions & Goal Detection
import { WORLD, PHYSICS } from './config.js';

export function createBall() {
  return {
    x: 0, y: 0, z: WORLD.ballRadius, vx: 0, vy: 0, vz: 0, spinZ: 0,
    rollAngle: 0, rollAxisX: 0, rollAxisY: 1, ownerId: null,
    lastTouchTeam: null, lastTouchPlayerId: null, prevTouchPlayerId: null,
    kickLockTimer: 0, isShot: false, shotOnTarget: false, shotTeam: null,
    passTargetId: null, passTeam: null, passActive: false, inGoal: null,
    trail: [], trailTick: 0,
  };
}

export function resetBall(ball, x = 0, y = 0, z = WORLD.ballRadius) {
  ball.x = x; ball.y = y; ball.z = z;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.spinZ = 0;
  ball.ownerId = null; ball.kickLockTimer = 0;
  ball.isShot = false; ball.shotOnTarget = false; ball.shotTeam = null;
  ball.passTargetId = null; ball.passTeam = null; ball.passActive = false;
  ball.inGoal = null; ball.trail.length = 0;
}

export function kickBall(ball, player, dirX, dirY, charge, curl = 0, spreadAngle = 0) {
  const len = Math.hypot(dirX, dirY) || 1;
  let ux = dirX / len;
  let uy = dirY / len;
  if (spreadAngle !== 0) {
    const c = Math.cos(spreadAngle);
    const s = Math.sin(spreadAngle);
    [ux, uy] = [ux * c - uy * s, ux * s + uy * c];
  }
  const clampedCharge = Math.max(0.08, Math.min(1, charge));
  const powerStat = 0.88 + (player.shot || 0.9) * 0.16;
  const speed = (PHYSICS.minShotSpeed + (PHYSICS.maxShotSpeed - PHYSICS.minShotSpeed) * clampedCharge) * powerStat;
  const loftVz = 1.9 + Math.pow(clampedCharge, 1.15) * (PHYSICS.maxShotVz - 1.9);

  ball.ownerId = null;
  ball.kickLockTimer = 0.22;
  ball.x = player.x + ux * (WORLD.playerRadius + WORLD.ballRadius + 0.2);
  ball.y = player.y + uy * (WORLD.playerRadius + WORLD.ballRadius + 0.2);
  ball.z = Math.max(ball.z, WORLD.ballRadius + 0.08);
  ball.vx = ux * speed; ball.vy = uy * speed; ball.vz = loftVz;
  ball.spinZ = Math.max(-6.5, Math.min(6.5, curl));
  ball.isShot = true;
  ball.shotTeam = player.team;
  ball.shotOnTarget = isTrajectoryTowardGoal(ball.x, ball.y, ux, uy, player.team);
  ball.passActive = false; ball.passTargetId = null; ball.passTeam = null;
  ball.prevTouchPlayerId = ball.lastTouchPlayerId;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayerId = player.id;
  ball.trail.length = 0;
  return { speed, loftVz, power: clampedCharge };
}

export function passBall(ball, player, dirX, dirY, charge, targetPlayer = null) {
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  const clamped = Math.max(0.05, Math.min(1, charge));
  const lofted = clamped > 0.34;
  const speed = PHYSICS.minPassSpeed + (PHYSICS.maxPassSpeed - PHYSICS.minPassSpeed) * clamped;

  ball.ownerId = null;
  ball.kickLockTimer = 0.18;
  ball.x = player.x + ux * (WORLD.playerRadius + WORLD.ballRadius + 0.16);
  ball.y = player.y + uy * (WORLD.playerRadius + WORLD.ballRadius + 0.16);
  ball.z = Math.max(ball.z, WORLD.ballRadius + 0.04);
  ball.vx = ux * speed; ball.vy = uy * speed;
  ball.vz = lofted ? PHYSICS.loftPassVz * (0.65 + clamped * 0.48) : 0.45;
  ball.spinZ = lofted ? uy * 1.4 : 0;
  ball.isShot = false; ball.shotOnTarget = false; ball.shotTeam = null;
  ball.passActive = true; ball.passTeam = player.team;
  ball.passTargetId = targetPlayer ? targetPlayer.id : null;
  ball.prevTouchPlayerId = ball.lastTouchPlayerId;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayerId = player.id;
  ball.trail.length = 0;
  return { speed, lofted };
}

export function isTrajectoryTowardGoal(x, y, ux, uy, shootingTeam) {
  const targetX = shootingTeam === 'home' ? WORLD.halfW : -WORLD.halfW;
  const dx = targetX - x;
  if (Math.sign(dx) !== Math.sign(ux) || Math.abs(ux) < 0.08) return false;
  const t = dx / ux;
  if (t <= 0 || t > 70) return false;
  return Math.abs(y + uy * t) <= WORLD.goalHalfMouth + 1.1;
}

function collidePost(ball, postX, postY, events) {
  if (ball.z > WORLD.goalHeight + WORLD.ballRadius) return;
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const minDist = WORLD.postRadius + WORLD.ballRadius;
  if (dist < minDist && dist > 1e-5) {
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = postX + nx * minDist;
    ball.y = postY + ny * minDist;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= 1.72 * vn * nx;
      ball.vy -= 1.72 * vn * ny;
      ball.vz *= 0.85;
      ball.spinZ *= -0.4;
      events.postHit = { x: postX, y: postY, speed: Math.abs(vn) };
    }
  }
}

function collideCrossbar(ball, goalX, events) {
  if (Math.abs(ball.y) > WORLD.goalHalfMouth + WORLD.postRadius) return;
  const dx = ball.x - goalX;
  const dz = ball.z - WORLD.goalHeight;
  const dist = Math.hypot(dx, dz);
  const minDist = WORLD.postRadius + WORLD.ballRadius;
  if (dist < minDist && dist > 1e-5) {
    const nx = dx / dist;
    const nz = dz / dist;
    ball.x = goalX + nx * minDist;
    ball.z = WORLD.goalHeight + nz * minDist;
    const vn = ball.vx * nx + ball.vz * nz;
    if (vn < 0) {
      ball.vx -= 1.68 * vn * nx;
      ball.vz -= 1.68 * vn * nz;
      events.postHit = { x: goalX, y: ball.y, speed: Math.abs(vn) };
    }
  }
}

function handleGoalNetContainment(ball, side, events) {
  const isRight = side === 'right';
  const sign = isRight ? 1 : -1;
  const backX = sign * (WORLD.halfW + WORLD.goalDepth - WORLD.ballRadius);
  const mouthHalf = WORLD.goalHalfMouth - WORLD.ballRadius;
  const roofZ = WORLD.goalHeight - WORLD.ballRadius;
  let hitNet = false;
  const impVx = ball.vx;
  const impVy = ball.vy;
  const impVz = ball.vz;

  if ((isRight && ball.x > backX) || (!isRight && ball.x < backX)) {
    ball.x = backX; ball.vx = -ball.vx * 0.22; ball.vy *= 0.45; ball.vz *= 0.45; hitNet = true;
  }
  if (ball.y > mouthHalf) {
    ball.y = mouthHalf; ball.vy = -Math.abs(ball.vy) * 0.25; ball.vx *= 0.6; hitNet = true;
  } else if (ball.y < -mouthHalf) {
    ball.y = -mouthHalf; ball.vy = Math.abs(ball.vy) * 0.25; ball.vx *= 0.6; hitNet = true;
  }
  if (ball.z > roofZ) {
    ball.z = roofZ; ball.vz = -Math.abs(ball.vz) * 0.25; ball.vx *= 0.72; hitNet = true;
  }
  if (hitNet) events.netHit = { side, x: ball.x, y: ball.y, z: ball.z, vx: impVx, vy: impVy, vz: impVz };
}

export function stepBall(ball, dt) {
  const events = { goalScored: null, outOfBounds: null, postHit: null, netHit: null, bounced: false };
  if (ball.kickLockTimer > 0) ball.kickLockTimer = Math.max(0, ball.kickLockTimer - dt);
  if (ball.ownerId !== null) {
    if (ball.trail.length > 0) ball.trail.shift();
    return events;
  }

  const prevX = ball.x;
  const speedXY = Math.hypot(ball.vx, ball.vy);
  if (Math.abs(ball.spinZ) > 0.05 && speedXY > 2.0) {
    const airborneBoost = ball.z > WORLD.ballRadius + 0.15 ? 1.15 : 0.45;
    const accel = ball.spinZ * speedXY * PHYSICS.magnusFactor * 0.16 * airborneBoost;
    ball.vx += (-ball.vy / speedXY) * accel * dt;
    ball.vy += (ball.vx / speedXY) * accel * dt;
    ball.spinZ *= Math.exp(-0.9 * dt);
  }

  ball.vz -= PHYSICS.gravity * dt;
  const drag = Math.exp(-PHYSICS.airDrag * dt);
  ball.vx *= drag; ball.vy *= drag;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;

  if (ball.z <= WORLD.ballRadius) {
    ball.z = WORLD.ballRadius;
    if (ball.vz < -1.8) {
      ball.vz = -ball.vz * PHYSICS.bounceRestitution;
      ball.vx *= 0.92; ball.vy *= 0.92;
      events.bounced = true;
    } else {
      ball.vz = 0;
      const gFric = Math.exp(-PHYSICS.groundFriction * dt);
      ball.vx *= gFric; ball.vy *= gFric;
    }
  }

  const curSpeed = Math.hypot(ball.vx, ball.vy);
  if (curSpeed > PHYSICS.maxBallSpeed) {
    const s = PHYSICS.maxBallSpeed / curSpeed;
    ball.vx *= s; ball.vy *= s;
  }
  if (curSpeed < 0.08 && ball.z <= WORLD.ballRadius + 0.01 && Math.abs(ball.vz) < 0.1) {
    ball.vx = 0; ball.vy = 0; ball.isShot = false;
  }
  if (curSpeed > 0.1) {
    ball.rollAngle += (curSpeed * dt) / WORLD.ballRadius;
    ball.rollAxisX = ball.vx / curSpeed;
    ball.rollAxisY = ball.vy / curSpeed;
  }

  ball.trailTick++;
  if (curSpeed > 11 || ball.z > WORLD.ballRadius + 0.45) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, speed: curSpeed, isShot: ball.isShot });
    if (ball.trail.length > 22) ball.trail.shift();
  } else if (ball.trail.length > 0 && ball.trailTick % 2 === 0) {
    ball.trail.shift();
  }

  collidePost(ball, -WORLD.halfW, -WORLD.goalHalfMouth, events);
  collidePost(ball, -WORLD.halfW, WORLD.goalHalfMouth, events);
  collidePost(ball, WORLD.halfW, -WORLD.goalHalfMouth, events);
  collidePost(ball, WORLD.halfW, WORLD.goalHalfMouth, events);
  collideCrossbar(ball, -WORLD.halfW, events);
  collideCrossbar(ball, WORLD.halfW, events);

  if (ball.inGoal) {
    handleGoalNetContainment(ball, ball.inGoal, events);
    return events;
  }

  const inMouthY = Math.abs(ball.y) < WORLD.goalHalfMouth - WORLD.ballRadius * 0.25;
  const underBar = ball.z < WORLD.goalHeight - WORLD.ballRadius * 0.15;
  if (inMouthY && underBar) {
    if (ball.x > WORLD.halfW + WORLD.ballRadius * 0.35 && prevX <= WORLD.halfW + 1.5) {
      ball.inGoal = 'right';
      events.goalScored = 'home';
      handleGoalNetContainment(ball, 'right', events);
      return events;
    }
    if (ball.x < -WORLD.halfW - WORLD.ballRadius * 0.35 && prevX >= -WORLD.halfW - 1.5) {
      ball.inGoal = 'left';
      events.goalScored = 'away';
      handleGoalNetContainment(ball, 'left', events);
      return events;
    }
  }

  const outY = WORLD.halfH + WORLD.ballRadius * 0.9;
  const outX = WORLD.halfW + WORLD.ballRadius * 0.9;
  if (Math.abs(ball.y) > outY) {
    events.outOfBounds = {
      type: 'throw',
      x: Math.max(-WORLD.halfW + 3, Math.min(WORLD.halfW - 3, ball.x)),
      y: Math.sign(ball.y) * (WORLD.halfH - 0.5),
      side: ball.y > 0 ? 'south' : 'north',
    };
  } else if (Math.abs(ball.x) > outX && (!inMouthY || !underBar)) {
    const rightEnd = ball.x > 0;
    const isCorner = ball.lastTouchTeam === (rightEnd ? 'away' : 'home');
    events.outOfBounds = {
      type: isCorner ? 'corner' : 'goalkick',
      x: rightEnd ? WORLD.halfW - 1.2 : -WORLD.halfW + 1.2,
      y: ball.y >= 0 ? WORLD.halfH - 1.2 : -WORLD.halfH + 1.2,
      side: rightEnd ? 'right' : 'left',
    };
  }
  return events;
}
