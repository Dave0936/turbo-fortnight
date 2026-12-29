import { FACES, N, type Shell, type V3 } from './light';

const VERT = `#version 300 es
in vec2 q; uniform vec3 o,u,v; uniform vec3 cam; uniform vec3 lens; out vec3 P; out vec2 t;
void main(){ t=q; P=o+u*q.x+v*q.y; vec3 d=P-cam; gl_Position=vec4(d.x*lens.x,d.y*lens.y,d.z-4.0,d.z); }`;

const COMMON = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec3 P; in vec2 t; out vec4 frag;
vec3 film(vec3 c){ c=1.-exp(-c); return pow(c,vec3(1./2.2)); }`;

const ROOM = `${COMMON}
uniform sampler2DArray maps; uniform sampler2D cut, grain;
uniform float layer, face, sunOn, expo, scale, court, seedv;
uniform vec4 box;      // x0, x1, floor, ceiling
uniform vec2 deep;     // entrance, end wall
uniform vec3 door;     // half width, top, 1 if there is one
uniform vec3 pWall, pFloor, pCeil, pSide, sunCol, skyCol, beyond, cam;
uniform vec3 sun;      // cotangent now, sideways slope now, cotangent the roof was cut for
uniform vec4 text;     // where the cut letters land on the wall
uniform float hasText;
uniform vec4 rects[6]; uniform int rectN;
uniform vec4 blades; uniform vec3 bladeSet;  // region; count, open share, 1 if present
uniform vec4 discs[12]; uniform float hasDiscs;

float edge(float a,float b,float x,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
// How open the roof is, asked in the coordinates of the end wall.
float roof(vec2 q,float s){
  float o=0.;
  if(hasText>.5){ vec2 uv=(q-text.xz)/(text.yw-text.xz);
    if(uv.x>-.02&&uv.x<1.02&&uv.y>-.05&&uv.y<1.05){ float px=s/(text.y-text.x)*float(textureSize(cut,0).x); float l=max(0.,log2(px*.9)); vec2 e=vec2(s)/(text.yw-text.xz)*.42;
      uv.y=1.-uv.y; o=.25*(textureLod(cut,uv+e*vec2(.9,.35),l).r+textureLod(cut,uv+e*vec2(-.9,-.35),l).r+textureLod(cut,uv+e*vec2(-.35,.9),l).r+textureLod(cut,uv+e*vec2(.35,-.9),l).r);
      o=smoothstep(.12,.88,o); } }
  for(int i=0;i<rectN;i++){ vec4 r=rects[i]; o=max(o,edge(r.x,r.y,q.x,s)*edge(r.z,r.w,q.y,s)); }
  if(bladeSet.z>.5){ float inx=edge(blades.x,blades.y,q.x,s)*edge(blades.z,blades.w,q.y,s);
    if(inx>0.){ float pitch=(blades.w-blades.z)/bladeSet.x, f=fract((q.y-blades.z)/pitch), g=bladeSet.y, e=s/pitch; o=max(o,inx*clamp(smoothstep(.5-g*.5-e,.5-g*.5+e,f)-smoothstep(.5+g*.5-e,.5+g*.5+e,f),0.,1.)); } }
  if(hasDiscs>.5) for(int i=0;i<12;i++){ vec4 d=discs[i]; if(d.z>0.) o=max(o,1.-smoothstep(d.z-s,d.z+s,distance(q,d.xy))); }
  return o; }

vec4 smoothTile(float l,vec2 uv){ // cubic lookup, so ten patches across a wall read as a smooth wash
  float n=float(${N}); vec2 p=clamp(uv,0.,1.)*n-.5; vec2 f=fract(p); p-=f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/n,h1=(p+1.5+w3/g1)/n;
  return (texture(maps,vec3(h0,l))*g0.x+texture(maps,vec3(h1.x,h0.y,l))*g1.x)*g0.y+(texture(maps,vec3(h0.x,h1.y,l))*g0.x+texture(maps,vec3(h1,l))*g1.x)*g1.y; }
vec3 wash(float f,vec2 uv){ return expo*(smoothTile(layer+f,uv).rgb+smoothTile(layer+${FACES}.+f,uv).rgb*sunOn); }

float sunAt(vec3 p,float extra){
  if(court>.5) return 0.; float up=box.w-p.y; float x=p.x+up*sun.y, d=(deep.y-p.z)+up*sun.x;
  if(x<box.x||x>box.y||d<0.||d>deep.y-deep.x) return 0.;
  return roof(vec2(x,box.w-d/sun.z),(up*.0075+scale*.0012+extra)); }

vec3 wallAt(vec2 p,float blur){ // the end wall, as the floor sees it
  float dr=door.z*edge(-door.x,door.x,p.x,blur*.6+2.)*(1.-smoothstep(door.y-blur*.6-2.,door.y+blur*.6+2.,p.y));
  vec2 uv=vec2((p.x-box.x)/(box.y-box.x),(p.y-box.z)/(box.w-box.z));
  return mix(pWall*(wash(0.,uv)+sunCol*sunOn*sunAt(vec3(p,deep.y),blur)),beyond,dr); }

void main(){
  vec3 c; float w=box.y-box.x,h=box.w-box.z,d=deep.y-deep.x;
  vec2 gp = face>5.5&&face<6.5 ? P.xy : face<2.5 ? P.xz : P.zy;
  vec4 g=texture(grain,gp/scale*1.15+seedv), g2=texture(grain,gp/scale*4.3+seedv*2.);
  float lime=1.+(g.r-.5)*.17+(g.g-.5)*.10+(g2.b-.5)*.07;
  if(face>5.5&&face<6.5){ vec2 wu=vec2((P.x-box.x)/w,(P.y-box.z)/h); c=pWall*lime*(wash(0.,wu)+sunCol*sunOn*sunAt(P,0.)); float a=(P.y-box.z)/scale; c*=1.-.55*smoothstep(.016,.004,a); }
  else if(face<1.5){
    vec3 v=normalize(P-cam); float lit=sunAt(P,0.);
    vec2 cell=vec2(.42,.42)*scale, id=(P.xz-vec2(0.,deep.y))/cell; vec2 fw=fwidth(id), j=abs(fract(id+.5)-.5); float line=1.-min(1.,min(smoothstep(0.,fw.x+.0045,j.x),smoothstep(0.,fw.y+.0045,j.y))); line*=clamp(1.-max(fw.x,fw.y)*3.,0.,1.);
    vec2 cid=floor(id+.5); float tone=fract(sin(dot(cid,vec2(12.98,78.23))+seedv)*437.58);
    c=pFloor*(1.+(g.r-.5)*.22+(g2.g-.5)*.09)*(.95+.1*tone)*(1.-.5*line)*(wash(1.,vec2((P.x-box.x)/w,(P.z-deep.x)/d))+sunCol*sunOn*lit*.34);
    float s=(deep.y-P.z)/max(v.z,.001); vec2 hit=vec2(P.x+v.x*s,P.y-v.y*s); float F=.035+.5*pow(1.-abs(v.y),5.);
    if(hit.y<box.w) c+=F*wallAt(hit,s*.09); else c+=F*pCeil*.5;
  }
  else if(face<2.5){
    vec2 q=vec2(P.x,box.w-(deep.y-P.z)/sun.z); vec3 v=normalize(P-cam);
    float thick=scale*.075; vec3 top=P+v*(thick/max(v.y,.02)); vec2 q2=vec2(top.x,box.w-(deep.y-top.z)/sun.z);
    float s=max(fwidth(q.x),fwidth(q.y))*.7; float a=court>.5?1.:roof(q,s), b=court>.5?1.:roof(q2,s);
    vec3 slab=pCeil*(1.+(g.r-.5)*.16)*wash(2.,vec2((P.x-box.x)/w,(P.z-deep.x)/d));
    vec3 cheek=pCeil*(skyCol*.8+sunCol*sunOn*.3); vec3 sky=skyCol*(1.5-.4*smoothstep(0.,1.,(deep.y-P.z)/d));
    c=mix(slab,mix(cheek,sky,b),a); }
  else if(face<4.5){ float f=face<3.5?3.:4.; c=pSide*lime*(wash(f,vec2((P.z-deep.x)/d,(P.y-box.z)/h))+sunCol*sunOn*sunAt(P,0.)*min(1.,abs(sun.y)*2.)); c*=1.-.55*smoothstep(.016,.004,(P.y-box.z)/scale); }
  else { c=pWall*lime*beyond*(1.-.12*t.x); } // the thickness of the wall inside a doorway
  float dither=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  frag=vec4(film(c)+dither,1.); }`;

const PHOTO = `${COMMON}
uniform sampler2D img; uniform float alpha,bias,flip; uniform vec2 crop; void main(){ vec2 uv=(vec2(t.x,1.-t.y)-.5)*crop+.5; vec4 c=texture(img,uv,bias); float a=alpha; if(flip>.5) a*=pow(t.y,2.2); frag=vec4(c.rgb*a,a); }`;

const SHADE = `${COMMON}
uniform vec4 r; uniform float soft,alpha; // the print's rectangle and how far its shadow spreads
float box1(float a,float b,float x,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
void main(){ float a=box1(r.x,r.y,P.x,soft)*box1(r.z,r.w,P.y,soft); frag=vec4(0.,0.,0.,a*alpha); }`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
export interface Print { x0: number; x1: number; y0: number; y1: number; img: HTMLImageElement; tex?: WebGLTexture; busy?: boolean; ratio?: number }
export interface Lit extends Shell {
  prints: Print[]; text?: { x0: number; x1: number; y0: number; y1: number };
  rects: [number, number, number, number][]; blades?: { x0: number; x1: number; y0: number; y1: number; n: number; open: number };
  discs?: Float32Array; run?: { x0: number; x1: number; y0: number; y1: number; at: number }; court: boolean; sunOn: number; expo: number; show: V3; slope: number; kNow: number; beyond: V3; amb: V3; seed: number;
}

export function renderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const make = (fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const u: Prog['u'] = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const room = make(ROOM), photo = make(PHOTO), shade = make(SHADE);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const maps = gl.createTexture(), cut = gl.createTexture(), grain = gl.createTexture();
  const clamp = (t: number) => { gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); clamp(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cut); clamp(gl.TEXTURE_2D);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, grain);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, limewash(256));
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  const quadAt = (P: Prog, o: V3, u: V3, v: V3) => { gl.uniform3fv(P.u.o, o); gl.uniform3fv(P.u.u, u); gl.uniform3fv(P.u.v, v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  return {
    gl,
    size(w: number, h: number, dpr: number) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); },
    rooms(n: number) { gl.activeTexture(gl.TEXTURE0); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, N, N, n * FACES * 2, 0, gl.RGBA, gl.FLOAT, null); },
    maps(i: number, data: Float32Array) { gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i * FACES * 2, N, N, FACES * 2, gl.RGBA, gl.FLOAT, data); },
    letters(c: HTMLCanvasElement) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cut); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
    upload(p: Print, src: TexImageSource) {
      p.tex = gl.createTexture()!; p.ratio = p.img.naturalWidth / p.img.naturalHeight; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.tex); clamp(gl.TEXTURE_2D);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    },
    /** Rooms are closed boxes, so painting them from the farthest to the nearest needs no depth buffer. */
    draw(all: Lit[], cam: V3, W: number, H: number, f: number, wallT: number) {
      const lens: V3 = [(2 * f) / W, (2 * f) / H, 0];
      // What can be seen of each room: the doorways in front of it, one inside the other.
      const cw = gl.drawingBufferWidth, ch = gl.drawingBufferHeight, seen: [number, number, number, number][] = [];
      let l = 0, rt = 1, b = 0, t = 1;
      for (const r of all) {
        seen.push([l, rt, b, t]); if (!r.door) break;
        for (const z of [r.z1, r.z1 + wallT]) {
          const k = f / (z - cam[2]); if (z - cam[2] < 1) continue;
          l = Math.max(l, 0.5 + ((-r.door.hw - cam[0]) * k) / W); rt = Math.min(rt, 0.5 + ((r.door.hw - cam[0]) * k) / W);
          b = Math.max(b, 0.5 + ((r.yF - cam[1]) * k) / H); t = Math.min(t, 0.5 + ((r.door.top - cam[1]) * k) / H);
        }
      }
      gl.enable(gl.SCISSOR_TEST);
      for (let i = all.length - 1; i >= 0; i--) {
        const r = all[i]; if (r.z1 + wallT < cam[2]) break;
        const s = seen[i]; if (s[1] <= s[0] || s[3] <= s[2]) continue;
        const sx = Math.max(0, Math.floor(s[0] * cw) - 1), sy = Math.max(0, Math.floor(s[2] * ch) - 1);
        gl.scissor(sx, sy, Math.max(0, Math.ceil(s[1] * cw) + 1 - sx), Math.max(0, Math.ceil(s[3] * ch) + 1 - sy));
        const U = room.u, w = r.x1 - r.x0, h = r.yC - r.yF, d = r.z1 - r.z0;
        gl.disable(gl.BLEND); gl.useProgram(room.p);
        gl.uniform1i(U.maps, 0); gl.uniform1i(U.cut, 1); gl.uniform1i(U.grain, 2);
        gl.uniform3fv(U.cam, cam); gl.uniform3fv(U.lens, lens);
        gl.uniform1f(U.layer, i * FACES * 2); gl.uniform1f(U.sunOn, r.sunOn); gl.uniform1f(U.expo, r.expo); gl.uniform1f(U.scale, f); gl.uniform1f(U.court, r.court ? 1 : 0); gl.uniform1f(U.seedv, r.seed);
        gl.uniform4f(U.box, r.x0, r.x1, r.yF, r.yC); gl.uniform2f(U.deep, r.z0, r.z1); gl.uniform3f(U.door, r.door?.hw ?? 0, r.door?.top ?? 0, r.door ? 1 : 0);
        gl.uniform3fv(U.pWall, r.paint.wall); gl.uniform3fv(U.pFloor, r.paint.floor); gl.uniform3fv(U.pCeil, r.paint.ceil); gl.uniform3fv(U.pSide, r.paint.side);
        gl.uniform3fv(U.sunCol, r.sun.col.map((c) => c * r.sun.power) as V3); gl.uniform3fv(U.skyCol, r.show); gl.uniform3fv(U.beyond, r.beyond);
        gl.uniform3f(U.sun, r.kNow, r.slope, r.sun.k);
        gl.uniform1f(U.hasText, r.text ? 1 : 0); if (r.text) gl.uniform4f(U.text, r.text.x0, r.text.x1, r.text.y0, r.text.y1);
        gl.uniform1i(U.rectN, r.rects.length); if (r.rects.length) gl.uniform4fv(U.rects, r.rects.flat());
        gl.uniform3f(U.bladeSet, r.blades?.n ?? 1, r.blades?.open ?? 0, r.blades ? 1 : 0); if (r.blades) gl.uniform4f(U.blades, r.blades.x0, r.blades.x1, r.blades.y0, r.blades.y1);
        gl.uniform1f(U.hasDiscs, r.discs ? 1 : 0); if (r.discs) gl.uniform4fv(U.discs, r.discs);
        const face = (n: number, o: V3, u: V3, v: V3) => { gl.uniform1f(U.face, n); quadAt(room, o, u, v); };
        // The end wall is laid in pieces around its doorway.
        const D = r.door;
        const wall = (x0: number, x1: number, y0: number, y1: number) => face(6, [x0, y0, r.z1], [x1 - x0, 0, 0], [0, y1 - y0, 0]);
        if (cam[2] < r.z1) {
          if (D) { wall(r.x0, -D.hw, r.yF, r.yC); wall(D.hw, r.x1, r.yF, r.yC); wall(-D.hw, D.hw, D.top, r.yC); } else wall(r.x0, r.x1, r.yF, r.yC);
          face(1, [r.x0, r.yF, r.z0], [w, 0, 0], [0, 0, d]); face(2, [r.x0, r.yC, r.z0], [w, 0, 0], [0, 0, d]);
          face(3, [r.x0, r.yF, r.z0], [0, 0, d], [0, h, 0]); face(4, [r.x1, r.yF, r.z0], [0, 0, d], [0, h, 0]);
        }
        if (D) {
          const amb = r.amb, tone = (k: number) => gl.uniform3fv(U.beyond, amb.map((c) => c * k) as V3);
          const sill = r.yF;
          tone(0.72); face(9, [-D.hw, sill, r.z1], [0, 0, wallT], [0, D.top - sill, 0]); tone(0.62); face(9, [D.hw, sill, r.z1], [0, 0, wallT], [0, D.top - sill, 0]);
          tone(0.42); face(9, [-D.hw, D.top, r.z1], [2 * D.hw, 0, 0], [0, 0, wallT]); tone(0.9); face(9, [-D.hw, sill, r.z1], [2 * D.hw, 0, 0], [0, 0, wallT]);
          const next = all[i + 1]?.yF ?? sill; if (next > sill) { tone(0.6); face(9, [-D.hw, sill, r.z1 + wallT], [2 * D.hw, 0, 0], [0, next - sill, 0]); }
        }
        if (cam[2] >= r.z1) continue;
        gl.enable(gl.BLEND);
        for (const p of r.prints) {
          if (!p.tex) continue; const s = f * 0.05, y = f * 0.022;
          gl.useProgram(shade.p); gl.uniform3fv(shade.u.cam, cam); gl.uniform3fv(shade.u.lens, lens);
          gl.uniform4f(shade.u.r, p.x0, p.x1, p.y0 - y, p.y1 - y); gl.uniform1f(shade.u.soft, s * 0.45); gl.uniform1f(shade.u.alpha, 0.5);
          quadAt(shade, [p.x0 - s, p.y0 - s - y, r.z1], [p.x1 - p.x0 + 2 * s, 0, 0], [0, p.y1 - p.y0 + 2 * s, 0]);
          gl.useProgram(photo.p); gl.uniform3fv(photo.u.cam, cam); gl.uniform3fv(photo.u.lens, lens); gl.uniform1i(photo.u.img, 3);
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.tex);
          const k = (p.x1 - p.x0) / (p.y1 - p.y0) / (p.ratio ?? 1); gl.uniform2f(photo.u.crop, Math.min(1, k), Math.min(1, 1 / k));
          gl.uniform1f(photo.u.bias, 3.5); gl.uniform1f(photo.u.alpha, 0.16); gl.uniform1f(photo.u.flip, 1);
          quadAt(photo, [p.x0, 2 * r.yF - p.y0, r.z1], [p.x1 - p.x0, 0, 0], [0, p.y0 - p.y1, 0]);
          gl.uniform1f(photo.u.bias, -0.4); gl.uniform1f(photo.u.alpha, 1); gl.uniform1f(photo.u.flip, 0);
          quadAt(photo, [p.x0, p.y0, r.z1 - f * 0.006], [p.x1 - p.x0, 0, 0], [0, p.y1 - p.y0, 0]);
        }
      }
    },
  };
}

/** A tiling texture of brushed limewash: broad mottling, trowel strokes and fine grain. */
function limewash(s: number) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const noise = (cx: number, cy: number) => {
    const g = Array.from({ length: cx * cy }, rnd), ease = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const u = (x / s) * cx, v = (y / s) * cy, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
      const at = (m: number, n: number) => g[(n % cy) * cx + (m % cx)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const a = noise(5, 5), b = noise(11, 11), c = noise(27, 27), h = noise(8, 64), v = noise(64, 8), out = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const p = (y * s + x) * 4;
    out[p] = 255 * (a(x, y) * 0.5 + b(x, y) * 0.3 + c(x, y) * 0.2);
    out[p + 1] = 255 * (h(x, y) * 0.55 + v(x, y) * 0.45);
    out[p + 2] = 255 * rnd(); out[p + 3] = 255;
  }
  return out;
}
