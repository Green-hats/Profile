/* Runs before the stylesheet: restore an explicitly chosen theme so the
   deferred theme.js can never cause a flash back to the system theme. */
(() => {
  try {
    const saved = localStorage.getItem("ghats-theme");
    if (saved === "day" || saved === "night") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {
    /* storage blocked: theme.js and prefers-color-scheme still handle it */
  }
})();
