// Keyboard and mouse input state mapped to logical 1280x800 pitch coordinates.

import { VIEW_H, VIEW_W } from './pitch.js';

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Tab',
]);

export function createInputController(canvas) {
  const keysDown = new Set();
  const keysPressed = new Set();
  const keysReleased = new Set();

  const mouse = {
    x: VIEW_W * 0.5,
    y: VIEW_H * 0.5,
    active: false,
    lastMoveAt: -10,
    leftDown: false,
    leftPressed: false,
    leftReleased: false,
    clickPos: null,
  };

  let clockTime = 0;

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: VIEW_W * 0.5, y: VIEW_H * 0.5 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function onKeyDown(event) {
    const code = event.code;
    if (PREVENT_DEFAULT_CODES.has(code)) {
      event.preventDefault();
    }
    if (!keysDown.has(code)) {
      keysPressed.add(code);
    }
    keysDown.add(code);
  }

  function onKeyUp(event) {
    const code = event.code;
    if (keysDown.has(code)) {
      keysReleased.add(code);
    }
    keysDown.delete(code);
  }

  function onBlur() {
    keysDown.clear();
    mouse.leftDown = false;
  }

  function onMouseMove(event) {
    const pos = toLogicalCoords(event.clientX, event.clientY);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.active = true;
    mouse.lastMoveAt = clockTime;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    const pos = toLogicalCoords(event.clientX, event.clientY);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.active = true;
    mouse.lastMoveAt = clockTime;
    mouse.leftDown = true;
    mouse.leftPressed = true;
    mouse.clickPos = { x: pos.x, y: pos.y };
  }

  function onMouseUp(event) {
    if (event.button !== 0) return;
    mouse.leftDown = false;
    mouse.leftReleased = true;
  }

  function onMouseLeave() {
    mouse.active = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('contextmenu', onContextMenu);

  function setTime(t) {
    clockTime = t;
  }

  function getMoveVector() {
    let dx = 0;
    let dy = 0;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) dx -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) dx += 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) dy -= 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) dy += 1;
    const mag = Math.hypot(dx, dy);
    if (mag > 0) {
      dx /= mag;
      dy /= mag;
    }
    return { x: dx, y: dy, mag: mag > 0 ? 1 : 0 };
  }

  function isSprinting() {
    return keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
  }

  function isShootHeld() {
    return keysDown.has('KeyK') || keysDown.has('Space');
  }

  function wasShootPressed() {
    return keysPressed.has('KeyK') || keysPressed.has('Space');
  }

  function wasShootReleased() {
    return keysReleased.has('KeyK') || keysReleased.has('Space');
  }

  function wasPassPressed() {
    return keysPressed.has('KeyJ') || mouse.leftPressed;
  }

  function wasMousePassPressed() {
    return mouse.leftPressed;
  }

  function hasRecentMouseAim() {
    return mouse.active && clockTime - mouse.lastMoveAt < 3.5;
  }

  function wasKeyPressed(code) {
    return keysPressed.has(code);
  }

  function isAnyStartPressed() {
    return keysPressed.has('Enter') || keysPressed.has('Space');
  }

  function consumeClick() {
    const pos = mouse.clickPos;
    mouse.clickPos = null;
    return pos;
  }

  function endFrame() {
    keysPressed.clear();
    keysReleased.clear();
    mouse.leftPressed = false;
    mouse.leftReleased = false;
    mouse.clickPos = null;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    canvas.removeEventListener('contextmenu', onContextMenu);
  }

  return {
    mouse,
    setTime,
    getMoveVector,
    isSprinting,
    isShootHeld,
    wasShootPressed,
    wasShootReleased,
    wasPassPressed,
    wasMousePassPressed,
    hasRecentMouseAim,
    wasKeyPressed,
    isAnyStartPressed,
    consumeClick,
    endFrame,
    destroy,
  };
}
