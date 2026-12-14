import tempfile
import unittest
from pathlib import Path

from build_catalog import build_question


class CatalogBuilderTests(unittest.TestCase):
    def test_extracts_labeled_question_approach_and_solution(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "01.Arrays" / "2.Medium" / "01.2_sum_problem.cpp"
            source.parent.mkdir(parents=True)
            source.write_text(
                "/*\nQUESITON:-\nFind two values whose sum matches the target.\n*/\n"
                "/*\nAPPROACH:\nUse a hash map.\n*/\n"
                "// CODE:-\nint twoSum() { return 1; }\n",
                encoding="utf-8",
            )

            question = build_question(source, root)

            self.assertEqual(question["topic"], "Arrays")
            self.assertEqual(question["difficulty"], "Medium")
            self.assertIn("two values", question["question"])
            self.assertEqual(question["approach"], "Use a hash map.")
            self.assertIn("int twoSum", question["solution"])
            self.assertEqual(question["leetcode_slug"], "2-sum-problem")

    def test_uses_first_comment_as_prompt_when_no_heading_exists(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "01.Arrays" / "1.Easy" / "08.Linear_search.cpp"
            source.parent.mkdir(parents=True)
            source.write_text("/*\nFind the target by scanning the array.\n*/\n", encoding="utf-8")

            question = build_question(source, root)

            self.assertEqual(question["question"], "Find the target by scanning the array.")
            self.assertEqual(question["solution"], "")

    def test_extracts_complexity_from_the_comment_block(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "01.Arrays" / "1.Easy" / "01.Largest_element.cpp"
            source.parent.mkdir(parents=True)
            source.write_text(
                "/*\nQUESTION:\nFind the largest element.\n"
                "TIME COMPLEXITY: O(N)\nSPACE COMPLEXITY: O(1)\n*/\n"
                "int largest() { return 1; }\n",
                encoding="utf-8",
            )

            question = build_question(source, root)

            self.assertEqual(question["time_complexity"], "O(N)")
            self.assertEqual(question["space_complexity"], "O(1)")


if __name__ == "__main__":
    unittest.main()
