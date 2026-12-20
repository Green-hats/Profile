/* Seasonal & motion FX toggle controller with event dispatch and cross-tab sync. */

import {
  EVENTS,
  FX_STATES,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
} from "./config.js";

export function normalizeFxState(value) {
  return value === FX_STATES.OFF ? FX_STATES.OFF : FX_STATES.ON;
}

export function createFxController({
  doc = typeof document !== "undefined" ? document : null,
  win = typeof window !== "undefined" ? window : null,
  root = doc?.documentElement,
  button = doc?.querySelector("[data-fx-toggle]") ?? null,
  storage = undefined,
} = {}) {
  let state = normalizeFxState(readStorage(STORAGE_KEYS.FX, storage));

  const apply = (notify = false) => {
    if (root) root.dataset.fx = state;
    if (button) button.setAttribute("aria-pressed", String(state === FX_STATES.ON));
    if (notify && win) {
      win.dispatchEvent(new CustomEvent(EVENTS.FX_CHANGE, { detail: { fx: state } }));
    }
  };

  const setState = (next, { persist = true, notify = true } = {}) => {
    const normalized = normalizeFxState(next);
    const changed = normalized !== state;
    state = normalized;
    if (persist) writeStorage(STORAGE_KEYS.FX, state, storage);
    apply(notify && changed);
  };

  const toggle = () => {
    setState(state === FX_STATES.ON ? FX_STATES.OFF : FX_STATES.ON);
  };

  if (button) button.addEventListener("click", toggle);

  const handleStorage = (event) => {
    if (event.key !== null && event.key !== STORAGE_KEYS.FX) return;
    const raw = event.key === null ? readStorage(STORAGE_KEYS.FX, storage) : event.newValue;
    const synced = normalizeFxState(raw);
    if (synced !== state) setState(synced, { persist: false, notify: true });
  };
  win?.addEventListener("storage", handleStorage);

  apply(false);

  return {
    getState: () => state,
    setState,
    toggle,
    destroy: () => {
      if (button) button.removeEventListener("click", toggle);
      win?.removeEventListener("storage", handleStorage);
    },
  };
}
