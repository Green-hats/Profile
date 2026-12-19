/* Cellular ANSI snow accumulation on top of the terminal window.
   Each flake lands on a column, relaxes to lower neighbors (sandpile
   smoothing), and steps one discrete density glyph at a time:
   " " -> "·" -> "░" -> "▒" -> "▓" -> "█". No CSS scaling or stretching. */
(() => {
  "use strict";

  const pre = document.querySelector(".term__snow pre");
  if (!pre) return;

  const CHARS = [" ", "·", "░", "▒", "▓", "█"];
  const COLS = 152;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Smooth 4-row undulating snow profile (0..18 out of 20 max):
     Row 3 (bottom): 0..5, Row 2: 5..10, Row 1: 10..15, Row 0 (crest): 15..18.
     Sweeping low-frequency swell with clear crests & valleys, no choppy hills. */
  const cap = new Uint8Array(COLS);
  const edge = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  for (let x = 0; x < COLS; x++) {
    const u = x / (COLS - 1);
    const fade = edge(x / 12) * edge((COLS - 1 - x) / 12);
    const wave =
      10.5 +
      5.2 * Math.sin(u * Math.PI * 2.15 - 0.15) +
      2.5 * Math.cos(u * Math.PI * 3.05 + 0.45);
    cap[x] = Math.round(Math.max(0, Math.min(18, wave * fade)));
  }

  const level = new Uint8Array(COLS);

  const render = () => {
    let r0 = "";
    let r1 = "";
    let r2 = "";
    let r3 = "";
    for (let x = 0; x < COLS; x++) {
      const v = level[x];
      r3 += CHARS[v > 5 ? 5 : v];
      r2 += CHARS[v > 10 ? 5 : v > 5 ? v - 5 : 0];
      r1 += CHARS[v > 15 ? 5 : v > 10 ? v - 10 : 0];
      r0 += CHARS[v > 15 ? v - 15 : 0];
    }
    pre.textContent = `${r0}\n${r1}\n${r2}\n${r3}`;
  };

  let timer = 0;
  let remaining = [];

  const stop = () => {
    if (timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  const stepFlake = () => {
    if (remaining.length === 0) return false;
    const pick = Math.floor(Math.random() * remaining.length);
    let x = remaining[pick];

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
      if (level[x] >= cap[x]) {
        const idx = remaining.indexOf(x);
        if (idx !== -1) remaining.splice(idx, 1);
      }
    }
    return remaining.length > 0;
  };

  const start = () => {
    stop();
    if (document.documentElement.dataset.fx === "off") return;
    if (reduced) {
      level.set(cap);
      render();
      return;
    }
    level.fill(0);
    remaining = [];
    for (let x = 0; x < COLS; x++) {
      if (cap[x] > 0) remaining.push(x);
    }
    render();
    timer = window.setInterval(() => {
      let active = true;
      for (let i = 0; i < 8; i++) {
        active = stepFlake();
        if (!active) break;
      }
      render();
      if (!active) stop();
    }, 70);
  };

  start();
  window.addEventListener("ghats:fx", (event) => {
    if (event.detail?.fx === "off") {
      stop();
    } else {
      start();
    }
  });
})();
