// Main game loop, match state machine, input-to-simulation wiring, and rendering orchestrator.

import { updateTeamAI } from './ai.js';
import { createAudioEngine } from './audio.js';
import { createBall, drawBall, drawBallTrail, resetBallToCenter, updateBall } from './ball.js';
import { createInputController } from './input.js';
import { createNets, drawGoalNets, drawPitch, PITCH, updateNets, VIEW_H, VIEW_W } from './pitch.js';
import {
  applyPlayerMovement,
  checkTackleSteal,
  createTeams,
  drawPlayers,
  executePass,
  executeShot,
  executeTackle,
  forceSwitchNearest,
  getControlledPlayer,
  resetKickoffFormation,
  resolveBallCapture,
  resolvePlayerCollisions,
  updateAutoSwitch,
} from './players.js';
import { applyShotState, createSeededRandom, parseShotParams } from './shots.js';
import {
  createCrowd,
  drawActionToast,
  drawConfetti,
  drawCrowd,
  drawFullTimeOverlay,
  drawGoalOverlay,
  drawHUD,
  drawPauseOverlay,
  drawTitleOverlay,
  formatClock,
  hitTestRect,
  spawnConfetti,
  UI_BUTTONS,
  updateConfetti,
} from './ui.js';

const MATCH_DURATION_SEC = 180;
const GOAL_CELEBRATION_SEC = 2.35;
const FIXED_DT = 1 / 60;

function createEmptyStats() {
  return {
    foxes: { shots: 0, passes: 0, tackles: 0, saves: 0, possTime: 0 },
    herons: { shots: 0, passes: 0, tackles: 0, saves: 0, possTime: 0 },
  };
}

function createMatchState(seed) {
  const rng = createSeededRandom(seed);
  const players = createTeams();
  resetKickoffFormation(players, 'foxes');
  const starter = players.find((p) => p.team === 'foxes' && p.role === 'FWD');

  return {
    seed,
    mode: 'TITLE',
    time: 0,
    timeRemaining: MATCH_DURATION_SEC,
    score: { foxes: 0, herons: 0 },
    scorePop: { foxes: 0, herons: 0 },
    players,
    ball: createBall(),
    nets: createNets(),
    crowd: createCrowd(rng),
    confetti: [],
    controlledId: starter.id,
    switchCooldown: 0,
    aimAngle: 0,
    goalTimer: 0,
    nextKickoffTeam: 'foxes',
    lastGoal: null,
    goalLog: [],
    stats: createEmptyStats(),
    shakeTimer: 0,
    shakePower: 0,
    kickoffTeam: 'foxes',
    kickoffHold: true,
    toast: null,
    shotFrozen: false,
  };
}

function initGame() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const { shot, seed } = parseShotParams();
  let rng = createSeededRandom(seed * 131 + 7);
  const state = createMatchState(seed);
  const input = createInputController(canvas);
  const audio = createAudioEngine();

  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const nextW = Math.round(VIEW_W * dpr);
    const nextH = Math.round(VIEW_H * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvas();
  window.addEventListener('resize', () => {
    resizeCanvas();
    render();
  });

  function showToast(text, color = '#fde047', duration = 1.05) {
    state.toast = { text, color, timer: duration };
  }

  function triggerShake(power, duration) {
    state.shakePower = Math.max(state.shakePower, power);
    state.shakeTimer = Math.max(state.shakeTimer, duration);
  }

  function startMatch() {
    audio.unlock();
    state.shotFrozen = false;
    state.mode = 'PLAYING';
    state.timeRemaining = MATCH_DURATION_SEC;
    state.score.foxes = 0;
    state.score.herons = 0;
    state.scorePop.foxes = 0;
    state.scorePop.herons = 0;
    state.goalLog = [];
    state.lastGoal = null;
    state.goalTimer = 0;
    state.confetti.length = 0;
    state.stats = createEmptyStats();
    state.nextKickoffTeam = 'foxes';
    state.kickoffTeam = 'foxes';
    state.kickoffHold = true;
    state.nets = createNets();
    resetBallToCenter(state.ball);
    for (const p of state.players) p.stamina = 100;
    resetKickoffFormation(state.players, 'foxes');
    const fwd = state.players.find((p) => p.team === 'foxes' && p.role === 'FWD');
    state.controlledId = fwd.id;
    state.aimAngle = 0;
    audio.playWhistle('kickoff');
    showToast('KICK OFF!', '#fde047', 1.0);
  }

  function recordGoal(teamId) {
    if (state.mode !== 'PLAYING') return;
    state.score[teamId] += 1;
    state.scorePop[teamId] = 1.0;
    state.mode = 'GOAL';
    state.goalTimer = GOAL_CELEBRATION_SEC;
    state.nextKickoffTeam = teamId === 'foxes' ? 'herons' : 'foxes';

    let scorer = state.players.find((p) => p.id === state.ball.lastTouchPlayerId && p.team === teamId);
    if (!scorer) {
      scorer = state.players.find((p) => p.team === teamId && p.role === 'FWD');
    }

    const goalEntry = {
      team: teamId,
      scorer: scorer ? scorer.name : teamId === 'foxes' ? 'Vixen' : 'Skye',
      number: scorer ? scorer.number : 9,
      clock: formatClock(state.timeRemaining),
    };
    state.lastGoal = goalEntry;
    state.goalLog.push(goalEntry);

    for (const p of state.players) {
      p.chargingShot = false;
      p.shotCharge = 0;
      p.celebrating = p.team === teamId;
    }

    const burstX = teamId === 'foxes' ? PITCH.right - 20 : PITCH.left + 20;
    spawnConfetti(state.confetti, teamId, burstX, state.ball.y, 78, rng);
    spawnConfetti(state.confetti, teamId, PITCH.cx, PITCH.top + 80, 32, rng);
    triggerShake(9.5, 0.42);
    audio.playGoalJingle(teamId === 'foxes');
  }

  function finishMatch() {
    state.timeRemaining = 0;
    state.mode = 'FULLTIME';
    state.goalTimer = 0;
    state.lastGoal = null;
    for (const p of state.players) {
      p.chargingShot = false;
      p.shotCharge = 0;
      p.celebrating =
        (state.score.foxes > state.score.herons && p.team === 'foxes') ||
        (state.score.herons > state.score.foxes && p.team === 'herons');
    }
    const winner =
      state.score.foxes > state.score.herons
        ? 'foxes'
        : state.score.herons > state.score.foxes
          ? 'herons'
          : 'draw';
    spawnConfetti(state.confetti, winner, 260, 340, 48, rng);
    spawnConfetti(state.confetti, winner, 1020, 340, 48, rng);
    audio.playWhistle('fulltime');
    audio.playCrowdCheer(1.8, 0.16);
  }

  function handleGlobalControls() {
    if (input.wasKeyPressed('KeyM')) {
      audio.toggleMute();
      showToast(audio.isMuted() ? 'SOUND MUTED' : 'SOUND ON', '#e2e8f0', 0.8);
    }

    if (input.wasKeyPressed('KeyP')) {
      if (state.mode === 'PLAYING') {
        state.mode = 'PAUSED';
      } else if (state.mode === 'PAUSED') {
        state.mode = 'PLAYING';
      }
    }

    if (input.wasKeyPressed('KeyR')) {
      if (state.mode === 'FULLTIME' || state.mode === 'PAUSED') {
        startMatch();
        return true;
      }
    }

    // Handle direct canvas button clicks (mute, pause, kick off, play again)
    const click = input.consumeClick();
    if (click) {
      audio.unlock();
      if (hitTestRect(click, UI_BUTTONS.mute)) {
        audio.toggleMute();
        showToast(audio.isMuted() ? 'SOUND MUTED' : 'SOUND ON', '#e2e8f0', 0.8);
        return true;
      }
      if (hitTestRect(click, UI_BUTTONS.pause)) {
        if (state.mode === 'PLAYING') state.mode = 'PAUSED';
        else if (state.mode === 'PAUSED') state.mode = 'PLAYING';
        return true;
      }
      if (state.mode === 'TITLE' && hitTestRect(click, UI_BUTTONS.kickoff)) {
        startMatch();
        return true;
      }
      if (state.mode === 'FULLTIME' && hitTestRect(click, UI_BUTTONS.restart)) {
        startMatch();
        return true;
      }
    }

    if (state.mode === 'TITLE' && input.isAnyStartPressed()) {
      startMatch();
      return true;
    }

    if (state.mode === 'FULLTIME' && (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space'))) {
      startMatch();
      return true;
    }

    return false;
  }

  function updateHumanPlayer(dt, consumedClick) {
    if (input.wasKeyPressed('Tab') || input.wasKeyPressed('KeyQ')) {
      state.controlledId = forceSwitchNearest(state.players, state.ball, state.controlledId);
      state.switchCooldown = 0.45;
    }

    const switched = updateAutoSwitch(
      state.players,
      state.ball,
      state.controlledId,
      state.switchCooldown,
      dt,
    );
    state.controlledId = switched.id;
    state.switchCooldown = switched.cooldown;

    const player = getControlledPlayer(state.players, state.controlledId);
    const hasBall = state.ball.ownerId === player.id;
    const move = input.getMoveVector();

    // Update aim direction from mouse (when active/clicked) or movement vector
    if (move.mag > 0 && !input.wasMousePassPressed()) {
      state.aimAngle = Math.atan2(move.y, move.x);
    } else if (input.hasRecentMouseAim()) {
      const mdx = input.mouse.x - player.x;
      const mdy = input.mouse.y - player.y;
      if (Math.hypot(mdx, mdy) > 12) {
        state.aimAngle = Math.atan2(mdy, mdx);
      }
    } else {
      state.aimAngle = player.facing;
    }

    // If incoming Fox pass targets this player and human isn't steering away, gently assist run-on
    let steerX = move.x;
    let steerY = move.y;
    let wantSprint = input.isSprinting();
    if (
      move.mag === 0 &&
      state.ball.passTeam === 'foxes' &&
      state.ball.passTargetId === player.id
    ) {
      const ix = state.ball.x + state.ball.vx * 0.16;
      const iy = state.ball.y + state.ball.vy * 0.16;
      const d = Math.hypot(ix - player.x, iy - player.y);
      if (d > 10) {
        steerX = (ix - player.x) / d;
        steerY = (iy - player.y) / d;
        wantSprint = d > 44;
      }
    }

    applyPlayerMovement(player, steerX, steerY, wantSprint, hasBall, dt);

    // Active tackle hit detection while lunging
    if (player.lungeTimer > 0) {
      if (checkTackleSteal(player, state.ball, state.players, state.stats)) {
        audio.playTackle();
        showToast('CLEAN TACKLE!', '#4ade80', 0.72);
      }
    }

    // Pass (J / Left Click) when holding ball (or one-touch on an arriving ball), else tackle/press poke
    const canOneTime =
      !hasBall &&
      state.ball.ownerId === null &&
      state.ball.z < 26 &&
      Math.hypot(state.ball.x - player.x, state.ball.y - player.y) < player.r + state.ball.r + 34;

    const wantPass = !consumedClick && input.wasPassPressed();
    if (wantPass) {
      audio.unlock();
      if (hasBall || canOneTime) {
        let passAngle = state.aimAngle;
        if (input.wasMousePassPressed()) {
          const mdx = input.mouse.x - player.x;
          const mdy = input.mouse.y - player.y;
          if (Math.hypot(mdx, mdy) > 10) passAngle = Math.atan2(mdy, mdx);
        }
        const receiver = executePass(player, state.ball, state.players, passAngle, state.stats);
        audio.playKick(0.62);
        if (receiver && receiver.role !== 'GK') {
          state.controlledId = receiver.id;
          state.switchCooldown = 0.25;
        }
      } else {
        const dx = move.mag > 0 ? move.x : state.ball.x - player.x;
        const dy = move.mag > 0 ? move.y : state.ball.y - player.y;
        const result = executeTackle(player, state.ball, state.players, dx, dy, state.stats);
        if (result.hit) {
          audio.playTackle();
          showToast('TACKLE!', '#4ade80', 0.72);
        } else if (result.lunged) {
          audio.playKick(0.25);
        }
      }
    }

    // Shoot (K / Space) - hold to charge rising shot power, release to strike
    if (hasBall || canOneTime) {
      if (input.wasShootPressed()) {
        audio.unlock();
        player.chargingShot = true;
        player.shotCharge = 0.14;
      }
      if (player.chargingShot && input.isShootHeld()) {
        player.shotCharge = Math.min(1, player.shotCharge + dt * 1.38);
      }
      if (player.chargingShot && input.wasShootReleased()) {
        const aimYBias =
          move.mag > 0
            ? move.y
            : input.hasRecentMouseAim()
              ? Math.max(-1, Math.min(1, (input.mouse.y - PITCH.cy) / (PITCH.goalHalfH + 70)))
              : 0;
        const shotInfo = executeShot(
          player,
          state.ball,
          state.players,
          player.shotCharge,
          aimYBias,
          state.stats,
        );
        audio.playShot(shotInfo.charge);
        triggerShake(2.2 + shotInfo.charge * 3.0, 0.14);
      }
    } else {
      player.chargingShot = false;
      player.shotCharge = 0;
      if (input.wasShootPressed()) {
        audio.unlock();
        const result = executeTackle(
          player,
          state.ball,
          state.players,
          state.ball.x - player.x,
          state.ball.y - player.y,
          state.stats,
        );
        if (result.hit) {
          audio.playTackle();
          showToast('TACKLE!', '#4ade80', 0.72);
        }
      }
    }
  }

  function stepSimulation(dt) {
    state.time += dt;
    input.setTime(state.time);

    if (state.toast) {
      state.toast.timer -= dt;
      if (state.toast.timer <= 0) state.toast = null;
    }

    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      if (state.shakeTimer === 0) state.shakePower = 0;
    }

    state.scorePop.foxes = Math.max(0, state.scorePop.foxes - dt * 1.45);
    state.scorePop.herons = Math.max(0, state.scorePop.herons - dt * 1.45);

    updateNets(state.nets, dt);
    updateConfetti(state.confetti, dt);

    const consumedClick = handleGlobalControls();

    if (state.mode === 'PLAYING') {
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      if (state.timeRemaining <= 0) {
        finishMatch();
        input.endFrame();
        return;
      }

      updateHumanPlayer(dt, consumedClick);
      if (state.kickoffHold) {
        const movedFromSpot = Math.hypot(state.ball.x - PITCH.cx, state.ball.y - PITCH.cy) > 6;
        if (movedFromSpot || state.ball.ownerId !== null) {
          state.kickoffHold = false;
        }
      }
      updateTeamAI(state, dt, rng, audio);
      resolvePlayerCollisions(state.players);

      const ballEvents = updateBall(state.ball, state.players, state.nets, dt, true);
      if (ballEvents.hitPost) {
        audio.playPostClang(ballEvents.hitPost.strength);
        triggerShake(5.5, 0.22);
        showToast('OFF THE POST!', '#fde047', 0.9);
      } else if (ballEvents.hitWall || ballEvents.bounced) {
        audio.playBounce();
      }

      if (ballEvents.scoredBy) {
        recordGoal(ballEvents.scoredBy);
      } else {
        const cap = resolveBallCapture(state.players, state.ball, state.stats);
        if (cap && cap.type === 'save') {
          audio.playKick(0.8);
          audio.playCrowdCheer(0.65, 0.09);
          showToast('GREAT SAVE!', '#38bdf8', 0.95);
        } else if (cap && cap.type === 'block') {
          audio.playKick(0.45);
        }
      }

      // Track live possession time
      if (state.ball.ownerId !== null) {
        const holder = state.players.find((p) => p.id === state.ball.ownerId);
        if (holder) state.stats[holder.team].possTime += dt;
      } else if (state.ball.lastTouchTeam) {
        state.stats[state.ball.lastTouchTeam].possTime += dt * 0.4;
      }
    } else if (state.mode === 'GOAL') {
      // Keep ball settling inside the net & players jogging in celebration
      updateBall(state.ball, state.players, state.nets, dt, false);
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        state.mode = 'PLAYING';
        state.lastGoal = null;
        resetBallToCenter(state.ball);
        resetKickoffFormation(state.players, state.nextKickoffTeam);
        state.kickoffTeam = state.nextKickoffTeam;
        state.kickoffHold = true;
        const foxFwd = state.players.find((p) => p.team === 'foxes' && p.role === 'FWD');
        state.controlledId = foxFwd.id;
        audio.playWhistle('kickoff');
      }
    }

    input.endFrame();
  }

  function render() {
    ctx.save();

    // Subtle impact screen shake on goals, shots, and post hits
    if (state.shakeTimer > 0 && state.shakePower > 0) {
      const mag = state.shakePower * Math.min(1, state.shakeTimer / 0.2);
      const ox = Math.sin(state.time * 74) * mag;
      const oy = Math.cos(state.time * 61) * mag * 0.8;
      ctx.translate(ox, oy);
    }

    // 1. Cached mowed pitch, stands, perimeter boards, and fluttering corner flags
    drawPitch(
      ctx,
      state.time,
      state.lastGoal ? state.lastGoal.team : null,
      state.goalTimer,
    );

    // 2. Reactive stadium crowd (gentle sway, attack lean, goal Mexican wave + scarves)
    const dangerLeft = Math.max(0, 1 - (state.ball.x - PITCH.left) / 260);
    const dangerRight = Math.max(0, 1 - (PITCH.right - state.ball.x) / 260);
    const excitement = state.mode === 'PLAYING' ? Math.max(dangerLeft, dangerRight) : 0;
    const celebrating = state.mode === 'GOAL' || state.mode === 'FULLTIME';
    const cheerTeam =
      state.mode === 'GOAL'
        ? state.lastGoal?.team ?? null
        : state.score.foxes > state.score.herons
          ? 'foxes'
          : state.score.herons > state.score.foxes
            ? 'herons'
            : null;
    drawCrowd(ctx, state.crowd, state.time, excitement, cheerTeam, celebrating);

    // 3. Ball motion trail & aerial shadow arc
    drawBallTrail(ctx, state.ball);

    // 4. All 10 players with readable kits, dive poses, run chevrons, and active player ring
    drawPlayers(ctx, state.players, state.ball, state.controlledId, state.aimAngle, state.time);

    // 5. Rolling soccer ball with detached height shadow
    drawBall(ctx, state.ball);

    // 6. Goal nets & crossbars drawn over low balls inside the goalmouth for authentic 3D depth
    drawGoalNets(ctx, state.nets);

    // 7. Celebration confetti
    drawConfetti(ctx, state.confetti);

    ctx.restore();

    // 8. Broadcast scoreboard, clock, quick buttons, and bottom stamina/controls HUD
    drawHUD(ctx, state, audio.isMuted());
    drawActionToast(ctx, state.toast);

    // 9. Context overlays (title/kickoff, goal celebration, pause, full-time summary)
    if (state.mode === 'TITLE') {
      drawTitleOverlay(ctx, state.time);
    } else if (state.mode === 'GOAL') {
      drawGoalOverlay(ctx, state);
    } else if (state.mode === 'PAUSED') {
      drawPauseOverlay(ctx);
    } else if (state.mode === 'FULLTIME') {
      drawFullTimeOverlay(ctx, state);
    }
  }

  // Deterministic ?shot= mode for crisp, repeatable screenshot captures
  if (shot) {
    applyShotState(state, shot, seed);
    state.shotFrozen = true;
    render();
  }

  // Harmless inspection hook for automated playtesting and debugging
  window.__soccer = {
    getState() {
      const controlled = getControlledPlayer(state.players, state.controlledId);
      return {
        mode: state.mode,
        score: { ...state.score },
        timeRemaining: Number(state.timeRemaining.toFixed(2)),
        controlledId: state.controlledId,
        controlled: {
          id: controlled.id,
          name: controlled.name,
          number: controlled.number,
          x: Number(controlled.x.toFixed(1)),
          y: Number(controlled.y.toFixed(1)),
          stamina: Number(controlled.stamina.toFixed(1)),
          sprinting: controlled.sprinting,
        },
        ball: {
          x: Number(state.ball.x.toFixed(1)),
          y: Number(state.ball.y.toFixed(1)),
          z: Number(state.ball.z.toFixed(1)),
          vx: Number(state.ball.vx.toFixed(1)),
          vy: Number(state.ball.vy.toFixed(1)),
          vz: Number(state.ball.vz.toFixed(1)),
          ownerId: state.ball.ownerId,
          isShot: state.ball.isShot,
          inGoal: state.ball.inGoal,
        },
        stats: {
          foxes: { ...state.stats.foxes },
          herons: { ...state.stats.herons },
        },
        muted: audio.isMuted(),
        goalLogCount: state.goalLog.length,
        shotFrozen: state.shotFrozen,
      };
    },
    startMatch,
    restart: startMatch,
    setClock(seconds) {
      state.timeRemaining = Math.max(0, Number(seconds) || 0);
      render();
    },
    giveBallToControlled() {
      const p = getControlledPlayer(state.players, state.controlledId);
      p.stunTimer = 0;
      p.kickCooldown = 0;
      p.lungeTimer = 0;
      state.ball.ownerId = p.id;
      state.ball.x = p.x + Math.cos(p.facing) * (p.r + state.ball.r + 2);
      state.ball.y = p.y + Math.sin(p.facing) * (p.r + state.ball.r + 2);
      state.ball.z = 0;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      state.ball.inGoal = false;
      render();
    },
    forceGoal(team = 'foxes') {
      if (state.mode !== 'PLAYING') state.mode = 'PLAYING';
      const isFox = team === 'foxes';
      state.ball.ownerId = null;
      state.ball.x = isFox ? PITCH.right + 16 : PITCH.left - 16;
      state.ball.y = PITCH.cy;
      state.ball.vx = isFox ? 420 : -420;
      state.ball.vy = 0;
      state.ball.inGoal = true;
      recordGoal(isFox ? 'foxes' : 'herons');
      render();
    },
    step(seconds = FIXED_DT) {
      const count = Math.max(1, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < count; i += 1) {
        stepSimulation(FIXED_DT);
      }
      render();
    },
    applyShot(name, s = 1) {
      applyShotState(state, name, s);
      state.shotFrozen = true;
      render();
    },
  };

  let lastTs = performance.now();
  let accumulator = 0;

  function frame(ts) {
    const rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!state.shotFrozen) {
      accumulator += rawDt;
      while (accumulator >= FIXED_DT) {
        stepSimulation(FIXED_DT);
        accumulator -= FIXED_DT;
      }
      render();
    } else if (input.isAnyStartPressed()) {
      startMatch();
      render();
    }

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

initGame();
