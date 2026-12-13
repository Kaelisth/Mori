"""Download the pinned Electron runtime, check the archive, then unpack it."""
import hashlib
import os
from pathlib import Path
import shutil
import sys
import tempfile
from urllib.request import urlopen
from zipfile import ZipFile

VERSION = "45.7.0"
RUNTIMES = {
    "windows": ("win32-x64", "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82"),
    "linux": ("linux-x64", "12d485d751fd7b301898d7186704f8826e639d9d246be12edc7f3bb0090e768d"),
}
CACHE = Path(__file__).resolve().parents[1] / ".cache"


def check(file, expected):
    h = hashlib.sha256()
    with file.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            h.update(block)
    if h.hexdigest() != expected:
        raise SystemExit(f"校验失败，请重新下载 {file.name}。预期 SHA-256 为 {expected}")


def prepare(name):
    platform, digest = RUNTIMES[name]
    filename = f"electron-v{VERSION}-{platform}.zip"
    url = f"https://github.com/electron/electron/releases/download/v{VERSION}/{filename}"
    CACHE.mkdir(exist_ok=True)
    archive = CACHE / filename
    if not archive.exists():
        print(f"正在下载 {url}", flush=True)
        with tempfile.TemporaryDirectory(dir=CACHE) as temp:
            download = Path(temp) / filename
            try:
                with urlopen(url, timeout=90) as source, download.open("wb") as output:
                    shutil.copyfileobj(source, output)
            except OSError as e:
                raise SystemExit(f"下载失败 {e}\n请从上述地址手动下载，原名放入 {CACHE}。") from e
            check(download, digest)
            download.replace(archive)
    else:
        check(archive, digest)
    target = CACHE / name
    print(f"Electron {VERSION} ({platform}) SHA-256 校验通过")
    with ZipFile(archive) as package:
        for member in package.infolist():
            file = Path(package.extract(member, target))
            if os.name == "posix" and member.external_attr >> 16 & 0o111:
                file.chmod(0o755)


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in RUNTIMES:
        raise SystemExit("python tools/electron.py windows|linux")
    prepare(sys.argv[1])
