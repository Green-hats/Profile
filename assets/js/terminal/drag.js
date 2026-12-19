/* Pointer drag-to-move controller for desktop terminal windows with viewport clamping. */

export function clampWindowPosition(x, y, viewportWidth, viewportHeight) {
  const maxX = Math.max(80, Math.round(viewportWidth * 0.42));
  const maxY = Math.max(60, Math.round(viewportHeight * 0.32));
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

export function attachWindowDrag({
  barEl,
  windowEl,
  isDisabled,
  getPosition,
  setPosition,
  onFocus,
  signal,
  win = window,
}) {
  if (!barEl) return;

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  const stopDrag = () => {
    if (!dragging) return;
    dragging = false;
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
      windowEl.classList.add("is-dragging");
      win.addEventListener("pointermove", onPointerMove, { signal });
      win.addEventListener("pointerup", stopDrag, { signal });
      win.addEventListener("pointercancel", stopDrag, { signal });
    },
    { signal },
  );

  signal?.addEventListener("abort", stopDrag, { once: true });
}
