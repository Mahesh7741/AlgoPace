import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import resolve_leetcode_links


class LeetCodeLinkResolverTests(unittest.TestCase):
    def test_resolves_blank_catalog_slug_from_title_and_alias(self):
        question = {
            "id": "arrays-3-sum",
            "title": "3 Sum",
            "leetcode_slug": "",
            "leetcode_url": "https://leetcode.com/problemset/?search=3+Sum",
        }
        with tempfile.TemporaryDirectory() as temporary:
            catalog = Path(temporary) / "questions.json"
            catalog.write_text(json.dumps([question]), encoding="utf-8")

            def query_slugs(slugs):
                self.assertIn("3-sum", slugs)
                self.assertIn("3sum", slugs)
                return {"3sum": {"title": "3Sum", "titleSlug": "3sum"}}

            with patch.object(resolve_leetcode_links, "CATALOG", catalog), patch.object(
                resolve_leetcode_links, "query_slugs", side_effect=query_slugs
            ):
                resolve_leetcode_links.main()

            resolved = json.loads(catalog.read_text(encoding="utf-8"))[0]

        self.assertEqual(resolved["leetcode_slug"], "3sum")
        self.assertEqual(resolved["leetcode_url"], "https://leetcode.com/problems/3sum/")


if __name__ == "__main__":
    unittest.main()
