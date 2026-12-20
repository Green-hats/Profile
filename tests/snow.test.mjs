import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENTS, FX_STATES, MEDIA } from "../assets/js/core/config.js";
import {
  SNOW_CONFIG,
  buildCapacityCurve,
  createSnowdrift,
  smoothstep,
} from "../assets/js/seasonal/snow-engine.js";
import { initSeasonalSnow, mountSnowdrift } from "../assets/js/seasonal/snow.js";
import {
  createMockDocument,
  createMockWindow,
  createTerminalFixture,
} from "./helpers/dom-mock.mjs";

function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("snowdrift simulation", () => {
  it("clamps smoothstep smoothly between 0 and 1", () => {
    assert.equal(smoothstep(-1), 0);
    assert.equal(smoothstep(0), 0);
    assert.equal(smoothstep(0.5), 0.5);
    assert.equal(smoothstep(1), 1);
    assert.equal(smoothstep(2), 1);
  });

  it("builds a bounded capacity curve tapering to zero at both edges", () => {
    const cap = buildCapacityCurve(SNOW_CONFIG);
    assert.equal(cap.length, SNOW_CONFIG.COLS);
    assert.equal(cap[0], 0);
    assert.equal(cap[SNOW_CONFIG.COLS - 1], 0);

    let maxVal = 0;
    for (const v of cap) {
      assert.ok(v >= 0 && v <= SNOW_CONFIG.MAX_LEVEL);
      if (v > maxVal) maxVal = v;
    }
    assert.ok(maxVal > 10, "expected undulating peak height");
  });

  it("accumulates monotonically and settles cleanly at capacity", () => {
    const sim = createSnowdrift(SNOW_CONFIG, createSeededRng(1337));
    assert.equal(sim.isSettled(), false);
    assert.ok(sim.level.every((v) => v === 0));

    const totalCapacity = sim.cap.reduce((sum, v) => sum + v, 0);
    let ticks = 0;
    while (!sim.isSettled() && ticks < totalCapacity + 10) {
      sim.step(SNOW_CONFIG.FLAKES_PER_TICK);
      ticks++;
    }

    assert.equal(sim.isSettled(), true);
    assert.deepEqual([...sim.level], [...sim.cap]);
  });

  it("renders exact ROWS x COLS grid using valid density glyphs", () => {
    const sim = createSnowdrift(SNOW_CONFIG, createSeededRng(7));
    sim.fill();
    assert.equal(sim.isSettled(), true);

    const output = sim.render();
    const lines = output.split("\n");
    const glyphSet = new Set(SNOW_CONFIG.CHARS);

    assert.equal(lines.length, SNOW_CONFIG.ROWS);
    for (const line of lines) {
      assert.equal(line.length, SNOW_CONFIG.COLS);
      for (const ch of line) {
        assert.ok(glyphSet.has(ch), `unexpected glyph "${ch}"`);
      }
    }

    sim.reset();
    assert.equal(sim.isSettled(), false);
    assert.ok(sim.render().replaceAll("\n", "").trim() === "");
  });

  it("sheds accumulated snow cleanly and re-activates columns to settle again", () => {
    const sim = createSnowdrift(SNOW_CONFIG, createSeededRng(99));
    sim.fill();
    assert.equal(sim.isSettled(), true);

    const partial = sim.shed(0.5);
    assert.ok(partial.totalDropped > 0);
    assert.ok(partial.columns.length > 0);
    assert.equal(sim.isSettled(), false);

    const full = sim.shed(1);
    assert.ok(full.totalDropped > 0);
    assert.ok(sim.level.every((v) => v === 0));
    assert.equal(sim.render().replaceAll("\n", "").trim(), "");
    assert.equal(sim.isSettled(), false);

    const empty = sim.shed(1);
    assert.equal(empty.totalDropped, 0);
    assert.equal(empty.columns.length, 0);

    const totalCapacity = sim.cap.reduce((sum, v) => sum + v, 0);
    let ticks = 0;
    while (!sim.isSettled() && ticks < totalCapacity + 10) {
      sim.step(SNOW_CONFIG.FLAKES_PER_TICK);
      ticks++;
    }
    assert.equal(sim.isSettled(), true);
    assert.deepEqual([...sim.level], [...sim.cap]);
  });
});

describe("seasonal snow DOM controller", () => {
  it("accumulates via rAF, sheds particles on shake, regrows, and pauses on FX off", () => {
    const doc = createMockDocument();
    const win = createMockWindow();
    const { term, snowPre } = createTerminalFixture(doc);

    const ctrl = mountSnowdrift(snowPre, {
      root: doc.documentElement,
      win,
      doc,
      hostEl: term,
      rng: createSeededRng(2026),
    });

    // Advance several rAF frames to build visible roof snow
    for (let i = 0; i < 6; i++) win.flushRaf(80);
    assert.ok(snowPre.textContent.replaceAll("\n", "").trim().length > 0);

    const dropped = ctrl.shake({ direction: 1, intensity: 1 });
    assert.ok(dropped > 0);
    assert.equal(snowPre.textContent.replaceAll("\n", "").trim(), "");
    assert.ok(term.querySelector(".term__shed"));

    // After regrow delay, rAF resumes accumulation
    win.advanceTime(1000);
    win.flushRaf(80);
    assert.ok(snowPre.textContent.replaceAll("\n", "").trim().length > 0);

    // FX off stops rAF and clears shedding layer
    doc.documentElement.dataset.fx = FX_STATES.OFF;
    win.dispatchEvent(new CustomEvent(EVENTS.FX_CHANGE, { detail: { fx: FX_STATES.OFF } }));
    assert.equal(win.pendingRafCount(), 0);
    assert.equal(ctrl.shake(), 0);

    ctrl.destroy();
    assert.equal(term.querySelector(".term__shed"), null);
  });

  it("refills static snowdrift after shake under prefers-reduced-motion", () => {
    const doc = createMockDocument();
    const win = createMockWindow({ matchesByQuery: { [MEDIA.REDUCED_MOTION]: true } });
    const { term, snowPre } = createTerminalFixture(doc);

    const ctrl = mountSnowdrift(snowPre, {
      root: doc.documentElement,
      win,
      doc,
      hostEl: term,
      rng: createSeededRng(7),
    });

    assert.equal(win.pendingRafCount(), 0);
    assert.ok(snowPre.textContent.replaceAll("\n", "").trim().length > 0);

    const dropped = ctrl.shake();
    assert.ok(dropped > 0);
    assert.equal(snowPre.textContent.replaceAll("\n", "").trim(), "");

    // After regrow delay, reduced motion refills statically without spawning particles
    win.advanceTime(1000);
    assert.ok(snowPre.textContent.replaceAll("\n", "").trim().length > 0);
    assert.equal(term.querySelector(".term__shed"), null);

    ctrl.destroy();
  });

  it("binds and unbinds multiple terminal windows via TERM_OPEN / TERM_SHAKE / TERM_CLOSE", () => {
    const doc = createMockDocument();
    const win = createMockWindow({ matchesByQuery: { [MEDIA.REDUCED_MOTION]: true } });
    const { term } = createTerminalFixture(doc);

    const seasonal = initSeasonalSnow({ doc, win });
    const detail = { element: term, direction: 0, intensity: 1, handled: false, fxOff: false, shed: 0 };
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_SHAKE, { detail }));
    assert.equal(detail.handled, true);
    assert.ok(detail.shed > 0);

    win.dispatchEvent(new CustomEvent(EVENTS.TERM_CLOSE, { detail: { element: term } }));
    const afterClose = { element: term, handled: false, fxOff: false, shed: 0 };
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_SHAKE, { detail: afterClose }));
    assert.equal(afterClose.handled, false);

    seasonal.destroy();
    assert.equal(win.listenerCount(EVENTS.TERM_OPEN), 0);
  });
});
