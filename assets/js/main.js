/* Core application entry point: theme, FX toggle, terminal windows, and shortcuts.
   Seasonal snowdrift stays decoupled in snow.js for easy swap/removal. */

import { createFxController } from "./fx.js";
import { initShortcuts } from "./shortcuts.js";
import { createThemeController } from "./theme.js";
import { createWindowManager } from "./windows.js";

const theme = createThemeController();
const fx = createFxController();
const wm = createWindowManager({ theme, fx });

initShortcuts({
  onCycleTheme: () => theme.cycle(),
  onToggleFx: () => fx.toggle(),
  onFocusCommand: () => wm.focusActiveInput(),
  onRespawn: () => wm.respawn(),
  isExited: () => wm.isExited(),
});

document.documentElement.classList.remove("no-js");
