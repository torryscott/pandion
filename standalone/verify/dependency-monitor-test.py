"""Offline regression checks for the bundled dependency monitor."""
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[2]
script = root / "scripts/verify/bundled-dependencies.py"
spec = importlib.util.spec_from_file_location("monitor", script)
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class MonitorTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        for name in ["scripts/verify/bundled-dependencies.json", "scripts/minify-widget.sh",
                     "standalone/index.html"]:
            dst = self.base / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / name, dst)
        self.dir = self.base / "standalone/vendor"
        shutil.copytree(root / "standalone/vendor", self.dir)
        self.vendor, self.pins = monitor.inventory(self.base)

    def test_added_script(self):
        (self.dir / "other.js").write_text("/* new */")
        with self.assertRaisesRegex(ValueError, "inventory"):
            monitor.inventory(self.base)

    def test_changed_script(self):
        (self.dir / "svg2pdf.umd.min.js").write_bytes(b"outdated")
        with self.assertRaisesRegex(ValueError, "bytes"):
            monitor.inventory(self.base)

    def test_untracked_terser_change(self):
        (self.base / "scripts/minify-widget.sh").write_text('TERSER_VERSION="0.0.0"')
        with self.assertRaisesRegex(ValueError, "minifier"):
            monitor.inventory(self.base)

    def test_inline(self):
        fixture = self.base / "app.html"
        tags = [b"<script>\n" + data + b"\n</script>" for data in self.vendor.values()]
        fixture.write_bytes(b"".join(tags))
        monitor.check_page(fixture, self.vendor)
        for bad in [tags[:-1], tags + tags[:1], [tags[0].replace(b"Version", b"Altered")] + tags[1:]]:
            fixture.write_bytes(b"".join(bad))
            with self.assertRaises(ValueError):
                monitor.check_page(fixture, self.vendor)

    def test_hosted(self):
        fixture = self.base / "index.html"
        (self.base / "lib").mkdir()
        tags = []
        for name, data in self.vendor.items():
            filename = "lib/" + name[:-3] + ".0123456789.js"
            (self.base / filename).write_bytes(data)
            tags.append(f'<script src="{filename}"></script>')
        fixture.write_text("\n".join(tags))
        monitor.check_page(fixture, self.vendor)
        (self.base / filename).write_bytes(b"old")
        with self.assertRaises(ValueError):
            monitor.check_page(fixture, self.vendor)

    @patch.object(monitor.subprocess, "run")
    def test_advisories(self, request):
        request.return_value.stdout = json.dumps([
            [{"ghsa_id": "withdrawn", "withdrawn_at": "2026-01-01"}],
            [{"ghsa_id": "active", "withdrawn_at": None}]])
        self.assertEqual(monitor.advisories(self.pins[0]), ["active"])
        self.assertIn("affects=" + self.pins[0], request.call_args.args[0])
        self.assertTrue(request.call_args.kwargs["check"])
        request.return_value.stdout = "[[]]"
        self.assertEqual(monitor.advisories(self.pins[0]), [])
        for body in ("", "[]", "{}", "[[{}]]"):
            request.return_value.stdout = body
            with self.assertRaises((KeyError, ValueError)):
                monitor.advisories(self.pins[0])
        request.side_effect = subprocess.TimeoutExpired("gh", 90)
        with self.assertRaises(subprocess.TimeoutExpired):
            monitor.advisories(self.pins[0])


if __name__ == "__main__":
    unittest.main()
