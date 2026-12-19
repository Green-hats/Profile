/* Runs synchronously before stylesheets: restore saved theme and FX
   preferences so deferred scripts never cause a first-paint flash. */
(() => {
  try {
    const root = document.documentElement;
    const savedTheme = localStorage.getItem("ghats-theme");
    if (savedTheme === "day" || savedTheme === "night") {
      root.dataset.theme = savedTheme;
    } else if (savedTheme === "auto") {
      const light = window.matchMedia("(prefers-color-scheme: light)").matches;
      root.dataset.theme = light ? "day" : "night";
    }

    const savedFx = localStorage.getItem("ghats-fx");
    if (savedFx === "off" || savedFx === "on") {
      root.dataset.fx = savedFx;
    }
  } catch {
    /* storage blocked: default night + fx-on still apply */
  }
})();
