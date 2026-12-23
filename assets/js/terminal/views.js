/* TTY stream view renderers: home banner, ~/card block, ~/projects ANSI tree, echoes & logs. */

import { createBracketLink, createEl } from "../core/dom.js";
import { PROJECTS, TECH_ICONS } from "../data/projects.js";

const HOME_COMMENT_ROWS = Object.freeze([
  Object.freeze([{ text: "~/.zshrc — ghats.foo" }]),
  Object.freeze([{ kw: "cd card" }, { text: "     个人名片" }]),
  Object.freeze([{ kw: "cd projects" }, { text: " 项目列表" }]),
  Object.freeze([{ kw: "cd doll" }, { text: "     3D 玩偶" }]),
  Object.freeze([
    { kw: "new" },
    { text: " 新开窗口 · " },
    { kw: "quit" },
    { text: " 退出 · " },
    { kw: "help" },
    { text: " 全部命令 · " },
    { kw: "Tab" },
    { text: " 补全" },
  ]),
]);

function createDecorativeSpan(className, text, doc) {
  const el = createEl("span", className, text, doc);
  el.setAttribute("aria-hidden", "true");
  return el;
}

export function buildHomeComment(doc = document) {
  const wrap = createEl("div", "term__comment", undefined, doc);
  for (const parts of HOME_COMMENT_ROWS) {
    const line = createEl("div", "term__comment-line", undefined, doc);
    line.append(createDecorativeSpan("term__hash", "#", doc), doc.createTextNode(" "));
    for (const part of parts) {
      if (part.kw) {
        line.append(createEl("span", "term__kw", part.kw, doc));
      } else if (part.text) {
        line.append(doc.createTextNode(part.text));
      }
    }
    wrap.append(line);
  }
  return wrap;
}

export function buildCardBlock(cardTemplate, doc = document) {
  if (!cardTemplate) return null;
  const wrap = createEl("div", "term__block term__block--card", undefined, doc);
  wrap.append(cardTemplate.content.cloneNode(true));
  return wrap;
}

/** Build an ANSI `tree`-style project showcase block for the TTY stream. */
export function buildProjectsBlock(projects = PROJECTS, doc = document) {
  const wrap = createEl("div", "term__block term__block--projects", undefined, doc);

  const header = createEl("div", "proj-header", undefined, doc);
  header.append(
    createEl("span", "proj-header__root", "~/projects/", doc),
    createEl("span", "proj-header__meta", `${projects.length} selected repos`, doc),
  );

  const list = createEl("ul", "proj-entries", undefined, doc);

  projects.forEach((project, idx) => {
    const isLast = idx === projects.length - 1;
    const item = createEl("li", isLast ? "proj-entry proj-entry--last" : "proj-entry", undefined, doc);

    const head = createEl("div", "proj-entry__head", undefined, doc);
    head.append(
      createDecorativeSpan("proj-entry__branch", isLast ? "└─" : "├─", doc),
      createEl("span", "proj-entry__name", project.name, doc),
    );

    const stackEl = createEl("span", "proj-entry__stack", undefined, doc);
    project.stack.forEach((tech, techIdx) => {
      if (techIdx > 0) stackEl.append(createDecorativeSpan("proj-tech__sep", "·", doc));
      const chip = createEl("span", "proj-tech", undefined, doc);
      const glyph = TECH_ICONS[tech];
      if (glyph) {
        chip.append(createDecorativeSpan("nf", glyph, doc));
      }
      chip.append(doc.createTextNode(tech));
      stackEl.append(chip);
    });
    head.append(stackEl);

    if (project.stars > 0) {
      head.append(createEl("span", "proj-entry__stars", `★ ${project.stars}`, doc));
    }

    const body = createEl("div", "proj-entry__body", undefined, doc);
    body.append(createEl("p", "proj-entry__summary", project.summary, doc));

    const links = createEl("div", "proj-entry__links", undefined, doc);
    links.append(createDecorativeSpan("proj-entry__subbranch", "└─", doc));
    if (project.repo) {
      links.append(createBracketLink(`${project.repoLabel || "repo"} ↗`, project.repo, doc));
    }
    if (project.demo) {
      links.append(createBracketLink("live ↗", project.demo, doc));
    }
    body.append(links);

    item.append(head, body);
    list.append(item);
  });

  wrap.append(header, list);
  return wrap;
}

/** Build a pure WebGL 3D doll preview block for ~/doll (no buttons or controls). */
export function buildDollBlock(doc = document) {
  const wrap = createEl("div", "term__block term__block--doll", undefined, doc);

  const header = createEl("div", "doll-header", undefined, doc);
  header.append(
    createEl("span", "doll-header__root", "~/doll/", doc),
    createEl("span", "doll-header__meta", "xmas · high-poly · 54K tris", doc),
  );

  const stage = createEl("div", "doll-stage", undefined, doc);
  stage.dataset.dollStage = "";

  const canvas = createEl("canvas", "doll-stage__canvas", undefined, doc);
  canvas.dataset.dollCanvas = "";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "绿色圣诞帽 Greenhats 玩偶 3D 预览，可拖拽旋转与滚轮缩放");

  const status = createEl("div", "doll-stage__status", "# loading 3d model...", doc);
  status.dataset.dollStatus = "";

  stage.append(canvas, status);
  wrap.append(header, stage);
  return wrap;
}

export function buildCommandEcho(cwdLabel, cmdText, doc = document) {
  const row = createEl("div", "term__echo", undefined, doc);
  row.append(
    createEl("span", "term__cwd", cwdLabel, doc),
    createDecorativeSpan("term__dollar", "$", doc),
    createEl("span", "term__echo-cmd", cmdText, doc),
  );
  return row;
}

export function buildOutputBlock(lines, { isError = false, isHint = false } = {}, doc = document) {
  if (!lines || lines.length === 0) return null;
  const cls = isError
    ? "term__entry term__entry--error"
    : isHint
      ? "term__entry term__entry--hint"
      : "term__entry";
  const block = createEl("div", cls, undefined, doc);
  for (const line of lines) {
    block.append(createEl("div", "term__out-line", line, doc));
  }
  return block;
}

export function renderQuickCommands(dockEl, commands, doc = document) {
  if (!dockEl) return;
  const frag = doc.createDocumentFragment();
  for (const cmd of commands) {
    const btn = createEl("button", "term__cmd", cmd, doc);
    btn.type = "button";
    btn.dataset.termCmd = cmd;
    frag.append(btn);
  }
  dockEl.replaceChildren(frag);
}
