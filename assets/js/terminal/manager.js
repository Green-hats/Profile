/* Ghostty multi-window lifecycle, focus stacking, cascade placement, and respawn manager. */

import { EVENTS, MEDIA } from "../core/config.js";
import { clampWindowPosition } from "./drag.js";
import { ROUTES } from "./routes.js";
import { createTerminalWindow } from "./window.js";

export const MAX_WINDOWS = 3;
const CASCADE_X = 34;
const CASCADE_Y = 26;
const CASCADE_COLLISION_PX = 8;

/** Pick the first unoccupied cascade slot so closing & reopening windows never stacks identically. */
export function findCascadePosition(existingPositions, maxWindows = MAX_WINDOWS) {
  for (let slot = 0; slot < maxWindows; slot++) {
    const candidateX = slot * CASCADE_X;
    const candidateY = slot * CASCADE_Y;
    const occupied = existingPositions.some(
      (pos) =>
        Math.abs(pos.x - candidateX) < CASCADE_COLLISION_PX &&
        Math.abs(pos.y - candidateY) < CASCADE_COLLISION_PX,
    );
    if (!occupied) {
      return { x: candidateX, y: candidateY };
    }
  }
  const fallback = existingPositions.length % maxWindows;
  return { x: fallback * CASCADE_X, y: fallback * CASCADE_Y };
}

export function createWindowManager({
  stage = document.querySelector(".stage"),
  theme,
  fx,
  music,
  win = window,
  doc = document,
} = {}) {
  const initialTerm = stage?.querySelector("[data-term-window]");
  const cardTemplate = stage?.querySelector("[data-card-template]");
  const exitedEl = stage?.querySelector("[data-term-exited]");
  const respawnBtn = stage?.querySelector("[data-term-respawn]");

  if (!stage || !initialTerm) {
    return {
      focusActiveInput: () => false,
      isExited: () => false,
      respawn: () => {},
      destroy: () => {},
    };
  }

  // Snapshot pristine markup before mounting listeners so `new` / respawn clone cleanly.
  const templateEl = initialTerm.cloneNode(true);
  const mobileMq = win.matchMedia(MEDIA.MOBILE);
  const windows = new Map();
  let nextId = 1;
  let topZ = 10;
  let activeId = null;

  const isMobile = () => Boolean(mobileMq?.matches);

  const syncStageState = () => {
    const count = windows.size;
    stage.classList.toggle("is-multi", count > 1);
    if (exitedEl) exitedEl.hidden = count > 0;
  };

  const focusWindow = (termWin, { focusInput = false } = {}) => {
    if (!termWin || !windows.has(termWin.id)) return;
    activeId = termWin.id;
    topZ += 1;
    termWin.setZ(topZ);
    for (const item of windows.values()) {
      item.setFocused(item.id === termWin.id);
    }
    if (focusInput && !isMobile()) {
      termWin.focusInput();
    }
  };

  const closeWindow = (termWin) => {
    if (!termWin || !windows.has(termWin.id)) return;
    termWin.destroy();
    windows.delete(termWin.id);
    win.dispatchEvent(new CustomEvent(EVENTS.TERM_CLOSE, { detail: { element: termWin.el } }));
    termWin.el.remove();

    if (windows.size > 0) {
      let top = null;
      for (const item of windows.values()) {
        if (!top || item.getZ() > top.getZ()) top = item;
      }
      if (top) focusWindow(top, { focusInput: true });
    } else {
      activeId = null;
    }
    syncStageState();
  };

  const mountWindow = (el, { route = ROUTES.HOME, cascade = false, isInitial = false } = {}) => {
    const id = nextId++;
    const rawPos = cascade
      ? findCascadePosition([...windows.values()].map((item) => item.getPosition()), MAX_WINDOWS)
      : { x: 0, y: 0 };
    const initialPosition = clampWindowPosition(
      rawPos.x,
      rawPos.y,
      win.innerWidth || 1280,
      win.innerHeight || 800,
    );

    const termWin = createTerminalWindow({
      id,
      el,
      route,
      initialPosition,
      initialZ: topZ,
      cardTemplate,
      maxWindows: MAX_WINDOWS,
      isMobile,
      getWindowCount: () => (windows.has(id) ? windows.size : windows.size + 1),
      theme,
      fx,
      music,
      onFocus: ({ focusInput }) => focusWindow(termWin, { focusInput }),
      onRequestSpawn: (targetRoute) => {
        if (windows.size >= MAX_WINDOWS) return false;
        return Boolean(spawnWindow({ route: targetRoute, cascade: true }));
      },
      onRequestClose: () => closeWindow(termWin),
      win,
      doc,
    });

    windows.set(id, termWin);
    focusWindow(termWin, { focusInput: true });
    syncStageState();

    if (!isInitial) {
      win.dispatchEvent(new CustomEvent(EVENTS.TERM_OPEN, { detail: { element: el } }));
    }

    return termWin;
  };

  const spawnWindow = ({ route = ROUTES.HOME, cascade = false } = {}) => {
    const clone = templateEl.cloneNode(true);
    stage.append(clone);
    return mountWindow(clone, { route, cascade, isInitial: false });
  };

  const handleResize = () => {
    if (isMobile()) return;
    for (const item of windows.values()) {
      item.clampToViewport();
    }
  };
  win.addEventListener("resize", handleResize);

  const respawn = () => {
    if (windows.size > 0) return;
    spawnWindow({ route: ROUTES.HOME, cascade: false });
  };
  respawnBtn?.addEventListener("click", respawn);

  mountWindow(initialTerm, { route: ROUTES.HOME, cascade: false, isInitial: true });

  const getActiveWindow = () => (activeId ? windows.get(activeId) : null);

  return {
    focusActiveInput() {
      const active = getActiveWindow();
      if (!active) return false;
      active.focusInput();
      return true;
    },
    isExited: () => windows.size === 0,
    getWindowCount: () => windows.size,
    respawn,
    destroy() {
      win.removeEventListener("resize", handleResize);
      respawnBtn?.removeEventListener("click", respawn);
      for (const item of [...windows.values()]) {
        item.destroy();
      }
      windows.clear();
      activeId = null;
    },
  };
}
