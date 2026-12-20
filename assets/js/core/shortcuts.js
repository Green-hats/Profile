/* Quiet terminal keyboard shortcuts:
   1-4 open profile links (flashing rendered card button if visible),
   T cycles theme, F toggles FX, / or : focuses command input, Enter respawns if exited. */

import { LINKS_BY_HOTKEY } from "../data/links.js";
import { openExternalUrl } from "./dom.js";

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const ACTIVE_FLASH_MS = 180;

export function isEditableTarget(target) {
  if (!target) return false;
  const tag = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
  return EDITABLE_TAGS.has(tag) || Boolean(target.isContentEditable);
}

function isOtherInteractiveTarget(target) {
  if (!target?.closest) return false;
  const interactive = target.closest("a, button");
  return Boolean(interactive && !interactive.hasAttribute?.("data-term-respawn"));
}

function findHotkeyElement(key, doc) {
  if (!doc?.querySelector) return null;
  return (
    doc.querySelector(`.term.is-focused [data-hotkey="${key}"]`) ||
    doc.querySelector(`[data-hotkey="${key}"]`)
  );
}

export function initShortcuts({
  onCycleTheme,
  onToggleFx,
  onFocusCommand,
  onRespawn,
  isExited,
  linksByHotkey = LINKS_BY_HOTKEY,
  doc = document,
  win = window,
} = {}) {
  const activeTimers = new Map();

  const flashElement = (el) => {
    if (!el) return;
    const prevTimer = activeTimers.get(el);
    if (prevTimer) win.clearTimeout(prevTimer);
    el.classList.add("is-active");
    const timer = win.setTimeout(() => {
      el.classList.remove("is-active");
      activeTimers.delete(el);
    }, ACTIVE_FLASH_MS);
    activeTimers.set(el, timer);
  };

  const handleKeydown = (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      typeof event.key !== "string" ||
      !event.key ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    if (event.key === "Enter" && isExited?.()) {
      if (isOtherInteractiveTarget(event.target)) return;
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

    const link = linksByHotkey[key];
    if (link) {
      event.preventDefault();
      flashElement(findHotkeyElement(key, doc));
      openExternalUrl(link.url, win);
    }
  };

  doc.addEventListener("keydown", handleKeydown);

  return {
    destroy: () => {
      doc.removeEventListener("keydown", handleKeydown);
      for (const [el, timer] of activeTimers) {
        win.clearTimeout(timer);
        el.classList.remove("is-active");
      }
      activeTimers.clear();
    },
  };
}
