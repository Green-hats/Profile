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
  root = document.documentElement,
  button = document.querySelector("[data-fx-toggle]"),
  win = window,
  storage = undefined,
} = {}) {
  let state = normalizeFxState(readStorage(STORAGE_KEYS.FX, storage));

  const apply = (notify = false) => {
    root.dataset.fx = state;
    if (button) button.setAttribute("aria-pressed", String(state === FX_STATES.ON));
    if (notify) {
      win.dispatchEvent(new CustomEvent(EVENTS.FX_CHANGE, { detail: { fx: state } }));
    }
  };

  const setState = (next, { persist = true, notify = true } = {}) => {
    const normalized = normalizeFxState(next);
    state = normalized;
    if (persist) writeStorage(STORAGE_KEYS.FX, state, storage);
    apply(notify);
  };

  const toggle = () => {
    setState(state === FX_STATES.ON ? FX_STATES.OFF : FX_STATES.ON);
  };

  if (button) button.addEventListener("click", toggle);

  const handleStorage = (event) => {
    if (event.key !== STORAGE_KEYS.FX) return;
    const synced = normalizeFxState(event.newValue);
    if (synced !== state) setState(synced, { persist: false, notify: true });
  };
  win.addEventListener("storage", handleStorage);

  apply(false);

  return {
    getState: () => state,
    setState,
    toggle,
    destroy: () => {
      if (button) button.removeEventListener("click", toggle);
      win.removeEventListener("storage", handleStorage);
    },
  };
}
