// =====================================================================================
//  LIGHTHOUSE FLYTHROUGH - all tweakable values live in this one block.
//  (metresPerSketchPixel / terrainHeightScale are baked: re-run `npm run world` after changing them)
// =====================================================================================
export const CONFIG = {
  // output
  width: 1920, height: 1080, fps: 30, duration: 12,
  subframes: 10,              // jittered sub-renders per frame = anti-aliasing + motion blur + soft shadows + fog smoothing
  shutter: 0.28,              // fraction of the frame interval the virtual shutter is open
  // terrain
  metresPerSketchPixel: 0.55, // contour sketch pixels -> metres
  terrainHeightScale: 0.85,   // sketch's "100 m" summit ring -> EL. 85 m as on the cross-section
  // sun / sky
  sunAzimuthDeg: 294.3,       // compass bearing of the sun = tail of the SUN arrow on the sketch (WNW)
  sunElevationDeg: 5.5,
  sunColor: [1.0, 0.53, 0.27], sunIntensity: 1.35,
  zenith: [0.030, 0.074, 0.172], horizonFar: [0.115, 0.148, 0.218], peach: [0.46, 0.285, 0.225], horizonSun: [1.50, 0.63, 0.19],
  cloudAmount: 1.0,
  exposure: 1.45, bloom: 0.075, vignette: 0.42, grain: 0.010,
  // atmosphere
  fogDensity: 0.036,          // coastal fog bank extinction (1/m)
  fogHeight: 13,              // e-folding height of the bank (m)
  fogThreshold: 0.40,         // lower = more continuous fog, higher = torn wisps
  hazeDensity: 0.00034, hazeHeight: 170, hazeTint: [0.92, 0.94, 1.0],
  // lighthouse
  beamIntensity: 1.0, beamSpread: 0.034, beamReach: 165, beamVisibility: 0.80,
  beamStartDeg: 249,          // bearing at t = 0
  beamTurns: -1,              // full sweeps across the clip (negative = anticlockwise, against the orbit)
  beamTiltDeg: 0.4,
  // ocean
  waveSpeed: 1.0, waveHeight: 2.1, windSpeed: 11.5, windFromDeg: 262, choppiness: 1.05, foamAmount: 1.0,
  // camera
  cameraSpeed: 1.0,           // 1 = the whole path in `duration` seconds
  fovDeg: 42, bankAmount: 0.35,
  // vegetation
  grassFar: 210,
};

/* Camera keys. Position/target are in contour-sketch pixels + metres of height, so they can be read straight off the map. */
const KEYS = [ // t,   px,  py,   h  |  target px, py,  h | fov offset
  [ 0.0,  544,1052,  8.0,   262, 640, 40,  0],
  [ 1.4,  446,1042,  5.8,   236, 640, 40,  0],
  [ 2.8,  316, 992,  6.6,   224, 640, 42,  1],
  [ 4.0,  188, 900, 11.5,   202, 634, 40,  3],
  [ 5.0,   88, 800, 24.0,   196, 610, 42,  4],
  [ 6.0,   24, 690, 45.0,   200, 580, 46,  5],
  [ 7.0,    8, 572, 69.0,   226, 553, 60,  5],
  [ 8.0,   38, 454, 87.0,   252, 547, 74,  3],
  [ 9.4,  130, 360, 98.0,   264, 552, 84,  2],
  [10.8,  226, 304,100.0,   246, 556, 86,  2],
  [12.0,  316, 292, 99.0,   229, 558, 86,  2],
];

import * as THREE from 'three';
import * as G from './shaders.js';
import { Ocean } from './ocean.js';
import { buildLighthouse } from './lighthouse.js';
const D2R = Math.PI/180, C = CONFIG, S = C.metresPerSketchPixel, HS = C.terrainHeightScale/0.85;
const toW = (px, py) => [(px-296)*S, (py-541)*S];

// ---------- natural cubic spline through the keys (C2: no speed or direction jumps) ----------
function spline(ts, ys) { const n = ts.length, a = ys.slice(), b = [], d = [], h = []; for (let i = 0; i < n-1; i++) h[i] = ts[i+1]-ts[i]; const al = [0]; for (let i = 1; i < n-1; i++) al[i] = 3/h[i]*(a[i+1]-a[i]) - 3/h[i-1]*(a[i]-a[i-1]); const c = new Array(n).fill(0), l = [1], mu = [0], z = [0];
  for (let i = 1; i < n-1; i++) { l[i] = 2*(ts[i+1]-ts[i-1]) - h[i-1]*mu[i-1]; mu[i] = h[i]/l[i]; z[i] = (al[i]-h[i-1]*z[i-1])/l[i]; } for (let j = n-2; j >= 0; j--) { c[j] = z[j]-mu[j]*c[j+1]; b[j] = (a[j+1]-a[j])/h[j]-h[j]*(c[j+1]+2*c[j])/3; d[j] = (c[j+1]-c[j])/(3*h[j]); }
  return (t) => { t = Math.min(Math.max(t, ts[0]), ts[n-1]); let i = 0; while (i < n-2 && t > ts[i+1]) i++; const x = t-ts[i]; return a[i]+x*(b[i]+x*(c[i]+x*d[i])); }; }
const sp = [1,2,3,4,5,6,7].map((k) => spline(KEYS.map((q) => q[0]), KEYS.map((q) => q[k])));
export function cameraAt(time) { let t = time*C.cameraSpeed; const T = C.duration; { const e = 1.6; if (t > T-e) { const u = Math.min(1,(t-(T-e))/e); t = T-e + e*(u - .28*u*u*u); } }  // ease out of the orbit
  const [x,z] = toW(sp[0](t), sp[1](t)), [tx,tz] = toW(sp[3](t), sp[4](t)); const w = (f,p) => Math.sin(time*f+p); return { pos: [x + .10*w(1.7,0)+.05*w(3.9,2), sp[2](t)*HS + .10*w(1.3,1)+.05*w(4.3,0), z + .10*w(1.5,3)], tgt: [tx + .14*w(1.1,2), sp[5](t)*HS + .12*w(1.45,.6), tz], fov: C.fovDeg + sp[6](t) }; }

if (typeof window !== 'undefined') boot();

async function boot() {
  const q = new URLSearchParams(location.search), W = +(q.get('w') || C.width), H = +(q.get('h') || C.height), SUB = +(q.get('sub') || C.subframes);
  THREE.ColorManagement.enabled = false;
  const [J, buf] = await Promise.all([fetch('/assets/world.json').then((r) => r.json()), fetch('/assets/world.bin').then((r) => r.arrayBuffer())]);
  const TY = { f32: Float32Array, i8: Int8Array, u8: Uint8Array, u32: Uint32Array }; const arr = (n) => { const a = J.arrays[n]; return new TY[a.type](buf, a.offset, a.length); };
  const canvas = document.createElement('canvas'); document.body.style.margin = 0; document.body.appendChild(canvas);
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(W, H); R.autoClear = false; R.info.autoReset = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping;
  R.getContext().getExtension('EXT_color_buffer_float'); R.getContext().getExtension('OES_texture_float_linear');
  const HF = THREE.HalfFloatType, FL = THREE.FloatType; const rt = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { type: HF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }); t.texture.colorSpace = THREE.NoColorSpace; return t; };

  // ---------- textures ----------
  const top = J.top; const topTex = new THREE.DataTexture(arr('top'), top.nx, top.nz, THREE.RedFormat, FL); topTex.minFilter = topTex.magFilter = THREE.LinearFilter; topTex.needsUpdate = true;
  const topA = arr('top'); const hAt = (x, z) => { const u = Math.min(Math.max((x-top.x0)/top.cell-.5,0),top.nx-1.01), v = Math.min(Math.max((z-top.z0)/top.cell-.5,0),top.nz-1.01), i = u|0, j = v|0, a = u-i, b = v-j, o = j*top.nx+i; return (topA[o]*(1-a)+topA[o+1]*a)*(1-b)+(topA[o+top.nx]*(1-a)+topA[o+top.nx+1]*a)*b; };
  const maskTex = new THREE.DataTexture(arr('mask'), J.mask.n, J.mask.n, THREE.RGBAFormat); maskTex.minFilter = THREE.LinearMipmapLinearFilter; maskTex.magFilter = THREE.LinearFilter; maskTex.generateMipmaps = true; maskTex.needsUpdate = true;
  const sh = arr('shore'); const shoreTex = new THREE.DataTexture(sh, J.shore.n, J.shore.n, THREE.RGFormat, FL); shoreTex.minFilter = shoreTex.magFilter = THREE.LinearFilter; shoreTex.needsUpdate = true;
  const foamTex = makeFoam(512);

  // ---------- shared uniforms ----------
  const az = C.sunAzimuthDeg*D2R, el = C.sunElevationDeg*D2R; const sun = new THREE.Vector3(Math.sin(az)*Math.cos(el), Math.sin(el), -Math.cos(az)*Math.cos(el));
  const v3 = (a) => new THREE.Vector3(...a); const U = {}; const u = (k, v) => (U[k] = { value: v });
  u('uCam', new THREE.Vector3()); u('uTime', 0); u('uSun', sun); u('uSunCol', v3(C.sunColor).multiplyScalar(C.sunIntensity)); u('uJit', 0); u('uLamp', new THREE.Vector3(0,106.45,0)); u('uBeam', new THREE.Vector3(1,0,0)); u('uBeamI', C.beamIntensity); u('uLampGlow', 1); u('tEnv', null); u('tIrr', null);
  u('uZenith', v3(C.zenith)); u('uHorizonFar', v3(C.horizonFar)); u('uHorizonSun', v3(C.horizonSun)); u('uPeach', v3(C.peach)); u('uCloud', C.cloudAmount);
  u('tShadow', null); u('uShadowM', new THREE.Matrix4()); u('tMask', maskTex); u('uMask', new THREE.Vector4(J.mask.x0, J.mask.z0, J.mask.size, 0)); u('uFar', C.grassFar); u('tFoam', foamTex); u('tShore', shoreTex); u('uShore', new THREE.Vector4(J.shore.x0, J.shore.z0, J.shore.size, 0)); u('tTop', topTex); u('uTop', new THREE.Vector4(top.x0, top.z0, top.nx*top.cell, top.nz*top.cell)); u('uFoam', C.foamAmount);
  u('uPts', Array.from({ length: 6 }, () => new THREE.Vector4(0,-999,0,1))); u('uPtc', Array.from({ length: 6 }, () => new THREE.Vector3())); u('uInvVP', new THREE.Matrix4());
  u('uFogA', new THREE.Vector4(C.fogDensity, C.fogHeight, C.hazeDensity, C.hazeHeight)); u('uFogB', new THREE.Vector4(C.fogThreshold, C.beamSpread, C.beamReach, C.beamVisibility)); u('uHazeCol', v3(C.hazeTint));
  const mat = (vs, fs, o = {}, extra = {}) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.COMMON + (o.vsLib || '') + vs, fragmentShader: G.COMMON + (o.lib || '') + fs, uniforms: { ...U, ...extra }, defines: o.defines || {}, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthTest: o.depthTest ?? true, depthWrite: o.depthWrite ?? true }); if (o.premul) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; } return m; };
  const L = G.LIGHT + G.BUMP, LV = G.LIGHT + G.BIOME, LB = LV + G.BUMP;

  // ---------- full-screen helper ----------
  const fsCam = new THREE.Camera(), fsScene = new THREE.Scene(), fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); fsGeo.setDrawRange(0, 3); const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
  const fsMat = (fs, extra = {}, lib = '') => mat(G.FSQ_VS, fs, { lib, depthTest: false, depthWrite: false }, extra); const blit = (m, target) => { fsMesh.material = m; R.setRenderTarget(target); R.render(fsScene, fsCam); };

  // ---------- bake sky environment + diffuse irradiance ----------
  const envRT = rt(1024, 512, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }); envRT.texture.wrapS = THREE.RepeatWrapping; blit(fsMat(G.ENV_FS, {}, G.SKY), envRT); U.tEnv.value = envRT.texture;
  const irrRT = rt(64, 32); irrRT.texture.wrapS = THREE.RepeatWrapping; blit(fsMat(G.IRR_FS), irrRT); U.tIrr.value = irrRT.texture;

  // ---------- scene ----------
  const scene = new THREE.Scene(), shadowScene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const depthMat = (boulder) => mat(`in vec3 position;${boulder ? 'in vec4 iA;in vec4 iB;mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,s,0,1,0,-s,0,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}' : ''}uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){vec3 p=position;${boulder ? 'mat3 Q=ry(iB.x)*rx((iB.y-.5)*1.1);p=Q*(p*vec3(1.+.35*(iB.w-.5),.72+.3*iB.y,1.))*iA.w+iA.xyz;' : ''}gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`, 'out vec4 o;void main(){o=vec4(1.);}', { side: THREE.DoubleSide }); const dm = depthMat(false), dmB = depthMat(true);
  // terrain chunks
  const P = arr('position'), Nn = arr('normal'), At = arr('attr'), Ix = arr('index'); if (HS !== 1) for (let i = 1; i < P.length; i += 3) P[i] *= HS;
  const aP = new THREE.BufferAttribute(P, 3), aN = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(Nn, 4), 3, 0, true), aA = new THREE.BufferAttribute(At, 4, true), aI = new THREE.BufferAttribute(Ix, 1);
  const tm = mat(G.TERRAIN_VS, G.TERRAIN_FS, { lib: LB }); const chunks = J.chunks.map((c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('attr', aA); g.setIndex(aI); g.setDrawRange(c.start, c.count); const b = new THREE.Box3(new THREE.Vector3(...c.box.slice(0,3)), new THREE.Vector3(...c.box.slice(3))); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, tm); m.userData.c = g.boundingSphere.center; scene.add(m); shadowScene.add(new THREE.Mesh(g, dm)); return m; });
  const inst = (geo, data, material, order, shadow) => { const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index); const ib = new THREE.InstancedInterleavedBuffer(data, 8, 1); ib.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = data.length/8; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); if (shadow) { const s = new THREE.Mesh(g, shadow); s.frustumCulled = false; shadowScene.add(s); } return { m, g, ib }; };
  // boulders: 6 angular variants
  const rk = arr('rocks'); const bm = mat(G.TERRAIN_VS, G.TERRAIN_FS, { lib: LB, defines: { BOULDER: 1 } }); for (let v = 0; v < 6; v++) { const d = []; for (let i = 0; i < rk.length; i += 8) if ((i/8)%6 === v) d.push(...rk.subarray(i, i+8)); inst(boulder(v), Float32Array.from(d), bm, 60, dmB); }
  const shrubs = inst(shrubGeo(), arr('shrubs').slice(), mat(G.SHRUB_VS, G.SHRUB_FS, { lib: LB, vsLib: LV, side: THREE.DoubleSide }), 62);
  const grassAll = arr('grass'), nG = grassAll.length/8; const grass = inst(grassGeo(), grassAll.slice(), mat(G.GRASS_VS, G.GRASS_FS, { lib: LB, vsLib: LV, side: THREE.DoubleSide }), 63);

  // lighthouse compound
  const LH = buildLighthouse(hAt, J.path); U.uLamp.value.copy(LH.lamp);
  const B = (pat, col, o = {}) => mat(G.BUILD_VS, G.BUILD_FS, { lib: L, defines: { PAT: pat }, side: THREE.DoubleSide }, { uCol: { value: v3(col) }, uEmit: { value: v3(o.emit || [0,0,0]) }, uGloss: { value: o.gloss ?? .25 } });
  const M = { tower: B(1,[1,1,1]), white: B(4,[.66,.64,.60]), trim: B(4,[.60,.58,.54]), iron: B(5,[.085,.075,.070],{gloss:.5}), darkiron: B(5,[.04,.06,.05]), stone: B(2,[1,1,1]), stoneCap: B(4,[.25,.225,.19]), slate: B(3,[1,1,1]), clay: B(4,[.34,.13,.07]), window: B(6,[.05,.04,.03],{emit:[2.1,1.05,.36]}), windowBright: B(6,[.05,.04,.03],{emit:[3.6,1.85,.66]}), timber: B(7,[.16,.13,.105]), timberDark: B(7,[.07,.06,.05]), timberPale: B(7,[.30,.265,.22]), glass: mat(G.BUILD_VS, G.GLASS_FS, { lib: L, transparent: true, premul: true, depthWrite: false, side: THREE.DoubleSide }), lens: mat(G.BUILD_VS, G.LENS_FS, { lib: L }) };
  for (const p of LH.parts) { const m = new THREE.Mesh(p.geo, M[p.mat]); if (p.matrix) { m.matrixAutoUpdate = false; m.matrix.copy(p.matrix); } m.renderOrder = p.mat === 'glass' ? 90 : 20; m.frustumCulled = false; scene.add(m); if (p.mat !== 'glass' && p.mat !== 'lens') { const s = new THREE.Mesh(p.geo, dm); s.matrixAutoUpdate = false; if (p.matrix) s.matrix.copy(p.matrix); s.frustumCulled = false; shadowScene.add(s); } }
  // practical lights: spill from cottage windows and the gallery
  const pl = (i, p, c, r = 1.5) => { U.uPts.value[i].set(p.x, p.y, p.z, r); U.uPtc.value[i].set(...c); }; const cw = (x,y,z) => new THREE.Vector3(x,y,z).applyMatrix4(LH.cottage); pl(0, cw(-2.4,1.5,-4.1), [2.6,1.25,.42]); pl(1, cw(2.7,1.5,-4.1), [1.9,.92,.31]); pl(2, cw(-1.5,1.5,4.0), [2.2,1.06,.36]); pl(3, cw(3,1.5,4.0), [1.9,.92,.31]); pl(4, new THREE.Vector3(3.2,LH.base+2.9,5.0), [1.6,.80,.28]); pl(5, new THREE.Vector3(0,LH.base+20.4,0), [0,0,0]);

  // ---------- ocean ----------
  const ocean = new Ocean({ tiles: [211, 47, 9.7], windFromDeg: C.windFromDeg, windSpeed: C.windSpeed, height: C.waveHeight, choppiness: C.choppiness, speed: C.waveSpeed, choppyBoost: .30 });
  const NR = 860, NA = 560, AH = 62*D2R; const og = new THREE.BufferGeometry(); { const p = new Float32Array((NR+1)*(NA+1)*2); let k = 0; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { p[k++] = i/NR; p[k++] = j/NA*2-1; } const ix = new Uint32Array(NR*NA*6); k = 0; for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i*(NA+1)+j, b = a+NA+1; ix[k++]=a;ix[k++]=b;ix[k++]=a+1;ix[k++]=b;ix[k++]=b+1;ix[k++]=a+1; } og.setAttribute('position', new THREE.BufferAttribute(p, 2)); og.setIndex(new THREE.BufferAttribute(ix, 1)); og.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); }
  const oU = { tD0: { value: ocean.casc[0].disp }, tD1: { value: ocean.casc[1].disp }, tS0: { value: ocean.casc[0].slope }, tS1: { value: ocean.casc[1].slope }, tS2: { value: ocean.casc[2].slope }, uTile: { value: new THREE.Vector3(...ocean.casc.map((c) => c.L)) }, uGrid: { value: new THREE.Vector4() }, uFwd: { value: new THREE.Vector2() }, uYaw: { value: new THREE.Vector2() } };
  const om = mat(G.OCEAN_VS, G.OCEAN_FS, { lib: L, side: THREE.DoubleSide }, oU); const omesh = new THREE.Mesh(og, om); omesh.frustumCulled = false; omesh.renderOrder = 70; scene.add(omesh);
  // sky (drawn last, only where nothing else is)
  const skyMesh = new THREE.Mesh(fsGeo, mat(G.FSQ_VS, G.SKY_FS, { lib: G.SKY, depthWrite: false })); skyMesh.frustumCulled = false; skyMesh.renderOrder = 80; scene.add(skyMesh);
  // spray + chimney smoke sprites
  const em = emitters(sh, J.shore, C.windFromDeg); const SPN = 9000; const spr = inst(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]), 2)), new Float32Array(SPN*8), mat(G.SPRITE_VS, G.SPRITE_FS, { lib: L, transparent: true, premul: true, depthWrite: false }), 95);
  // gulls
  const bird = new THREE.BufferGeometry(); { const w = [[.10,.16],[.45,.17],[.95,-.02]], v = []; for (const s of [-1,1]) { const p = [[0,.20],[0,-.16],...w.flatMap(([x,z]) => [[s*x,z],[s*x,z-(x<.9?.24:.05)]])]; for (let i = 0; i < p.length-2; i += 2) { const a=p[i],b=p[i+1],c=p[i+2],d=p[i+3]; for (const q2 of [a,b,c,b,d,c]) v.push(q2[0],0,q2[1]); } } v.push(-.05,-.02,.32,.05,-.02,.32,0,.05,-.38, -.05,-.02,.32,0,-.09,0,.05,-.02,.32); bird.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v), 3)); }
  const NB = 16, birds = inst(bird, new Float32Array(NB*8), mat(G.BIRD_VS, G.BIRD_FS, { lib: L, side: THREE.DoubleSide }), 64);

  // ---------- one static high-resolution sun shadow map ----------
  { const box = new THREE.Box3(); for (const c of J.chunks) box.expandByPoint(new THREE.Vector3(...c.box.slice(0,3))).expandByPoint(new THREE.Vector3(...c.box.slice(3))); box.max.y = LH.base+28; const cam = new THREE.OrthographicCamera(); cam.position.copy(sun).multiplyScalar(600).add(new THREE.Vector3(60,40,10)); cam.up.set(0,1,0); cam.lookAt(60,40,10); cam.updateMatrixWorld(); const inv = cam.matrixWorldInverse, b = new THREE.Box3(); for (let i = 0; i < 8; i++) b.expandByPoint(new THREE.Vector3(i&1?box.max.x:box.min.x, i&2?box.max.y:box.min.y, i&4?box.max.z:box.min.z).applyMatrix4(inv)); Object.assign(cam, { left:b.min.x, right:b.max.x, bottom:b.min.y, top:b.max.y, near:-b.max.z-5, far:-b.min.z+5 }); cam.updateProjectionMatrix();
    const st = new THREE.WebGLRenderTarget(6144, 2560, { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType }); st.depthTexture = new THREE.DepthTexture(6144, 2560, FL); st.depthTexture.compareFunction = THREE.LessEqualCompare; st.depthTexture.minFilter = st.depthTexture.magFilter = THREE.LinearFilter; R.setRenderTarget(st); R.clear(); R.render(shadowScene, cam); U.tShadow.value = st.depthTexture; U.uShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }

  // ---------- render targets ----------
  const main = rt(W, H, { depthBuffer: true }); main.depthTexture = new THREE.DepthTexture(W, H, FL); const fogRT = rt(W, H), acc = [rt(W,H,{type:FL}), rt(W,H,{type:FL})];
  const mip = []; for (let i = 0, w = W>>1, h = H>>1; i < 7; i++, w >>= 1, h >>= 1) mip.push([rt(Math.max(w,2),Math.max(h,2)), rt(Math.max(w,2),Math.max(h,2))]);
  const fogM = fsMat(G.FOG_FS, { tCol: { value: main.texture }, tDepth: { value: main.depthTexture } }, L), accM = fsMat(G.ACC_FS, { tA: { value: null }, tB: { value: fogRT.texture }, uW: { value: 1/SUB } }), dnM = fsMat(G.DOWN_FS, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }), upM = fsMat(G.UP_FS, { tA: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: .5 } });
  const finM = fsMat(G.FINAL_FS, { tA: { value: null }, tB: { value: null }, tStreak: { value: null }, uPost: { value: new THREE.Vector4(C.exposure, C.bloom, C.vignette, C.grain) }, uRes: { value: new THREE.Vector2(W,H) }, uFrame: { value: 0 }, uFlare: { value: new THREE.Vector3() } });

  const cam = new THREE.PerspectiveCamera(C.fovDeg, W/H, .6, 14000); const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f*(i%b); i = Math.floor(i/b); } return r; };
  const beamDir = (t) => { const a = (C.beamStartDeg + 360*C.beamTurns*t/C.duration)*D2R, e = C.beamTiltDeg*D2R; return new THREE.Vector3(Math.sin(a)*Math.cos(e), Math.sin(e), -Math.cos(a)*Math.cos(e)); };
  const setCam = (t) => { const c = cameraAt(t), d = .12, p0 = cameraAt(Math.max(0,t-d)), p1 = cameraAt(Math.min(C.duration,t+d)); cam.position.set(...c.pos); cam.up.set(0,1,0); cam.lookAt(...c.tgt); const yaw = (q2) => Math.atan2(q2.tgt[0]-q2.pos[0], q2.tgt[2]-q2.pos[2]); let dy = yaw(p1)-yaw(p0); dy = Math.atan2(Math.sin(dy),Math.cos(dy))/(2*d); cam.rotateZ(dy*C.bankAmount*.32); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };

  // compile check
  R.debug.onShaderError = (gl, prog, vs, fs) => { const lg = (s) => gl.getShaderInfoLog(s); const src = gl.getShaderSource(fs).split('\n'); const m = /0:(\d+)/.exec(lg(fs)||''); console.error('SHADER', gl.getProgramInfoLog(prog), lg(vs), lg(fs), m ? src.slice(Math.max(0,m[1]-2), +m[1]+1).join('\n').slice(0,1200) : ''); };

  const fr = new THREE.Frustum(), pv = new THREE.Matrix4(); const dbg = q.get('dbg');
  async function renderFrame(f, opts = {}) {
    const t0 = performance.now(), t = opts.t ?? f/C.fps; ocean.update(t); setCam(t);
    // CPU culling: grass + terrain draw order
    pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pv); const cp = cam.position, pl6 = fr.planes; let n = 0; const ga = grass.ib.array, far2 = C.grassFar**2;
    for (let i = 0; i < nG; i++) { const o = i*8, x = grassAll[o], y = grassAll[o+1]*HS, z = grassAll[o+2]; const d2 = (x-cp.x)**2+(y-cp.y)**2+(z-cp.z)**2; if (d2 > far2) continue; let ok = true; for (let k = 0; k < 4; k++) { const p = pl6[k]; if (p.normal.x*x+p.normal.y*y+p.normal.z*z+p.constant < -3) { ok = false; break; } } if (!ok) continue; for (let k = 0; k < 8; k++) ga[n*8+k] = grassAll[o+k]; ga[n*8+1] = y; n++; } grass.g.instanceCount = n; grass.ib.needsUpdate = true; grass.m.visible = n > 0;
    chunks.slice().sort((a, b) => a.userData.c.distanceToSquared(cp) - b.userData.c.distanceToSquared(cp)).forEach((m, i) => (m.renderOrder = 21 + i*.1));
    spr.g.instanceCount = spray(spr.ib.array, em, t, LH.chimney, SPN); spr.ib.needsUpdate = true;
    { const a = birds.ib.array; for (let i = 0; i < NB; i++) { const s = i*2.399, dir = i%3 ? 1 : -1, w = dir*(.20+.05*(i%4)), R0 = 16+7*(i%5), ph = s*2+w*t; const cx = -88+16*Math.sin(s*1.7), cz = 42+62*Math.sin(s*2.3), h = 30+9*(i%6)+3*Math.sin(t*.7+s); a.set([cx+Math.cos(ph)*R0, h, cz+Math.sin(ph)*R0, 1.05, Math.atan2(-Math.sin(ph)*dir, Math.cos(ph)*dir)*1+Math.PI/2, s%1, 7+(i%3), .35+.65*(Math.sin(t*.9+s*3)>-.2)], i*8); } birds.ib.needsUpdate = true; }
    R.setRenderTarget(acc[0]); R.setClearColor(0, 0); R.clear(); let cur = 0;
    for (let s = 0; s < SUB; s++) { const ts = t + (s+.5)/SUB*C.shutter/C.fps; setCam(ts); const jx = halton(s+1,2)-.5, jy = halton(s+1,3)-.5; cam.projectionMatrix.elements[8] += jx*2/W; cam.projectionMatrix.elements[9] += jy*2/H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      U.uCam.value.copy(cam.position); U.uTime.value = ts; U.uJit.value = s + (f*7)%64; U.uBeam.value.copy(beamDir(ts)); U.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
      const fd = new THREE.Vector3(); cam.getWorldDirection(fd); oU.uFwd.value.set(fd.x, fd.z).normalize(); const rmin = Math.max(1.2, (cam.position.y-2)*.55), rmax = 12000; oU.uGrid.value.set(rmin, Math.log(rmax/rmin), AH, Math.max(Math.log(rmax/rmin)/NR, 2*AH/NA));
      R.setRenderTarget(main); R.clear(); R.render(scene, cam); blit(fogM, fogRT); accM.uniforms.tA.value = acc[cur].texture; cur ^= 1; blit(accM, acc[cur]); }
    // bloom pyramid
    let src = acc[cur].texture, sw = W, shh = H; for (let i = 0; i < mip.length; i++) { dnM.uniforms.tA.value = src; dnM.uniforms.uPx.value.set(1/sw, 1/shh); dnM.uniforms.uFirst.value = i ? 0 : 1; blit(dnM, mip[i][0]); src = mip[i][0].texture; sw = mip[i][0].width; shh = mip[i][0].height; }
    let up = mip[mip.length-1][0]; for (let i = mip.length-2; i >= 0; i--) { upM.uniforms.tA.value = mip[i][0].texture; upM.uniforms.tB.value = up.texture; upM.uniforms.uPx.value.set(1/up.width, 1/up.height); upM.uniforms.uMix.value = .62; blit(upM, mip[i][1]); up = mip[i][1]; }
    // lens flare from the lamp, only when the bullseye faces us and the lamp is in clear view
    setCam(t + .5*C.shutter/C.fps); const lp = LH.lamp.clone(), to = cam.position.clone().sub(lp), dl = to.length(); to.normalize(); const bd = beamDir(t), fc = Math.max(to.dot(bd), .85*-to.dot(bd)); let vis = 1; for (let k = 1; k < 60; k++) { const x = lp.x+to.x*dl*k/60, y = lp.y+to.y*dl*k/60, z = lp.z+to.z*dl*k/60; if (k > 3 && hAt(x,z)*HS > y) { vis = 0; break; } } lp.project(cam); finM.uniforms.uFlare.value.set(lp.x*.5+.5, lp.y*.5+.5, vis*(lp.z<1?1:0)*(.10+1.5*Math.pow(Math.max(fc,0),70)+5*Math.pow(Math.max(fc,0),900))*C.beamIntensity);
    finM.uniforms.tA.value = acc[cur].texture; finM.uniforms.tB.value = up.texture; finM.uniforms.uFrame.value = f%997; blit(finM, null);
    const px = new Uint8Array(4); R.getContext().readPixels(0,0,1,1,R.getContext().RGBA,R.getContext().UNSIGNED_BYTE,px); const ms = performance.now()-t0;
    if (opts.name) { const b = await new Promise((r) => canvas.toBlob(r, 'image/png')); await fetch('/save/' + opts.name, { method: 'POST', body: b }); }
    return { ms: Math.round(ms), grass: n, tris: 0, flare: +finM.uniforms.uFlare.value.z.toFixed(3) };
  }
  window.renderFrame = renderFrame; window.dbgx = { scene, chunks, grass, shrubs, omesh, skyMesh, spr, fogM, fogRT, main, cam, R, blit }; window.camDebug = (t) => { const c = cameraAt(t); return { ...c, ground: hAt(c.pos[0], c.pos[2]) }; }; window.ready = true;
}

// ---------- procedural geometry / textures ----------
function rnd(seed) { let s = seed*48271%2147483647 || 7; return () => (s = (s*16807)%2147483647)/2147483647; }
function boulder(v) { const r = rnd(91+v*17); const g0 = new THREE.IcosahedronGeometry(1, 4); const p = g0.attributes.position; const cuts = Array.from({ length: 14 }, () => { const z = r()*2-1, a = r()*6.28, q = Math.sqrt(1-z*z); return [q*Math.cos(a), z, q*Math.sin(a), .40+.34*r()]; }); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a,b,c,d] of cuts) { const k = x*a+y*b+z*c-d; if (k > 0) { x -= a*k*.96; y -= b*k*.96; z -= c*k*.96; } } const w = 1 + .035*Math.sin(x*9+v)*Math.sin(y*11)*Math.sin(z*10); p.setXYZ(i, x*w, y*w, z*w); }
  g0.computeVertexNormals(); const n = p.count, at = new Uint8Array(n*4).fill(200); const o = new THREE.BufferGeometry(); o.setAttribute('position', p); o.setAttribute('normal', g0.attributes.normal); o.setAttribute('attr', new THREE.BufferAttribute(at, 4, true)); return o; }
function grassGeo() { const r = rnd(5), v = []; for (let i = 0; i < 9; i++) { const a = r()*6.283, d = .55*Math.sqrt(r()), x = Math.cos(a)*d, z = Math.sin(a)*d, w = .034+.030*r(), h = .55+.45*r(), f = r()*6.283, cx = Math.cos(f)*w, cz = Math.sin(f)*w, l = .16+.36*r(), la = r()*6.283, lx = Math.cos(la)*l, lz = Math.sin(la)*l; const b0=[x-cx,0,z-cz], b1=[x+cx,0,z+cz], m0=[x-cx*.7+lx*.35,h*.55,z-cz*.7+lz*.35], m1=[x+cx*.7+lx*.35,h*.55,z+cz*.7+lz*.35], t=[x+lx,h,z+lz]; v.push(...b0,...b1,...m1, ...b0,...m1,...m0, ...m0,...m1,...t); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v), 3)); return g; }
function shrubGeo() { const r = rnd(21), v = [], n = [], l = []; for (let i = 0; i < 150; i++) { const u = r(), a = r()*6.283, y = Math.pow(u,.8), q = Math.sqrt(1-y*y), R0 = .62+.38*r(); const c = [q*Math.cos(a)*R0, y*R0, q*Math.sin(a)*R0]; const s = .13+.13*r(); const nn = new THREE.Vector3(c[0]+(r()-.5)*.7, c[1]+.25+(r()-.5)*.5, c[2]+(r()-.5)*.7).normalize(), t = new THREE.Vector3(r()-.5, r()-.5, r()-.5).cross(nn).normalize(), b = nn.clone().cross(t), lf = r(); for (const [x,z] of [[-1,-.5],[1,-.5],[0,1.1]]) { v.push(c[0]+(t.x*x+b.x*z)*s, Math.max(0,c[1]+(t.y*x+b.y*z)*s), c[2]+(t.z*x+b.z*z)*s); n.push(nn.x,nn.y,nn.z); l.push(lf); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v),3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n),3)); g.setAttribute('leaf', new THREE.BufferAttribute(Float32Array.from(l),1)); return g; }
/* tileable foam: R/G = cell-wall lace at two scales, B = cloudy fbm */
function makeFoam(N) { const d = new Uint8Array(N*N*4), h = (x, y, s) => { const q = Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453; return q-Math.floor(q); }; const val = (u, v, n, s) => { const x = u*n, y = v*n, i = Math.floor(x), j = Math.floor(y), a = x-i, b = y-j, p = a*a*(3-2*a), q = b*b*(3-2*b), m = (k) => ((k%n)+n)%n; return (h(m(i),m(j),s)*(1-p)+h(m(i+1),m(j),s)*p)*(1-q)+(h(m(i),m(j+1),s)*(1-p)+h(m(i+1),m(j+1),s)*p)*q; }; const fb = (u, v, n, s) => val(u,v,n,s)*.5+val(u,v,n*2,s+1)*.27+val(u,v,n*4,s+2)*.15+val(u,v,n*8,s+3)*.08;
  const wall = (u, v, n, s) => { const x = u*n, y = v*n, i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ci = ((i+a)%n+n)%n, cj = ((j+b)%n+n)%n, dx = i+a+h(ci,cj,s)-x, dy = j+b+h(ci,cj,s+9)-y, q = dx*dx+dy*dy; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; } return Math.sqrt(f2)-Math.sqrt(f1); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x/N, v = y/N, wx = (fb(u,v,6,11)-.5)*.16, wy = (fb(u,v,6,23)-.5)*.16; const uu = (u+wx+1)%1, vv = (v+wy+1)%1; const a = wall(uu,vv,9,1), b = wall(uu,vv,22,3), c = wall(uu,vv,48,5), f = fb(u,v,5,40), g = fb(u,v,12,60); const L1 = 1-Math.min(1,a*2.1), L2 = 1-Math.min(1,b*2.0), L3 = 1-Math.min(1,c*1.8); const o = (y*N+x)*4; const cl = (q) => Math.max(0,Math.min(255,q*255)); d[o] = cl((L1*.50+L2*.32+L3*.18)*.72+f*.42-.06); d[o+1] = cl((L2*.55+L3*.45)*.70+g*.42-.06); d[o+2] = cl((f-.5)*1.7+.5); d[o+3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
/* spray emitters: exposed rocky shoreline facing the swell */
function emitters(sh, J, from) { const r = rnd(303), out = [], n = J.n, c = J.size/n, fx = Math.sin(from*D2R), fz = -Math.cos(from*D2R); let tries = 0; while (out.length < 120 && tries++ < 4e5) { const i = 4+(r()*(n-8)|0), j = 4+(r()*(n-8)|0), o = (j*n+i)*2, d = sh[o]; if (d < .2 || d > 1.6 || sh[o+1] > .35) continue; const gx = sh[o+6]-sh[o-6], gz = sh[o+6*n]-sh[o-6*n], l = Math.hypot(gx,gz)||1, nx = gx/l, nz = gz/l, ex = nx*fx+nz*fz; if (ex < -.1 || r() > .15+.85*ex) continue; const x = J.x0+(i+.5)*c, z = J.z0+(j+.5)*c; if (out.some((e) => Math.hypot(e.x-x,e.z-z) < 4.5)) continue; out.push({ x, z, nx, nz, T: 3.4+3.2*r(), ph: r()*9, pow: (.45+.75*r()*r())*(.6+.5*Math.max(ex,0)), sd: r()*1e4|0 }); } return out; }
function spray(a, em, t, ch, max) { let n = 0; const put = (x,y,z,s,al,rot,sd,er) => { if (n < max && al > .004) a.set([x,y,z,s,al,rot,sd,er], 8*n++); }; const h = (i) => { const s = Math.sin(i*91.345+47.85)*43758.5453; return s-Math.floor(s); };
  for (const e of em) { const k = Math.floor((t+20+e.ph)/e.T), age = (t+20+e.ph)-k*e.T, q = e.sd+k*37; const pw = e.pow*(.55+.65*h(q)); if (age > 3.2) continue; const N = 60; for (let i = 0; i < N; i++) { const b = q+i*3.1, r1 = h(b), r2 = h(b+1.7), r3 = h(b+2.9), d = age-r1*.35; if (d < 0) continue; const life = 1.1+1.5*r2; if (d > life) continue; const vy = (2.2+7.6*r3*r3+1.6*h(b+6))*pw, tx = -e.nz, tz = e.nx, sp = (r2-.5)*13*pw, ov = (.2+2.6*h(b+4))*pw, dr = (1-Math.exp(-d*1.3))/1.3; const mist = i%6===0; const y = .1+vy*dr*1.25-(mist?1.2:4.2)*d*d; if (y < -.6) continue; const so = (h(b+8.3)-.5)*11*pw, oo = h(b+9.1)*1.6; put(e.x+tx*so+e.nx*oo+(tx*sp-e.nx*.2+e.nx*ov)*dr+.7*d*d, y-.4*h(b+5), e.z+tz*so+e.nz*oo+(tz*sp+e.nz*ov)*dr+.25*d*d, (mist?.9:.30)+(mist?1.9:.60)*d*(.6+pw), (mist?.24:.62)*Math.min(1,d*2.6)*(1-d/life)**1.3, r1*6.28+d*.4, r2, d/life); } }
  for (let i = 0; i < 26; i++) { const d = ((t*.55+i/26*6)%6), r1 = h(i+Math.floor((t*.55+i/26*6)/6)*13); put(ch.x+d*1.25+Math.sin(d*1.3+i)*.2*d*.5, ch.y+.2+d*.72-.03*d*d, ch.z+d*.5+(r1-.5)*.35*d, .20+.36*d, .15*Math.min(1,d*3)*(1-d/6), r1*6.28+d*.3, r1, .25+d/9); }
  return n; }
