#!/usr/bin/env python3
"""Build AlgoPace's default question catalog from a Striver A2Z folder."""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from urllib.parse import quote_plus


SECTION_PATTERNS = [
    ("question", re.compile(r"^(?:QUESTIONS?|QUESITON|QUESION)\s*[:\-]*$", re.I)),
    ("approach", re.compile(r"^APPROACH\s*[:\-]*$", re.I)),
    ("solution", re.compile(r"^CODE\s*[:\-]*$", re.I)),
    ("time_complexity", re.compile(r"^TIME\s+COMPLEXITY\s*[:=\-]*$", re.I)),
    ("space_complexity", re.compile(r"^SPACE\s+COMPLEXITY\s*[:=\-]*$", re.I)),
    ("complexity", re.compile(r"^COMPLEXITY(?:\s+ANALYSIS)?\s*[:=\-]*$", re.I)),
]
DIFFICULTY_PATTERN = re.compile(r"^\d*[._\s]*(Easy|Medium|Hard)$", re.I)


def normalize_comment_line(line: str) -> str:
    return re.sub(r"\s*\*{1,2}$", "", re.sub(r"^\s*\*{1,2}\s*", "", line.strip())).strip()


def section_type(line: str) -> str | None:
    normalized = normalize_comment_line(line)
    for name, pattern in SECTION_PATTERNS:
        if pattern.fullmatch(normalized):
            return name
    return None


def clean_comment(body: str) -> str:
    return re.sub(r"^\s*\* ?", "", body, flags=re.M)


def comment_blocks(source: str) -> list[tuple[int, int, str]]:
    return [
        (match.start(), match.end(), clean_comment(match.group(1)))
        for match in re.finditer(r"/\*([\s\S]*?)\*/", source)
    ]


def comment_sections(body: str) -> dict[str, str]:
    sections: dict[str, list[str]] = {}
    current: str | None = None
    for line in body.splitlines():
        marker = section_type(line)
        if marker:
            current = marker
            sections.setdefault(current, [])
        elif current:
            sections[current].append(line)
    return {name: "\n".join(lines).strip() for name, lines in sections.items()}


def get_section(blocks: list[tuple[int, int, str]], name: str) -> str:
    for _, _, body in blocks:
        value = comment_sections(body).get(name, "")
        if value:
            return value
    return ""


def question_fallback(blocks: list[tuple[int, int, str]]) -> str:
    for _, _, body in blocks:
        lines = body.splitlines()
        marker_index = next((i for i, line in enumerate(lines) if section_type(line)), None)
        preamble = "\n".join(lines[:marker_index] if marker_index is not None else lines).strip()
        if preamble and not re.match(r"^(?:TIME|SPACE)\s+COMPLEXITY", preamble, re.I):
            return preamble
    return ""


def strip_complexity_tail(code: str) -> str:
    patterns = [
        r"(?im)^\s*//\s*(?:TIME|SPACE)\s+COMPLEXITY\s*[:=]",
        r"(?is)/\*\s*(?:TIME|SPACE)\s+COMPLEXITY\s*[:=]",
        r"(?is)/\*\s*COMPLEXITY(?:\s+ANALYSIS)?\s*[:=]",
    ]
    end = len(code)
    for pattern in patterns:
        match = re.search(pattern, code)
        if match:
            end = min(end, match.start())
    return code[:end].strip()


def get_solution(source: str, blocks: list[tuple[int, int, str]]) -> str:
    inline_marker = re.search(r"(?im)^\s*//\s*CODE\s*[:\-]?\s*$", source)
    if inline_marker:
        return strip_complexity_tail(source[inline_marker.end() :])

    for _, end, body in blocks:
        if "solution" in comment_sections(body):
            return strip_complexity_tail(source[end:])

    start = 0
    remainder = source
    while True:
        leading = re.match(r"\s*(?:/\*[\s\S]*?\*/|//[^\r\n]*(?:\r?\n|$))", remainder)
        if not leading:
            break
        start += leading.end()
        remainder = source[start:]
    return strip_complexity_tail(remainder)


def clean_component(value: str) -> str:
    value = re.sub(r"^\d+[._\s]*", "", value)
    value = re.sub(r"[_\.]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def title_from_filename(path: Path) -> str:
    title = re.sub(r"^\d+[._\s]*", "", path.stem)
    title = re.sub(r"[_-]+", " ", title)
    return re.sub(r"\s+", " ", title).strip().title()


def slug_from_title(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug


def extract_complexity(blocks: list[tuple[int, int, str]], source: str, kind: str) -> str:
    section = get_section(blocks, f"{kind}_complexity")
    if section:
        return re.sub(r"^\s*[:=]\s*", "", section).strip()
    pattern = rf"(?im)^\s*(?://\s*)?\*{{0,2}}\s*{kind}\s+COMPLEXITY\s*[:=]\s*(.+?)\s*\*{{0,2}}\s*$"
    match = re.search(pattern, source)
    return match.group(1).strip() if match else ""


def build_question(file_path: Path, source_root: Path) -> dict[str, object]:
    relative = file_path.relative_to(source_root)
    parts = relative.parts
    topic = clean_component(parts[0]) if len(parts) > 1 else "Imported Questions"
    difficulty = "Unrated"
    for part in parts[1:-1]:
        match = DIFFICULTY_PATTERN.fullmatch(part)
        if match:
            difficulty = match.group(1).title()
            break

    source = file_path.read_text(encoding="utf-8", errors="replace")
    blocks = comment_blocks(source)
    title = title_from_filename(file_path)
    normalized_path = relative.as_posix()
    slug = slug_from_title(title)
    question = get_section(blocks, "question") or question_fallback(blocks)
    return {
        "id": normalized_path.lower(),
        "title": title,
        "topic": topic,
        "difficulty": difficulty,
        "question": question,
        "approach": get_section(blocks, "approach"),
        "solution": get_solution(source, blocks),
        "time_complexity": extract_complexity(blocks, source, "time"),
        "space_complexity": extract_complexity(blocks, source, "space"),
        "source_path": normalized_path,
        "leetcode_slug": slug,
        "leetcode_url": f"https://leetcode.com/problemset/?search={quote_plus(title)}",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Folder containing the numbered topic folders")
    parser.add_argument("--output", type=Path, default=Path("src/data/questions.json"))
    args = parser.parse_args()
    source_root = args.source.resolve()
    if not source_root.is_dir():
        parser.error(f"Source folder does not exist: {source_root}")

    files = sorted(source_root.rglob("*.cpp"), key=lambda path: path.relative_to(source_root).as_posix().lower())
    if not files:
        parser.error(f"No .cpp files found beneath {source_root}")

    questions = [build_question(path, source_root) for path in files]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    missing = sum(not question["question"] for question in questions)
    print(f"Wrote {len(questions)} questions to {args.output}; {missing} have no extractable prompt.")


if __name__ == "__main__":
    main()
