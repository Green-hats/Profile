/* Authentic Ghostty top-down TTY window manager.
   Prompt starts at top-left, commands append outputs chronologically in flow,
   and the live prompt follows right underneath (just like a real terminal). */

import { EVENTS, FX_STATES } from "./config.js";
import { PROJECTS, TECH_ICONS } from "./projects.js";
import {
  createHistory,
  getPromptHint,
  parseCommand,
  ROUTE_LABELS,
  ROUTES,
  suggestCommand,
} from "./shell.js";

const MAX_WINDOWS = 3;
const MAX_HISTORY_ENTRIES = 40;
const CASCADE_X = 34;
const CASCADE_Y = 26;
const SHAKE_MS = 460;
const MOBILE_QUERY = "(max-width: 820px)";

const EXTERNAL_LINKS = Object.freeze({
  blog: "https://blog.greenhats.dev",
  github: "https://github.com/Green-hats",
  x: "https://x.com/GreenhatsDev",
  bilibili: "https://space.bilibili.com/3546858355951922",
});

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createBracketLink(label, href) {
  const a = createEl("a", "btn");
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.append(
    createEl("span", "btn__brk", "[ "),
    createEl("span", "btn__prompt", ">"),
    createEl("span", "btn__label", ` ${label}`),
    createEl("span", "btn__brk", " ]"),
  );
  return a;
}

/** Build an ANSI `tree`-style project showcase block for the TTY stream. */
function buildProjectsBlock() {
  const wrap = createEl("div", "term__block term__block--projects");

  const header = createEl("div", "proj-header");
  header.append(
    createEl("span", "proj-header__root", "~/projects/"),
    createEl("span", "proj-header__meta", `${PROJECTS.length} selected repos`),
  );

  const list = createEl("ul", "proj-entries");

  PROJECTS.forEach((project, idx) => {
    const isLast = idx === PROJECTS.length - 1;
    const item = createEl("li", isLast ? "proj-entry proj-entry--last" : "proj-entry");

    const head = createEl("div", "proj-entry__head");
    head.append(
      createEl("span", "proj-entry__branch", isLast ? "└─" : "├─"),
      createEl("span", "proj-entry__name", project.name),
    );

    const stackEl = createEl("span", "proj-entry__stack");
    project.stack.forEach((tech, techIdx) => {
      if (techIdx > 0) stackEl.append(createEl("span", "proj-tech__sep", "·"));
      const chip = createEl("span", "proj-tech");
      const glyph = TECH_ICONS[tech];
      if (glyph) {
        const icon = createEl("span", "nf", glyph);
        icon.setAttribute("aria-hidden", "true");
        chip.append(icon);
      }
      chip.append(document.createTextNode(tech));
      stackEl.append(chip);
    });
    head.append(stackEl);

    if (project.stars > 0) {
      head.append(createEl("span", "proj-entry__stars", `★ ${project.stars}`));
    }

    const body = createEl("div", "proj-entry__body");
    body.append(createEl("p", "proj-entry__summary", project.summary));

    const links = createEl("div", "proj-entry__links");
    links.append(createEl("span", "proj-entry__subbranch", "└─"));
    if (project.repo) {
      links.append(createBracketLink(`${project.repoLabel || "repo"} ↗`, project.repo));
    }
    if (project.demo) {
      links.append(createBracketLink("live ↗", project.demo));
    }
    body.append(links);

    item.append(head, body);
    list.append(item);
  });

  wrap.append(header, list);
  return wrap;
}

function buildCommandEcho(cwdLabel, cmdText) {
  const row = createEl("div", "term__echo");
  row.append(
    createEl("span", "term__cwd", cwdLabel),
    createEl("span", "term__dollar", "$"),
    createEl("span", "term__echo-cmd", cmdText),
  );
  return row;
}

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
  const mobileMq = win.matchMedia(MOBILE_QUERY);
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

  const syncPromptDisplay = (state) => {
    const val = state.inputEl.value;
    state.typedEl.textContent = val;
    state.ghostEl.textContent = suggestCommand(val, { currentRoute: state.route });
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

  const trimHistory = (state) => {
    while (state.historyEl.childElementCount > MAX_HISTORY_ENTRIES) {
      state.historyEl.firstElementChild?.remove();
    }
  };

  const appendEntry = (state, node) => {
    state.historyEl.append(node);
    trimHistory(state);
    scrollToPrompt(state);
  };

  const appendLines = (state, lines, { isError = false, isHint = false } = {}) => {
    if (!lines || lines.length === 0) return;
    const cls = isError
      ? "term__entry term__entry--error"
      : isHint
        ? "term__entry term__entry--hint"
        : "term__entry";
    const block = createEl("div", cls);
    for (const line of lines) {
      block.append(createEl("div", "term__out-line", line));
    }
    appendEntry(state, block);
  };

  const setRouteMeta = (state, route) => {
    state.route = route;
    state.el.dataset.route = route;
    const label = ROUTE_LABELS[route] || ROUTE_LABELS[ROUTES.HOME];
    state.titleEl.textContent = label;
    state.cwdEl.textContent = label;
    syncPromptDisplay(state);
  };

  const buildHomeComment = () => {
    const wrap = createEl("div", "term__comment");
    const rows = [
      ["~/.zshrc — ghats.foo", ""],
      ["cd card", "     个人名片"],
      ["cd projects", " 项目列表"],
      ["new · quit · help · Tab 补全", ""],
    ];
    for (const [kw, desc] of rows) {
      const line = createEl("div", "term__comment-line");
      line.append(createEl("span", "term__hash", "#"), document.createTextNode(" "));
      if (desc) {
        line.append(createEl("span", "term__kw", kw), document.createTextNode(desc));
      } else {
        line.append(document.createTextNode(kw));
      }
      wrap.append(line);
    }
    return wrap;
  };

  const renderRouteOutput = (state, route) => {
    if (route === ROUTES.CARD && cardTemplate) {
      const frag = cardTemplate.content.cloneNode(true);
      const wrap = createEl("div", "term__block term__block--now");
      wrap.append(frag);
      appendEntry(state, wrap);
      appendLines(
        state,
        [getPromptHint({ currentRoute: ROUTES.CARD, windowCount: windows.size })],
        { isHint: true },
      );
      return;
    }

    if (route === ROUTES.PROJECTS) {
      appendEntry(state, buildProjectsBlock());
      appendLines(
        state,
        [getPromptHint({ currentRoute: ROUTES.PROJECTS, windowCount: windows.size })],
        { isHint: true },
      );
      return;
    }

    if (route === ROUTES.HOME) {
      appendEntry(state, buildHomeComment());
    }
  };

  const clearScreen = (state) => {
    state.historyEl.replaceChildren();
    scrollToPrompt(state);
  };

  const triggerShake = (state) => {
    state.el.classList.remove("is-shaking");
    void state.el.offsetWidth;
    state.el.classList.add("is-shaking");
    if (state.shakeTimer) win.clearTimeout(state.shakeTimer);
    state.shakeTimer = win.setTimeout(() => {
      state.el.classList.remove("is-shaking");
      state.shakeTimer = 0;
    }, SHAKE_MS);
    appendLines(state, ["snowd：卡片抖动预览（Phase 2 将接入顶边积雪真实掉落）"]);
  };

  const closeWindow = (state) => {
    if (!windows.has(state.id)) return;
    if (state.shakeTimer) win.clearTimeout(state.shakeTimer);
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
    const cwdLabel = ROUTE_LABELS[state.route] || ROUTE_LABELS[ROUTES.HOME];
    const trimmed = (rawCommand || "").trim();

    if (!trimmed) {
      appendEntry(state, buildCommandEcho(cwdLabel, ""));
      return;
    }

    state.history.push(trimmed);
    const parsed = parseCommand(trimmed, { currentRoute: state.route, projects: PROJECTS });

    if (parsed.type === "noop") return;

    if (parsed.type === "clear") {
      clearScreen(state);
      return;
    }

    // Switching directory clears previous buffer (chpwd-style) so only the new command + view stay on screen.
    if (parsed.type === "cd") {
      clearScreen(state);
      appendEntry(state, buildCommandEcho(cwdLabel, trimmed));
      setRouteMeta(state, parsed.route);
      renderRouteOutput(state, parsed.route);
      state.screenEl.scrollTop = 0;
      return;
    }

    appendEntry(state, buildCommandEcho(cwdLabel, trimmed));

    if (parsed.type === "error") {
      appendLines(state, parsed.output, { isError: true });
      return;
    }

    if (parsed.type === "help" || parsed.type === "ls") {
      appendLines(state, parsed.output);
      return;
    }

    if (parsed.type === "new") {
      if (isMobile()) {
        clearScreen(state);
        appendEntry(state, buildCommandEcho(cwdLabel, trimmed));
        setRouteMeta(state, parsed.route);
        renderRouteOutput(state, parsed.route);
        state.screenEl.scrollTop = 0;
        return;
      }
      if (windows.size >= MAX_WINDOWS) {
        appendLines(state, [`最多同时打开 ${MAX_WINDOWS} 个终端窗口（输入 quit 或 exit 关闭当前窗口）`], {
          isError: true,
        });
        return;
      }
      const created = spawnWindow({ route: parsed.route, cascade: true });
      if (created) {
        appendLines(state, [`已新开终端窗口：${ROUTE_LABELS[parsed.route]}（可拖拽标题栏移动）`], {
          isHint: true,
        });
        focusWindow(created, { focusInput: true });
      }
      return;
    }

    if (parsed.type === "quit") {
      closeWindow(state);
      return;
    }

    if (parsed.type === "open") {
      const url = EXTERNAL_LINKS[parsed.target];
      if (url) {
        win.open(url, "_blank", "noopener,noreferrer");
        appendLines(state, parsed.output);
      }
      return;
    }

    if (parsed.type === "open-project") {
      const url = parsed.project.demo || parsed.project.repo;
      if (url) {
        win.open(url, "_blank", "noopener,noreferrer");
        appendLines(state, parsed.output);
      }
      return;
    }

    if (parsed.type === "theme") {
      if (parsed.choice === "cycle") {
        theme?.cycle?.();
        appendLines(state, [`theme → ${theme?.getChoice?.() || "cycled"}`]);
      } else {
        theme?.apply?.(parsed.choice, true);
        appendLines(state, parsed.output);
      }
      return;
    }

    if (parsed.type === "fx") {
      if (parsed.state === "toggle") {
        fx?.toggle?.();
        appendLines(state, [`fx → ${fx?.getState?.() || "toggled"}`]);
      } else {
        fx?.apply?.(parsed.state === "off" ? FX_STATES.OFF : FX_STATES.ON, true);
        appendLines(state, parsed.output);
      }
      return;
    }

    if (parsed.type === "shake") {
      triggerShake(state);
    }
  };

  const attachDrag = (state, barEl) => {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    const onPointerMove = (event) => {
      if (!dragging) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      const maxX = Math.max(80, Math.round(win.innerWidth * 0.42));
      const maxY = Math.max(60, Math.round(win.innerHeight * 0.32));
      const nextX = Math.max(-maxX, Math.min(maxX, originX + dx));
      const nextY = Math.max(-maxY, Math.min(maxY, originY + dy));
      setWindowTransform(state, nextX, nextY);
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      state.el.classList.remove("is-dragging");
      win.removeEventListener("pointermove", onPointerMove);
      win.removeEventListener("pointerup", onPointerUp);
    };

    barEl.addEventListener("pointerdown", (event) => {
      if (isMobile() || event.button !== 0) return;
      if (event.target.closest("button, a, input")) return;
      focusWindow(state);
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      originX = state.x;
      originY = state.y;
      state.el.classList.add("is-dragging");
      win.addEventListener("pointermove", onPointerMove);
      win.addEventListener("pointerup", onPointerUp);
    });
  };

  const mountWindow = (el, { route = ROUTES.HOME, cascade = false, isInitial = false } = {}) => {
    const id = nextId++;
    const screenEl = el.querySelector("[data-term-screen]");
    const historyEl = el.querySelector("[data-term-history]");
    const inputEl = el.querySelector("[data-term-input]");
    const typedEl = el.querySelector("[data-term-typed]");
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
      typedEl,
      ghostEl,
      cwdEl,
      titleEl,
    };

    windows.set(id, state);
    if (cascade) {
      const offset = windows.size - 1;
      setWindowTransform(state, offset * CASCADE_X, offset * CASCADE_Y);
    } else {
      setWindowTransform(state, 0, 0);
    }

    setRouteMeta(state, route);
    if (route !== ROUTES.HOME) {
      clearScreen(state);
      appendEntry(state, buildCommandEcho("~", `cd ${route}`));
      renderRouteOutput(state, route);
    }

    focusWindow(state, { focusInput: true });
    syncStageState();

    // Clicking anywhere on the terminal screen focuses the live prompt (just like Ghostty).
    el.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) return;
      if (win.getSelection?.()?.toString()) return;
      focusWindow(state, { focusInput: true });
    });

    el.addEventListener("pointerdown", () => focusWindow(state));

    // Traffic light buttons
    for (const btn of el.querySelectorAll("[data-term-action]")) {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const action = btn.dataset.termAction;
        if (action === "close") closeWindow(state);
        else if (action === "shake") triggerShake(state);
        else if (action === "center") setWindowTransform(state, 0, 0);
      });
    }

    inputEl.addEventListener("input", () => syncPromptDisplay(state));

    formEl.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = inputEl.value;
      inputEl.value = "";
      syncPromptDisplay(state);
      state.history.resetCursor();
      executeCommand(state, value);
    });

    inputEl.addEventListener("keydown", (event) => {
      if (event.ctrlKey && !event.metaKey && !event.altKey) {
        const ctrlKey = event.key.toLowerCase();
        if (ctrlKey === "l") {
          event.preventDefault();
          clearScreen(state);
          return;
        }
        if (ctrlKey === "c") {
          event.preventDefault();
          const current = inputEl.value;
          const cwdLabel = ROUTE_LABELS[state.route] || ROUTE_LABELS[ROUTES.HOME];
          inputEl.value = "";
          syncPromptDisplay(state);
          appendEntry(state, buildCommandEcho(cwdLabel, `${current}^C`));
          return;
        }
        if (ctrlKey === "d" && inputEl.value === "") {
          event.preventDefault();
          closeWindow(state);
          return;
        }
      }

      if (event.key === "Tab") {
        event.preventDefault();
        const ghost = suggestCommand(inputEl.value, { currentRoute: state.route });
        if (ghost) {
          inputEl.value += ghost;
          syncPromptDisplay(state);
        }
        return;
      }

      if (
        event.key === "ArrowRight" &&
        inputEl.selectionStart === inputEl.value.length &&
        inputEl.selectionEnd === inputEl.value.length
      ) {
        const ghost = suggestCommand(inputEl.value, { currentRoute: state.route });
        if (ghost) {
          event.preventDefault();
          inputEl.value += ghost;
          syncPromptDisplay(state);
        }
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        const prev = state.history.prev();
        if (prev !== null) {
          inputEl.value = prev;
          syncPromptDisplay(state);
        }
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        inputEl.value = state.history.next();
        syncPromptDisplay(state);
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        inputEl.blur();
      }
    });

    attachDrag(state, barEl);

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
      }
      windows.clear();
    },
  };
}
