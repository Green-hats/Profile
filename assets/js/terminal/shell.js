/* Pure terminal shell parser, Tab autocomplete, and inline ghost suggestions.
   DOM-free so it can be unit tested directly under Node. */

import { FX_STATES, MUSIC_STATES, THEME_ORDER } from "../core/config.js";
import { LINK_IDS } from "../data/links.js";
import { PROJECTS, findProject } from "../data/projects.js";
import {
  ROUTE_LABELS,
  ROUTES,
  getPromptHint,
  getQuickCommands,
  getRouteMeta,
  resolveRoute,
  resolveRouteAlias,
} from "./routes.js";

export { getPromptHint, getQuickCommands, resolveRoute, ROUTE_LABELS, ROUTES };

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
  "music",
  "shake",
  "help",
  "clear",
]);

const COMMANDS_REQUIRING_ARG = new Set(["cd", "open", "theme", "fx", "music"]);

export const OPEN_TARGETS = LINK_IDS;
export const THEME_CHOICES = THEME_ORDER;
export const FX_CHOICES = Object.freeze([FX_STATES.ON, FX_STATES.OFF]);
export const MUSIC_CHOICES = Object.freeze([MUSIC_STATES.ON, MUSIC_STATES.OFF]);

export const HELP_LINES = Object.freeze([
  "# cd <目录>      切换目录  |  cd .. / ~ 返回主目录",
  "# ls             列出内容  |  open <目标> 打开链接",
  "# new [目录]     新开窗口  |  quit / exit 关闭窗口",
  "# theme <模式>   切换主题  |  fx <on|off> 开关雪景",
  "# music <on|off> 开关音乐  |  shake 抖落积雪",
  "# clear / Ctrl+L 清屏      |  Tab / → 幽灵补全",
  "# ↑↓             浏览命令历史",
]);

function parseCd(parts, currentRoute) {
  const rawTarget = parts[1];
  const route = resolveRoute(rawTarget, currentRoute);
  if (route) {
    return { type: "cd", route, output: [`→ ${ROUTE_LABELS[route]}`] };
  }

  const siblingTarget = resolveRouteAlias(rawTarget);
  if (siblingTarget && currentRoute !== ROUTES.HOME && siblingTarget !== currentRoute) {
    return {
      type: "error",
      output: [`cd: ${siblingTarget}: 不存在（同级请用 cd ../${siblingTarget}）`],
    };
  }

  return {
    type: "error",
    output: [`cd: ${rawTarget}: 不存在（${getRouteMeta(currentRoute).cdHint}）`],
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
  if (currentRoute === ROUTES.DOLL) {
    return { type: "ls", output: ["xmas_highpoly.obj   xmas_highpoly.mtl"] };
  }
  return { type: "ls", output: ["card/   projects/   doll/"] };
}

function parseNew(parts, currentRoute) {
  if (!parts[1]) {
    return { type: "new", route: getRouteMeta(currentRoute).defaultNewRoute };
  }
  const route = resolveRoute(parts[1], ROUTES.HOME) || resolveRoute(parts[1], currentRoute);
  if (!route) {
    return {
      type: "error",
      output: [`new: ${parts[1]}: 无效目标（card | projects | doll | ~）`],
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

function parseMusic(arg) {
  if (!arg) return { type: "music", state: "toggle" };
  if (MUSIC_CHOICES.includes(arg)) {
    return { type: "music", state: arg, output: [`# music → ${arg}`] };
  }
  return { type: "error", output: ["music: 参数无效（on | off）"] };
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
    case "music":
      return parseMusic(arg);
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
      return getRouteMeta(currentRoute).cdCompletions;
    case "new":
      return [ROUTES.CARD, ROUTES.PROJECTS, ROUTES.DOLL, "~"];
    case "open":
      return [...OPEN_TARGETS, ...projects.map((p) => p.id)];
    case "theme":
      return THEME_CHOICES;
    case "fx":
      return FX_CHOICES;
    case "music":
      return MUSIC_CHOICES;
    default:
      return [];
  }
}

/** Tab-complete a partial command or its first argument while preserving spacing. */
export function completeCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const input = rawInput || "";
  if (!input.trim()) return input;

  const singleToken = input.match(/^(\s*)(\S+)$/);
  if (singleToken) {
    const [, leading, rawCmd] = singleToken;
    const lower = rawCmd.toLowerCase();
    const match = COMMAND_NAMES.find((name) => name.startsWith(lower) && name !== lower);
    if (!match) return input;
    const suffix = COMMANDS_REQUIRING_ARG.has(match) ? " " : "";
    return `${leading}${match}${suffix}`;
  }

  const twoTokens = input.match(/^(\s*)(\S+)(\s+)(\S*)$/);
  if (!twoTokens) return input;

  const [, leading, rawCmd, sep, rawArg] = twoTokens;
  const cmd = rawCmd.toLowerCase();
  const partialArg = rawArg.toLowerCase();
  const candidates = getArgCandidates(cmd, currentRoute, projects);
  if (candidates.length === 0) return input;

  const match = candidates.find((item) => item.toLowerCase().startsWith(partialArg));
  if (!match) return input;
  return `${leading}${cmd}${sep}${match}`;
}

/** Return the zsh/fish-style inline ghost suggestion suffix for the current input. */
export function suggestCommand(rawInput, { currentRoute = ROUTES.HOME, projects = PROJECTS } = {}) {
  const input = rawInput || "";
  if (!input) {
    return getRouteMeta(currentRoute).defaultSuggestion;
  }
  const completed = completeCommand(input, { currentRoute, projects });
  if (completed.length > input.length && completed.toLowerCase().startsWith(input.toLowerCase())) {
    return completed.slice(input.length);
  }
  return "";
}
