"""Package a production Vite build as a local-only, self-contained HTML preview."""
import base64
import mimetypes
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
out = Path(sys.argv[1]).resolve()
html = (dist / 'index.html').read_text()
entry = re.search(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>', html)
style = re.search(r'<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>', html)
assert entry and style

def data(path):
    media = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
    return 'data:' + media + ';base64,' + base64.b64encode(path.read_bytes()).decode()

js = (dist / entry[1]).read_text()
css_path = dist / style[1]
css = css_path.read_text()
css = re.sub(r'url\((\./[^)]+)\)', lambda m: 'url(' + data(css_path.parent / m[1]) + ')', css)
for file in (root / 'public' / 'images').glob('*.jpg'):
    js = js.replace('images/' + file.name, data(file))
for file in (root / 'public' / 'videos').glob('*.webm'):
    js = js.replace('videos/' + file.name, data(file))
mark = data(root / 'public' / 'mark.svg')
js = js.replace('mark.svg', mark)
html = html.replace('./mark.svg', mark).replace(entry[0], '<script type="module">' + js.replace('</script', '<\\/script') + '</script>').replace(style[0], '<style>' + css + '</style>')
licenses=[]
for font in ['space-grotesk','dm-sans']:
    licenses.append((root / 'node_modules' / '@fontsource-variable' / font / 'LICENSE').read_text())
licenses.append((root / 'public' / 'images' / 'CREDITS.md').read_text())
# Comments preserve notices while avoiding hidden external URL requests.
html = html.replace('</body>', '<!-- Asset notices:\n' + '\n\n'.join(licenses).replace('--','—') + '\n--></body>')
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(f'{out.name}: {out.stat().st_size:,} bytes')
