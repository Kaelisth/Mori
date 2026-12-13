"""Assemble the renderer in a fixed order without changing its runtime bytes."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "scripts"
APP = ROOT / "app"
INCLUDE = re.compile(r"/\* include ([\w.-]+) \*/")


def read(name):
    return (SOURCE / name).read_text(encoding="utf-8")


def assemble(files, output):
    text = "".join(INCLUDE.sub(lambda match: read(match[1]), read(name)) for name in files)
    (APP / output).write_bytes(text.encode("utf-8"))


if __name__ == "__main__":
    assemble(("00.js", "01.js", "stats.js", "profile.js", "02.js", "03.js", "04.js", "05.js"), "ui.js")
    assemble(("01.css", "02.css", "03.css", "player.css", "word.css", "tune.css", "profile.css"), "app.css")
