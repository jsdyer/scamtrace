import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_reporting_is_scoped_to_initialized_coolcode_tools(self):
        for owner, slug, enabled in [
            ("jsdyer", "coolcode-tool-template", False),
            ("another-owner", "my-tool", False),
            ("jsdyer", "my-tool", True),
        ]:
            with self.subTest(owner=owner, slug=slug):
                self.edit(id=slug, url=f"/{slug}/", source=f"https://github.com/{owner}/{slug}")
                build(self.root)
                page = (self.root / "dist/index.html").read_text()
                self.assertEqual('/assets/tool-metrics.js' in page, enabled)
                self.assertEqual(f'https://coolcode.ca/report/?tool={slug}' in page, enabled)
                self.assertNotIn("{{", page)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_capilano_static_page_and_observation_source(self):
        build(self.root)
        page = (self.root / "dist/capilano-ticket-warnings.html").read_text()
        self.assertIn("3,746", page)
        self.assertIn("capbridge.com/tickets-and-hours/", page)
        self.assertIn("Google Safe Browsing", page)
        self.assertIn("transparencyreport.google.com/safe-browsing/search?url=capilanobridge.com", page)
        confirmation = (self.root / "dist/evidence/capilano-netcraft-2026-12-10.md").read_text()
        self.assertIn("summary of private correspondence", confirmation)
        self.assertNotIn("mail.google.com", confirmation)
        self.assertNotIn("@", confirmation)
        self.assertIn("https://coolcode.ca/scamtrace/capilano-ticket-warnings.html", page)
        self.assertNotIn('href="https://capilanobridge.com', page)
        evidence = (self.root / "dist/evidence/capilano-2026-12-08.md").read_text()
        self.assertIn("The complete SQLite database has not been included", evidence)
        self.assertIn("2026-12-08 16:15:02", evidence)

    def test_directory_image_is_published_and_linked_on_the_main_page(self):
        build(self.root)
        out = self.root / "dist"
        image = (out / "scamtrace-preview.webp").read_bytes()
        self.assertEqual(image[:4], b"RIFF")
        self.assertEqual(image[8:12], b"WEBP")
        tag = 'property="og:image" content="https://coolcode.ca/scamtrace/scamtrace-preview.webp"'
        self.assertIn(tag, (out / "index.html").read_text())
        self.assertNotIn(tag, (out / "green-p-payment-warnings.html").read_text())

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()
