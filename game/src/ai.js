// Tactical AI for off-ball teammates, coordinated opponent pressing, and diving goalkeepers.

import { PITCH } from './pitch.js';
import {
  applyPlayerMovement,
  checkTackleSteal,
  executePass,
  executeShot,
  executeTackle,
  TEAMS,
} from './players.js';

export function updateTeamAI(state, dt, rng, audio) {
  const { players, ball, controlledId, stats } = state;

  const foxOwner = ball.ownerId !== null ? players.find((p) => p.id === ball.ownerId) : null;
  const ballTeam = foxOwner ? foxOwner.team : ball.passTeam;

  // Pick single closest Heron outfielder to press the ball (avoids swarming in one blob)
  const heronOutfield = players.filter((p) => p.team === 'herons' && p.role !== 'GK');
  const sortedHerons = [...heronOutfield].sort(
    (a, b) => Math.hypot(ball.x - a.x, ball.y - a.y) - Math.hypot(ball.x - b.x, ball.y - b.y),
  );
  const heronPresserId = sortedHerons[0]?.id ?? null;
  const heronSecondId = sortedHerons[1]?.id ?? null;

  for (const p of players) {
    p.runHint = null;
    if (p.team === 'foxes' && p.id === controlledId && p.role !== 'GK') {
      continue;
    }

    if (p.role === 'GK') {
      updateGoalkeeperAI(p, ball, players, stats, dt, audio);
      continue;
    }

    // Respect the centre-circle kickoff law until the kicking-off team touches the ball
    if (state.kickoffHold && p.team !== state.kickoffTeam) {
      applyPlayerMovement(p, 0, 0, false, false, dt);
      p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
      continue;
    }

    if (p.team === 'foxes') {
      updateFoxTeammateAI(p, ball, players, ballTeam, dt);
    } else {
      updateHeronOpponentAI(
        p,
        ball,
        players,
        ballTeam,
        p.id === heronPresserId,
        p.id === heronSecondId,
        stats,
        dt,
        rng,
        audio,
      );
    }
  }
}

function updateGoalkeeperAI(gk, ball, players, stats, dt, audio) {
  const isLeft = gk.team === 'foxes';
  const goalX = isLeft ? PITCH.left : PITCH.right;
  const homeX = isLeft ? PITCH.left + 28 : PITCH.right - 28;
  const hasBall = ball.ownerId === gk.id;

  // Distribute cleanly to an open teammate after brief catch hold
  if (hasBall) {
    gk.facing = isLeft ? 0 : Math.PI;
    applyPlayerMovement(gk, 0, 0, false, true, dt);
    if (gk.gkHoldTimer <= 0) {
      const target = pickSafeOutlet(gk, players);
      const aim = target
        ? Math.atan2(target.y - gk.y, target.x - gk.x)
        : isLeft
          ? 0
          : Math.PI;
      executePass(gk, ball, players, aim, stats);
      audio.playKick(0.52);
    }
    return;
  }

  // Detect fast incoming shot and dive laterally across the line
  const incoming = isLeft ? ball.vx < -250 : ball.vx > 250;
  const distToLine = Math.abs(ball.x - goalX);
  if (incoming && distToLine < 340 && gk.diveTimer <= 0 && gk.tackleCooldown <= 0 && !ball.inGoal) {
    const timeToLine = distToLine / Math.max(220, Math.abs(ball.vx));
    const predY = ball.y + ball.vy * timeToLine;
    const withinMouth = predY > PITCH.goalTop - 16 && predY < PITCH.goalBottom + 16;
    const lateralGap = predY - gk.y;

    if (withinMouth && timeToLine < 0.42 && Math.abs(lateralGap) > 20 && Math.abs(lateralGap) < 112) {
      const diveDir = Math.sign(lateralGap) || 1;
      gk.diveTimer = 0.42;
      gk.diveDirY = diveDir;
      gk.tackleCooldown = 0.9;
      gk.vx = (isLeft ? 1 : -1) * 32;
      gk.vy = diveDir * Math.min(340, 210 + Math.abs(lateralGap) * 1.45);
      applyPlayerMovement(gk, 0, 0, false, false, dt);
      return;
    }
  }

  // Track angle between ball and goal centre, stepping out slightly when ball is close
  const threatFactor = Math.max(0, 1 - distToLine / 480);
  const desiredX = homeX + (isLeft ? 1 : -1) * threatFactor * 20;
  const maxOffset = PITCH.goalHalfH - 18;
  const angleTrackY = PITCH.cy + ((ball.y - PITCH.cy) / (PITCH.height * 0.5)) * maxOffset * (0.65 + threatFactor * 0.48);
  const desiredY = Math.max(PITCH.goalTop + 18, Math.min(PITCH.goalBottom - 18, angleTrackY));

  const dx = desiredX - gk.x;
  const dy = desiredY - gk.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 4) {
    const sprint = threatFactor > 0.45 && dist > 26 && gk.stamina > 25;
    applyPlayerMovement(gk, dx / dist, dy / dist, sprint, false, dt);
  } else {
    applyPlayerMovement(gk, 0, 0, false, false, dt);
  }

  // Keep facing toward the ball when settled
  if (dist < 24) {
    gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
  }
}

function updateFoxTeammateAI(player, ball, players, ballTeam, dt) {
  // Auto-run aggressively onto an incoming Fox pass
  if (ball.passTeam === 'foxes' && ball.passTargetId === player.id) {
    const intercept = projectBallPoint(ball, 0.22);
    moveToward(player, intercept.x, intercept.y, true, false, dt);
    return;
  }

  const attacking = ballTeam === 'foxes';
  const ballProgress = (ball.x - PITCH.left) / PITCH.width;
  let tx = player.homeX;
  let ty = player.homeY;

  if (attacking) {
    // Spread wide and dart into attacking pockets to reward team passing moves
    if (player.role === 'DEF') {
      tx = PITCH.left + Math.max(0.2, Math.min(0.56, ballProgress - 0.24)) * PITCH.width;
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.35;
    } else if (player.role === 'MID_L') {
      tx = PITCH.left + Math.max(0.38, Math.min(0.84, ballProgress + 0.14)) * PITCH.width;
      ty = PITCH.top + PITCH.height * (ball.y < PITCH.cy ? 0.19 : 0.24);
    } else if (player.role === 'MID_R') {
      tx = PITCH.left + Math.max(0.38, Math.min(0.84, ballProgress + 0.14)) * PITCH.width;
      ty = PITCH.top + PITCH.height * (ball.y > PITCH.cy ? 0.81 : 0.76);
    } else if (player.role === 'FWD') {
      tx = PITCH.left + Math.max(0.56, Math.min(0.89, ballProgress + 0.22)) * PITCH.width;
      const counterSide = ball.y < PITCH.cy ? 62 : -62;
      ty = PITCH.cy + counterSide;
    }
    player.runHint = { x: tx, y: ty };
  } else {
    // Compact defensive shape between ball and own goal
    if (player.role === 'DEF') {
      tx = PITCH.left + Math.max(0.14, Math.min(0.42, ballProgress - 0.18)) * PITCH.width;
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.48;
    } else if (player.role === 'MID_L') {
      tx = PITCH.left + Math.max(0.24, Math.min(0.62, ballProgress - 0.04)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.29 + (ball.y - PITCH.cy) * 0.22;
    } else if (player.role === 'MID_R') {
      tx = PITCH.left + Math.max(0.24, Math.min(0.62, ballProgress - 0.04)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.71 + (ball.y - PITCH.cy) * 0.22;
    } else if (player.role === 'FWD') {
      tx = PITCH.left + Math.max(0.42, Math.min(0.68, ballProgress + 0.12)) * PITCH.width;
      ty = PITCH.cy + (PITCH.cy - ball.y) * 0.24;
    }
  }

  const sep = computeTeammateSeparation(player, players, 128);
  const finalX = clampX(tx + sep.x);
  const finalY = clampY(ty + sep.y);
  const dist = Math.hypot(finalX - player.x, finalY - player.y);
  const wantSprint = attacking && dist > 110 && player.stamina > 46;

  moveToward(player, finalX, finalY, wantSprint, false, dt);
  if (dist < 22) {
    player.facing = Math.atan2(ball.y - player.y, ball.x - player.x);
  }
}

function updateHeronOpponentAI(
  player,
  ball,
  players,
  ballTeam,
  isPresser,
  isSecondPresser,
  stats,
  dt,
  rng,
  audio,
) {
  player.aiDecisionTimer = Math.max(0, player.aiDecisionTimer - dt);

  // Active tackle steal check during lunge frames
  if (player.lungeTimer > 0) {
    if (checkTackleSteal(player, ball, players, stats)) {
      audio.playTackle();
    }
    applyPlayerMovement(player, 0, 0, false, false, dt);
    return;
  }

  // On the ball: choose between shooting, passing into space, or dribbling left
  if (ball.ownerId === player.id) {
    const distToFoxGoal = Math.hypot(PITCH.left - player.x, PITCH.cy - player.y);
    const nearestFox = findNearestOpponent(player, players);
    const pressureDist = nearestFox ? Math.hypot(nearestFox.x - player.x, nearestFox.y - player.y) : 999;

    // Shoot when inside attacking shooting range
    if (player.aiDecisionTimer <= 0 && player.x < PITCH.left + 325 && distToFoxGoal < 355) {
      const charge = 0.42 + rng() * 0.42;
      const aimBias = (rng() - 0.5) * 1.4;
      executeShot(player, ball, players, charge, aimBias, stats);
      audio.playShot(charge);
      player.aiDecisionTimer = 0.45;
      return;
    }

    // Pass when pressed or an open teammate is ahead
    if (player.aiDecisionTimer <= 0 && (pressureDist < 88 || (rng() < 0.025 && player.x > PITCH.cx - 120))) {
      const mate = pickForwardPassMate(player, players);
      if (mate) {
        const aim = Math.atan2(mate.y - player.y, mate.x - player.x);
        executePass(player, ball, players, aim, stats);
        audio.playKick(0.55);
        player.aiDecisionTimer = 0.4;
        return;
      }
      player.aiDecisionTimer = 0.24;
    }

    // Dribble toward Foxes goal, gently curving away from the nearest pressing defender
    let dx = PITCH.left + 90 - player.x;
    let dy = PITCH.cy - player.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;

    if (nearestFox && pressureDist < 120) {
      const awayX = (player.x - nearestFox.x) / Math.max(1, pressureDist);
      const awayY = (player.y - nearestFox.y) / Math.max(1, pressureDist);
      dx += awayX * 0.42;
      dy += awayY * 0.92;
      const m = Math.hypot(dx, dy) || 1;
      dx /= m;
      dy /= m;
    }

    const sprint = player.x < PITCH.cx + 120 && player.stamina > 38;
    applyPlayerMovement(player, dx, dy, sprint, true, dt);
    return;
  }

  // Auto-run onto an incoming Heron pass
  if (ball.passTeam === 'herons' && ball.passTargetId === player.id) {
    const intercept = projectBallPoint(ball, 0.22);
    moveToward(player, intercept.x, intercept.y, true, false, dt);
    return;
  }

  // Defending or loose ball: single nearest Heron presses and times tackles
  if (ballTeam !== 'herons' && isPresser) {
    const intercept = projectBallPoint(ball, ball.ownerId === null ? 0.16 : 0.08);
    const distToBall = Math.hypot(ball.x - player.x, ball.y - player.y);

    if (
      ball.ownerId !== null &&
      distToBall < 46 &&
      player.tackleCooldown <= 0 &&
      player.aiDecisionTimer <= 0
    ) {
      if (rng() < 0.34) {
        const result = executeTackle(
          player,
          ball,
          players,
          ball.x - player.x,
          ball.y - player.y,
          stats,
        );
        if (result.hit) audio.playTackle();
        player.tackleCooldown = 1.35;
      }
      player.aiDecisionTimer = 0.44;
      return;
    }

    const sprint = distToBall > 62 && distToBall < 320 && player.stamina > 34;
    moveToward(player, intercept.x, intercept.y, sprint, false, dt);
    return;
  }

  // Second nearest defender shadows the most advanced Fox teammate to cut passing lanes
  if (ballTeam === 'foxes' && isSecondPresser) {
    const threat = findMostAdvancedFox(players, ball.ownerId);
    if (threat) {
      const shadowX = threat.x * 0.62 + ball.x * 0.38 + 26;
      const shadowY = threat.y * 0.62 + ball.y * 0.38;
      moveToward(player, clampX(shadowX), clampY(shadowY), player.stamina > 52, false, dt);
      return;
    }
  }

  // Formation positioning (either supporting Heron attack or holding defensive block)
  const attacking = ballTeam === 'herons';
  const ballProgress = (ball.x - PITCH.left) / PITCH.width;
  let tx = player.homeX;
  let ty = player.homeY;

  if (attacking) {
    if (player.role === 'DEF') {
      tx = PITCH.left + Math.min(0.8, Math.max(0.46, ballProgress + 0.22)) * PITCH.width;
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.35;
    } else if (player.role === 'MID_L') {
      tx = PITCH.left + Math.min(0.66, Math.max(0.18, ballProgress - 0.14)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.23;
    } else if (player.role === 'MID_R') {
      tx = PITCH.left + Math.min(0.66, Math.max(0.18, ballProgress - 0.14)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.77;
    } else if (player.role === 'FWD') {
      tx = PITCH.left + Math.min(0.46, Math.max(0.12, ballProgress - 0.22)) * PITCH.width;
      ty = PITCH.cy + (ball.y < PITCH.cy ? 64 : -64);
    }
  } else {
    if (player.role === 'DEF') {
      tx = PITCH.left + Math.min(0.87, Math.max(0.6, ballProgress + 0.17)) * PITCH.width;
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.48;
    } else if (player.role === 'MID_L') {
      tx = PITCH.left + Math.min(0.76, Math.max(0.4, ballProgress + 0.08)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.3 + (ball.y - PITCH.cy) * 0.24;
    } else if (player.role === 'MID_R') {
      tx = PITCH.left + Math.min(0.76, Math.max(0.4, ballProgress + 0.08)) * PITCH.width;
      ty = PITCH.top + PITCH.height * 0.7 + (ball.y - PITCH.cy) * 0.24;
    } else if (player.role === 'FWD') {
      tx = PITCH.left + Math.min(0.6, Math.max(0.32, ballProgress - 0.12)) * PITCH.width;
      ty = PITCH.cy + (PITCH.cy - ball.y) * 0.25;
    }
  }

  const sep = computeTeammateSeparation(player, players, 122);
  const finalX = clampX(tx + sep.x);
  const finalY = clampY(ty + sep.y);
  const dist = Math.hypot(finalX - player.x, finalY - player.y);
  moveToward(player, finalX, finalY, dist > 130 && player.stamina > 50, false, dt);
}

function moveToward(player, targetX, targetY, sprint, hasBall, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 8) {
    applyPlayerMovement(player, dx / dist, dy / dist, sprint, hasBall, dt);
  } else {
    applyPlayerMovement(player, 0, 0, false, hasBall, dt);
  }
}

function projectBallPoint(ball, seconds) {
  return {
    x: clampX(ball.x + ball.vx * seconds),
    y: clampY(ball.y + ball.vy * seconds),
  };
}

function computeTeammateSeparation(player, players, minSpace) {
  let sx = 0;
  let sy = 0;
  for (const mate of players) {
    if (mate.team !== player.team || mate.id === player.id || mate.role === 'GK') continue;
    const dx = player.x - mate.x;
    const dy = player.y - mate.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.1 && dist < minSpace) {
      const push = ((minSpace - dist) / minSpace) * 68;
      sx += (dx / dist) * push;
      sy += (dy / dist) * push;
    }
  }
  return { x: sx, y: sy };
}

function findNearestOpponent(player, players) {
  let best = null;
  let bestDist = Infinity;
  for (const other of players) {
    if (other.team === player.team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

function findMostAdvancedFox(players, excludeId) {
  let best = null;
  let maxX = -Infinity;
  for (const p of players) {
    if (p.team !== 'foxes' || p.role === 'GK' || p.id === excludeId) continue;
    if (p.x > maxX) {
      maxX = p.x;
      best = p;
    }
  }
  return best;
}

function pickSafeOutlet(gk, players) {
  const dir = TEAMS[gk.team].attackDir;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== gk.team || mate.id === gk.id) continue;
    const nearestOpp = findNearestOpponent(mate, players);
    const space = nearestOpp ? Math.hypot(nearestOpp.x - mate.x, nearestOpp.y - mate.y) : 200;
    const forward = (mate.x - gk.x) * dir;
    const score = space * 1.4 + Math.min(320, forward) * 0.45 - Math.abs(forward - 260) * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function pickForwardPassMate(passer, players) {
  const dir = TEAMS[passer.team].attackDir;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id || mate.role === 'GK') continue;
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (dist < 70 || dist > 460) continue;
    const forward = (mate.x - passer.x) * dir;
    if (forward < -45) continue;
    const opp = findNearestOpponent(mate, players);
    const openness = opp ? Math.min(200, Math.hypot(opp.x - mate.x, opp.y - mate.y)) : 160;
    const score = forward * 0.65 + openness * 0.9 - Math.abs(dist - 210) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function clampX(x) {
  return Math.max(PITCH.left + 32, Math.min(PITCH.right - 32, x));
}

function clampY(y) {
  return Math.max(PITCH.top + 28, Math.min(PITCH.bottom - 28, y));
}
