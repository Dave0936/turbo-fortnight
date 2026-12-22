"""Fill src/template.html with the prompt, the shot pairs and the map positions -> public/index.html"""
import html, re
from pathlib import Path
R = Path(__file__).parent; raw = (R / 'src/prompt.txt').read_text().strip()
ink = lambda s: re.sub(r'`([^`]+)`', r'<b>\1</b>', html.escape(s, quote=False))
out, depth = [], 0
def lists(to):
    global depth
    while depth > to: out.append('</li></ul>'); depth -= 1
for line in raw.split('\n'):
    m = re.match(r'( *)\* (.*)', line)
    if m:
        d = 1 + (len(m[1]) >= 3)
        if d > depth: out.append('<ul>'); depth = d
        else: lists(d); out.append('</li>')
        out.append('<li>' + ink(m[2])); continue
    if not line.strip(): continue
    lists(0)
    out.append(f'<h3>{ink(line.rstrip(":"))}</h3>' if line.endswith(':') and len(line) < 70 else f'<p>{ink(line)}</p>')
lists(0)
SHOTS = [
    ('Broome St', 0, 38, 'the first shot', 'Low view of the black car and the silver car charging toward the camera between taxis', 'Camera tracks low behind the vehicles as Car B aggressively pursues Car A northbound on Broome St. Both weave past slow-moving yellow cabs.'),
    ('Elizabeth St', 3.5, 45, 'the drift', 'High view past a fire escape of the black car sliding through an intersection with the silver car behind it', 'Car A initiates a hard, smoky 90-degree left-to-north drift, clipping the corner apex and throwing up sparks.'),
    ('Elizabeth to Canal', 7, 48, 'the slalom', 'Rear view of both cars swerving between yellow cabs, throwing sparks', 'Cars slalom dynamically around a stalled delivery truck and swerving yellow cabs.'),
    ('Canal St', 11, 42, 'the jump', 'The black car in the air above the roadworks', 'Car A hits an uneven steel road construction plate at high speed, getting airborne with front-wheels-up pitch, generating a shower of undercarriage sparks.'),
]
cards = []
for i, (street, t, rest, name, alt, quote) in enumerate(SHOTS, 1):
    assert quote in raw, quote
    cards.append(f'''<article class="shot">
      <div class="wipe" data-wipe style="--p:{rest}%">
        <img src="/img/shot{i}-film.jpg" width="1280" height="730" loading="lazy" alt="Film: {alt}">
        <img class="over" src="/img/shot{i}-drawing.jpg" width="1280" height="730" loading="lazy" alt="Storyboard: {alt}">
        <span class="tag l">Storyboard</span><span class="tag r">Film</span><s></s>
        <input type="range" min="0" max="100" value="{rest}" aria-label="Wipe between storyboard and film, {name}">
      </div>
      <div class="row"><h3 class="blade">{street}</h3><button type="button" class="btn" data-play="{t}">Play {name}</button></div>
      <blockquote>“{html.escape(quote)}”</blockquote>
    </article>''')
page = (R / 'src/template.html').read_text()
for k, val in (('@SHOTS@', '\n    '.join(cards)), ('@PROMPT@', '\n'.join(out)), ('@RAW@', raw), ('@PATH@', (R / 'src/path.json').read_text())): page = page.replace(k, val)
(R / 'public/index.html').write_text(page); print(len(page), 'bytes')
