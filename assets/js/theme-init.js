/* Runs before first paint: restore an explicitly chosen theme so the page
   never flashes the system theme before theme.js gets to it. */
(() => {
  try {
    const saved = localStorage.getItem("ghats-theme");
    if (saved === "day" || saved === "night") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {
    /* storage blocked: the deferred script and prefers-color-scheme still work */
  }
})();
