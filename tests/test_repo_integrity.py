#!/usr/bin/env python3
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]

def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)

methods = json.loads((ROOT / "data" / "methods.json").read_text(encoding="utf-8"))
anti = json.loads((ROOT / "data" / "anti_patterns.json").read_text(encoding="utf-8"))
goalcards = json.loads((ROOT / "data" / "goalcards.json").read_text(encoding="utf-8"))

if len(methods) != 30:
    fail(f"expected 30 methods, found {len(methods)}")
if len(anti) != 15:
    fail(f"expected 15 anti-patterns, found {len(anti)}")
if len(goalcards) != 45:
    fail(f"expected 45 goalcards, found {len(goalcards)}")

for card in goalcards:
    cap = card.get("capability", {})
    if cap.get("canon_eligible") is not False:
        fail(f"{card['goalcard_id']} violates canon_eligible default false")
    for key in ["discovered","preservable","normalizable","interpretable","queryable","required_adapter","safety_lane"]:
        if key not in cap:
            fail(f"{card['goalcard_id']} missing capability.{key}")

for path in [
    ROOT / "index.html",
]:
    if not path.exists():
        fail(f"missing generated demo HTML: {path}")

print("PASS: repo integrity checks passed")
