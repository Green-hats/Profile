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

  const openBracket = createEl("span", "btn__brk", "[ ", doc);
  const prompt = createEl("span", "btn__prompt", ">", doc);
  const closeBracket = createEl("span", "btn__brk", " ]", doc);
  openBracket.setAttribute("aria-hidden", "true");
  prompt.setAttribute("aria-hidden", "true");
  closeBracket.setAttribute("aria-hidden", "true");

  a.append(
    openBracket,
    prompt,
    createEl("span", "btn__label", ` ${label}`, doc),
    closeBracket,
    createEl("span", "sr-only", "（在新窗口打开）", doc),
  );
  return a;
}

export function openExternalUrl(url, win = window) {
  if (typeof url !== "string" || !url.trim()) return false;
  win.open(url, "_blank", "noopener,noreferrer");
  return true;
}
