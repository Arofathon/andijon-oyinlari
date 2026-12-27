# -*- coding: utf-8 -*-
"""Barcha fayllarni bitta mobil HTML fayliga birlashtiradi (internetsiz ishlaydi)."""
from pathlib import Path

d = Path(__file__).resolve().parent
html = (d / "index.html").read_text(encoding="utf-8")
css = (d / "style.css").read_text(encoding="utf-8")

html = html.replace('<link rel="stylesheet" href="style.css" />', f"<style>\n{css}\n</style>")
for name in ["core.js", "game.js", "games.js"]:
    js = (d / name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="{name}"></script>', f"<script>\n{js}\n</script>")

out = d / "andijon_oyinlari_mobil.html"
out.write_text(html, encoding="utf-8")
print(f"TAYYOR: {out}  ({out.stat().st_size / 1024:.1f} KB)")
