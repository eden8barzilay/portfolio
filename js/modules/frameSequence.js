/*
  A scroll-scrubbed frame sequence drawn on a canvas (the listening room's camera move).

  · Only sharp frames are used (data.keep; soft ones were rejected at build time), and at any moment
    exactly ONE of them is on screen. Frames are never blended, so there is no ghosting, no doubled
    edges and no softening between frames.
  · Between two kept frames the earlier one is carried along the camera move measured between them
    (data.flow: a motion grid that follows the tilt and parallax; data.warp: the same move as one
    affine map) until it lines up with the next frame, which then takes over.
  · WebGL draws the frame as a mesh over that grid, sampled with a bicubic filter (sharper than
    bilinear when the frame is enlarged; mipmaps when it is shrunk). Without WebGL a 2D canvas
    carries the frame along the affine map instead.
  · Frames are at the source's full resolution (hi). Every hi frame is fetched nearest-first; a
    window of them around the playhead is kept decoded. If the frame due is not decoded yet, the
    nearest decoded sharp frame stands in, carried to the right place by the same camera move. The
    light set (lo) is only a last resort for the very first paint.
  · The picture is placed by an affine transform in source-frame pixels (scale + translation); its
    borders fade into the page (view.fade) when it no longer fills the screen.
*/

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const pad = (i) => String(i + 1).padStart(3, '0');

// affine maps as [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f
const I = [1, 0, 0, 1, 0, 0];
const mul = (P, Q) => [
  P[0] * Q[0] + P[2] * Q[1],
  P[1] * Q[0] + P[3] * Q[1],
  P[0] * Q[2] + P[2] * Q[3],
  P[1] * Q[2] + P[3] * Q[3],
  P[0] * Q[4] + P[2] * Q[5] + P[4],
  P[1] * Q[4] + P[3] * Q[5] + P[5],
];
const inv = (M) => {
  const [a, b, c, d, e, f] = M;
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
};
const mix = (P, Q, t) => P.map((v, i) => v + (Q[i] - v) * t);

// ---------------------------------------------------------------- WebGL renderer
const VS = `
attribute vec2 aPos;   // virtual frame px
attribute vec2 aUV;    // texture, 0..1
attribute float aGain; // exposure match (1 = as filmed)
uniform vec3 uRow0;    // view: frame px -> device px
uniform vec3 uRow1;
uniform vec2 uCanvas;  // device px
uniform vec2 uFrame;   // frame size, px
varying vec2 vUV;
varying vec2 vVirt;
varying float vGain;
void main() {
  vec2 d = vec2(dot(uRow0, vec3(aPos, 1.0)), dot(uRow1, vec3(aPos, 1.0)));
  gl_Position = vec4(d.x / uCanvas.x * 2.0 - 1.0, 1.0 - d.y / uCanvas.y * 2.0, 0.0, 1.0);
  vUV = aUV;
  vVirt = aPos / uFrame;
  vGain = aGain;
}`;
const FS = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexSize;
uniform float uFade;
uniform float uMode;   // 1: bicubic (enlarged), 0: mipmapped (shrunk)
uniform float uAlpha;  // the next frame's weight during a hand-over
uniform float uNext;   // 1: this pass is the next frame, mixed into the frame on screen
varying vec2 vUV;
varying vec2 vVirt;
varying float vGain;
// Catmull-Rom bicubic in 9 bilinear taps
vec3 bicubic(vec2 uv) {
  vec2 p = uv * uTexSize;
  vec2 c = floor(p - 0.5) + 0.5;
  vec2 f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 o12 = w2 / w12;
  vec2 t0 = (c - 1.0) / uTexSize;
  vec2 t3 = (c + 2.0) / uTexSize;
  vec2 t12 = (c + o12) / uTexSize;
  vec3 r = vec3(0.0);
  r += texture2D(uTex, vec2(t0.x, t0.y)).rgb * w0.x * w0.y;
  r += texture2D(uTex, vec2(t12.x, t0.y)).rgb * w12.x * w0.y;
  r += texture2D(uTex, vec2(t3.x, t0.y)).rgb * w3.x * w0.y;
  r += texture2D(uTex, vec2(t0.x, t12.y)).rgb * w0.x * w12.y;
  r += texture2D(uTex, vec2(t12.x, t12.y)).rgb * w12.x * w12.y;
  r += texture2D(uTex, vec2(t3.x, t12.y)).rgb * w3.x * w12.y;
  r += texture2D(uTex, vec2(t0.x, t3.y)).rgb * w0.x * w3.y;
  r += texture2D(uTex, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
  r += texture2D(uTex, vec2(t3.x, t3.y)).rgb * w3.x * w3.y;
  return clamp(r, 0.0, 1.0);
}
float ramp(float x, float edge, float f) {
  return mix(1.0 - f, 1.0, clamp(min(x, 1.0 - x) / edge, 0.0, 1.0));
}
void main() {
  vec3 col = (uMode > 0.5 ? bicubic(vUV) : texture2D(uTex, vUV, -0.4).rgb) * vGain;
  float a = 1.0;
  if (uFade > 0.001) {
    if (vVirt.x < 0.0 || vVirt.y < 0.0 || vVirt.x > 1.0 || vVirt.y > 1.0) a = 0.0;
    else a = ramp(vVirt.y, 0.09, uFade) * ramp(vVirt.x, 0.05, uFade);
  }
  if (uNext > 0.5) {
    // the next frame covers a little less than the one on screen (the camera is moving in): it
    // feathers out towards its own borders, so only the frame on screen shows there.
    // It is MIXED into the frame on screen (weight w), not laid over it: the colour carries the
    // coverage a, the alpha carries only the weight, and the blend keeps the coverage already
    // there (both frames share it). Laying one semi-transparent frame over another would make
    // the faded borders more opaque, a brightness pulse on every hand-over.
    vec2 e = min(vUV, 1.0 - vUV);
    float w = uAlpha * smoothstep(0.0, 0.03, e.x) * smoothstep(0.0, 0.03, e.y);
    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a * w, w);
    return;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a, a);
}`;

function createGL(canvas, data, GX, GY) {
  const opts = { alpha: true, premultipliedAlpha: true, antialias: false };
  const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
  if (!gl) return null;
  const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  const nx = GX + 1;
  const ny = GY + 1;
  let prog, buf, ibuf, uvbuf, uvbuf2, gainbuf, loc, nIdx;
  const textures = new Map(); // kept index -> { tex, img }
  let lost = false;

  function init() {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aUV: gl.getAttribLocation(prog, 'aUV'),
      uRow0: gl.getUniformLocation(prog, 'uRow0'),
      uRow1: gl.getUniformLocation(prog, 'uRow1'),
      uCanvas: gl.getUniformLocation(prog, 'uCanvas'),
      uFrame: gl.getUniformLocation(prog, 'uFrame'),
      uTex: gl.getUniformLocation(prog, 'uTex'),
      uTexSize: gl.getUniformLocation(prog, 'uTexSize'),
      uFade: gl.getUniformLocation(prog, 'uFade'),
      uMode: gl.getUniformLocation(prog, 'uMode'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uNext: gl.getUniformLocation(prog, 'uNext'),
      aGain: gl.getAttribLocation(prog, 'aGain'),
    };
    const uv = new Float32Array(nx * ny * 2);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      uv[(j * nx + i) * 2] = i / GX;
      uv[(j * nx + i) * 2 + 1] = j / GY;
    }
    uvbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvbuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const idx = new Uint16Array(GX * GY * 6);
    let o = 0;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const a = j * nx + i;
      idx.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], o);
      o += 6;
    }
    nIdx = idx.length;
    ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, nx * ny * 2 * 4, gl.DYNAMIC_DRAW);
    // the next frame's texture coordinates during a hand-over, and the exposure per vertex
    uvbuf2 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvbuf2);
    gl.bufferData(gl.ARRAY_BUFFER, nx * ny * 2 * 4, gl.DYNAMIC_DRAW);
    gainbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gainbuf);
    gl.bufferData(gl.ARRAY_BUFFER, nx * ny * 4, gl.DYNAMIC_DRAW);
    textures.clear();
  }
  init();

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    init();
  });

  function texture(j, img, mip) {
    let t = textures.get(j);
    if (t && t.img === img && (!mip || t.mip)) {
      textures.delete(j); // LRU: most recent last
      textures.set(j, t);
      return t.tex;
    }
    if (!t) {
      t = { tex: gl.createTexture(), img: null, mip: false };
      while (textures.size >= 4) {
        const [k0, old] = textures.entries().next().value;
        gl.deleteTexture(old.tex);
        textures.delete(k0);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    if (t.img !== img) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      t.img = img;
      t.mip = false;
      t.w = img.width;
      t.h = img.height;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip && gl2 && !t.mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      t.mip = true;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip && t.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    textures.delete(j);
    textures.set(j, t);
    return t.tex;
  }

  /**
   * draws one frame: pos = vertex positions (virtual frame px) over the grid, V = view affine,
   * gain = exposure per vertex. With `next`, the following frame is laid over it at the same
   * positions (its texture coordinates next.uv put each of its pixels exactly where the frame on
   * screen has the same point), at opacity next.alpha: a hand-over between two aligned frames.
   */
  function draw(j, img, pos, V, fade, scale, gain, next) {
    if (lost || gl.isContextLost()) return false;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    const shrink = scale < 0.92; // shown smaller than its pixels: mipmaps instead of bicubic
    gl.uniform1i(loc.uTex, 0);
    gl.uniform1f(loc.uMode, shrink ? 0 : 1);
    gl.uniform3f(loc.uRow0, V[0], V[2], V[4]);
    gl.uniform3f(loc.uRow1, V[1], V[3], V[5]);
    gl.uniform2f(loc.uCanvas, canvas.width, canvas.height);
    gl.uniform2f(loc.uFrame, data.w, data.h);
    gl.uniform1f(loc.uFade, fade);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);

    const pass = (jj, im, uvb, g, alpha) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture(jj, im, shrink));
      gl.uniform2f(loc.uTexSize, im.width, im.height);
      gl.uniform1f(loc.uAlpha, alpha);
      gl.uniform1f(loc.uNext, uvb === uvbuf2 ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, uvb);
      gl.enableVertexAttribArray(loc.aUV);
      gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gainbuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, g);
      gl.enableVertexAttribArray(loc.aGain);
      gl.vertexAttribPointer(loc.aGain, 1, gl.FLOAT, false, 0, 0);
      gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    };
    gl.disable(gl.BLEND);
    pass(j, img, uvbuf, gain, 1);
    if (next) {
      gl.bindBuffer(gl.ARRAY_BUFFER, uvbuf2);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, next.uv);
      gl.enable(gl.BLEND);
      // colour: next·w + current·(1 − w); alpha (coverage): kept as the frame on screen has it
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      pass(next.j, next.img, uvbuf2, next.gain, next.alpha);
      gl.disable(gl.BLEND);
    }
    return true;
  }
  function clear() {
    if (lost) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  return { draw, clear };
}

// ---------------------------------------------------------------- the sequence
export function createFrameSequence({ canvas, data, onDraw }) {
  const n = data.count; // positions run over the source frames 0 … n-1
  const q = data.v ? `?v=${data.v}` : ''; // the build, so a rebuild is never mixed with cached files
  const K = data.keep; // the sharp source frames
  const m = K.length;
  const GX = data.flow?.gx || 16;
  const GY = data.flow?.gy || 9;
  const nx = GX + 1;
  const nv = nx * (GY + 1);
  // G[k]: kept frame k's pixels → kept frame 0's pixels
  const G = [I];
  for (let k = 1; k < m; k++) G.push(mul(G[k - 1], data.warp[k - 1]));
  const Ginv = G.map(inv);
  const Minv = data.warp.map(inv); // earlier frame → later frame
  // the grid over a frame, in frame px
  const grid = new Float32Array(nv * 2);
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) {
    grid[(j * nx + i) * 2] = (i / GX) * data.w;
    grid[(j * nx + i) * 2 + 1] = (j / GY) * data.h;
  }
  const pos = new Float32Array(nv * 2);
  const uvNext = new Float32Array(nv * 2);
  const gainA = new Float32Array(nv).fill(1);
  const gainB = new Float32Array(nv).fill(1);
  let flow = null; // Int16Array, eighths of a px
  // across a gap of g source frames: the camera's position at each soft frame in between (g-1 grids
  // per gap, pair order), so the frame on screen follows the real path, not a straight line
  let sub = null;
  const subAt = []; // pair k -> index of its first grid in `sub` (or -1)
  for (let k = 0, o = 0; k < m - 1; k++) {
    const g = K[k + 1] - K[k];
    subAt.push(g > 1 ? o : -1);
    if (g > 1) o += g - 1;
  }
  let gainData = null; // Uint8Array, per pair and vertex: gain = 0.75 + v / 510
  /*
    The hand-over: over the last part of each pair the next frame — warped to exactly where the frame
    on screen is — fades in on top of it. The two are aligned point for point (the measured motion),
    so there is no doubled edge; what it smooths is what no warp can: the small changes of texture and
    light between two filmed frames, which otherwise flick at the cut. Short between neighbouring
    frames, longer across a gap. The frame on screen meanwhile takes on the next one's exposure.
  */
  // (long enough that the change is spread over several screen frames rather than read as a cut)
  // The frames line up to within 1-2 grey levels after the measured warp (5 across the widest gap,
  // build/assets/room/frames/warps.txt), so a long dissolve shows no doubled edges.
  const handOver = (g) => Math.min(0.85, 0.5 + 0.12 * (g - 1));

  let glr = null;
  try {
    glr = createGL(canvas, data, GX, GY);
  } catch (e) {
    console.warn('[frames] WebGL unavailable, using a 2D canvas.', e);
    glr = null;
  }
  const ctx = glr ? null : canvas.getContext('2d', { alpha: true });

  const lo = new Array(m).fill(null); // ImageBitmap | HTMLImageElement
  const hiBlob = new Array(m).fill(null);
  const hiBmp = new Map(); // kept index -> ImageBitmap (decoded window)
  const decoding = new Set();
  const fetching = new Set();
  const failedHi = new Set();
  let W = 1;
  let dpr = 1;
  let p = 0; // fractional source-frame position
  let dir = 1; // direction of travel, to load ahead
  let speed = 0; // kept frames per second (smoothed), to load further ahead when scrolling fast
  let lastSet = 0;
  let lastDue = 0;
  let view = { s: 1, tx: 0, ty: 0, fade: 0 };
  let destroyed = false;
  let pumpTimer = 0;
  const keepDecoded = () => (W < 700 ? 10 : 18);

  /** the segment of kept frames around a position: frame k carried towards k+1 by t */
  function segment(x) {
    if (x <= K[0]) return { k: 0, t: 0 };
    if (x >= K[m - 1]) return { k: m - 1, t: 0 };
    let a = 0;
    let b = m - 1;
    while (b - a > 1) {
      const c = (a + b) >> 1;
      if (K[c] <= x) a = c;
      else b = c;
    }
    return { k: a, t: (x - K[a]) / (K[b] - K[a]) };
  }
  const due = () => segment(p).k;

  const decode = (blob) =>
    window.createImageBitmap
      ? createImageBitmap(blob)
      : new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = rej;
          img.src = URL.createObjectURL(blob);
        });

  function loadFlow() {
    if (!data.flow) return Promise.resolve();
    const get = (src) => fetch(data.base + src + q).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    const subCount = K[m - 1] - K[0] - (m - 1);
    return Promise.all([
      get(data.flow.src),
      data.flow.sub && subCount > 0 ? get(data.flow.sub).catch(() => null) : null,
      data.flow.gain ? get(data.flow.gain).catch(() => null) : null,
    ])
      .then(([b, s, g]) => {
        if (b.byteLength < (m - 1) * nv * 4) return;
        if (s && s.byteLength >= subCount * nv * 4) sub = new Int16Array(s);
        if (g && g.byteLength >= (m - 1) * nv) gainData = new Uint8Array(g);
        flow = new Int16Array(b);
        request();
      })
      .catch(() => {
        /* without the grid the affine move carries the frames */
      });
  }

  /** the measured move of pair k at fraction t, into pos (frame k's grid, virtual px) */
  function fieldInto(k, t) {
    const g = K[k + 1] - K[k];
    const off = k * nv * 2;
    if (g > 1 && sub && subAt[k] >= 0) {
      // between soft frame positions i and i+1 of the gap (0 = frame k itself, g = frame k+1)
      const x = t * g;
      const i = Math.min(g - 1, Math.floor(x));
      const f = x - i;
      const at = (n) => (n === 0 ? null : n === g ? [flow, off] : [sub, (subAt[k] + n - 1) * nv * 2]);
      const A = at(i);
      const B = at(i + 1);
      for (let v = 0; v < nv * 2; v++) {
        const a = A ? A[0][A[1] + v] : 0;
        const b = B[0][B[1] + v];
        pos[v] = grid[v] + (a + (b - a) * f) / 8;
      }
    } else {
      for (let v = 0; v < nv * 2; v++) pos[v] = grid[v] + (t * flow[off + v]) / 8;
    }
  }

  // ---- the light set: a stand-in for the very first paint, nearest first ----
  function loadLo() {
    const c = due();
    const order = [...Array(m).keys()].sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
    let next = 0;
    const worker = async () => {
      while (next < order.length && !destroyed) {
        const i = order[next++];
        try {
          const r = await fetch(`${data.base}lo/${pad(K[i])}.jpg${q}`);
          if (!r.ok) throw new Error(r.status);
          lo[i] = await decode(await r.blob());
          if (Math.abs(i - due()) < 2) request();
        } catch (e) {
          /* a missing light frame: the nearest loaded one stands in */
        }
      }
    };
    return Promise.all([worker(), worker()]);
  }

  // ---- the sharp set: fetch nearest-first, decode a window around the playhead ----
  function pumpHi() {
    if (destroyed) return;
    const c = due();
    for (let d = 0; d < m && fetching.size < 4; d++) {
      for (const i of d ? [c + d * dir, c - d * dir] : [c]) {
        if (i < 0 || i >= m || hiBlob[i] || fetching.has(i) || failedHi.has(i)) continue;
        fetching.add(i);
        fetch(`${data.base}hi/${pad(K[i])}.jpg${q}`)
          .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
          .then((b) => (hiBlob[i] = b))
          .catch(() => failedHi.add(i))
          .finally(() => {
            fetching.delete(i);
            schedulePump();
          });
        if (fetching.size >= 4) break;
      }
    }
    // decode: a window around the playhead, mostly ahead in the direction of travel; the frame due
    // first, then the next ones ahead, then the ones just behind
    // the faster the scroll, the further ahead (about 0.3 s of travel)
    const k = Math.min(W < 700 ? 16 : 30, Math.max(keepDecoded(), Math.round(speed * 0.3) + 5));
    const behind = Math.min(5, Math.floor(k * 0.25));
    let lo0 = dir > 0 ? c - behind : c - (k - 1 - behind);
    lo0 = clamp(lo0, 0, Math.max(0, m - k));
    const hi0 = Math.min(m - 1, lo0 + k - 1);
    const win = [];
    for (let j = lo0; j <= hi0; j++) win.push(j);
    const rank = (x) => ((x - c) * dir >= 0 ? Math.abs(x - c) : Math.abs(x - c) * 2.5);
    win.sort((x, y) => rank(x) - rank(y));
    for (const j of win) {
      if (decoding.size >= (W < 700 ? 3 : 6)) break;
      if (!hiBlob[j] || hiBmp.has(j) || decoding.has(j)) continue;
      decoding.add(j);
      decode(hiBlob[j])
        .then((bmp) => {
          if (destroyed) return bmp.close?.();
          const old = hiBmp.get(j);
          if (old && old !== bmp) old.close?.();
          hiBmp.set(j, bmp);
          if (Math.abs(j - due()) < 3) request();
        })
        .catch(() => failedHi.add(j))
        .finally(() => {
          decoding.delete(j);
          schedulePump();
        });
    }
    // over budget: release the decoded frames farthest from the playhead (never all of them at once,
    // so a sharp stand-in always remains after a long jump)
    const budget = k + 4;
    if (hiBmp.size > budget) {
      const far = [...hiBmp.keys()].filter((j) => j < lo0 || j > hi0).sort((x, y) => Math.abs(y - c) - Math.abs(x - c));
      for (const j of far) {
        if (hiBmp.size <= budget) break;
        hiBmp.get(j).close?.();
        hiBmp.delete(j);
      }
    }
  }
  function schedulePump() {
    if (pumpTimer) return;
    pumpTimer = 1;
    queueMicrotask(() => {
      pumpTimer = 0;
      pumpHi();
    });
  }

  // ---- drawing ----
  let raf = 0;
  function request() {
    if (!raf && !destroyed) raf = requestAnimationFrame(draw);
  }
  // the nearest decoded sharp frame; on a tie the earlier one, which shows a wider view and so
  // still covers the screen when carried forward
  function nearestHi(c) {
    for (let d = 0; d < m; d++) {
      if (hiBmp.has(c - d)) return c - d;
      if (hiBmp.has(c + d)) return c + d;
    }
    return null;
  }
  function nearestLo(c) {
    for (let d = 0; d < m; d++) {
      if (lo[c - d]) return c - d;
      if (lo[c + d]) return c + d;
    }
    return null;
  }

  function draw() {
    raf = 0;
    const { k, t } = segment(p);
    // the virtual camera: frame k carried a fraction t of the way to frame k+1
    //   affine:  P = (1-t)·I + t·inv(warp[k])   (frame k px → virtual px)
    //   grid:    vertex q of frame k  →  q + t·d(q)
    const P = t > 0 ? mix(I, Minv[k], t) : I;
    const base = mul(P, Ginv[k]);

    let j = null;
    let img = null;
    let hi = false;
    const later = t > 0.5 && k + 1 < m ? k + 1 : null;
    if (hiBmp.has(k)) j = k;
    else if (later !== null && hiBmp.has(later)) j = later;
    else j = nearestHi(k);
    if (j !== null) {
      img = hiBmp.get(j);
      hi = true;
    } else {
      j = nearestLo(k);
      img = j !== null ? lo[j] : null;
    }
    if (!img) {
      glr?.clear();
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const k0 = dpr * view.s;
    const V = [k0, 0, 0, k0, dpr * view.tx, dpr * view.ty];
    const X = mul(base, G[j]); // frame j px → virtual px (affine)
    const scale = k0 * Math.sqrt(Math.abs(X[0] * X[3] - X[1] * X[2])) * (data.w / img.width);

    if (!glr && !ctx) return; // WebGL failed after taking the canvas: the poster stays
    if (glr) {
      let next = null;
      gainA.fill(1);
      if (j === k && flow && t > 0 && k < m - 1) {
        fieldInto(k, t);
        const gOff = k * nv;
        // the frame on screen takes on the next frame's exposure as it travels towards it
        if (gainData) for (let v = 0; v < nv; v++) gainA[v] = 1 + t * (0.75 + gainData[gOff + v] / 510 - 1);
        // the hand-over to the next frame (only when it is decoded and sharp)
        const w = handOver(K[k + 1] - K[k]);
        const s = clamp((t - (1 - w)) / w);
        const alpha = s * s * (3 - 2 * s);
        if (alpha > 0.002 && hiBmp.has(k + 1)) {
          const off = k * nv * 2;
          for (let v = 0; v < nv * 2; v += 2) {
            uvNext[v] = (grid[v] + flow[off + v] / 8) / data.w;
            uvNext[v + 1] = (grid[v + 1] + flow[off + v + 1] / 8) / data.h;
          }
          // the next frame, as filmed, brought to the same exposure as the frame under it
          for (let v = 0; v < nv; v++) gainB[v] = gainData ? gainA[v] / (0.75 + gainData[gOff + v] / 510) : 1;
          next = { j: k + 1, img: hiBmp.get(k + 1), uv: uvNext, gain: gainB, alpha };
        }
      } else {
        for (let v = 0; v < nv; v++) {
          const x = grid[v * 2];
          const y = grid[v * 2 + 1];
          pos[v * 2] = X[0] * x + X[2] * y + X[4];
          pos[v * 2 + 1] = X[1] * x + X[3] * y + X[5];
        }
      }
      glr.draw(j, img, pos, V, view.fade, scale, gainA, next);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const T = mul(V, X);
      ctx.setTransform(T[0], T[1], T[2], T[3], T[4], T[5]);
      ctx.drawImage(img, 0, 0, data.w, data.h);
      if (view.fade > 0.001) {
        ctx.setTransform(V[0], V[1], V[2], V[3], V[4], V[5]);
        ctx.globalCompositeOperation = 'destination-in';
        const f = view.fade;
        const gy = ctx.createLinearGradient(0, 0, 0, data.h);
        gy.addColorStop(0, `rgba(0,0,0,${1 - f})`);
        gy.addColorStop(0.09, '#000');
        gy.addColorStop(0.91, '#000');
        gy.addColorStop(1, `rgba(0,0,0,${1 - f})`);
        ctx.fillStyle = gy;
        ctx.fillRect(-2, -2, data.w + 4, data.h + 4);
        const gx = ctx.createLinearGradient(0, 0, data.w, 0);
        gx.addColorStop(0, `rgba(0,0,0,${1 - f})`);
        gx.addColorStop(0.05, '#000');
        gx.addColorStop(0.95, '#000');
        gx.addColorStop(1, `rgba(0,0,0,${1 - f})`);
        ctx.fillStyle = gx;
        ctx.fillRect(-2, -2, data.w + 4, data.h + 4);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    onDraw?.({ hi, frame: K[j], exact: j === k });
  }

  return {
    start() {
      loadFlow();
      loadLo().then(schedulePump);
      pumpHi();
    },
    resize(w, h) {
      W = w;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      request();
    },
    /** frame position (fractional source-frame index) and placement: screen = s * framePx + (tx, ty) */
    set(np, v) {
      np = clamp(np, 0, n - 1);
      const changed = np !== p || v.s !== view.s || v.tx !== view.tx || v.ty !== view.ty || v.fade !== view.fade;
      if (np !== p) dir = np > p ? 1 : -1;
      const before = due();
      p = np;
      view = v;
      const now = performance.now();
      const dt = (now - lastSet) / 1000;
      if (dt > 0 && dt < 0.25) {
        const inst = Math.abs(segment(p).k + segment(p).t - lastDue) / dt;
        speed += (inst - speed) * Math.min(1, dt * 8);
      } else speed = 0;
      lastSet = now;
      lastDue = segment(p).k + segment(p).t;
      if (due() !== before) schedulePump();
      if (changed) request();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      hiBmp.forEach((b) => b.close?.());
      hiBmp.clear();
    },
  };
}
