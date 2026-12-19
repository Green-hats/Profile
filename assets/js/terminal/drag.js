/* Pointer drag-to-move controller for desktop terminal windows with viewport clamping
   and rapid horizontal shake gesture detection. */

const SHAKE_MIN_SWING_PX = 24;
const SHAKE_WINDOW_MS = 550;
const SHAKE_MIN_REVERSALS = 2;
const SHAKE_COOLDOWN_MS = 450;

export function clampWindowPosition(x, y, viewportWidth, viewportHeight) {
  const maxX = Math.max(80, Math.round(viewportWidth * 0.42));
  const maxY = Math.max(60, Math.round(viewportHeight * 0.32));
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

/** Pure horizontal shake detector: fires when dragging reverses direction rapidly. */
export function createShakeDetector({
  minSwingPx = SHAKE_MIN_SWING_PX,
  windowMs = SHAKE_WINDOW_MS,
  minReversals = SHAKE_MIN_REVERSALS,
  cooldownMs = SHAKE_COOLDOWN_MS,
} = {}) {
  let anchorX = null;
  let dir = 0;
  let extremeX = 0;
  let reversals = [];
  let lastTriggerAt = -Infinity;

  const reset = () => {
    anchorX = null;
    dir = 0;
    extremeX = 0;
    reversals = [];
  };

  const sample = (x, now) => {
    if (anchorX === null) {
      anchorX = x;
      extremeX = x;
      return 0;
    }

    while (reversals.length > 0 && now - reversals[0] > windowMs) {
      reversals.shift();
    }

    if (dir === 0) {
      const delta = x - anchorX;
      if (Math.abs(delta) >= minSwingPx) {
        dir = delta > 0 ? 1 : -1;
        extremeX = x;
      }
      return 0;
    }

    if ((dir > 0 && x > extremeX) || (dir < 0 && x < extremeX)) {
      extremeX = x;
      return 0;
    }

    const pullback = (x - extremeX) * -dir;
    if (pullback >= minSwingPx) {
      dir = -dir;
      anchorX = extremeX;
      extremeX = x;
      reversals.push(now);

      if (reversals.length >= minReversals && now - lastTriggerAt >= cooldownMs) {
        lastTriggerAt = now;
        reversals = [];
        return dir;
      }
    }

    return 0;
  };

  return { sample, reset };
}

export function attachWindowDrag({
  barEl,
  windowEl,
  isDisabled,
  getPosition,
  setPosition,
  onFocus,
  onShake = null,
  signal,
  win = window,
}) {
  if (!barEl) return;

  const shakeDetector = createShakeDetector();
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  const stopDrag = () => {
    if (!dragging) return;
    dragging = false;
    shakeDetector.reset();
    windowEl.classList.remove("is-dragging");
    win.removeEventListener("pointermove", onPointerMove);
    win.removeEventListener("pointerup", stopDrag);
    win.removeEventListener("pointercancel", stopDrag);
  };

  const onPointerMove = (event) => {
    if (!dragging) return;
    const { x, y } = clampWindowPosition(
      originX + (event.clientX - startX),
      originY + (event.clientY - startY),
      win.innerWidth,
      win.innerHeight,
    );
    setPosition(x, y);

    if (onShake) {
      const now = typeof event.timeStamp === "number" && event.timeStamp > 0
        ? event.timeStamp
        : win.performance.now();
      const direction = shakeDetector.sample(event.clientX, now);
      if (direction !== 0) onShake({ direction });
    }
  };

  barEl.addEventListener(
    "pointerdown",
    (event) => {
      if (isDisabled() || event.button !== 0) return;
      if (event.target.closest("button, a, input")) return;
      onFocus();
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      const pos = getPosition();
      originX = pos.x;
      originY = pos.y;
      shakeDetector.reset();
      const now = typeof event.timeStamp === "number" && event.timeStamp > 0
        ? event.timeStamp
        : win.performance.now();
      shakeDetector.sample(event.clientX, now);
      windowEl.classList.add("is-dragging");
      win.addEventListener("pointermove", onPointerMove, { signal });
      win.addEventListener("pointerup", stopDrag, { signal });
      win.addEventListener("pointercancel", stopDrag, { signal });
    },
    { signal },
  );

  signal?.addEventListener("abort", stopDrag, { once: true });
}
