"""Refresh the preview with inline CSS and JavaScript for local file viewers."""
from pathlib import Path

root = Path(__file__).resolve().parent
page = (root / "index.html").read_text(encoding="utf-8")
style = (root / "styles.css").read_text(encoding="utf-8")
script = (root / "script.js").read_text(encoding="utf-8")
page = page.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{style}</style>")
page = page.replace('<script src="script.js"></script>', f"<script>\n{script}</script>")
page = page.replace('<link rel="stylesheet" href="motion.css" />', '<style>' + (root / "motion.css").read_text(encoding="utf-8") + '</style>')
page = page.replace('<script src="motion.js"></script>', '<script>' + (root / "motion.js").read_text(encoding="utf-8") + '</script>')
(root / "index-standalone.html").write_text(page, encoding="utf-8")
