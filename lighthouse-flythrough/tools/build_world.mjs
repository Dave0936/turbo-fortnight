// Offline world builder: contour DEM -> 3-D density field -> surface-nets mesh + scatter + masks.
// Output: assets/world.bin + assets/world.json (loaded by src/main.js)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import { gn, fbm, facet, h1, clamp, sstep, lerp, rng } from './noise.mjs';
import { CONFIG } from '../src/main.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const S = CONFIG.metresPerSketchPixel, VS = CONFIG.terrainHeightScale;
const VOX = +(process.env.VOX || 0.42);

// ---------- DEM ----------
const meta = JSON.parse(fs.readFileSync(ROOT + '/assets/dem.json')); const { w: W, h: H } = meta; const [LX, LY] = meta.lighthouse;
const raw = fs.readFileSync(ROOT + '/assets/dem.bin'); const demAll = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const dem = demAll.subarray(0, W*H), shorePx = demAll.subarray(W*H, 2*W*H), bay = demAll.subarray(2*W*H);
const samp = (A, x, z) => { let u = x/S + LX, v = z/S + LY; u = clamp(u, 0, W-1.001); v = clamp(v, 0, H-1.001); const i = u|0, j = v|0, fu = u-i, fv = v-j, k = j*W+i; return (A[k]*(1-fu)+A[k+1]*fu)*(1-fv)+(A[k+W]*(1-fu)+A[k+W+1]*fu)*fv; };
const blur = (A, r) => { const T = new Float32Array(W*H), O = new Float32Array(W*H); let src = A;
  for (let it = 0; it < 2; it++) { for (let y = 0; y < H; y++) { let s = 0; const o = y*W; for (let x = -r; x <= r; x++) s += src[o+clamp(x,0,W-1)]; for (let x = 0; x < W; x++) { T[o+x] = s/(2*r+1); s += src[o+Math.min(W-1,x+r+1)] - src[o+Math.max(0,x-r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += T[clamp(y,0,H-1)*W+x]; for (let y = 0; y < H; y++) { O[y*W+x] = s/(2*r+1); s += T[Math.min(H-1,y+r+1)*W+x] - T[Math.max(0,y-r)*W+x]; } } src = O; } return Float32Array.from(O); };
const demB = blur(dem, 2), slope = new Float32Array(W*H), rock = new Float32Array(W*H), outc = new Float32Array(W*H);
for (let y = 1; y < H-1; y++) for (let x = 1; x < W-1; x++) { const k = y*W+x; slope[k] = Math.hypot(demB[k+1]-demB[k-1], demB[k+W]-demB[k-W]) * .5 * VS / S; }
const slopeB = blur(slope, 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y*W+x, wx = (x-LX)*S, wz = (y-LY)*S, sl = slopeB[k], sh = shorePx[k]*S;
  const n = fbm(wx/26, 3.1, wz/26, 4), n2 = fbm(wx/9, 7.7, wz/9, 3);
  let r = sstep(.78, 1.15, sl + n*.35);
  const o = sstep(.10, .30, n + n2*.35 + (sl-.62)*.75) * sstep(.22, .5, sl); outc[k] = o * (1-r);
  r = Math.max(r, o*.75);
  r = Math.max(r, sstep(9, 1.5, sh + n*5) * (1-bay[k]) * .95);            // rocky headland shore
  const d = Math.hypot(wx, wz); r *= sstep(16.5, 21, d); outc[k] *= sstep(19, 24, d); rock[k] = r; }
const demTop = (() => { const r = 6, T = new Float32Array(W*H), O = new Float32Array(W*H); for (let y=0;y<H;y++) for (let x=0;x<W;x++){let m=-99;for(let i=Math.max(0,x-r);i<=Math.min(W-1,x+r);i++)m=Math.max(m,dem[y*W+i]);T[y*W+x]=m;} for (let y=0;y<H;y++) for (let x=0;x<W;x++){let m=-99;for(let j=Math.max(0,y-r);j<=Math.min(H-1,y+r);j++)m=Math.max(m,T[j*W+x]);O[y*W+x]=m;} return blur(O,4); })();
const rockB = blur(rock, 1), outB = blur(outc, 1);

// ---------- islets / sea stacks traced from the sketch: [px,py, rx,rz (m), height (m), yaw] ----------
const STACKS = [[236,289,7,4,7,.8],[248,274,2.6,2.2,3,0],[310,216,2.6,2,2.6,0],[328,220,4.4,2.6,3.6,.2],[104,505,8,5,13,.7],[85,509,3.2,2.6,4,0],[104,546,4.6,4,7,.3],[134,565,6,4,6.5,.2],[129,482,2,1.8,2.5,0],
 [153,755,9.5,7.2,21,.9],[137,737,4,3,5.5,.4],[142,716,2.4,2,2.6,0],[179,778,6.6,4.4,9,.5],[199,783,3,2.6,3.6,0],[234,778,3.6,3,4.6,0],[128,775,2.2,2,2,0],[165,634,2.2,2,2.4,0],[173,665,2.2,2,2.6,0],[157,684,2.4,2,3,0],
 [389,940,8.0,4.6,9.5,-.35],[378,948,3.4,2.8,5.2,.4],[409,927,2.4,2.2,2.6,0],[421,930,2.2,2,2,0],[701,423,4.4,3,3.6,.9],[688,436,5,3.2,3.8,.9],[707,407,3,2.2,2.6,.4],[679,780,3.4,4.2,4.2,.2]]
 .map(([px,py,rx,rz,h,a]) => ({ x:(px-LX)*S, z:(py-LY)*S, rx, rz, h, c:Math.cos(a), s:Math.sin(a), sd:h1(px*3.3+py) }));

// ---------- density ----------
const wo = [0,0,0];
export const attr = { cav: 0, tone: 0, R: 0 };
/** rock relief in metres (positive = outward): dipping strata ledges + three scales of tilted fracture blocks */
function relief(x, y, z) {
  const ys = y + .26*x + .14*z + 1.6*gn(x/34, y/34, z/34);                         // dipping strata
  const jx = x + .7*gn(x/8,y/12,z/8) + .22*y, jz = z + .7*gn(x/8+40,y/12,z/8) - .10*y;  // joints lean slightly
  const brk = sstep(-.35, .45, gn(x/19+7, y/23, z/19));                             // slabby <-> shattered zones
  let D = 1.4*gn(x/15, y/46, z/15);
  facet(jx/9.5, ys/12.5, jz/9.5, 1.05, wo); const c0 = wo[1], t0 = wo[2]; D += wo[0]*4.6 - .7*(1-sstep(0,.05,c0));
  let u = ys/4.4 + .22*gn(x/17, 3, z/17), L = Math.floor(u), f = u-L; D += (lerp(h1(L), h1(L+1), sstep(.92,1,f))-.5)*1.25;
  facet(jx/3.6, ys/4.6, jz/3.6, 1.0, wo); const c1 = wo[1], t1 = wo[2]; D += (wo[0]*1.75 - .30*(1-sstep(0,.08,c1)))*lerp(.45,1.15,brk);
  facet(jx/1.45, ys/1.55, jz/1.45, .9, wo); const c2 = lerp(1,wo[1],lerp(.35,1,brk)), t2 = wo[2]; D += wo[0]*.55*lerp(.22,1.1,brk);
  attr.cav = clamp(.35 + .65*Math.min(sstep(0,.10,c0), .3+.7*sstep(0,.13,c1), .55+.45*sstep(0,.15,c2)) - .22*(1-sstep(-1.8,.4,D)));
  attr.tone = clamp(.34*t0 + .30*t1 + .22*t2 + .14*h1(L+5));
  return D;
}
export function dens(x, y, z) {
  const R0 = samp(rockB, x, z); let R = R0, wx = 0, wz = 0;
  if (R0 > .02) { const a = Math.min(R0, 1)*sstep(-1, 7, samp(shorePx, x, z)*S*1.2 + 4);
    wx = a*(5.0*gn(x/27, y/95, z/27+5) + 1.0*gn(x/10, y/26, z/10)); wz = a*(5.0*gn(x/27+31, y/95, z/27) + 1.0*gn(x/10, y/26+9, z/10)); }
  const X = x+wx, Z = z+wz, hgt = samp(dem, X, Z)*VS, sl = samp(slopeB, X, Z);
  R = Math.max(R0*.6, samp(rockB, X, Z));
  let f = (hgt + samp(outB, x, z)*(1.1+1.5*gn(x/7,1,z/7)) - y) / Math.sqrt(1 + sl*sl);
  attr.cav = 1; attr.tone = .5; attr.R = R;
  // stacks
  let fs = -99, fh = 1, fr = 5; for (const k of STACKS) { const dx = x-k.x, dz = z-k.z; if (dx*dx+dz*dz > 380) continue;
    const a = (dx*k.c+dz*k.s), b = (-dx*k.s+dz*k.c), yy = Math.max(y,0)/k.h, lean = yy*k.rx*(k.sd-.5)*.9;
    const ea = Math.abs((a-lean)/k.rx), eb = Math.abs(b/k.rz), d = Math.pow(ea**2.6+eb**2.6, 1/2.6) + .10*(ea+eb) - .08, r = y < 0 ? 1.10 - y*.12 : 1.10 - .92*Math.pow(yy, .80+.35*k.sd); const v = Math.min((r-d)*Math.min(k.rx,k.rz)*.80, (k.h-y)*.9); if (v > fs) { fs = v; fh = k.h; fr = Math.min(k.rx,k.rz); } }
  if (fs > f) { attr.R = R = 1; }
  if (f > 6 || (f < -6 && fs < -6)) { return Math.max(f, fs); }
  let g = 0; if (R > .02) { g = relief(x, y, z); attr.cav = lerp(1, attr.cav, R); }
  const soft = (1-R) * (.28*fbm(x/7, 1, z/7, 3) + .10*gn(x/1.1, 2, z/1.1)) * sstep(15, 24, Math.hypot(x, z));
  // calm the relief near the lip and never let blocks stand proud of the local plateau: no pinnacles
  const crest = samp(demTop, x, z)*VS, lip = .22 + .78*sstep(.5, 10, crest - y);
  f += g*R*Math.min(1, .22+sl*.70)*lip + soft;
  f = Math.min(f, crest + .7 + .5*gn(x/3.1, 5, z/3.1) - y);
  if (fs > -6) f = Math.max(f, Math.min(fs + g*clamp(fr/15,.16,.37)*(.34+.66*sstep(0, .45, 1-Math.max(y,0)/fh)), fh*1.03 - y));
  return f;
}

// ---------- voxel grid ----------
const X0 = (100-LX)*S - 16, X1 = (735-LX)*S + 10, Z0 = (212-LY)*S - 10, Z1 = (948-LY)*S + 10, Yb = -3.2, Yt = 100*VS + 6;
const nx = Math.ceil((X1-X0)/VOX), ny = Math.ceil((Yt-Yb)/VOX), nz = Math.ceil((Z1-Z0)/VOX), Q = 64/VOX;

if (!isMainThread) {
  const { sab, id, n, mm } = workerData; const V = new Int8Array(sab), M = new Float32Array(mm), half = W*H;
  for (let k = id; k < nz; k += n) { const z = Z0+k*VOX;
    for (let i = 0; i < nx; i++) { const x = X0+i*VOX; const c = Math.round(clamp(z/S+LY,0,H-1))*W+Math.round(clamp(x/S+LX,0,W-1));
      let lo = M[c]*VS-5.5, hi = M[half+c]*VS+5.5; const flat = rockB[c] < .01 && M[half+c]-M[c] < 9; if (flat) { lo += 4; hi -= 4; }
      for (const s of STACKS) if ((x-s.x)**2+(z-s.z)**2 < 300) { lo = Math.min(lo, -3.3); hi = Math.max(hi, s.h+3); }
      for (let j = 0; j < ny; j++) { const y = Yb+j*VOX; const o = (k*ny+j)*nx+i; V[o] = y < lo ? 127 : y > hi ? -127 : clamp(Math.round(dens(x,y,z)*Q), -127, 127); } } }
  parentPort.postMessage(1);
} else await main();

async function main() {
  const t0 = Date.now(), log = (...a) => console.log(((Date.now()-t0)/1000).toFixed(1)+'s', ...a);
  // min / max filtered DEM for band culling
  const mm = new SharedArrayBuffer(W*H*8), M = new Float32Array(mm); { const r = 13; const T = new Float32Array(W*H), T2 = new Float32Array(W*H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 1e9, b = -1e9; for (let i = Math.max(0,x-r); i <= Math.min(W-1,x+r); i++) { const v = dem[y*W+i]; if (v<a)a=v; if(v>b)b=v; } T[y*W+x]=a; T2[y*W+x]=b; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 1e9, b = -1e9; for (let j = Math.max(0,y-r); j <= Math.min(H-1,y+r); j++) { const k=j*W+x; if (T[k]<a)a=T[k]; if(T2[k]>b)b=T2[k]; } M[y*W+x]=a; M[W*H+y*W+x]=b; } }
  log('grid', nx, ny, nz, (nx*ny*nz/1e6|0)+'M');
  const sab = new SharedArrayBuffer(nx*ny*nz), V = new Int8Array(sab), n = 4;
  await Promise.all(Array.from({ length: n }, (_, id) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { sab, id, n, mm } }); w.on('message', ok); w.on('error', no); })));
  log('density');
  // despike: carve solid voxels that have almost no solid neighbours two cells out (thin stalactites / slivers)
  { const kill = []; for (let it = 0; it < 2; it++) { kill.length = 0; for (let k = 2; k < nz-2; k++) for (let j = 6; j < ny; j++) for (let i = 2, o = (k*ny+j)*nx+2; i < nx-2; i++, o++) { const v = V[o]; if (v <= 0 || v === 127) continue; const z2 = 2*nx*ny; const c = (V[o-2]>0)+(V[o+2]>0)+(V[o-z2]>0)+(V[o+z2]>0)+(V[o-2-z2]>0)+(V[o+2-z2]>0)+(V[o-2+z2]>0)+(V[o+2+z2]>0); if (c <= 2) kill.push(o); } for (const o of kill) V[o] = -24; } log('despiked', kill.length); }
  // ---------- surface nets ----------
  const pos = [], idmap = new Int32Array(nx*ny*2).fill(-1); const quads = []; const sx = 1, sy = nx, sz = nx*ny; let nv = 0; const at = (i,j,k) => V[(k*ny+j)*nx+i];
  const prev = new Int32Array(nx*ny), cur = new Int32Array(nx*ny); prev.fill(-1);
  for (let k = 0; k < nz-1; k++) { cur.fill(-1);
    for (let j = 0; j < ny-1; j++) for (let i = 0, o = (k*ny+j)*nx; i < nx-1; i++, o++) {
      const a = V[o], b = V[o+1], c = V[o+sy], d = V[o+sy+1], e = V[o+sz], f = V[o+sz+1], g = V[o+sz+sy], h = V[o+sz+sy+1];
      const m = (a>0)|(b>0)<<1|(c>0)<<2|(d>0)<<3|(e>0)<<4|(f>0)<<5|(g>0)<<6|(h>0)<<7; if (m === 0 || m === 255) continue;
      let px=0,py=0,pz=0,cn=0; const E = (p,q,x0,y0,z0,ax) => { if ((p>0)!==(q>0)) { const t = p/(p-q); px += x0+(ax===0?t:0); py += y0+(ax===1?t:0); pz += z0+(ax===2?t:0); cn++; } };
      E(a,b,0,0,0,0);E(c,d,0,1,0,0);E(e,f,0,0,1,0);E(g,h,0,1,1,0);E(a,c,0,0,0,1);E(b,d,1,0,0,1);E(e,g,0,0,1,1);E(f,h,1,0,1,1);E(a,e,0,0,0,2);E(b,f,1,0,0,2);E(c,g,0,1,0,2);E(d,h,1,1,0,2);
      pos.push(X0+(i+px/cn)*VOX, Yb+(j+py/cn)*VOX, Z0+(k+pz/cn)*VOX); const id = nv++, ij = j*nx+i; cur[ij] = id;
      if (i>0&&j>0&&((a>0)!==(e>0))) { const q=[cur[ij],cur[ij-1],cur[ij-nx-1],cur[ij-nx]]; a>0?quads.push(q[0],q[1],q[2],q[3]):quads.push(q[0],q[3],q[2],q[1]); }
      if (i>0&&k>0&&((a>0)!==(c>0))) { const q=[cur[ij],prev[ij],prev[ij-1],cur[ij-1]]; a>0?quads.push(q[0],q[1],q[2],q[3]):quads.push(q[0],q[3],q[2],q[1]); }
      if (j>0&&k>0&&((a>0)!==(b>0))) { const q=[cur[ij],cur[ij-nx],prev[ij-nx],prev[ij]]; a>0?quads.push(q[0],q[1],q[2],q[3]):quads.push(q[0],q[3],q[2],q[1]); }
    } prev.set(cur); }
  log('nets verts', nv, 'quads', quads.length/4);
  const P = Float32Array.from(pos);
  // drop tiny floating fragments (connected components)
  const par = new Int32Array(nv).map((_, i) => i); const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let q = 0; q < quads.length; q += 4) { const a = find(quads[q]); for (let e = 1; e < 4; e++) { const b = find(quads[q+e]); if (a !== b) par[b] = a; } }
  const size = new Int32Array(nv), minY = new Float32Array(nv).fill(1e9); for (let i = 0; i < nv; i++) { const r = find(i); size[r]++; minY[r] = Math.min(minY[r], P[i*3+1]); }
  const keep = (v) => { const r = find(v); return size[r] > 4000 || (size[r] > 60 && minY[r] < -2.4); };
  // normals
  const N = new Float32Array(nv*3); const I = [];
  for (let q = 0; q < quads.length; q += 4) { const a=quads[q],b=quads[q+1],c=quads[q+2],d=quads[q+3]; if (a<0||b<0||c<0||d<0||!keep(a)) continue;
    const ax=P[c*3]-P[a*3],ay=P[c*3+1]-P[a*3+1],az=P[c*3+2]-P[a*3+2],bx=P[d*3]-P[b*3],by=P[d*3+1]-P[b*3+1],bz=P[d*3+2]-P[b*3+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx; for (const v of [a,b,c,d]) { N[v*3]+=x; N[v*3+1]+=y; N[v*3+2]+=z; }
    ax*ax+ay*ay+az*az < bx*bx+by*by+bz*bz ? I.push(a,b,c,a,c,d) : I.push(a,b,d,b,c,d); }
  let flip = 0; for (let v = 0; v < nv; v++) { const l = Math.hypot(N[v*3],N[v*3+1],N[v*3+2])||1; N[v*3]/=l; N[v*3+1]/=l; N[v*3+2]/=l; flip += N[v*3+1]; }
  log('mean normal.y', (flip/nv).toFixed(3)); if (flip < 0) { for (let i = 0; i < N.length; i++) N[i] = -N[i]; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i+1]; I[i+1] = t; } }
  // ---------- top heightmap (0.5 m) for AO, scatter and placement ----------
  const G = .5, gx = Math.ceil((X1-X0)/G), gz = Math.ceil((Z1-Z0)/G), top = new Float32Array(gx*gz).fill(-3.2);
  for (let i = 0; i < I.length; i += 3) { let a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3; for (const [u,v] of [[1/3,1/3],[.6,.2],[.2,.6],[.2,.2]]) { const w=1-u-v; const x=P[a]*u+P[b]*v+P[c]*w,y=P[a+1]*u+P[b+1]*v+P[c+1]*w,z=P[a+2]*u+P[b+2]*v+P[c+2]*w; const o=((z-Z0)/G|0)*gx+((x-X0)/G|0); if (y>top[o]) top[o]=y; } }
  for (let it = 0; it < 2; it++) { const c = Float32Array.from(top); for (let z=1;z<gz-1;z++) for (let x=1;x<gx-1;x++) { const o=z*gx+x; if (c[o]<=-3.19) top[o]=Math.max(c[o-1],c[o+1],c[o-gx],c[o+gx]); } }
  const hAt = (x,z) => { const u=clamp((x-X0)/G-.5,0,gx-1.01),v=clamp((z-Z0)/G-.5,0,gz-1.01),i=u|0,j=v|0,fu=u-i,fv=v-j,o=j*gx+i; return (top[o]*(1-fu)+top[o+1]*fu)*(1-fv)+(top[o+gx]*(1-fu)+top[o+gx+1]*fu)*fv; };
  // ---------- per-vertex sky visibility ----------
  const DIR = []; const R0 = rng(9); for (let i = 0; i < 40; i++) { const u=(i+.5)/40, r=Math.sqrt(u), a=i*2.39996; DIR.push([r*Math.cos(a), Math.sqrt(1-u), r*Math.sin(a)]); }
  const A = new Uint8Array(nv*4);
  for (let v = 0; v < nv; v++) { const x=P[v*3],y=P[v*3+1],z=P[v*3+2],nxx=N[v*3],nyy=N[v*3+1],nzz=N[v*3+2]; dens(x,y,z); const cav=attr.cav,tone=attr.tone,R=attr.R;
    let s=0,w=0; const ox=x+nxx*1.0, oy=y+nyy*1.0+.25, oz=z+nzz*1.0;
    for (let d=(v%2); d<40; d+=2) { const [dx,dy,dz]=DIR[d]; const c=dx*nxx+dy*nyy+dz*nzz; if (c<=0) continue; w+=c; let vis=1; for (let t=1.2; t<90; t*=1.6) { const hh=hAt(ox+dx*t,oz+dz*t); const g=hh-(oy+dy*t); if (g>0) { vis=Math.max(0, vis-clamp(g/(.25*t+.4))); if (vis<=0) break; } } s+=c*vis; }
    // normalise by the full hemisphere so vertical faces see at most ~half the sky
    A[v*4]=clamp(w>0?s/w:0)*255; A[v*4+1]=cav*255; A[v*4+2]=tone*255; A[v*4+3]=clamp(R)*255; }
  log('ao');
  // smooth AO once over edges
  { const acc=new Float32Array(nv), cnt=new Float32Array(nv); for (let i=0;i<I.length;i+=3) for (let e=0;e<3;e++){const a=I[i+e],b=I[i+(e+1)%3];acc[a]+=A[b*4];cnt[a]++;acc[b]+=A[a*4];cnt[b]++;} for (let v=0;v<nv;v++) if (cnt[v]) A[v*4]=(A[v*4]+acc[v]/cnt[v])*.5; }

  // ---------- path (compound gate -> winding down to the bay, as in the cross-section) ----------
  const pathPx = [[318,556],[327,572],[326,592],[338,612],[333,636],[345,660],[362,676],[360,700],[374,722],[398,732],[410,752],[430,764],[452,772],[466,790],[474,800]];
  const cr = (p,n) => { const o=[]; for (let i=0;i<p.length-1;i++) { const g=(k)=>p[clamp(k,0,p.length-1)],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2); for (let k=0;k<n;k++){const t=k/n; o.push([0,1].map(q=>.5*((2*b[q])+(-a[q]+c[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(-a[q]+3*b[q]-3*c[q]+d[q])*t*t*t)));} } o.push(p[p.length-1]); return o; };
  const pathW = cr(pathPx, 24).map(([a,b]) => [(a-LX)*S,(b-LY)*S]);
  const trail2 = cr([[318,556],[330,540],[345,520],[352,494],[346,468],[352,440],[372,414],[392,392],[420,372],[470,352]], 24).map(([a,b]) => [(a-LX)*S,(b-LY)*S]);
  const MS = 1024, ext = Math.max(X1-X0, Z1-Z0), mx = (X0+X1)/2-ext/2, mz = (Z0+Z1)/2-ext/2, mask = new Uint8Array(MS*MS*4).fill(255);
  for (const [line, wd, ch] of [[pathW,1,0],[trail2,1,0]]) for (const [x,z] of line) { const cx=(x-mx)/ext*MS, cz=(z-mz)/ext*MS, r=9; for (let j=-r;j<=r;j++) for (let i=-r;i<=r;i++) { const a=Math.round(cx)+i,b=Math.round(cz)+j; if(a<0||b<0||a>=MS||b>=MS) continue; const d=Math.hypot((a+.5)-cx,(b+.5)-cz)*ext/MS; const o=(b*MS+a)*4+ch; mask[o]=Math.min(mask[o], clamp(d/3.2)*255); } }
  for (let j=0;j<MS;j++) for (let i=0;i<MS;i++) { const x=mx+(i+.5)/MS*ext,z=mz+(j+.5)/MS*ext; mask[(j*MS+i)*4+1]=clamp(samp(bay,x,z))*255; mask[(j*MS+i)*4+2]=clamp(samp(outB,x,z))*255; }
  const maskAt = (x,z) => mask[(clamp((z-mz)/ext*MS|0,0,MS-1)*MS+clamp((x-mx)/ext*MS|0,0,MS-1))*4]/255*3.2;
  // ---------- shoreline distance field for the ocean (0 at waterline, + offshore, metres) ----------
  const OS = 1024, oext = 620, ox0 = (X0+X1)/2-oext/2, oz0 = (Z0+Z1)/2-oext/2, og = oext/OS;
  const solid = new Uint8Array(OS*OS); const jy = Math.round((.15-Yb)/VOX);
  for (let j=0;j<OS;j++) for (let i=0;i<OS;i++) { const x=ox0+(i+.5)*og,z=oz0+(j+.5)*og, a=Math.round((x-X0)/VOX),b=Math.round((z-Z0)/VOX); solid[j*OS+i] = a>=0&&b>=0&&a<nx&&b<nz && at(a,jy,b)>0 ? 1:0; }
  const edt = (m) => { const f=new Float64Array(OS*OS); for (let i=0;i<f.length;i++) f[i]=m(i)?0:1e12; const v=new Int32Array(OS),zz=new Float64Array(OS+1),t=new Float64Array(OS); const pass=(off,st)=>{ for(let q=0;q<OS;q++) t[q]=f[off+q*st]; let k=0; v[0]=0; zz[0]=-1e20; zz[1]=1e20; for(let q=1;q<OS;q++){ let s; while((s=((t[q]+q*q)-(t[v[k]]+v[k]*v[k]))/(2*q-2*v[k]))<=zz[k]) k--; k++; v[k]=q; zz[k]=s; zz[k+1]=1e20; } k=0; for(let q=0;q<OS;q++){ while(zz[k+1]<q) k++; f[off+q*st]=(q-v[k])**2+t[v[k]]; } }; for(let x=0;x<OS;x++) pass(x,OS); for(let y=0;y<OS;y++) pass(y*OS,1); return f; };
  const dO = edt(i=>solid[i]), dI = edt(i=>!solid[i]); const shore = new Float32Array(OS*OS*2);
  for (let j=0;j<OS;j++) for (let i=0;i<OS;i++) { const o=j*OS+i,x=ox0+(i+.5)*og,z=oz0+(j+.5)*og; const d=(Math.sqrt(dO[o])-Math.sqrt(dI[o]))*og; shore[o*2]=d; const px=clamp(x/S+LX,0,W-1),pz=clamp(z/S+LY,0,H-1); shore[o*2+1]=samp(bay,x,z)*(shorePx[(pz|0)*W+(px|0)]>-60?1:.0); }
  log('masks');
  // ---------- scatter ----------
  const r = rng(77); const grass=[], shrubs=[], rocks=[]; const na=[0,0,0],nb=[0,0,0];
  const tri = (i) => { const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3; const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]; return Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)*.5; };
  const GD = +(process.env.GRASS || 2.6);
  for (let i=0;i<I.length;i+=3) { const v=I[i], ny0=N[v*3+1], y0=P[v*3+1], R=A[v*4+3]/255; if (y0<3.6) { continue; }
    const x0=P[v*3],z0=P[v*3+2]; if (ny0<.62) continue;
    const near = Math.exp(-((Math.hypot(x0,z0-6)/95)**2)); let dn = GD*(.35+.95*near)*sstep(.62,.8,ny0)*(1-sstep(.45,.8,R)*(ny0<.86?1:.45))*sstep(3.6,6.5,y0+2*gn(x0/9,0,z0/9));
    if (dn<=0) continue; let cnt=tri(i)*dn; cnt=Math.floor(cnt)+(r()<cnt%1?1:0);
    for (let q=0;q<cnt;q++) { let u=r(),w=r(); if(u+w>1){u=1-u;w=1-w;} const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3; const x=P[a]*(1-u-w)+P[b]*u+P[c]*w,y=P[a+1]*(1-u-w)+P[b+1]*u+P[c+1]*w,z=P[a+2]*(1-u-w)+P[b+2]*u+P[c+2]*w;
      const pd=maskAt(x,z); if (pd<.75+.3*r()||(y<22&&STACKS.some((k)=>Math.hypot(x-k.x,z-k.z)<12))) continue; const rad=Math.hypot(x,z); if (x>-7.5&&x<16&&z>-8.5&&z<9.5&&r()<.93) continue;
      const hgt=(.26+.42*r()*r()+.30*Math.max(0,fbm(x/11,4,z/11,3)))*(.55+.45*sstep(.7,2.2,pd))*(rad<22?.6:1); grass.push(x,y-.03,z,hgt*(1.0+.4*r()), r()*6.283, r(), A[v*4]/255, 0); } }
  for (let t=0;t<42000;t++) { const x=lerp(X0,X1,r()),z=lerp(Z0,Z1,r()); const y=hAt(x,z); if (y<5) continue; const e=.8,sx2=(hAt(x+e,z)-hAt(x-e,z))/(2*e),sz2=(hAt(x,z+e)-hAt(x,z-e))/(2*e),sl=Math.hypot(sx2,sz2); if (sl>1.0||maskAt(x,z)<1.7||Math.hypot(x-4,z)<23||STACKS.some((k)=>Math.hypot(x-k.x,z-k.z)<14)) continue;
    const m=fbm(x/30+8,2,z/30,4)+.25*fbm(x/7,5,z/7,2); if (m<.12||r()>sstep(.10,.34,m)) continue; shrubs.push(x,y-.12,z,.55+1.0*r()*r()+.4*sstep(.2,.5,m), r()*6.283, r(), .8, 0); }
  // boulders: cliff foot + headland shore + islet skirts, plus a few on the turf
  for (let t=0;t<90000;t++) { const x=lerp(X0,X1,r()),z=lerp(Z0,Z1,r()); const i=((x-ox0)/og)|0,j=((z-oz0)/og)|0; if(i<0||j<0||i>=OS||j>=OS) continue; const d=-shore[(j*OS+i)*2]; const y=hAt(x,z); const b=samp(bay,x,z); if (STACKS.some((k)=>Math.hypot(x-k.x,z-k.z)<Math.max(k.rx,k.rz)*1.05)) continue;
    if (d>-4.5&&d<9&&y<6.5) { const p=(b>.6?.05:.30)*Math.exp(-(((d-.5)/4.5)**2))*(.35+1.3*Math.max(0,.5+fbm(x/16,9,z/16,2))); if (r()>p) continue; const s=(.35+2.0*Math.pow(r(),4.5))*(b>.6?.55:1); const yy=Math.max(y,-1.1-.2*s); rocks.push(x,yy+s*.12,z,s, r()*6.283, r(), .75, r()); }
    else if (y>9&&r()<.012) { const R=samp(rockB,x,z); if (R<.15&&r()>.25||maskAt(x,z)<1.6||Math.hypot(x-4,z)<21) continue; const s=.3+1.1*Math.pow(r(),3); rocks.push(x,y+s*.05,z,s,r()*6.283,r(),.9,r()); } }
  log('grass', grass.length/8, 'shrubs', shrubs.length/8, 'rocks', rocks.length/8);
  // ---------- chunk the mesh for frustum culling ----------
  const CH=52, cells=new Map(); for (let i=0;i<I.length;i+=3) { const a=I[i]*3; const key=((P[a+2]-Z0)/CH|0)*100+((P[a]-X0)/CH|0); let c=cells.get(key); if(!c) cells.set(key,c=[]); c.push(I[i],I[i+1],I[i+2]); }
  const chunks=[]; const idxOut=new Uint32Array(I.length); let io=0; for (const [,c] of cells) { const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9]; for (const v of c) for (let q=0;q<3;q++){b[q]=Math.min(b[q],P[v*3+q]);b[q+3]=Math.max(b[q+3],P[v*3+q]);} chunks.push({start:io,count:c.length,box:b}); idxOut.set(c,io); io+=c.length; }
  const parts=[]; let off=0; const J={vox:VOX,chunks,arrays:{},top:{x0:X0,z0:Z0,cell:G,nx:gx,nz:gz},mask:{x0:mx,z0:mz,size:ext,n:MS},shore:{x0:ox0,z0:oz0,size:oext,n:OS},path:pathW,trail:trail2,stacks:STACKS};
  const add=(name,arr,type)=>{ const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength); J.arrays[name]={offset:off,length:arr.length,type}; parts.push(b); off+=b.length; const pad=(4-off%4)%4; if(pad){parts.push(Buffer.alloc(pad));off+=pad;} };
  const Nq=new Int8Array(nv*4); for(let v=0;v<nv;v++) for(let q=0;q<3;q++) Nq[v*4+q]=Math.round(N[v*3+q]*127);
  add('position',P,'f32');add('normal',Nq,'i8');add('attr',A,'u8');add('index',idxOut,'u32');add('top',top,'f32');add('mask',mask,'u8');add('shore',shore,'f32');add('grass',Float32Array.from(grass),'f32');add('shrubs',Float32Array.from(shrubs),'f32');add('rocks',Float32Array.from(rocks),'f32');
  fs.writeFileSync(ROOT+'/assets/world.bin',Buffer.concat(parts)); fs.writeFileSync(ROOT+'/assets/world.json',JSON.stringify(J)); log('done', (off/1e6).toFixed(0)+'MB', 'summit h', hAt(0,0).toFixed(2), hAt(8,3).toFixed(2), hAt(-8,-5).toFixed(2));
}
