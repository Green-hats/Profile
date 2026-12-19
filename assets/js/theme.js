/* Theme (AUTO / DAY / NIGHT), seasonal FX toggle, and quiet terminal
   keyboard shortcuts (1-4 open links, T cycles theme, F toggles FX). */
(() => {
  "use strict";

  const THEME_KEY = "ghats-theme";
  const FX_KEY = "ghats-fx";
  const THEME_ORDER = ["night", "day", "auto"];
  const THEME_COLORS = { day: "#f2f4f7", night: "#090a0d" };

  const root = document.documentElement;
  const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
  const fxButton = document.querySelector("[data-fx-toggle]");
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const lightMedia = window.matchMedia("(prefers-color-scheme: light)");

  const readStorage = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const writeStorage = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode: preference won't persist across reloads */
    }
  };

  const savedTheme = readStorage(THEME_KEY);
  let themeChoice = THEME_ORDER.includes(savedTheme) ? savedTheme : "night";
  let fxState = readStorage(FX_KEY) === "off" ? "off" : "on";

  const applyTheme = () => {
    const resolved = themeChoice === "auto" ? (lightMedia.matches ? "day" : "night") : themeChoice;
    root.dataset.theme = resolved;
    if (themeColorMeta) themeColorMeta.content = THEME_COLORS[resolved];
    for (const btn of themeButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === themeChoice));
    }
  };

  const applyFx = (notify = false) => {
    root.dataset.fx = fxState;
    if (fxButton) fxButton.setAttribute("aria-pressed", String(fxState === "on"));
    if (notify) {
      window.dispatchEvent(new CustomEvent("ghats:fx", { detail: { fx: fxState } }));
    }
  };

  const toggleFx = () => {
    fxState = fxState === "on" ? "off" : "on";
    writeStorage(FX_KEY, fxState);
    applyFx(true);
  };

  applyTheme();
  applyFx(false);
  root.classList.remove("no-js");

  for (const btn of themeButtons) {
    btn.addEventListener("click", () => {
      themeChoice = btn.dataset.themeChoice;
      writeStorage(THEME_KEY, themeChoice);
      applyTheme();
    });
  }

  if (fxButton) fxButton.addEventListener("click", toggleFx);

  lightMedia.addEventListener?.("change", () => {
    if (themeChoice === "auto") applyTheme();
  });

  /* Quiet terminal shortcuts: 1-4 open links, T cycles theme, F toggles FX. */
  const hotkeys = new Map(
    [...document.querySelectorAll("[data-hotkey]")].map((el) => [el.dataset.hotkey, el])
  );

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;

    const key = event.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      themeChoice = THEME_ORDER[(THEME_ORDER.indexOf(themeChoice) + 1) % THEME_ORDER.length];
      writeStorage(THEME_KEY, themeChoice);
      applyTheme();
      return;
    }
    if (key === "f") {
      event.preventDefault();
      toggleFx();
      return;
    }

    const link = hotkeys.get(key);
    if (link) {
      event.preventDefault();
      link.classList.add("is-active");
      window.setTimeout(() => link.classList.remove("is-active"), 180);
      window.open(link.href, "_blank", "noopener,noreferrer");
    }
  });
})();
