/* Single source of truth for primary profile links (card buttons, 1-4 hotkeys, `open` command). */

export const SITE_LINKS = Object.freeze([
  Object.freeze({
    id: "blog",
    label: "Blog",
    hotkey: "1",
    url: "https://blog.greenhats.dev",
  }),
  Object.freeze({
    id: "github",
    label: "GitHub",
    hotkey: "2",
    url: "https://github.com/Green-hats",
  }),
  Object.freeze({
    id: "x",
    label: "X",
    hotkey: "3",
    url: "https://x.com/GreenhatsDev",
  }),
  Object.freeze({
    id: "bilibili",
    label: "Bilibili",
    hotkey: "4",
    url: "https://space.bilibili.com/3546858355951922",
  }),
]);

export const LINK_IDS = Object.freeze(SITE_LINKS.map((link) => link.id));

export const LINKS_BY_ID = Object.freeze(
  Object.fromEntries(SITE_LINKS.map((link) => [link.id, link])),
);

export const LINKS_BY_HOTKEY = Object.freeze(
  Object.fromEntries(SITE_LINKS.map((link) => [link.hotkey, link])),
);
