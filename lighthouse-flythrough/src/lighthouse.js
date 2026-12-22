// Lighthouse compound: tower, gallery, lantern + Fresnel lens, stone cottage, white store, shed, dry-stone wall, fence.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); m.setPosition(x, y, z); return g.applyMatrix4(m); };
const strip = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
const box = (w, h, d, x, y, z, ry, rx, rz) => strip(at(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz));
const cyl = (r1, r2, h, n, x, y, z, open = false) => strip(at(new THREE.CylinderGeometry(r1, r2, h, n, 1, open), x, y, z));
const rod = (a, b, r, n = 6) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const g = new THREE.CylinderGeometry(r, r, l, n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize())); g.translate((a.x+b.x)/2, (a.y+b.y)/2, (a.z+b.z)/2); return strip(g); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, n) => strip(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n));
export const DIM = { deckY: 18.3, lampY: 21.45 };

/** returns [{geo, mat, group}] ; mat keys are resolved in main.js ; hAt(x,z) samples the finished terrain */
export function buildLighthouse(hAt, path) {
  const out = []; const push = (mat, geos, m = null) => { const g = mergeGeometries(geos); if (m) g.userData.matrix = m; out.push({ mat, geo: g, matrix: m }); };
  const base = Math.min(hAt(0,0), hAt(3,0), hAt(-3,0), hAt(0,3), hAt(0,-3)); const T = new THREE.Matrix4().makeTranslation(0, base, 0);
  // ---- tower (sunk 1.2 m into the summit pad so it can never float) ----
  push('tower', [lathe([[4.55,-1.2],[4.55,.35],[4.40,.55],[4.05,.62],[3.78,2.2],[3.46,6],[3.20,10],[2.98,14],[2.86,16.4],[2.90,16.9],[3.12,17.35],[3.50,17.75],[3.62,17.95],[3.62,18.02]], 96)], T);
  const w = [], ir = [], gl = [];
  for (let i = 0; i < 20; i++) { const a = i/20*Math.PI*2; w.push(box(.28,.62,.72, Math.cos(a)*3.35, 17.55, Math.sin(a)*3.35, -a+Math.PI/2)); }    // corbels
  w.push(cyl(4.02,4.02,.26,96, 0,18.15,0), cyl(4.12,4.02,.08,96, 0,18.31,0));                         // gallery slab
  w.push(lathe([[2.08,18.3],[2.08,19.25],[2.18,19.3],[2.18,19.42],[1.98,19.44]], 64));                // murette
  w.push(lathe([[1.98,22.72],[2.28,22.78],[2.38,22.92],[2.36,23.08],[2.18,23.16],[2.06,23.55],[1.78,23.98],[1.36,24.36],[.84,24.62],[.42,24.72],[.40,25.02],[.52,25.06],[.50,25.16],[.30,25.34],[.02,25.44]], 64)); // dome
  push('white', w, T);
  const rail = (R, y0, n, h, rs) => { for (let i = 0; i < n; i++) { const a = i/n*Math.PI*2, x = Math.cos(a)*R, z = Math.sin(a)*R; ir.push(rod(V(x,y0,z), V(x,y0+h,z), i%3===0 ? .035 : .016, 5)); if (i%3===0) ir.push(strip(at(new THREE.SphereGeometry(.062,8,6), x, y0+h+.05, z))); } for (const k of rs) { const t = new THREE.TorusGeometry(R,.026,6,96); t.rotateX(Math.PI/2); ir.push(strip(at(t,0,y0+h*k,0))); } };
  rail(3.92, 18.35, 60, 1.12, [.36,.68,1]);
  for (let i = 0; i < 12; i++) { const a = (i+.5)/12*Math.PI*2; ir.push(rod(V(Math.cos(a)*1.97,19.4,Math.sin(a)*1.97), V(Math.cos(a)*1.97,22.8,Math.sin(a)*1.97), .038, 5)); }
  for (const y of [20.52, 21.66]) { const t = new THREE.TorusGeometry(1.97,.028,6,72); t.rotateX(Math.PI/2); ir.push(strip(at(t,0,y,0))); }
  ir.push(rod(V(0,25.3,0),V(0,27.3,0),.028), rod(V(-.5,26.7,0),V(.62,26.7,0),.02), box(.34,.24,.02,-.5,26.7,0)); // vane
  push('iron', ir, T);
  push('glass', [cyl(1.95,1.95,3.32,48, 0,21.07,0,true)], T);
  // Fresnel lens: beehive barrel plus pedestal
  push('lens', [lathe([[.42,19.9],[.62,20.1],[.80,20.45],[.93,20.9],[.97,21.45],[.93,22.0],[.80,22.4],[.55,22.62],[.2,22.7]], 48)], T);
  push('darkiron', [cyl(.5,.7,.6,24, 0,19.65,0), cyl(1.9,1.9,.05,48, 0,19.42,0)], T);
  // tower windows + door (stairwell windows glow softly)
  const wf = [], ww = [], dr = []; const tw = (y, a, lit) => { const R = y < 6 ? 3.55 : y < 9 ? 3.30 : 3.02; const x = Math.cos(a)*R, z = Math.sin(a)*R; wf.push(box(1.02,1.5,.34, x,y,z, -a+Math.PI/2)); (lit ? ww : dr).push(box(.62,1.05,.36, Math.cos(a)*(R+.02),y,Math.sin(a)*(R+.02), -a+Math.PI/2)); };
  tw(5.2,-1.9,true); tw(14.6,-1.35,true); tw(6.6,2.6,true); tw(14.4,2.9,false); tw(10.6,.9,false); tw(5.4,.95,true); dr.push(box(1.1,2.2,.5, 2.2,1.6,3.55, .55)); wf.push(box(1.5,2.6,.4, 2.18,1.7,3.5, .55));
  push('trim', wf, T); push('window', ww, T); push('timberDark', dr, T);

  // ---- keeper's cottage (east of the tower, clear of the cliff) ----
  const cot = new THREE.Matrix4().makeRotationY(-.10); const cb = Math.min(...[[6,1],[16,1],[6,7],[16,7]].map(([x,z]) => hAt(x,z))); cot.setPosition(11.4, cb, 2.6);
  const Lx = 9.6, Lz = 5.6, Hh = 2.9, rp = 2.35; const house = (lx, lz, hh, rr, over) => { const s = new THREE.Shape([new THREE.Vector2(-lz/2,-1.6), new THREE.Vector2(lz/2,-1.6), new THREE.Vector2(lz/2,hh), new THREE.Vector2(0,hh+rr), new THREE.Vector2(-lz/2,hh)]); const g = new THREE.ExtrudeGeometry(s, { depth: lx, bevelEnabled: false }); g.translate(0,0,-lx/2); g.rotateY(Math.PI/2); const L = Math.hypot(lz/2, rr) + over, an = Math.atan2(rr, lz/2); const roof = [1,-1].map((d) => { const b = new THREE.BoxGeometry(lx+.3, .12, L, 1, 1, 1); b.rotateX(d*an); b.translate(0, hh+rr - Math.sin(an)*L/2 + .10, d*Math.cos(an)*L/2); return strip(b); }); return [strip(g), roof]; };
  const [cw, cr] = house(Lx, Lz, Hh, rp, .38); const st = [cw]; for (const s of [-1,1]) st.push(box(1.15,2.6,1.0, s*(Lx/2-.6),Hh+rp+.35,0), box(1.32,.18,1.16, s*(Lx/2-.6),Hh+rp+1.66,0));
  const [pw, pr] = house(1.9, 1.7, 1.75, .75, .18); for (const g of [pw, ...pr]) { g.rotateY(Math.PI/2); g.translate(.4, 0, -Lz/2-.75); } st.push(pw);
  push('stone', st, cot); push('slate', [...cr, ...pr, box(Lx+.3,.14,.26, 0,Hh+rp+.16,0)], cot);
  const pots = []; for (const s of [-1,1]) for (const k of [-.26,.26]) pots.push(cyl(.13,.17,.55,10, s*(Lx/2-.6)+k,Hh+rp+2.0,0)); push('clay', pots, cot);
  const cwn = [], ctr = [], cdr = []; const win = (x, z, side) => { cwn.push(box(.92,1.12,.1, x,1.55,z+side*.03)); ctr.push(box(1.2,.12,.26, x,.92,z+side*.06), box(1.16,.16,.16, x,2.2,z+side*.05), box(.05,1.12,.05, x,1.55,z+side*.09), box(.92,.05,.05, x,1.72,z+side*.09), box(.92,.05,.05, x,1.36,z+side*.09), box(.06,1.12,.12, x-.47,1.55,z+side*.06), box(.06,1.12,.12, x+.47,1.55,z+side*.06)); };
  for (const x of [-3.3,-1.5,2.7]) win(x, -Lz/2, -1); for (const x of [-3.0,0,3.0]) win(x, Lz/2, 1); cwn.push(box(.1,.95,.8, -Lx/2-.03,3.4,0), box(.1,.95,.8, Lx/2+.03,3.4,0)); cdr.push(box(.95,1.95,.1, .4,.98,-Lz/2-1.63));
  push('windowBright', cwn, cot); push('trim', ctr, cot); push('timber', cdr, cot);
  // ---- white link building between tower and cottage ----
  const lk = new THREE.Matrix4().makeRotationY(-.10); lk.setPosition(5.4, cb, 2.1); const [lw, lr] = house(3.6, 3.4, 2.3, 1.25, .22); push('white', [lw], lk); push('slate', lr, lk); push('window', [box(.6,.8,.1, .5,1.45,-1.74), box(.6,.8,.1, -.4,1.45,1.74)], lk);
  // ---- shed + anemometer mast ----
  const sx = -8.6, sz = 7.2, sh = new THREE.Matrix4().makeRotationY(.5); sh.setPosition(sx, hAt(sx,sz), sz); const [sw, sr] = house(2.6, 2.0, 1.8, .7, .16); push('timber', [sw], sh); push('slate', sr, sh);
  const mz = -8.4, mxp = -6.4, my = hAt(mxp,mz); const mi = [rod(V(mxp,my-.3,mz),V(mxp,my+6.4,mz),.05), rod(V(mxp-.7,my+6.1,mz),V(mxp+.7,my+6.1,mz),.022), box(.4,.22,.02,mxp-.7,my+6.35,mz)]; for (let i=0;i<3;i++){const a=i*2.09; mi.push(rod(V(mxp,my+5.4,mz),V(mxp+Math.cos(a)*2.4,hAt(mxp+Math.cos(a)*2.4,mz+Math.sin(a)*2.4),mz+Math.sin(a)*2.4),.010,4)); mi.push(strip(at(new THREE.SphereGeometry(.09,8,6),mxp+.7+Math.cos(a)*.16,my+6.22,mz+Math.sin(a)*.16)));} push('iron', mi);

  // ---- dry-stone enclosure wall that follows the ground ----
  const wall = [], cop = []; const ring = []; const NR = 150, gateA = Math.atan2(8.9, 13.6); for (let i = 0; i <= NR; i++) { const a = i/NR*Math.PI*2; const rx = 17.4, rz = 12.4, e = 3.2; const c = Math.cos(a), s = Math.sin(a); const r = 1/Math.pow(Math.pow(Math.abs(c)/rx,e)+Math.pow(Math.abs(s)/rz,e),1/e); ring.push([3.4+c*r, .6+s*r]); }
  let gate = null; for (let i = 0; i < NR; i++) { const [x0,z0] = ring[i], [x1,z1] = ring[i+1]; const mx = (x0+x1)/2, mz2 = (z0+z1)/2; if (Math.hypot(mx-path[0][0], mz2-path[0][1]) < 1.15) { gate = gate || [x0,z0]; gate[2]=x1; gate[3]=z1; continue; }
    const a = Math.atan2(z1-z0, x1-x0), l = Math.hypot(x1-x0,z1-z0)+.06; const y = Math.min(hAt(x0,z0),hAt(x1,z1)); wall.push(box(l,2.1,.46, mx,y+.18,mz2,-a)); for (let k=0;k<2;k++){ const q=(k+.25+.1*Math.sin(i*7+k))/2; cop.push(box(l*.44,.24,.54, x0+(x1-x0)*(q+.12),y+1.30+.04*Math.sin(i*5.1+k*2.),z0+(z1-z0)*(q+.12),-a,0,.06*Math.sin(i*3.3+k))); } }
  if (gate) { for (const [x,z] of [[gate[0],gate[1]],[gate[2],gate[3]]]) { const y = hAt(x,z); wall.push(box(.72,2.6,.72,x,y+.35,z)); cop.push(box(.88,.2,.88,x,y+1.74,z)); } }
  push('stone', wall); push('stoneCap', cop);
  // ---- post-and-rail fence beside the path ----
  const fence = []; let acc = 0, last = null; for (let i = 6; i < path.length-30; i++) { const [x,z] = path[i], [xp,zp] = path[i-1]; acc += Math.hypot(x-xp,z-zp); if (acc < 2.3) continue; acc = 0; const d = Math.hypot(path[i+1][0]-xp, path[i+1][1]-zp)||1; const nx = -(path[i+1][1]-zp)/d, nz = (path[i+1][0]-xp)/d; const fx = x-nx*1.75, fz = z-nz*1.75, y = hAt(fx,fz); if (Math.hypot(fx-3.4,(fz-.6)*1.4) < 18.5) { continue; } fence.push(box(.11,1.35,.11,fx,y+.45,fz,i)); const p = V(fx,y,fz); if (last) for (const h of [.42,.86]) fence.push(rod(V(last.x,last.y+h,last.z),V(p.x,p.y+h,p.z),.036,4)); last = p; }
  push('timberPale', fence);
  return { parts: out, base, lamp: V(0, base + DIM.lampY, 0), cottage: cot, chimney: V(-Lx/2+.6, Hh+rp+2.3, 0).applyMatrix4(cot) };
}
