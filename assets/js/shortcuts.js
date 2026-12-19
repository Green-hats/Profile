/* Quiet terminal keyboard shortcuts:
   1-4 open links, T cycles theme, F toggles FX,
   / or : focuses command input, Enter respawns if exited. */

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const ACTIVE_FLASH_MS = 180;

export function isEditableTarget(target) {
  if (!target) return false;
  return EDITABLE_TAGS.has(target.tagName) || Boolean(target.isContentEditable);
}

export function initShortcuts({
  onCycleTheme,
  onToggleFx,
  onFocusCommand,
  onRespawn,
  isExited,
  onNavigateProject,
  links = [...document.querySelectorAll("[data-hotkey]")],
  doc = document,
  win = window,
} = {}) {
  const hotkeys = new Map();
  for (const link of links) {
    const key = link.dataset?.hotkey?.toLowerCase();
    if (key) hotkeys.set(key, link);
  }

  const activeTimers = new WeakMap();

  const flashLink = (link) => {
    const prevTimer = activeTimers.get(link);
    if (prevTimer) win.clearTimeout(prevTimer);
    link.classList.add("is-active");
    const timer = win.setTimeout(() => {
      link.classList.remove("is-active");
      activeTimers.delete(link);
    }, ACTIVE_FLASH_MS);
    activeTimers.set(link, timer);
  };

  const handleKeydown = (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    if (event.key === "Enter" && isExited?.()) {
      event.preventDefault();
      onRespawn?.();
      return;
    }

    if (event.key === "/" || event.key === ":") {
      if (onFocusCommand?.()) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "ArrowDown" || event.key === "j") {
      if (onNavigateProject?.(1)) {
        event.preventDefault();
        return;
      }
    }

    if (event.key === "ArrowUp" || event.key === "k") {
      if (onNavigateProject?.(-1)) {
        event.preventDefault();
        return;
      }
    }

    const key = event.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      onCycleTheme?.();
      return;
    }

    if (key === "f") {
      event.preventDefault();
      onToggleFx?.();
      return;
    }

    const link = hotkeys.get(key);
    if (link) {
      event.preventDefault();
      flashLink(link);
      win.open(link.href, "_blank", "noopener,noreferrer");
    }
  };

  doc.addEventListener("keydown", handleKeydown);

  return {
    destroy: () => {
      doc.removeEventListener("keydown", handleKeydown);
      for (const link of hotkeys.values()) {
        const timer = activeTimers.get(link);
        if (timer) win.clearTimeout(timer);
        link.classList.remove("is-active");
      }
    },
  };
}
