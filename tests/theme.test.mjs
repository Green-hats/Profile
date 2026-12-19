import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeFxState } from "../assets/js/fx.js";
import { isEditableTarget } from "../assets/js/shortcuts.js";
import {
  isValidThemeChoice,
  nextThemeChoice,
  resolveTheme,
} from "../assets/js/theme.js";

describe("theme & control state helpers", () => {
  it("validates allowed theme choices", () => {
    assert.equal(isValidThemeChoice("night"), true);
    assert.equal(isValidThemeChoice("day"), true);
    assert.equal(isValidThemeChoice("auto"), true);
    assert.equal(isValidThemeChoice("sepia"), false);
    assert.equal(isValidThemeChoice(null), false);
  });

  it("resolves explicit and auto themes against system preference", () => {
    assert.equal(resolveTheme("night", true), "night");
    assert.equal(resolveTheme("day", false), "day");
    assert.equal(resolveTheme("auto", true), "day");
    assert.equal(resolveTheme("auto", false), "night");
    assert.equal(resolveTheme("invalid", true), "night");
  });

  it("cycles themes in night -> day -> auto -> night order", () => {
    assert.equal(nextThemeChoice("night"), "day");
    assert.equal(nextThemeChoice("day"), "auto");
    assert.equal(nextThemeChoice("auto"), "night");
  });

  it("normalizes FX state with on as default", () => {
    assert.equal(normalizeFxState("off"), "off");
    assert.equal(normalizeFxState("on"), "on");
    assert.equal(normalizeFxState(null), "on");
    assert.equal(normalizeFxState("unexpected"), "on");
  });

  it("identifies editable keyboard event targets", () => {
    assert.equal(isEditableTarget({ tagName: "INPUT" }), true);
    assert.equal(isEditableTarget({ tagName: "TEXTAREA" }), true);
    assert.equal(isEditableTarget({ tagName: "SELECT" }), true);
    assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
    assert.equal(isEditableTarget({ tagName: "BODY", isContentEditable: false }), false);
    assert.equal(isEditableTarget(null), false);
  });
});
