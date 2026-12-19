/* Shared configuration constants and safe browser storage helpers. */

export const STORAGE_KEYS = Object.freeze({
  THEME: "ghats-theme",
  FX: "ghats-fx",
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

export const EVENTS = Object.freeze({
  FX_CHANGE: "ghats:fx",
  TERM_OPEN: "ghats:term-open",
  TERM_CLOSE: "ghats:term-close",
});

export const MEDIA = Object.freeze({
  LIGHT_SCHEME: "(prefers-color-scheme: light)",
  REDUCED_MOTION: "(prefers-reduced-motion: reduce)",
});

export function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Storage unavailable: preference remains active for current session only. */
  }
}
