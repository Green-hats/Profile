/* Theme state controller: AUTO / DAY / NIGHT with OS and cross-tab sync. */

import {
  DEFAULT_THEME,
  MEDIA,
  STORAGE_KEYS,
  THEME_COLORS,
  THEME_ORDER,
  readStorage,
  writeStorage,
} from "./config.js";

export function isValidThemeChoice(value) {
  return THEME_ORDER.includes(value);
}

export function resolveTheme(choice, prefersLight) {
  if (choice === "auto") return prefersLight ? "day" : "night";
  return choice === "day" ? "day" : "night";
}

export function nextThemeChoice(current) {
  const index = THEME_ORDER.indexOf(current);
  return THEME_ORDER[(index + 1) % THEME_ORDER.length];
}

export function createThemeController({
  root = document.documentElement,
  buttons = [...document.querySelectorAll("[data-theme-choice]")],
  meta = document.querySelector('meta[name="theme-color"]'),
  media = window.matchMedia(MEDIA.LIGHT_SCHEME),
  win = window,
  storage = undefined,
} = {}) {
  const saved = readStorage(STORAGE_KEYS.THEME, storage);
  let choice = isValidThemeChoice(saved) ? saved : DEFAULT_THEME;

  const apply = () => {
    const resolved = resolveTheme(choice, Boolean(media?.matches));
    root.dataset.theme = resolved;
    if (meta) meta.content = THEME_COLORS[resolved];
    for (const btn of buttons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === choice));
    }
  };

  const setChoice = (next, { persist = true } = {}) => {
    if (!isValidThemeChoice(next)) return;
    choice = next;
    if (persist) writeStorage(STORAGE_KEYS.THEME, choice, storage);
    apply();
  };

  const cycle = () => setChoice(nextThemeChoice(choice));

  const buttonHandlers = buttons.map((btn) => {
    const handler = () => setChoice(btn.dataset.themeChoice);
    btn.addEventListener("click", handler);
    return [btn, handler];
  });

  const handleMediaChange = () => {
    if (choice === "auto") apply();
  };
  media?.addEventListener?.("change", handleMediaChange);

  const handleStorage = (event) => {
    if (event.key !== STORAGE_KEYS.THEME) return;
    const synced = isValidThemeChoice(event.newValue) ? event.newValue : DEFAULT_THEME;
    if (synced !== choice) setChoice(synced, { persist: false });
  };
  win.addEventListener("storage", handleStorage);

  apply();

  return {
    getChoice: () => choice,
    setChoice,
    cycle,
    destroy: () => {
      for (const [btn, handler] of buttonHandlers) {
        btn.removeEventListener("click", handler);
      }
      media?.removeEventListener?.("change", handleMediaChange);
      win.removeEventListener("storage", handleStorage);
    },
  };
}
