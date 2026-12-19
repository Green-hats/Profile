/* Ghostty top-down multi-window TTY manager.
   Coordinates window lifecycle, focus stacking, routing, dragging, and command execution. */

import { EVENTS, MEDIA } from "../core/config.js";
import { openExternalUrl } from "../core/dom.js";
import { PROJECTS } from "../data/projects.js";
import { dispatchCommand } from "./commands.js";
import { attachWindowDrag } from "./drag.js";
import { createHistory } from "./history.js";
import { attachPromptController } from "./prompt.js";
import { getPromptHint, ROUTE_LABELS, ROUTES } from "./shell.js";
import {
  buildCardBlock,
  buildCommandEcho,
  buildHomeComment,
  buildOutputBlock,
  buildProjectsBlock,
} from "./views.js";

const MAX_WINDOWS = 3;
const MAX_HISTORY_ENTRIES = 40;
const CASCADE_X = 34;
const CASCADE_Y = 26;
const SHAKE_MS = 460;

export function createWindowManager({
  stage = document.querySelector(".stage"),
  theme,
  fx,
  win = window,
  doc = document,
} = {}) {
  const initialTerm = stage?.querySelector("[data-term-window]");
  const cardTemplate = stage?.querySelector("[data-card-template]");
  const exitedEl = stage?.querySelector("[data-term-exited]");
  const respawnBtn = stage?.querySelector("[data-term-respawn]");

  if (!stage || !initialTerm) {
    return {
      focusActiveInput: () => false,
      isExited: () => false,
      respawn: () => {},
      destroy: () => {},
    };
  }

  // Snapshot pristine markup before attaching listeners so `new` / respawn clone cleanly.
  const templateEl = initialTerm.cloneNode(true);
  const mobileMq = win.matchMedia(MEDIA.MOBILE);
  const windows = new Map();
  let nextId = 1;
  let topZ = 10;
  let activeId = null;

  const isMobile = () => mobileMq.matches;

  const setWindowTransform = (state, x, y) => {
    state.x = x;
    state.y = y;
    state.el.style.setProperty("--win-x", `${Math.round(x)}px`);
    state.el.style.setProperty("--win-y", `${Math.round(y)}px`);
  };

  const scrollToPrompt = (state) => {
    state.screenEl.scrollTop = state.screenEl.scrollHeight;
  };

  const syncStageState = () => {
    const count = windows.size;
    stage.classList.toggle("is-multi", count > 1);
    if (exitedEl) exitedEl.hidden = count > 0;
  };

  const focusWindow = (state, { focusInput = false } = {}) => {
    if (!state || !windows.has(state.id)) return;
    activeId = state.id;
    topZ += 1;
    state.z = topZ;
    state.el.style.setProperty("--win-z", String(topZ));
    for (const item of windows.values()) {
      item.el.classList.toggle("is-focused", item.id === state.id);
    }
    if (focusInput && !isMobile()) {
      state.inputEl.focus({ preventScroll: true });
    }
  };

  const appendEntry = (state, node) => {
    if (!node) return;
    state.historyEl.append(node);
    while (state.historyEl.childElementCount > MAX_HISTORY_ENTRIES) {
      state.historyEl.firstElementChild?.remove();
    }
    scrollToPrompt(state);
  };

  const appendLines = (state, lines, options) => {
    appendEntry(state, buildOutputBlock(lines, options, doc));
  };

  const setRouteMeta = (state, route) => {
    state.route = route;
    state.el.dataset.route = route;
    const label = ROUTE_LABELS[route] || ROUTE_LABELS[ROUTES.HOME];
    state.titleEl.textContent = label;
    state.cwdEl.textContent = label;
    state.prompt?.syncDisplay();
  };

  const renderRouteOutput = (state, route) => {
    if (route === ROUTES.CARD) {
      appendEntry(state, buildCardBlock(cardTemplate, doc));
      appendLines(
        state,
        [getPromptHint({ currentRoute: ROUTES.CARD, windowCount: windows.size })],
        { isHint: true },
      );
      return;
    }

    if (route === ROUTES.PROJECTS) {
      appendEntry(state, buildProjectsBlock(PROJECTS, doc));
      appendLines(
        state,
        [getPromptHint({ currentRoute: ROUTES.PROJECTS, windowCount: windows.size })],
        { isHint: true },
      );
      return;
    }

    if (route === ROUTES.HOME) {
      appendEntry(state, buildHomeComment(doc));
    }
  };

  const clearScreen = (state) => {
    state.historyEl.replaceChildren();
    scrollToPrompt(state);
  };

  const navigateWindow = (state, route, cwdLabel, cmdText) => {
    clearScreen(state);
    appendEntry(state, buildCommandEcho(cwdLabel, cmdText, doc));
    setRouteMeta(state, route);
    renderRouteOutput(state, route);
    state.screenEl.scrollTop = 0;
  };

  const triggerShake = (state, { source = "command", direction = 0, animate = true } = {}) => {
    if (animate) {
      state.el.classList.remove("is-shaking");
      void state.el.offsetWidth;
      state.el.classList.add("is-shaking");
      if (state.shakeTimer) win.clearTimeout(state.shakeTimer);
      state.shakeTimer = win.setTimeout(() => {
        state.el.classList.remove("is-shaking");
        state.shakeTimer = 0;
      }, SHAKE_MS);
    }

    const detail = {
      element: state.el,
      source,
      direction,
      intensity: 1,
      handled: false,
      fxOff: false,
      shed: 0,
    };
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_SHAKE, { detail }));

    if (source === "drag") return;

    const message = detail.fxOff
      ? "# snowd → shake（FX 已关闭）"
      : detail.shed > 0
        ? "# snowd → 已抖落积雪，重新降雪中"
        : detail.handled
          ? "# snowd → 顶边暂无积雪"
          : "# snowd → shake";
    appendLines(state, [message], { isHint: true });
  };

  const closeWindow = (state) => {
    if (!windows.has(state.id)) return;
    if (state.shakeTimer) win.clearTimeout(state.shakeTimer);
    state.ac.abort();
    windows.delete(state.id);
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_CLOSE, { detail: { element: state.el } }));
    state.el.remove();

    if (windows.size > 0) {
      let top = null;
      for (const item of windows.values()) {
        if (!top || item.z > top.z) top = item;
      }
      if (top) focusWindow(top, { focusInput: true });
    } else {
      activeId = null;
    }
    syncStageState();
  };

  const executeCommand = (state, rawCommand) => {
    dispatchCommand(rawCommand, {
      currentRoute: state.route,
      projects: PROJECTS,
      maxWindows: MAX_WINDOWS,
      windowCount: windows.size,
      isMobile: isMobile(),
      theme,
      fx,
      onRecordHistory: (cmd) => state.history.push(cmd),
      onEcho: (cwd, cmd) => appendEntry(state, buildCommandEcho(cwd, cmd, doc)),
      onClear: () => clearScreen(state),
      onNavigate: (route, cwd, cmd) => navigateWindow(state, route, cwd, cmd),
      onSpawn: (route) => {
        const created = spawnWindow({ route, cascade: true });
        if (!created) return false;
        focusWindow(created, { focusInput: true });
        return true;
      },
      onClose: () => closeWindow(state),
      onOpenUrl: (url) => openExternalUrl(url, win),
      onShake: () => triggerShake(state, { source: "command" }),
      onPrint: (lines, opts) => appendLines(state, lines, opts),
    });
  };

  const mountWindow = (el, { route = ROUTES.HOME, cascade = false, isInitial = false } = {}) => {
    const id = nextId++;
    const ac = new AbortController();
    const { signal } = ac;

    const screenEl = el.querySelector("[data-term-screen]");
    const historyEl = el.querySelector("[data-term-history]");
    const inputEl = el.querySelector("[data-term-input]");
    const typedEl = el.querySelector("[data-term-typed]");
    const afterEl = el.querySelector("[data-term-after]");
    const ghostEl = el.querySelector("[data-term-ghost]");
    const cwdEl = el.querySelector("[data-term-cwd]");
    const formEl = el.querySelector("[data-term-form]");
    const titleEl = el.querySelector("[data-term-title]");
    const barEl = el.querySelector(".term__bar");

    const inputId = `term-input-${id}`;
    inputEl.id = inputId;
    cwdEl.setAttribute("for", inputId);

    const state = {
      id,
      ac,
      el,
      route,
      x: 0,
      y: 0,
      z: topZ,
      history: createHistory(),
      shakeTimer: 0,
      screenEl,
      historyEl,
      inputEl,
      cwdEl,
      titleEl,
      prompt: null,
    };

    windows.set(id, state);
    if (cascade) {
      const offset = windows.size - 1;
      setWindowTransform(state, offset * CASCADE_X, offset * CASCADE_Y);
    } else {
      setWindowTransform(state, 0, 0);
    }

    state.prompt = attachPromptController({
      formEl,
      inputEl,
      typedEl,
      afterEl,
      ghostEl,
      history: state.history,
      getRoute: () => state.route,
      onSubmit: (value) => executeCommand(state, value),
      onClear: () => clearScreen(state),
      onInterrupt: (current) => {
        const cwdLabel = ROUTE_LABELS[state.route] || ROUTE_LABELS[ROUTES.HOME];
        appendEntry(state, buildCommandEcho(cwdLabel, `${current}^C`, doc));
      },
      onEof: () => closeWindow(state),
      signal,
      win,
    });

    setRouteMeta(state, route);
    if (route !== ROUTES.HOME) {
      navigateWindow(state, route, ROUTE_LABELS[ROUTES.HOME], `cd ${route}`);
    }

    focusWindow(state, { focusInput: true });
    syncStageState();

    // Clicking anywhere on the terminal screen focuses the live prompt (just like Ghostty).
    el.addEventListener(
      "click",
      (event) => {
        if (event.target.closest("a, button")) return;
        if (win.getSelection?.()?.toString()) return;
        focusWindow(state, { focusInput: true });
      },
      { signal },
    );

    el.addEventListener("pointerdown", () => focusWindow(state), { signal });

    // Traffic light buttons
    for (const btn of el.querySelectorAll("[data-term-action]")) {
      btn.addEventListener(
        "click",
        (event) => {
          event.stopPropagation();
          const action = btn.dataset.termAction;
          if (action === "close") closeWindow(state);
          else if (action === "shake") triggerShake(state, { source: "button" });
          else if (action === "center") setWindowTransform(state, 0, 0);
        },
        { signal },
      );
    }

    attachWindowDrag({
      barEl,
      windowEl: el,
      isDisabled: isMobile,
      getPosition: () => ({ x: state.x, y: state.y }),
      setPosition: (x, y) => setWindowTransform(state, x, y),
      onFocus: () => focusWindow(state),
      onShake: ({ direction }) => triggerShake(state, { source: "drag", direction, animate: false }),
      signal,
      win,
    });

    if (!isInitial) {
      win.dispatchEvent(new CustomEvent(EVENTS.TERM_OPEN, { detail: { element: el } }));
    }

    return state;
  };

  const spawnWindow = ({ route = ROUTES.HOME, cascade = false } = {}) => {
    const clone = templateEl.cloneNode(true);
    stage.append(clone);
    return mountWindow(clone, { route, cascade, isInitial: false });
  };

  mountWindow(initialTerm, { route: ROUTES.HOME, cascade: false, isInitial: true });

  const respawn = () => {
    if (windows.size > 0) return;
    const fresh = spawnWindow({ route: ROUTES.HOME, cascade: false });
    if (fresh) focusWindow(fresh, { focusInput: true });
  };
  respawnBtn?.addEventListener("click", respawn);

  const getActiveWindow = () => (activeId ? windows.get(activeId) : null);

  return {
    focusActiveInput() {
      const active = getActiveWindow();
      if (!active) return false;
      active.inputEl.focus({ preventScroll: true });
      return true;
    },
    isExited: () => windows.size === 0,
    respawn,
    destroy() {
      respawnBtn?.removeEventListener("click", respawn);
      for (const state of [...windows.values()]) {
        if (state.shakeTimer) win.clearTimeout(state.shakeTimer);
        state.ac.abort();
      }
      windows.clear();
    },
  };
}
