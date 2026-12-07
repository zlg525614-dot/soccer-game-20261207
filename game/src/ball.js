// 3D-feel ball physics (x, y, z height), friction, goalpost bounces, goal detection, and trail rendering.

import { GOAL_POSTS, impulseNet, PITCH } from './pitch.js';

export const BALL_RADIUS = 9.2;
const GRAVITY = 560;
const GROUND_DRAG = 1.85;
const AIR_DRAG = 0.42;
const MAX_TRAIL = 22;

export function createBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    r: BALL_RADIUS,
    rollAngle: 0,
    rollPhase: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    lastTouchName: '',
    lastTouchNumber: 0,
    passTargetId: null,
    passTeam: null,
    passTimer: 0,
    isShot: false,
    shotTeam: null,
    trail: [],
    inGoal: false,
    postSpark: null,
  };
}

export function resetBallToCenter(ball) {
  ball.x = PITCH.cx;
  ball.y = PITCH.cy;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.ownerId = null;
  ball.passTargetId = null;
  ball.passTeam = null;
  ball.passTimer = 0;
  ball.isShot = false;
  ball.shotTeam = null;
  ball.trail = [];
  ball.inGoal = false;
  ball.postSpark = null;
}

export function pushTrailSample(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 95 && ball.z < 4) {
    if (ball.trail.length > 0) ball.trail.shift();
    return;
  }
  ball.trail.push({
    x: ball.x,
    y: ball.y,
    z: ball.z,
    shot: ball.isShot,
    pass: ball.passTargetId !== null,
    speed,
  });
  if (ball.trail.length > MAX_TRAIL) {
    ball.trail.shift();
  }
}

export function updateBall(ball, players, nets, dt, allowGoalCheck) {
  const events = {
    scoredBy: null,
    hitPost: null,
    hitWall: false,
    bounced: false,
  };

  if (ball.postSpark) {
    ball.postSpark.timer -= dt;
    if (ball.postSpark.timer <= 0) ball.postSpark = null;
  }

  if (ball.passTimer > 0) {
    ball.passTimer -= dt;
    if (ball.passTimer <= 0) {
      ball.passTargetId = null;
      ball.passTeam = null;
    }
  }

  // If owned by a player, smoothly track slightly ahead of their boots
  if (ball.ownerId !== null) {
    const owner = players.find((p) => p.id === ball.ownerId);
    if (owner && owner.stunTimer <= 0) {
      const lead = owner.r + ball.r + 2.5 + Math.sin(owner.stride * 2) * 1.6;
      const targetX = owner.x + Math.cos(owner.facing) * lead;
      const targetY = owner.y + Math.sin(owner.facing) * lead;
      const blend = Math.min(1, dt * 24);
      const prevX = ball.x;
      const prevY = ball.y;
      ball.x += (targetX - ball.x) * blend;
      ball.y += (targetY - ball.y) * blend;
      ball.z = Math.max(0, ball.z - dt * 160);
      ball.vz = 0;
      ball.vx = (ball.x - prevX) / Math.max(dt, 0.001);
      ball.vy = (ball.y - prevY) / Math.max(dt, 0.001);
      // Keep dribbled ball inside playable bounds
      ball.x = Math.max(PITCH.left + ball.r, Math.min(PITCH.right - ball.r, ball.x));
      ball.y = Math.max(PITCH.top + ball.r, Math.min(PITCH.bottom - ball.r, ball.y));
      updateBallRoll(ball, dt);
      if (ball.trail.length > 0) ball.trail.shift();
      return events;
    }
    ball.ownerId = null;
  }

  // Free-flight physics with sub-steps to prevent tunneling through posts or goal line
  const steps = 2;
  const subDt = dt / steps;

  for (let s = 0; s < steps; s += 1) {
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    // Vertical arc motion
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= GRAVITY * subDt;
      ball.z += ball.vz * subDt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 48) {
          ball.vz = -ball.vz * 0.48;
          events.bounced = true;
        } else {
          ball.vz = 0;
        }
      }
    }

    // Air vs ground turf drag
    const drag = ball.z > 1.5 ? AIR_DRAG : GROUND_DRAG;
    const damp = Math.exp(-drag * subDt);
    ball.vx *= damp;
    ball.vy *= damp;

    if (Math.hypot(ball.vx, ball.vy) < 8 && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
      ball.isShot = false;
      ball.shotTeam = null;
    }

    // Goalpost circle-circle collision
    for (const post of GOAL_POSTS) {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const minDist = ball.r + PITCH.postR;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.0001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = post.x + nx * minDist;
        ball.y = post.y + ny * minDist;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= 1.82 * vn * nx;
          ball.vy -= 1.82 * vn * ny;
          events.hitPost = { x: post.x, y: post.y, strength: Math.min(1, Math.abs(vn) / 600) };
          ball.postSpark = { x: post.x, y: post.y, timer: 0.28 };
          ball.passTargetId = null;
        }
      }
    }

    const inGoalMouthY = ball.y > PITCH.goalTop + ball.r * 0.45 && ball.y < PITCH.goalBottom - ball.r * 0.45;

    // Detect goal-line crossing
    if (allowGoalCheck && !ball.inGoal && inGoalMouthY) {
      if (ball.x - ball.r > PITCH.right + 1) {
        ball.inGoal = true;
        events.scoredBy = 'foxes';
        impulseNet(nets, 'right', ball.y, Math.min(260, 90 + Math.abs(ball.vx) * 0.25));
      } else if (ball.x + ball.r < PITCH.left - 1) {
        ball.inGoal = true;
        events.scoredBy = 'herons';
        impulseNet(nets, 'left', ball.y, Math.min(260, 90 + Math.abs(ball.vx) * 0.25));
      }
    }

    // Inside goal netting containment + net ripple
    if (ball.inGoal) {
      if (ball.x > PITCH.right) {
        const maxBack = PITCH.right + PITCH.goalDepth - ball.r;
        if (ball.x > maxBack) {
          ball.x = maxBack;
          if (ball.vx > 0) {
            impulseNet(nets, 'right', ball.y, Math.min(320, 110 + ball.vx * 0.42));
            ball.vx = -ball.vx * 0.22;
            ball.vy *= 0.45;
          }
        }
        if (ball.y < PITCH.goalTop + ball.r) {
          ball.y = PITCH.goalTop + ball.r;
          ball.vy = Math.abs(ball.vy) * 0.35;
        } else if (ball.y > PITCH.goalBottom - ball.r) {
          ball.y = PITCH.goalBottom - ball.r;
          ball.vy = -Math.abs(ball.vy) * 0.35;
        }
      } else if (ball.x < PITCH.left) {
        const minBack = PITCH.left - PITCH.goalDepth + ball.r;
        if (ball.x < minBack) {
          ball.x = minBack;
          if (ball.vx < 0) {
            impulseNet(nets, 'left', ball.y, Math.min(320, 110 + Math.abs(ball.vx) * 0.42));
            ball.vx = -ball.vx * 0.22;
            ball.vy *= 0.45;
          }
        }
        if (ball.y < PITCH.goalTop + ball.r) {
          ball.y = PITCH.goalTop + ball.r;
          ball.vy = Math.abs(ball.vy) * 0.35;
        } else if (ball.y > PITCH.goalBottom - ball.r) {
          ball.y = PITCH.goalBottom - ball.r;
          ball.vy = -Math.abs(ball.vy) * 0.35;
        }
      }
      continue;
    }

    // Touchlines (top and bottom cushioned 5v5 arena boards)
    if (ball.y - ball.r < PITCH.top) {
      ball.y = PITCH.top + ball.r;
      if (ball.vy < 0) {
        ball.vy = -ball.vy * 0.74;
        events.hitWall = true;
      }
    } else if (ball.y + ball.r > PITCH.bottom) {
      ball.y = PITCH.bottom - ball.r;
      if (ball.vy > 0) {
        ball.vy = -ball.vy * 0.74;
        events.hitWall = true;
      }
    }

    // Endlines outside the goal mouths
    if (!inGoalMouthY) {
      if (ball.x - ball.r < PITCH.left) {
        ball.x = PITCH.left + ball.r;
        if (ball.vx < 0) {
          ball.vx = -ball.vx * 0.72;
          ball.isShot = false;
          events.hitWall = true;
        }
      } else if (ball.x + ball.r > PITCH.right) {
        ball.x = PITCH.right - ball.r;
        if (ball.vx > 0) {
          ball.vx = -ball.vx * 0.72;
          ball.isShot = false;
          events.hitWall = true;
        }
      }
    }

    // Gentle corner unstick impulse so ball stays lively
    const cornerMargin = 26;
    const nearLeft = ball.x < PITCH.left + cornerMargin;
    const nearRight = ball.x > PITCH.right - cornerMargin;
    const nearTop = ball.y < PITCH.top + cornerMargin;
    const nearBot = ball.y > PITCH.bottom - cornerMargin;
    if ((nearLeft || nearRight) && (nearTop || nearBot) && Math.hypot(ball.vx, ball.vy) < 40) {
      ball.vx += (nearLeft ? 1 : -1) * 90 * subDt;
      ball.vy += (nearTop ? 1 : -1) * 90 * subDt;
    }
  }

  updateBallRoll(ball, dt);
  pushTrailSample(ball);

  if (Math.hypot(ball.vx, ball.vy) < 120 && ball.z < 3) {
    ball.isShot = false;
    ball.shotTeam = null;
  }

  return events;
}

function updateBallRoll(ball, dt) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 2) {
    ball.rollAngle = Math.atan2(ball.vy, ball.vx);
    ball.rollPhase += (speed * dt) / ball.r;
  }
}

export function drawBallTrail(ctx, ball) {
  const pts = ball.trail;
  if (pts.length < 2) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground shadow arc trace for elevated shots (shows ball rising off turf!)
  const hasAir = pts.some((p) => p.z > 8);
  if (hasAir) {
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(8, 28, 16, 0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(p.x, p.y + 4);
      else ctx.lineTo(p.x, p.y + 4);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Main motion streak following aerial ball position (x, y - z)
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const t = i / pts.length;
    const isShot = b.shot || a.shot;
    const isPass = b.pass || a.pass;

    const width = (isShot ? ball.r * 2.15 : isPass ? ball.r * 1.55 : ball.r * 1.05) * (0.25 + 0.75 * t);
    if (isShot) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.78 * Math.pow(t, 1.3)})`;
    } else if (isPass) {
      ctx.strokeStyle = `rgba(254, 249, 195, ${0.68 * Math.pow(t, 1.4)})`;
    } else {
      ctx.strokeStyle = `rgba(240, 253, 244, ${0.38 * t * t})`;
    }

    ctx.lineWidth = Math.max(2, width);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - a.z);
    ctx.lineTo(b.x, b.y - b.z);
    ctx.stroke();

    if ((isShot || isPass) && t > 0.25) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(isShot ? 0.72 : 0.55) * t})`;
      ctx.lineWidth = Math.max(1.2, width * 0.42);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.z);
      ctx.lineTo(b.x, b.y - b.z);
      ctx.stroke();
    }
  }

  // Post clang spark flash
  if (ball.postSpark) {
    const p = ball.postSpark;
    const alpha = Math.min(1, p.timer / 0.28);
    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 6; k += 1) {
      const ang = (k / 6) * Math.PI * 2 + 0.3;
      const inner = 7;
      const outer = 16 + (1 - alpha) * 14;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(ang) * inner, p.y + Math.sin(ang) * inner);
      ctx.lineTo(p.x + Math.cos(ang) * outer, p.y + Math.sin(ang) * outer);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawBall(ctx, ball) {
  const height = Math.max(0, ball.z);
  const scale = 1 + Math.min(0.68, height * 0.0115);
  const drawX = ball.x;
  const drawY = ball.y - height;
  const radius = ball.r * scale;

  ctx.save();

  // Detached ground shadow shrinking and softening as the ball rises
  const shadowScale = Math.max(0.42, 1 - height * 0.0085);
  const shadowAlpha = Math.max(0.16, 0.42 - height * 0.0042);
  ctx.fillStyle = `rgba(8, 24, 14, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(
    ball.x + 2 + height * 0.14,
    ball.y + 4 + height * 0.06,
    ball.r * 1.15 * shadowScale,
    ball.r * 0.72 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Subtle contrast halo when moving fast so the ball reads sharply at thumbnail size
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260 || ball.isShot) {
    ctx.strokeStyle = ball.isShot ? 'rgba(250, 204, 21, 0.55)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = ball.isShot ? 3.2 : 2;
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius + 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp bright white sphere base with shading
  const grad = ctx.createRadialGradient(
    drawX - radius * 0.32,
    drawY - radius * 0.32,
    radius * 0.12,
    drawX,
    drawY,
    radius,
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.72, '#f1f5f9');
  grad.addColorStop(1, '#cbd5e1');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
  ctx.fill();

  // Rotating soccer pentagon patches clipped to sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(drawX, drawY, radius - 0.5, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(drawX, drawY);
  ctx.rotate(ball.rollAngle);
  const shift = ((ball.rollPhase % (Math.PI * 2)) / (Math.PI * 2) - 0.5) * radius * 0.65;

  ctx.fillStyle = '#1e293b';
  drawPentagon(ctx, shift * 0.45, 0, radius * 0.34, ball.rollPhase * 0.3);

  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * Math.PI * 2 + ball.rollPhase * 0.3;
    const px = shift * 0.45 + Math.cos(ang) * radius * 0.88;
    const py = Math.sin(ang) * radius * 0.88;
    drawPentagon(ctx, px, py, radius * 0.28, ang);
  }
  ctx.restore();

  // Outer crisp rim stroke
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Gloss specular glint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(drawX - radius * 0.3, drawY - radius * 0.34, radius * 0.24, radius * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPentagon(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = rot + (i / 5) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
