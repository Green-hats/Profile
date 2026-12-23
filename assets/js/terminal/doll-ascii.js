/* Interactive 3D-to-ASCII portrait renderer for ~/card.
   Renders the high-poly doll into a tiny offscreen WebGL framebuffer encoding
   material class + directional shading, then emits theme-aware colored ASCII spans. */

import { EVENTS, FX_STATES } from "../core/config.js";
import {
  compileShader,
  loadDollModel,
  mat4LookAt,
  mat4Mul,
  mat4Perspective,
} from "./doll-loader.js";

const COLS = 72;
const ROWS = 42;
const CHAR_ASPECT = 0.6 / 1.04;
const DEFAULT_AZIM = (26 * Math.PI) / 180;
const DEFAULT_ELEV = (6 * Math.PI) / 180;
const DIST_SCALE = 0.7;
const EYE_INFLATE = 0.75;

// Material IDs encoded into the offscreen red channel (id * 36 / 255).
const MAT_SKIN = 1;
const MAT_HAT = 2;
const MAT_BRIM = 3;
const MAT_INK = 4;
const MAT_CORD = 5;
const MAT_NOSE = 6;
const MAT_EYE = 7;

const ID_STEP = 36;

const MATERIAL_TO_ID = Object.freeze({
  Skin: MAT_SKIN,
  HatGreen: MAT_HAT,
  HatFurWhite: MAT_BRIM,
  DarkHair: MAT_INK,
  EyeBead: MAT_EYE,
  PurpleCord: MAT_CORD,
});

const ID_TO_CLASS = Object.freeze({
  [MAT_SKIN]: "",
  [MAT_HAT]: "hat",
  [MAT_BRIM]: "hi",
  [MAT_INK]: "ink",
  [MAT_CORD]: "blush",
  [MAT_NOSE]: "blush",
  [MAT_EYE]: "ink",
});

// Minimal 2-glyph [lit, shadow] pairs matching the original static ASCII portrait palette.
const MATERIAL_GLYPHS = Object.freeze({
  [MAT_SKIN]: [".", ":"],
  [MAT_HAT]: ["+", "="],
  [MAT_BRIM]: ["@", "#"],
  [MAT_INK]: ["#", "%"],
  [MAT_CORD]: ["o", ":"],
  [MAT_NOSE]: ["o", ":"],
  [MAT_EYE]: ["@", "#"],
});

// 4x4 ordered Bayer matrix for smooth, band-free dithering between lit and shadow glyphs.
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const VS_SRC = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform mat4 uMVP;
uniform mat3 uNrmMat;
uniform float uInflate;
varying vec3 vNrm;
void main() {
  vNrm = normalize(uNrmMat * aNrm);
  vec3 pos = aPos + normalize(aNrm) * uInflate;
  gl_Position = uMVP * vec4(pos, 1.0);
}
`;

// Soft front-top camera-relative lighting: R = material ID, G = smooth luminance [0..1], A = 1.
const FS_SRC = `
precision mediump float;
varying vec3 vNrm;
uniform float uMatId;
uniform vec3 uLightDir;
void main() {
  vec3 N = normalize(vNrm);
  float ndotl = dot(N, normalize(uLightDir));
  float lum = clamp(0.45 + 0.55 * ndotl, 0.0, 1.0);
  gl_FragColor = vec4((uMatId * 36.0) / 255.0, lum, 0.0, 1.0);
}
`;

const ID_NRM = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

function pickGlyph(matId, lum, col, row) {
  if (matId === MAT_EYE) return "@";
  const [litGlyph, shadowGlyph] = MATERIAL_GLYPHS[matId] || MATERIAL_GLYPHS[MAT_SKIN];
  // Keep lit areas clean and uniform; smoothly dither only into the soft shadow region.
  const shadow = Math.min(1, Math.max(0, (0.58 - lum) * 2.1));
  const threshold = (BAYER_4X4[(row & 3) * 4 + (col & 3)] + 0.5) / 16;
  return shadow > threshold ? shadowGlyph : litGlyph;
}

/** Upgrade ~/card's static ASCII portrait into a draggable live 3D ASCII portrait. */
export function mountDollAscii(cardBlockEl, { fx = null, win = window, doc = document } = {}) {
  const portraitEl = cardBlockEl?.querySelector?.(".portrait");
  const frameEl = portraitEl?.querySelector?.(".portrait__frame");
  if (!portraitEl || !frameEl) return () => {};

  const offscreen = doc.createElement("canvas");
  if (typeof offscreen.getContext !== "function") return () => {};

  offscreen.width = COLS;
  offscreen.height = ROWS;
  const gl = offscreen.getContext("webgl", {
    antialias: false,
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return () => {};

  const pre = doc.createElement("pre");
  pre.className = "portrait__art portrait__art--live";
  pre.setAttribute("aria-hidden", "true");

  const ac = new AbortController();
  const { signal } = ac;
  const pixels = new Uint8Array(COLS * ROWS * 4);
  const aspect = (COLS * CHAR_ASPECT) / ROWS;

  let disposed = false;
  let rafId = 0;
  let loading = false;
  let ready = false;
  let gpuParts = [];
  let prog = null;
  let vs = null;
  let fs = null;

  try {
    vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
    fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || "Program link failed");
    }
    gl.useProgram(prog);
  } catch {
    return () => {};
  }

  const locPos = gl.getAttribLocation(prog, "aPos");
  const locNrm = gl.getAttribLocation(prog, "aNrm");
  const uMVP = gl.getUniformLocation(prog, "uMVP");
  const uNrmMat = gl.getUniformLocation(prog, "uNrmMat");
  const uInflate = gl.getUniformLocation(prog, "uInflate");
  const uMatId = gl.getUniformLocation(prog, "uMatId");
  const uLightDir = gl.getUniformLocation(prog, "uLightDir");

  let azim = DEFAULT_AZIM;
  let elev = DEFAULT_ELEV;
  let dist = 136;
  let target = [0, 12, 2];
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const renderAscii = () => {
    rafId = 0;
    if (disposed || gpuParts.length === 0) return;

    gl.viewport(0, 0, COLS, ROWS);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const eye = [
      target[0] + dist * Math.sin(azim) * Math.cos(elev),
      target[1] + dist * Math.sin(elev),
      target[2] + dist * Math.cos(azim) * Math.cos(elev),
    ];
    const proj = mat4Perspective((36 * Math.PI) / 180, aspect, 1.0, 1000.0);
    const view = mat4LookAt(eye, target, [0, 1, 0]);
    const mvp = mat4Mul(proj, view);

    // Soft light anchored slightly above-right of the camera so rotating never plunges the face into harsh shadow.
    const lightDir = [
      Math.sin(azim + 0.35) * Math.cos(elev + 0.45),
      Math.sin(elev + 0.45),
      Math.cos(azim + 0.35) * Math.cos(elev + 0.45),
    ];

    gl.uniformMatrix4fv(uMVP, false, mvp);
    gl.uniformMatrix3fv(uNrmMat, false, ID_NRM);
    gl.uniform3fv(uLightDir, lightDir);

    gl.enableVertexAttribArray(locPos);
    gl.enableVertexAttribArray(locNrm);

    for (const part of gpuParts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
      gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.nrmBuf);
      gl.vertexAttribPointer(locNrm, 3, gl.FLOAT, false, 0, 0);
      gl.uniform1f(uInflate, part.inflate);
      gl.uniform1f(uMatId, part.matId);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
      gl.drawElements(gl.TRIANGLES, part.idxCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.readPixels(0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    const frag = doc.createDocumentFragment();
    for (let row = 0; row < ROWS; row++) {
      // WebGL readPixels origin is bottom-left; flip vertically for top-down ASCII rows.
      const srcRow = ROWS - 1 - row;
      let runClass = null;
      let runText = "";

      const flushRun = () => {
        if (!runText) return;
        if (runClass) {
          const span = doc.createElement("span");
          span.className = runClass;
          span.textContent = runText;
          frag.append(span);
        } else {
          frag.append(doc.createTextNode(runText));
        }
        runText = "";
      };

      for (let col = 0; col < COLS; col++) {
        const offset = (srcRow * COLS + col) * 4;
        const alpha = pixels[offset + 3];
        let cls = "";
        let ch = " ";

        if (alpha > 128) {
          const matId = Math.round(pixels[offset] / ID_STEP);
          const lum = pixels[offset + 1] / 255;
          cls = ID_TO_CLASS[matId] || "";
          ch = pickGlyph(matId, lum, col, row);
        }

        if (cls !== runClass) {
          flushRun();
          runClass = cls;
        }
        runText += ch;
      }

      if (row < ROWS - 1) runText += "\n";
      flushRun();
    }

    pre.replaceChildren(frag);
  };

  const scheduleRender = () => {
    if (disposed || rafId || gpuParts.length === 0) return;
    rafId = win.requestAnimationFrame(renderAscii);
  };

  const resetView = () => {
    azim = DEFAULT_AZIM;
    elev = DEFAULT_ELEV;
    scheduleRender();
  };

  pre.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      pre.setPointerCapture?.(event.pointerId);
    },
    { signal },
  );
  pre.addEventListener(
    "pointermove",
    (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      azim -= dx * 0.012;
      elev = Math.max(-1.35, Math.min(1.35, elev + dy * 0.012));
      scheduleRender();
    },
    { signal },
  );
  const stopDrag = () => {
    dragging = false;
  };
  pre.addEventListener("pointerup", stopDrag, { signal });
  pre.addEventListener("pointercancel", stopDrag, { signal });
  pre.addEventListener("dblclick", resetView, { signal });

  const isFxEnabled = () => fx?.getState?.() !== FX_STATES.OFF;

  const ensureLoaded = () => {
    if (ready || loading || disposed) return;
    loading = true;
    loadDollModel()
      .then((model) => {
        loading = false;
        if (disposed) return;
        dist = model.dist * DIST_SCALE;
        target = model.target.slice();

        gpuParts = model.parts.map((part) => {
          const posBuf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
          gl.bufferData(gl.ARRAY_BUFFER, part.pos, gl.STATIC_DRAW);

          const nrmBuf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
          gl.bufferData(gl.ARRAY_BUFFER, part.nrm, gl.STATIC_DRAW);

          const idxBuf = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.idx, gl.STATIC_DRAW);

          const isNose = part.name === "Nose";
          const isEye = part.material === "EyeBead";
          const matId = isNose ? MAT_NOSE : MATERIAL_TO_ID[part.material] || MAT_SKIN;

          return {
            matId,
            inflate: isEye ? EYE_INFLATE : 0,
            posBuf,
            nrmBuf,
            idxBuf,
            idxCount: part.idx.length,
          };
        });

        ready = true;
        frameEl.append(pre);
        syncFxState();
      })
      .catch(() => {
        loading = false;
      });
  };

  const syncFxState = () => {
    if (disposed) return;
    if (!isFxEnabled()) {
      dragging = false;
      portraitEl.classList.remove("is-live");
      return;
    }
    if (!ready) {
      ensureLoaded();
      return;
    }
    portraitEl.classList.add("is-live");
    renderAscii();
  };

  win.addEventListener?.(EVENTS.FX_CHANGE, syncFxState, { signal });
  syncFxState();

  return () => {
    disposed = true;
    if (rafId) {
      win.cancelAnimationFrame?.(rafId);
      rafId = 0;
    }
    ac.abort();
    pre.remove();
    portraitEl.classList.remove("is-live");

    for (const part of gpuParts) {
      gl.deleteBuffer(part.posBuf);
      gl.deleteBuffer(part.nrmBuf);
      gl.deleteBuffer(part.idxBuf);
    }
    gpuParts = [];
    if (prog) gl.deleteProgram(prog);
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    gl.getExtension?.("WEBGL_lose_context")?.loseContext?.();
  };
}
