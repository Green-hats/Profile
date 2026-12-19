/* Core application entry point: theme, FX toggle, and keyboard shortcuts.
   Seasonal snowdrift stays decoupled in snow.js for easy swap/removal. */

import { createFxController } from "./fx.js";
import { initShortcuts } from "./shortcuts.js";
import { createThemeController } from "./theme.js";

const theme = createThemeController();
const fx = createFxController();

initShortcuts({
  onCycleTheme: () => theme.cycle(),
  onToggleFx: () => fx.toggle(),
});

document.documentElement.classList.remove("no-js");
