export const VERT = `in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const NOISE = `
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 17.7; a *= .5; } return s; }
`;

// ---------------------------------------------------------------------------
// The corona, drawn once into a polar texture (angle across, height up).
// Plasma traces the Sun's magnetic field, so this solves one: a two-dimensional
// potential field with a source surface at 2.5 solar radii, the same construction
// used to predict real coronas. In 2D it has a closed form, and its flux function
// psi is constant along field lines - noise(psi) is therefore a drawing of them.
export const CORONA = NOISE + `
out vec4 o; uniform vec2 uRes;
uniform float uC[21], uP[21];           // multipole strengths and phases, 3 layers of 7
uniform vec4 uNeutral[24]; uniform int uNN[3];  // angle, psi there, sign, half-width
const float RSS = 2.5, PI = 3.14159265;
float adiff(float a, float b){ return mod(a - b + PI, 2.*PI) - PI; }
float psi(int L, float r, float th){
  r = min(r, RSS); float s = 0.;
  for(int n=1;n<=7;n++){ int i = L*7 + n - 1; float f = float(n);
    s += uC[i] * (pow(r,-f) + pow(RSS,-2.*f)*pow(r,f)) * sin(f*(th - uP[i])); }
  return s;
}
float layer(int L, float r, float th){
  float w = .018 * (noise(vec2(th*5. + float(L)*9., r*2.)) - .5);
  float p = psi(L, r, th + w);
  float lr = log(r) * 1.4;
  float k = float(L) * 13.7;
  float s = .42*noise(vec2(p*13. + k, lr)) + .33*noise(vec2(p*31. + k, lr*1.3+4.)) + .25*noise(vec2(p*72. + k, lr*1.8+9.));
  s = pow(clamp(s*1.35 - .12, 0., 1.), 1.6);
  float b = .42;
  for(int i=0;i<uNN[L];i++){
    vec4 q = uNeutral[L*8 + i];
    float d = adiff(th, q.x), win = smoothstep(q.w*1.05, q.w*.75, abs(d));
    float shut = r < RSS ? smoothstep(-.02, .22, (p - q.y) * q.z) * win : 0.;
    b += .95 * shut * exp(-(r - 1.)*.8);
    float wd = mix(.34, .085, smoothstep(1.15, 3.2, r)) * (1. + .12*max(r-3.,0.));
    b += 1.25 * exp(-d*d/(wd*wd)) * smoothstep(1.05, 2.2, r);
  }
  return b * (.34 + 1.35*s);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float th = uv.x * 2.*PI, r = 1. + 6.*uv.y*uv.y, h = r - 1.;
  float c = .60*layer(0, r, th) + .27*layer(1, r, th) + .20*layer(2, r, th);
  // prominences: cool hydrogen held above the limb by the field
  float pr = 0.;
  const vec3 P[6] = vec3[6](vec3(.32,.085,.10), vec3(1.05,.05,.05), vec3(2.55,.05,.06), vec3(3.36,.105,.13), vec3(3.9,.045,.05), vec3(5.72,.06,.07));
  for(int i=0;i<6;i++){
    float d = adiff(th, P[i].x)/P[i].z, y = h/P[i].y;
    vec2 q = vec2(d*2.2 + float(i)*7., y*1.7) ; q += .55*vec2(fbm(q*1.7+3.), fbm(q*1.7+9.));
    float n = fbm(q*vec2(2.4,1.7));
    float arch = exp(-pow((length(vec2(d, y*.95)) - .72)/.2, 2.));
    float stem = exp(-pow(d*3.1 - .5*sin(y*3.), 2.)) * step(y, 1.1);
    pr = max(pr, smoothstep(.3, .62, n*(.35 + max(arch, .8*stem))) * smoothstep(1.25, .6, length(vec2(d*.8,y))));
  }
  // spicules: the ragged top of the chromosphere
  float sp = smoothstep(.0135 * (.45 + noise(vec2(uv.x*1500., 1.)) * .75), .0, h);
  o = vec4(c*.45, pr, sp, 1.);
}`;

// ---------------------------------------------------------------------------
export const SKY = NOISE + `
out vec4 o;
uniform vec2 uRes, uC, uSun, uMoon;     // view axis, Sun (screen units), Moon offset (solar radii, screen)
uniform float uTime, uFov, uR, uK, uNorth, uS, uDay, uCor, uEarth, uShim, uDim;
uniform vec4 uBead[16];
uniform vec3 uLens; uniform float uLensOn, uWide, uUmbR; uniform vec2 uUmb;
uniform mat3 uCam;
uniform sampler2D tCorona, tLimb, tLand;
const float PI = 3.14159265;

float limb(float a){ return (texture(tLimb, vec2(a/(2.*PI), .5)).r - .5) * .0085; }

// Fraction of the airlight along a line of sight that is still sunlit. The ray leaves the
// observer at (0,0) and crosses the disc of the umbra; everything inside that disc is dark.
float lit(vec2 dir, float tanh_){
  float c = tanh_/21. + 1./330.;
  float b = dot(uUmb, dir), q = uUmbR*uUmbR - dot(uUmb,uUmb) + b*b;
  if(q <= 0.) return 1.;
  float s = sqrt(q), d0 = max(0., b - s), d1 = max(0., b + s);
  return 1. - (exp(-c*d0) - exp(-c*d1));
}

vec3 skyColour(vec3 d, float asp){
  float h = max(d.z, 0.), alt = asin(clamp(d.z,-1.,1.));
  vec3 zen = vec3(.085,.285,.60), hor = vec3(.50,.68,.84);
  vec3 day = mix(zen, hor, pow(1.-h, 4.5));
  // as the Sun narrows, light comes only from its cooler limb and the blue goes to steel
  float g = dot(day, vec3(.3,.5,.2));
  day = mix(mix(vec3(g)*vec3(.80,.92,1.10), day, .62), day, smoothstep(.25,.9,uDay));
  float f = lit(normalize(d.xy + 1e-5), tan(max(alt, 0.)));
  vec3 night = mix(vec3(.013,.020,.058), vec3(.040,.055,.125), pow(1.-h, 3.));
  float a = max(alt,0.) * 57.3;
  vec3 tw = mix(vec3(1.25,.62,.20), vec3(.82,.36,.27), smoothstep(3.,12.,a));
  tw = mix(tw, vec3(.34,.29,.42), smoothstep(9.,25.,a));
  tw = mix(tw, vec3(.085,.13,.28), smoothstep(21.,58.,a));
  float t = 1. - smoothstep(0., .10, uDay);
  return day * uDay * mix(1., f, smoothstep(.75,.2,uDay)) + night*(1.-uDay) + tw * f * (.12 + .88*t) * (1. - uDay) * 1.45;
}

// Rough selenography: enough to recognise the face of the Moon by earthshine.
float maria(vec2 p){
  vec2 p0 = p; p += .16*vec2(fbm(p*3.1)-.48, fbm(p*3.1+7.)-.48) + .03*vec2(noise(p*19.)-.5, noise(p*19.+4.)-.5);
  const vec4 M[13] = vec4[13](vec4(-.23,.54,.30,.27), vec4(.26,.47,.18,.17), vec4(.51,.15,.24,.20), vec4(.82,.29,.08,.13),
    vec4(.77,-.14,.12,.20), vec4(.55,-.26,.09,.09), vec4(-.27,-.36,.19,.17), vec4(-.57,-.41,.10,.11), vec4(-.78,.28,.17,.34),
    vec4(-.52,.02,.24,.16), vec4(.02,.83,.38,.05), vec4(.07,.22,.10,.08), vec4(-.38,-.17,.16,.10));
  float m = 0.;
  for(int i=0;i<13;i++){ vec2 q = (p - M[i].xy)/M[i].zw; m += exp(-pow(dot(q,q)*.78, 1.7)); }
  m = 1. - exp(-m*1.35);
  float n = fbm(p*7.);
  float ty = length(p - vec2(-.14,-.68));
  float ray = .22*smoothstep(.62,.02,ty)*pow(noise(vec2(atan(p.y+.68,p.x+.14)*7., 2.)), 2.) + .25*smoothstep(.05,.02,ty);
  float cr = 0.; for(int i=0;i<3;i++){ float f = 9.*pow(1.9,float(i)); vec2 g = p0*f + float(i)*5.; vec2 id = floor(g), h = hash2(id); float d = length(fract(g) - .3 - .4*h)/(.12+.16*h.x); cr += (smoothstep(1.25,1.,d)*smoothstep(.75,1.,d)*.9 - smoothstep(1.,.6,d)*.5)*step(.45,h.y); }
  return .74 - .40*m*(.8+.4*n) + .34*(n-.48) + ray + cr*.055*(1.-.6*m);
}

void main(){
  float mn = min(uRes.x, uRes.y), asp = uRes.x/uRes.y;
  vec2 uv = (2.*gl_FragCoord.xy - uRes) / mn;
  vec2 v = uv - uC; float rv = length(v), th = min(rv*uFov, 3.1);
  vec3 dir = uCam * vec3(v/max(rv,1e-5)*sin(th), cos(th));
  vec3 sky = skyColour(dir, asp);

  vec2 p = (uv - uSun)/uR; float r = length(p), px = 2./(mn*uR);
  float ang = atan(p.y, p.x);
  vec2 q = p - uMoon; float rq = length(q), aq = atan(q.y, q.x);
  float edge = uK*(1. + limb(aq));
  float moon = smoothstep(edge + px*.7, edge - px*.7, rq);

  // aureole: forward scatter keeps the sky near the Sun paler
  sky += vec3(.30,.33,.34) * uDay*uDay * .55/(1. + dot(p,p)*.10) * (1.-uWide*.6);
  vec3 col = sky;

  // corona and chromosphere, hidden behind the Moon
  if(uCor > .001 && r < 60.){
    float a = (ang - uNorth)/(2.*PI);
    float y = sqrt(clamp((r - 1.)/6., 0., 1.));
    vec3 t = texture(tCorona, vec2(a, y)).rgb;
    float ex = max(r, 1.);
    float B = .0532*pow(ex,-2.5) + 1.425*pow(ex,-7.) + 2.565*pow(ex,-17.);   // Baumbach's brightness law
    float tex = mix(t.r/.45, .75, smoothstep(5.,7.,r));
    float shim = 1. + uShim*.05*(noise(vec2(a*60., r*3. - uTime*.35)) - .5);
    float I = pow(B/4.04, .43) * tex * shim;
    I *= smoothstep(9.5, 3., r)*.86 + .14*exp(-r*.09);
    I *= mix(1., smoothstep(14., 5., r), uWide);
    vec3 cc = mix(vec3(1.,.975,.95), vec3(.80,.88,1.), smoothstep(1.,3.6,r));
    vec3 c = cc * I * 1.22 + vec3(.55,.66,.95) * .10*exp(-r*.32);
    float open = 1.;
    vec3 ha = vec3(1.,.13,.27);
    c = mix(c, ha*1.25, clamp(t.g*1.2,0.,1.)*step(1.,r));
    c += (ha*1.6 + .15) * t.b * step(.985, r) * smoothstep(1.02,1.0,r);
    col += c * uCor * (1.-moon) * smoothstep(.97,1.0,r);
    // earthshine on the Moon's face
    vec2 mp = q/uK; float mr = length(mp);
    float co = cos(uNorth), si = sin(uNorth); mp = mat2(co,-si,si,co)*mp;
    if(uEarth > .001 && mr < 1. && uR > .05) {
      float mz = sqrt(max(0.,1.-mr*mr));
      col = mix(col, sky*.42 + vec3(.100,.122,.168)*maria(mp)*(.30+.70*sqrt(mz))*uEarth, moon*uCor);
    } else col = mix(col, sky*.42, moon*uCor);
    // a breath of light over the lunar edge, as every lens records it
    col += vec3(.75,.82,1.)*.10*uCor*exp(-abs(rq-uK)*9.)*moon;
  }

  // photosphere
  float disc = smoothstep(1. + px*.7, 1. - px*.7, r) * (1. - moon);
  float mu = sqrt(max(0., 1. - r*r));
  float Ld = 1. - .62*(1.-mu);
  col += disc * vec3(1.,.97,.90) * 6. * smoothstep(0.,.0004,uS+.0002);

  // glare from every exposed piece of it. The eye opens up as light falls, hence the power.
  float amp = 2.3*pow(uS, .42), glare = 0., tail = 0.;
  float small = smoothstep(.02,.0004,uS);
  if(uS > 1e-7){
    for(int i=0;i<16;i++){
      vec4 b = uBead[i]; if(b.z <= 0.) continue;
      vec2 e = p - b.xy; float d2 = dot(e,e), d = sqrt(d2);
      float spk = 1. + .55*(noise(vec2(atan(e.y,e.x)*9. + b.w, 3.)) - .45)*smoothstep(.06,.5,d);
      glare += b.z * spk/(d2 + .0012 + .02*uS);
      tail += b.z * exp(-d*.42);
      vec2 k = abs(mat2(.924,-.383,.383,.924)*e); glare += b.z * small * (.030/(k.x*26. + .03)*exp(-k.y*1.5) + .030/(k.y*26. + .03)*exp(-k.x*1.5));
    }
    col += vec3(1.,.965,.89) * amp * glare * (1.-.55*uWide) + vec3(.82,.90,1.) * tail * amp * .16;
  }

  // the ring of land around an all-sky view
  if(uWide > .001){
    float az = atan(dir.x, dir.y)/(2.*PI), alt = asin(clamp(dir.z,-1.,1.))*57.2958;
    float land = texture(tLand, vec2(az, clamp((alt+2.)/26., 0.002, .998))).r;
    land = max(land, smoothstep(.15,-.15,alt)) * step(alt, 23.8);
    vec3 g = vec3(.010,.011,.020) + sky*.05*smoothstep(-8.,0.,alt) + vec3(.10,.055,.03)*exp(-abs(alt)*1.6)*.35;
    col = mix(col, g*(.4+.6*smoothstep(-75.,-3.,alt)), land*uWide);
  }

  vec3 T = vec3(.72); col = mix(col, 1.-(1.-T)*exp(-(col-T)/(1.-T)), step(T,col));

  // the filter: 1/100,000 of the light gets through
  if(uLensOn > .001){
    float d = length(uv - uLens.xy), e = 2./mn;
    float in_ = smoothstep(uLens.z + e, uLens.z - e, d);
    vec3 f = vec3(.006,.005,.008);
    float gr = .95 + .05*noise(p*46.) + .03*noise(p*110.);
    float sp = 1.;
    const vec3 S[7] = vec3[7](vec3(-.36,.24,.045), vec3(-.29,.21,.022), vec3(-.40,.18,.014), vec3(.42,-.17,.036), vec3(.49,-.20,.018), vec3(.12,.36,.016), vec3(-.05,-.31,.012));
    for(int i=0;i<7;i++){ float s = length((p - S[i].xy)*vec2(1.,1.25))/S[i].z; sp *= 1. - .82*smoothstep(1.05,.7,s) - .3*smoothstep(2.1,1.2,s)*(1.-smoothstep(1.05,.7,s)); }
    f += disc * Ld * gr * sp * vec3(1.12,.53,.10);
    f += vec3(.9,.36,.05) * .10 * exp(-max(r-1.,0.)*5.) * (1.-disc) * min(1.,uS*4.) * (1.-moon*.6);
    f += .035*smoothstep(uLens.z*.80, uLens.z, d);
    col = mix(col, f, in_*uLensOn);
    float ring = smoothstep(.0075, .0045, abs(d - uLens.z - .004));
    col = mix(col, vec3(.02,.02,.03), smoothstep(.022,.018,abs(d-uLens.z-.012))*uLensOn*.92);
    col += ring*uLensOn*vec3(.16,.17,.20)*(1.+.8*dot(normalize(uv-uLens.xy), vec2(-.5,.8)));
  }
  col *= uDim;
  col += (hash(gl_FragCoord.xy + fract(uTime)*61.) - .5)/200.;
  o = vec4(col, 1.);
}`;

// Stars and planets, placed where they will really be.
export const STAR_VERT = `
in vec4 a;                               // direction (E, N, up), magnitude; colour index packed in size
layout(location=1) in float bv;
uniform mat3 uCam; uniform vec2 uRes, uC; uniform float uFov, uA, uPx; out vec3 vCol; out float vA;
void main(){
  vec3 d = transpose(uCam) * a.xyz; float th = acos(clamp(d.z,-1.,1.));
  vec2 s = th < 1e-4 ? vec2(0) : normalize(d.xy) * th/uFov; s += uC;
  float mn = min(uRes.x, uRes.y);
  gl_Position = vec4(s*mn/uRes, 0., 1.);
  float b = pow(10., -.4*(a.w - .6));
  gl_PointSize = uPx * clamp(3.2 + 5.*sqrt(b), 2.5, 22.);
  vA = uA * clamp(.02 + .95*pow(b,.52), .0, 1.) * smoothstep(3.9, 2.4, a.w) * smoothstep(0., .12, a.z);
  vCol = mix(vec3(.72,.82,1.), vec3(1.,.80,.58), clamp((bv+.1)/1.7,0.,1.));
}`;
export const STAR_FRAG = `in vec3 vCol; in float vA; out vec4 o;
void main(){ float d = length(gl_PointCoord - .5)*2.; float g = exp(-d*d*7.) + .22*exp(-d*3.2)*(1.-d); o = vec4(vCol*g*vA*step(d,1.), 0.); }`;

// ---------------------------------------------------------------------------
// Under a tree. Every gap between leaves is a pinhole camera, so the ground is
// tiled with images of the Sun - upside down, and with today's bite taken out.
export const DAPPLE = NOISE + `
out vec4 o; uniform vec2 uRes, uMoon; uniform float uTime, uK, uDay, uMix, uDim, uSide;
float sunImage(vec2 p, float soft){
  float r = length(p), m = length(p + uMoon) - uK;      // + : the image is inverted
  return smoothstep(1.+soft, 1.-soft, r) * smoothstep(-soft, soft, m);
}
vec3 stone(vec2 p, out float joint){
  vec2 s = vec2(.92,.62); float row = floor(p.y/s.y); p.x += .41*mod(row,2.)*s.x + hash(vec2(row,3.))*.3;
  vec2 c = floor(p/s), f = p - c*s; vec2 e = min(f, s-f) + .012*(fbm(p*9.)-.5);
  joint = smoothstep(.004,.018,min(e.x,e.y));
  float t = hash(c + 5.), n = fbm(p*vec2(5.,7.)+t*20.), g = noise(p*180.);
  return mix(vec3(.80,.64,.44), vec3(.92,.79,.60), t*.6+n*.5) * (.80 + .30*n + .10*(g-.5)) * mix(.55,1.,joint);
}
void main(){
  float mn = min(uRes.x,uRes.y); vec2 uv = (2.*gl_FragCoord.xy - uRes)/mn;
  vec2 p = uv; p.y *= 1.18; p = mat2(.985,-.17,.17,.985)*p;
  float L = 0.;
  for(int l=0;l<5;l++){
    float f = float(l), size = .062 + .026*f, cell = size*(1.75 + .28*f);
    vec2 w = .014*(1.+f*.5)*vec2(sin(uTime*(.5+.13*f)+f*2.+p.y*2.), cos(uTime*(.41+.1*f)+f+p.x*2.));
    vec2 g = (p + w + f*3.7)/cell, id = floor(g);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 c = id + vec2(x,y), h = hash2(c + f*31.);
      float clump = smoothstep(.36,.60, noise((c*cell - f*3.7)*1.15 + 4.));
      if(hash(c*1.7 + f*11.) > .30 + .56*clump) continue;
      vec2 d = (g - c - .2 - .6*h)*cell/size;
      float flick = .72 + .28*sin(uTime*(.6+h.x) + h.y*6.28);
      L += sunImage(d, .10 + .055*f) * (.95 - .10*f) * (.45+.75*h.y) * flick;
    }
  }
  float gapSun = smoothstep(.62,.80, noise(p*.62 + vec2(2.3,.7)));
  float j; vec3 s = stone(p*.92, j);
  L = 1. - exp(-L*2.1);
  vec3 shade = s * vec3(.105,.135,.225) * (.75+.35*fbm(p*2.));
  vec3 sun = s * vec3(1.10,.96,.76);
  vec3 col = (shade*1.25 + sun*L*1.05) * mix(.62,1.,uDay);
  col *= 1. - .34*smoothstep(.5,2.1,length(uv*vec2(.8,1.)));
  // deeper shade behind the words
  float asp = uRes.x/uRes.y;
  col *= mix(.30, 1., mix(smoothstep(-1./asp*.95, .25, uv.y), smoothstep(-asp*.85, -asp*.02, uv.x), uSide));
  // dissolve in and out the way leaf shadow does
  float n = fbm(uv*2.6 + 3.) * .8 + .2*noise(uv*16.);
  float a = smoothstep(n - .12, n + .12, uMix*1.35 - .22);
  col += (hash(gl_FragCoord.xy) - .5)/220.;
  o = vec4(col*uDim, a);
}`;

// ---------------------------------------------------------------------------
// The Earth. Nothing about the shadow is painted: each pixel is placed in the
// fundamental plane, where the elements give the fraction of the Sun it can see.
export const GLOBE = NOISE + `
out vec4 o; uniform vec2 uRes, uC; uniform vec3 uEye; uniform mat3 uView; uniform float uZoom, uTime, uIn, uPath, uDim, uTex;
uniform vec4 uE0, uE1;                    // x, y, d, mu | l1, l2, tan f1, tan f2
uniform vec4 uX, uY; uniform vec3 uD, uMu, uL1, uL2;
uniform sampler2D tDay, tNight;
const float E2 = .00669438, PI = 3.14159265;
vec3 fund(float lat, float lon, float d, float mu){
  float s = sin(lat), C = 1./sqrt(1.-E2*s*s), rc = C*cos(lat), rs = C*(1.-E2)*s, H = mu + lon;
  return vec3(rc*sin(H), rs*cos(d) - rc*sin(d)*cos(H), rs*sin(d) + rc*cos(d)*cos(H));
}
float cover(float sep, float k){
  if(sep >= 1.+k) return 0.; if(sep <= abs(k-1.)) return k >= 1. ? 1. : k*k;
  float a = acos(clamp((sep*sep+1.-k*k)/(2.*sep),-1.,1.)), c = acos(clamp((sep*sep+k*k-1.)/(2.*sep*k),-1.,1.));
  return clamp((a - sin(2.*a)*.5 + k*k*(c - sin(2.*c)*.5))/PI, 0., 1.);
}
// Closest approach of the shadow axis to this place, by Newton steps on the polynomials.
vec3 closest(float lat, float lon, out float up){
  float t = -1. + 2.2*lon, m = 9., L1 = 0., L2 = 0., z = 0.;
  t = clamp(t, -1.6, 1.6);
  for(int i=0;i<5;i++){
    float d = uD.x + t*uD.y, mu = uMu.x + t*uMu.y;
    vec3 f = fund(lat, lon, d, mu);
    float s = sin(lat), rc = cos(lat)/sqrt(1.-E2*s*s), H = mu + lon;
    vec2 w = vec2(uX.x + t*(uX.y + t*(uX.z + t*uX.w)), uY.x + t*(uY.y + t*(uY.z + t*uY.w))) - f.xy;
    vec2 dw = vec2(uX.y + 2.*t*uX.z, uY.y + 2.*t*uY.z) - vec2(uMu.y*rc*cos(H), uMu.y*f.x*sin(d));
    m = length(w); L1 = uL1.x + t*uL1.y - f.z*uE1.z; L2 = uL2.x + t*uL2.y - f.z*uE1.w; z = f.z;
    t -= dot(w,dw)/dot(dw,dw);
  }
  up = smoothstep(-.01, .05, z); return vec3(m, L1, L2);
}
void main(){
  float mn = min(uRes.x,uRes.y); vec2 uv = (2.*gl_FragCoord.xy - uRes)/mn - uC;
  vec3 rd = uView * normalize(vec3(uv/uZoom, -1.));
  float b = dot(uEye, rd), c = dot(uEye,uEye) - 1., h = b*b - c;
  vec3 col = vec3(.008,.010,.022);
  vec2 sg = uv*uZoom*.0 + gl_FragCoord.xy/mn*26.; vec2 si = floor(sg); float sh = hash(si);
  col += step(.955, sh) * exp(-pow(length(fract(sg) - .3 - .4*hash2(si+9.))*26.,2.)*.8) * vec3(.8,.88,1.)*(.25+.7*hash(si+3.));
  float mn2 = dot(uEye,uEye) - b*b, near = sqrt(max(mn2,0.));
  // direction to the Sun in Earth-fixed axes
  float cd = cos(uE0.z), sd = sin(uE0.z); vec3 sun = vec3(cd*cos(-uE0.w), cd*sin(-uE0.w), sd);
  float halo = exp(-max(near-1.,0.)*34.) * step(b,0.);
  vec3 nn = normalize(uEye - rd*b); float ln = smoothstep(-.35,.5,dot(nn,sun));
  col += vec3(.22,.50,1.)*halo*ln*.72;
  if(h > 0. && -b - sqrt(h) > 0.){
    vec3 n = uEye + rd*(-b - sqrt(h));
    float lat = asin(clamp(n.z,-1.,1.)), lon = atan(n.y, n.x);
    vec2 st = vec2(lon/(2.*PI)+.5, .5 - lat/PI);
    vec2 gx = dFdx(st), gy = dFdy(st); if(abs(gx.x) > .5) gx.x -= sign(gx.x); if(abs(gy.x) > .5) gy.x -= sign(gy.x);
    vec3 day = textureGrad(tDay, st, gx, gy).rgb; float water = smoothstep(.0,.045, day.b - max(day.r, day.g*.96)); day = pow(day, vec3(2.1));
    vec3 flat_ = mix(vec3(.02,.05,.12), vec3(.25,.2,.12), .4); day = mix(flat_, day, uTex);
    float city = pow(textureGrad(tNight, st, gx, gy).r, 1.7) * uTex;
    vec3 f = fund(lat, lon, uE0.z, uE0.w);
    float L1 = uE1.x - f.z*uE1.z, L2 = uE1.y - f.z*uE1.w, rs = .5*(L1+L2), m = length(uE0.xy - f.xy);
    float ob = f.z > -.02 ? cover(m/rs, (L1-L2)/(L1+L2)) : 0.;
    float ndl = dot(n, sun), lightS = smoothstep(-.12, .70, ndl) * pow(1.-ob, 1.5);
    float lum = dot(day, vec3(.3,.55,.15)); day = mix(vec3(lum), day, .78);
    day = mix(day, vec3(.010,.028,.085) + day*vec3(.10,.16,.20), water);
    vec3 hv = normalize(sun - rd); float spec = pow(max(dot(n,hv),0.), 60.)*.20*water + pow(max(dot(n,hv),0.), 8.)*.035*water;
    vec3 c1 = day*1.55*lightS + spec*(1.-ob)*vec3(1.,.95,.85);
    c1 += day*vec3(.011,.017,.040);
    float dark = clamp(1. - lightS*3.2, 0., 1.);
    c1 += city * dark * vec3(1.,.66,.32) * 1.9;
    float fr = pow(1. - max(dot(n,-rd),0.), 3.2);
    c1 += vec3(.13,.30,.72)*fr*(.06 + lightS)*.85;
    c1 = pow(1. - exp(-c1*1.35), vec3(1./2.1));
    // path of totality
    if(uPath > .001){
      float up; vec3 k = closest(lat, lon, up); float g = k.x - abs(k.z), w = max(fwidth(g), 1e-6);
      if(up > 0.){
        float inside = smoothstep(w, -w, g), line = smoothstep(1.7, .6, abs(g)/w);
        vec3 ha = vec3(1.,.23,.38);
        float P = uPath*up*smoothstep(.03,.16,dot(n,-rd));
        c1 = mix(c1, c1*vec3(1.04,.84,.88) + ha*.05*lightS, inside*P);
        c1 = mix(c1, ha*(.45+.55*smoothstep(0.,.35,lightS)), line*P*.95);
        // where a given share of the Sun is covered at best
        float mg = (k.y - k.x)/(k.y + k.z);
        for(int i=1;i<4;i++){ float lv = .25*float(i), e = abs(mg-lv)/max(fwidth(mg),1e-6); c1 = mix(c1, vec3(1.), smoothstep(1.3,.3,e)*.16*P); }
      }
    }
    // the edge of the umbra itself
    float ug = m - abs(L2), uw = max(fwidth(m), 1e-6);
    c1 = mix(c1, vec3(1.), smoothstep(1.5,.5,abs(ug)/uw)*.85*uPath*smoothstep(0.,.05,f.z)*step(L2,0.));
    float aa = smoothstep(0., .012/uZoom*3., h);
    col = mix(col, c1, aa);
  }
  col += (hash(gl_FragCoord.xy + fract(uTime)*31.) - .5)/220.;
  o = vec4(col*uDim, uIn);
}`;
