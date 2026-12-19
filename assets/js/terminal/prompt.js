/* Live TTY prompt controller: mirrored caret/ghost rendering, IME-safe keybindings & history. */

import { suggestCommand } from "./shell.js";

function moveCaretToEnd(inputEl) {
  const len = inputEl.value.length;
  inputEl.setSelectionRange?.(len, len);
}

export function attachPromptController({
  formEl,
  inputEl,
  typedEl,
  afterEl,
  ghostEl,
  history,
  getRoute,
  onSubmit,
  onClear,
  onInterrupt,
  onEof,
  signal,
  win = window,
}) {
  const syncDisplay = () => {
    const val = inputEl.value;
    const caretPos =
      typeof inputEl.selectionStart === "number" ? inputEl.selectionStart : val.length;
    const atEnd =
      caretPos === val.length &&
      (typeof inputEl.selectionEnd !== "number" || inputEl.selectionEnd === val.length);

    typedEl.textContent = val.slice(0, caretPos);
    if (afterEl) afterEl.textContent = val.slice(caretPos);
    ghostEl.textContent = atEnd ? suggestCommand(val, { currentRoute: getRoute() }) : "";
  };

  const acceptGhost = () => {
    const ghost = suggestCommand(inputEl.value, { currentRoute: getRoute() });
    if (!ghost) return false;
    inputEl.value += ghost;
    moveCaretToEnd(inputEl);
    syncDisplay();
    return true;
  };

  const setInputValue = (nextValue) => {
    inputEl.value = nextValue;
    moveCaretToEnd(inputEl);
    syncDisplay();
  };

  const syncEvents = ["input", "keyup", "click", "select", "focus"];
  for (const eventName of syncEvents) {
    inputEl.addEventListener(eventName, syncDisplay, { signal });
  }

  formEl.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      const value = inputEl.value;
      inputEl.value = "";
      history.resetCursor();
      syncDisplay();
      onSubmit(value);
    },
    { signal },
  );

  inputEl.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing) return;

      if (event.ctrlKey && !event.metaKey && !event.altKey) {
        const ctrlKey = event.key.toLowerCase();
        if (ctrlKey === "l") {
          event.preventDefault();
          onClear();
          return;
        }
        if (ctrlKey === "c") {
          event.preventDefault();
          const current = inputEl.value;
          inputEl.value = "";
          history.resetCursor();
          syncDisplay();
          onInterrupt(current);
          return;
        }
        if (ctrlKey === "d" && inputEl.value === "") {
          event.preventDefault();
          onEof();
          return;
        }
      }

      if (event.key === "Tab") {
        event.preventDefault();
        acceptGhost();
        return;
      }

      if (
        event.key === "ArrowRight" &&
        inputEl.selectionStart === inputEl.value.length &&
        inputEl.selectionEnd === inputEl.value.length
      ) {
        if (acceptGhost()) event.preventDefault();
        return;
      }

      if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        win.requestAnimationFrame(syncDisplay);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        const prev = history.prev(inputEl.value);
        if (prev !== null) setInputValue(prev);
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        const next = history.next();
        if (next !== null) setInputValue(next);
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        inputEl.blur();
      }
    },
    { signal },
  );

  syncDisplay();

  return { syncDisplay };
}
