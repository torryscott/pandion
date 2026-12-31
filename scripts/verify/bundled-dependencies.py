#!/usr/bin/env python3
"""Check Pandion's manually bundled scripts. Network access is opt-in."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


class Scripts(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.in_script = False
        self.sources = []
        self.inline = []
        self.feed(page.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            self.in_script = True
            self.sources.append(dict(attrs).get("src") or "")

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_script = False

    def handle_data(self, data):
        if self.in_script:
            self.inline.append(data)


def check_page(page, vendor):
    """Accept exact inline scripts or local, content-named web assets."""
    scripts = Scripts(page)
    for name, code in vendor.items():
        stem = re.escape(name[:-3])
        filename = stem + r"(?:\.[a-f0-9]+)?\.js"
        matches = []
        for src in scripts.sources:
            if not re.fullmatch(r"(?:\./)?(?:lib|vendor)/" + filename, src):
                continue
            file = (page.parent / src).resolve()
            if page.parent.resolve() not in file.parents:
                raise ValueError("Script outside the output directory")
            matches.append(file.read_bytes())
        # Studio adds a sourceURL for debugging. Only that final comment is optional.
        for block in scripts.inline:
            if name + ".map" in block:
                text = re.sub(r"\n//# sourceURL=" + filename + r"\s*\Z", "", block)
                matches.append(text.strip("\n").encode() + b"\n")
        if matches != [code]:
            raise ValueError(f"{page}: expected one reviewed copy of {name}")
    print(f"Verified bundled files in {page}")


def inventory(root):
    pins = json.loads((root / "scripts/verify/bundled-dependencies.json").read_text())
    directory = root / "standalone/vendor"
    files = {f.relative_to(directory).as_posix() for f in directory.rglob("*")
             if f.suffix.lower() in {".js", ".cjs", ".mjs"}}
    if not files or files != set(pins["vendor"]):
        raise ValueError(f"Vendor inventory changed: {sorted(files ^ set(pins['vendor']))}")
    vendor = {}
    packages = []
    for name, pin in pins["vendor"].items():
        code = (directory / name).read_bytes()
        if hashlib.sha256(code).hexdigest() != pin["sha256"]:
            raise ValueError(f"Unreviewed bytes in {name}")
        if pin["package"] == "jspdf" and b"Version " + pin["version"].encode() + b" " not in code:
            raise ValueError("jsPDF version and header disagree")
        vendor[name] = code
        packages.append((pin["package"], pin["version"]))
    check_page(root / "standalone/index.html", vendor)
    tool = (root / "scripts/minify-widget.sh").read_text()
    versions = re.findall(r'^TERSER_VERSION="([^"]+)"$', tool, re.M)
    if versions != [pins["widgetMinifier"]]:
        raise ValueError("Widget minifier differs from the reviewed version")
    packages.append(("terser", versions[0]))
    for package, version in packages:
        if not re.fullmatch(r"[a-z0-9.-]+", package) or not re.fullmatch(r"\d+\.\d+\.\d+", version):
            raise ValueError("Expected an npm package with an exact release version")
    return vendor, [f"{p}@{v}" for p, v in packages]


def advisories(package):
    response = subprocess.run(
        ["gh", "api", "--method", "GET", "advisories", "--paginate", "--slurp",
         "-f", "type=reviewed", "-f", "ecosystem=npm", "-f", f"affects={package}",
         "-f", "per_page=100"],
        check=True, capture_output=True, text=True, timeout=90)
    pages = json.loads(response.stdout)
    if not isinstance(pages, list) or not pages or not all(isinstance(p, list) for p in pages):
        raise ValueError(f"Invalid GitHub advisory response for {package}")
    return sorted({a["ghsa_id"] for page in pages for a in page if not a["withdrawn_at"]})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--page", type=Path, action="append", default=[],
                        help="Also verify a portable HTML or hosted index.html on disk")
    parser.add_argument("--online", action="store_true", help="Query reviewed GitHub advisories via gh")
    args = parser.parse_args()
    vendor, packages = inventory(ROOT)
    for page in args.page:
        check_page(page, vendor)
    print("Reviewed versions:", ", ".join(packages))
    if not args.online:
        print("Offline integrity check only. Use --online for security advisories.")
        return 0
    found = False
    for package in packages:
        hits = advisories(package)
        print(f"{package}: {len(hits)} active reviewed advisories")
        for ghsa in hits:
            found = True
            print(f"  https://github.com/advisories/{ghsa}")
    return int(found)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        sys.exit(f"Dependency verification incomplete: {error}")
