"""Refresh asset versions on all pages and generate the inline homepage preview."""
import hashlib
import re
from pathlib import Path

root = Path(__file__).resolve().parent
assets = ("styles.css", "motion.css", "script.js", "motion.js")
urls = {}
for name in assets:
    digest = hashlib.sha256((root / name).read_bytes()).hexdigest()[:12]
    urls[name] = f"{name}?v={digest}"

for path in root.glob("*.html"):
    if path.name == "index-standalone.html":
        continue
    html = path.read_text(encoding="utf-8")
    for name, url in urls.items():
        html = re.sub(r'((?:href|src)="/?)' + re.escape(name) + r'(?:\?v=[a-f0-9]+)?"',
                      lambda match: match[1] + url + '"', html)
    path.write_text(html, encoding="utf-8")

page = (root / "index.html").read_text(encoding="utf-8")
for name, url in urls.items():
    content = (root / name).read_text(encoding="utf-8")
    if name.endswith(".css"):
        page = page.replace(f'<link rel="stylesheet" href="{url}" />', f"<style>{content}</style>")
    else:
        page = page.replace(f'<script src="{url}"></script>', f"<script>{content}</script>")
(root / "index-standalone.html").write_text(page, encoding="utf-8")
