# Download the show's Google Fonts as local woff2 files and write css/fonts.css pointing at them,
# so the stage looks the same with no internet. Re-run after adding new Japanese text:
#   python3 tools/selfhost-fonts.py .
import re, sys, subprocess, urllib.parse, hashlib, pathlib
root = pathlib.Path(sys.argv[1]); out = root / 'fonts'; out.mkdir(exist_ok=True)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
def get(url):
    return subprocess.run(['curl', '-fsSL', '--max-time', '60', '-A', UA, url], check=True, capture_output=True).stdout
src = ''.join((root / f).read_text(encoding='utf-8') for f in ['index.html', 'js/app.js', 'css/style.css'])
jp = sorted(set(c for c in src if 0x2E80 <= ord(c) < 0x10000 and c != '﻿') | set('…'))
text = ''.join(chr(i) for i in range(0x20, 0x7F)) + '·' + ''.join(jp)
reqs = [
  ('family=Be+Vietnam+Pro:wght@500;600;700;800;900&family=Nunito:wght@700;800;900', {'vietnamese', 'latin', 'latin-ext'}),
  ('family=M+PLUS+Rounded+1c:wght@500;800&family=Noto+Sans+JP:wght@500;700;900&text=' + urllib.parse.quote(text), None),
]
css_out = ['/* Self-hosted copies of the Google Fonts the show uses, so it looks right with no internet.',
           '   Japanese fonts are subset to the characters in index.html / app.js / style.css:',
           '   if you add new Japanese text, re-run tools/selfhost-fonts.py or those glyphs fall back to a system font. */']
total = 0
for q, keep in reqs:
    css = get('https://fonts.googleapis.com/css2?' + q + '&display=swap').decode()
    for comment, block in re.findall(r'(?:/\* ([\w-]+) \*/\s*)?(@font-face \{.*?\})', css, re.S):
        if keep is not None and comment not in keep: continue
        fam = re.search(r"font-family: '([^']+)'", block).group(1)
        wt = re.search(r'font-weight: (\d+)', block).group(1)
        url = re.search(r'url\((https://[^)]+)\)', block).group(1)
        data = get(url)
        name = f"{fam.replace(" ", "")}-{comment or "subset"}-{hashlib.sha1(url.encode()).hexdigest()[:6]}.woff2"
        if not (out / name).exists(): (out / name).write_bytes(data); total += len(data)
        css_out.append((f'/* {comment} */\n' if comment else '') + block.replace(url, '../fonts/' + name))
(root / 'css' / 'fonts.css').write_text('\n'.join(css_out) + '\n', encoding='utf-8')
print(f'{len(list(out.glob("*.woff2")))} files, {total/1024:.0f} KB')
