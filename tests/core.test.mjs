import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EVENTS,
  STORAGE_KEYS,
  THEME_COLORS,
  readStorage,
  writeStorage,
} from "../assets/js/core/config.js";
import { createBracketLink, createEl, openExternalUrl } from "../assets/js/core/dom.js";
import { createFxController, normalizeFxState } from "../assets/js/core/fx.js";
import { createMusicController, normalizeMusicState } from "../assets/js/core/music.js";
import { initShortcuts, isEditableTarget } from "../assets/js/core/shortcuts.js";
import {
  createThemeController,
  isValidThemeChoice,
  nextThemeChoice,
  resolveTheme,
} from "../assets/js/core/theme.js";
import { SITE_LINKS } from "../assets/js/data/links.js";
import {
  createMemoryStorage,
  createMockDocument,
  createMockElement,
  createMockEmitter,
  createMockWindow,
} from "./helpers/dom-mock.mjs";

describe("core config storage & DOM helpers", () => {
  it("reads and writes storage safely even when unavailable or throwing", () => {
    const store = createMemoryStorage();
    writeStorage("k", "v", store);
    assert.equal(readStorage("k", store), "v");
    assert.equal(readStorage("missing", store), null);
    assert.equal(readStorage("k", null), null);

    const brokenStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    assert.equal(readStorage("k", brokenStorage), null);
    assert.doesNotThrow(() => writeStorage("k", "v", brokenStorage));
  });

  it("builds accessible bracket links and validates external URLs", () => {
    const doc = createMockDocument();
    const el = createEl("span", "demo", "hello", doc);
    assert.equal(el.tagName, "SPAN");
    assert.equal(el.className, "demo");
    assert.equal(el.textContent, "hello");

    const link = createBracketLink("GitHub ↗", "https://github.com/Green-hats", doc);
    assert.equal(link.tagName, "A");
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer");
    assert.equal(link.querySelector(".btn__brk").getAttribute("aria-hidden"), "true");
    assert.equal(link.querySelector(".btn__prompt").getAttribute("aria-hidden"), "true");
    assert.equal(link.querySelector(".sr-only").textContent, "（在新窗口打开）");

    const win = createMockWindow();
    assert.equal(openExternalUrl("", win), false);
    assert.equal(openExternalUrl("   ", win), false);
    assert.equal(openExternalUrl("https://ghats.foo", win), true);
    assert.equal(win.openedUrls.length, 1);
    assert.equal(win.openedUrls[0].features, "noopener,noreferrer");
  });
});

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

  it("normalizes music state with off as default", () => {
    assert.equal(normalizeMusicState("on"), "on");
    assert.equal(normalizeMusicState("off"), "off");
    assert.equal(normalizeMusicState(null), "off");
    assert.equal(normalizeMusicState("unexpected"), "off");
  });

  it("identifies editable keyboard event targets case-insensitively", () => {
    assert.equal(isEditableTarget({ tagName: "INPUT" }), true);
    assert.equal(isEditableTarget({ tagName: "input" }), true);
    assert.equal(isEditableTarget({ tagName: "TEXTAREA" }), true);
    assert.equal(isEditableTarget({ tagName: "SELECT" }), true);
    assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
    assert.equal(isEditableTarget({ tagName: "BODY", isContentEditable: false }), false);
    assert.equal(isEditableTarget(null), false);
  });
});

describe("theme, FX & shortcut controllers", () => {
  it("applies, cycles, syncs (including storage clear), and cleans up theme controller", () => {
    const root = { dataset: {} };
    const meta = { content: "" };
    const media = { ...createMockEmitter(), matches: true };
    const win = createMockEmitter();
    const storage = createMemoryStorage();
    const buttons = ["auto", "day", "night"].map((c) => {
      const btn = createMockElement("button");
      btn.dataset.themeChoice = c;
      return btn;
    });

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

    // Cross-tab localStorage.clear() emits key === null
    storage.clear();
    win.emit("storage", { key: null, newValue: null });
    assert.equal(ctrl.getChoice(), "night");

    ctrl.destroy();
    assert.equal(win.listenerCount("storage"), 0);
    assert.equal(media.listenerCount("change"), 0);
  });

  it("toggles FX state, avoids redundant FX_CHANGE notifications, syncs cross-tab, and cleans up", () => {
    const root = { dataset: {} };
    const button = createMockElement("button");
    const win = createMockEmitter();
    const storage = createMemoryStorage();
    const received = [];
    win.addEventListener(EVENTS.FX_CHANGE, (e) => received.push(e.detail.fx));

    const ctrl = createFxController({ root, button, win, storage });
    assert.equal(ctrl.getState(), "on");
    assert.equal(root.dataset.fx, "on");
    assert.equal(button.getAttribute("aria-pressed"), "true");

    // Setting same state must not emit redundant FX_CHANGE (which would wipe roof snow)
    ctrl.setState("on");
    assert.deepEqual(received, []);

    ctrl.toggle();
    assert.equal(ctrl.getState(), "off");
    assert.equal(root.dataset.fx, "off");
    assert.equal(storage.getItem(STORAGE_KEYS.FX), "off");
    assert.deepEqual(received, ["off"]);

    win.emit("storage", { key: STORAGE_KEYS.FX, newValue: "on" });
    assert.equal(ctrl.getState(), "on");
    assert.deepEqual(received, ["off", "on"]);

    ctrl.toggle(); // back to off
    storage.clear();
    win.emit("storage", { key: null, newValue: null });
    assert.equal(ctrl.getState(), "on");

    ctrl.destroy();
    assert.equal(win.listenerCount("storage"), 0);
  });

  it("defaults off, toggles playback, persists preference, resumes on gesture, and cleans up", async () => {
    const doc = createMockDocument();
    const win = createMockEmitter();
    const storage = createMemoryStorage();
    let playCalls = 0;
    let pauseCalls = 0;
    let rejectPlay = false;

    const audio = {
      ...createMockEmitter(),
      volume: 1,
      loop: false,
      play: () => {
        playCalls += 1;
        if (rejectPlay) return Promise.reject(new Error("autoplay blocked"));
        return Promise.resolve();
      },
      pause: () => {
        pauseCalls += 1;
      },
    };

    const ctrl = createMusicController({ doc, win, audio, storage, volume: 0.4 });
    assert.equal(ctrl.getState(), "off");
    assert.equal(ctrl.isPlaying(), false);
    assert.equal(audio.volume, 0.4);
    assert.equal(audio.loop, true);

    ctrl.toggle();
    await Promise.resolve();
    assert.equal(playCalls, 1);
    assert.equal(ctrl.getState(), "on");
    assert.equal(ctrl.isPlaying(), true);
    assert.equal(storage.getItem(STORAGE_KEYS.MUSIC), "on");

    ctrl.toggle();
    assert.equal(pauseCalls, 1);
    assert.equal(ctrl.getState(), "off");
    assert.equal(ctrl.isPlaying(), false);
    assert.equal(storage.getItem(STORAGE_KEYS.MUSIC), "off");

    // Autoplay blocked: retries on first gesture
    rejectPlay = true;
    ctrl.setState("on");
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(ctrl.isPlaying(), false);

    rejectPlay = false;
    doc.emit("pointerdown", { target: doc.body });
    await Promise.resolve();
    assert.equal(ctrl.isPlaying(), true);

    ctrl.destroy();
    assert.equal(win.listenerCount("storage"), 0);
  });

  it("handles 1-4 hotkeys, T, F, /, Enter respawn, and guards synthetic/IME/link targets", () => {
    const doc = createMockDocument();
    const win = createMockWindow();
    const btn1 = createMockElement("a");
    btn1.setAttribute("data-hotkey", "1");
    doc.body.append(btn1);

    const footerLink = createMockElement("a");
    doc.body.append(footerLink);

    let themeCycles = 0;
    let fxToggles = 0;
    let focused = 0;
    let respawns = 0;
    let exited = false;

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
        target: doc.body,
        preventDefault: () => { prevented = true; },
        ...overrides,
      });
      return prevented;
    };

    assert.equal(fire({ key: "1" }), true);
    assert.equal(win.openedUrls.length, 1);
    assert.equal(win.openedUrls[0].url, SITE_LINKS[0].url);
    assert.equal(btn1.classList.contains("is-active"), true);
    win.advanceTime(200);
    assert.equal(btn1.classList.contains("is-active"), false);

    assert.equal(fire({ key: "t" }), true);
    assert.equal(themeCycles, 1);

    assert.equal(fire({ key: "f" }), true);
    assert.equal(fxToggles, 1);

    assert.equal(fire({ key: "/" }), true);
    assert.equal(focused, 1);

    // Ignored when key is undefined (browser autofill), composing, or inside INPUT
    assert.equal(fire({ key: undefined }), false);
    assert.equal(fire({ key: "t", isComposing: true }), false);
    assert.equal(fire({ key: "f", target: { tagName: "INPUT" } }), false);
    assert.equal(themeCycles, 1);
    assert.equal(fxToggles, 1);

    // Enter only respawns when exited and not activating another link
    assert.equal(fire({ key: "Enter" }), false);
    exited = true;
    assert.equal(fire({ key: "Enter", target: footerLink }), false);
    assert.equal(respawns, 0);
    assert.equal(fire({ key: "Enter" }), true);
    assert.equal(respawns, 1);

    shortcuts.destroy();
    assert.equal(doc.listenerCount("keydown"), 0);
  });
});
