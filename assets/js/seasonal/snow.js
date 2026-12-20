/* Seasonal snowdrift DOM controller, shake-to-shed physics & multi-window auto-binding.
   Decoupled from core app so seasonal visuals can be removed or swapped cleanly. */

import { EVENTS, FX_STATES, MEDIA } from "../core/config.js";
import { SNOW_CONFIG, createSnowdrift } from "./snow-engine.js";

export { SNOW_CONFIG, buildCapacityCurve, createSnowdrift, smoothstep } from "./snow-engine.js";

const SNOW_PRE_SELECTOR = ".term__snow pre";
const REGROW_DELAY_MS = 900;
const MIN_SHED_PARTICLES = 8;
const MAX_SHED_PARTICLES = 40;
const SHED_GLYPHS_LIGHT = Object.freeze(["·", "*", "░"]);
const SHED_GLYPHS_HEAVY = Object.freeze(["░", "▒", "▓", "█", "*"]);

function pickShedGlyph(amount, rng) {
  const pool = amount >= 7 ? SHED_GLYPHS_HEAVY : SHED_GLYPHS_LIGHT;
  return pool[Math.floor(rng() * pool.length)];
}

/** Mounts the snowdrift simulation onto a <pre> element using rAF pacing. */
export function mountSnowdrift(
  pre = document.querySelector(SNOW_PRE_SELECTOR),
  {
    root = document.documentElement,
    win = window,
    doc = document,
    hostEl = pre?.closest?.("[data-term-window]") || null,
    rng = Math.random,
  } = {},
) {
  if (!pre) return null;

  const reducedMotion = win.matchMedia?.(MEDIA.REDUCED_MOTION) ?? { matches: false };
  const sim = createSnowdrift(SNOW_CONFIG, rng);
  const shedTimers = new Set();
  let shedLayer = null;
  let rafId = 0;
  let regrowTimer = 0;
  let lastTick = 0;

  const clearShedTimers = () => {
    for (const timer of shedTimers) win.clearTimeout(timer);
    shedTimers.clear();
  };

  const clearRegrowTimer = () => {
    if (regrowTimer) {
      win.clearTimeout(regrowTimer);
      regrowTimer = 0;
    }
  };

  const stop = () => {
    if (rafId) {
      win.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    clearRegrowTimer();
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

  const resume = () => {
    stop();
    if (root.dataset.fx === FX_STATES.OFF || sim.isSettled()) return;
    if (reducedMotion.matches) {
      sim.fill();
      paint();
      return;
    }
    lastTick = win.performance.now();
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

  const ensureShedLayer = () => {
    if (shedLayer || !hostEl || !doc?.createElement) return shedLayer;
    shedLayer = doc.createElement("div");
    shedLayer.className = "term__shed";
    shedLayer.setAttribute("aria-hidden", "true");
    hostEl.append(shedLayer);
    return shedLayer;
  };

  const spawnShedParticles = (columns, direction = 0) => {
    if (reducedMotion.matches || columns.length === 0) return;
    const layer = ensureShedLayer();
    if (!layer) return;

    const targetCount = Math.min(
      MAX_SHED_PARTICLES,
      Math.max(Math.min(MIN_SHED_PARTICLES, columns.length), Math.round(columns.length / 3.4)),
    );
    const step = columns.length / targetCount;
    const burst = doc.createElement("span");
    let maxEndMs = 0;

    for (let i = 0; i < targetCount; i++) {
      const idx = Math.min(columns.length - 1, Math.floor(i * step + rng() * Math.max(1, step * 0.7)));
      const sample = columns[idx];
      const flake = doc.createElement("i");
      flake.textContent = pickShedGlyph(sample.amount, rng);

      const xPct = SNOW_CONFIG.COLS > 1 ? (sample.col / (SNOW_CONFIG.COLS - 1)) * 100 : 50;
      const bias = -direction * (14 + rng() * 20);
      const dx = bias + (rng() - 0.5) * 68;
      const dy = 74 + rng() * 116;
      const dur = 540 + rng() * 480;
      const delay = rng() * 170;
      const size = sample.amount >= 9 ? 0.66 + rng() * 0.22 : 0.56 + rng() * 0.2;

      flake.style.setProperty("--sx", `${xPct.toFixed(2)}%`);
      flake.style.setProperty("--dx-mid", `${Math.round(dx * 0.42)}px`);
      flake.style.setProperty("--dy-mid", `${Math.round(dy * 0.22)}px`);
      flake.style.setProperty("--dx", `${Math.round(dx)}px`);
      flake.style.setProperty("--dy", `${Math.round(dy)}px`);
      flake.style.setProperty("--dur", `${Math.round(dur)}ms`);
      flake.style.setProperty("--delay", `${Math.round(delay)}ms`);
      flake.style.setProperty("--sz", `${size.toFixed(2)}rem`);

      if (dur + delay > maxEndMs) maxEndMs = dur + delay;
      burst.append(flake);
    }

    layer.append(burst);
    const timer = win.setTimeout(() => {
      burst.remove();
      shedTimers.delete(timer);
    }, Math.ceil(maxEndMs) + 80);
    shedTimers.add(timer);
  };

  /** Clear/shed roof snow on shake, emit falling particles, and schedule gradual regrow. */
  const shake = ({ direction = 0, intensity = 1 } = {}) => {
    if (root.dataset.fx === FX_STATES.OFF) return 0;

    stop();
    const { totalDropped, columns } = sim.shed(intensity);
    paint();

    if (totalDropped > 0) {
      spawnShedParticles(columns, direction);
      regrowTimer = win.setTimeout(() => {
        regrowTimer = 0;
        resume();
      }, REGROW_DELAY_MS);
    } else if (!sim.isSettled()) {
      resume();
    }

    return totalDropped;
  };

  const handleFx = (event) => {
    if (event.detail?.fx === FX_STATES.OFF) {
      stop();
      clearShedTimers();
      shedLayer?.replaceChildren();
    } else {
      start();
    }
  };

  win.addEventListener(EVENTS.FX_CHANGE, handleFx);
  reducedMotion.addEventListener?.("change", start);
  start();

  return {
    start,
    stop,
    shake,
    destroy: () => {
      stop();
      clearShedTimers();
      shedLayer?.remove();
      shedLayer = null;
      win.removeEventListener(EVENTS.FX_CHANGE, handleFx);
      reducedMotion.removeEventListener?.("change", start);
    },
  };
}

export function initSeasonalSnow({ doc = document, win = window } = {}) {
  const instances = new Map();

  const attach = (pre) => {
    if (!pre || instances.has(pre)) return;
    const hostEl = pre.closest?.("[data-term-window]") || null;
    const ctrl = mountSnowdrift(pre, { root: doc.documentElement, win, doc, hostEl });
    if (ctrl) instances.set(pre, ctrl);
  };

  const detach = (pre) => {
    const ctrl = pre && instances.get(pre);
    if (!ctrl) return;
    ctrl.destroy();
    instances.delete(pre);
  };

  for (const pre of doc.querySelectorAll(SNOW_PRE_SELECTOR)) {
    attach(pre);
  }

  const handleOpen = (event) => {
    attach(event.detail?.element?.querySelector?.(SNOW_PRE_SELECTOR));
  };

  const handleClose = (event) => {
    detach(event.detail?.element?.querySelector?.(SNOW_PRE_SELECTOR));
  };

  const handleShake = (event) => {
    const detail = event.detail;
    const pre = detail?.element?.querySelector?.(SNOW_PRE_SELECTOR);
    const ctrl = pre && instances.get(pre);
    if (!ctrl) return;

    detail.handled = true;
    if (doc.documentElement.dataset.fx === FX_STATES.OFF) {
      detail.fxOff = true;
      detail.shed = 0;
      return;
    }

    detail.shed = ctrl.shake({
      direction: detail.direction ?? 0,
      intensity: detail.intensity ?? 1,
    });
  };

  win.addEventListener(EVENTS.TERM_OPEN, handleOpen);
  win.addEventListener(EVENTS.TERM_CLOSE, handleClose);
  win.addEventListener(EVENTS.TERM_SHAKE, handleShake);

  return {
    destroy: () => {
      win.removeEventListener(EVENTS.TERM_OPEN, handleOpen);
      win.removeEventListener(EVENTS.TERM_CLOSE, handleClose);
      win.removeEventListener(EVENTS.TERM_SHAKE, handleShake);
      for (const ctrl of instances.values()) ctrl.destroy();
      instances.clear();
    },
  };
}

if (typeof document !== "undefined") {
  initSeasonalSnow();
}
