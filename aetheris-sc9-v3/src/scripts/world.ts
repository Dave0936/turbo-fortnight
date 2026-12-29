import { bounce, paint, type Opening, type V3 } from './light';
import { renderer, type Lit, type Print } from './gl';

export interface Look { wall: string; side?: string; floor: string; ceil: string; sky: V3; show: V3; sun: V3; power: number; k: number; bright: number; court?: boolean; sunOn?: number }
interface Panel { el: HTMLElement; side: string; x: number; y: number; w: number; h: number; room: number }
interface Stop { room: number; panel: number; s: number; x: number; y: number; pan?: { from: number; to: number; over: number } }
export interface World { goto(id: string, smooth?: boolean): void; wake(): void; state: { load: number; run: number; v: number; lift: Float32Array }; rooms: Lit[]; onStop(fn: (key: string) => void): void }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
/** cubic-bezier(0.55, 0, 0.2, 1) */
const glide = (x: number) => { let t = x; for (let i = 0; i < 8; i++) { const u = 1 - t, f = 3 * u * u * t * 0.55 + 3 * u * t * t * 0.2 + t * t * t - x, d = 1.65 * u * u - 2.1 * u * t + 2.4 * t * t; t -= f / Math.max(0.05, d); } t = clamp(t); return 3 * (1 - t) * t * t + t * t * t; };

export function build(walk: HTMLElement, looks: Look[]): World | null {
  const stage = walk.querySelector<HTMLElement>('.stage')!, canvas = stage.querySelector('canvas')!;
  const gfx = renderer(canvas); if (!gfx) return null;
  const sections = [...stage.querySelectorAll<HTMLElement>('.room')];
  const dot = document.querySelector('[data-dot]');
  const planned = [...document.querySelectorAll('.plan a')];
  const rooms: Lit[] = [], panels: Panel[] = [], stops: Stop[] = [], heard: ((k: string) => void)[] = [];
  let W = 0, H = 0, f = 1, T = 1, dpr = 1, total = 0, track: Float32Array = new Float32Array(3), here = 0, cam: V3 = [0, 0, 0];
  let uT = 0, uB = 0, pointer = 0, lean = 0, last = 0, raf = 0, dawn = 0, dawnAt = 0, key = '', slow = 16, beat = 0, flight: { from: V3; at: number; time: number; same: boolean } | null = null;
  const STEP = 8;
  const deep = looks.map((l) => { const p = paint(l.wall); return p[0] * 0.21 + p[1] * 0.72 + p[2] * 0.07 < 0.2; });

  const offset = (el: HTMLElement, root: HTMLElement) => { let x = 0, y = 0, e: HTMLElement | null = el; while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; f = Math.max(W * 0.85, H * 0.62); T = f * 0.11;
    dpr = Math.min(devicePixelRatio || 1, W * H > 2.4e6 ? 1.25 : 2); gfx!.size(W, H, dpr);
    const old = rooms.splice(0); panels.length = 0; stops.length = 0;
    const tall = H >= W, hw = tall ? W * 0.2 : W * 0.135, gap = tall ? 20 : W * 0.055;
    // The part of the screen a panel may use: under the header and above the floor plan.
    uT = tall ? H / 2 - 78 : Math.min(0.36 * H, H / 2 - 82); uB = tall ? 62 - H / 2 : Math.min(-0.355 * H, 0);
    const low = !tall && (H < 560 || W < 900); if (low) uB = 24 - H / 2;
    const tag = stage.querySelector<HTMLElement>('.line')!, tagline = tag.offsetTop + tag.offsetHeight;
    // Where panels run taller than the screen every room shares the deepest floor, so no doorway has a step in it.
    const deepest = tall || low ? Math.min(...sections.slice(1).flatMap((sec) => [...sec.querySelectorAll<HTMLElement>('.panel')].map((el) => (el.offsetHeight > uT - uB ? uT : (uT - uB + el.offsetHeight) / 2) - el.offsetHeight - 0.055 * H))) : 0;
    let z = 0;
    sections.forEach((sec, i) => {
      const L = looks[i], hero = i === 0, lastRoom = i === sections.length - 1;
      let left = -hw - gap, right = hw + gap, floor = Math.min(-0.4 * H, deepest);
      const mine: Panel[] = [...sec.querySelectorAll<HTMLElement>('.panel')].map((el) => {
        const w = el.offsetWidth, h = el.offsetHeight, side = el.dataset.side!;
        const top = hero ? 0 : h > uT - uB ? uT : (uT + uB + h) / 2;
        let x: number;
        if (side === 'c') { x = -w / 2; if (lastRoom) { right = w / 2 + gap * 1.4; left = -w / 2 - gap; } }
        else if (side === 'l') { x = left - w; left = x - gap * 2.3; }
        else { x = right; right = x + w + gap * 2.3; }
        if (!hero) floor = Math.min(floor, top - h - 0.055 * H);
        return { el, side, x, y: top, w, h, room: i };
      });
      const yC = hero ? (tall ? 0.58 : 0.53) * H : (low ? 0.52 : 0.425) * H, top = hero ? (tall ? Math.min(0.115 * H, yC - tagline - 0.03 * H) : 0.2 * H) : 0.27 * H;
      if (hero) { mine[0].y = yC; floor = yC - mine[0].h; }
      const depth = hero ? 2.45 * f : 2.1 * f, kSun = Math.min(L.k, (depth - 1.1 * f) / (yC - floor)), z0 = z, z1 = z + depth; z = z1 + T;
      const half = 0.66 * W, first = mine[0], end = mine[mine.length - 1];
      // Corners stay clear of the header at both ends of the room.
      const near = hero ? -half : first.x + first.w / 2 - 0.475 * W, far = hero ? half : end.x + end.w / 2 + 0.485 * W;
      const room: Lit = {
        x0: Math.min(-half, near, ...mine.map((p) => p.x - (hero ? 0 : gap))), x1: Math.max(half, far, ...mine.map((p) => p.x + p.w + (hero ? 0 : gap))), yF: floor, yC, z0, z1,
        door: lastRoom ? null : { hw, top }, paint: { wall: paint(L.wall), side: paint(L.side ?? L.wall), floor: paint(L.floor), ceil: paint(L.ceil) },
        sun: { k: kSun, col: L.sun, power: L.power }, sky: L.sky, openings: [], prints: [], rects: [], court: !!L.court,
        sunOn: hero ? dawn : L.sunOn ?? 1, expo: 1, show: L.show, slope: 0, kNow: kSun, beyond: [0, 0, 0], amb: [1, 1, 1], seed: i * 0.37,
      };
      const place = (p: Panel, el: HTMLElement) => { const o = offset(el, p.el); return { x0: p.x + o.x, x1: p.x + o.x + o.w, y1: p.y - o.y, y0: p.y - o.y - o.h }; };
      for (const p of mine) {
        for (const fig of p.el.querySelectorAll<HTMLElement>('[data-print]')) {
          const img = fig.querySelector('img')!, before = old[i]?.prints.find((q) => q.img === img);
          room.prints.push({ ...place(p, fig), img, tex: before?.tex, busy: before?.busy, ratio: before?.ratio });
        }
        for (const el of p.el.querySelectorAll<HTMLElement>('[data-light]')) {
          if (!el.offsetWidth) continue;
          const r = place(p, el), kind = el.dataset.light!; let share = 1;
          if (kind === 'letters') { room.text = r; share = 0.5; }
          else if (kind === 'blades') { room.blades = { ...r, n: +el.dataset.n!, open: 0.5 }; share = 0.5; }
          else if (kind === 'discs') {
            const n = 6, cw = (r.x1 - r.x0) / n, ch = (r.y1 - r.y0) / 2, rad = Math.min(cw, ch) * 0.42, d = new Float32Array(48);
            for (let c = 0; c < 12; c++) { d[c * 4] = r.x0 + cw * ((c % n) + 0.5); d[c * 4 + 1] = r.y1 - ch * (Math.floor(c / n) + 0.5); d[c * 4 + 2] = rad; d[c * 4 + 3] = rad; }
            room.discs = d; share = 0.5;
          } else if (kind === 'disc') {
            const d = room.discs ?? new Float32Array(48); d.set([(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.x1 - r.x0) / 2, 0]); room.discs = d; share = 0.78;
          } else if (kind === 'run') {
            room.run = { ...r, x0: room.x0, at: room.rects.length }; room.rects.push([0, 1, r.y0, r.y1]); share = 0;
          } else if (kind === 'panes') {
            const g = 0.02 * f, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2; for (const [a, b] of [[r.x0, cx - g], [cx + g, r.x1]]) for (const [c, e] of [[r.y0, cy - g], [cy + g, r.y1]]) room.rects.push([a, b, c, e]);
          } else { room.rects.push([r.x0, r.x1, r.y0, r.y1]); }
          room.openings.push({ ...r, share } as Opening);
        }
      }
      // Every room also has a long skylight nearer its entrance: a band of sun on the floor, and most of the daylight.
      if (!L.court) {
        const reach = (yC - floor) * kSun, d0 = Math.min(depth - 0.62 * f, reach + (hero ? 0.5 : 0.42) * f), m = 0.12 * f;
        const r = { x0: room.x0 + m, x1: room.x1 - m, y1: yC - d0 / kSun, y0: yC - (d0 + 0.5 * f) / kSun };
        room.rects.push([r.x0, r.x1, r.y0, r.y1]); room.openings.push({ ...r, share: 1 });
      }
      rooms.push(room); panels.push(...mine);
    });

    // Light first, then what each doorway shows of the next room.
    gfx!.rooms(rooms.length);
    const mean = rooms.map((r, i) => {
      const m = bounce(r, r.court), c: V3 = [0, 0, 0]; gfx!.maps(i, m);
      for (let p = 0; p < 100; p++) for (let q = 0; q < 3; q++) c[q] += (m[p * 4 + q] + m[(600 + p) * 4 + q]) / 100;
      // Exposure is set per room, the way a photographer would, so every screen shape gets the same picture.
      r.expo = looks[i].bright / (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15); return c.map((v) => v * r.expo) as V3;
    });
    rooms.forEach((r, i) => { const n = Math.min(rooms.length - 1, i + 1); r.amb = mean[i]; r.beyond = mean[n].map((c, q) => c * rooms[n].paint.wall[q] * 0.6 + mean[i][q] * r.paint.wall[q] * 0.4) as V3; });
    if (rooms[0].text) letters(rooms[0].text!, stage.querySelector<HTMLElement>('[data-light="letters"]')!);
    path(); prints();
  }

  /** The name is cut through the roof. Letters with a closed middle keep a bridge, as they would in a real slab. */
  function letters(r: { x0: number; x1: number; y0: number; y1: number }, el: HTMLElement) {
    const pad = (r.x1 - r.x0) * 0.02; r.x0 -= pad; r.x1 += pad; r.y0 -= pad; r.y1 += pad;
    const c = document.createElement('canvas'), w = 2048, s = w / (r.x1 - r.x0); c.width = w; c.height = Math.round((r.y1 - r.y0) * s);
    const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    for (const line of el.querySelectorAll<HTMLElement>('[data-line]')) {
      const o = offset(line, el), cs = getComputedStyle(line), size = parseFloat(cs.fontSize) * s, gapPx = (parseFloat(cs.letterSpacing) || 0) * s;
      g.font = `800 ${size}px "Commissioner Cut"`; let x = (o.x + pad) * s; const text = line.textContent!.trim(); const base = (o.y + pad) * s + o.h * s / 2 + size * 0.35;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], adv = i < text.length - 1 ? g.measureText(ch + text[i + 1]).width - g.measureText(text[i + 1]).width : g.measureText(ch).width;
        g.fillStyle = '#fff'; g.fillText(ch, x, base); g.fillStyle = '#000'; const b = size * 0.042;
        if (ch === 'A') g.fillRect(x + adv * 0.5 - b / 2, base - size * 0.72, b, size * 0.6);
        if (ch === 'R') g.fillRect(x + size * 0.255, base - size * 0.73, b, size * 0.42);
        if (ch === '9') g.fillRect(x + size * 0.3, base - size * 0.74, b, size * 0.5);
        x += adv + gapPx;
      }
    }
    gfx!.letters(c);
  }

  /** The walk: straight through every doorway, with a pause in front of each picture. Sideways, up and down, never turning. */
  function path() {
    const p: [number, number, number, number][] = []; let s = 0, at: V3 = [0, 0, 0];
    const to = (x: number, y: number, z: number, hold = 0) => {
      if (p.length) s += Math.hypot((x - at[0]) * 0.52, (y - at[1]) * 0.9, (z - at[2]) * 0.32);
      at = [x, y, z]; p.push([s, x, y, z]); if (hold) { s += hold; p.push([s, x, y, z]); }
    };
    const tall = H >= W, first = rooms[0];
    to(0, 0, first.z1 - (tall ? 1.45 : 1.62) * f, 0.18 * H); stops.push({ room: 0, panel: 0, s: 0, x: 0, y: 0 });
    let index = 0;
    rooms.forEach((r, i) => {
      if (i === 0) { index = 1; return; }
      to(0, 0, r.z0 + 0.12 * f);
      const mine = panels.filter((q) => q.room === i);
      mine.forEach((q) => {
        // A panel wider or taller than the screen is walked along, or down, instead of being shrunk.
        const c = q.x + q.w / 2, side = Math.max(0, (q.w - W + 2 * 20) / 2), over = Math.max(0, q.h - (uT - uB)), x = c - side;
        to(x, 0, r.z1 - f, 0.38 * H); stops.push({ room: i, panel: index++, s: s - 0.19 * H, x, y: 0 });
        if (side) to(c + side, 0, r.z1 - f, 0.2 * H);
        if (over) { const from = s; to(c + side, -over, r.z1 - f, 0.2 * H); stops[stops.length - 1].pan = { from, to: s - 0.1 * H, over }; if (q !== mine[mine.length - 1]) to(c + side, 0, r.z1 - f); }
      });
      if (r.door) { to(0, 0, r.z1 - 0.62 * f); to(0, 0, r.z1 + T); }
    });
    const n = Math.ceil(s / STEP) + 1, raw = new Float32Array(n * 3); let k = 0;
    for (let i = 0; i < n; i++) { const q = i * STEP; while (k < p.length - 2 && p[k + 1][0] < q) k++; const a = p[k], b = p[k + 1], u = clamp((q - a[0]) / Math.max(1e-6, b[0] - a[0])); for (let c = 0; c < 3; c++) raw[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * u; }
    // Two passes of a moving average round every corner off.
    track = raw; const R = Math.round((0.085 * H) / STEP);
    for (let pass = 0; pass < 2; pass++) { const out = new Float32Array(track.length); for (let c = 0; c < 3; c++) { let sum = 0; const get = (i: number) => track[clamp(i, 0, n - 1) * 3 + c]; for (let i = -R; i <= R; i++) sum += get(i); for (let i = 0; i < n; i++) { out[i * 3 + c] = sum / (2 * R + 1); sum += get(i + R + 1) - get(i - R); } } track = out; }
    total = s; walk.style.height = `${Math.round(total + H)}px`;
  }
  const locate = (s: number): V3 => { const q = clamp(s, 0, total) / STEP, i = Math.min(Math.floor(q), track.length / 3 - 2), u = q - i; return [0, 1, 2].map((c) => track[i * 3 + c] * (1 - u) + track[(i + 1) * 3 + c] * u) as V3; };

  /** Photographs are sent to the graphics card when their room comes near. */
  function prints() {
    const now = rooms.findIndex((r) => r.z1 > cam[2]);
    rooms.forEach((r, i) => { for (const q of r.prints) if (!q.tex && !q.busy && (i <= now + 1 || i === rooms.length - 1 || settled)) load(q); });
  }
  let settled = false;
  async function load(q: Print) {
    q.busy = true; q.img.loading = 'eager';
    try { await q.img.decode(); } catch { await new Promise((ok) => { q.img.onload = ok; setTimeout(ok, 4000); }); }
    const live = rooms.flatMap((r) => r.prints).find((p) => p.img === q.img); if (!live || live.tex) return;
    // Where a photograph can't be handed to the graphics card, the picture element itself shows in the same place.
    try { if (!q.img.naturalWidth) throw 0; gfx!.upload(live, q.img); } catch { live.tex = undefined; q.img.style.opacity = '1'; } wake();
  }

  function frame(now: number) {
    raf = 0; const gapMs = now - last, dt = Math.min(0.05, gapMs / 1000 || 0.016); last = now; let moving = false;
    // If this machine can't keep up, draw fewer pixels rather than fewer frames.
    if (gapMs < 200) { slow += (gapMs - slow) * 0.06; if (++beat > 40 && slow > 24 && dpr > 1) { dpr = Math.max(1, dpr * 0.75); gfx!.size(W, H, dpr); beat = 0; slow = 16; } }
    const want = clamp(scrollY - walk.offsetTop, 0, total);
    here += (want - here) * (1 - Math.exp(-dt * 11)); if (Math.abs(want - here) > 0.3) moving = true; else here = want;
    lean += (pointer - lean) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(pointer - lean) > 0.001) moving = true;
    cam = locate(here);
    if (flight) {
      const u = clamp((now - flight.at) / flight.time), e = glide(u), to = cam, a = flight.from;
      // Between rooms the camera first returns to the axis, goes through the doorways, then steps aside to the picture.
      const go = (i: number) => (flight!.same ? a[i] + (to[i] - a[i]) * e : a[i] * (1 - smooth(u / 0.3)) + to[i] * smooth((u - 0.7) / 0.3));
      cam = [go(0), go(1), a[2] + (to[2] - a[2]) * e]; if (u < 1) moving = true; else flight = null;
    }
    const first = rooms[0];
    if (dawnAt) { const t = clamp((now - dawnAt) / 2600), e = 1 - (1 - t) ** 4; dawn = clamp(t * 3); first.kNow = first.sun.k * (0.35 + 0.65 * e); first.sunOn = dawn; first.slope = (1 - e) * -0.7; if (t < 1) moving = true; else { dawnAt = 0; } }
    rooms.forEach((r, i) => {
      if (i === 0 && dawnAt) return;
      const away = clamp((r.z1 - cam[2]) / f - (i ? 1 : H >= W ? 1.45 : 1.62), -1, 1.4);
      r.slope = (i ? 0.13 : 0.3) * away + lean * 0.06; r.kNow = r.sun.k;
    });
    dress(); gfx!.draw(rooms, cam, W, H, f, T); place();
    const near = stops.reduce((m, q) => (Math.abs(q.s - here) < Math.abs(m.s - here) ? q : m), stops[0]);
    if (!flight && Math.abs(near.s - here) < 0.3 * H) { const k = panels[near.panel].el.dataset.key ?? ''; if (k !== key) { key = k; heard.forEach((fn) => fn(k)); } }
    const at = Math.max(0, rooms.findIndex((r) => r.z1 + T > cam[2]));
    if (document.documentElement.dataset.room !== String(at)) { document.documentElement.dataset.room = String(at); planned.forEach((a, k) => (k === at ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'))); prints(); }
    if (dot) { const r = rooms[at]; dot.setAttribute('transform', `translate(${(1 + at * 26 + 26 * clamp((cam[2] - r.z0) / (r.z1 - r.z0))).toFixed(1)} ${(20 + 15 * clamp(cam[0] / Math.max(r.x1, -r.x0), -1, 1)).toFixed(1)})`); }
    // The header reads against whatever is behind it: the pale roof, or the painted wall once that has filled the view.
    const wall = rooms[at], dz = wall.z1 - cam[2], roof = H / 2 - ((wall.yC - cam[1]) * f) / Math.max(1, dz), over = roof < 34 && dz > 0.16 * f && deep[at] ? 'wall' : 'roof';
    if (document.documentElement.dataset.over !== over) document.documentElement.dataset.over = over;
    if (moving) wake();
  }

  /** What the page's controls do to the light. */
  const state = { load: 1, run: 1, v: 0, lift: new Float32Array(12).fill(1) };
  function dress() {
    for (const r of rooms) {
      if (r.blades) r.blades.open = 0.07 + 0.6 * state.load;
      if (r.discs && r.discs[15]) for (let i = 0; i < 12; i++) r.discs[i * 4 + 2] = r.discs[i * 4 + 3] * state.lift[i];
      if (r.run) { const w = 0.028 * f, blur = 0.1 * f * state.v, x = r.run.x0 + w + (r.run.x1 - w - r.run.x0) * state.run; r.rects[r.run.at] = [x - w - blur, x, r.run.y0, r.run.y1]; }
    }
  }

  /** Real text and controls sit on the walls: scaled with the camera and cut off by the doorways in front of them. */
  function place() {
    const at = Math.max(0, rooms.findIndex((r) => r.z1 > cam[2] + 1));
    let x0 = 0, x1 = W, y0 = 0, y1 = H, room = -1;
    for (const p of panels) {
      if (p.room !== room) {
        room = p.room; const d = rooms[room - 1];
        if (room > at && d?.door) { for (const zz of [d.z1, d.z1 + T]) { const k = f / Math.max(1, zz - cam[2]); if (zz <= cam[2]) continue; x0 = Math.max(x0, W / 2 + (-d.door.hw - cam[0]) * k); x1 = Math.min(x1, W / 2 + (d.door.hw - cam[0]) * k); y0 = Math.max(y0, H / 2 - (d.door.top - cam[1]) * k); y1 = Math.min(y1, H / 2 - (d.yF - cam[1]) * k); } }
      }
      const r = rooms[p.room], dz = r.z1 - cam[2], s = f / dz, X = W / 2 + (p.x - cam[0]) * s, Y = H / 2 - (p.y - cam[1]) * s, st = p.el.style;
      const seen = p.room >= at && dz > 4 && s > 0.2 && s < 9 && X < x1 && X + p.w * s > x0 && Y < y1 && Y + p.h * s > y0 && x1 > x0;
      if (!seen) { if (st.opacity !== '0') { st.opacity = '0'; st.pointerEvents = 'none'; } continue; }
      st.transform = `translate(${X.toFixed(2)}px,${Y.toFixed(2)}px) scale(${s.toFixed(4)})`;
      st.opacity = String(clamp((s - 0.2) * 6));
      const cut = p.room > at; st.clipPath = cut ? `inset(${Math.max(0, (y0 - Y) / s).toFixed(1)}px ${Math.max(0, (X + p.w * s - x1) / s).toFixed(1)}px ${Math.max(0, (Y + p.h * s - y1) / s).toFixed(1)}px ${Math.max(0, (x0 - X) / s).toFixed(1)}px)` : 'none';
      st.pointerEvents = s > 0.55 && s < 1.5 ? 'auto' : 'none';
    }
  }

  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopFor(el: Element) { const p = panels.findIndex((q) => q.el === el || q.el.contains(el)); if (p >= 0) return stops.find((q) => q.panel === p); const i = sections.findIndex((q) => q === el); return stops.find((q) => q.room === i); }
  const tallScreen = () => H >= W;
  const leap = (s: number) => { here = clamp(s, 0, total); scrollTo({ top: walk.offsetTop + s, behavior: 'instant' }); wake(); };
  function goto(id: string, glideThere = true) {
    const el = document.getElementById(id); if (!el) return; const s = stopFor(el);
    if (!s) { el.scrollIntoView(); return; }
    if (glideThere) {
      const of = (z: number) => rooms.findIndex((r) => r.z1 + T > z), a = of(cam[2]);
      flight = { from: [...cam] as V3, at: performance.now(), time: Math.min(2600, 1100 + 300 * Math.abs(a - s.room)), same: a === s.room };
    }
    leap(s.s);
  }
  /** Keyboard focus brings its panel, and the right part of a tall panel, in front of the visitor. */
  function follow(el: HTMLElement) {
    const s = stopFor(el); if (!s || el.tabIndex < 0) return; const b = el.getBoundingClientRect(), p = panels[s.panel]; stage.scrollTop = 0; stage.scrollLeft = 0;
    if (Math.abs(s.s - here) < 1.5 * H && b.top >= 0 && b.left >= 0 && b.right <= W && b.bottom <= H - (tallScreen() ? 50 : 4)) return;
    const o = offset(el, p.el), down = s.pan ? clamp(uB + 24 - (p.y - o.y - o.h), 0, s.pan.over) : 0;
    leap(down && s.pan ? s.pan.from + (s.pan.to - s.pan.from) * (down / s.pan.over) : s.s);
  }

  layout(); here = clamp(scrollY - walk.offsetTop, 0, total); cam = locate(here);
  if (here < H) { dawnAt = performance.now() + 150; } else dawn = 1;
  rooms[0].sunOn = dawn;
  let timer = 0, w0 = innerWidth, h0 = innerHeight;
  addEventListener('resize', () => { if (innerWidth === w0 && Math.abs(innerHeight - h0) < 130 && matchMedia('(pointer: coarse)').matches) return; clearTimeout(timer); timer = window.setTimeout(() => { w0 = innerWidth; h0 = innerHeight; const share = here / total; layout(); scrollTo({ top: walk.offsetTop + share * total, behavior: 'instant' }); here = share * total; wake(); }, 140); });
  addEventListener('scroll', wake, { passive: true });
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { pointer = (e.clientX / W) * 2 - 1; wake(); }, { passive: true });
  stage.addEventListener('focusin', (e) => follow(e.target as HTMLElement));
  canvas.addEventListener('webglcontextlost', (e) => {
    // A lost graphics context gets one more try; after that this visit uses the plain page.
    e.preventDefault(); try { sessionStorage.lost = String(+(sessionStorage.lost || 0) + 1); } catch { document.documentElement.classList.remove('walk'); return; } location.reload();
  });
  setTimeout(() => { settled = true; prints(); }, 1800);
  wake();
  return { goto, wake, rooms, state, onStop: (fn) => heard.push(fn) };
}
