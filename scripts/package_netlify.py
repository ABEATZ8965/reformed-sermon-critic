"""Package public app assets only; run with Python 3 from any directory."""
from pathlib import Path
import json
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
PUBLIC_FILES = (
    "index.html", "app.js", "bible.js", "semantic-worker.js", "style.css",
    "manifest.webmanifest", "service-worker.js", "release.json",
    "_headers", "_redirects", "netlify.toml",
    "icons/icon-192.png", "icons/icon-512.png",
)


def main():
    release = json.loads((APP / "release.json").read_text(encoding="utf-8"))
    match = re.match(r"V(\d+(?:\.\d+)+)(?:-|$)", release["version"])
    if not match:
        raise ValueError("Unexpected release version")
    folder = "reformed_sermon_netlify_v" + match[1].replace(".", "_") + "_context_evidence"
    target = ROOT / "dist" / (folder + ".zip")
    target.parent.mkdir(exist_ok=True)
    for name in PUBLIC_FILES:
        if not (APP / name).is_file():
            raise FileNotFoundError(name)
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in PUBLIC_FILES:
            entry = zipfile.ZipInfo(folder + "/" + name, date_time=(2020, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, (APP / name).read_bytes())
    print(target)


if __name__ == "__main__":
    main()
