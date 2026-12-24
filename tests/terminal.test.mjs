import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENTS, MEDIA } from "../assets/js/core/config.js";
import { LINKS_BY_ID } from "../assets/js/data/links.js";
import { PROJECTS, findProject } from "../assets/js/data/projects.js";
import { dispatchCommand } from "../assets/js/terminal/commands.js";
import {
  attachWindowDrag,
  clampWindowPosition,
  createShakeDetector,
} from "../assets/js/terminal/drag.js";
import { createHistory } from "../assets/js/terminal/history.js";
import { createWindowManager, findCascadePosition } from "../assets/js/terminal/manager.js";
import { attachPromptController } from "../assets/js/terminal/prompt.js";
import {
  completeCommand,
  getPromptHint,
  getQuickCommands,
  parseCommand,
  resolveRoute,
  ROUTES,
  suggestCommand,
} from "../assets/js/terminal/shell.js";
import {
  buildCardBlock,
  buildCommandEcho,
  buildDollBlock,
  buildHomeComment,
  buildOutputBlock,
  buildProjectsBlock,
  renderQuickCommands,
} from "../assets/js/terminal/views.js";
import {
  createMockDocument,
  createMockWindow,
  createTerminalFixture,
} from "./helpers/dom-mock.mjs";

describe("terminal shell parser & routes", () => {
  it("resolves POSIX relative and absolute cd routes accurately", () => {
    assert.equal(resolveRoute("projects", ROUTES.HOME), ROUTES.PROJECTS);
    assert.equal(resolveRoute("./projects/", ROUTES.HOME), ROUTES.PROJECTS);
    assert.equal(resolveRoute("card", ROUTES.HOME), ROUTES.CARD);
    assert.equal(resolveRoute("now", ROUTES.HOME), ROUTES.CARD);
    assert.equal(resolveRoute("doll", ROUTES.HOME), ROUTES.DOLL);
    assert.equal(resolveRoute("3d", ROUTES.HOME), ROUTES.DOLL);

    assert.equal(resolveRoute("../card", ROUTES.PROJECTS), ROUTES.CARD);
    assert.equal(resolveRoute("~/card", ROUTES.PROJECTS), ROUTES.CARD);
    assert.equal(resolveRoute("../doll", ROUTES.PROJECTS), ROUTES.DOLL);
    assert.equal(resolveRoute("card", ROUTES.PROJECTS), null);
    assert.equal(resolveRoute("..", ROUTES.PROJECTS), ROUTES.HOME);
    assert.equal(resolveRoute("~", ROUTES.PROJECTS), ROUTES.HOME);
    assert.equal(resolveRoute(".", ROUTES.PROJECTS), ROUTES.PROJECTS);

    assert.equal(resolveRoute("../projects", ROUTES.CARD), ROUTES.PROJECTS);
    assert.equal(resolveRoute("~/projects", ROUTES.CARD), ROUTES.PROJECTS);
    assert.equal(resolveRoute("../doll", ROUTES.CARD), ROUTES.DOLL);
    assert.equal(resolveRoute("projects", ROUTES.CARD), null);

    assert.equal(resolveRoute("../card", ROUTES.DOLL), ROUTES.CARD);
    assert.equal(resolveRoute("..", ROUTES.DOLL), ROUTES.HOME);
    assert.equal(resolveRoute("doll", ROUTES.DOLL), null);

    assert.equal(resolveRoute("unknown-dir", ROUTES.HOME), null);
  });

  it("parses cd, ls, new, quit, exit, theme, fx, open, and shake", () => {
    assert.equal(parseCommand("cd projects").type, "cd");
    assert.equal(parseCommand("cd projects").route, ROUTES.PROJECTS);
    assert.equal(parseCommand("cd nope").type, "error");
    assert.match(parseCommand("cd projects", { currentRoute: ROUTES.CARD }).output[0], /\.\.\/projects/);

    const lsHome = parseCommand("ls", { currentRoute: ROUTES.HOME });
    assert.equal(lsHome.type, "ls");
    assert.match(lsHome.output[0], /card\//);
    assert.match(lsHome.output[0], /projects\//);
    assert.match(lsHome.output[0], /doll\//);

    const lsDoll = parseCommand("ls", { currentRoute: ROUTES.DOLL });
    assert.equal(lsDoll.type, "ls");
    assert.match(lsDoll.output[0], /xmas_highpoly\.obj/);

    const lsProjects = parseCommand("ls", { currentRoute: ROUTES.PROJECTS });
    assert.equal(lsProjects.type, "ls");
    assert.match(lsProjects.output[0], new RegExp(PROJECTS[0].name));

    assert.deepEqual(parseCommand("new", { currentRoute: ROUTES.HOME }), {
      type: "new",
      route: ROUTES.HOME,
    });
    assert.deepEqual(parseCommand("new", { currentRoute: ROUTES.CARD }), {
      type: "new",
      route: ROUTES.PROJECTS,
    });
    assert.deepEqual(parseCommand("new", { currentRoute: ROUTES.PROJECTS }), {
      type: "new",
      route: ROUTES.CARD,
    });
    assert.deepEqual(parseCommand("new", { currentRoute: ROUTES.DOLL }), {
      type: "new",
      route: ROUTES.CARD,
    });
    assert.deepEqual(parseCommand("new projects"), {
      type: "new",
      route: ROUTES.PROJECTS,
    });
    assert.deepEqual(parseCommand("new doll"), {
      type: "new",
      route: ROUTES.DOLL,
    });

    assert.equal(parseCommand("quit").type, "quit");
    assert.equal(parseCommand("exit").type, "quit");
    assert.equal(parseCommand("q").type, "quit");

    assert.equal(parseCommand("theme day").choice, "day");
    assert.equal(parseCommand("theme sepia").type, "error");

    assert.equal(parseCommand("fx off").state, "off");
    assert.equal(parseCommand("fx maybe").type, "error");

    assert.equal(parseCommand("music").state, "toggle");
    assert.equal(parseCommand("music on").state, "on");
    assert.equal(parseCommand("music off").state, "off");
    assert.equal(parseCommand("music loud").type, "error");

    assert.equal(parseCommand("open github").target, "github");
    assert.equal(parseCommand(`open ${PROJECTS[0].id}`).type, "open-project");
    assert.equal(parseCommand("shake").type, "shake");
    assert.equal(parseCommand("help").type, "help");
    assert.equal(parseCommand("clear").type, "clear");
    assert.equal(parseCommand("   ").type, "noop");
  });

  it("tab-completes commands and arguments while preserving spacing", () => {
    assert.equal(completeCommand("c"), "cd ");
    assert.equal(completeCommand("sh"), "shake");
    assert.equal(completeCommand("cd p", { currentRoute: ROUTES.HOME }), "cd projects");
    assert.equal(completeCommand("cd d", { currentRoute: ROUTES.HOME }), "cd doll");
    assert.equal(completeCommand("  cd p", { currentRoute: ROUTES.HOME }), "  cd projects");
    assert.equal(completeCommand("cd  p", { currentRoute: ROUTES.HOME }), "cd  projects");
    assert.equal(completeCommand("cd ..", { currentRoute: ROUTES.CARD }), "cd ../projects");
    assert.equal(completeCommand("cd ../d", { currentRoute: ROUTES.CARD }), "cd ../doll");
    assert.equal(completeCommand("cd ../c", { currentRoute: ROUTES.PROJECTS }), "cd ../card");
    assert.equal(completeCommand("new c"), "new card");
    assert.equal(completeCommand("new d"), "new doll");
    assert.equal(completeCommand("theme d"), "theme day");
    assert.equal(completeCommand("fx o"), "fx on");
    assert.equal(completeCommand("mu"), "music ");
    assert.equal(completeCommand("music o"), "music on");
    assert.equal(completeCommand("open g"), "open github");
    assert.equal(completeCommand("cd card extra"), "cd card extra");
  });

  it("provides zsh-style inline ghost suggestions and contextual hints", () => {
    assert.equal(suggestCommand("", { currentRoute: ROUTES.HOME }), "cd card");
    assert.equal(suggestCommand("", { currentRoute: ROUTES.CARD }), "cd ../projects");
    assert.equal(suggestCommand("", { currentRoute: ROUTES.PROJECTS }), "cd ../card");
    assert.equal(suggestCommand("cd p", { currentRoute: ROUTES.HOME }), "rojects");
    assert.equal(suggestCommand("cd  p", { currentRoute: ROUTES.HOME }), "rojects");
    assert.equal(suggestCommand("cd ../p", { currentRoute: ROUTES.CARD }), "rojects");
    assert.equal(suggestCommand("qu", { currentRoute: ROUTES.HOME }), "it");
    assert.equal(suggestCommand("unknown", { currentRoute: ROUTES.HOME }), "");

    assert.match(getPromptHint({ currentRoute: ROUTES.HOME }), /cd card/);
    assert.match(getPromptHint({ currentRoute: ROUTES.CARD }), /cd \.\.\/projects/);
    assert.match(getPromptHint({ currentRoute: ROUTES.CARD, windowCount: 2 }), /Ctrl\+D/);
    assert.match(getPromptHint({ currentRoute: ROUTES.PROJECTS }), /cd \.\.\/card/);

    assert.deepEqual(getQuickCommands(ROUTES.HOME), ["cd card", "cd projects", "cd doll", "shake", "help"]);
    assert.deepEqual(getQuickCommands(ROUTES.CARD), ["cd ../projects", "cd ../doll", "cd ..", "shake", "clear"]);
    assert.deepEqual(getQuickCommands(ROUTES.PROJECTS), ["cd ../card", "cd ../doll", "cd ..", "shake", "clear"]);
    assert.deepEqual(getQuickCommands(ROUTES.DOLL), ["cd ../card", "cd ../projects", "cd ..", "clear"]);
  });

  it("matches projects by exact id/name before prefix fallback", () => {
    assert.equal(findProject("anigo")?.name, "AniGo");
    assert.equal(findProject("QuietSpeak")?.id, "quietspeak");
    assert.equal(findProject("koik")?.id, "koikari-reborn");
    assert.equal(findProject("nope"), null);
  });
});

describe("terminal command history", () => {
  it("tracks bounded history, cursor navigation, and unsent draft preservation", () => {
    const history = createHistory(3);
    assert.equal(history.prev(), null);
    assert.equal(history.next(), null);

    history.push("cd projects");
    history.push("ls");
    history.push("ls");
    history.push("new");
    history.push("help");

    assert.deepEqual(history.getAll(), ["ls", "new", "help"]);
    assert.equal(history.prev("open gi"), "help");
    assert.equal(history.prev(), "new");
    assert.equal(history.prev(), "ls");
    assert.equal(history.prev(), "ls");
    assert.equal(history.next(), "new");
    assert.equal(history.next(), "help");
    assert.equal(history.next(), "open gi");
    assert.equal(history.next(), null);
  });
});

describe("terminal command dispatcher, views & prompt controller", () => {
  it("dispatches theme, fx, open, new, cd, and quit commands cleanly", () => {
    const log = [];
    let currentTheme = "night";
    let currentFx = "on";
    let currentMusic = "off";

    const theme = {
      getChoice: () => currentTheme,
      setChoice: (c) => {
        currentTheme = c;
        log.push(["theme.setChoice", c]);
      },
      cycle: () => {
        currentTheme = "day";
        log.push(["theme.cycle"]);
      },
    };
    const fx = {
      getState: () => currentFx,
      setState: (s) => {
        currentFx = s;
        log.push(["fx.setState", s]);
      },
      toggle: () => {
        currentFx = currentFx === "on" ? "off" : "on";
        log.push(["fx.toggle"]);
      },
    };
    const music = {
      getState: () => currentMusic,
      setState: (s) => {
        currentMusic = s;
        log.push(["music.setState", s]);
      },
      toggle: () => {
        currentMusic = currentMusic === "on" ? "off" : "on";
        log.push(["music.toggle"]);
      },
    };

    const run = (cmd, overrides = {}) =>
      dispatchCommand(cmd, {
        theme,
        fx,
        music,
        onNavigate: (route) => log.push(["navigate", route]),
        onSpawn: (route) => {
          log.push(["spawn", route]);
          return true;
        },
        onClose: () => log.push(["close"]),
        onOpenUrl: (url) => log.push(["openUrl", url]),
        onPrint: (lines, opts) => log.push(["print", lines, opts]),
        onClear: () => log.push(["clear"]),
        onShake: () => log.push(["shake"]),
        ...overrides,
      });

    run("theme day");
    assert.equal(currentTheme, "day");
    assert.deepEqual(log[0], ["theme.setChoice", "day"]);

    run("fx off");
    assert.equal(currentFx, "off");
    assert.ok(log.some(([op, val]) => op === "fx.setState" && val === "off"));

    run("music on");
    assert.equal(currentMusic, "on");
    assert.ok(log.some(([op, val]) => op === "music.setState" && val === "on"));

    run("music");
    assert.equal(currentMusic, "off");
    assert.ok(log.some(([op]) => op === "music.toggle"));

    run("open github");
    assert.ok(log.some(([op, val]) => op === "openUrl" && val === LINKS_BY_ID.github.url));

    run("new projects", { isMobile: true });
    assert.ok(log.some(([op, val]) => op === "navigate" && val === ROUTES.PROJECTS));

    const limitLog = [];
    run("new card", {
      windowCount: 3,
      maxWindows: 3,
      onPrint: (lines, opts) => limitLog.push({ lines, opts }),
    });
    assert.equal(limitLog[0].opts.isError, true);
  });

  it("renders TTY views and mobile quick-command dock cleanly", () => {
    const doc = createMockDocument();
    const comment = buildHomeComment(doc);
    assert.equal(comment.querySelectorAll(".term__comment-line").length, 5);
    assert.equal(comment.querySelector(".term__hash").getAttribute("aria-hidden"), "true");

    const dollBlock = buildDollBlock(doc);
    assert.ok(dollBlock.querySelector("[data-doll-canvas]"));
    assert.equal(dollBlock.querySelectorAll("button").length, 0);

    const projBlock = buildProjectsBlock(PROJECTS, doc);
    assert.equal(projBlock.querySelectorAll(".proj-entry").length, PROJECTS.length);
    assert.equal(projBlock.querySelector(".proj-entry__branch").getAttribute("aria-hidden"), "true");

    const echo = buildCommandEcho("~", "ls", doc);
    assert.equal(echo.querySelector(".term__echo-cmd").textContent, "ls");

    assert.equal(buildOutputBlock([], {}, doc), null);
    const errBlock = buildOutputBlock(["err"], { isError: true }, doc);
    assert.equal(errBlock.classList.contains("term__entry--error"), true);

    const tpl = doc.createElement("template");
    tpl.content.append(doc.createElement("div"));
    assert.ok(buildCardBlock(tpl, doc));
    assert.equal(buildCardBlock(null, doc), null);

    const dock = doc.createElement("div");
    renderQuickCommands(dock, ["cd card", "help"], doc);
    assert.equal(dock.querySelectorAll("button").length, 2);
    assert.equal(dock.querySelector("button").dataset.termCmd, "cd card");
  });

  it("handles prompt ghost completion, history navigation, and selection-safe Ctrl+C", () => {
    const doc = createMockDocument();
    const win = createMockWindow();
    const { form, input, typed, after, ghost } = createTerminalFixture(doc);
    const history = createHistory();
    history.push("cd projects");

    const events = [];
    const ac = new AbortController();
    attachPromptController({
      formEl: form,
      inputEl: input,
      typedEl: typed,
      afterEl: after,
      ghostEl: ghost,
      history,
      getRoute: () => ROUTES.HOME,
      onSubmit: (v) => events.push(["submit", v]),
      onClear: () => events.push(["clear"]),
      onInterrupt: (v) => events.push(["interrupt", v]),
      onEof: () => events.push(["eof"]),
      signal: ac.signal,
      win,
    });

    assert.equal(ghost.textContent, "cd card");

    // Tab accepts ghost suggestion
    let prevented = false;
    input.emit("keydown", { key: "Tab", preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(input.value, "cd card");

    // Ctrl+C with active text selection does NOT interrupt (preserves native copy)
    win.setSelectionText("copied text");
    prevented = false;
    input.emit("keydown", { key: "c", ctrlKey: true, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, false);
    assert.equal(input.value, "cd card");

    // Ctrl+C without selection interrupts and clears prompt
    win.setSelectionText("");
    input.emit("keydown", { key: "c", ctrlKey: true, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(input.value, "");
    assert.deepEqual(events[0], ["interrupt", "cd card"]);

    // ArrowUp recalls previous command
    input.emit("keydown", { key: "ArrowUp", preventDefault: () => {} });
    assert.equal(input.value, "cd projects");

    // Ctrl+L clears screen
    input.emit("keydown", { key: "l", ctrlKey: true, preventDefault: () => {} });
    assert.deepEqual(events[1], ["clear"]);

    // Ctrl+D on empty input triggers EOF
    input.value = "";
    input.emit("keydown", { key: "d", ctrlKey: true, preventDefault: () => {} });
    assert.deepEqual(events[2], ["eof"]);

    ac.abort();
  });
});

describe("window geometry, drag & multi-window manager", () => {
  it("clamps dragged desktop windows inside viewport bounds", () => {
    assert.deepEqual(clampWindowPosition(9999, -9999, 1440, 900), { x: 605, y: -288 });
    assert.deepEqual(clampWindowPosition(10, -20, 1440, 900), { x: 10, y: -20 });
  });

  it("allocates non-colliding cascade slots after closing earlier windows", () => {
    assert.deepEqual(findCascadePosition([]), { x: 0, y: 0 });
    assert.deepEqual(findCascadePosition([{ x: 0, y: 0 }]), { x: 34, y: 26 });
    // After closing slot 0 while slot 1 remains occupied, reuse slot 0 instead of stacking on slot 1
    assert.deepEqual(findCascadePosition([{ x: 34, y: 26 }]), { x: 0, y: 0 });
  });

  it("detects rapid horizontal window shakes while ignoring normal drags and jitter", () => {
    const detector = createShakeDetector({
      minSwingPx: 24,
      windowMs: 500,
      minReversals: 2,
      cooldownMs: 400,
    });

    assert.equal(detector.sample(100, 0), 0);
    assert.equal(detector.sample(140, 40), 0);
    assert.equal(detector.sample(132, 80), 0);
    assert.equal(detector.sample(200, 120), 0);
    assert.equal(detector.sample(160, 180), 0);
    assert.equal(detector.sample(210, 240), 1);
    assert.equal(detector.sample(160, 300), 0);
    assert.equal(detector.sample(210, 360), 0);

    detector.reset();
    assert.equal(detector.sample(100, 1000), 0);
    assert.equal(detector.sample(150, 1050), 0);
    assert.equal(detector.sample(100, 1100), 0);
    assert.equal(detector.sample(150, 1800), 0);
  });

  it("tracks active pointerId during drag and stops cleanly on window blur", () => {
    const doc = createMockDocument();
    const win = createMockWindow();
    const { term, bar } = createTerminalFixture(doc);
    let pos = { x: 0, y: 0 };
    const ac = new AbortController();

    attachWindowDrag({
      barEl: bar,
      windowEl: term,
      isDisabled: () => false,
      getPosition: () => pos,
      setPosition: (x, y) => { pos = { x, y }; },
      onFocus: () => {},
      signal: ac.signal,
      win,
    });

    bar.emit("pointerdown", { button: 0, pointerId: 1, clientX: 100, clientY: 100, timeStamp: 10, target: bar });
    assert.equal(term.classList.contains("is-dragging"), true);

    // Secondary pointer must be ignored
    win.emit("pointermove", { pointerId: 2, clientX: 400, clientY: 400, timeStamp: 20 });
    assert.deepEqual(pos, { x: 0, y: 0 });

    win.emit("pointermove", { pointerId: 1, clientX: 150, clientY: 130, timeStamp: 30 });
    assert.deepEqual(pos, { x: 50, y: 30 });

    // Window blur ends drag cleanly
    win.emit("blur");
    assert.equal(term.classList.contains("is-dragging"), false);
    ac.abort();
  });

  it("orchestrates multi-window lifecycle, quick dock, resize clamping, quit and respawn", () => {
    const doc = createMockDocument();
    const win = createMockWindow({ innerWidth: 1440, innerHeight: 900 });
    const fixture = createTerminalFixture(doc);
    const lifecycleEvents = [];
    win.addEventListener(EVENTS.TERM_OPEN, () => lifecycleEvents.push("open"));
    win.addEventListener(EVENTS.TERM_CLOSE, () => lifecycleEvents.push("close"));
    win.addEventListener(EVENTS.TERM_SHAKE, (e) => {
      e.detail.handled = true;
      e.detail.shed = 12;
      lifecycleEvents.push(`shake:${e.detail.source}`);
    });

    const wm = createWindowManager({ stage: fixture.stage, win, doc });
    assert.equal(wm.isExited(), false);
    assert.equal(wm.getWindowCount(), 1);
    assert.equal(fixture.dock.querySelectorAll("button").length, 5);

    // Navigate to ~/doll and back cleanly
    fixture.input.value = "cd doll";
    fixture.form.emit("submit", { preventDefault: () => {} });
    assert.equal(fixture.term.dataset.route, ROUTES.DOLL);
    assert.ok(fixture.term.querySelector("[data-doll-canvas]"));
    fixture.input.value = "cd ..";
    fixture.form.emit("submit", { preventDefault: () => {} });
    assert.equal(fixture.term.dataset.route, ROUTES.HOME);

    // Click mobile quick dock button `cd card`
    const cardBtn = fixture.dock.querySelector("button");
    fixture.dock.emit("click", { target: cardBtn, stopPropagation: () => {} });
    assert.equal(fixture.term.dataset.route, ROUTES.CARD);

    // Submit `new` -> spawns second window on ~/projects with cascade offset
    fixture.input.value = "new";
    fixture.form.emit("submit", { preventDefault: () => {} });
    assert.equal(wm.getWindowCount(), 2);
    assert.equal(fixture.stage.classList.contains("is-multi"), true);
    assert.ok(lifecycleEvents.includes("open"));

    // Shake via yellow traffic light
    const shakeBtn = fixture.term.querySelector('[data-term-action="shake"]');
    shakeBtn.emit("click", { stopPropagation: () => {} });
    assert.ok(lifecycleEvents.includes("shake:button"));

    // Close all windows -> enters exited state
    for (const closeBtn of fixture.stage.querySelectorAll('[data-term-action="close"]')) {
      closeBtn.emit("click", { stopPropagation: () => {} });
    }
    assert.equal(wm.isExited(), true);
    assert.equal(fixture.exited.hidden, false);

    // Respawn brings back a fresh home window
    wm.respawn();
    assert.equal(wm.isExited(), false);
    assert.equal(wm.getWindowCount(), 1);
    assert.equal(fixture.exited.hidden, true);

    // Resize event clamps cleanly on desktop without throwing
    win.innerWidth = 900;
    win.innerHeight = 600;
    win.emit("resize");

    wm.destroy();
    assert.equal(win.listenerCount("resize"), 0);
  });

  it("navigates in place on mobile when executing `new`", () => {
    const doc = createMockDocument();
    const win = createMockWindow({ matchesByQuery: { [MEDIA.MOBILE]: true } });
    const fixture = createTerminalFixture(doc);
    const wm = createWindowManager({ stage: fixture.stage, win, doc });

    fixture.input.value = "new projects";
    fixture.form.emit("submit", { preventDefault: () => {} });
    assert.equal(wm.getWindowCount(), 1);
    assert.equal(fixture.term.dataset.route, ROUTES.PROJECTS);

    wm.destroy();
  });
});
