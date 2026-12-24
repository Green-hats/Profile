/* Pure terminal command execution dispatcher.
   Maps parsed shell actions to window and application controller operations. */

import { FX_STATES, MUSIC_STATES } from "../core/config.js";
import { LINKS_BY_ID } from "../data/links.js";
import { PROJECTS } from "../data/projects.js";
import { ROUTE_LABELS, ROUTES } from "./routes.js";
import { parseCommand } from "./shell.js";

export function dispatchCommand(
  rawCommand,
  {
    currentRoute = ROUTES.HOME,
    projects = PROJECTS,
    maxWindows = 3,
    windowCount = 1,
    isMobile = false,
    theme = null,
    fx = null,
    music = null,
    onRecordHistory = () => {},
    onEcho = () => {},
    onClear = () => {},
    onNavigate = () => {},
    onSpawn = () => false,
    onClose = () => {},
    onOpenUrl = () => {},
    onShake = () => {},
    onPrint = () => {},
  } = {},
) {
  const cwdLabel = ROUTE_LABELS[currentRoute] || ROUTE_LABELS[ROUTES.HOME];
  const trimmed = (rawCommand || "").trim();

  if (!trimmed) {
    onEcho(cwdLabel, "");
    return { type: "noop" };
  }

  onRecordHistory(trimmed);
  const parsed = parseCommand(trimmed, { currentRoute, projects });

  if (parsed.type === "noop") return parsed;

  if (parsed.type === "clear") {
    onClear();
    return parsed;
  }

  // Directory change resets the visible buffer (chpwd-style) so the new view starts cleanly at top.
  if (parsed.type === "cd") {
    onNavigate(parsed.route, cwdLabel, trimmed);
    return parsed;
  }

  if (parsed.type === "new" && isMobile) {
    onNavigate(parsed.route, cwdLabel, trimmed);
    return parsed;
  }

  onEcho(cwdLabel, trimmed);

  switch (parsed.type) {
    case "error":
      onPrint(parsed.output, { isError: true });
      break;

    case "help":
    case "ls":
      onPrint(parsed.output);
      break;

    case "new":
      if (windowCount >= maxWindows) {
        onPrint([`new: 已达上限（最多 ${maxWindows} 个窗口，quit 关闭）`], { isError: true });
      } else if (onSpawn(parsed.route)) {
        onPrint([`# new → ${ROUTE_LABELS[parsed.route]}（拖拽标题栏可移动）`], { isHint: true });
      }
      break;

    case "quit":
      onClose();
      break;

    case "open": {
      const link = LINKS_BY_ID[parsed.target];
      if (link) {
        onOpenUrl(link.url);
        onPrint(parsed.output, { isHint: true });
      }
      break;
    }

    case "open-project": {
      const url = parsed.project.demo || parsed.project.repo;
      if (url) {
        onOpenUrl(url);
        onPrint(parsed.output, { isHint: true });
      }
      break;
    }

    case "theme":
      if (parsed.choice === "cycle") {
        theme?.cycle?.();
        onPrint([`# theme → ${theme?.getChoice?.() || "next"}`], { isHint: true });
      } else {
        theme?.setChoice?.(parsed.choice);
        onPrint(parsed.output, { isHint: true });
      }
      break;

    case "fx":
      if (parsed.state === "toggle") {
        fx?.toggle?.();
        onPrint([`# fx → ${fx?.getState?.() || "toggle"}`], { isHint: true });
      } else {
        fx?.setState?.(parsed.state === "off" ? FX_STATES.OFF : FX_STATES.ON);
        onPrint(parsed.output, { isHint: true });
      }
      break;

    case "music":
      if (parsed.state === "toggle") {
        music?.toggle?.();
        onPrint([`# music → ${music?.getState?.() || "toggle"}`], { isHint: true });
      } else {
        music?.setState?.(parsed.state === "off" ? MUSIC_STATES.OFF : MUSIC_STATES.ON);
        onPrint(parsed.output, { isHint: true });
      }
      break;

    case "shake":
      onShake();
      break;
  }

  return parsed;
}
