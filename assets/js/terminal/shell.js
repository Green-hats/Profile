/* Pure terminal shell parser, POSIX route resolver, Tab autocomplete, and ghost suggestions.
   DOM-free so it can be unit tested directly under Node. */

import { FX_STATES, THEME_ORDER } from "../core/config.js";
import { LINK_IDS } from "../data/links.js";
import { PROJECTS, findProject } from "../data/projects.js";

export const ROUTES = Object.freeze({
  HOME: "home",
  CARD: "card",
  PROJECTS: "projects",
});

const ROUTE_SET = new Set(Object.values(ROUTES));

const ROUTE_ALIASES = Object.freeze({
  card: ROUTES.CARD,
  now: ROUTES.CARD,
  projects: ROUTES.PROJECTS,
  project: ROUTES.PROJECTS,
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

const COMMANDS_REQUIRING_ARG = new Set(["cd", "open", "theme", "fx"]);

export const OPEN_TARGETS = LINK_IDS;
export const THEME_CHOICES = THEME_ORDER;
export const FX_CHOICES = Object.freeze([FX_STATES.ON, FX_STATES.OFF]);

export const HELP_LINES = Object.freeze([
  "# cd <目录>      切换目录  |  cd .. / ~ 返回主目录",
  "# ls             列出内容  |  open <目标> 打开链接",
  "# new [目录]     新开窗口  |  quit / exit 关闭窗口",
  "# theme <模式>   切换主题  |  fx <on|off> 开关雪景",
  "# shake          抖落积雪  |  clear / Ctrl+L 清屏",
  "# Tab / →        幽灵补全  |  ↑↓ 浏览命令历史",
]);

const CD_HINTS = Object.freeze({
  [ROUTES.HOME]: "card | projects",
  [ROUTES.CARD]: "../projects | .. | ~",
  [ROUTES.PROJECTS]: "../card | .. | ~",
});

const CD_COMPLETIONS = Object.freeze({
  [ROUTES.HOME]: Object.freeze(["card", "projects", "~"]),
  [ROUTES.CARD]: Object.freeze(["../projects", "..", "~/projects", "~"]),
  [ROUTES.PROJECTS]: Object.freeze(["../card", "..", "~/card", "~"]),
});

const DEFAULT_SUGGESTIONS = Object.freeze({
  [ROUTES.HOME]: "cd card",
  [ROUTES.CARD]: "cd ../projects",
  [ROUTES.PROJECTS]: "cd ../card",
});

/** Resolve a POSIX-like cd path relative to currentRoute, or null if invalid. */
export function resolveRoute(rawArg, currentRoute = ROUTES.HOME) {
  const arg = (rawArg || "").trim().toLowerCase().replace(/\/+$/, "");

  if (!arg || arg === "~" || arg === "home") return ROUTES.HOME;
  if (arg === ".") return ROUTE_SET.has(currentRoute) ? currentRoute : ROUTES.HOME;
  if (arg === "..") return ROUTES.HOME;

  if (arg.startsWith("~/")) {
    return ROUTE_ALIASES[arg.slice(2)] ?? null;
  }

  if (currentRoute !== ROUTES.HOME && arg.startsWith("../")) {
    return ROUTE_ALIASES[arg.slice(3)] ?? null;
  }

  if (currentRoute === ROUTES.HOME) {
    const sub = arg.startsWith("./") ? arg.slice(2) : arg;
    return ROUTE_ALIASES[sub] ?? null;
  }

  return null;
}

function parseCd(parts, currentRoute) {
  const rawTarget = parts[1];
  const route = resolveRoute(rawTarget, currentRoute);
  if (route) {
    return { type: "cd", route, output: [`→ ${ROUTE_LABELS[route]}`] };
  }

  const normalized = (rawTarget || "").trim().toLowerCase().replace(/\/+$/, "");
  const siblingTarget = ROUTE_ALIASES[normalized];
  if (siblingTarget && currentRoute !== ROUTES.HOME && siblingTarget !== currentRoute) {
    return {
      type: "error",
      output: [`cd: ${siblingTarget}: 不存在（同级请用 cd ../${siblingTarget}）`],
    };
  }

  const hint = CD_HINTS[currentRoute] || CD_HINTS[ROUTES.HOME];
  return {
    type: "error",
    output: [`cd: ${rawTarget}: 不存在（${hint}）`],
  };
}

function parseLs(currentRoute, projects) {
  if (currentRoute === ROUTES.PROJECTS) {
    const names = projects.map((p) => `${p.name}/`).join("   ");
    return { type: "ls", output: [names || "(empty)"] };
  }
  if (currentRoute === ROUTES.CARD) {
    return { type: "ls", output: ["bio.txt   links/   portrait.ansi"] };
  }
  return { type: "ls", output: ["card/   projects/"] };
}

function parseNew(parts, currentRoute) {
  if (!parts[1]) {
    if (currentRoute === ROUTES.CARD) return { type: "new", route: ROUTES.PROJECTS };
    if (currentRoute === ROUTES.PROJECTS) return { type: "new", route: ROUTES.CARD };
    return { type: "new", route: ROUTES.HOME };
  }
  const route = resolveRoute(parts[1], ROUTES.HOME) || resolveRoute(parts[1], currentRoute);
  if (!route) {
    return {
      type: "error",
      output: [`new: ${parts[1]}: 无效目标（card | projects | ~）`],
    };
  }
  return { type: "new", route };
}

function parseOpen(parts, arg, projects) {
  if (!arg) {
    return {
      type: "error",
      output: [`open: 缺少目标（${OPEN_TARGETS.join(" | ")} | <项目>）`],
    };
  }
  if (OPEN_TARGETS.includes(arg)) {
    return { type: "open", target: arg, output: [`# open → ${arg}`] };
  }
  const project = findProject(arg, projects);
  if (project) {
    return { type: "open-project", project, output: [`# open → ${project.name}`] };
  }
  return {
    type: "error",
    output: [`open: ${parts[1]}: 未找到`],
  };
}

function parseTheme(arg) {
  if (!arg) return { type: "theme", choice: "cycle" };
  if (THEME_CHOICES.includes(arg)) {
    return { type: "theme", choice: arg, output: [`# theme → ${arg}`] };
  }
  return { type: "error", output: ["theme: 参数无效（night | day | auto）"] };
}

function parseFx(arg) {
  if (!arg) return { type: "fx", state: "toggle" };
  if (FX_CHOICES.includes(arg)) {
    return { type: "fx", state: arg, output: [`# fx → ${arg}`] };
  }
  return { type: "error", output: ["fx: 参数无效（on | off）"] };
}

/** Parse a single terminal command line into a structured action. */
export function parseCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) return { type: "noop" };

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts[1] ? parts[1].toLowerCase() : "";

  switch (cmd) {
    case "cd":
      return parseCd(parts, currentRoute);
    case "ls":
      return parseLs(currentRoute, projects);
    case "new":
      return parseNew(parts, currentRoute);
    case "quit":
    case "exit":
    case "q":
      return { type: "quit" };
    case "open":
      return parseOpen(parts, arg, projects);
    case "theme":
      return parseTheme(arg);
    case "fx":
      return parseFx(arg);
    case "shake":
      return { type: "shake" };
    case "help":
    case "?":
      return { type: "help", output: [...HELP_LINES] };
    case "clear":
    case "cls":
      return { type: "clear" };
    default:
      return {
        type: "error",
        output: [`zsh: 未找到命令 ${parts[0]}（help 查看全部）`],
      };
  }
}

function getArgCandidates(cmd, currentRoute, projects) {
  switch (cmd) {
    case "cd":
      return CD_COMPLETIONS[currentRoute] || CD_COMPLETIONS[ROUTES.HOME];
    case "new":
      return [ROUTES.CARD, ROUTES.PROJECTS, "~"];
    case "open":
      return [...OPEN_TARGETS, ...projects.map((p) => p.id)];
    case "theme":
      return THEME_CHOICES;
    case "fx":
      return FX_CHOICES;
    default:
      return [];
  }
}

/** Tab-complete a partial command or its first argument. */
export function completeCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const input = rawInput || "";
  const leadingSpaces = input.match(/^(\s*)/)[1];
  const trimmedStart = input.slice(leadingSpaces.length);
  if (!trimmedStart) return input;

  if (!/\s/.test(trimmedStart)) {
    const lower = trimmedStart.toLowerCase();
    const match = COMMAND_NAMES.find((name) => name.startsWith(lower) && name !== lower);
    if (!match) return input;
    const suffix = COMMANDS_REQUIRING_ARG.has(match) ? " " : "";
    return `${leadingSpaces}${match}${suffix}`;
  }

  const tokens = trimmedStart.split(/\s+/);
  if (tokens.length > 2) return input;

  const cmd = tokens[0].toLowerCase();
  const partialArg = (tokens[1] || "").toLowerCase();
  const candidates = getArgCandidates(cmd, currentRoute, projects);
  if (candidates.length === 0) return input;

  const match = candidates.find((item) => item.startsWith(partialArg));
  if (!match) return input;
  return `${leadingSpaces}${cmd} ${match}`;
}

/** Return the zsh/fish-style inline ghost suggestion suffix for the current input. */
export function suggestCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const input = rawInput || "";
  if (!input) {
    return DEFAULT_SUGGESTIONS[currentRoute] || DEFAULT_SUGGESTIONS[ROUTES.HOME];
  }
  const completed = completeCommand(input, { currentRoute, projects });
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
