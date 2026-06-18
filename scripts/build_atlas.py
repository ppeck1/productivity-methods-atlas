#!/usr/bin/env python3
"""Regenerate the interactive HTML atlas from structured JSON.

The generated file is display/export truth. Canonical data lives in /data and /docs.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / "templates" / "atlas_template.html"
OUT = ROOT / "index.html"

def load(name: str):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))

def main():
    html = TEMPLATE.read_text(encoding="utf-8")
    replacements = {
        "{{METHODS_JSON}}": json.dumps(load("methods.json"), ensure_ascii=False),
        "{{ANTI_PATTERNS_JSON}}": json.dumps(load("anti_patterns.json"), ensure_ascii=False),
        "{{SELECTION_RULES_JSON}}": json.dumps(load("selection_rules.json"), ensure_ascii=False),
        "{{FAILURE_MATRIX_JSON}}": json.dumps(load("failure_matrix.json"), ensure_ascii=False),
        "{{SOURCES_JSON}}": json.dumps(load("sources.json"), ensure_ascii=False),
    }
    for token, value in replacements.items():
        html = html.replace(token, value)
    OUT.write_text(html, encoding="utf-8")
    print(f"Wrote {OUT}")

if __name__ == "__main__":
    main()
