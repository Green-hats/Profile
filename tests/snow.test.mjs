import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SNOW_CONFIG,
  buildCapacityCurve,
  createSnowdrift,
  smoothstep,
} from "../assets/js/seasonal/snow-engine.js";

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

    // Shedding an already clean roof drops nothing
    const empty = sim.shed(1);
    assert.equal(empty.totalDropped, 0);
    assert.equal(empty.columns.length, 0);

    // Re-accumulates back to exact capacity after shedding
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
