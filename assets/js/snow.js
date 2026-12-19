/* Cellular ANSI snow accumulation on top of the terminal window.
   Each flake lands on a column, relaxes to lower neighbors (sandpile
   smoothing), and steps one discrete density glyph at a time:
   " " -> "·" -> "░" -> "▒" -> "▓" -> "█". Stops once settled. */
(() => {
  "use strict";

  const pre = document.querySelector(".term__snow pre");
  if (!pre) return;

  const CHARS = [" ", "·", "░", "▒", "▓", "█"];
  const COLS = 152;
  const ROWS = 4;
  const MAX_PER_ROW = CHARS.length - 1;
  const MAX_LEVEL = 18;
  const EDGE_FADE_COLS = 12;
  const FLAKES_PER_TICK = 8;
  const TICK_MS = 70;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const smoothstep = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  /* Build smooth 4-row undulating snow capacity curve (0..18). */
  const cap = new Uint8Array(COLS);
  for (let x = 0; x < COLS; x++) {
    const u = x / (COLS - 1);
    const fade = smoothstep(x / EDGE_FADE_COLS) * smoothstep((COLS - 1 - x) / EDGE_FADE_COLS);
    const wave =
      10.5 +
      5.2 * Math.sin(u * Math.PI * 2.15 - 0.15) +
      2.5 * Math.cos(u * Math.PI * 3.05 + 0.45);
    cap[x] = Math.round(Math.max(0, Math.min(MAX_LEVEL, wave * fade)));
  }

  const level = new Uint8Array(COLS);
  const active = new Uint16Array(COLS);
  const posOf = new Int16Array(COLS);
  let activeCount = 0;
  let timer = 0;

  const removeActive = (x) => {
    const idx = posOf[x];
    if (idx < 0) return;
    const last = active[--activeCount];
    active[idx] = last;
    posOf[last] = idx;
    posOf[x] = -1;
  };

  const render = () => {
    const lines = new Array(ROWS);
    for (let r = 0; r < ROWS; r++) {
      const floor = (ROWS - 1 - r) * MAX_PER_ROW;
      let line = "";
      for (let x = 0; x < COLS; x++) {
        const delta = level[x] - floor;
        const idx = delta <= 0 ? 0 : delta >= MAX_PER_ROW ? MAX_PER_ROW : delta;
        line += CHARS[idx];
      }
      lines[r] = line;
    }
    pre.textContent = lines.join("\n");
  };

  const stop = () => {
    if (timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  const stepFlake = () => {
    if (activeCount === 0) return false;
    let x = active[Math.floor(Math.random() * activeCount)];

    /* Local sandpile relaxation: roll gently to a lower neighbor for a smooth drift. */
    for (let pass = 0; pass < 2; pass++) {
      const lOk = x > 0 && level[x - 1] < cap[x - 1] && level[x - 1] + 1 < level[x];
      const rOk = x < COLS - 1 && level[x + 1] < cap[x + 1] && level[x + 1] + 1 < level[x];
      if (lOk && rOk) {
        x += Math.random() < 0.5 ? -1 : 1;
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

  const tick = () => {
    if (document.hidden) return;
    let hasMore = true;
    for (let i = 0; i < FLAKES_PER_TICK; i++) {
      hasMore = stepFlake();
      if (!hasMore) break;
    }
    render();
    if (!hasMore) stop();
  };

  const start = () => {
    stop();
    if (document.documentElement.dataset.fx === "off") return;
    if (reducedMotion.matches) {
      level.set(cap);
      render();
      return;
    }

    level.fill(0);
    posOf.fill(-1);
    activeCount = 0;
    for (let x = 0; x < COLS; x++) {
      if (cap[x] > 0) {
        posOf[x] = activeCount;
        active[activeCount++] = x;
      }
    }
    render();
    timer = window.setInterval(tick, TICK_MS);
  };

  start();
  window.addEventListener("ghats:fx", (event) => {
    if (event.detail?.fx === "off") stop();
    else start();
  });
  reducedMotion.addEventListener?.("change", start);
})();
