/* Single Ghostty terminal window instance controller.
   Manages per-window TTY scrollback, routing, live prompt, mobile quick dock, drag & shake. */

import { EVENTS } from "../core/config.js";
import { openExternalUrl } from "../core/dom.js";
import { PROJECTS } from "../data/projects.js";
import { dispatchCommand } from "./commands.js";
import { mountDollAscii } from "./doll-ascii.js";
import { mountDollViewer } from "./doll-viewer.js";
import { attachWindowDrag, clampWindowPosition } from "./drag.js";
import { createHistory } from "./history.js";
import { attachPromptController } from "./prompt.js";
import { ROUTE_LABELS, ROUTES, getPromptHint, getQuickCommands } from "./routes.js";
import {
  buildCardBlock,
  buildCommandEcho,
  buildDollBlock,
  buildHomeComment,
  buildOutputBlock,
  buildProjectsBlock,
  renderQuickCommands,
} from "./views.js";

const MAX_HISTORY_ENTRIES = 40;
const SHAKE_MS = 460;

function formatShakeMessage(detail) {
  if (detail.fxOff) return "# snowd → shake（FX 已关闭）";
  if (detail.shed > 0) return "# snowd → 已抖落积雪，重新降雪中";
  if (detail.handled) return "# snowd → 顶边暂无积雪";
  return "# snowd → shake";
}

export function createTerminalWindow({
  id,
  el,
  route: initialRoute = ROUTES.HOME,
  initialPosition = { x: 0, y: 0 },
  initialZ = 1,
  cardTemplate = null,
  maxWindows = 3,
  isMobile = () => false,
  getWindowCount = () => 1,
  theme = null,
  fx = null,
  music = null,
  onFocus = () => {},
  onRequestSpawn = () => false,
  onRequestClose = () => {},
  win = window,
  doc = document,
}) {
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
  const dockEl = el.querySelector("[data-term-dock]");
  const barEl = el.querySelector(".term__bar");

  const inputId = `term-input-${id}`;
  inputEl.id = inputId;
  cwdEl.setAttribute("for", inputId);

  const history = createHistory();
  let route = initialRoute;
  let x = 0;
  let y = 0;
  let z = initialZ;
  let shakeTimer = 0;
  let prompt = null;
  let activeCleanup = null;

  const teardownActiveView = () => {
    if (!activeCleanup) return;
    const cleanup = activeCleanup;
    activeCleanup = null;
    cleanup();
  };

  const setPosition = (nextX, nextY) => {
    x = nextX;
    y = nextY;
    el.style.setProperty("--win-x", `${Math.round(x)}px`);
    el.style.setProperty("--win-y", `${Math.round(y)}px`);
  };

  const clampToViewport = () => {
    const clamped = clampWindowPosition(x, y, win.innerWidth, win.innerHeight);
    if (clamped.x !== x || clamped.y !== y) {
      setPosition(clamped.x, clamped.y);
    }
  };

  const setZ = (nextZ) => {
    z = nextZ;
    el.style.setProperty("--win-z", String(z));
  };

  const setFocused = (focused) => {
    el.classList.toggle("is-focused", focused);
  };

  const scrollToPrompt = () => {
    screenEl.scrollTop = screenEl.scrollHeight;
  };

  const appendEntry = (node) => {
    if (!node) return;
    historyEl.append(node);
    while (historyEl.childElementCount > MAX_HISTORY_ENTRIES) {
      historyEl.firstElementChild?.remove();
    }
    scrollToPrompt();
  };

  const appendLines = (lines, options) => {
    appendEntry(buildOutputBlock(lines, options, doc));
  };

  const setRouteMeta = (nextRoute) => {
    route = nextRoute;
    el.dataset.route = route;
    const label = ROUTE_LABELS[route] || ROUTE_LABELS[ROUTES.HOME];
    titleEl.textContent = label;
    cwdEl.textContent = label;
    renderQuickCommands(dockEl, getQuickCommands(route), doc);
    prompt?.syncDisplay();
  };

  const renderRouteOutput = (nextRoute) => {
    if (nextRoute === ROUTES.CARD) {
      const cardBlock = buildCardBlock(cardTemplate, doc);
      appendEntry(cardBlock);
      activeCleanup = mountDollAscii(cardBlock, { fx, win, doc });
      appendLines(
        [getPromptHint({ currentRoute: ROUTES.CARD, windowCount: getWindowCount() })],
        { isHint: true },
      );
      return;
    }

    if (nextRoute === ROUTES.PROJECTS) {
      appendEntry(buildProjectsBlock(PROJECTS, doc));
      appendLines(
        [getPromptHint({ currentRoute: ROUTES.PROJECTS, windowCount: getWindowCount() })],
        { isHint: true },
      );
      return;
    }

    if (nextRoute === ROUTES.DOLL) {
      const block = buildDollBlock(doc);
      appendEntry(block);
      activeCleanup = mountDollViewer(block, { win });
      appendLines(
        [getPromptHint({ currentRoute: ROUTES.DOLL, windowCount: getWindowCount() })],
        { isHint: true },
      );
      return;
    }

    if (nextRoute === ROUTES.HOME) {
      appendEntry(buildHomeComment(doc));
    }
  };

  const clear = () => {
    teardownActiveView();
    historyEl.replaceChildren();
    scrollToPrompt();
  };

  const navigate = (nextRoute, cwdLabel, cmdText) => {
    clear();
    appendEntry(buildCommandEcho(cwdLabel, cmdText, doc));
    setRouteMeta(nextRoute);
    renderRouteOutput(nextRoute);
    screenEl.scrollTop = 0;
    if (isMobile()) inputEl.blur();
  };

  const shake = ({ source = "command", direction = 0, animate = true } = {}) => {
    if (animate) {
      el.classList.remove("is-shaking");
      void el.offsetWidth;
      el.classList.add("is-shaking");
      if (shakeTimer) win.clearTimeout(shakeTimer);
      shakeTimer = win.setTimeout(() => {
        el.classList.remove("is-shaking");
        shakeTimer = 0;
      }, SHAKE_MS);
    }

    const detail = {
      element: el,
      source,
      direction,
      intensity: 1,
      handled: false,
      fxOff: false,
      shed: 0,
    };
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_SHAKE, { detail }));

    if (source !== "drag") {
      appendLines([formatShakeMessage(detail)], { isHint: true });
    }
  };

  const execute = (rawCommand) =>
    dispatchCommand(rawCommand, {
      currentRoute: route,
      projects: PROJECTS,
      maxWindows,
      windowCount: getWindowCount(),
      isMobile: isMobile(),
      theme,
      fx,
      music,
      onRecordHistory: (cmd) => history.push(cmd),
      onEcho: (cwd, cmd) => appendEntry(buildCommandEcho(cwd, cmd, doc)),
      onClear: clear,
      onNavigate: navigate,
      onSpawn: onRequestSpawn,
      onClose: onRequestClose,
      onOpenUrl: (url) => openExternalUrl(url, win),
      onShake: () => shake({ source: "command" }),
      onPrint: appendLines,
    });

  const focusInput = () => {
    inputEl.focus({ preventScroll: true });
  };

  setPosition(initialPosition.x, initialPosition.y);
  setZ(initialZ);

  prompt = attachPromptController({
    formEl,
    inputEl,
    typedEl,
    afterEl,
    ghostEl,
    history,
    getRoute: () => route,
    onSubmit: execute,
    onClear: clear,
    onInterrupt: (current) => {
      const cwdLabel = ROUTE_LABELS[route] || ROUTE_LABELS[ROUTES.HOME];
      appendEntry(buildCommandEcho(cwdLabel, `${current}^C`, doc));
    },
    onEof: onRequestClose,
    signal,
    win,
  });

  if (initialRoute === ROUTES.HOME) {
    setRouteMeta(ROUTES.HOME);
  } else {
    navigate(initialRoute, ROUTE_LABELS[ROUTES.HOME], `cd ${initialRoute}`);
  }

  // Clicking anywhere on the terminal screen focuses the live prompt (just like Ghostty).
  el.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.("a, button, canvas, .portrait.is-live")) return;
      if (win.getSelection?.()?.toString()) return;
      onFocus({ focusInput: true });
    },
    { signal },
  );

  el.addEventListener("pointerdown", () => onFocus({ focusInput: false }), { signal });

  // Traffic light buttons
  for (const btn of el.querySelectorAll("[data-term-action]")) {
    btn.addEventListener(
      "click",
      (event) => {
        event.stopPropagation();
        const action = btn.dataset.termAction;
        if (action === "close") onRequestClose();
        else if (action === "shake") shake({ source: "button" });
        else if (action === "center") setPosition(0, 0);
      },
      { signal },
    );
  }

  // Mobile quick-command dock
  dockEl?.addEventListener(
    "click",
    (event) => {
      const btn = event.target?.closest?.("[data-term-cmd]");
      if (!btn) return;
      event.stopPropagation();
      onFocus({ focusInput: false });
      execute(btn.dataset.termCmd);
    },
    { signal },
  );

  // Keep active prompt visible above soft keyboard on mobile
  inputEl.addEventListener(
    "focus",
    () => {
      if (isMobile()) scrollToPrompt();
    },
    { signal },
  );

  attachWindowDrag({
    barEl,
    windowEl: el,
    isDisabled: isMobile,
    getPosition: () => ({ x, y }),
    setPosition,
    onFocus: () => onFocus({ focusInput: false }),
    onShake: ({ direction }) => shake({ source: "drag", direction, animate: false }),
    signal,
    win,
  });

  return {
    id,
    el,
    getRoute: () => route,
    getPosition: () => ({ x, y }),
    getZ: () => z,
    setPosition,
    clampToViewport,
    setZ,
    setFocused,
    focusInput,
    navigate,
    clear,
    execute,
    shake,
    destroy() {
      teardownActiveView();
      if (shakeTimer) {
        win.clearTimeout(shakeTimer);
        shakeTimer = 0;
      }
      ac.abort();
    },
  };
}
