import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LINKS_BY_ID } from "../assets/js/data/links.js";
import { PROJECTS, findProject } from "../assets/js/data/projects.js";
import { dispatchCommand } from "../assets/js/terminal/commands.js";
import { clampWindowPosition, createShakeDetector } from "../assets/js/terminal/drag.js";
import { createHistory } from "../assets/js/terminal/history.js";
import {
  completeCommand,
  getPromptHint,
  parseCommand,
  resolveRoute,
  ROUTES,
  suggestCommand,
} from "../assets/js/terminal/shell.js";

describe("terminal shell parser", () => {
  it("resolves POSIX relative and absolute cd routes accurately", () => {
    // From ~
    assert.equal(resolveRoute("projects", ROUTES.HOME), ROUTES.PROJECTS);
    assert.equal(resolveRoute("./projects/", ROUTES.HOME), ROUTES.PROJECTS);
    assert.equal(resolveRoute("card", ROUTES.HOME), ROUTES.CARD);
    assert.equal(resolveRoute("now", ROUTES.HOME), ROUTES.CARD);

    // From ~/projects -> sibling requires ../card or ~/card
    assert.equal(resolveRoute("../card", ROUTES.PROJECTS), ROUTES.CARD);
    assert.equal(resolveRoute("~/card", ROUTES.PROJECTS), ROUTES.CARD);
    assert.equal(resolveRoute("card", ROUTES.PROJECTS), null);
    assert.equal(resolveRoute("..", ROUTES.PROJECTS), ROUTES.HOME);
    assert.equal(resolveRoute("~", ROUTES.PROJECTS), ROUTES.HOME);
    assert.equal(resolveRoute(".", ROUTES.PROJECTS), ROUTES.PROJECTS);

    // From ~/card -> sibling requires ../projects or ~/projects
    assert.equal(resolveRoute("../projects", ROUTES.CARD), ROUTES.PROJECTS);
    assert.equal(resolveRoute("~/projects", ROUTES.CARD), ROUTES.PROJECTS);
    assert.equal(resolveRoute("projects", ROUTES.CARD), null);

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

    const lsProjects = parseCommand("ls", { currentRoute: ROUTES.PROJECTS });
    assert.equal(lsProjects.type, "ls");
    assert.match(lsProjects.output[0], new RegExp(PROJECTS[0].name));

    // `new` defaults cleanly by currentRoute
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
    assert.deepEqual(parseCommand("new projects"), {
      type: "new",
      route: ROUTES.PROJECTS,
    });

    assert.equal(parseCommand("quit").type, "quit");
    assert.equal(parseCommand("exit").type, "quit");
    assert.equal(parseCommand("q").type, "quit");

    assert.equal(parseCommand("theme day").choice, "day");
    assert.equal(parseCommand("theme sepia").type, "error");

    assert.equal(parseCommand("fx off").state, "off");
    assert.equal(parseCommand("fx maybe").type, "error");

    assert.equal(parseCommand("open github").target, "github");
    assert.equal(parseCommand(`open ${PROJECTS[0].id}`).type, "open-project");
    assert.equal(parseCommand("shake").type, "shake");
    assert.equal(parseCommand("help").type, "help");
    assert.equal(parseCommand("clear").type, "clear");
    assert.equal(parseCommand("   ").type, "noop");
  });

  it("tab-completes commands and arguments without truncating multi-arg input", () => {
    assert.equal(completeCommand("c"), "cd ");
    assert.equal(completeCommand("sh"), "shake");
    assert.equal(completeCommand("cd p", { currentRoute: ROUTES.HOME }), "cd projects");
    assert.equal(completeCommand("  cd p", { currentRoute: ROUTES.HOME }), "  cd projects");
    assert.equal(completeCommand("cd ..", { currentRoute: ROUTES.CARD }), "cd ../projects");
    assert.equal(completeCommand("cd ../c", { currentRoute: ROUTES.PROJECTS }), "cd ../card");
    assert.equal(completeCommand("new c"), "new card");
    assert.equal(completeCommand("theme d"), "theme day");
    assert.equal(completeCommand("fx o"), "fx on");
    assert.equal(completeCommand("open g"), "open github");
    assert.equal(completeCommand("cd card extra"), "cd card extra");
  });

  it("provides zsh-style inline ghost suggestions and contextual hints", () => {
    assert.equal(suggestCommand("", { currentRoute: ROUTES.HOME }), "cd card");
    assert.equal(suggestCommand("", { currentRoute: ROUTES.CARD }), "cd ../projects");
    assert.equal(suggestCommand("", { currentRoute: ROUTES.PROJECTS }), "cd ../card");
    assert.equal(suggestCommand("cd p", { currentRoute: ROUTES.HOME }), "rojects");
    assert.equal(suggestCommand("cd ../p", { currentRoute: ROUTES.CARD }), "rojects");
    assert.equal(suggestCommand("qu", { currentRoute: ROUTES.HOME }), "it");
    assert.equal(suggestCommand("unknown", { currentRoute: ROUTES.HOME }), "");

    assert.match(getPromptHint({ currentRoute: ROUTES.HOME }), /cd card/);
    assert.match(getPromptHint({ currentRoute: ROUTES.CARD }), /cd \.\.\/projects/);
    assert.match(getPromptHint({ currentRoute: ROUTES.PROJECTS }), /cd \.\.\/card/);
    assert.match(getPromptHint({ currentRoute: ROUTES.PROJECTS }), /quit/);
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
    history.push("ls"); // consecutive duplicate ignored
    history.push("new");
    history.push("help"); // evicts oldest ("cd projects")

    assert.deepEqual(history.getAll(), ["ls", "new", "help"]);
    assert.equal(history.prev("open gi"), "help");
    assert.equal(history.prev(), "new");
    assert.equal(history.prev(), "ls");
    assert.equal(history.prev(), "ls"); // clamped at start
    assert.equal(history.next(), "new");
    assert.equal(history.next(), "help");
    assert.equal(history.next(), "open gi"); // restores unsent draft
    assert.equal(history.next(), null); // already at bottom
  });
});

describe("terminal command dispatcher & window geometry", () => {
  it("dispatches theme, fx, open, new, cd, and quit commands cleanly", () => {
    const log = [];
    let currentTheme = "night";
    let currentFx = "on";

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

    const run = (cmd, overrides = {}) =>
      dispatchCommand(cmd, {
        theme,
        fx,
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

    run("open github");
    assert.ok(log.some(([op, val]) => op === "openUrl" && val === LINKS_BY_ID.github.url));

    // Mobile `new` navigates in place instead of spawning a second window
    run("new projects", { isMobile: true });
    assert.ok(log.some(([op, val]) => op === "navigate" && val === ROUTES.PROJECTS));

    // Desktop `new` enforces MAX_WINDOWS
    const limitLog = [];
    run("new card", {
      windowCount: 3,
      maxWindows: 3,
      onPrint: (lines, opts) => limitLog.push({ lines, opts }),
    });
    assert.equal(limitLog[0].opts.isError, true);
  });

  it("clamps dragged desktop windows inside viewport bounds", () => {
    assert.deepEqual(clampWindowPosition(9999, -9999, 1440, 900), { x: 605, y: -288 });
    assert.deepEqual(clampWindowPosition(10, -20, 1440, 900), { x: 10, y: -20 });
  });

  it("detects rapid horizontal window shakes while ignoring normal drags and jitter", () => {
    const detector = createShakeDetector({
      minSwingPx: 24,
      windowMs: 500,
      minReversals: 2,
      cooldownMs: 400,
    });

    // Smooth single-direction drag + tiny jitter never triggers
    assert.equal(detector.sample(100, 0), 0);
    assert.equal(detector.sample(140, 40), 0);
    assert.equal(detector.sample(132, 80), 0);
    assert.equal(detector.sample(200, 120), 0);

    // Single reversal (repositioning) does not trigger
    assert.equal(detector.sample(160, 180), 0);

    // Second reversal within window triggers shake
    assert.equal(detector.sample(210, 240), 1);

    // Cooldown suppresses immediate re-trigger
    assert.equal(detector.sample(160, 300), 0);
    assert.equal(detector.sample(210, 360), 0);

    // Slow back-and-forth outside time window expires cleanly
    detector.reset();
    assert.equal(detector.sample(100, 1000), 0);
    assert.equal(detector.sample(150, 1050), 0);
    assert.equal(detector.sample(100, 1100), 0);
    assert.equal(detector.sample(150, 1800), 0);
  });
});
