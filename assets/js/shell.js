/* Pure terminal shell parser, autocomplete, and command history.
   DOM-free so it can be unit tested directly under Node. */

import { PROJECTS } from "./projects.js";

export const ROUTES = Object.freeze({
  HOME: "home",
  CARD: "card",
  PROJECTS: "projects",
});

export const ROUTE_LABELS = Object.freeze({
  [ROUTES.HOME]: "~",
  [ROUTES.CARD]: "~/card",
  [ROUTES.PROJECTS]: "~/projects",
});

export const COMMAND_NAMES = Object.freeze([
  "cd",
  "ls",
  "new",
  "quit",
  "exit",
  "q",
  "open",
  "theme",
  "fx",
  "shake",
  "help",
  "clear",
]);

export const OPEN_TARGETS = Object.freeze(["blog", "github", "x", "bilibili"]);
export const THEME_CHOICES = Object.freeze(["night", "day", "auto"]);
export const FX_CHOICES = Object.freeze(["on", "off"]);

export const HELP_LINES = Object.freeze([
  "# cd card        个人名片        cd projects   项目列表",
  "# cd ~           返回主目录      new [目录]    新开窗口",
  "# open <目标>    打开链接        ls            查看目录",
  "# theme <模式>   切换主题        fx <on|off>   开关雪景",
  "# clear / Ctrl+L 清屏            quit / Ctrl+D 退出窗口",
]);

/** Resolve a POSIX-like cd path relative to currentRoute, or null if invalid. */
export function resolveRoute(rawArg, currentRoute = ROUTES.HOME) {
  const arg = (rawArg || "").trim().toLowerCase().replace(/\/+$/, "");

  // Bare `cd` or `cd ~` always returns to ~
  if (!arg || arg === "~" || arg === "home") {
    return ROUTES.HOME;
  }

  // Absolute-from-home paths (~/card, ~/projects, ~/now) work from anywhere
  if (arg === "~/card" || arg === "~/now") return ROUTES.CARD;
  if (arg === "~/projects" || arg === "~/project") return ROUTES.PROJECTS;

  if (arg === ".") {
    return Object.values(ROUTES).includes(currentRoute) ? currentRoute : ROUTES.HOME;
  }

  // Parent directory traversal
  if (arg === "..") {
    return ROUTES.HOME;
  }

  // Sibling traversal from ~/card or ~/projects via ../<dir>
  if (currentRoute !== ROUTES.HOME && arg.startsWith("../")) {
    const sub = arg.slice(3);
    if (sub === "card" || sub === "now") return ROUTES.CARD;
    if (sub === "projects" || sub === "project") return ROUTES.PROJECTS;
    return null;
  }

  // Direct child names are only valid when currently in ~
  if (currentRoute === ROUTES.HOME) {
    const sub = arg.startsWith("./") ? arg.slice(2) : arg;
    if (sub === "card" || sub === "now") return ROUTES.CARD;
    if (sub === "projects" || sub === "project") return ROUTES.PROJECTS;
  }

  return null;
}

/** Parse a single terminal command line into a structured action. */
export function parseCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) return { type: "noop" };

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts[1] ? parts[1].toLowerCase() : "";

  if (cmd === "cd") {
    const route = resolveRoute(parts[1], currentRoute);
    if (!route) {
      const target = (parts[1] || "").trim().toLowerCase().replace(/\/+$/, "");
      if (currentRoute === ROUTES.CARD && (target === "projects" || target === "project")) {
        return {
          type: "error",
          output: ["cd: 目录不存在：projects（当前在 ~/card，同级目录请用 cd ../projects 或 cd ~/projects）"],
        };
      }
      if (currentRoute === ROUTES.PROJECTS && (target === "card" || target === "now")) {
        return {
          type: "error",
          output: ["cd: 目录不存在：card（当前在 ~/projects，同级目录请用 cd ../card 或 cd ~/card）"],
        };
      }
      const hint =
        currentRoute === ROUTES.HOME
          ? "可选：card、projects"
          : currentRoute === ROUTES.CARD
            ? "可选：../projects、..、~"
            : "可选：../card、..、~";
      return {
        type: "error",
        output: [`cd: 目录不存在：${parts[1]}（${hint}）`],
      };
    }
    return {
      type: "cd",
      route,
      output: [`→ ${ROUTE_LABELS[route]}`],
    };
  }

  if (cmd === "ls") {
    if (currentRoute === ROUTES.PROJECTS) {
      const names = projects.map((p) => `${p.name}/`).join("   ");
      return {
        type: "ls",
        output: [names || "(empty)"],
      };
    }
    if (currentRoute === ROUTES.CARD) {
      return {
        type: "ls",
        output: ["bio.txt   links/   portrait.ansi"],
      };
    }
    return {
      type: "ls",
      output: ["card/   projects/"],
    };
  }

  if (cmd === "new") {
    if (!parts[1]) {
      if (currentRoute === ROUTES.CARD) return { type: "new", route: ROUTES.PROJECTS };
      if (currentRoute === ROUTES.PROJECTS) return { type: "new", route: ROUTES.CARD };
      return { type: "new", route: ROUTES.HOME };
    }
    const route = resolveRoute(parts[1], ROUTES.HOME) || resolveRoute(parts[1], currentRoute);
    if (!route) {
      return {
        type: "error",
        output: [`未知目标：${parts[1]}（试试：new、new card、new projects）`],
      };
    }
    return { type: "new", route };
  }

  if (cmd === "quit" || cmd === "exit" || cmd === "q") {
    return { type: "quit" };
  }

  if (cmd === "open") {
    if (!arg) {
      return {
        type: "error",
        output: [`请指定要打开的目标：${OPEN_TARGETS.join(" / ")} 或项目名`],
      };
    }
    if (OPEN_TARGETS.includes(arg)) {
      return { type: "open", target: arg, output: [`正在打开 ${arg}...`] };
    }
    const project = projects.find(
      (p) =>
        p.id.toLowerCase() === arg ||
        p.name.toLowerCase() === arg ||
        p.id.toLowerCase().startsWith(arg),
    );
    if (project) {
      return { type: "open-project", project, output: [`正在打开 ${project.name}...`] };
    }
    return {
      type: "error",
      output: [`未找到可打开的目标：${parts[1]}`],
    };
  }

  if (cmd === "theme") {
    if (!arg) {
      return { type: "theme", choice: "cycle" };
    }
    if (THEME_CHOICES.includes(arg)) {
      return { type: "theme", choice: arg, output: [`主题已切换为 ${arg}`] };
    }
    return {
      type: "error",
      output: ["用法：theme night | day | auto"],
    };
  }

  if (cmd === "fx") {
    if (!arg) {
      return { type: "fx", state: "toggle" };
    }
    if (FX_CHOICES.includes(arg)) {
      return { type: "fx", state: arg, output: [`动效已切换为 ${arg}`] };
    }
    return {
      type: "error",
      output: ["用法：fx on | off"],
    };
  }

  if (cmd === "shake") {
    return { type: "shake" };
  }

  if (cmd === "help" || cmd === "?") {
    return { type: "help", output: [...HELP_LINES] };
  }

  if (cmd === "clear" || cmd === "cls") {
    return { type: "clear" };
  }

  return {
    type: "error",
    output: [`未找到命令：${parts[0]}（输入 help 查看可用命令）`],
  };
}

/** Tab-complete a partial command or its first argument. */
export function completeCommand(rawInput, { currentRoute = ROUTES.HOME } = {}) {
  const input = rawInput || "";
  const leading = input.trimStart();
  if (!leading) return input;

  const hasSpace = /\s/.test(leading);
  if (!hasSpace) {
    const lower = leading.toLowerCase();
    const match = COMMAND_NAMES.find((name) => name.startsWith(lower) && name !== lower);
    if (!match) return input;
    const needsArg = match === "cd" || match === "open" || match === "theme" || match === "fx";
    return needsArg ? `${match} ` : match;
  }

  const [rawCmd, ...rest] = leading.split(/\s+/);
  const cmd = rawCmd.toLowerCase();
  const partialArg = (rest[0] || "").toLowerCase();

  let candidates = [];
  if (cmd === "cd") {
    if (currentRoute === ROUTES.HOME) {
      candidates = ["card", "projects", "~"];
    } else if (currentRoute === ROUTES.CARD) {
      candidates = ["../projects", "..", "~/projects", "~"];
    } else {
      candidates = ["../card", "..", "~/card", "~"];
    }
  } else if (cmd === "new") {
    candidates = [ROUTES.CARD, ROUTES.PROJECTS, "~"];
  } else if (cmd === "open") {
    candidates = [...OPEN_TARGETS, ...PROJECTS.map((p) => p.id)];
  } else if (cmd === "theme") {
    candidates = [...THEME_CHOICES];
  } else if (cmd === "fx") {
    candidates = [...FX_CHOICES];
  }

  if (candidates.length === 0) return input;
  const match = candidates.find((item) => item.startsWith(partialArg));
  if (!match) return input;
  return `${cmd} ${match}`;
}

/** Return the zsh/fish-style inline ghost suggestion suffix for the current input. */
export function suggestCommand(rawInput, { currentRoute = ROUTES.HOME } = {}) {
  const input = rawInput || "";
  if (!input) {
    if (currentRoute === ROUTES.HOME) return "cd card";
    if (currentRoute === ROUTES.CARD) return "cd ../projects";
    return "cd ../card";
  }
  const completed = completeCommand(input, { currentRoute });
  if (completed.length > input.length && completed.toLowerCase().startsWith(input.toLowerCase())) {
    return completed.slice(input.length);
  }
  return "";
}

/** Subtle ~/.zshrc-style comment hint with terse Chinese labels above the active prompt. */
export function getPromptHint({ currentRoute = ROUTES.HOME, windowCount = 1 } = {}) {
  if (currentRoute === ROUTES.HOME) {
    return "# cd card 名片  |  cd projects 项目  |  new 新窗口  |  quit 退出";
  }
  if (currentRoute === ROUTES.PROJECTS) {
    return "# cd ../card 名片  |  cd .. 返回  |  open <项目> 打开  |  quit 退出";
  }
  return windowCount > 1
    ? "# cd ../projects 项目  |  cd .. 返回  |  new 新窗口  |  quit / Ctrl+D 关闭"
    : "# cd ../projects 项目  |  cd .. 返回  |  new 新窗口  |  quit 退出";
}

/** Bounded command history with up/down cursor navigation. */
export function createHistory(maxSize = 30) {
  const items = [];
  let cursor = 0;

  return {
    push(entry) {
      const value = (entry || "").trim();
      if (!value) return;
      if (items[items.length - 1] !== value) {
        items.push(value);
        if (items.length > maxSize) items.shift();
      }
      cursor = items.length;
    },
    prev() {
      if (items.length === 0) return null;
      if (cursor > 0) cursor -= 1;
      return items[cursor] ?? null;
    },
    next() {
      if (items.length === 0) return "";
      if (cursor < items.length - 1) {
        cursor += 1;
        return items[cursor];
      }
      cursor = items.length;
      return "";
    },
    resetCursor() {
      cursor = items.length;
    },
    getAll: () => [...items],
  };
}
