#!/usr/bin/env python3
"""Assemble l'explorateur en un seul fichier HTML autonome (dist/explorateur.html).

Utile pour partager ou archiver le prototype : le fichier s'ouvre par double-clic,
sans serveur local (les données sont inlinées, plus de requête fetch).

Usage: python3 build_single.py
"""

import json
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
OUT = os.path.join(ROOT, "dist", "explorateur.html")


def main():
    with open(os.path.join(PUBLIC, "index.html"), encoding="utf-8") as f:
        html = f.read()
    with open(os.path.join(PUBLIC, "styles.css"), encoding="utf-8") as f:
        css = f.read()
    with open(os.path.join(PUBLIC, "app.js"), encoding="utf-8") as f:
        js = f.read()
    with open(os.path.join(PUBLIC, "vehicules.json"), encoding="utf-8") as f:
        data = json.load(f)  # re-serialise pour garantir un JSON valide en script tag

    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    payload = payload.replace("</", "<\\/")  # securite : ne ferme pas le <script>

    html = html.replace(
        '<link rel="stylesheet" href="styles.css">', f"<style>\n{css}\n</style>"
    )
    html = html.replace(
        '<script src="app.js"></script>',
        f'<script type="application/json" id="vehicules-data">{payload}</script>\n'
        f"<script>\n{js}\n</script>",
    )
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"{OUT} ({os.path.getsize(OUT) / 1024 / 1024:.1f} Mo)")


if __name__ == "__main__":
    main()
