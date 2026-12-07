// Broadcast scoreboard, countdown clock, stamina HUD, reactive stadium crowd, confetti, and overlays.

import { PITCH, roundRectPath, VIEW_H, VIEW_W } from './pitch.js';
import { drawTeamCrest, getControlledPlayer, TEAMS } from './players.js';

export const UI_BUTTONS = {
  kickoff: { x: 486, y: 590, w: 308, h: 52 },
  restart: { x: 506, y: 556, w: 268, h: 48 },
  mute: { x: 1094, y: 18, w: 54, h: 28 },
  pause: { x: 1156, y: 18, w: 58, h: 28 },
};

const CONFETTI_COLORS = [
  '#f97316',
  '#facc15',
  '#ffffff',
  '#38bdf8',
  '#ef4444',
  '#4ade80',
  '#fb923c',
];

export function createCrowd(rng) {
  const fans = [];
  const foxPalette = ['#f04e23', '#fb923c', '#dc2626', '#fde68a', '#f8fafc', '#ea580c'];
  const heronPalette = ['#1d6fe8', '#60a5fa', '#2563eb', '#bae6fd', '#f8fafc', '#0284c7'];
  const neutralPalette = ['#e2e8f0', '#cbd5e1', '#fde047', '#a7f3d0', '#fca5a5', '#94a3b8'];

  const pickColor = (bias) => {
    const roll = rng();
    if (bias === 'foxes') {
      if (roll < 0.72) return foxPalette[Math.floor(rng() * foxPalette.length)];
      if (roll < 0.85) return neutralPalette[Math.floor(rng() * neutralPalette.length)];
      return heronPalette[Math.floor(rng() * heronPalette.length)];
    }
    if (bias === 'herons') {
      if (roll < 0.72) return heronPalette[Math.floor(rng() * heronPalette.length)];
      if (roll < 0.85) return neutralPalette[Math.floor(rng() * neutralPalette.length)];
      return foxPalette[Math.floor(rng() * foxPalette.length)];
    }
    return roll < 0.4
      ? foxPalette[Math.floor(rng() * foxPalette.length)]
      : roll < 0.8
        ? heronPalette[Math.floor(rng() * heronPalette.length)]
        : neutralPalette[Math.floor(rng() * neutralPalette.length)];
  };

  // Upper grandstand (3 rows, full width split by home/away sides)
  const topRows = [17, 41, 65];
  for (const ry of topRows) {
    for (let x = 76; x <= VIEW_W - 76; x += 21) {
      if (rng() < 0.08) continue;
      const bias = x < VIEW_W * 0.48 ? 'foxes' : x > VIEW_W * 0.52 ? 'herons' : 'mix';
      fans.push({
        x: x + (rng() - 0.5) * 6,
        y: ry + (rng() - 0.5) * 3,
        team: bias,
        shirt: pickColor(bias),
        head: rng() < 0.5 ? '#f1c29b' : rng() < 0.8 ? '#d49a6a' : '#8d5524',
        phase: rng() * Math.PI * 2,
        wavePos: x / VIEW_W,
        scarf: rng() < 0.34,
        side: 'top',
      });
    }
  }

  // Lower stand (visible above and flanking the sleek bottom HUD strip)
  const botRows = [748, 769, 788];
  for (const ry of botRows) {
    for (let x = 76; x <= VIEW_W - 76; x += 21) {
      if (rng() < 0.08) continue;
      const bias = x < VIEW_W * 0.48 ? 'foxes' : x > VIEW_W * 0.52 ? 'herons' : 'mix';
      fans.push({
        x: x + (rng() - 0.5) * 6,
        y: ry + (rng() - 0.5) * 2.5,
        team: bias,
        shirt: pickColor(bias),
        head: rng() < 0.5 ? '#f5cfa8' : rng() < 0.8 ? '#c68b59' : '#7c4a26',
        phase: rng() * Math.PI * 2,
        wavePos: 1 - x / VIEW_W,
        scarf: rng() < 0.3,
        side: 'bottom',
      });
    }
  }

  // Left behind-goal supporters (Ember Foxes home end)
  const leftCols = [13, 32, 50];
  for (const cx of leftCols) {
    for (let y = 104; y <= VIEW_H - 104; y += 22) {
      if (rng() < 0.07) continue;
      fans.push({
        x: cx + (rng() - 0.5) * 3,
        y: y + (rng() - 0.5) * 5,
        team: 'foxes',
        shirt: pickColor('foxes'),
        head: rng() < 0.55 ? '#f1c29b' : '#b57b4c',
        phase: rng() * Math.PI * 2,
        wavePos: y / VIEW_H,
        scarf: rng() < 0.42,
        side: 'left',
      });
    }
  }

  // Right behind-goal supporters (Azure Herons away end)
  const rightCols = [VIEW_W - 50, VIEW_W - 32, VIEW_W - 13];
  for (const cx of rightCols) {
    for (let y = 104; y <= VIEW_H - 104; y += 22) {
      if (rng() < 0.07) continue;
      fans.push({
        x: cx + (rng() - 0.5) * 3,
        y: y + (rng() - 0.5) * 5,
        team: 'herons',
        shirt: pickColor('herons'),
        head: rng() < 0.55 ? '#f5d0ad' : '#c68b59',
        phase: rng() * Math.PI * 2,
        wavePos: 1 - y / VIEW_H,
        scarf: rng() < 0.42,
        side: 'right',
      });
    }
  }

  return fans;
}

export function drawCrowd(ctx, fans, time, excitement, cheerTeam, isCelebrating) {
  ctx.save();
  for (const fan of fans) {
    const isCheeringFan = isCelebrating && (!cheerTeam || fan.team === cheerTeam || fan.team === 'mix');
    let jump = Math.sin(time * 2.4 + fan.phase) * 0.9;
    let waveLift = 0;

    if (isCelebrating) {
      const mexWave = Math.max(0, Math.sin(time * 8.5 - fan.wavePos * 9.5));
      const amp = isCheeringFan ? 7.8 : 2.8;
      jump = -Math.abs(Math.sin(time * 11 + fan.phase)) * amp - mexWave * (isCheeringFan ? 5.2 : 1.8);
      waveLift = isCheeringFan ? 1 : 0.35;
    } else if (excitement > 0.15) {
      jump = -Math.abs(Math.sin(time * 6 + fan.phase)) * excitement * 2.8;
    }

    const fx = fan.x + (fan.side === 'left' ? -jump * 0.35 : fan.side === 'right' ? jump * 0.35 : 0);
    const fy = fan.y + (fan.side === 'top' || fan.side === 'bottom' ? jump : jump * 0.55);

    // Seat shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.arc(fan.x + 1, fan.y + 3, 5.8, 0, Math.PI * 2);
    ctx.fill();

    // Raised team scarf during goal celebrations
    if (fan.scarf && waveLift > 0.5) {
      const sway = Math.sin(time * 13 + fan.phase) * 3.5;
      ctx.strokeStyle = cheerTeam === 'herons' ? '#60a5fa' : '#facc15';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - 7, fy - 7 + sway * 0.4);
      ctx.lineTo(fx + 7, fy - 7 - sway * 0.4);
      ctx.stroke();
    }

    // Fan torso / kit dot
    ctx.fillStyle = fan.shirt;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1.2, 6.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Fan head highlight
    ctx.fillStyle = fan.head;
    ctx.beginPath();
    ctx.arc(fx, fy - 1.5, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function spawnConfetti(confetti, teamId, originX, originY, count, rng) {
  const palette =
    teamId === 'foxes'
      ? ['#f97316', '#facc15', '#ffffff', '#ef4444', '#fb923c', '#fde047']
      : teamId === 'herons'
        ? ['#3b82f6', '#38bdf8', '#ffffff', '#facc15', '#93c5fd', '#60a5fa']
        : CONFETTI_COLORS;

  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const speed = 90 + rng() * 360;
    confetti.push({
      x: originX + (rng() - 0.5) * 80,
      y: originY + (rng() - 0.5) * 140,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      w: 7.5 + rng() * 6.5,
      h: 4.2 + rng() * 3.8,
      rot: rng() * Math.PI * 2,
      vRot: (rng() - 0.5) * 11,
      color: palette[Math.floor(rng() * palette.length)],
      life: 1.6 + rng() * 1.4,
      maxLife: 3.0,
    });
  }
}

export function updateConfetti(confetti, dt) {
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const c = confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= Math.exp(-1.6 * dt);
    c.vy = c.vy * Math.exp(-1.3 * dt) + 58 * dt;
    c.rot += c.vRot * dt;
    c.life -= dt;
    if (c.life <= 0) confetti.splice(i, 1);
  }
}

export function drawConfetti(ctx, confetti) {
  if (confetti.length === 0) return;
  ctx.save();
  for (const c of confetti) {
    const alpha = Math.max(0, Math.min(1, c.life / 0.45));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();
}

export function formatClock(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function drawHUD(ctx, state, isMuted) {
  drawScoreboard(ctx, state);
  drawQuickButtons(ctx, state.mode, isMuted);
  drawBottomBar(ctx, state);
}

function drawScoreboard(ctx, state) {
  const { score, timeRemaining, scorePop, mode } = state;
  const boardW = 608;
  const boardH = 54;
  const bx = (VIEW_W - boardW) * 0.5;
  const by = 11;

  ctx.save();

  // Drop shadow under broadcast bar
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  // Main sleek slate-navy container
  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  roundRectPath(ctx, bx, by, boardW, boardH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, bx, by, boardW, boardH, 12);
  ctx.stroke();

  // Team colour edge bars
  ctx.fillStyle = TEAMS.foxes.shirt;
  roundRectPath(ctx, bx + 4, by + 4, 8, boardH - 8, 4);
  ctx.fill();

  ctx.fillStyle = TEAMS.herons.shirt;
  roundRectPath(ctx, bx + boardW - 12, by + 4, 8, boardH - 8, 4);
  ctx.fill();

  // Team crests
  drawTeamCrest(ctx, 'foxes', bx + 36, by + boardH * 0.5, 14);
  drawTeamCrest(ctx, 'herons', bx + boardW - 36, by + boardH * 0.5, 14);

  // Team names
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff7ed';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER FOXES', bx + 58, by + boardH * 0.5 + 0.5);

  ctx.fillStyle = '#eff6ff';
  ctx.textAlign = 'right';
  ctx.fillText('AZURE HERONS', bx + boardW - 58, by + boardH * 0.5 + 0.5);

  // Center score pill + match clock
  const pillW = 198;
  const pillX = VIEW_W * 0.5 - pillW * 0.5;
  ctx.fillStyle = '#0b1120';
  roundRectPath(ctx, pillX, by + 5, pillW, boardH - 10, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, pillX, by + 5, pillW, boardH - 10, 8);
  ctx.stroke();

  // Foxes score with scale pop animation on goal
  const foxScale = 1 + Math.max(0, scorePop.foxes) * 0.52;
  ctx.save();
  ctx.translate(pillX + 34, by + boardH * 0.5 + 1);
  ctx.scale(foxScale, foxScale);
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = scorePop.foxes > 0.05 ? '#fde047' : '#fb923c';
  ctx.fillText(String(score.foxes), 0, 0);
  ctx.restore();

  // Herons score with scale pop animation on goal
  const heronScale = 1 + Math.max(0, scorePop.herons) * 0.52;
  ctx.save();
  ctx.translate(pillX + pillW - 34, by + boardH * 0.5 + 1);
  ctx.scale(heronScale, heronScale);
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = scorePop.herons > 0.05 ? '#fde047' : '#60a5fa';
  ctx.fillText(String(score.herons), 0, 0);
  ctx.restore();

  // Clock well between the scores
  const clockW = 78;
  const clockX = VIEW_W * 0.5 - clockW * 0.5;
  const isUrgent = mode === 'PLAYING' && timeRemaining <= 15 && timeRemaining > 0;
  ctx.fillStyle = isUrgent ? '#991b1b' : '#1e293b';
  roundRectPath(ctx, clockX, by + 10, clockW, boardH - 20, 6);
  ctx.fill();

  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = mode === 'FULLTIME' ? '#fde047' : '#f8fafc';
  ctx.fillText(formatClock(timeRemaining), VIEW_W * 0.5, by + boardH * 0.5 - 3.5);

  // Subtle clock sub-label inside bottom border of well
  ctx.font = '700 7.2px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  const tag =
    mode === 'FULLTIME'
      ? 'FULL TIME'
      : mode === 'GOAL'
        ? 'GOAL!'
        : mode === 'PAUSED'
          ? 'PAUSED'
          : mode === 'TITLE'
            ? 'KICKOFF'
            : 'MEADOW CUP';
  ctx.fillText(tag, VIEW_W * 0.5, by + boardH - 11);

  ctx.restore();
}

function drawQuickButtons(ctx, mode, isMuted) {
  ctx.save();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const drawBtn = (rect, label, active) => {
    ctx.fillStyle = active ? 'rgba(234, 88, 12, 0.9)' : 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
  };

  drawBtn(UI_BUTTONS.mute, isMuted ? 'MUTE' : 'SFX M', isMuted);
  drawBtn(UI_BUTTONS.pause, mode === 'PAUSED' ? 'PLAY P' : 'PAUSE P', mode === 'PAUSED');
  ctx.restore();
}

function drawBottomBar(ctx, state) {
  const active = getControlledPlayer(state.players, state.controlledId);
  const staminaFrac = Math.max(0, Math.min(1, active.stamina / 100));
  const chargeFrac = active.chargingShot ? Math.min(1, active.shotCharge) : 0;

  ctx.save();

  // Left sleek stamina + active player pill
  const lx = 76;
  const ly = 755;
  const lw = 316;
  const lh = 35;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  roundRectPath(ctx, lx, ly, lw, lh, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, lx, ly, lw, lh, 9);
  ctx.stroke();

  // Active player jersey number circle
  ctx.fillStyle = TEAMS.foxes.shirt;
  ctx.beginPath();
  ctx.arc(lx + 19, ly + lh * 0.5, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(active.number), lx + 19, ly + lh * 0.5 + 0.5);

  ctx.textAlign = 'left';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#fff7ed';
  ctx.fillText(active.name, lx + 37, ly + 12.5);

  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.fillStyle = active.sprinting ? '#fde047' : staminaFrac < 0.28 ? '#fca5a5' : '#94a3b8';
  ctx.fillText(
    active.sprinting ? 'SPRINTING' : staminaFrac < 0.28 ? 'TIRED' : 'STAMINA',
    lx + 37,
    ly + 24.5,
  );

  // Stamina bar track & fill
  const barX = lx + 106;
  const barY = ly + 11.5;
  const barW = 148;
  const barH = 12;
  ctx.fillStyle = '#1e293b';
  roundRectPath(ctx, barX, barY, barW, barH, 6);
  ctx.fill();

  const barColor = staminaFrac > 0.52 ? '#22c55e' : staminaFrac > 0.26 ? '#facc15' : '#ef4444';
  if (staminaFrac > 0.01) {
    ctx.fillStyle = barColor;
    roundRectPath(ctx, barX, barY, Math.max(6, barW * staminaFrac), barH, 6);
    ctx.fill();
  }

  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(active.stamina)}%`, lx + lw - 12, ly + lh * 0.5 + 0.5);

  // Center-right compact controls & shot power pill
  const rx = 408;
  const ry = 755;
  const rw = 796;
  const rh = 35;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  roundRectPath(ctx, rx, ry, rw, rh, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, rx, ry, rw, rh, 9);
  ctx.stroke();

  if (chargeFrac > 0.02) {
    // Live shot power charge meter highlight when holding K or Space
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.fillText('SHOT POWER', rx + 18, ry + rh * 0.5 + 0.5);

    const pwX = rx + 112;
    const pwW = 240;
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, pwX, ry + 11, pwW, 13, 6);
    ctx.fill();
    ctx.fillStyle = chargeFrac > 0.78 ? '#ef4444' : chargeFrac > 0.42 ? '#facc15' : '#38bdf8';
    roundRectPath(ctx, pwX, ry + 11, Math.max(8, pwW * chargeFrac), 13, 6);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Release K / Space to strike', rx + rw - 18, ry + rh * 0.5 + 0.5);
  } else {
    ctx.textAlign = 'center';
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      'Move: WASD / Arrows   ·   Sprint: Shift   ·   Pass / Tackle: J or Click   ·   Shoot: K or Space (Hold)   ·   Switch: Tab   ·   Pause: P   ·   Mute: M',
      rx + rw * 0.5,
      ry + rh * 0.5 + 0.5,
    );
  }

  ctx.restore();
}

export function drawTitleOverlay(ctx, time) {
  ctx.save();

  // Sleek upper-center title crest banner placed in open turf ABOVE all midfielders
  const tw = 520;
  const th = 90;
  const tx = (VIEW_W - tw) * 0.5;
  const ty = 138;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  roundRectPath(ctx, tx, ty, tw, th, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, tx, ty, tw, th, 16);
  ctx.stroke();

  drawTeamCrest(ctx, 'foxes', tx + 48, ty + th * 0.5, 22);
  drawTeamCrest(ctx, 'herons', tx + tw - 48, ty + th * 0.5, 22);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('MEADOW CUP', VIEW_W * 0.5, ty + 34);

  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('EMBER FOXES  vs  AZURE HERONS  ·  5v5 SOCCER', VIEW_W * 0.5, ty + 66);

  // Inviting Kick Off pill placed in open lower turf BELOW centre circle & midfielders
  const btn = UI_BUTTONS.kickoff;
  const glow = 0.5 + 0.5 * Math.sin(time * 4.5);

  ctx.shadowColor = `rgba(250, 204, 21, ${0.28 + glow * 0.25})`;
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;

  const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(1, '#ea580c');
  ctx.fillStyle = grad;
  roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 26);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 26);
  ctx.stroke();

  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('KICK OFF  (ENTER / SPACE)', btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);

  // Crisp one-line objective note beneath button
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  roundRectPath(ctx, VIEW_W * 0.5 - 230, btn.y + btn.h + 10, 460, 24, 12);
  ctx.fill();
  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('Play as Ember Foxes (orange) attacking right  ·  3:00 match', VIEW_W * 0.5, btn.y + btn.h + 22.5);

  ctx.restore();
}

export function drawGoalOverlay(ctx, state) {
  const { lastGoal, goalTimer, time } = state;
  if (!lastGoal) return;

  const isFox = lastGoal.team === 'foxes';
  const progress = Math.min(1, (2.35 - goalTimer) / 0.24);
  const popScale = progress < 1 ? 0.75 + Math.sin(progress * Math.PI * 0.7) * 0.32 : 1 + Math.sin(time * 10) * 0.025;

  // Brief bright stadium flash immediately after crossing the line
  const flashAlpha = Math.max(0, (goalTimer - 1.98) / 0.37) * 0.26;
  if (flashAlpha > 0.005) {
    ctx.save();
    ctx.fillStyle = isFox
      ? `rgba(254, 240, 138, ${flashAlpha})`
      : `rgba(186, 230, 253, ${flashAlpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  // Warm celebratory glow radiating from the scored goal mouth
  const gx = isFox ? PITCH.right + 16 : PITCH.left - 16;
  ctx.save();
  const glow = ctx.createRadialGradient(gx, PITCH.cy - 20, 12, gx, PITCH.cy - 20, 155);
  glow.addColorStop(0, isFox ? 'rgba(250, 204, 21, 0.34)' : 'rgba(96, 165, 250, 0.34)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(gx, PITCH.cy - 20, 155, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Celebratory banner positioned in upper-center clearing so right goal net & diving GK stay fully visible
  ctx.save();
  ctx.translate(VIEW_W * 0.5, 184);
  ctx.scale(popScale, popScale);

  const w = 456;
  const h = 86;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = isFox ? 'rgba(180, 45, 16, 0.94)' : 'rgba(22, 78, 185, 0.94)';
  roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 16);
  ctx.stroke();

  drawTeamCrest(ctx, lastGoal.team, -w * 0.5 + 46, 0, 21);
  drawTeamCrest(ctx, lastGoal.team, w * 0.5 - 46, 0, 21);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('GOAL!', 0, -10);

  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const scorerLine = `${TEAMS[lastGoal.team].name.toUpperCase()}  ·  #${lastGoal.number} ${lastGoal.scorer.toUpperCase()}`;
  ctx.fillText(scorerLine, 0, 21);

  ctx.restore();
}

export function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const w = 380;
  const h = 160;
  const x = (VIEW_W - w) * 0.5;
  const y = (VIEW_H - h) * 0.5;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', VIEW_W * 0.5, y + 54);

  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('Press P to resume  ·  Press R to restart', VIEW_W * 0.5, y + 102);

  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Press M to toggle WebAudio sound', VIEW_W * 0.5, y + 130);
  ctx.restore();
}

export function drawFullTimeOverlay(ctx, state) {
  const { score, stats, goalLog } = state;
  const foxWon = score.foxes > score.herons;
  const heronWon = score.herons > score.foxes;
  const headline = foxWon
    ? 'EMBER FOXES WIN!'
    : heronWon
      ? 'AZURE HERONS WIN!'
      : 'FULL TIME: DRAW!';
  const accent = foxWon ? '#fb923c' : heronWon ? '#60a5fa' : '#fde047';

  const totalPoss = Math.max(0.01, stats.foxes.possTime + stats.herons.possTime);
  const foxPossPct = Math.round((stats.foxes.possTime / totalPoss) * 100);
  const heronPossPct = 100 - foxPossPct;

  ctx.save();
  // Light atmospheric dim over the pitch only, keeping top broadcast scoreboard razor-sharp
  ctx.fillStyle = 'rgba(11, 18, 28, 0.38)';
  ctx.fillRect(0, 82, VIEW_W, VIEW_H - 134);

  const w = 612;
  const h = 440;
  const x = (VIEW_W - w) * 0.5;
  const y = 180;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  roundRectPath(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, x, y, w, h, 20);
  ctx.stroke();

  // Top coloured header strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 82, 18);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('MEADOW CUP  ·  FULL TIME (0:00)', VIEW_W * 0.5, y + 25);

  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(headline, VIEW_W * 0.5, y + 57);

  // Score row with team crests (clean vertical separation from scorer line below)
  const scoreY = y + 132;
  drawTeamCrest(ctx, 'foxes', x + 98, scoreY - 4, 25);
  drawTeamCrest(ctx, 'herons', x + w - 98, scoreY - 4, 25);

  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#fff7ed';
  ctx.fillText('EMBER FOXES', x + 98, scoreY + 35);
  ctx.fillStyle = '#eff6ff';
  ctx.fillText('AZURE HERONS', x + w - 98, scoreY + 35);

  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = '#fb923c';
  ctx.fillText(String(score.foxes), VIEW_W * 0.5 - 58, scoreY - 1);
  ctx.fillStyle = '#64748b';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText('-', VIEW_W * 0.5, scoreY - 4);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = '#60a5fa';
  ctx.fillText(String(score.herons), VIEW_W * 0.5 + 58, scoreY - 1);

  // Dedicated scorers strip clearly below team names (zero overlap!)
  const foxScorers = goalLog.filter((g) => g.team === 'foxes').map((g) => `${g.scorer} ${g.clock}`);
  const heronScorers = goalLog.filter((g) => g.team === 'herons').map((g) => `${g.scorer} ${g.clock}`);
  if (goalLog.length > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    roundRectPath(ctx, x + 36, y + 181, w - 72, 24, 6);
    ctx.fill();

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#fdba74';
    ctx.textAlign = 'left';
    ctx.fillText(foxScorers.slice(0, 3).join('  ·  '), x + 50, y + 193.5);
    ctx.fillStyle = '#93c5fd';
    ctx.textAlign = 'right';
    ctx.fillText(heronScorers.slice(0, 3).join('  ·  '), x + w - 50, y + 193.5);
  }

  // Divider line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.fillRect(x + 36, y + 216, w - 72, 1.5);

  // Match stat comparison bars
  const rows = [
    { label: 'SHOTS', left: stats.foxes.shots, right: stats.herons.shots, textL: String(stats.foxes.shots), textR: String(stats.herons.shots) },
    { label: 'PASSES', left: stats.foxes.passes, right: stats.herons.passes, textL: String(stats.foxes.passes), textR: String(stats.herons.passes) },
    { label: 'POSSESSION', left: foxPossPct, right: heronPossPct, textL: `${foxPossPct}%`, textR: `${heronPossPct}%` },
    { label: 'TACKLES', left: stats.foxes.tackles, right: stats.herons.tackles, textL: String(stats.foxes.tackles), textR: String(stats.herons.tackles) },
  ];

  const barSpan = 166;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const ry = y + 244 + i * 29;
    const sum = Math.max(1, row.left + row.right);
    const lFrac = row.left / sum;
    const rFrac = row.right / sum;

    ctx.textAlign = 'center';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(row.label, VIEW_W * 0.5, ry);

    // Left bar growing outward from center label
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, VIEW_W * 0.5 - 52 - barSpan, ry - 4.5, barSpan, 9, 4.5);
    ctx.fill();
    if (row.left > 0) {
      const lw = Math.max(6, barSpan * lFrac);
      ctx.fillStyle = '#f04e23';
      roundRectPath(ctx, VIEW_W * 0.5 - 52 - lw, ry - 4.5, lw, 9, 4.5);
      ctx.fill();
    }

    // Right bar growing outward from center label
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, VIEW_W * 0.5 + 52, ry - 4.5, barSpan, 9, 4.5);
    ctx.fill();
    if (row.right > 0) {
      const rw = Math.max(6, barSpan * rFrac);
      ctx.fillStyle = '#1d6fe8';
      roundRectPath(ctx, VIEW_W * 0.5 + 52, ry - 4.5, rw, 9, 4.5);
      ctx.fill();
    }

    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = '#fff7ed';
    ctx.textAlign = 'right';
    ctx.fillText(row.textL, VIEW_W * 0.5 - 62 - barSpan, ry + 0.5);

    ctx.fillStyle = '#eff6ff';
    ctx.textAlign = 'left';
    ctx.fillText(row.textR, VIEW_W * 0.5 + 62 + barSpan, ry + 0.5);
  }

  // Play Again CTA button
  const btn = UI_BUTTONS.restart;
  const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(1, '#ea580c');
  ctx.fillStyle = grad;
  roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 24);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 24);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('PLAY AGAIN (R)', btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);

  ctx.restore();
}

export function drawActionToast(ctx, toast) {
  if (!toast || toast.timer <= 0) return;
  const alpha = Math.min(1, toast.timer / 0.35);
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 180;
  const h = 30;
  const x = (VIEW_W - w) * 0.5;
  const y = 84;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  roundRectPath(ctx, x, y, w, h, 15);
  ctx.fill();
  ctx.strokeStyle = toast.color || '#fde047';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, x, y, w, h, 15);
  ctx.stroke();
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = toast.color || '#fde047';
  ctx.fillText(toast.text, VIEW_W * 0.5, y + h * 0.5 + 0.5);
  ctx.restore();
}

export function hitTestRect(pos, rect) {
  return (
    pos.x >= rect.x &&
    pos.x <= rect.x + rect.w &&
    pos.y >= rect.y &&
    pos.y <= rect.y + rect.h
  );
}
