#!/usr/bin/env python3
"""index.src.html + data.json → public/index.html and public/app.js (camera path, height profile and sound shapes are real values from the film)."""
import json, re, os
os.chdir(os.path.dirname(os.path.abspath(__file__))); D = json.load(open('data.json')); P = D['path']; h = open('index.src.html').read()
H = lambda m: 100 - m/110*88
line = lambda pts: 'M' + ' L'.join(f'{x:g} {y:g}' for x, y in pts)
h = h.replace('{{PATH}}', line([(p[0], p[1]) for p in P])).replace('{{PROF}}', line([(i*10, round(H(p[2]), 1)) for i, p in enumerate(P)]))
off = {0: (0, -24, 'middle'), 4: (22, 26, 'start'), 8: (-20, -14, 'start'), 12: (24, 4, 'start')}
h = h.replace('{{TICKS}}', ''.join(f'<circle cx="{P[t*10][0]}" cy="{P[t*10][1]}" r="6"/><text x="{P[t*10][0]+dx}" y="{P[t*10][1]+dy}" text-anchor="{a}">{t} s</text>' for t, (dx, dy, a) in off.items()))
def pic(m):
    n, w, ht, alt = m[1].split('|'); return f'<button type="button" class="pic" data-full="/img/{n}.jpg"><img src="/img/{n}.jpg" width="{w}" height="{ht}" loading="lazy" decoding="async" alt="{alt}"></button>'
h = re.sub(r'\{\{B:([^}]+)\}\}', pic, h)
names = [('surf', 'Waves'), ('beam', 'Beam whoosh'), ('gulls', 'Gulls'), ('wind', 'Wind'), ('drone', 'Low tone'), ('horn', 'Ship’s horn')]; rows = ''
for k, label in names:
    y = [min(1, (v/.2)**.6)*18 for v in D['sound'][k]]; n = len(y); x = [i*1200/(n-1) for i in range(n)]
    d = 'M' + ' L'.join(f'{a:.0f} {20-b:.1f}' for a, b in zip(x, y)) + ' L' + ' L'.join(f'{a:.0f} {20+b:.1f}' for a, b in list(zip(x, y))[::-1]) + 'Z'
    rows += f'<p class="row"><span>{label}</span><svg viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="{d}"/></svg></p>'
h = h.replace('{{SOUND}}', rows); assert '{{' not in h
open('public/index.html', 'w').write(h); open('public/app.js', 'w').write('const PATH = ' + json.dumps(P, separators=(',', ':')) + ';\n' + open('app.src.js').read()); print('index.html', len(h))
