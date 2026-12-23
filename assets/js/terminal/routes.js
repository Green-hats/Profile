/* Declarative virtual-FS route registry, POSIX path resolver, and route metadata. */

export const ROUTES = Object.freeze({
  HOME: "home",
  CARD: "card",
  PROJECTS: "projects",
  DOLL: "doll",
});

const ROUTE_SET = new Set(Object.values(ROUTES));

const ROUTE_ALIASES = Object.freeze({
  card: ROUTES.CARD,
  now: ROUTES.CARD,
  projects: ROUTES.PROJECTS,
  project: ROUTES.PROJECTS,
  doll: ROUTES.DOLL,
  "3d": ROUTES.DOLL,
  model: ROUTES.DOLL,
});

export const ROUTE_META = Object.freeze({
  [ROUTES.HOME]: Object.freeze({
    label: "~",
    cdHint: "card | projects | doll",
    cdCompletions: Object.freeze(["card", "projects", "doll", "~"]),
    defaultSuggestion: "cd card",
    defaultNewRoute: ROUTES.HOME,
    quickCommands: Object.freeze(["cd card", "cd projects", "cd doll", "shake", "help"]),
    promptHint: () => "# cd card 名片  |  cd projects 项目  |  cd doll 3D 玩偶  |  new 新窗口",
  }),
  [ROUTES.CARD]: Object.freeze({
    label: "~/card",
    cdHint: "../projects | ../doll | .. | ~",
    cdCompletions: Object.freeze(["../projects", "../doll", "..", "~/projects", "~/doll", "~"]),
    defaultSuggestion: "cd ../projects",
    defaultNewRoute: ROUTES.PROJECTS,
    quickCommands: Object.freeze(["cd ../projects", "cd ../doll", "cd ..", "shake", "clear"]),
    promptHint: ({ windowCount = 1 } = {}) =>
      windowCount > 1
        ? "# cd ../projects 项目  |  cd ../doll 3D  |  cd .. 返回  |  quit / Ctrl+D 关闭"
        : "# cd ../projects 项目  |  cd ../doll 3D  |  cd .. 返回  |  quit 退出",
  }),
  [ROUTES.PROJECTS]: Object.freeze({
    label: "~/projects",
    cdHint: "../card | ../doll | .. | ~",
    cdCompletions: Object.freeze(["../card", "../doll", "..", "~/card", "~/doll", "~"]),
    defaultSuggestion: "cd ../card",
    defaultNewRoute: ROUTES.CARD,
    quickCommands: Object.freeze(["cd ../card", "cd ../doll", "cd ..", "shake", "clear"]),
    promptHint: () => "# cd ../card 名片  |  cd ../doll 3D  |  open <项目> 打开  |  quit 退出",
  }),
  [ROUTES.DOLL]: Object.freeze({
    label: "~/doll",
    cdHint: "../card | ../projects | .. | ~",
    cdCompletions: Object.freeze(["../card", "../projects", "..", "~/card", "~/projects", "~"]),
    defaultSuggestion: "cd ../card",
    defaultNewRoute: ROUTES.CARD,
    quickCommands: Object.freeze(["cd ../card", "cd ../projects", "cd ..", "clear"]),
    promptHint: () => "# 拖拽旋转 · 滚轮缩放 · 双击重置  |  cd .. 返回  |  quit 退出",
  }),
});

export const ROUTE_LABELS = Object.freeze(
  Object.fromEntries(Object.entries(ROUTE_META).map(([key, meta]) => [key, meta.label])),
);

export function getRouteMeta(route = ROUTES.HOME) {
  return ROUTE_META[route] || ROUTE_META[ROUTES.HOME];
}

export function normalizeRouteArg(rawArg) {
  return (rawArg || "").trim().toLowerCase().replace(/\/+$/, "");
}

export function resolveRouteAlias(rawArg) {
  return ROUTE_ALIASES[normalizeRouteArg(rawArg)] ?? null;
}

/** Resolve a POSIX-like cd path relative to currentRoute, or null if invalid. */
export function resolveRoute(rawArg, currentRoute = ROUTES.HOME) {
  const arg = normalizeRouteArg(rawArg);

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

/** Contextual one-tap terminal commands for mobile/touch quick-action dock. */
export function getQuickCommands(currentRoute = ROUTES.HOME) {
  return getRouteMeta(currentRoute).quickCommands;
}

/** Subtle ~/.zshrc-style comment hint with terse Chinese labels above the active prompt. */
export function getPromptHint({ currentRoute = ROUTES.HOME, windowCount = 1 } = {}) {
  return getRouteMeta(currentRoute).promptHint({ windowCount });
}
