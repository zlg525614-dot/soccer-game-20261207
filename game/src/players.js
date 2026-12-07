// Team rosters, 5v5 formations, movement, stamina, passing, shooting, tackles, auto-switch, and player art.

import { PITCH } from './pitch.js';

export const PLAYER_RADIUS = 16.5;

export const TEAMS = {
  foxes: {
    id: 'foxes',
    name: 'Ember Foxes',
    short: 'FOX',
    attackDir: 1,
    shirt: '#f04e23',
    shirtDark: '#b91c1c',
    stripe: '#fdba74',
    shorts: '#f8fafc',
    gkShirt: '#eab308',
    gkDark: '#854d0e',
    glove: '#ffffff',
    accent: '#fb923c',
    roster: [
      { number: 1, name: 'Rowan', role: 'GK', hair: '#3b2417', skin: '#f1c29b', homeX: 0.032, homeY: 0.5 },
      { number: 4, name: 'Bram', role: 'DEF', hair: '#1e1b18', skin: '#c68b59', homeX: 0.23, homeY: 0.5 },
      { number: 7, name: 'Pip', role: 'MID_L', hair: '#7c3f1c', skin: '#f5cfa8', homeX: 0.37, homeY: 0.25 },
      { number: 10, name: 'Cinder', role: 'MID_R', hair: '#4a2e1f', skin: '#e0a97e', homeX: 0.37, homeY: 0.75 },
      { number: 9, name: 'Vixen', role: 'FWD', hair: '#9a3412', skin: '#f4c7a1', homeX: 0.455, homeY: 0.5 },
    ],
  },
  herons: {
    id: 'herons',
    name: 'Azure Herons',
    short: 'HER',
    attackDir: -1,
    shirt: '#1d6fe8',
    shirtDark: '#1e3a8a',
    stripe: '#93c5fd',
    shorts: '#f8fafc',
    gkShirt: '#8b5cf6',
    gkDark: '#4c1d95',
    glove: '#ecfdf5',
    accent: '#60a5fa',
    roster: [
      { number: 1, name: 'Reed', role: 'GK', hair: '#27272a', skin: '#e6b891', homeX: 0.968, homeY: 0.5 },
      { number: 4, name: 'Brook', role: 'DEF', hair: '#1c1917', skin: '#b57b4c', homeX: 0.77, homeY: 0.5 },
      { number: 7, name: 'Gale', role: 'MID_L', hair: '#a16207', skin: '#f5d0ad', homeX: 0.63, homeY: 0.25 },
      { number: 8, name: 'Crest', role: 'MID_R', hair: '#3f2a1d', skin: '#d49a6a', homeX: 0.63, homeY: 0.75 },
      { number: 9, name: 'Skye', role: 'FWD', hair: '#1f2937', skin: '#f0c097', homeX: 0.545, homeY: 0.5 },
    ],
  },
};

export function createTeams() {
  const players = [];
  let nextId = 1;
  for (const teamId of ['foxes', 'herons']) {
    const team = TEAMS[teamId];
    for (const spec of team.roster) {
      const hx = PITCH.left + spec.homeX * PITCH.width;
      const hy = PITCH.top + spec.homeY * PITCH.height;
      players.push({
        id: nextId,
        team: teamId,
        number: spec.number,
        name: spec.name,
        role: spec.role,
        hair: spec.hair,
        skin: spec.skin,
        homeX: hx,
        homeY: hy,
        x: hx,
        y: hy,
        vx: 0,
        vy: 0,
        r: PLAYER_RADIUS,
        facing: team.attackDir > 0 ? 0 : Math.PI,
        stamina: 100,
        sprinting: false,
        stride: nextId * 0.9,
        kickCooldown: 0,
        tackleCooldown: 0,
        lungeTimer: 0,
        lungeDx: 0,
        lungeDy: 0,
        stunTimer: 0,
        diveTimer: 0,
        diveDirY: 0,
        gkHoldTimer: 0,
        shotCharge: 0,
        chargingShot: false,
        celebrating: false,
        runHint: null,
        aiDecisionTimer: 0,
      });
      nextId += 1;
    }
  }
  return players;
}

export function resetKickoffFormation(players, kickoffTeam = 'foxes') {
  for (const p of players) {
    let x = p.homeX;
    let y = p.homeY;
    if (p.role === 'FWD') {
      if (p.team === kickoffTeam) {
        x = PITCH.cx + (p.team === 'foxes' ? -38 : 38);
      } else {
        x = PITCH.cx + (p.team === 'foxes' ? -108 : 108);
      }
    } else if (p.role === 'MID_L') {
      x = PITCH.cx + (p.team === 'foxes' ? -128 : 128);
      y = PITCH.cy - 142;
    } else if (p.role === 'MID_R') {
      x = PITCH.cx + (p.team === 'foxes' ? -128 : 128);
      y = PITCH.cy + 142;
    } else if (p.role === 'DEF') {
      x = PITCH.cx + (p.team === 'foxes' ? -286 : 286);
      y = PITCH.cy;
    } else if (p.role === 'GK') {
      x = p.team === 'foxes' ? PITCH.left + 26 : PITCH.right - 26;
      y = PITCH.cy;
    }
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'foxes' ? 0 : Math.PI;
    p.sprinting = false;
    p.kickCooldown = 0;
    p.tackleCooldown = 0;
    p.lungeTimer = 0;
    p.stunTimer = 0;
    p.diveTimer = 0;
    p.diveDirY = 0;
    p.gkHoldTimer = 0;
    p.shotCharge = 0;
    p.chargingShot = false;
    p.celebrating = false;
    p.runHint = null;
    p.aiDecisionTimer = 0.65;
    p.stamina = Math.min(100, Math.max(70, p.stamina + 25));
  }
}

export function getControlledPlayer(players, controlledId) {
  return (
    players.find((p) => p.id === controlledId && p.team === 'foxes') ||
    players.find((p) => p.team === 'foxes' && p.role === 'FWD') ||
    players[0]
  );
}

export function applyPlayerMovement(player, moveX, moveY, wantSprint, hasBall, dt) {
  if (player.kickCooldown > 0) player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
  if (player.gkHoldTimer > 0) player.gkHoldTimer = Math.max(0, player.gkHoldTimer - dt);

  if (player.diveTimer > 0) {
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.exp(-3.6 * dt);
    player.vy *= Math.exp(-2.8 * dt);
    clampPlayerToPitch(player);
    return;
  }

  if (player.lungeTimer > 0) {
    player.lungeTimer = Math.max(0, player.lungeTimer - dt);
    const lungeSpeed = 365 * (0.45 + 0.55 * (player.lungeTimer / 0.22));
    player.vx = player.lungeDx * lungeSpeed;
    player.vy = player.lungeDy * lungeSpeed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.stride += dt * 16;
    clampPlayerToPitch(player);
    return;
  }

  const moving = Math.hypot(moveX, moveY) > 0.05;
  const canSprint = wantSprint && moving && player.stamina > 3 && player.stunTimer <= 0;
  player.sprinting = canSprint;

  // Stamina drain when sprinting, recovery when jogging or standing
  if (canSprint) {
    player.stamina = Math.max(0, player.stamina - 27 * dt);
  } else if (moving) {
    player.stamina = Math.min(100, player.stamina + 14.5 * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + 26 * dt);
  }

  const isGk = player.role === 'GK';
  const fatigueFactor = player.stamina < 28 ? 0.74 + (player.stamina / 28) * 0.26 : 1;
  const baseSpeed = isGk ? 208 : 216;
  const sprintBoost = isGk ? 1.24 : 1.44;
  const ballFactor = hasBall ? 0.92 : 1;
  const stunFactor = player.stunTimer > 0 ? 0.28 : 1;
  const chargeFactor = player.chargingShot ? 0.84 : 1;

  const targetSpeed =
    baseSpeed * (canSprint ? sprintBoost : 1) * fatigueFactor * ballFactor * stunFactor * chargeFactor;

  const desiredVx = moving ? moveX * targetSpeed : 0;
  const desiredVy = moving ? moveY * targetSpeed : 0;
  const accel = moving ? 13.5 : 10.5;
  const blend = Math.min(1, accel * dt);

  player.vx += (desiredVx - player.vx) * blend;
  player.vy += (desiredVy - player.vy) * blend;

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 18) {
    const targetAngle = Math.atan2(player.vy, player.vx);
    player.facing = lerpAngle(player.facing, targetAngle, Math.min(1, dt * 14));
    player.stride += (speed * dt) / 14;
  }

  clampPlayerToPitch(player);
}

export function resolvePlayerCollisions(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.r + b.r - 1.5;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.0001 && dist < minDist) {
        const overlap = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        clampPlayerToPitch(a);
        clampPlayerToPitch(b);
      }
    }
  }
}

export function resolveBallCapture(players, ball, stats) {
  if (ball.inGoal) return null;
  if (ball.ownerId !== null) return null;

  let winner = null;
  let bestDist = Infinity;

  for (const p of players) {
    if (p.stunTimer > 0 || p.kickCooldown > 0) continue;
    const maxZ = p.role === 'GK' ? 48 : 22;
    if (ball.z > maxZ) continue;
    const reach = p.role === 'GK' && p.diveTimer > 0 ? p.r + ball.r + 18 : p.r + ball.r + 6.5;
    const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (dist < reach && dist < bestDist) {
      bestDist = dist;
      winner = p;
    }
  }

  if (!winner) return null;

  // Hard shots deflect off outfield blockers rather than sticking magnetically to their boots
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (winner.role !== 'GK' && ball.isShot && ball.shotTeam !== winner.team && ballSpeed > 340) {
    const nx = (ball.x - winner.x) / Math.max(1, bestDist);
    const ny = (ball.y - winner.y) / Math.max(1, bestDist);
    ball.vx = nx * (ballSpeed * 0.42) + ball.vx * 0.12;
    ball.vy = ny * (ballSpeed * 0.42) + ball.vy * 0.12;
    ball.vz = Math.max(ball.vz * 0.55, 85);
    ball.isShot = false;
    ball.shotTeam = null;
    ball.lastTouchTeam = winner.team;
    ball.lastTouchPlayerId = winner.id;
    winner.kickCooldown = 0.25;
    return { type: 'block', player: winner };
  }

  // Goalkeeper parries super-fast corner shots instead of magnetically gluing them
  if (winner.role === 'GK' && ball.isShot && ball.shotTeam !== winner.team && ballSpeed > 520) {
    const outX = winner.team === 'foxes' ? 1 : -1;
    const deflectY = ball.y >= winner.y ? 1 : -1;
    ball.vx = outX * (230 + ballSpeed * 0.22);
    ball.vy = deflectY * (195 + Math.min(180, Math.abs(ball.y - winner.y) * 5));
    ball.vz = 95;
    ball.isShot = false;
    ball.shotTeam = null;
    ball.passTargetId = null;
    ball.lastTouchTeam = winner.team;
    ball.lastTouchPlayerId = winner.id;
    winner.kickCooldown = 0.28;
    stats[winner.team].saves += 1;
    return { type: 'save', player: winner };
  }

  ball.ownerId = winner.id;
  ball.isShot = false;
  ball.shotTeam = null;
  ball.passTargetId = null;
  ball.passTeam = null;
  ball.passTimer = 0;
  ball.lastTouchTeam = winner.team;
  ball.lastTouchPlayerId = winner.id;
  ball.lastTouchName = winner.name;
  ball.lastTouchNumber = winner.number;
  ball.z = 0;
  ball.vz = 0;

  if (winner.role === 'GK') {
    winner.gkHoldTimer = 0.62;
    if (ballSpeed > 260) stats[winner.team].saves += 1;
  }

  return { type: 'capture', player: winner };
}

export function findBestPassTarget(passer, aimAngle, players, maxConeRad = 0.68) {
  const aimX = Math.cos(aimAngle);
  const aimY = Math.sin(aimAngle);
  let best = null;
  let bestScore = -Infinity;

  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 620) continue;
    const dot = (dx * aimX + dy * aimY) / dist;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    if (angle > maxConeRad) continue;

    // Slight bonus for forward and medium-range teammates, small penalty for GK
    const attackDir = TEAMS[passer.team].attackDir;
    const forwardBonus = (dx * attackDir) / 600;
    const distScore = 1 - Math.abs(dist - 230) / 520;
    const gkPenalty = mate.role === 'GK' ? -0.45 : 0;
    const score = dot * 2.4 + distScore * 0.55 + forwardBonus * 0.35 + gkPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function executePass(passer, ball, players, aimAngle, stats) {
  const target = findBestPassTarget(passer, aimAngle, players, 0.72);
  let dirX = Math.cos(aimAngle);
  let dirY = Math.sin(aimAngle);
  let speed = 520;

  if (target) {
    // Lead the pass slightly ahead of a moving receiver so they stride onto it
    const rawDist = Math.hypot(target.x - passer.x, target.y - passer.y);
    const travelEst = Math.min(0.45, rawDist / 560);
    const leadX = Math.max(
      PITCH.left + 26,
      Math.min(PITCH.right - 26, target.x + target.vx * travelEst * 0.58),
    );
    const leadY = Math.max(
      PITCH.top + 26,
      Math.min(PITCH.bottom - 26, target.y + target.vy * travelEst * 0.58),
    );
    const dx = leadX - passer.x;
    const dy = leadY - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    dirX = dx / d;
    dirY = dy / d;
    speed = Math.max(430, Math.min(650, 320 + d * 0.85));
    ball.passTargetId = target.id;
    ball.passTeam = passer.team;
    ball.passTimer = Math.min(1.15, d / speed + 0.38);
  } else {
    ball.passTargetId = null;
    ball.passTeam = null;
    ball.passTimer = 0;
  }

  ball.ownerId = null;
  ball.x = passer.x + dirX * (passer.r + ball.r + 4);
  ball.y = passer.y + dirY * (passer.r + ball.r + 4);
  ball.z = 1;
  ball.vx = dirX * speed;
  ball.vy = dirY * speed;
  ball.vz = 58; // crisp lively turf hop on passes
  ball.isShot = false;
  ball.shotTeam = null;
  ball.lastTouchTeam = passer.team;
  ball.lastTouchPlayerId = passer.id;
  ball.lastTouchName = passer.name;
  ball.lastTouchNumber = passer.number;

  passer.facing = Math.atan2(dirY, dirX);
  passer.kickCooldown = 0.24;
  passer.chargingShot = false;
  passer.shotCharge = 0;
  stats[passer.team].passes += 1;

  return target;
}

export function executeShot(shooter, ball, players, charge, aimYBias, stats) {
  const clamped = Math.max(0.12, Math.min(1, charge));
  const attackDir = TEAMS[shooter.team].attackDir;
  const targetGoalX = attackDir > 0 ? PITCH.right + 16 : PITCH.left - 16;

  // Locate opposing keeper to subtly bend neutral shots toward the open corner
  const oppGk = players.find((p) => p.team !== shooter.team && p.role === 'GK');
  let targetY = PITCH.cy;
  if (Math.abs(aimYBias) > 0.15) {
    targetY = PITCH.cy + aimYBias * (PITCH.goalHalfH - 17);
  } else if (oppGk) {
    targetY = oppGk.y > PITCH.cy ? PITCH.goalTop + 21 : PITCH.goalBottom - 21;
  }

  const dx = targetGoalX - shooter.x;
  const dy = targetY - shooter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  // Stronger finishing punch when close to goal; low stamina weakens shots
  const boxProximity = Math.max(0, 1 - dist / 460);
  const staminaScale = shooter.stamina < 30 ? 0.76 + (shooter.stamina / 30) * 0.24 : 1;
  const speed = (555 + clamped * 290 + boxProximity * 85) * staminaScale;
  const loftVz = (175 + clamped * 210) * (0.85 + 0.15 * staminaScale);

  ball.ownerId = null;
  ball.x = shooter.x + dirX * (shooter.r + ball.r + 5);
  ball.y = shooter.y + dirY * (shooter.r + ball.r + 5);
  ball.z = 4;
  ball.vx = dirX * speed;
  ball.vy = dirY * speed;
  ball.vz = loftVz;
  ball.isShot = true;
  ball.shotTeam = shooter.team;
  ball.passTargetId = null;
  ball.passTeam = null;
  ball.passTimer = 0;
  ball.lastTouchTeam = shooter.team;
  ball.lastTouchPlayerId = shooter.id;
  ball.lastTouchName = shooter.name;
  ball.lastTouchNumber = shooter.number;

  shooter.facing = Math.atan2(dirY, dirX);
  shooter.kickCooldown = 0.34;
  shooter.chargingShot = false;
  shooter.shotCharge = 0;
  shooter.stamina = Math.max(0, shooter.stamina - 6);
  stats[shooter.team].shots += 1;

  return { speed, charge: clamped };
}

export function executeTackle(tackler, ball, players, dirX, dirY, stats) {
  if (tackler.tackleCooldown > 0 || tackler.stunTimer > 0) return { hit: false, lunged: false };
  const mag = Math.hypot(dirX, dirY);
  const lx = mag > 0.05 ? dirX / mag : Math.cos(tackler.facing);
  const ly = mag > 0.05 ? dirY / mag : Math.sin(tackler.facing);

  tackler.lungeTimer = 0.22;
  tackler.lungeDx = lx;
  tackler.lungeDy = ly;
  tackler.facing = Math.atan2(ly, lx);
  tackler.tackleCooldown = 0.68;
  tackler.stamina = Math.max(0, tackler.stamina - 7.5);

  const hit = checkTackleSteal(tackler, ball, players, stats);
  return { hit, lunged: true };
}

export function checkTackleSteal(tackler, ball, players, stats) {
  if (ball.inGoal || ball.z > 20) return false;
  const distToBall = Math.hypot(ball.x - tackler.x, ball.y - tackler.y);
  if (distToBall > tackler.r + ball.r + 22) return false;

  if (ball.ownerId !== null && ball.ownerId !== tackler.id) {
    const carrier = players.find((p) => p.id === ball.ownerId);
    if (!carrier || carrier.team === tackler.team) return false;
    if (carrier.role === 'GK' && carrier.gkHoldTimer > 0) return false;

    // Steal or poke loose!
    carrier.stunTimer = 0.48;
    carrier.kickCooldown = 0.45;
    carrier.chargingShot = false;
    carrier.shotCharge = 0;

    ball.ownerId = null;
    ball.vx = Math.cos(tackler.facing) * 245;
    ball.vy = Math.sin(tackler.facing) * 245;
    ball.vz = 42;
    ball.isShot = false;
    ball.lastTouchTeam = tackler.team;
    ball.lastTouchPlayerId = tackler.id;
    ball.lastTouchName = tackler.name;
    ball.lastTouchNumber = tackler.number;
    tackler.kickCooldown = 0.14;
    stats[tackler.team].tackles += 1;
    return true;
  }

  return false;
}

export function updateAutoSwitch(players, ball, currentId, switchCooldown, dt) {
  let nextCooldown = Math.max(0, switchCooldown - dt);

  // Always control a Fox who holds the ball
  if (ball.ownerId !== null) {
    const owner = players.find((p) => p.id === ball.ownerId);
    if (owner && owner.team === 'foxes' && owner.role !== 'GK') {
      return { id: owner.id, cooldown: 0.12 };
    }
  }

  // Smoothly switch to the Fox receiving a ground pass
  if (ball.passTeam === 'foxes' && ball.passTargetId !== null) {
    const receiver = players.find((p) => p.id === ball.passTargetId);
    if (receiver && receiver.role !== 'GK' && receiver.id !== currentId) {
      return { id: receiver.id, cooldown: 0.22 };
    }
  }

  if (nextCooldown > 0) {
    return { id: currentId, cooldown: nextCooldown };
  }

  const foxesOutfield = players.filter((p) => p.team === 'foxes' && p.role !== 'GK');
  const current = foxesOutfield.find((p) => p.id === currentId) || foxesOutfield[0];
  const currentDist = Math.hypot(ball.x - current.x, ball.y - current.y);

  let closest = current;
  let closestDist = currentDist;
  for (const mate of foxesOutfield) {
    const d = Math.hypot(ball.x - mate.x, ball.y - mate.y);
    if (d < closestDist) {
      closestDist = d;
      closest = mate;
    }
  }

  if (closest.id !== current.id && closestDist < currentDist * 0.8 - 14) {
    return { id: closest.id, cooldown: 0.3 };
  }

  return { id: current.id, cooldown: 0 };
}

export function forceSwitchNearest(players, ball, currentId) {
  const candidates = players
    .filter((p) => p.team === 'foxes' && p.role !== 'GK' && p.id !== currentId)
    .sort((a, b) => Math.hypot(ball.x - a.x, ball.y - a.y) - Math.hypot(ball.x - b.x, ball.y - b.y));
  return candidates[0]?.id ?? currentId;
}

function clampPlayerToPitch(player) {
  const marginX = player.role === 'GK' ? 10 : 14;
  const marginY = 14;
  player.x = Math.max(PITCH.left + marginX, Math.min(PITCH.right - marginX, player.x));
  player.y = Math.max(PITCH.top + marginY, Math.min(PITCH.bottom - marginY, player.y));
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

export function drawPlayers(ctx, players, ball, controlledId, aimAngle, time) {
  // Subtle tactical off-ball run chevrons & pass receiver lock-on ring first (under players)
  for (const p of players) {
    if (ball.passTargetId === p.id && ball.passTeam === 'foxes') {
      drawReceiverIndicator(ctx, p, time);
    } else if (p.team === 'foxes' && p.id !== controlledId && p.runHint) {
      drawRunHintChevron(ctx, p, p.runHint, time);
    }
  }

  // Draw sorted top-to-bottom for subtle 2.5D overlap feel
  const ordered = [...players].sort((a, b) => a.y - b.y);
  for (const p of ordered) {
    const isControlled = p.id === controlledId;
    if (isControlled) {
      drawControlledRing(ctx, p, aimAngle, time);
    }
    drawSinglePlayer(ctx, p, isControlled, time);
  }
}

function drawReceiverIndicator(ctx, player, time) {
  const pulse = 1 + Math.sin(time * 12) * 0.09;
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(player.x, player.y, (player.r + 12) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Forward run arrow showing receiver striding onto the pass
  const ang = player.facing;
  const startR = player.r + 17;
  const tipR = player.r + 34;
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(ang) * startR, player.y + Math.sin(ang) * startR);
  ctx.lineTo(player.x + Math.cos(ang) * tipR, player.y + Math.sin(ang) * tipR);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(ang) * (tipR + 5), player.y + Math.sin(ang) * (tipR + 5));
  ctx.lineTo(player.x + Math.cos(ang + 0.38) * (tipR - 5), player.y + Math.sin(ang + 0.38) * (tipR - 5));
  ctx.lineTo(player.x + Math.cos(ang - 0.38) * (tipR - 5), player.y + Math.sin(ang - 0.38) * (tipR - 5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRunHintChevron(ctx, player, target, time) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 42) return;
  const ang = Math.atan2(dy, dx);
  const pulse = 0.28 + 0.14 * Math.sin(time * 6 + player.id);

  ctx.save();
  ctx.translate(player.x + Math.cos(ang) * (player.r + 18), player.y + Math.sin(ang) * (player.r + 18));
  ctx.rotate(ang);
  ctx.strokeStyle = `rgba(254, 249, 195, ${Math.min(0.82, pulse + 0.32)})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(2, 0);
  ctx.lineTo(-6, 6);
  ctx.moveTo(2, -5.5);
  ctx.lineTo(9, 0);
  ctx.lineTo(2, 5.5);
  ctx.stroke();
  ctx.restore();
}

function drawControlledRing(ctx, player, aimAngle, time) {
  const pulse = 1 + Math.sin(time * 7) * 0.04;
  const ringR = (player.r + 8) * pulse;

  ctx.save();
  // Soft inner glow under controlled Fox
  ctx.fillStyle = 'rgba(254, 240, 138, 0.15)';
  ctx.beginPath();
  ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp bright ring
  ctx.strokeStyle = player.sprinting ? '#fde047' : '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Directional aim chevron triangle
  const tipD = ringR + 11;
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(aimAngle) * tipD, player.y + Math.sin(aimAngle) * tipD);
  ctx.lineTo(
    player.x + Math.cos(aimAngle + 0.25) * (ringR + 2),
    player.y + Math.sin(aimAngle + 0.25) * (ringR + 2),
  );
  ctx.lineTo(
    player.x + Math.cos(aimAngle - 0.25) * (ringR + 2),
    player.y + Math.sin(aimAngle - 0.25) * (ringR + 2),
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle curved under-foot stamina arc
  const frac = Math.max(0, Math.min(1, player.stamina / 100));
  const arcR = player.r + 13;
  const startA = Math.PI * 0.22;
  const endA = Math.PI * 0.78;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(player.x, player.y + 3, arcR, startA, endA);
  ctx.stroke();

  ctx.strokeStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 3, arcR, startA, startA + (endA - startA) * frac);
  ctx.stroke();

  // Radial shot power charge bar right beside player when charging K / Space
  if (player.chargingShot && player.shotCharge > 0.02) {
    const ch = Math.min(1, player.shotCharge);
    const chR = player.r + 17;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, chR, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();

    ctx.strokeStyle = ch > 0.78 ? '#ef4444' : ch > 0.42 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(player.x, player.y, chR, -Math.PI * 0.85, -Math.PI * 0.85 + Math.PI * 0.7 * ch);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSinglePlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  const isGk = p.role === 'GK';
  const shirt = isGk ? team.gkShirt : team.shirt;
  const shirtDark = isGk ? team.gkDark : team.shirtDark;
  const speed = Math.hypot(p.vx, p.vy);
  const diving = p.diveTimer > 0;
  const celebBounce = p.celebrating ? Math.abs(Math.sin(time * 10 + p.id)) * 5 : 0;

  ctx.save();
  ctx.translate(p.x, p.y - celebBounce);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(7, 26, 14, 0.36)';
  ctx.beginPath();
  if (diving) {
    ctx.ellipse(2, 6 + celebBounce, 12, 26, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(2, 6 + celebBounce, p.r * 1.05, p.r * 0.82, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  if (diving) {
    drawDivingKeeper(ctx, p, shirt, shirtDark, team.shorts, team.glove);
    ctx.restore();
    return;
  }

  const rot = p.facing;
  const swing = speed > 16 ? Math.sin(p.stride) * Math.min(8, speed * 0.028) : 0;

  ctx.save();
  ctx.rotate(rot);

  // Animated dark soccer boots
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(swing + 4, -7.2, 5.8, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(-swing + 4, 7.2, 5.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white shorts clearly visible behind & beneath jersey
  ctx.fillStyle = team.shorts;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-7.2, 0, 9.8, 12.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arms / raised celebrating arms / GK gloves
  const armReach = p.celebrating ? 11.5 : p.lungeTimer > 0 ? 10 : 4.5;
  ctx.fillStyle = isGk ? team.glove : p.skin;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(armReach, -15.8, isGk ? 4.5 : 3.3, 0, Math.PI * 2);
  ctx.arc(armReach, 15.8, isGk ? 4.5 : 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Athletic rounded jersey torso & shoulder pads
  ctx.fillStyle = shirt;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(1.5, 0, 12.8, 17.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark shoulder cuff trim
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shirtDark;
  ctx.fillRect(-13, -18, 30, 6.2);
  ctx.fillRect(-13, 11.8, 30, 6.2);

  // Central contrast kit stripe
  if (!isGk) {
    ctx.fillStyle = team.stripe;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(-12, -3.8, 26, 7.6);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Re-stroke clean silhouette outline
  ctx.beginPath();
  ctx.ellipse(1.5, 0, 12.8, 17.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Head offset clearly forward toward facing direction
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(7.8, 0, 6.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap on back/top of head for instant facing clarity
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(6.3, 0, 5.5, Math.PI * 0.48, Math.PI * 1.52);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Upright crisp jersey number centered on back of shirt, clearly separated from head
  const numX = -Math.cos(rot) * 4.8;
  const numY = -Math.sin(rot) * 4.8 + 0.5;
  ctx.font = '900 11.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeText(String(p.number), numX, numY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), numX, numY);

  // Brief star indicator if stunned by a crisp tackle
  if (p.stunTimer > 0.05) {
    const spin = time * 9;
    ctx.fillStyle = '#fde047';
    for (let k = 0; k < 2; k += 1) {
      const a = spin + k * Math.PI;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 14, -18 + Math.sin(a) * 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny indicator triangle above controlled player's head
  if (isControlled) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -p.r - 8);
    ctx.lineTo(-5.5, -p.r - 16);
    ctx.lineTo(5.5, -p.r - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawDivingKeeper(ctx, p, shirt, shirtDark, shorts, glove) {
  const dirY = p.diveDirY >= 0 ? 1 : -1;
  ctx.save();
  ctx.rotate(dirY > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

  // Trailing legs & boots
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-26, -5, 7, 4);
  ctx.fillRect(-25, 1, 7, 4);

  // White shorts
  ctx.fillStyle = shorts;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-13, 0, 9, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stretched jersey torso
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(2, 0, 14, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(8, -8);
  ctx.moveTo(-4, 8);
  ctx.lineTo(8, 8);
  ctx.stroke();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(2, 0, 14, 10.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Outstretched diagonal arms & crisp keeper gloves (natural diving reach silhouette)
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, -7);
  ctx.lineTo(25, -11);
  ctx.moveTo(9, 7);
  ctx.lineTo(23, 10);
  ctx.stroke();
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(9, -7);
  ctx.lineTo(25, -11);
  ctx.moveTo(9, 7);
  ctx.lineTo(23, 10);
  ctx.stroke();

  ctx.fillStyle = glove;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(27.5, -11.5, 5.2, 3.6, -0.25, 0, Math.PI * 2);
  ctx.ellipse(25.5, 10.5, 5.2, 3.6, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head angled slightly toward pitch
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(13, 0, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(11.4, 0, 5.2, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();

  // Small jersey number on back
  ctx.save();
  ctx.rotate(dirY > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(String(p.number), 0, dirY > 0 ? -1 : 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), 0, dirY > 0 ? -1 : 1);
  ctx.restore();

  ctx.restore();
}

export function drawTeamCrest(ctx, teamId, cx, cy, size) {
  const isFox = teamId === 'foxes';
  ctx.save();
  ctx.translate(cx, cy);

  // Shield shape
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.88, -size * 0.65);
  ctx.lineTo(size * 0.78, size * 0.25);
  ctx.quadraticCurveTo(0, size * 1.02, 0, size * 1.02);
  ctx.quadraticCurveTo(0, size * 1.02, -size * 0.78, size * 0.25);
  ctx.lineTo(-size * 0.88, -size * 0.65);
  ctx.closePath();

  ctx.fillStyle = isFox ? '#ea580c' : '#1d6fe8';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, size * 0.13);
  ctx.stroke();

  if (isFox) {
    // Original geometric fox head & ears emblem
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.45);
    ctx.lineTo(-size * 0.14, -size * 0.16);
    ctx.lineTo(size * 0.14, -size * 0.16);
    ctx.lineTo(size * 0.5, -size * 0.45);
    ctx.lineTo(size * 0.42, size * 0.18);
    ctx.lineTo(0, size * 0.58);
    ctx.lineTo(-size * 0.42, size * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(0, size * 0.36, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Original geometric heron wing & beak emblem
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.moveTo(-size * 0.52, size * 0.25);
    ctx.quadraticCurveTo(-size * 0.22, -size * 0.42, size * 0.48, -size * 0.36);
    ctx.lineTo(size * 0.12, -size * 0.04);
    ctx.lineTo(size * 0.46, size * 0.08);
    ctx.quadraticCurveTo(0, size * 0.38, -size * 0.52, size * 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(size * 0.12, -size * 0.32);
    ctx.lineTo(size * 0.58, -size * 0.42);
    ctx.lineTo(size * 0.24, -size * 0.18);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
