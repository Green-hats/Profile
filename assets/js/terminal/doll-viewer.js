/* Zero-dependency WebGL 3D doll previewer with toon shading (动漫配色).
   Lazy-loads high-poly geometry via dynamic ESM import so initial page load stays zero-cost. */

const DEFAULT_AZIM = (52 * Math.PI) / 180;
const DEFAULT_ELEV = (6 * Math.PI) / 180;
const MIN_DIST = 70;
const MAX_DIST = 360;

const VS_SRC = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform mat4 uMVP;
uniform mat3 uNrmMat;
varying vec3 vNrm;
varying vec3 vPos;
void main() {
  vNrm = normalize(uNrmMat * aNrm);
  vPos = aPos;
  gl_Position = uMVP * vec4(aPos, 1.0);
}
`;

const FS_SRC = `
precision mediump float;
varying vec3 vNrm;
varying vec3 vPos;
uniform vec3 uKd;
uniform vec3 uKs;
uniform float uNs;
uniform vec3 uCamPos;
void main() {
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCamPos - vPos);
  vec3 L1 = normalize(vec3(0.45, 0.65, 0.75));
  float ndotl1 = dot(N, L1);

  vec3 H = normalize(L1 + V);
  float spec = pow(max(0.0, dot(N, H)), uNs) * step(0.0, ndotl1);

  float lit = smoothstep(-0.18, 0.06, ndotl1);
  float diff = mix(0.84, 1.02, lit);
  float rim = 1.0 - max(0.0, dot(N, V));
  float outline = smoothstep(0.76, 0.86, rim);

  vec3 col = uKd * diff + uKs * spec * 1.2;
  col = mix(col, uKd * 0.42, outline * 0.55);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const ID_NRM = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

let decodedModelPromise = null;

function b64ToBytes(b64) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
}

function loadDecodedModel() {
  if (!decodedModelPromise) {
    decodedModelPromise = import("../data/doll-model.js").then(({ DOLL_MODEL }) => ({
      dist: DOLL_MODEL.dist,
      target: DOLL_MODEL.target,
      parts: DOLL_MODEL.parts.map((part) => ({
        kd: part.kd,
        ks: part.ks,
        ns: part.ns,
        pos: new Float32Array(b64ToBytes(part.pos)),
        nrm: new Float32Array(b64ToBytes(part.nrm)),
        idx: new Uint16Array(b64ToBytes(part.idx)),
      })),
    }));
  }
  return decodedModelPromise;
}

function compileShader(gl, type, src) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || "Shader compile failed");
  }
  return shader;
}

function mat4Perspective(fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl;
  zy /= zl;
  zz /= zl;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl;
  xy /= xl;
  xz /= xl;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

/** Mount an interactive toon-shaded 3D doll preview into a ~/doll block. Returns a cleanup fn. */
export function mountDollViewer(blockEl, { win = window } = {}) {
  const stageEl = blockEl?.querySelector?.("[data-doll-stage]");
  const canvas = blockEl?.querySelector?.("[data-doll-canvas]");
  const statusEl = blockEl?.querySelector?.("[data-doll-status]");

  if (!canvas || typeof canvas.getContext !== "function") {
    return () => {};
  }

  const gl = canvas.getContext("webgl", {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
  });
  if (!gl) {
    if (statusEl) statusEl.textContent = "# WebGL 不可用，无法渲染 3D 预览";
    return () => {};
  }

  const ac = new AbortController();
  const { signal } = ac;
  let disposed = false;
  let rafId = 0;
  let resizeObserver = null;
  let gpuParts = [];
  let prog = null;
  let vs = null;
  let fs = null;

  const setStatus = (text) => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.hidden = !text;
  };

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
    setStatus("# WebGL 着色器初始化失败");
    return () => {};
  }

  const locPos = gl.getAttribLocation(prog, "aPos");
  const locNrm = gl.getAttribLocation(prog, "aNrm");
  const uMVP = gl.getUniformLocation(prog, "uMVP");
  const uNrmMat = gl.getUniformLocation(prog, "uNrmMat");
  const uKd = gl.getUniformLocation(prog, "uKd");
  const uKs = gl.getUniformLocation(prog, "uKs");
  const uNs = gl.getUniformLocation(prog, "uNs");
  const uCamPos = gl.getUniformLocation(prog, "uCamPos");

  let azim = DEFAULT_AZIM;
  let elev = DEFAULT_ELEV;
  let defaultDist = 158;
  let defaultTarget = [0, 12, 2];
  let dist = defaultDist;
  let target = defaultTarget.slice();
  let dragging = false;
  let panning = false;
  let lastX = 0;
  let lastY = 0;

  const scheduleRender = () => {
    if (disposed || rafId || gpuParts.length === 0) return;
    rafId = win.requestAnimationFrame(renderFrame);
  };

  const resetView = () => {
    azim = DEFAULT_AZIM;
    elev = DEFAULT_ELEV;
    dist = defaultDist;
    target = defaultTarget.slice();
    scheduleRender();
  };

  const resize = () => {
    if (disposed) return;
    const dpr = Math.min(win.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || stageEl?.clientWidth || 320;
    const h = canvas.clientHeight || stageEl?.clientHeight || 280;
    const nextW = Math.max(1, Math.floor(w * dpr));
    const nextH = Math.max(1, Math.floor(h * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    scheduleRender();
  };

  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      dragging = true;
      panning = event.button === 2 || event.shiftKey;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (panning) {
        const s = dist * 0.0014;
        target[0] -= dx * s * Math.cos(azim);
        target[2] -= dx * s * -Math.sin(azim);
        target[1] += dy * s;
      } else {
        azim -= dx * 0.008;
        elev = Math.max(-1.48, Math.min(1.48, elev + dy * 0.008));
      }
      scheduleRender();
    },
    { signal },
  );
  const stopDrag = () => {
    dragging = false;
    panning = false;
  };
  canvas.addEventListener("pointerup", stopDrag, { signal });
  canvas.addEventListener("pointercancel", stopDrag, { signal });
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      dist = Math.max(MIN_DIST, Math.min(MAX_DIST, dist * (1 + event.deltaY * 0.001)));
      scheduleRender();
    },
    { passive: false, signal },
  );
  canvas.addEventListener("dblclick", resetView, { signal });

  if (typeof win.ResizeObserver === "function" && stageEl) {
    resizeObserver = new win.ResizeObserver(resize);
    resizeObserver.observe(stageEl);
  } else {
    win.addEventListener?.("resize", resize, { signal });
  }

  const renderFrame = () => {
    rafId = 0;
    if (disposed) return;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const eye = [
      target[0] + dist * Math.sin(azim) * Math.cos(elev),
      target[1] + dist * Math.sin(elev),
      target[2] + dist * Math.cos(azim) * Math.cos(elev),
    ];
    const aspect = canvas.width / Math.max(1, canvas.height);
    const proj = mat4Perspective((36 * Math.PI) / 180, aspect, 1.0, 1000.0);
    const view = mat4LookAt(eye, target, [0, 1, 0]);
    const mvp = mat4Mul(proj, view);

    gl.uniformMatrix4fv(uMVP, false, mvp);
    gl.uniformMatrix3fv(uNrmMat, false, ID_NRM);
    gl.uniform3fv(uCamPos, eye);

    gl.enableVertexAttribArray(locPos);
    gl.enableVertexAttribArray(locNrm);

    for (const part of gpuParts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
      gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.nrmBuf);
      gl.vertexAttribPointer(locNrm, 3, gl.FLOAT, false, 0, 0);

      gl.uniform3fv(uKd, part.kd);
      gl.uniform3fv(uKs, part.ks);
      gl.uniform1f(uNs, part.ns);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
      gl.drawElements(gl.TRIANGLES, part.idxCount, gl.UNSIGNED_SHORT, 0);
    }
  };

  loadDecodedModel()
    .then((model) => {
      if (disposed) return;
      defaultDist = model.dist;
      defaultTarget = model.target.slice();
      resetView();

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

        return {
          kd: part.kd,
          ks: part.ks,
          ns: part.ns,
          posBuf,
          nrmBuf,
          idxBuf,
          idxCount: part.idx.length,
        };
      });

      setStatus("");
      stageEl?.classList.add("is-ready");
      resize();
      scheduleRender();
    })
    .catch(() => {
      if (!disposed) setStatus("# 3D 模型加载失败");
    });

  return () => {
    disposed = true;
    if (rafId) {
      win.cancelAnimationFrame?.(rafId);
      rafId = 0;
    }
    resizeObserver?.disconnect();
    resizeObserver = null;
    ac.abort();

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
