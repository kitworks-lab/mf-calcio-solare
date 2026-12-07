// Tactical 5v5 AI: Passing Triangles, Support Runs, Team Press & Rival Decision Tree

import { WORLD, FORMATIONS } from './config.js';
import { movePlayerWithPhysics, attemptTackle, stepGoalkeeper } from './players.js';
import { kickBall, passBall } from './ball.js';

export function getFormationAnchor(player, formationId, inPossession, ballX, ballY) {
  const form = FORMATIONS[formationId] || FORMATIONS.balanced;
  const sign = player.team === 'home' ? 1 : -1;
  const table = inPossession ? form.attackAnchors : form.defendAnchors;
  const base = table[player.role] || { x: 0, y: 0 };

  let x = base.x * sign;
  let y = base.y * sign;

  // Dynamic compact pitch shift with ball position so lines move as a cohesive unit
  const shiftX = ballX * (inPossession ? 0.36 : 0.44);
  const shiftY = ballY * 0.28;
  x += shiftX;
  y += shiftY;

  x = Math.max(-WORLD.halfW + 4.5, Math.min(WORLD.halfW - 4.5, x));
  y = Math.max(-WORLD.halfH + 4.0, Math.min(WORLD.halfH - 4.0, y));
  return { x, y };
}

export function findBestPassTarget(carrier, players, aimX, aimY) {
  const aimLen = Math.hypot(aimX, aimY) || 1;
  const ux = aimX / aimLen;
  const uy = aimY / aimLen;

  let best = null;
  let bestScore = -1e9;

  for (const mate of players) {
    if (mate.team !== carrier.team || mate.id === carrier.id) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2.2) continue;

    const align = (dx * ux + dy * uy) / dist;
    if (align < 0.12 && mate.role !== 'GK') continue;

    // Penalize passing lanes obstructed by an opponent
    let laneRisk = 0;
    for (const opp of players) {
      if (opp.team === carrier.team) continue;
      const t = Math.max(0, Math.min(1, ((opp.x - carrier.x) * dx + (opp.y - carrier.y) * dy) / (dist * dist)));
      const px = carrier.x + dx * t;
      const py = carrier.y + dy * t;
      const perp = Math.hypot(opp.x - px, opp.y - py);
      if (perp < 4.5 && t > 0.12 && t < 0.92) {
        laneRisk += (4.5 - perp) * 0.55;
      }
    }

    const idealDistBonus = -Math.abs(dist - 19) * 0.06;
    const runBonus = mate.runBoostTimer > 0 ? 1.1 : 0;
    const gkPenalty = mate.role === 'GK' ? -0.9 : 0;
    const score = align * 4.2 + idealDistBonus + runBonus + gkPenalty - laneRisk;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function selectActiveDefender(players, ball, currentId) {
  let best = null;
  let bestScore = Infinity;
  for (const p of players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    const hysteresis = p.id === currentId ? -2.2 : 0;
    const score = d + hysteresis;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function triggerForwardRun(carrier, players) {
  const sign = carrier.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -1e9;
  for (const p of players) {
    if (p.team !== carrier.team || p.id === carrier.id || p.role === 'GK') continue;
    const forward = (p.x - carrier.x) * sign;
    const score = forward * 0.8 + p.stamina * 0.25 + (p.role === 'FWD' ? 8 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  if (best) {
    best.runBoostTimer = 2.6;
    best.runTargetX = Math.max(-WORLD.halfW + 6, Math.min(WORLD.halfW - 6, best.x + sign * 24));
    best.runTargetY = Math.max(-WORLD.halfH + 6, Math.min(WORLD.halfH - 6, best.y * 0.72));
  }
  return best;
}

function findNearestOutfield(teamId, players, x, y, excludeId = null) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== teamId || p.role === 'GK' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function stepRivalCarrier(p, players, ball, diff, rng, dt, events) {
  const attackSign = p.team === 'home' ? 1 : -1;
  const targetGoalX = attackSign * WORLD.halfW;
  const distToGoal = Math.hypot(targetGoalX - p.x, -p.y);

  // Check nearest opponent pressure
  let nearestOppDist = 99;
  let nearestOpp = null;
  for (const opp of players) {
    if (opp.team === p.team) continue;
    const d = Math.hypot(opp.x - p.x, opp.y - p.y);
    if (d < nearestOppDist) {
      nearestOppDist = d;
      nearestOpp = opp;
    }
  }

  p.aiDecisionTimer -= dt;

  // Shoot if in good striking zone and angle
  if (distToGoal < 26 && Math.abs(p.y) < 17 && p.aiDecisionTimer <= 0) {
    const cornerSign = p.y >= 0 ? -1 : 1;
    const aimY = cornerSign * (WORLD.goalHalfMouth - 1.35) + rng.signed() * (1 - diff.aiPassAccuracy) * 2.2;
    const dx = targetGoalX - p.x;
    const dy = aimY - p.y;
    const charge = Math.min(0.95, Math.max(0.45, (distToGoal / 28) * diff.aiShotPower));
    const curl = cornerSign * -2.8;
    const spread = p.exhausted ? rng.signed() * 0.14 : rng.signed() * (1 - diff.aiPassAccuracy) * 0.08;
    kickBall(ball, p, dx, dy, charge, curl, spread);
    p.kickAnim = 0.28;
    p.aiDecisionTimer = 0.45;
    events.kicks.push({ power: charge, isPass: false, team: p.team, x: p.x, y: p.y });
    return;
  }

  // Pass to a progressive open teammate when pressed or building rhythm
  if (p.aiDecisionTimer <= 0 && (nearestOppDist < 6.8 || rng.chance(0.18 * diff.aiReaction))) {
    const forwardAimX = attackSign * 14;
    const forwardAimY = -p.y * 0.45;
    const mate = findBestPassTarget(p, players, forwardAimX, forwardAimY);
    if (mate && (mate.x - p.x) * attackSign > -5) {
      const leadT = 0.28;
      const dx = mate.x + mate.vx * leadT - p.x;
      const dy = mate.y + mate.vy * leadT - p.y;
      const dist = Math.hypot(dx, dy);
      const charge = Math.min(0.75, Math.max(0.18, dist / 34));
      passBall(ball, p, dx, dy, charge, mate);
      p.kickAnim = 0.22;
      p.aiDecisionTimer = 0.55 - diff.aiReaction * 0.2;
      events.kicks.push({ power: charge, isPass: true, team: p.team, x: p.x, y: p.y });
      return;
    }
    p.aiDecisionTimer = 0.26;
  }

  // Dribble into open channel toward goal, evading immediate pressure
  let steerX = targetGoalX - p.x;
  let steerY = -p.y * 0.45 - p.y * 0.15;
  if (nearestOpp && nearestOppDist < 8.5) {
    const awayX = p.x - nearestOpp.x;
    const awayY = p.y - nearestOpp.y;
    const aLen = Math.hypot(awayX, awayY) || 1;
    steerX += (awayX / aLen) * 9.5;
    steerY += (awayY / aLen) * 14.0;
  }
  const sLen = Math.hypot(steerX, steerY) || 1;
  const wantSprint = distToGoal > 18 && p.stamina > 35 && nearestOppDist < 12;
  movePlayerWithPhysics(p, (steerX / sLen) * p.pace * 1.25, (steerY / sLen) * p.pace * 1.25, wantSprint, dt);
}

export function stepTeamAI({
  teamId,
  players,
  ball,
  formationId,
  diff,
  rng,
  dt,
  controlledId,
  teamPressActive,
  events,
}) {
  const owner = players.find((p) => p.id === ball.ownerId) || null;
  const inPossession = owner !== null ? owner.team === teamId : ball.lastTouchTeam === teamId;
  const isHome = teamId === 'home';

  // Choose primary presser when defending or chasing loose ball
  let presserId = null;
  if (!owner || owner.team !== teamId) {
    const presser = findNearestOutfield(teamId, players, ball.x, ball.y, controlledId);
    if (presser) {
      if (isHome) {
        if (teamPressActive || (!owner && controlledId === null)) {
          presserId = presser.id;
        }
      } else {
        presserId = presser.id;
      }
    }
  }

  let activePresser = null;

  for (const p of players) {
    if (p.team !== teamId) continue;
    if (p.id === controlledId) continue;
    if (p.slideTimer > 0) continue;

    if (p.role === 'GK') {
      stepGoalkeeper(p, ball, players, diff, dt, events);
      continue;
    }

    if (p.stunTimer > 0) {
      movePlayerWithPhysics(p, 0, 0, false, dt);
      continue;
    }

    // AI ball carrier
    if (owner && owner.id === p.id) {
      stepRivalCarrier(p, players, ball, diff, rng, dt, events);
      continue;
    }

    // Active presser closes down the ball carrier or loose ball
    if (p.id === presserId) {
      activePresser = p;
      const targetX = ball.x + ball.vx * 0.14;
      const targetY = ball.y + ball.vy * 0.14;
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const wantSprint =
        dist > 4.5 &&
        p.stamina > 28 &&
        (isHome ? teamPressActive : rng.chance(diff.aiPressRate) || dist < 14);
      if (dist > 0.3) {
        movePlayerWithPhysics(p, (dx / dist) * p.pace * 1.35, (dy / dist) * p.pace * 1.35, wantSprint, dt);
      }

      // Attempt clean tackle when close to rival carrier
      if (owner && owner.team !== teamId && dist < 2.25 && p.tackleCooldown <= 0) {
        const tackleChance = isHome ? 0.18 : 0.14 * diff.aiReaction;
        if (rng.chance(tackleChance)) {
          p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
          attemptTackle(p, players, ball, false, events);
        }
      }
      continue;
    }

    // Timed darting forward run (triggered by Q on-ball)
    if (p.runBoostTimer > 0 && inPossession) {
      const dx = p.runTargetX - p.x;
      const dy = p.runTargetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.2) {
        movePlayerWithPhysics(p, (dx / dist) * p.pace * 1.35, (dy / dist) * p.pace * 1.35, p.stamina > 26, dt);
        continue;
      }
    }

    // Support / passing-triangle shape positioning
    const anchor = getFormationAnchor(p, formationId, inPossession, ball.x, ball.y);

    // If our teammate has the ball, widen passing lanes so players never clump
    if (inPossession && owner && owner.id !== p.id) {
      const toOwnerX = anchor.x - owner.x;
      const toOwnerY = anchor.y - owner.y;
      const dOwner = Math.hypot(toOwnerX, toOwnerY);
      if (dOwner < 12.5 && dOwner > 0.1) {
        const push = 12.5 - dOwner;
        anchor.x += (toOwnerX / dOwner) * push * 0.7;
        anchor.y += (toOwnerY / dOwner) * push * 0.9;
      }
    }

    // Keep slight spacing from same-team outfielders
    for (const mate of players) {
      if (mate.team !== teamId || mate.id === p.id || mate.role === 'GK') continue;
      const mdx = anchor.x - mate.x;
      const mdy = anchor.y - mate.y;
      const md = Math.hypot(mdx, mdy);
      if (md < 9.0 && md > 0.1) {
        anchor.x += (mdx / md) * (9.0 - md) * 0.45;
        anchor.y += (mdy / md) * (9.0 - md) * 0.45;
      }
    }

    anchor.x = Math.max(-WORLD.halfW + 4.5, Math.min(WORLD.halfW - 4.5, anchor.x));
    anchor.y = Math.max(-WORLD.halfH + 4.0, Math.min(WORLD.halfH - 4.0, anchor.y));

    const dx = anchor.x - p.x;
    const dy = anchor.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.6) {
      const desiredSpeed = Math.min(p.pace * 1.1, dist * 2.6 + 2.2);
      const wantSprint = dist > 16 && p.stamina > 42 && !inPossession;
      movePlayerWithPhysics(p, (dx / dist) * desiredSpeed, (dy / dist) * desiredSpeed, wantSprint, dt);
    } else {
      movePlayerWithPhysics(p, 0, 0, false, dt);
      p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
    }
  }

  return { activePresser };
}
