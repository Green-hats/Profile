/* Curated open-source projects catalog for ~/projects.
   Data sourced from github.com/Green-hats, github.com/Greendot-galgame, and github.com/loopx-project. */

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
  Object.freeze({
    id: "nutrigo",
    name: "NutriGo",
    owner: "Green-hats",
    stars: 5,
    stack: Object.freeze(["Go", "Python", "React", "AI"]),
    summary: "AI 智能营养师，支持拍照识别食物、AI 营养分析与个性化膳食建议。",
    repo: "https://github.com/Green-hats/NutriGo",
    repoLabel: "Green-hats/NutriGo",
    demo: "",
  }),
  Object.freeze({
    id: "loopx",
    name: "LoopX",
    owner: "loopx-project",
    stars: 6890,
    stack: Object.freeze(["Python", "TypeScript", "AI"]),
    summary: "参与开源 — 面向 24/7 常驻 Agent 的控制平面，将长周期目标转化为跨 Codex、Claude Code 与自定义运行时的可验证结果。",
    repo: "https://github.com/loopx-project/loopx",
    repoLabel: "loopx-project/loopx",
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
