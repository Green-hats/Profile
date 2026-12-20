/* Bounded command history with up/down cursor navigation and draft preservation. */

export function createHistory(maxSize = 30) {
  const limit = Math.max(1, maxSize);
  const items = [];
  let cursor = 0;
  let draft = "";

  return {
    push(entry) {
      const value = (entry || "").trim();
      if (!value) return;
      if (items[items.length - 1] !== value) {
        items.push(value);
        if (items.length > limit) items.shift();
      }
      cursor = items.length;
      draft = "";
    },
    prev(currentInput = "") {
      if (items.length === 0) return null;
      if (cursor === items.length) draft = currentInput;
      if (cursor > 0) cursor -= 1;
      return items[cursor] ?? null;
    },
    next() {
      if (cursor >= items.length) return null;
      if (cursor < items.length - 1) {
        cursor += 1;
        return items[cursor];
      }
      cursor = items.length;
      return draft;
    },
    resetCursor() {
      cursor = items.length;
      draft = "";
    },
    getAll: () => [...items],
  };
}
