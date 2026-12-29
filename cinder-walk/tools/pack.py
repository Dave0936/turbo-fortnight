"""Writes js/files.js: copies of the room pictures that a script may read when the page is opened as a file, or inside a locked-down frame.
Browsers do not let a script read picture files in those cases. On an ordinary web address js/files.js is never loaded.
Run it again after changing a room photo or running rooms.py:  python3 tools/pack.py"""
import base64, os
root = os.path.dirname(os.path.abspath(__file__)) + '/../'
names = [p % n for n in ('dining-room', 'hearth', 'cellar', 'ember-room') for p in ('img/%s.webp', 'img/depth/%s.webp', 'img/depth/%s-back.webp', 'img/depth/%s-cut.webp')]
rows = ["'%s': 'data:image/webp;base64,%s'" % (n, base64.b64encode(open(root + n, 'rb').read()).decode()) for n in names]
open(root + 'js/files.js', 'w').write('// Made by tools/pack.py\nwindow.CINDER_FILES = {\n' + ',\n'.join(rows) + '\n};\n')
print(len(names), 'pictures,', os.path.getsize(root + 'js/files.js') // 1024, 'KB')
