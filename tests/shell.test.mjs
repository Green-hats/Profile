import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PROJECTS } from "../assets/js/projects.js";
import {
  completeCommand,
  createHistory,
  getPromptHint,
  parseCommand,
  resolveRoute,
  ROUTES,
  suggestCommand,
} from "../assets/js/shell.js";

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

  it("tab-completes commands and arguments", () => {
    assert.equal(completeCommand("c"), "cd ");
    assert.equal(completeCommand("sh"), "shake");
    assert.equal(completeCommand("cd p", { currentRoute: ROUTES.HOME }), "cd projects");
    assert.equal(completeCommand("cd ..", { currentRoute: ROUTES.CARD }), "cd ../projects");
    assert.equal(completeCommand("cd ../c", { currentRoute: ROUTES.PROJECTS }), "cd ../card");
    assert.equal(completeCommand("new c"), "new card");
    assert.equal(completeCommand("theme d"), "theme day");
    assert.equal(completeCommand("fx o"), "fx on");
    assert.equal(completeCommand("open g"), "open github");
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

  it("tracks bounded command history with cursor navigation", () => {
    const history = createHistory(3);
    history.push("cd projects");
    history.push("ls");
    history.push("ls"); // consecutive duplicate ignored
    history.push("new");
    history.push("help"); // evicts oldest ("cd projects")

    assert.deepEqual(history.getAll(), ["ls", "new", "help"]);
    assert.equal(history.prev(), "help");
    assert.equal(history.prev(), "new");
    assert.equal(history.prev(), "ls");
    assert.equal(history.prev(), "ls"); // clamped at start
    assert.equal(history.next(), "new");
    assert.equal(history.next(), "help");
    assert.equal(history.next(), ""); // past end returns empty draft
  });
});
