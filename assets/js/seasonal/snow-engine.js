/* Pure cellular ANSI snowdrift simulation (DOM-free, deterministic with custom rng).
   Each flake lands on an active column, relaxes to lower neighbors (sandpile smoothing),
   and steps one discrete density glyph at a time: " " -> "·" -> "░" -> "▒" -> "▓" -> "█". */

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

  const addActive = (x) => {
    if (posOf[x] >= 0 || cap[x] === 0) return;
    posOf[x] = activeCount;
    active[activeCount++] = x;
  };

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
      addActive(x);
    }
  };

  /** Shake off a fraction (0..1) of accumulated snow and re-activate cleared columns. */
  const shed = (fraction = 1) => {
    const clamped = Math.max(0, Math.min(1, fraction));
    let totalDropped = 0;
    const columns = [];
    if (clamped <= 0) return { totalDropped, columns };

    for (let x = 0; x < COLS; x++) {
      const current = level[x];
      if (current <= 0) continue;
      const drop = clamped >= 1 ? current : Math.min(current, Math.ceil(current * clamped));
      if (drop <= 0) continue;
      level[x] = current - drop;
      totalDropped += drop;
      columns.push({ col: x, amount: drop, before: current });
      if (level[x] < cap[x]) addActive(x);
    }

    return { totalDropped, columns };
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
    shed,
    stepFlake,
    step,
    render,
    isSettled: () => activeCount === 0,
  };
}
