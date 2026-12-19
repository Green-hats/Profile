import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENTS, STORAGE_KEYS, THEME_COLORS } from "../assets/js/core/config.js";
import { createFxController, normalizeFxState } from "../assets/js/core/fx.js";
import { initShortcuts, isEditableTarget } from "../assets/js/core/shortcuts.js";
import {
  createThemeController,
  isValidThemeChoice,
  nextThemeChoice,
  resolveTheme,
} from "../assets/js/core/theme.js";
import { SITE_LINKS } from "../assets/js/data/links.js";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    dump: () => Object.fromEntries(store),
  };
}

function createMockEmitter() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, event = {}) {
      for (const fn of [...(listeners.get(type) || [])]) fn(event);
    },
    dispatchEvent(event) {
      this.emit(event.type, event);
      return true;
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

function createMockButton(dataset = {}) {
  const emitter = createMockEmitter();
  const attrs = new Map();
  const classes = new Set();
  return {
    ...emitter,
    dataset,
    setAttribute: (k, v) => attrs.set(k, v),
    getAttribute: (k) => attrs.get(k) ?? null,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      has: (c) => classes.has(c),
    },
  };
}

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

describe("theme, FX & shortcut controllers", () => {
  it("applies, cycles, syncs, and cleans up theme controller state", () => {
    const root = { dataset: {} };
    const meta = { content: "" };
    const media = { ...createMockEmitter(), matches: true };
    const win = createMockEmitter();
    const storage = createMemoryStorage();
    const buttons = ["auto", "day", "night"].map((c) => createMockButton({ themeChoice: c }));

    const ctrl = createThemeController({ root, buttons, meta, media, win, storage });
    assert.equal(ctrl.getChoice(), "night");
    assert.equal(root.dataset.theme, "night");
    assert.equal(meta.content, THEME_COLORS.night);

    ctrl.setChoice("day");
    assert.equal(root.dataset.theme, "day");
    assert.equal(meta.content, THEME_COLORS.day);
    assert.equal(storage.getItem(STORAGE_KEYS.THEME), "day");
    assert.equal(buttons[1].getAttribute("aria-pressed"), "true");

    ctrl.cycle(); // day -> auto (media.matches === true -> day)
    assert.equal(ctrl.getChoice(), "auto");
    assert.equal(root.dataset.theme, "day");

    media.matches = false;
    media.emit("change");
    assert.equal(root.dataset.theme, "night");

    win.emit("storage", { key: STORAGE_KEYS.THEME, newValue: "day" });
    assert.equal(ctrl.getChoice(), "day");

    ctrl.destroy();
    assert.equal(win.listenerCount("storage"), 0);
    assert.equal(media.listenerCount("change"), 0);
  });

  it("toggles FX state, dispatches events, syncs cross-tab, and cleans up", () => {
    const root = { dataset: {} };
    const button = createMockButton();
    const win = createMockEmitter();
    const storage = createMemoryStorage();
    const received = [];
    win.addEventListener(EVENTS.FX_CHANGE, (e) => received.push(e.detail.fx));

    const ctrl = createFxController({ root, button, win, storage });
    assert.equal(ctrl.getState(), "on");
    assert.equal(root.dataset.fx, "on");
    assert.equal(button.getAttribute("aria-pressed"), "true");

    ctrl.toggle();
    assert.equal(ctrl.getState(), "off");
    assert.equal(root.dataset.fx, "off");
    assert.equal(storage.getItem(STORAGE_KEYS.FX), "off");
    assert.deepEqual(received, ["off"]);

    win.emit("storage", { key: STORAGE_KEYS.FX, newValue: "on" });
    assert.equal(ctrl.getState(), "on");
    assert.deepEqual(received, ["off", "on"]);

    ctrl.destroy();
    assert.equal(win.listenerCount("storage"), 0);
  });

  it("handles 1-4 hotkeys, T, F, /, Enter respawn, and ignores IME/editable targets", () => {
    const doc = createMockEmitter();
    const opened = [];
    const btn1 = createMockButton();
    doc.querySelector = (sel) => (sel.includes('data-hotkey="1"') ? btn1 : null);

    let themeCycles = 0;
    let fxToggles = 0;
    let focused = 0;
    let respawns = 0;
    let exited = false;

    const win = {
      open: (url, target, features) => opened.push({ url, target, features }),
      setTimeout: (fn) => {
        fn();
        return 1;
      },
      clearTimeout: () => {},
    };

    const shortcuts = initShortcuts({
      onCycleTheme: () => { themeCycles += 1; },
      onToggleFx: () => { fxToggles += 1; },
      onFocusCommand: () => { focused += 1; return true; },
      onRespawn: () => { respawns += 1; },
      isExited: () => exited,
      doc,
      win,
    });

    const fire = (overrides) => {
      let prevented = false;
      doc.emit("keydown", {
        key: "",
        defaultPrevented: false,
        isComposing: false,
        repeat: false,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: { tagName: "BODY", isContentEditable: false },
        preventDefault: () => { prevented = true; },
        ...overrides,
      });
      return prevented;
    };

    assert.equal(fire({ key: "1" }), true);
    assert.equal(opened.length, 1);
    assert.equal(opened[0].url, SITE_LINKS[0].url);

    assert.equal(fire({ key: "t" }), true);
    assert.equal(themeCycles, 1);

    assert.equal(fire({ key: "f" }), true);
    assert.equal(fxToggles, 1);

    assert.equal(fire({ key: "/" }), true);
    assert.equal(focused, 1);

    // Ignored when composing or inside INPUT
    assert.equal(fire({ key: "t", isComposing: true }), false);
    assert.equal(fire({ key: "f", target: { tagName: "INPUT" } }), false);
    assert.equal(themeCycles, 1);
    assert.equal(fxToggles, 1);

    // Enter only respawns when exited
    assert.equal(fire({ key: "Enter" }), false);
    assert.equal(respawns, 0);
    exited = true;
    assert.equal(fire({ key: "Enter" }), true);
    assert.equal(respawns, 1);

    shortcuts.destroy();
    assert.equal(doc.listenerCount("keydown"), 0);
  });
});
