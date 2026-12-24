/* Background music controller: defaults to off, persists preference, and resumes on gesture if blocked. */

import {
  EVENTS,
  MUSIC_STATES,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
} from "./config.js";

const DEFAULT_VOLUME = 0.35;

export function normalizeMusicState(value) {
  return value === MUSIC_STATES.ON ? MUSIC_STATES.ON : MUSIC_STATES.OFF;
}

export function createMusicController({
  doc = typeof document !== "undefined" ? document : null,
  win = typeof window !== "undefined" ? window : null,
  audio = doc?.querySelector("[data-bgm]") ?? null,
  storage = undefined,
  volume = DEFAULT_VOLUME,
} = {}) {
  let state = normalizeMusicState(readStorage(STORAGE_KEYS.MUSIC, storage));
  let isPlaying = false;
  let pendingGesture = false;

  if (audio) {
    audio.volume = volume;
    audio.loop = true;
  }

  const emitChange = () => {
    win?.dispatchEvent(
      new CustomEvent(EVENTS.MUSIC_CHANGE, { detail: { music: state, playing: isPlaying } }),
    );
  };

  const clearGestureListeners = () => {
    if (!pendingGesture || !doc) return;
    pendingGesture = false;
    doc.removeEventListener("pointerdown", handleFirstGesture, true);
    doc.removeEventListener("keydown", handleFirstGesture, true);
  };

  const attemptPlay = () => {
    if (!audio?.play) return;
    let result;
    try {
      result = audio.play();
    } catch {
      isPlaying = false;
      return;
    }
    if (result && typeof result.then === "function") {
      result.then(
        () => {
          if (state !== MUSIC_STATES.ON) {
            audio.pause?.();
            return;
          }
          clearGestureListeners();
          isPlaying = true;
          emitChange();
        },
        () => {
          isPlaying = false;
          armGestureRetry();
        },
      );
    } else {
      clearGestureListeners();
      isPlaying = true;
      emitChange();
    }
  };

  const handleFirstGesture = () => {
    clearGestureListeners();
    if (state === MUSIC_STATES.ON && !isPlaying) {
      attemptPlay();
    }
  };

  const armGestureRetry = () => {
    if (pendingGesture || !doc || state !== MUSIC_STATES.ON) return;
    pendingGesture = true;
    doc.addEventListener("pointerdown", handleFirstGesture, { capture: true, passive: true });
    doc.addEventListener("keydown", handleFirstGesture, { capture: true, passive: true });
  };

  const setState = (next, { persist = true } = {}) => {
    state = normalizeMusicState(next);
    if (persist) writeStorage(STORAGE_KEYS.MUSIC, state, storage);

    if (state === MUSIC_STATES.ON) {
      attemptPlay();
    } else {
      clearGestureListeners();
      audio?.pause?.();
      isPlaying = false;
      emitChange();
    }
  };

  const toggle = () => {
    setState(isPlaying ? MUSIC_STATES.OFF : MUSIC_STATES.ON);
  };

  const handlePlay = () => {
    isPlaying = true;
  };

  const handlePause = () => {
    isPlaying = false;
  };

  const handleStorage = (event) => {
    if (event.key !== null && event.key !== STORAGE_KEYS.MUSIC) return;
    const raw = event.key === null ? readStorage(STORAGE_KEYS.MUSIC, storage) : event.newValue;
    const synced = normalizeMusicState(raw);
    if (synced !== state) setState(synced, { persist: false });
  };

  audio?.addEventListener?.("play", handlePlay);
  audio?.addEventListener?.("pause", handlePause);
  win?.addEventListener("storage", handleStorage);

  if (state === MUSIC_STATES.ON) {
    attemptPlay();
  }

  return {
    getState: () => state,
    isPlaying: () => isPlaying,
    setState,
    toggle,
    destroy: () => {
      clearGestureListeners();
      audio?.removeEventListener?.("play", handlePlay);
      audio?.removeEventListener?.("pause", handlePause);
      win?.removeEventListener("storage", handleStorage);
    },
  };
}
