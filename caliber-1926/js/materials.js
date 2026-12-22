/**
 * Materials. One physically based shader covers every metal and stone surface; the finish code
 * stored on each vertex picks the craft: Geneva stripes, perlage, sunburst, circular graining,
 * mirror anglage, barleycorn guilloche. All of it is computed in object space, so nothing is
 * loaded and nothing swims when a part turns.
 */
import {
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CustomBlending, SrcAlphaFactor, OneFactor, ZeroFactor, Color, Scene, Mesh, PlaneGeometry,
  SphereGeometry, BackSide, DoubleSide, PMREMGenerator,
} from '../vendor/three.module.min.js';

const NOISE = /* glsl */`
  float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n11(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h11(i), h11(i+1.), f); }
  float n21(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*n21(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
`;

const FINISH = /* glsl */`
  // Tilts the normal, sets roughness and returns the groove direction (object space) for anisotropy.
  void horoFinish(inout vec3 nrm, inout float rough, inout float metal, inout vec3 col, out vec3 groove, out float aniso){
    int id = int(vFin.x + .5);
    vec3 p = vObj, on = normalize(vObjN), tilt = vec3(0.);
    vec2 q = p.xy - vFin.yz;
    groove = vec3(0.); aniso = 0.;
    float px = max(length(dFdx(p)), length(dFdy(p)));   // millimetres covered by one pixel
    float fine = 1. - smoothstep(.012, .05, px);         // grooves dissolve before they can alias
    if (id == 0) { rough = .16; }
    else if (id == 7) { rough = .07; }
    else if (id == 6) { rough = .5; tilt.xy = (vec2(n21(p.xy*22.), n21(p.xy*22.+9.)) - .5) * .22 * fine; }
    else if (id == 5) { // satin flank, grooves run around the part
      vec3 g = normalize(cross(vec3(0.,0.,1.), on) + 1e-4);
      groove = abs(on.z) > .7 ? vec3(.8,.6,0.) : g; aniso = .55; rough = .3;
      float k = abs(on.z) > .7 ? dot(p.xy, vec2(-.6,.8)) : p.z;
      tilt = (abs(on.z) > .7 ? vec3(-.6,.8,0.) : vec3(0.,0.,1.)) * (n11(k*46.) - .5) * .12 * fine;
    }
    else if (id == 1) { // Cotes de Geneve
      vec2 d = vec2(cos(.62), sin(.62)), e = vec2(-d.y, d.x);
      float w = 2.35, u = dot(p.xy, d) / w, v = dot(p.xy, e), c = fract(u); float aa = min(.45, px / w * 1.6); c -= smoothstep(1. - aa, 1., c) * c; c -= .5;
      float bend = 1.9; float g = v + sqrt(bend*bend - c*c) * w;            // the tool leaves arcs
      vec2 along = normalize(d * sqrt(bend*bend - c*c) + e * c);
      vec2 across = vec2(-along.y, along.x);
      float jitter = n11(g*24.) * .6 + n11(g*61. + floor(u)*7.) * .4 - .5;
      tilt.xy = d * c * .115 + across * jitter * .07 * fine;
      groove = vec3(along, 0.); aniso = .62; rough = .36;
      float seam = smoothstep(.46, .5, abs(c));
      col *= mix(.76, .94, smoothstep(-.5, .5, c)) * (1. - seam * .22) * (1. + jitter * .10 * fine);
    }
    else if (id == 2) { // perlage: overlapping spun dots, the last one struck lies on top
      float s = .92, r = .625; vec2 cell = floor(p.xy / s), best = vec2(0.); float order = -1e9;
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) {
        vec2 k = cell + vec2(float(i), float(j)); vec2 o = p.xy - (k + .5 + vec2(.5*mod(k.y,2.),0.)) * s;
        float rank = k.y * 400. + k.x; if (dot(o,o) < r*r && rank > order) { order = rank; best = o; }
      }
      float L = length(best) + 1e-4; vec2 rad = best / L;
      float jitter = n11(L*52. + h11(order)*50.) - .5, near = 1. - smoothstep(.05, .15, px);
      tilt.xy = rad * ((L/r - .5) * .05 * near + jitter * .10 * fine);
      groove = vec3(-rad.y, rad.x, 0.); aniso = .6 * near; rough = mix(.44, .34, near);
      col *= mix(.72, .74 + .10 * smoothstep(0., r, L) - .22 * smoothstep(r*.88, r, L), near);
    }
    else if (id == 3) { // sunburst: grooves run outward
      float a = atan(q.y, q.x), L = length(q) + 1e-4; vec2 rad = q / L, tang = vec2(-rad.y, rad.x);
      float jitter = n11(a*90.+40.) * .55 + n11(a*230.+90.) * .45 - .5;
      tilt.xy = tang * jitter * .15 * mix(.35, 1., fine);
      groove = vec3(rad, 0.); aniso = .82; rough = .25; col *= 1. + jitter * .12;
    }
    else if (id == 4 || id == 13) { // circular graining; azure is the coarse cut used on subdials
      float L = length(q) + 1e-4; vec2 rad = q / L;
      float jitter = id == 13 ? sin(L * 62.8) * (1. - smoothstep(.03, .07, px)) : (n11(L*48.) - .5) * fine;
      tilt.xy = rad * jitter * (id == 13 ? .16 : .13);
      groove = vec3(-rad.y, rad.x, 0.); aniso = .72; rough = id == 13 ? .34 : .27;
      if (id == 13) metal = .55;
    }
    else if (id == 8) { // straight brushing along the part
      float jitter = n11(p.x*40. + p.y*3.) - .5; tilt.x = jitter * .14 * fine; groove = vec3(0.,1.,0.); aniso = .75; rough = .3;
    }
    else if (id == 10) { // barleycorn guilloche: two crossed families of spirals
      float a = atan(p.y, p.x), L = length(p.xy) + 1e-4; vec2 rad = p.xy / L, tang = vec2(-rad.y, rad.x);
      float N = 72., k = 38. * log(L + .6);
      float A = N*a + k, B = N*a - k;
      float vis = 1. - smoothstep(1.3, 2.8, px * length(vec2(N / L, 38. / (L + .6))));
      vec2 gA = tang * (N / L) + rad * (38./(L+.6)), gB = tang * (N / L) - rad * (38./(L+.6));
      float cell = 6.2832 / length(gA);
      tilt.xy = -(normalize(gA) * cos(A) * (.5+.5*cos(B)) + normalize(gB) * cos(B) * (.5+.5*cos(A))) * .27 * vis;
      float grain = (.5+.5*sin(A)) * (.5+.5*sin(B));
      col *= mix(.93, .84 + .22 * grain, vis); metal = .6; rough = .3;
    }
    else if (id == 11) { // silver opaline
      tilt.xy = (vec2(n21(p.xy*30.), n21(p.xy*30.+5.)) - .5) * .05 * fine; metal = .38; rough = .46;
    }
    else if (id == 12) { // slate
      vec2 s = p.xy + p.z * vec2(.7, -.4);
      float f = fbm(s*.11), g = fbm(s*.55 + f*3.), v = fbm(s*vec2(.05,.22) + 7.);
      float vein = smoothstep(.012, .0, abs(v - .5)) * smoothstep(.5,.75,f);
      float e2 = .05; float g1 = fbm((s+vec2(e2,0.))*1.7), g2 = fbm((s+vec2(0.,e2))*1.7), g0 = fbm(s*1.7);
      tilt.xy = -vec2(g1-g0, g2-g0) / e2 * .10; if (abs(on.z) < .5) tilt = tilt.xzy;
      col *= .50 + .55*f + .5*(g-.5); col = mix(col, vec3(.16,.17,.18), vein*.45); metal = 0.; rough = .74 - .2*g;
    }
    else if (id == 14) { metal = .15; rough = .24; }
    if (id != 0 && id != 7) { vec3 t = normalMatrix * (tilt - on * dot(tilt, on)); nrm = normalize(nrm + t); }
  }
`;

const DITHER = /* glsl */`
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

function inject(material, { finish, gain = 1 }) {
  const uniforms = { uFade: { value: 1 }, uXray: { value: 0 }, uXrayAlpha: { value: 0.1 } };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    if (finish) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aFin; flat varying vec3 vFin; varying vec3 vObj; varying vec3 vObjN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = aFin; vObj = position; vObjN = normal;');
    }
    let f = s.fragmentShader;
    f = f.replace('#include <common>', `#include <common>
      uniform float uFade, uXray, uXrayAlpha; ${DITHER}
      ${finish ? `uniform mat3 normalMatrix; flat varying vec3 vFin; varying vec3 vObj; varying vec3 vObjN; ${NOISE} ${FINISH}` : ''}`);
    f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uFade < .999 && ign(gl_FragCoord.xy) >= uFade) discard;');
    if (finish) {
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 fGroove; float fAniso; horoFinish(normal, roughnessFactor, metalnessFactor, diffuseColor.rgb, fGroove, fAniso);`);
      f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_ANISOTROPY
          material.anisotropy = fAniso;
          material.alphaT = mix(pow2(material.roughness), 1., pow2(fAniso));
          vec3 gv = normalMatrix * (length(fGroove) > .1 ? fGroove : vec3(1., .01, 0.));
          gv = normalize(gv - normal * dot(gv, normal) + 1e-5);
          material.anisotropyB = gv; material.anisotropyT = normalize(cross(gv, normal));
        #endif`);
    }
    f = f.replace('#include <opaque_fragment>', `
      ${gain === 1 ? '' : `outgoingLight *= ${gain.toFixed(3)}; // added in display space, so a little goes a long way`}
      if (uXray > .001) {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float rim = pow(1. - ndv, 2.2);
        vec3 ink = mix(vec3(.10,.16,.24), vec3(.46,.66,.92), rim);
        outgoingLight = mix(outgoingLight, ink, uXray);
        diffuseColor.a *= mix(1., uXrayAlpha + rim * .55, uXray);
      }
      #include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  material.customProgramCacheKey = () => (finish ? 'horo' : 'plain' + gain);
  return material;
}

/** A set of materials owned by one layer, so the layer can fade or go transparent on its own. */
export class MaterialSet {
  constructor(name) {
    this.name = name;
    this.list = [];
  }
  keep(m) { this.list.push(m); return m; }
  get metal() {
    return this._metal ??= this.keep(inject(new MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 1, roughness: 0.3, anisotropy: 0.5 }), { finish: true }));
  }
  get ruby() {
    if (this._ruby) return this._ruby;
    const m = inject(new MeshPhysicalMaterial({ color: '#C71585', roughness: 0.06, metalness: 0, ior: 1.76, specularIntensity: 0.8 }), { finish: false });
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      base(s);
      // Light that enters, crosses the stone and comes back: sample the studio along the refracted ray.
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 vv = normalize(vViewPosition), inR = refract(-vv, normal, 1. / 1.76);
        float depthR = 1. - abs(dot(inR, normal)) * .72;
        vec3 glow = getIBLRadiance(vv, normalize(mix(normal, -inR, .8) + vec3(.22, .3, 0.)), .28);
        reflectedLight.directDiffuse *= .4; reflectedLight.indirectDiffuse *= .4; // light passes through rather than scattering back
        totalEmissiveRadiance += (glow * vec3(.30, .008, .10) + vec3(.10, .001, .032)) * mix(.5, 1.3, depthR);`);
    };
    m.customProgramCacheKey = () => 'ruby';
    return this._ruby = this.keep(m);
  }
  /** Printed or engraved artwork on a transparent sheet. */
  decal(texture, opts = {}) {
    return this.keep(inject(new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, ...opts }), { finish: false }));
  }
  get glass() {
    return this._glass ??= this.keep(inject(new MeshPhysicalMaterial({ color: 0, roughness: 0.02, metalness: 0, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, ior: 1.77 }), { finish: false, gain: 0.07 }));
  }
  /** Translucent copies that smear the balance arms while they move too fast to follow. */
  get ghost() {
    return this._ghost ??= this.keep(inject(new MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 1, roughness: 0.3, anisotropy: 0.5, transparent: true, opacity: 0.3, depthWrite: false }), { finish: true }));
  }
  set fade(v) { for (const m of this.list) m.userData.uniforms.uFade.value = v; }
  setXray(v, alpha, onlyMetal = false) {
    for (const m of this.list) {
      if (onlyMetal && m !== this._metal) continue;
      if (m === this._glass || m === this._ghost) continue;
      m.userData.uniforms.uXray.value = v; m.userData.uniforms.uXrayAlpha.value = alpha;
      const see = v > 0.001;
      if (m.userData.wasClear === undefined) m.userData.wasClear = m.transparent;
      const want = see || m.userData.wasClear;
      if (m.transparent !== want) { m.transparent = want; m.needsUpdate = true; }
      m.depthWrite = !see && !m.userData.wasClear;
    }
  }
}

/** Photographic studio built from emissive cards, prefiltered into the reflection map. */
export function studioEnvironment(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(50, 24, 16), new MeshBasicMaterial({ color: new Color(0.13, 0.133, 0.14), side: BackSide })));
  const card = (w, h, x, y, z, power, tint = [1, 1, 1]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(...tint).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  card(44, 26, -8, 25, 14, 2.5, [1, 0.985, 0.96]); // large overhead key
  card(20, 9, -9, 23, 11, 3.6, [1, 0.985, 0.96]); // hot centre of the key
  card(6, 40, 29, 5, 7, 4.2, [1, 0.97, 0.93]); // strip, right
  card(5, 34, -30, 2, 5, 3.4, [0.93, 0.97, 1]); // strip, left
  card(30, 5, 2, -24, 15, 1.5, [1, 0.95, 0.9]); // low kicker
  card(20, 14, 15, 10, 27, 1.35); // front fill, off axis
  card(12, 22, -19, -6, 25, 0.75, [0.9, 0.95, 1]);
  card(46, 30, 0, 8, 32, 0.5); // wide, soft wall behind the reader
  card(34, 12, 0, 14, -27, 1.8, [0.92, 0.96, 1]); // behind, for edges
  const gen = new PMREMGenerator(renderer);
  const env = gen.fromScene(s, 0.012, 1, 100).texture;
  gen.dispose();
  return env;
}
