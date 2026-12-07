// Pitch geometry, cached mowed turf stripes, chalk markings, boards, flags, and deformable goal nets.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const PITCH = {
  left: 118,
  right: 1162,
  top: 124,
  bottom: 696,
  width: 1044,
  height: 572,
  cx: 640,
  cy: 410,
  apron: 24,
  centerCircleR: 80,
  penaltyW: 156,
  penaltyHalfH: 162,
  sixYardW: 56,
  sixYardHalfH: 98,
  penaltySpotDist: 112,
  penaltyArcR: 70,
  cornerArcR: 20,
  goalHalfH: 76,
  goalDepth: 46,
  goalTop: 410 - 76,
  goalBottom: 410 + 76,
  postR: 6.5,
  stripes: 14,
};

export const GOAL_POSTS = [
  { x: PITCH.left, y: PITCH.goalTop, side: 'left' },
  { x: PITCH.left, y: PITCH.goalBottom, side: 'left' },
  { x: PITCH.right, y: PITCH.goalTop, side: 'right' },
  { x: PITCH.right, y: PITCH.goalBottom, side: 'right' },
];

const AD_BOARDS_TOP = [
  { label: 'MEADOW CUP', bg: '#1e293b', fg: '#f8fafc', accent: '#f59e0b' },
  { label: 'EMBER FOXES', bg: '#c2410c', fg: '#fff7ed', accent: '#fde68a' },
  { label: 'SUNLIT PARK', bg: '#166534', fg: '#ecfdf5', accent: '#86efac' },
  { label: 'FAIR PLAY', bg: '#1e293b', fg: '#e2e8f0', accent: '#38bdf8' },
  { label: 'AZURE HERONS', bg: '#1d4ed8', fg: '#eff6ff', accent: '#bae6fd' },
  { label: 'MEADOW CUP', bg: '#1e293b', fg: '#f8fafc', accent: '#f59e0b' },
];

const NET_NODES = 11;

let turfCache = null;

export function createNets() {
  return {
    left: {
      disp: new Array(NET_NODES).fill(0),
      vel: new Array(NET_NODES).fill(0),
    },
    right: {
      disp: new Array(NET_NODES).fill(0),
      vel: new Array(NET_NODES).fill(0),
    },
  };
}

export function impulseNet(nets, side, impactY, strength) {
  const net = nets[side];
  if (!net) return;
  const t = Math.max(0, Math.min(1, (impactY - PITCH.goalTop) / (PITCH.goalHalfH * 2)));
  const centerIdx = t * (NET_NODES - 1);
  for (let i = 1; i < NET_NODES - 1; i += 1) {
    const dist = Math.abs(i - centerIdx);
    const weight = Math.exp(-(dist * dist) / 4.2);
    net.vel[i] += strength * weight;
  }
}

export function setStaticNetBulge(nets, side, impactY, amount) {
  const net = nets[side];
  if (!net) return;
  const t = Math.max(0, Math.min(1, (impactY - PITCH.goalTop) / (PITCH.goalHalfH * 2)));
  const centerIdx = t * (NET_NODES - 1);
  for (let i = 1; i < NET_NODES - 1; i += 1) {
    const dist = Math.abs(i - centerIdx);
    const endFade = Math.sin((i / (NET_NODES - 1)) * Math.PI);
    net.disp[i] = amount * Math.exp(-(dist * dist) / 3.8) * (0.45 + 0.55 * endFade);
    net.vel[i] = 0;
  }
}

export function updateNets(nets, dt) {
  const stiffness = 135;
  const damping = 7.2;
  const coupling = 38;

  for (const side of ['left', 'right']) {
    const net = nets[side];
    const nextAcc = new Array(NET_NODES).fill(0);
    for (let i = 1; i < NET_NODES - 1; i += 1) {
      const spring = -stiffness * net.disp[i];
      const damp = -damping * net.vel[i];
      const neighbor = coupling * (net.disp[i - 1] + net.disp[i + 1] - 2 * net.disp[i]);
      nextAcc[i] = spring + damp + neighbor;
    }
    for (let i = 1; i < NET_NODES - 1; i += 1) {
      net.vel[i] += nextAcc[i] * dt;
      net.disp[i] += net.vel[i] * dt;
      net.disp[i] = Math.max(-24, Math.min(24, net.disp[i]));
    }
    net.disp[0] = 0;
    net.disp[NET_NODES - 1] = 0;
  }
}

function buildTurfCache() {
  const off = document.createElement('canvas');
  off.width = VIEW_W;
  off.height = VIEW_H;
  const ctx = off.getContext('2d');

  // Outer stadium slate apron
  ctx.fillStyle = '#202934';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Terraced concrete/wood stand backing around all four sides
  drawStandTerraces(ctx);

  // Subtle track/brick walkway rim around grass apron
  const padOut = PITCH.apron + 14;
  ctx.fillStyle = '#334150';
  roundRectPath(
    ctx,
    PITCH.left - padOut,
    PITCH.top - padOut,
    PITCH.width + padOut * 2,
    PITCH.height + padOut * 2,
    12,
  );
  ctx.fill();

  // Deep trimmed grass runoff apron
  const ax = PITCH.left - PITCH.apron;
  const ay = PITCH.top - PITCH.apron;
  const aw = PITCH.width + PITCH.apron * 2;
  const ah = PITCH.height + PITCH.apron * 2;
  ctx.fillStyle = '#26733b';
  roundRectPath(ctx, ax, ay, aw, ah, 8);
  ctx.fill();

  // Subtle mowed apron border stripe
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 4;
  roundRectPath(ctx, ax + 6, ay + 6, aw - 12, ah - 12, 6);
  ctx.stroke();

  // Inside goal mouth turf patch
  ctx.fillStyle = '#246b37';
  ctx.fillRect(PITCH.left - PITCH.goalDepth, PITCH.goalTop, PITCH.goalDepth, PITCH.goalHalfH * 2);
  ctx.fillRect(PITCH.right, PITCH.goalTop, PITCH.goalDepth, PITCH.goalHalfH * 2);

  // Alternating vertical mowed pitch stripes
  const stripeW = PITCH.width / PITCH.stripes;
  for (let i = 0; i < PITCH.stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8c48' : '#379c52';
    const sx = PITCH.left + i * stripeW;
    ctx.fillRect(sx, PITCH.top, Math.ceil(stripeW) + 0.5, PITCH.height);
  }

  // Subtle cross-cut horizontal lawn sheen bands
  const hBands = 6;
  const hBandH = PITCH.height / hBands;
  for (let j = 0; j < hBands; j += 1) {
    if (j % 2 === 1) {
      ctx.fillStyle = 'rgba(255, 255, 230, 0.028)';
      ctx.fillRect(PITCH.left, PITCH.top + j * hBandH, PITCH.width, hBandH);
    }
  }

  // Deterministic subtle organic grass blade texture
  let seed = 918273;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2400; i += 1) {
    const gx = ax + nextRand() * aw;
    const gy = ay + nextRand() * ah;
    const bright = nextRand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(190, 242, 160, 0.055)' : 'rgba(12, 52, 22, 0.065)';
    ctx.fillRect(gx, gy, 2 + nextRand() * 3, 1.3);
  }

  // Subtle worn goalkeeper box grass patina
  const leftWear = ctx.createRadialGradient(PITCH.left + 26, PITCH.cy, 6, PITCH.left + 26, PITCH.cy, 66);
  leftWear.addColorStop(0, 'rgba(130, 118, 66, 0.14)');
  leftWear.addColorStop(1, 'rgba(130, 118, 66, 0)');
  ctx.fillStyle = leftWear;
  ctx.fillRect(PITCH.left, PITCH.cy - 70, 96, 140);

  const rightWear = ctx.createRadialGradient(PITCH.right - 26, PITCH.cy, 6, PITCH.right - 26, PITCH.cy, 66);
  rightWear.addColorStop(0, 'rgba(130, 118, 66, 0.14)');
  rightWear.addColorStop(1, 'rgba(130, 118, 66, 0)');
  ctx.fillStyle = rightWear;
  ctx.fillRect(PITCH.right - 96, PITCH.cy - 70, 96, 140);

  // Subtle painted Meadow Cup concentric motif inside center circle
  ctx.save();
  ctx.strokeStyle = 'rgba(240, 253, 244, 0.08)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerCircleR - 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Warm crisp chalk pitch markings
  drawMarkings(ctx);

  // Soft perimeter cast shadow from north stand onto apron edge
  const northShadow = ctx.createLinearGradient(0, ay, 0, ay + 24);
  northShadow.addColorStop(0, 'rgba(8, 22, 14, 0.28)');
  northShadow.addColorStop(1, 'rgba(8, 22, 14, 0)');
  ctx.fillStyle = northShadow;
  ctx.fillRect(ax, ay, aw, 24);

  // Golden-hour sunlit diagonal wash across the meadow pitch
  const sunWash = ctx.createRadialGradient(340, 150, 40, 560, 380, 860);
  sunWash.addColorStop(0, 'rgba(255, 248, 200, 0.10)');
  sunWash.addColorStop(0.55, 'rgba(255, 248, 200, 0.02)');
  sunWash.addColorStop(1, 'rgba(10, 28, 18, 0.14)');
  ctx.fillStyle = sunWash;
  ctx.fillRect(ax, ay, aw, ah);

  // Team dugout canopies along the upper touchline
  drawDugout(ctx, 316, PITCH.top - PITCH.apron - 1, 114, 15, '#c2410c', 'FOX');
  drawDugout(ctx, 850, PITCH.top - PITCH.apron - 1, 114, 15, '#1d4ed8', 'HER');

  return off;
}

function drawStandTerraces(ctx) {
  // Top stand tiers
  const topTiers = [
    { y: 0, h: 28, color: '#242f3c' },
    { y: 28, h: 26, color: '#2a3644' },
    { y: 54, h: 24, color: '#313f4f' },
    { y: 78, h: 14, color: '#1b242f' },
  ];
  for (const tier of topTiers) {
    ctx.fillStyle = tier.color;
    ctx.fillRect(62, tier.y, VIEW_W - 124, tier.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(62, tier.y + tier.h - 2, VIEW_W - 124, 1.5);
  }

  // Bottom stand tiers
  const botTiers = [
    { y: 726, h: 14, color: '#1b242f' },
    { y: 740, h: 20, color: '#313f4f' },
    { y: 760, h: 20, color: '#2a3644' },
    { y: 780, h: 20, color: '#242f3c' },
  ];
  for (const tier of botTiers) {
    ctx.fillStyle = tier.color;
    ctx.fillRect(62, tier.y, VIEW_W - 124, tier.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(62, tier.y, VIEW_W - 124, 1.5);
  }

  // Left behind-goal stand tiers
  const leftTiers = [
    { x: 0, w: 22, color: '#242f3c' },
    { x: 22, w: 20, color: '#2a3644' },
    { x: 42, w: 18, color: '#313f4f' },
    { x: 60, w: 8, color: '#1b242f' },
  ];
  for (const tier of leftTiers) {
    ctx.fillStyle = tier.color;
    ctx.fillRect(tier.x, 86, tier.w, VIEW_H - 172);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(tier.x + tier.w - 1.5, 86, 1.5, VIEW_H - 172);
  }

  // Right behind-goal stand tiers
  const rightTiers = [
    { x: VIEW_W - 68, w: 8, color: '#1b242f' },
    { x: VIEW_W - 60, w: 18, color: '#313f4f' },
    { x: VIEW_W - 42, w: 20, color: '#2a3644' },
    { x: VIEW_W - 22, w: 22, color: '#242f3c' },
  ];
  for (const tier of rightTiers) {
    ctx.fillStyle = tier.color;
    ctx.fillRect(tier.x, 86, tier.w, VIEW_H - 172);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(tier.x, 86, 1.5, VIEW_H - 172);
  }

  // Corner floodlight tower bases (warm architectural accents)
  const corners = [
    [32, 44],
    [VIEW_W - 32, 44],
    [32, VIEW_H - 44],
    [VIEW_W - 32, VIEW_H - 44],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#18212b';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDugout(ctx, x, y, w, h, teamColor, code) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  roundRectPath(ctx, x + 2, y + 3, w, h, 3);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();

  ctx.fillStyle = teamColor;
  ctx.fillRect(x + 2, y + 1.5, w - 4, 4);

  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(x + 12 + i * 24, y + 7.5, 16, 4.5);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '700 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(code, x + w * 0.5, y - 2);
  ctx.restore();
}

function drawMarkings(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(246, 251, 242, 0.92)';
  ctx.fillStyle = 'rgba(246, 251, 242, 0.94)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer chalk glow for sharp miniature legibility
  ctx.shadowColor = 'rgba(18, 56, 28, 0.35)';
  ctx.shadowBlur = 3;

  // Outer touchlines & goal lines
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();

  // Centre circle & centre spot
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerCircleR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Left penalty box & six-yard box
  ctx.strokeRect(
    PITCH.left,
    PITCH.cy - PITCH.penaltyHalfH,
    PITCH.penaltyW,
    PITCH.penaltyHalfH * 2,
  );
  ctx.strokeRect(
    PITCH.left,
    PITCH.cy - PITCH.sixYardHalfH,
    PITCH.sixYardW,
    PITCH.sixYardHalfH * 2,
  );

  // Right penalty box & six-yard box
  ctx.strokeRect(
    PITCH.right - PITCH.penaltyW,
    PITCH.cy - PITCH.penaltyHalfH,
    PITCH.penaltyW,
    PITCH.penaltyHalfH * 2,
  );
  ctx.strokeRect(
    PITCH.right - PITCH.sixYardW,
    PITCH.cy - PITCH.sixYardHalfH,
    PITCH.sixYardW,
    PITCH.sixYardHalfH * 2,
  );

  // Penalty spots
  const leftSpotX = PITCH.left + PITCH.penaltySpotDist;
  const rightSpotX = PITCH.right - PITCH.penaltySpotDist;
  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, 4.6, 0, Math.PI * 2);
  ctx.arc(rightSpotX, PITCH.cy, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty arcs (clipped outside the penalty box)
  const arcHalfAngle = Math.acos((PITCH.penaltyW - PITCH.penaltySpotDist) / PITCH.penaltyArcR);
  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, PITCH.penaltyArcR, -arcHalfAngle, arcHalfAngle);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    rightSpotX,
    PITCH.cy,
    PITCH.penaltyArcR,
    Math.PI - arcHalfAngle,
    Math.PI + arcHalfAngle,
  );
  ctx.stroke();

  // Corner arcs
  const r = PITCH.cornerArcR;
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.top, r, 0, Math.PI * 0.5);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.top, r, Math.PI * 0.5, Math.PI);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.bottom, r, Math.PI, Math.PI * 1.5);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.bottom, r, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function drawPitch(ctx, time, goalFlashTeam, goalTimer) {
  if (!turfCache) {
    turfCache = buildTurfCache();
  }
  ctx.drawImage(turfCache, 0, 0);
  drawPerimeterBoards(ctx, time, goalFlashTeam, goalTimer);
  drawCornerFlags(ctx, time);
}

function drawPerimeterBoards(ctx, time, goalFlashTeam, goalTimer) {
  const isGoal = Boolean(goalFlashTeam && goalTimer > 0);
  const pulse = isGoal ? Math.sin(time * 18) > 0 : false;
  const boardH = 12;
  const startX = PITCH.left - 8;
  const totalW = PITCH.width + 16;
  const segW = totalW / AD_BOARDS_TOP.length;
  const topY = PITCH.top - PITCH.apron - boardH + 1;
  const botY = PITCH.bottom + PITCH.apron - 1;

  ctx.save();
  ctx.font = '800 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < AD_BOARDS_TOP.length; i += 1) {
    const item = AD_BOARDS_TOP[i];
    const bx = startX + i * segW;
    const w = segW - 3;

    const bg = isGoal
      ? pulse
        ? goalFlashTeam === 'foxes'
          ? '#ea580c'
          : '#2563eb'
        : '#facc15'
      : item.bg;
    const fg = isGoal ? (pulse ? '#ffffff' : '#111827') : item.fg;
    const text = isGoal ? 'GOAL!  MEADOW CUP' : item.label;

    // Top row board
    ctx.fillStyle = bg;
    ctx.fillRect(bx, topY, w, boardH);
    ctx.fillStyle = isGoal ? '#ffffff' : item.accent;
    ctx.fillRect(bx, topY, 4, boardH);
    ctx.fillStyle = fg;
    ctx.fillText(text, bx + w * 0.5, topY + boardH * 0.5 + 0.4);

    // Bottom row board (skipping dugout illusion, crisp symmetry)
    ctx.fillStyle = bg;
    ctx.fillRect(bx, botY, w, boardH);
    ctx.fillStyle = isGoal ? '#ffffff' : item.accent;
    ctx.fillRect(bx + w - 4, botY, 4, boardH);
    ctx.fillStyle = fg;
    ctx.fillText(text, bx + w * 0.5, botY + boardH * 0.5 + 0.4);
  }
  ctx.restore();
}

function drawCornerFlags(ctx, time) {
  const flags = [
    { x: PITCH.left, y: PITCH.top, dx: -1, dy: -1, color: '#f97316' },
    { x: PITCH.right, y: PITCH.top, dx: 1, dy: -1, color: '#3b82f6' },
    { x: PITCH.left, y: PITCH.bottom, dx: -1, dy: 1, color: '#f97316' },
    { x: PITCH.right, y: PITCH.bottom, dx: 1, dy: 1, color: '#3b82f6' },
  ];

  ctx.save();
  for (let i = 0; i < flags.length; i += 1) {
    const f = flags[i];
    const wave = Math.sin(time * 5.2 + i * 1.4) * 3;
    const tipX = f.x + f.dx * 10;
    const tipY = f.y + f.dy * 8 - 10;

    // Pole shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + f.dx * 12 + 4, f.y + f.dy * 4 + 4);
    ctx.stroke();

    // Pennant cloth
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + 13, tipY + 3 + wave);
    ctx.lineTo(tipX, tipY + 7);
    ctx.closePath();
    ctx.fill();

    // Pole shaft
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawGoalNets(ctx, nets) {
  drawSingleGoal(ctx, 'left', nets.left);
  drawSingleGoal(ctx, 'right', nets.right);
}

function drawSingleGoal(ctx, side, net) {
  const isLeft = side === 'left';
  const dir = isLeft ? -1 : 1;
  const frontX = isLeft ? PITCH.left : PITCH.right;
  const backX = frontX + dir * PITCH.goalDepth;
  const topY = PITCH.goalTop;
  const botY = PITCH.goalBottom;
  const h = botY - topY;

  const backPoints = [];
  for (let i = 0; i < NET_NODES; i += 1) {
    const t = i / (NET_NODES - 1);
    const y = topY + t * h;
    const x = backX + dir * net.disp[i];
    backPoints.push({ x, y });
  }

  ctx.save();

  // Goal interior ambient shadow
  ctx.fillStyle = 'rgba(10, 26, 18, 0.24)';
  ctx.beginPath();
  ctx.moveTo(frontX, topY);
  for (const pt of backPoints) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(frontX, botY);
  ctx.closePath();
  ctx.fill();

  // Translucent net roof tint for depth
  ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
  ctx.fill();

  // Deformable mesh grid lines
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
  ctx.lineWidth = 1.1;

  // Horizontal strands connecting goal line to deformable back net
  for (let i = 1; i < NET_NODES - 1; i += 1) {
    const pt = backPoints[i];
    ctx.beginPath();
    ctx.moveTo(frontX, pt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  // Vertical curved strands bulging dynamically across depth
  const depthCols = 5;
  for (let c = 1; c <= depthCols; c += 1) {
    const frac = c / depthCols;
    ctx.beginPath();
    for (let i = 0; i < NET_NODES; i += 1) {
      const pt = backPoints[i];
      const gx = frontX + (pt.x - frontX) * frac;
      if (i === 0) ctx.moveTo(gx, pt.y);
      else ctx.lineTo(gx, pt.y);
    }
    ctx.stroke();
  }

  // Side stanchion diagonal braces
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(frontX, topY);
  ctx.lineTo(backX, topY);
  ctx.moveTo(frontX, botY);
  ctx.lineTo(backX, botY);
  ctx.stroke();

  // Outer curved rear support frame
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < NET_NODES; i += 1) {
    const pt = backPoints[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Thick bright white top crossbar (drawn slightly elevated outward for top-down 3D feel)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetX = isLeft ? 3 : -3;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(frontX, topY);
  ctx.lineTo(frontX, botY);
  ctx.stroke();

  // Crisp metallic goalposts
  ctx.shadowBlur = 3;
  for (const py of [topY, botY]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(frontX, py, PITCH.postR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
