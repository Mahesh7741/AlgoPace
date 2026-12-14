#!/usr/bin/env python3
"""Verify catalog slugs against LeetCode's public question metadata."""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path


CATALOG = Path("src/data/questions.json")
ENDPOINT = "https://leetcode.com/graphql/"
ALIASES = {
    "2-sum-problem": "two-sum",
    "3-sum-problem": "3sum",
    "3-sum": "3sum",
    "4-sum-problem": "4sum",
    "4-sum": "4sum",
    "best-time-to-buy-sell-stock": "best-time-to-buy-and-sell-stock",
    "merge-overlapping-subintervals": "merge-intervals",
    "search-element-in-rotated-sorted-array": "search-in-rotated-sorted-array",
}


def query_slugs(slugs: list[str]) -> dict[str, dict[str, str]]:
    aliases = [f"q{index}: question(titleSlug: {json.dumps(slug)}) {{ title titleSlug }}" for index, slug in enumerate(slugs)]
    body = json.dumps({"query": "query {" + " ".join(aliases) + "}"})
    request = urllib.request.Request(
        ENDPOINT,
        data=body.encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Origin": "https://leetcode.com",
            "Referer": "https://leetcode.com/problemset/",
            "User-Agent": "AlgoPace local catalog link verifier",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        result = json.loads(response.read().decode("utf-8"))
    verified = {}
    for index, slug in enumerate(slugs):
        question = result.get("data", {}).get(f"q{index}")
        if question and question.get("titleSlug") == slug:
            verified[slug] = question
    return verified


def main() -> None:
    questions = json.loads(CATALOG.read_text(encoding="utf-8"))
    candidates: dict[str, str] = {}
    candidate_by_id: dict[str, str] = {}
    for question in questions:
        candidate = question["leetcode_slug"] or re.sub(
            r"[^a-z0-9]+", "-", question["title"].lower()
        ).strip("-")
        candidate_by_id[question["id"]] = candidate
        candidates.setdefault(candidate, candidate)
        alias = ALIASES.get(candidate)
        if alias:
            candidates.setdefault(alias, candidate)

    all_candidates = list(candidates)
    verified: dict[str, dict[str, str]] = {}
    for start in range(0, len(all_candidates), 20):
        batch = all_candidates[start : start + 20]
        verified.update(query_slugs(batch))
        if start + 20 < len(all_candidates):
            time.sleep(0.25)

    resolved_count = 0
    for question in questions:
        candidate = candidate_by_id[question["id"]]
        alias = ALIASES.get(candidate)
        match = verified.get(candidate) or (verified.get(alias) if alias else None)
        if match:
            question["leetcode_slug"] = match["titleSlug"]
            question["leetcode_url"] = f"https://leetcode.com/problems/{match['titleSlug']}/"
            resolved_count += 1
        else:
            question["leetcode_slug"] = ""
            question["leetcode_url"] = (
                "https://leetcode.com/problemset/?search="
                + urllib.parse.quote_plus(question["title"])
            )
    CATALOG.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Verified {resolved_count} direct LeetCode links; kept search links for {len(questions) - resolved_count} questions.")


if __name__ == "__main__":
    main()
