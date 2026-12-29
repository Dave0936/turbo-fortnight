import { BLUR, LIGHT, PACK, PRESS, TONE, VERT } from './shaders';

type Box = [number, number, number, number];
const MODES = { level: 0, flow: 1, rings: 2, rose: 3, sheet: 4 } as const;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export interface Field {
  el: HTMLElement; box: Box; mode: number; pitch: number; open: number; tints: number[]; neg: boolean; angle: number; amp: number; spin: number; ground: number;
  centre: [number, number]; radii: [number, number]; grid: [number, number]; sign: [number, number, number, number]; clears: number[]; words: { tex: WebGLTexture; box: Box } | null; cuts: HTMLElement[];
}
export interface Plate { el: HTMLElement; img: HTMLImageElement; key: string; field: Field; box: Box; clip: Box; range: [number, number]; hub: [number, number] | null; feather: number[]; front: number; photo: WebGLTexture | null; tone: WebGLTexture | null; fade: number; t: number; own: ((auto: number) => number) | null; onT: ((t: number) => void) | null }

export function build(root: HTMLElement, still: boolean) {
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.press')!, gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const compile = (frag: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const at: Record<string, WebGLUniformLocation> = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); at[n] = gl.getUniformLocation(p, n)!; }
    return { p, at };
  };
  const light = compile(LIGHT), blur = compile(BLUR), tone = compile(TONE), pack = compile(PACK), press = compile(PRESS);
  gl.bindVertexArray(gl.createVertexArray()); gl.disable(gl.DEPTH_TEST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  const texture = (w: number, h: number, src?: TexImageSource, mips = false) => {
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t;
  };
  const fbo = gl.createFramebuffer()!;
  /** Runs one filter pass into a new texture. */
  const pass = (prog: ReturnType<typeof compile>, w: number, h: number, inputs: WebGLTexture[], set: (at: Record<string, WebGLUniformLocation>) => void = () => {}) => {
    const out = texture(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.useProgram(prog.p); inputs.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.at[i ? 'uB' : 'uA'], i); });
    gl.uniform2f(prog.at.uSize, w, h); set(prog.at); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return out;
  };
  const soften = (src: WebGLTexture, w: number, h: number, sigma: number) => {
    const a = pass(blur, w, h, [src], (at) => { gl.uniform2f(at.uStep, 1, 0); gl.uniform1f(at.uSigma, sigma); }), b = pass(blur, w, h, [a], (at) => { gl.uniform2f(at.uStep, 0, 1); gl.uniform1f(at.uSigma, sigma); }); gl.deleteTexture(a); return b;
  };

  /* Fields are the panels of the sheet; plates are the photographs in them. */
  const fields: Field[] = [...root.querySelectorAll<HTMLElement>('[data-field]')].map((el) => ({
    el, box: [0, 0, 1, 1], mode: MODES[el.dataset.field as keyof typeof MODES], pitch: +(el.dataset.pitch ?? 1), open: +(el.dataset.open ?? 1), tints: el.dataset.tints!.split(' ').flatMap(rgb), neg: 'neg' in el.dataset,
    angle: +(el.dataset.angle ?? 0), amp: 0.12, spin: 0, ground: +(el.dataset.ground ?? 0.12), centre: [0, 0], radii: [1, 1], grid: [1, 1], sign: [0, 0, 0, 0], clears: [], words: null, cuts: [...el.querySelectorAll<HTMLElement>('[data-cut]')],
  }));
  const plates: Plate[] = [...root.querySelectorAll<HTMLElement>('[data-plate]')].map((el) => ({
    el, img: el.querySelector('img')!, key: el.dataset.plate!, field: fields.find((f) => f.el === el.closest('[data-field]'))!, box: [0, 0, 1, 1], clip: [0, 0, 1, 1], range: el.dataset.range!.split(' ').map(Number) as [number, number],
    hub: el.dataset.hub ? (el.dataset.hub.split(' ').map(Number) as [number, number]) : null, feather: (el.dataset.feather ?? '0 0 0 0').split(' ').map(Number), front: +(el.dataset.front ?? 0), photo: null, tone: null, fade: 0, t: 0, own: null, onT: null,
  }));

  let W = 0, H = 0, top = 0, dpr = 1, cap = 2, over = 0, pitch = 6.5, queued = 0, last = 0, slow = 0, alive = true;
  const state = { intro: still ? 1 : 0, tilt: 1, lens: [0, 0, 0] as [number, number, number], lensOn: null as Plate | null };
  const wake = () => { if (!queued && alive) queued = requestAnimationFrame(frame); };

  function measure() {
    const y = scrollY, box = (el: Element): Box => { const r = el.getBoundingClientRect(); return [r.left, r.top + y, r.width, r.height]; }; top = box(root)[1];
    W = root.clientWidth; H = innerHeight; over = Math.round(H * 0.18); dpr = Math.min(devicePixelRatio || 1, cap);
    pitch = H > W ? clamp(W / 118, 3.3, 6) : clamp(W / 235, 4.6, 8);
    canvas.style.height = `${H + over * 2}px`; const cw = Math.round(W * dpr), ch = Math.round((H + over * 2) * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    for (const p of plates) { // a photograph can be larger or smaller than its frame: only the part they share is printed
      const [a, b] = [(p.box = box(p.img)), box(p.el)], x = Math.max(a[0], b[0]), z = Math.max(a[1], b[1]); p.clip = [x, z, Math.min(a[0] + a[2], b[0] + b[2]) - x, Math.min(a[1] + a[3], b[1] + b[3]) - z];
    }
    for (const f of fields) {
      f.box = box(f.el); const own = plates.find((p) => p.field === f), b = own?.box ?? f.box, hub = own?.hub ?? [0.5, 0.5];
      f.centre = [b[0] + b[2] * hub[0], b[1] + b[3] * hub[1]]; f.radii = [b[2] * 0.4, b[3] * 0.46]; f.grid = [+(getComputedStyle(f.el).getPropertyValue('--cols') || 1), +(getComputedStyle(f.el).getPropertyValue('--rows') || 1)];
      f.clears = [...f.el.querySelectorAll('[data-clear]')].slice(0, 14).flatMap((e) => { const r = box(e); return [r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] / 2, r[3] / 2]; });
      if (f.cuts.length) f.words = letters(f);
    }
    wake();
  }

  /** Draws the letters that are cut from line into a texture: sharp in one channel, softened in the other. */
  function letters(f: Field) {
    const boxes = f.cuts.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height]; }), pad = 24;
    const x0 = Math.min(...boxes.map((b) => b[0])) - pad, y0 = Math.min(...boxes.map((b) => b[1])) - pad, x1 = Math.max(...boxes.map((b) => b[0] + b[2])) + pad, y1 = Math.max(...boxes.map((b) => b[1] + b[3])) + pad;
    const k = Math.min(dpr, 2000 / (x1 - x0), 2000 / (y1 - y0)), c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * k); c.height = Math.ceil((y1 - y0) * k); const g = c.getContext('2d')!;
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.scale(k, k); g.textBaseline = 'alphabetic';
    f.cuts.forEach((e, i) => { const s = getComputedStyle(e), size = parseFloat(s.fontSize), b = boxes[i]; g.font = `${size}px "Engraver Cut"`; const m = g.measureText(e.textContent!), line = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent; g.fillText(e.textContent!, b[0] - x0, b[1] - y0 + (b[3] - line) / 2 + m.fontBoundingBoxAscent); });
    const raw = texture(c.width, c.height, c), soft = soften(raw, c.width >> 1, c.height >> 1, Math.max(1, pitch * k * 0.32)), out = pass(pack, c.width, c.height, [raw, soft]);
    gl!.deleteTexture(raw); gl!.deleteTexture(soft); if (f.words) gl!.deleteTexture(f.words.tex); return { tex: out, box: [x0, y0, x1 - x0, y1 - y0] as Box };
  }

  /** Turns a loaded photograph into a plate. If the browser will not hand the pixels over, the picture itself is shown; for the first one that means the plain page. */
  async function engrave(p: Plate) {
    try {
      let src: TexImageSource = p.img; try { p.photo = texture(0, 0, src, true); if (gl!.getError()) throw 0; } catch { src = await createImageBitmap(await (await fetch(p.img.currentSrc)).blob()); p.photo = texture(0, 0, src, true); }
      const nw = p.img.naturalWidth, nh = p.img.naturalHeight, k = Math.min(1, 1152 / Math.max(nw, nh)), w = Math.round(nw * k), h = Math.round(nh * k), sw = Math.ceil(w / 6), sh = Math.ceil(h / 6);
      const l = pass(light, w, h, [p.photo]), small = pass(light, sw, sh, [p.photo]), mean = soften(small, sw, sh, sh / 14), t = pass(tone, w, h, [l, mean], (at) => gl!.uniform2f(at.uRange, ...p.range));
      const r = soften(t, Math.ceil(w / 3), Math.ceil(h / 3), Math.max(1, h / 270)); p.tone = pass(pack, w, h, [t, r]); [l, small, mean, t, r].forEach((x) => gl!.deleteTexture(x));
      gl!.bindTexture(gl!.TEXTURE_2D, p.tone); gl!.generateMipmap(gl!.TEXTURE_2D); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR); p.fade = still ? 1 : 0;
    } catch { p.photo = p.tone = null; if (p === plates[0]) return stop(); p.el.classList.add('bare'); }
    wake();
  }

  function draw(f: Field, p: Plate | null, y: number) {
    const u = press.at, b = p?.clip ?? f.box, x0 = Math.max(b[0], f.box[0], 0), x1 = Math.min(b[0] + b[2], f.box[0] + f.box[2], W), y0 = Math.max(b[1], f.box[1], y), y1 = Math.min(b[1] + b[3], f.box[1] + f.box[3], y + H + over * 2);
    if (x1 <= x0 || y1 <= y0) return;
    const sx = Math.round(x0 * dpr), sy = Math.round((y1 - y) * dpr), ex = Math.round(x1 * dpr), ey = Math.round((y0 - y) * dpr); gl!.scissor(sx, canvas.height - sy, ex - sx, sy - ey);
    const a = (f.angle * Math.PI) / 180, unit = f.pitch * pitch * (p ? 1 : f.open);
    gl!.uniform1i(u.uMode, f.mode); gl!.uniform1f(u.uPitch, unit); gl!.uniform2f(u.uDir, -Math.sin(a), Math.cos(a)); gl!.uniform2f(u.uC, ...f.centre); gl!.uniform2f(u.uR, ...f.radii); gl!.uniform2f(u.uGrid, ...f.grid);
    gl!.uniform1f(u.uSpin, f.spin); gl!.uniform1f(u.uAmp, f.amp); gl!.uniform4f(u.uSign, ...f.sign); gl!.uniform4f(u.uField, ...f.box); gl!.uniform3fv(u.uTint, f.tints); gl!.uniform1f(u.uGround, f.ground); gl!.uniform1i(u.uNeg, +f.neg);
    const [paper, ink] = f.neg ? [INK, NIGHT] : [PAPER, INK]; gl!.uniform3fv(u.uPaper, paper); gl!.uniform3fv(u.uInk, ink);
    gl!.uniform1i(u.uClears, f.clears.length / 4); if (f.clears.length) gl!.uniform4fv(u.uClear, f.clears);
    gl!.uniform1i(u.uWords, +!!f.words); if (f.words) { gl!.activeTexture(gl!.TEXTURE2); gl!.bindTexture(gl!.TEXTURE_2D, f.words.tex); gl!.uniform4f(u.uWordBox, ...f.words.box); }
    gl!.uniform1f(u.uRelief, (4.6 / (p ? 1 : f.open)) * (f === fields[0] ? state.tilt : 1)); gl!.uniform1f(u.uDeep, f.neg ? 0.85 : 0.62); gl!.uniform1i(u.uPlate, +!!p); gl!.uniform1f(u.uIn, (f === fields[0] ? state.intro : 1) * (p ? p.fade : 1));
    const near = p ?? plates.find((q) => q.field === f && q.tone); gl!.uniform1f(u.uSpill, near ? near.fade * (f === fields[0] ? state.intro : 1) : 0);
    if (near) { gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, near.tone); gl!.uniform4f(u.uBox, ...near.box); gl!.uniform4f(u.uClip, ...near.clip); }
    if (p) {
      gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, p.photo); gl!.uniform1f(u.uT, p.t); gl!.uniform1i(u.uFront, p.front);
      gl!.uniform4f(u.uFeather, ...(p.feather.map((v, i) => v * (i % 2 ? p.clip[2] : p.clip[3])) as Box)); gl!.uniform3f(u.uLens, ...(state.lensOn === p ? state.lens : ([0, 0, 0] as [number, number, number])));
    }
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function frame(now: number) {
    queued = 0; if (!alive) return; const y = Math.max(Math.round(top), Math.round(scrollY) - over), dt = last && now - last < 90 ? now - last : 16; last = now; let more = false;
    if (dt > 26) { if (++slow > 24 && cap > 1) { cap = Math.max(1, cap * 0.75); slow = 0; measure(); } } else slow = Math.max(0, slow - 1);
    canvas.style.transform = `translate3d(0,${y - top}px,0)`;
    gl!.viewport(0, 0, canvas.width, canvas.height); gl!.disable(gl!.SCISSOR_TEST); gl!.clearColor(...(PAPER as [number, number, number]), 1); gl!.clear(gl!.COLOR_BUFFER_BIT); gl!.enable(gl!.SCISSOR_TEST);
    gl!.useProgram(press.p); const u = press.at; gl!.uniform1f(u.uDpr, dpr); gl!.uniform1f(u.uH, canvas.height); gl!.uniform2f(u.uOrg, 0, y); gl!.uniform1i(u.uPhoto, 0); gl!.uniform1i(u.uTone, 1); gl!.uniform1i(u.uWord, 2);
    for (const f of fields) {
      if (f.box[1] > y + H + over * 2 || f.box[1] + f.box[3] < y) continue; if (f.mode === MODES.sheet && f.grid[0] > 1 && !still) f.spin = (scrollY - f.box[1]) / H; draw(f, null, y);
      for (const p of plates) if (p.field === f && p.tone) {
        const middle = (p.clip[1] + p.clip[3] / 2 - scrollY) / H, auto = still ? 1 : 1 - smooth(0.52, 0.74, middle), t = p.own ? p.own(auto) : auto; if (t !== p.t) { p.t = t; p.onT?.(t); }
        const seen = p.clip[1] < scrollY + H && p.clip[1] + p.clip[3] > scrollY; if (seen && p.fade < 1) { p.fade = Math.min(1, p.fade + dt / 600); more = true; }
        draw(f, p, y);
      }
    }
    if (more) wake();
  }

  /** Average time of ten frames in a row, in milliseconds. */
  const pace = () => new Promise<number>((done) => { let n = 0, from = 0; const step = (now: number) => { if (!n++) from = now; if (n > 10) return done((now - from) / 10); wake(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  const coarse = () => { cap = 1; measure(); };
  const stop = () => { alive = false; document.documentElement.classList.remove('press-on'); };

  addEventListener('scroll', wake, { passive: true }); new ResizeObserver(() => measure()).observe(root); addEventListener('resize', measure);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  measure(); for (const p of plates) { const go = () => void engrave(p); if (p.img.complete && p.img.naturalWidth) go(); else p.img.addEventListener('load', go, { once: true }); }
  return { fields, plates, state, wake, measure, pace, coarse, stop, field: (id: string) => fields.find((f) => f.el.id === id)!, plate: (key: string) => plates.find((p) => p.key === key)! };
}
export type Press = NonNullable<ReturnType<typeof build>>;
const PAPER = rgb('#f5f8f5'), INK = rgb('#0a2c3a'), NIGHT = rgb('#d9f5e6');
