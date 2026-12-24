/* Shared configuration constants, media queries, events, and safe storage helpers. */

export const STORAGE_KEYS = Object.freeze({
  THEME: "ghats-theme",
  FX: "ghats-fx",
  MUSIC: "ghats-music",
});

export const THEME_ORDER = Object.freeze(["night", "day", "auto"]);
export const DEFAULT_THEME = "night";

export const THEME_COLORS = Object.freeze({
  day: "#f2f4f7",
  night: "#090a0d",
});

export const FX_STATES = Object.freeze({
  ON: "on",
  OFF: "off",
});

export const MUSIC_STATES = Object.freeze({
  ON: "on",
  OFF: "off",
});

export const EVENTS = Object.freeze({
  FX_CHANGE: "ghats:fx",
  MUSIC_CHANGE: "ghats:music",
  TERM_OPEN: "ghats:term-open",
  TERM_CLOSE: "ghats:term-close",
  TERM_SHAKE: "ghats:term-shake",
});

export const MEDIA = Object.freeze({
  LIGHT_SCHEME: "(prefers-color-scheme: light)",
  REDUCED_MOTION: "(prefers-reduced-motion: reduce)",
  MOBILE: "(max-width: 820px)",
});

function getDefaultStorage() {
  return typeof window !== "undefined" ? window.localStorage : null;
}

export function readStorage(key, storage = getDefaultStorage()) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function writeStorage(key, value, storage = getDefaultStorage()) {
  try {
    storage?.setItem(key, value);
  } catch {
    /* Storage unavailable: preference remains active for current session only. */
  }
}
