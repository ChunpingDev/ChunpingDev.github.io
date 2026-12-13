// Unified Mouse / Touch / Keyboard Input (48px Mobile Offset, Input Isolation, Forgiving Dry-Flip, Never Bind Escape)

import { ARENA, PHYSICS } from './config.js';
import { clamp } from './physics.js';

export function createInputController(canvas, callbacks) {
  let isAiming = false;
  let aimAngle = -Math.PI / 2 + 0.12;
  let lastPointerDownWasTouch = false;

  function toArenaCoords(clientX, clientY, isTouch) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = ARENA.WIDTH / Math.max(1, rect.width);
    const scaleY = ARENA.HEIGHT / Math.max(1, rect.height);
    const x = (clientX - rect.left) * scaleX;
    // 48px vertical touch offset so thumb never covers cannon or aim line
    const y = (clientY - rect.top) * scaleY - (isTouch ? 48 : 0);
    return { x, y };
  }

  function updateAimFromPoint(pt, aimStyle) {
    let dx = pt.x - ARENA.CANNON_X;
    let dy = pt.y - ARENA.CANNON_Y;
    if (aimStyle === 'slingshot' && dy > 0) {
      dx = -dx;
      dy = -dy;
    }
    if (dy > -20) dy = -20;
    const minRad = (PHYSICS.MIN_AIM_DEG * Math.PI) / 180;
    let ang = Math.atan2(dy, dx);
    ang = clamp(ang, -Math.PI + minRad, -minRad);
    aimAngle = ang;
    callbacks.onAimChange(aimAngle);
  }

  function onPointerDown(e) {
    if (callbacks.isBlocked && callbacks.isBlocked()) return;
    if (e.button !== undefined && e.button !== 0) return;
    callbacks.onGesture();
    const isTouch = e.pointerType === 'touch';
    lastPointerDownWasTouch = isTouch;
    const pt = toArenaCoords(e.clientX, e.clientY, isTouch);
    const mode = callbacks.getMode();

    if (mode === 'PLACING' || mode === 'AIMING') {
      if (callbacks.tryStartDragContraption && callbacks.tryStartDragContraption(pt.x, pt.y)) {
        return;
      }
    }

    if (mode === 'PLACING') {
      callbacks.onPlaceClick(pt.x, pt.y);
      return;
    }

    if (mode === 'AIMING') {
      isAiming = true;
      updateAimFromPoint(pt, callbacks.getAimStyle());
      return;
    }

    if (mode === 'IN_FLIGHT') {
      // Flipper Slam triggers strictly on pointerdown during IN_FLIGHT
      callbacks.onFlipperPress();
    }
  }

  function onPointerMove(e) {
    if (callbacks.isBlocked && callbacks.isBlocked()) return;
    const isTouch = e.pointerType === 'touch' || lastPointerDownWasTouch;
    const pt = toArenaCoords(e.clientX, e.clientY, isTouch);
    const mode = callbacks.getMode();

    if (callbacks.isDraggingContraption && callbacks.isDraggingContraption()) {
      callbacks.onDragContraptionMove(pt.x, pt.y);
      return;
    }

    if (mode === 'AIMING' && (isAiming || (!isTouch && callbacks.getAimStyle() === 'direct'))) {
      updateAimFromPoint(pt, callbacks.getAimStyle());
    }
  }

  function onPointerUp(e) {
    if (callbacks.isBlocked && callbacks.isBlocked()) return;
    const isTouch = e.pointerType === 'touch' || lastPointerDownWasTouch;
    const pt = toArenaCoords(e.clientX, e.clientY, isTouch);

    if (callbacks.isDraggingContraption && callbacks.isDraggingContraption()) {
      callbacks.onDragContraptionEnd(pt.x, pt.y);
      return;
    }

    if (isAiming && callbacks.getMode() === 'AIMING') {
      isAiming = false;
      // Drag below cannon rail cancels aim on touch
      if (isTouch && (e.clientY - canvas.getBoundingClientRect().top) * (ARENA.HEIGHT / canvas.getBoundingClientRect().height) > ARENA.CANNON_Y + 18) {
        return;
      }
      // Fire triggers on pointerup during AIMING (isolated from Flipper pointerdown!)
      callbacks.onFire(aimAngle);
    }
  }

  function onPointerCancel() {
    if (callbacks.isDraggingContraption && callbacks.isDraggingContraption()) {
      if (callbacks.onDragContraptionCancel) callbacks.onDragContraptionCancel();
    }
    if (isAiming) {
      isAiming = false;
    }
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (callbacks.isBlocked && callbacks.isBlocked()) return;
    // Escape is strictly unbound (reserved for CrazyGames fullscreen host)
    if (e.code === 'Space') {
      e.preventDefault();
      callbacks.onGesture();
      const mode = callbacks.getMode();
      if (mode === 'IN_FLIGHT') callbacks.onFlipperPress();
      else if (mode === 'AIMING') callbacks.onFire(aimAngle);
    } else if (e.code === 'Enter') {
      if (callbacks.getMode() === 'AIMING') {
        callbacks.onGesture();
        callbacks.onFire(aimAngle);
      }
    } else if (e.code === 'KeyP') {
      callbacks.onPauseToggle();
    } else if (e.code === 'KeyR' || e.code === 'KeyF') {
      if (callbacks.getMode() === 'IN_FLIGHT') callbacks.onTurboOrRecall();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);

  return {
    getAimAngle: () => aimAngle,
    setAimAngle: (a) => { aimAngle = a; },
    destroy: () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
