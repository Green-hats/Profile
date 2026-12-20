/* Lightweight zero-dependency DOM, EventTarget, Storage, and Window test doubles. */

export function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    clear: () => store.clear(),
    dump: () => Object.fromEntries(store),
  };
}

export function createMockEmitter() {
  const listeners = new Map();

  const remove = (type, fn) => {
    listeners.get(type)?.delete(fn);
  };

  return {
    addEventListener(type, fn, options) {
      if (options?.signal?.aborted) return;
      if (!listeners.has(type)) listeners.set(type, new Set());
      const wrapped = options?.once
        ? (event) => {
            remove(type, wrapped);
            fn(event);
          }
        : fn;
      wrapped._orig = fn;
      listeners.get(type).add(wrapped);
      options?.signal?.addEventListener?.("abort", () => remove(type, wrapped), { once: true });
    },
    removeEventListener(type, fn) {
      const set = listeners.get(type);
      if (!set) return;
      for (const entry of set) {
        if (entry === fn || entry._orig === fn) set.delete(entry);
      }
    },
    emit(type, event = {}) {
      for (const fn of [...(listeners.get(type) || [])]) fn(event);
    },
    dispatchEvent(event) {
      this.emit(event.type, event);
      return true;
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

function camelToKebab(name) {
  return name.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

function kebabToCamel(name) {
  return name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

function matchesSimpleSelector(el, selector) {
  const trimmed = selector.trim();
  if (!trimmed) return false;
  if (trimmed.includes(",")) {
    return trimmed.split(",").some((part) => matchesSimpleSelector(el, part));
  }
  if (trimmed.includes(" ")) {
    const parts = trimmed.split(/\s+/);
    if (!matchesSimpleSelector(el, parts[parts.length - 1])) return false;
    let cur = el.parentNode;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (cur && !matchesSimpleSelector(cur, parts[i])) cur = cur.parentNode;
      if (!cur) return false;
      cur = cur.parentNode;
    }
    return true;
  }

  const attrMatch = trimmed.match(/^([a-z0-9-]*)?(\.[a-z0-9_-]+)*(\[([^=\]]+)(?:="([^"]*)")?\])?$/i);
  if (!attrMatch) return false;

  const [, tagPart, , , attrName, attrVal] = attrMatch;
  if (tagPart && el.tagName !== tagPart.toUpperCase()) return false;

  const classes = trimmed.match(/\.[a-z0-9_-]+/gi) || [];
  for (const cls of classes) {
    if (!el.classList.contains(cls.slice(1))) return false;
  }

  if (attrName) {
    if (!el.hasAttribute(attrName)) return false;
    if (attrVal !== undefined && el.getAttribute(attrName) !== attrVal) return false;
  }

  return true;
}

export function createMockTextNode(text = "") {
  return {
    nodeType: 3,
    textContent: String(text),
    parentNode: null,
    cloneNode() {
      return createMockTextNode(this.textContent);
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.childNodes.indexOf(this);
      if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
      this.parentNode = null;
    },
  };
}

export function createMockElement(tag = "div") {
  const emitter = createMockEmitter();
  const attrs = new Map();
  const styles = new Map();
  const classes = new Set();
  const childNodes = [];
  let rawText = "";
  let focused = false;

  const dataset = new Proxy(
    {},
    {
      get(_, prop) {
        if (typeof prop !== "string") return undefined;
        return attrs.get(`data-${camelToKebab(prop)}`);
      },
      set(_, prop, value) {
        attrs.set(`data-${camelToKebab(prop)}`, String(value));
        return true;
      },
    },
  );

  const el = {
    ...emitter,
    nodeType: 1,
    tagName: tag.toUpperCase(),
    parentNode: null,
    childNodes,
    dataset,
    hidden: false,
    value: "",
    type: "",
    href: "",
    target: "",
    rel: "",
    scrollTop: 0,
    scrollHeight: 120,
    offsetWidth: 640,
    selectionStart: 0,
    selectionEnd: 0,
    focusedCount: 0,
    blurredCount: 0,
    get id() {
      return attrs.get("id") || "";
    },
    set id(val) {
      attrs.set("id", String(val));
    },
    get className() {
      return [...classes].join(" ");
    },
    set className(val) {
      classes.clear();
      for (const name of String(val || "").split(/\s+/)) {
        if (name) classes.add(name);
      }
    },
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      contains: (n) => classes.has(n),
      has: (n) => classes.has(n),
      toggle: (n, force) => {
        const shouldAdd = force === undefined ? !classes.has(n) : Boolean(force);
        if (shouldAdd) classes.add(n);
        else classes.delete(n);
        return shouldAdd;
      },
    },
    style: {
      setProperty: (k, v) => styles.set(k, String(v)),
      getPropertyValue: (k) => styles.get(k) || "",
    },
    setAttribute(name, value) {
      attrs.set(name, String(value));
      if (name === "class") this.className = value;
      if (name.startsWith("data-")) {
        dataset[kebabToCamel(name.slice(5))] = String(value);
      }
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
    hasAttribute(name) {
      return attrs.has(name);
    },
    get textContent() {
      if (childNodes.length === 0) return rawText;
      return childNodes.map((n) => n.textContent).join("");
    },
    set textContent(val) {
      for (const child of childNodes) child.parentNode = null;
      childNodes.length = 0;
      rawText = val == null ? "" : String(val);
    },
    get children() {
      return childNodes.filter((n) => n.nodeType === 1);
    },
    get childElementCount() {
      return this.children.length;
    },
    get firstElementChild() {
      return this.children[0] || null;
    },
    append(...nodes) {
      for (const node of nodes) {
        if (!node) continue;
        if (node.nodeType === 11) {
          this.append(...node.childNodes);
          node.childNodes.length = 0;
          continue;
        }
        const item = typeof node === "string" ? createMockTextNode(node) : node;
        item.parentNode = this;
        childNodes.push(item);
      }
    },
    replaceChildren(...nodes) {
      for (const child of childNodes) child.parentNode = null;
      childNodes.length = 0;
      rawText = "";
      this.append(...nodes);
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.childNodes.indexOf(this);
      if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
      this.parentNode = null;
    },
    closest(selector) {
      let cur = this;
      while (cur) {
        if (cur.nodeType === 1 && matchesSimpleSelector(cur, selector)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(selector) {
      const results = [];
      const walk = (node) => {
        for (const child of node.childNodes || []) {
          if (child.nodeType === 1) {
            if (matchesSimpleSelector(child, selector)) results.push(child);
            walk(child);
          }
        }
      };
      walk(this);
      return results;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    },
    focus() {
      focused = true;
      this.focusedCount += 1;
      this.emit("focus");
    },
    blur() {
      focused = false;
      this.blurredCount += 1;
      this.emit("blur");
    },
    isFocused: () => focused,
    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
    cloneNode(deep = false) {
      const copy = createMockElement(this.tagName);
      copy.className = this.className;
      copy.hidden = this.hidden;
      copy.value = this.value;
      copy.type = this.type;
      copy.href = this.href;
      copy.target = this.target;
      copy.rel = this.rel;
      for (const [k, v] of attrs) copy.setAttribute(k, v);
      for (const [k, v] of styles) copy.style.setProperty(k, v);
      if (deep) {
        if (childNodes.length === 0 && rawText) {
          copy.textContent = rawText;
        } else {
          for (const child of childNodes) copy.append(child.cloneNode(true));
        }
      }
      return copy;
    },
  };

  if (tag.toLowerCase() === "template") {
    el.content = createMockFragment();
  }

  return el;
}

export function createMockFragment() {
  const childNodes = [];
  return {
    nodeType: 11,
    childNodes,
    append(...nodes) {
      for (const node of nodes) {
        if (!node) continue;
        const item = typeof node === "string" ? createMockTextNode(node) : node;
        item.parentNode = this;
        childNodes.push(item);
      }
    },
    cloneNode(deep = false) {
      const frag = createMockFragment();
      if (deep) {
        for (const child of childNodes) frag.append(child.cloneNode(true));
      }
      return frag;
    },
  };
}

export function createMockDocument() {
  const emitter = createMockEmitter();
  const root = createMockElement("html");
  const body = createMockElement("body");
  root.append(body);

  return {
    ...emitter,
    documentElement: root,
    body,
    createElement: (tag) => createMockElement(tag),
    createTextNode: (text) => createMockTextNode(text),
    createDocumentFragment: () => createMockFragment(),
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
  };
}

export function createMockWindow({
  innerWidth = 1440,
  innerHeight = 900,
  matchesByQuery = {},
} = {}) {
  const emitter = createMockEmitter();
  let nextTimerId = 1;
  let nextRafId = 1;
  let nowMs = 0;
  let selectionText = "";
  const timers = new Map();
  const rafs = new Map();
  const mediaQueries = new Map();
  const openedUrls = [];

  return {
    ...emitter,
    innerWidth,
    innerHeight,
    openedUrls,
    performance: {
      now: () => nowMs,
    },
    getSelection: () => ({ toString: () => selectionText }),
    setSelectionText: (text) => {
      selectionText = text;
    },
    open: (url, target, features) => {
      openedUrls.push({ url, target, features });
    },
    matchMedia(query) {
      if (!mediaQueries.has(query)) {
        mediaQueries.set(query, {
          ...createMockEmitter(),
          media: query,
          matches: Boolean(matchesByQuery[query]),
        });
      }
      return mediaQueries.get(query);
    },
    setTimeout(fn, ms = 0) {
      const id = nextTimerId++;
      timers.set(id, { fn, at: nowMs + ms });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      const id = nextRafId++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
    advanceTime(ms) {
      nowMs += ms;
      for (const [id, entry] of [...timers]) {
        if (entry.at <= nowMs) {
          timers.delete(id);
          entry.fn();
        }
      }
    },
    flushRaf(stepMs = 80) {
      nowMs += stepMs;
      const batch = [...rafs.entries()];
      rafs.clear();
      for (const [, fn] of batch) fn(nowMs);
    },
    pendingTimerCount: () => timers.size,
    pendingRafCount: () => rafs.size,
  };
}

export function createTerminalFixture(doc = createMockDocument()) {
  const stage = doc.createElement("main");
  stage.className = "stage";

  const term = doc.createElement("section");
  term.className = "term is-focused";
  term.setAttribute("data-term-window", "");
  term.setAttribute("data-route", "home");

  const snow = doc.createElement("div");
  snow.className = "term__snow";
  const snowPre = doc.createElement("pre");
  snow.append(snowPre);

  const bar = doc.createElement("div");
  bar.className = "term__bar";
  const lights = doc.createElement("span");
  lights.className = "term__lights";
  for (const action of ["close", "shake", "center"]) {
    const btn = doc.createElement("button");
    btn.className = "term__light";
    btn.setAttribute("data-term-action", action);
    lights.append(btn);
  }
  const title = doc.createElement("span");
  title.className = "term__title";
  title.setAttribute("data-term-title", "");
  title.textContent = "~";
  bar.append(lights, title);

  const screen = doc.createElement("div");
  screen.className = "term__screen";
  screen.setAttribute("data-term-screen", "");

  const history = doc.createElement("div");
  history.className = "term__history";
  history.setAttribute("data-term-history", "");

  const form = doc.createElement("form");
  form.className = "term__prompt";
  form.setAttribute("data-term-form", "");

  const cwd = doc.createElement("label");
  cwd.className = "term__cwd";
  cwd.setAttribute("data-term-cwd", "");
  cwd.textContent = "~";

  const typed = doc.createElement("span");
  typed.setAttribute("data-term-typed", "");
  const after = doc.createElement("span");
  after.setAttribute("data-term-after", "");
  const ghost = doc.createElement("span");
  ghost.setAttribute("data-term-ghost", "");

  const input = doc.createElement("input");
  input.className = "term__input";
  input.setAttribute("data-term-input", "");

  form.append(cwd, typed, after, ghost, input);
  screen.append(history, form);

  const dock = doc.createElement("div");
  dock.className = "term__dock";
  dock.setAttribute("data-term-dock", "");

  term.append(snow, bar, screen, dock);

  const cardTemplate = doc.createElement("template");
  cardTemplate.setAttribute("data-card-template", "");
  const cardBody = doc.createElement("div");
  cardBody.className = "term__body";
  cardBody.textContent = "GREENHATS CARD";
  cardTemplate.content.append(cardBody);

  const exited = doc.createElement("div");
  exited.className = "term-exited";
  exited.setAttribute("data-term-exited", "");
  exited.hidden = true;
  const respawnBtn = doc.createElement("button");
  respawnBtn.setAttribute("data-term-respawn", "");
  exited.append(respawnBtn);

  stage.append(term, cardTemplate, exited);
  doc.body.append(stage);

  return { stage, term, snowPre, bar, screen, history, form, input, typed, after, ghost, dock, exited, respawnBtn };
}
