/* Day / night switch. The page only knows two colours; this swaps them.
   With no saved choice it starts in NIGHT; AUTO follows the system
   setting; DAY / NIGHT pin one mode. With no JS the stylesheet's
   base palette is night too. */
(() => {
  "use strict";

  const root = document.documentElement;
  const options = [...document.querySelectorAll("[data-theme-choice]")];
  const meta = document.querySelector('meta[name="theme-color"]');
  const KEY = "ghats-theme";
  const query = window.matchMedia("(prefers-color-scheme: light)");

  const read = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
  const write = (value) => {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      /* private mode: the choice just won't survive a reload */
    }
  };

  const saved = read();
  let choice = saved === "auto" || saved === "day" || saved === "night" ? saved : "night";

  const sync = () => {
    const theme = choice === "auto" ? (query.matches ? "day" : "night") : choice;
    root.dataset.theme = theme;
    if (meta) meta.content = theme === "day" ? "#ffffff" : "#000000";
    for (const option of options) {
      option.setAttribute("aria-pressed", String(option.dataset.themeChoice === choice));
    }
  };

  sync();
  root.classList.remove("no-js");

  for (const option of options) {
    option.addEventListener("click", () => {
      choice = option.dataset.themeChoice;
      write(choice);
      sync();
    });
  }

  const onSystemChange = () => {
    if (choice === "auto") sync();
  };
  if (query.addEventListener) query.addEventListener("change", onSystemChange);
})();
