/* Core application entry point: theme, FX toggle, terminal windows, and shortcuts.
   Seasonal snowdrift stays decoupled in seasonal/snow.js for easy swap/removal. */

import { createFxController } from "./core/fx.js";
import { createMusicController } from "./core/music.js";
import { initShortcuts } from "./core/shortcuts.js";
import { createThemeController } from "./core/theme.js";
import { createWindowManager } from "./terminal/manager.js";

const theme = createThemeController();
const fx = createFxController();
const music = createMusicController();
const wm = createWindowManager({ theme, fx, music });

initShortcuts({
  onCycleTheme: () => theme.cycle(),
  onToggleFx: () => fx.toggle(),
  onFocusCommand: () => wm.focusActiveInput(),
  onRespawn: () => wm.respawn(),
  isExited: () => wm.isExited(),
});

document.documentElement.classList.remove("no-js");
