/* Minimal DOM builder primitives and safe external navigation helper. */

export function createEl(tag, className, text, doc = document) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

export function createBracketLink(label, href, doc = document) {
  const a = createEl("a", "btn", undefined, doc);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.append(
    createEl("span", "btn__brk", "[ ", doc),
    createEl("span", "btn__prompt", ">", doc),
    createEl("span", "btn__label", ` ${label}`, doc),
    createEl("span", "btn__brk", " ]", doc),
  );
  return a;
}

export function openExternalUrl(url, win = window) {
  if (!url) return false;
  win.open(url, "_blank", "noopener,noreferrer");
  return true;
}
