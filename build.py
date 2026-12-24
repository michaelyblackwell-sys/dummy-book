"""Puts the files in source/ together into one page, index.html, and zips it for download.

Run: python3 build.py   (Python 3 only, nothing to install)

To change the sample, replace the one .txt file in source/sample/. Its file name is the title.
"""
import html
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"
SCRIPTS = ["read", "cues", "parse", "track", "cast", "layout", "pdf", "app"]
FONT_NAMES = {"main": "DBMain", "sfx": "DBSfx", "ext": "DBExt"}
GUIDE = "How to use Dummy Book.txt"
SAMPLE_REVEALS = "4,6"  # pages whose first panel is marked as a reveal in the sample


def read(name):
    return (SOURCE / name).read_text(encoding="utf8")


fonts = json.loads(read("fonts.json"))
font_css = "".join(
    "@font-face{font-family:%s;src:url(data:font/ttf;base64,%s)}" % (FONT_NAMES[k], fonts[k]) for k in fonts
)
script = "\n".join(read(name + ".js") for name in SCRIPTS)
sample_file = next((SOURCE / "sample").glob("*.txt"))
sample = sample_file.read_text(encoding="utf8")
assert "</script" not in script and "</script" not in sample.lower()

page = (
    read("page.html")
    .replace("/*FONTS*/", font_css)
    .replace("/*CSS*/", read("style.css"))
    .replace("/*SAMPLETITLE*/", html.escape(sample_file.stem))
    .replace("/*SAMPLEREVEALS*/", SAMPLE_REVEALS)
    .replace("/*SAMPLE*/", sample)
    .replace("/*FONTJSON*/", json.dumps(fonts))
    .replace("/*JS*/", script)
)
(ROOT / "index.html").write_text(page, encoding="utf8")

with zipfile.ZipFile(ROOT / "Dummy-Book.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.write(ROOT / "index.html", "Dummy Book.html")
    z.write(ROOT / GUIDE, GUIDE)
    z.write(ROOT / "FONT-LICENSES.txt", "FONT-LICENSES.txt")

print("Wrote index.html and Dummy-Book.zip")
