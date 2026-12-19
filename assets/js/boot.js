/* Runs synchronously before stylesheets to prevent first-paint theme,
   status-bar color, and FX flashes before deferred ES modules load. */
(() => {
  "use strict";

  const THEME_COLORS = { day: "#f2f4f7", night: "#090a0d" };
  const root = document.documentElement;

  try {
    const savedTheme = localStorage.getItem("ghats-theme");
    let resolved = "night";
    if (savedTheme === "day" || savedTheme === "night") {
      resolved = savedTheme;
    } else if (savedTheme === "auto") {
      resolved = window.matchMedia("(prefers-color-scheme: light)").matches ? "day" : "night";
    }
    root.dataset.theme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = THEME_COLORS[resolved];

    const savedFx = localStorage.getItem("ghats-fx");
    if (savedFx === "off" || savedFx === "on") {
      root.dataset.fx = savedFx;
    }
  } catch {
    /* Storage blocked (e.g. strict privacy mode): fall back to default night + FX on. */
  }
})();
