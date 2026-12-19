/* Curated open-source projects catalog for ~/projects.
   Data sourced from github.com/Green-hats and github.com/Greendot-galgame. */

/** Subsetted Symbols Nerd Font Mono glyphs (see assets/fonts/nerd-icons.woff2). */
export const TECH_ICONS = Object.freeze({
  Rust: "\ue7a8",
  Metal: "\uf4bc",
  "macOS / iOS": "\uf179",
  macOS: "\uf179",
  SwiftUI: "\ue755",
  Go: "\ue627",
  React: "\ue7ba",
  AI: "\uee0d",
  Android: "\ue70e",
  Python: "\ue73c",
  TypeScript: "\ue628",
  GitHub: "\uf408",
});

export const PROJECTS = Object.freeze([
  Object.freeze({
    id: "koikari-reborn",
    name: "Koikari-Reborn",
    owner: "Greendot-galgame",
    stars: 1,
    stack: Object.freeze(["Rust", "Metal", "macOS / iOS"]),
    summary: "Rust + Metal 视觉小说运行时，原生支持 macOS / iPhone / iPad 完整剧情、路线、存档与 CG 回想。",
    repo: "https://github.com/Greendot-galgame/Koikari-Reborn",
    repoLabel: "Greendot-galgame/Koikari-Reborn",
    demo: "",
  }),
  Object.freeze({
    id: "quietspeak",
    name: "QuietSpeak",
    owner: "Green-hats",
    stars: 2,
    stack: Object.freeze(["SwiftUI", "Rust", "macOS"]),
    summary: "轻语 — 基于 SwiftUI 与 Rust 打造的轻量化原生 macOS TeamSpeak 3 客户端。",
    repo: "https://github.com/Green-hats/QuietSpeak",
    repoLabel: "Green-hats/QuietSpeak",
    demo: "",
  }),
  Object.freeze({
    id: "anigo",
    name: "AniGo",
    owner: "Green-hats",
    stars: 5,
    stack: Object.freeze(["Go", "React", "AI"]),
    summary: "番剧 RSS 订阅与 AI 智能解析工具，自动离线下载至 115 网盘并推送更新通知。",
    repo: "https://github.com/Green-hats/AniGo",
    repoLabel: "Green-hats/AniGo",
    demo: "",
  }),
]);

/** Match a project by exact id/name first, then by id/name prefix. */
export function findProject(query, projects = PROJECTS) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return null;
  return (
    projects.find((p) => p.id.toLowerCase() === q || p.name.toLowerCase() === q) ||
    projects.find((p) => p.id.toLowerCase().startsWith(q) || p.name.toLowerCase().startsWith(q)) ||
    null
  );
}
