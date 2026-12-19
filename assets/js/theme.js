/* Day / night switch. The page only knows two colours; this swaps them.
   With no saved choice it starts in NIGHT; AUTO follows the system
   setting; DAY / NIGHT pin one mode. With no JS the stylesheet's
   base palette is night too. */
(() => {
  "use strict";

  const root = document.documentElement;
  const options = [...document.querySelectorAll("[data-theme-choice]")];
  const fxButton = document.querySelector("[data-fx-toggle]");
  const meta = document.querySelector('meta[name="theme-color"]');
  const KEY = "ghats-theme";
  const FX_KEY = "ghats-fx";
  const query = window.matchMedia("(prefers-color-scheme: light)");

  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode: the choice just won't survive a reload */
    }
  };

  const saved = read(KEY);
  let choice = saved === "auto" || saved === "day" || saved === "night" ? saved : "night";
  let fx = read(FX_KEY) === "off" ? "off" : "on";

  const sync = () => {
    const theme = choice === "auto" ? (query.matches ? "day" : "night") : choice;
    root.dataset.theme = theme;
    if (meta) meta.content = theme === "day" ? "#f2f4f7" : "#090a0d";
    for (const option of options) {
      option.setAttribute("aria-pressed", String(option.dataset.themeChoice === choice));
    }
  };

  const syncFx = (notify = false) => {
    root.dataset.fx = fx;
    if (fxButton) fxButton.setAttribute("aria-pressed", String(fx === "on"));
    if (notify) window.dispatchEvent(new CustomEvent("ghats:fx", { detail: { fx } }));
  };

  sync();
  syncFx(false);
  root.classList.remove("no-js");

  for (const option of options) {
    option.addEventListener("click", () => {
      choice = option.dataset.themeChoice;
      write(KEY, choice);
      sync();
    });
  }

  if (fxButton) {
    fxButton.addEventListener("click", () => {
      fx = fx === "on" ? "off" : "on";
      write(FX_KEY, fx);
      syncFx(true);
    });
  }

  const onSystemChange = () => {
    if (choice === "auto") sync();
  };
  if (query.addEventListener) query.addEventListener("change", onSystemChange);

  /* Quiet terminal shortcuts: 1-4 open action links, T cycles theme. */
  const ORDER = ["night", "day", "auto"];
  const hotkeys = new Map(
    [...document.querySelectorAll("[data-hotkey]")].map((el) => [el.dataset.hotkey, el])
  );

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) return;

    const key = event.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      choice = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
      write(KEY, choice);
      sync();
      return;
    }

    const link = hotkeys.get(key);
    if (link) {
      event.preventDefault();
      link.classList.add("is-active");
      setTimeout(() => link.classList.remove("is-active"), 180);
      window.open(link.href, "_blank", "noopener,noreferrer");
    }
  });
})();
