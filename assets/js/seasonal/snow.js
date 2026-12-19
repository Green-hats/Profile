/* Seasonal snowdrift DOM controller & multi-window lifecycle auto-binding.
   Decoupled from core app so seasonal visuals can be removed or swapped cleanly. */

import { EVENTS, FX_STATES, MEDIA } from "../core/config.js";
import { SNOW_CONFIG, createSnowdrift } from "./snow-engine.js";

export { SNOW_CONFIG, buildCapacityCurve, createSnowdrift, smoothstep } from "./snow-engine.js";

/** Mounts the snowdrift simulation onto a <pre> element using rAF pacing. */
export function mountSnowdrift(
  pre = document.querySelector(".term__snow pre"),
  { root = document.documentElement, win = window } = {},
) {
  if (!pre) return null;

  const reducedMotion = win.matchMedia(MEDIA.REDUCED_MOTION);
  const sim = createSnowdrift(SNOW_CONFIG);
  let rafId = 0;
  let lastTick = 0;

  const stop = () => {
    if (rafId) {
      win.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const paint = () => {
    pre.textContent = sim.render();
  };

  const frame = (now) => {
    rafId = 0;
    if (now - lastTick >= SNOW_CONFIG.TICK_MS) {
      lastTick = now;
      const hasMore = sim.step(SNOW_CONFIG.FLAKES_PER_TICK);
      paint();
      if (!hasMore) return;
    }
    rafId = win.requestAnimationFrame(frame);
  };

  const start = () => {
    stop();
    if (root.dataset.fx === FX_STATES.OFF) return;
    if (reducedMotion.matches) {
      sim.fill();
      paint();
      return;
    }

    sim.reset();
    paint();
    lastTick = win.performance.now();
    rafId = win.requestAnimationFrame(frame);
  };

  const handleFx = (event) => {
    if (event.detail?.fx === FX_STATES.OFF) stop();
    else start();
  };

  win.addEventListener(EVENTS.FX_CHANGE, handleFx);
  reducedMotion.addEventListener?.("change", start);
  start();

  return {
    start,
    stop,
    destroy: () => {
      stop();
      win.removeEventListener(EVENTS.FX_CHANGE, handleFx);
      reducedMotion.removeEventListener?.("change", start);
    },
  };
}

export function initSeasonalSnow({ doc = document, win = window } = {}) {
  const instances = new Map();

  const attach = (pre) => {
    if (!pre || instances.has(pre)) return;
    const ctrl = mountSnowdrift(pre, { root: doc.documentElement, win });
    if (ctrl) instances.set(pre, ctrl);
  };

  const detach = (pre) => {
    const ctrl = pre && instances.get(pre);
    if (!ctrl) return;
    ctrl.destroy();
    instances.delete(pre);
  };

  for (const pre of doc.querySelectorAll(".term__snow pre")) {
    attach(pre);
  }

  const handleOpen = (event) => {
    const term = event.detail?.element;
    attach(term?.querySelector?.(".term__snow pre"));
  };

  const handleClose = (event) => {
    const term = event.detail?.element;
    detach(term?.querySelector?.(".term__snow pre"));
  };

  win.addEventListener(EVENTS.TERM_OPEN, handleOpen);
  win.addEventListener(EVENTS.TERM_CLOSE, handleClose);

  return {
    destroy: () => {
      win.removeEventListener(EVENTS.TERM_OPEN, handleOpen);
      win.removeEventListener(EVENTS.TERM_CLOSE, handleClose);
      for (const ctrl of instances.values()) ctrl.destroy();
      instances.clear();
    },
  };
}

if (typeof document !== "undefined") {
  initSeasonalSnow();
}
