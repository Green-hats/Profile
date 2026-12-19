/* Cellular ANSI snow accumulation on top of the terminal window.
   Each flake lands on an active column, relaxes to lower neighbors
   (sandpile smoothing), and steps one discrete density glyph at a time:
   " " -> "·" -> "░" -> "▒" -> "▓" -> "█". Stops cleanly once settled. */

import { EVENTS, FX_STATES, MEDIA } from "./config.js";

export const SNOW_CONFIG = Object.freeze({
  CHARS: Object.freeze([" ", "·", "░", "▒", "▓", "█"]),
  COLS: 152,
  ROWS: 4,
  MAX_LEVEL: 18,
  EDGE_FADE_COLS: 12,
  FLAKES_PER_TICK: 8,
  TICK_MS: 70,
  RELAX_PASSES: 2,
  WAVE_BASE: 10.5,
  WAVE_SIN_AMP: 5.2,
  WAVE_SIN_FREQ: 2.15,
  WAVE_SIN_PHASE: -0.15,
  WAVE_COS_AMP: 2.5,
  WAVE_COS_FREQ: 3.05,
  WAVE_COS_PHASE: 0.45,
});

export function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Build a smooth undulating snow capacity curve tapering gently at both edges. */
export function buildCapacityCurve(config = SNOW_CONFIG) {
  const {
    COLS,
    MAX_LEVEL,
    EDGE_FADE_COLS,
    WAVE_BASE,
    WAVE_SIN_AMP,
    WAVE_SIN_FREQ,
    WAVE_SIN_PHASE,
    WAVE_COS_AMP,
    WAVE_COS_FREQ,
    WAVE_COS_PHASE,
  } = config;

  const cap = new Uint8Array(COLS);
  for (let x = 0; x < COLS; x++) {
    const u = COLS > 1 ? x / (COLS - 1) : 0;
    const fade = smoothstep(x / EDGE_FADE_COLS) * smoothstep((COLS - 1 - x) / EDGE_FADE_COLS);
    const wave =
      WAVE_BASE +
      WAVE_SIN_AMP * Math.sin(u * Math.PI * WAVE_SIN_FREQ + WAVE_SIN_PHASE) +
      WAVE_COS_AMP * Math.cos(u * Math.PI * WAVE_COS_FREQ + WAVE_COS_PHASE);
    cap[x] = Math.round(Math.max(0, Math.min(MAX_LEVEL, wave * fade)));
  }
  return cap;
}

/** Pure cellular sandpile snowdrift simulation (DOM-free, deterministic with custom rng). */
export function createSnowdrift(config = SNOW_CONFIG, rng = Math.random) {
  const { CHARS, COLS, ROWS, RELAX_PASSES } = config;
  const maxPerRow = CHARS.length - 1;
  const cap = buildCapacityCurve(config);
  const level = new Uint8Array(COLS);
  const active = new Uint16Array(COLS);
  const posOf = new Int16Array(COLS);
  const rowBuf = new Array(COLS);
  const lines = new Array(ROWS);
  let activeCount = 0;

  const removeActive = (x) => {
    const idx = posOf[x];
    if (idx < 0) return;
    const last = active[--activeCount];
    active[idx] = last;
    posOf[last] = idx;
    posOf[x] = -1;
  };

  const reset = () => {
    level.fill(0);
    posOf.fill(-1);
    activeCount = 0;
    for (let x = 0; x < COLS; x++) {
      if (cap[x] > 0) {
        posOf[x] = activeCount;
        active[activeCount++] = x;
      }
    }
  };

  const fill = () => {
    level.set(cap);
    posOf.fill(-1);
    activeCount = 0;
  };

  const stepFlake = () => {
    if (activeCount === 0) return false;
    let x = active[Math.floor(rng() * activeCount)];

    for (let pass = 0; pass < RELAX_PASSES; pass++) {
      const lOk = x > 0 && level[x - 1] < cap[x - 1] && level[x - 1] + 1 < level[x];
      const rOk = x < COLS - 1 && level[x + 1] < cap[x + 1] && level[x + 1] + 1 < level[x];
      if (lOk && rOk) {
        x += rng() < 0.5 ? -1 : 1;
      } else if (lOk) {
        x -= 1;
      } else if (rOk) {
        x += 1;
      } else {
        break;
      }
    }

    if (level[x] < cap[x]) {
      level[x] += 1;
      if (level[x] >= cap[x]) removeActive(x);
    }
    return activeCount > 0;
  };

  const step = (flakes = config.FLAKES_PER_TICK) => {
    let hasMore = activeCount > 0;
    for (let i = 0; i < flakes && hasMore; i++) {
      hasMore = stepFlake();
    }
    return hasMore;
  };

  const render = () => {
    for (let r = 0; r < ROWS; r++) {
      const floor = (ROWS - 1 - r) * maxPerRow;
      for (let x = 0; x < COLS; x++) {
        const delta = level[x] - floor;
        const idx = delta <= 0 ? 0 : delta >= maxPerRow ? maxPerRow : delta;
        rowBuf[x] = CHARS[idx];
      }
      lines[r] = rowBuf.join("");
    }
    return lines.join("\n");
  };

  reset();

  return {
    cap,
    level,
    reset,
    fill,
    stepFlake,
    step,
    render,
    isSettled: () => activeCount === 0,
  };
}

/** Mounts the snowdrift simulation onto a <pre> element using rAF pacing. */
export function mountSnowdrift(pre = document.querySelector(".term__snow pre")) {
  if (!pre) return null;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia(MEDIA.REDUCED_MOTION);
  const sim = createSnowdrift(SNOW_CONFIG);
  let rafId = 0;
  let lastTick = 0;

  const stop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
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
    rafId = window.requestAnimationFrame(frame);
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
    lastTick = performance.now();
    rafId = window.requestAnimationFrame(frame);
  };

  const handleFx = (event) => {
    if (event.detail?.fx === FX_STATES.OFF) stop();
    else start();
  };

  window.addEventListener(EVENTS.FX_CHANGE, handleFx);
  reducedMotion.addEventListener?.("change", start);
  start();

  return {
    start,
    stop,
    destroy: () => {
      stop();
      window.removeEventListener(EVENTS.FX_CHANGE, handleFx);
      reducedMotion.removeEventListener?.("change", start);
    },
  };
}

if (typeof document !== "undefined") {
  const instances = new WeakMap();

  const attach = (pre) => {
    if (!pre || instances.has(pre)) return;
    const ctrl = mountSnowdrift(pre);
    if (ctrl) instances.set(pre, ctrl);
  };

  const detach = (pre) => {
    const ctrl = pre && instances.get(pre);
    if (!ctrl) return;
    ctrl.destroy();
    instances.delete(pre);
  };

  attach(document.querySelector(".term__snow pre"));

  window.addEventListener(EVENTS.TERM_OPEN, (event) => {
    const term = event.detail?.element;
    attach(term?.querySelector?.(".term__snow pre"));
  });

  window.addEventListener(EVENTS.TERM_CLOSE, (event) => {
    const term = event.detail?.element;
    detach(term?.querySelector?.(".term__snow pre"));
  });
}
