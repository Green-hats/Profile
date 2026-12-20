/* Declarative virtual-FS route registry, POSIX path resolver, and route metadata. */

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

export const ROUTE_META = Object.freeze({
  [ROUTES.HOME]: Object.freeze({
    label: "~",
    cdHint: "card | projects",
    cdCompletions: Object.freeze(["card", "projects", "~"]),
    defaultSuggestion: "cd card",
    defaultNewRoute: ROUTES.HOME,
    quickCommands: Object.freeze(["cd card", "cd projects", "shake", "help"]),
    promptHint: () => "# cd card 名片  |  cd projects 项目  |  new 新窗口  |  quit 退出",
  }),
  [ROUTES.CARD]: Object.freeze({
    label: "~/card",
    cdHint: "../projects | .. | ~",
    cdCompletions: Object.freeze(["../projects", "..", "~/projects", "~"]),
    defaultSuggestion: "cd ../projects",
    defaultNewRoute: ROUTES.PROJECTS,
    quickCommands: Object.freeze(["cd ../projects", "cd ..", "shake", "clear"]),
    promptHint: ({ windowCount = 1 } = {}) =>
      windowCount > 1
        ? "# cd ../projects 项目  |  cd .. 返回  |  new 新窗口  |  quit / Ctrl+D 关闭"
        : "# cd ../projects 项目  |  cd .. 返回  |  new 新窗口  |  quit 退出",
  }),
  [ROUTES.PROJECTS]: Object.freeze({
    label: "~/projects",
    cdHint: "../card | .. | ~",
    cdCompletions: Object.freeze(["../card", "..", "~/card", "~"]),
    defaultSuggestion: "cd ../card",
    defaultNewRoute: ROUTES.CARD,
    quickCommands: Object.freeze(["cd ../card", "cd ..", "shake", "clear"]),
    promptHint: () => "# cd ../card 名片  |  cd .. 返回  |  open <项目> 打开  |  quit 退出",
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
