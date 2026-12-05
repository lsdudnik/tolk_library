#!/usr/bin/env python3
"""Create every format folder for a subject listed in data/catalog.json."""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "catalog.json"
SAFE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def create_subject_shelves(subject_id: str, formats: list[dict[str, object]]) -> list[Path]:
    if not SAFE_ID.fullmatch(subject_id):
        raise ValueError(f"Unsafe subject ID: {subject_id!r}")

    subject_root = ROOT / "shelves" / subject_id
    subject_root.mkdir(parents=True, exist_ok=True)
    created: list[Path] = []
    for item_format in formats:
        if item_format.get("shared"):
            continue
        format_id = item_format["id"]
        if not isinstance(format_id, str) or not SAFE_ID.fullmatch(format_id):
            raise ValueError(f"Unsafe format ID: {format_id!r}")
        folder = subject_root / format_id
        folder.mkdir(exist_ok=True)
        marker = folder / ".gitkeep"
        marker.touch(exist_ok=True)
        created.append(folder)
    return created


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--subject", help="Subject ID already present in data/catalog.json")
    choice.add_argument("--all", action="store_true", help="Create folders for every catalog subject")
    args = parser.parse_args()

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    subjects = catalog["subjects"]
    if args.all:
        selected = subjects
    else:
        selected = [subject for subject in subjects if subject["id"] == args.subject]
        if not selected:
            parser.error(f"Unknown subject ID {args.subject!r}; add it to data/catalog.json first")

    for subject in selected:
        folders = create_subject_shelves(subject["id"], catalog["formats"])
        print(f"{subject['id']}: prepared {len(folders)} format folders")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
