// Deterministic seeded PRNG and ?shot= query-param staging for reproducible real-render screenshots.

import { PITCH, setStaticNetBulge } from './pitch.js';
import { resetKickoffFormation } from './players.js';
import { spawnConfetti } from './ui.js';

export function createSeededRandom(seedInput = 1) {
  let state = (Math.floor(Number(seedInput)) || 1) >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseShotParams(search = window.location.search) {
  const params = new URLSearchParams(search);
  const rawShot = (params.get('shot') || '').trim().toLowerCase();
  const validShots = new Set(['start', 'play', 'goal', 'end']);
  const shot = validShots.has(rawShot) ? rawShot : null;
  const seedRaw = Number(params.get('seed'));
  const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : 1;
  return { shot, seed };
}

function findPlayer(players, team, role) {
  return players.find((p) => p.team === team && p.role === role);
}

function placePlayer(player, x, y, facing, extras = {}) {
  if (!player) return;
  player.x = x;
  player.y = y;
  player.facing = facing;
  player.vx = extras.vx ?? 0;
  player.vy = extras.vy ?? 0;
  player.stamina = extras.stamina ?? 88;
  player.sprinting = Boolean(extras.sprinting);
  player.stride = extras.stride ?? 1.1;
  player.diveTimer = extras.diveTimer ?? 0;
  player.diveDirY = extras.diveDirY ?? 0;
  player.lungeTimer = extras.lungeTimer ?? 0;
  player.celebrating = Boolean(extras.celebrating);
  player.runHint = extras.runHint ?? null;
  player.chargingShot = Boolean(extras.chargingShot);
  player.shotCharge = extras.shotCharge ?? 0;
}

export function applyShotState(state, shotName, seed) {
  const rng = createSeededRandom(seed * 997 + 17);
  state.confetti.length = 0;
  state.scorePop.foxes = 0;
  state.scorePop.herons = 0;
  state.shakeTimer = 0;
  state.toast = null;

  if (shotName === 'start') {
    state.mode = 'TITLE';
    state.time = 0.65;
    state.timeRemaining = 180;
    state.score.foxes = 0;
    state.score.herons = 0;
    state.lastGoal = null;
    state.goalTimer = 0;
    state.goalLog = [];
    resetKickoffFormation(state.players, 'foxes');
    const foxFwd = findPlayer(state.players, 'foxes', 'FWD');
    state.controlledId = foxFwd.id;
    state.aimAngle = 0;
    state.ball.x = PITCH.cx;
    state.ball.y = PITCH.cy;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.ownerId = null;
    state.ball.trail = [];
    state.ball.inGoal = false;
    return;
  }

  if (shotName === 'play') {
    // Crisp mid-attack build-up: Foxes #10 Cinder threads a splitting ground pass into the box for #9 Vixen
    state.mode = 'PLAYING';
    state.time = 66.2;
    state.timeRemaining = 114;
    state.score.foxes = 0;
    state.score.herons = 0;
    state.lastGoal = null;
    state.goalTimer = 0;
    state.stats.foxes = { shots: 3, passes: 11, tackles: 3, saves: 1, possTime: 39 };
    state.stats.herons = { shots: 2, passes: 8, tackles: 2, saves: 2, possTime: 27 };

    const fGk = findPlayer(state.players, 'foxes', 'GK');
    const fDef = findPlayer(state.players, 'foxes', 'DEF');
    const fMidL = findPlayer(state.players, 'foxes', 'MID_L');
    const fMidR = findPlayer(state.players, 'foxes', 'MID_R');
    const fFwd = findPlayer(state.players, 'foxes', 'FWD');

    const hGk = findPlayer(state.players, 'herons', 'GK');
    const hDef = findPlayer(state.players, 'herons', 'DEF');
    const hMidL = findPlayer(state.players, 'herons', 'MID_L');
    const hMidR = findPlayer(state.players, 'herons', 'MID_R');
    const hFwd = findPlayer(state.players, 'herons', 'FWD');

    placePlayer(fGk, PITCH.left + 32, PITCH.cy + 6, 0.05, { stamina: 98 });
    placePlayer(fDef, 520, 428, -0.06, { vx: 110, vy: -10, stamina: 86, runHint: { x: 640, y: 420 } });
    placePlayer(fMidL, 845, 224, 0.28, { vx: 195, vy: 55, stamina: 76, runHint: { x: 990, y: 266 } });
    placePlayer(fMidR, 742, 504, -0.46, { vx: 140, vy: -60, stamina: 72, stride: 2.3 });
    placePlayer(fFwd, 964, 362, 0.14, {
      vx: 275,
      vy: 28,
      stamina: 64,
      sprinting: true,
      stride: 1.5,
    });

    placePlayer(hGk, PITCH.right - 34, PITCH.cy - 18, Math.PI + 0.18, { vx: 0, vy: -45, stamina: 96 });
    placePlayer(hDef, 996, 434, -2.18, { vx: -140, vy: -150, stamina: 70, lungeTimer: 0.08 });
    placePlayer(hMidL, 822, 312, 0.42, { vx: 185, vy: 75, stamina: 78 });
    placePlayer(hMidR, 704, 548, -0.42, { vx: 210, vy: -80, stamina: 68 });
    placePlayer(hFwd, 598, 344, 0.22, { vx: 70, vy: 10, stamina: 84 });

    state.controlledId = fFwd.id;
    state.aimAngle = 0.12;

    // Ground pass flying diagonally from Cinder (758, 492) toward Vixen's stride (964, 362)
    const startX = 758;
    const startY = 492;
    const curX = 892;
    const curY = 408;
    state.ball.ownerId = null;
    state.ball.x = curX;
    state.ball.y = curY;
    state.ball.z = 5.5;
    state.ball.vx = 470;
    state.ball.vy = -295;
    state.ball.vz = 14;
    state.ball.passTargetId = fFwd.id;
    state.ball.passTeam = 'foxes';
    state.ball.passTimer = 0.5;
    state.ball.isShot = false;
    state.ball.inGoal = false;
    state.ball.rollAngle = Math.atan2(-295, 470);
    state.ball.rollPhase = 4.2;
    state.ball.trail = [];
    for (let i = 0; i < 16; i += 1) {
      const t = i / 15;
      state.ball.trail.push({
        x: startX + (curX - startX) * t,
        y: startY + (curY - startY) * t,
        z: Math.sin(t * Math.PI) * 7,
        shot: false,
        pass: true,
        speed: 550,
      });
    }
    return;
  }

  if (shotName === 'goal') {
    // Rising shot just hit the upper-right net! 1-0 Ember Foxes, diving keeper, bulging net, confetti & jumping crowd
    state.mode = 'GOAL';
    state.time = 72.4;
    state.timeRemaining = 108;
    state.score.foxes = 1;
    state.score.herons = 0;
    state.scorePop.foxes = 0.72;
    state.goalTimer = 2.02;
    state.lastGoal = { team: 'foxes', scorer: 'Vixen', number: 9, clock: '1:48' };
    state.goalLog = [state.lastGoal];
    state.stats.foxes = { shots: 4, passes: 12, tackles: 3, saves: 1, possTime: 43 };
    state.stats.herons = { shots: 2, passes: 8, tackles: 2, saves: 2, possTime: 29 };

    const fGk = findPlayer(state.players, 'foxes', 'GK');
    const fDef = findPlayer(state.players, 'foxes', 'DEF');
    const fMidL = findPlayer(state.players, 'foxes', 'MID_L');
    const fMidR = findPlayer(state.players, 'foxes', 'MID_R');
    const fFwd = findPlayer(state.players, 'foxes', 'FWD');

    const hGk = findPlayer(state.players, 'herons', 'GK');
    const hDef = findPlayer(state.players, 'herons', 'DEF');
    const hMidL = findPlayer(state.players, 'herons', 'MID_L');
    const hMidR = findPlayer(state.players, 'herons', 'MID_R');
    const hFwd = findPlayer(state.players, 'herons', 'FWD');

    placePlayer(fGk, PITCH.left + 38, PITCH.cy, 0, { celebrating: true, stamina: 98 });
    placePlayer(fDef, 560, 412, -0.04, { celebrating: true, stamina: 88 });
    placePlayer(fMidL, 902, 266, 0.34, { celebrating: true, stamina: 74 });
    placePlayer(fMidR, 824, 496, -0.36, { celebrating: true, stamina: 70 });
    placePlayer(fFwd, 968, 412, -0.22, { celebrating: true, stamina: 56, stride: 0.7 });

    // Outstretched diving Azure Herons keeper just fingertips short of the upper-right rocket!
    placePlayer(hGk, PITCH.right - 22, 396, Math.PI, {
      diveTimer: 0.28,
      diveDirY: -1,
      stamina: 84,
    });
    placePlayer(hDef, 1022, 464, -0.65, { stamina: 62 });
    placePlayer(hMidL, 876, 336, 0.14, { stamina: 72 });
    placePlayer(hMidR, 760, 520, -0.28, { stamina: 66 });
    placePlayer(hFwd, 622, 368, 0.08, { stamina: 82 });

    state.controlledId = fFwd.id;
    state.aimAngle = -0.22;

    // Ball nestled deep inside upper-right corner of the bulging net with dramatic rising arc trail
    const strikeX = 978;
    const strikeY = 410;
    const endX = PITCH.right + PITCH.goalDepth - 11;
    const endY = 362;
    state.ball.ownerId = null;
    state.ball.x = endX;
    state.ball.y = endY;
    state.ball.z = 16;
    state.ball.vx = 240;
    state.ball.vy = -55;
    state.ball.vz = 0;
    state.ball.isShot = true;
    state.ball.shotTeam = 'foxes';
    state.ball.inGoal = true;
    state.ball.rollAngle = -0.22;
    state.ball.rollPhase = 8.4;
    state.ball.trail = [];
    for (let i = 0; i < 22; i += 1) {
      const t = i / 21;
      state.ball.trail.push({
        x: strikeX + (endX - strikeX) * t,
        y: strikeY + (endY - strikeY) * t,
        z: Math.sin(t * Math.PI * 0.86) * 44 + t * 14,
        shot: true,
        pass: false,
        speed: 820,
      });
    }

    setStaticNetBulge(state.nets, 'right', endY, 19);

    // Rich celebratory confetti bursts on right goalmouth and across the stands
    spawnConfetti(state.confetti, 'foxes', PITCH.right - 26, PITCH.cy - 18, 72, rng);
    spawnConfetti(state.confetti, 'foxes', 895, 295, 34, rng);
    spawnConfetti(state.confetti, 'foxes', 370, 250, 30, rng);
    for (const c of state.confetti) {
      c.x += c.vx * 0.36;
      c.y += c.vy * 0.36;
      c.life = 2.0;
    }
    return;
  }

  if (shotName === 'end') {
    // Full-time result screen with 3-1 Ember Foxes victory & match stats
    state.mode = 'FULLTIME';
    state.time = 181.2;
    state.timeRemaining = 0;
    state.score.foxes = 3;
    state.score.herons = 1;
    state.lastGoal = null;
    state.goalTimer = 0;
    state.goalLog = [
      { team: 'foxes', scorer: 'Vixen', number: 9, clock: '2:18' },
      { team: 'herons', scorer: 'Skye', number: 9, clock: '1:34' },
      { team: 'foxes', scorer: 'Cinder', number: 10, clock: '0:58' },
      { team: 'foxes', scorer: 'Vixen', number: 9, clock: '0:19' },
    ];
    state.stats.foxes = { shots: 9, passes: 26, tackles: 8, saves: 3, possTime: 104 };
    state.stats.herons = { shots: 5, passes: 18, tackles: 6, saves: 4, possTime: 76 };

    const fGk = findPlayer(state.players, 'foxes', 'GK');
    const fDef = findPlayer(state.players, 'foxes', 'DEF');
    const fMidL = findPlayer(state.players, 'foxes', 'MID_L');
    const fMidR = findPlayer(state.players, 'foxes', 'MID_R');
    const fFwd = findPlayer(state.players, 'foxes', 'FWD');

    const hGk = findPlayer(state.players, 'herons', 'GK');
    const hDef = findPlayer(state.players, 'herons', 'DEF');
    const hMidL = findPlayer(state.players, 'herons', 'MID_L');
    const hMidR = findPlayer(state.players, 'herons', 'MID_R');
    const hFwd = findPlayer(state.players, 'herons', 'FWD');

    placePlayer(fGk, PITCH.left + 58, PITCH.cy, 0, { celebrating: true, stamina: 92 });
    placePlayer(fDef, 260, 320, 0.3, { celebrating: true, stamina: 74 });
    placePlayer(fMidL, 286, 515, -0.35, { celebrating: true, stamina: 61 });
    placePlayer(fMidR, 995, 270, -2.5, { celebrating: true, stamina: 58 });
    placePlayer(fFwd, 1020, 495, -2.8, { celebrating: true, stamina: 49 });

    placePlayer(hGk, PITCH.right - 46, PITCH.cy + 12, Math.PI, { stamina: 88 });
    placePlayer(hDef, 1058, 355, Math.PI + 0.3, { stamina: 54 });
    placePlayer(hMidL, 240, 210, 0.5, { stamina: 52 });
    placePlayer(hMidR, 1042, 608, -2.2, { stamina: 48 });
    placePlayer(hFwd, 244, 600, -0.4, { stamina: 50 });

    state.controlledId = fFwd.id;
    state.ball.ownerId = null;
    state.ball.x = PITCH.cx - 335;
    state.ball.y = PITCH.cy + 18;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail = [];
    state.ball.inGoal = false;

    spawnConfetti(state.confetti, 'foxes', 230, 320, 42, rng);
    spawnConfetti(state.confetti, 'foxes', 1050, 320, 42, rng);
    for (const c of state.confetti) {
      c.x += c.vx * 0.48;
      c.y += c.vy * 0.48;
      c.life = 2.0;
    }
  }
}
