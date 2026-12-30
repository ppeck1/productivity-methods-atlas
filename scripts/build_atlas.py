#!/usr/bin/env python3
"""Build or verify the dependency-free, standalone Productivity Methods Atlas."""

import argparse
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

if __package__:
    from .case_content import build_goalcard_anchors, build_method_anchors, validate_cases
    from .navigation_content import validate_navigation
else:
    from case_content import build_goalcard_anchors, build_method_anchors, validate_cases
    from navigation_content import validate_navigation


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path("dist/productivity_methods_interactive_atlas_expanded.html")
OUT = ROOT / OUTPUT
DATA_FILES = {
    "methods": "methods.json",
    "antiPatterns": "anti_patterns.json",
    "selectionRules": "selection_rules.json",
    "failureMatrix": "failure_matrix.json",
    "sources": "sources.json",
    "cases": "cases.json",
    "lenses": "lenses.json",
    "methodGroups": "method_groups.json",
    "failureGroups": "failure_groups.json",
    "methodReferences": "method_references.json",
    "failureReferences": "failure_references.json",
}
SECTIONS = (
    "hero", "map", "methods", "failures", "chooser", "cases", "evidence", "matrix",
    "operating-model", "sources", "search",
)
STYLES = (
    "base.css", "components.css", "sections.css", "cases.css", "case-playground.css",
    "time-blocking-playground.css", "pdsa-run-chart-playground.css", "state-capacity-playground.css",
    "authority-routing-playground.css", "value-stream-playground.css", "cynefin-ooda-playground.css",
    "eisenhower-smart-playground.css", "annotated-case-visuals.css", "shell.css",
    "atlas-navigation.css", "diagnostic-map.css", "atlas-search.css", "reference-catalog.css",
    "reference-views.css", "field-guide.css", "print.css",
)
FEATURES = (
    "dom.js", "catalog-data.js", "catalog-references.js", "catalog.js", "decision-tables.js",
    "navigation.js", "evidence.js", "kanban-flow.js", "case-playground.js", "time-blocking-model.js",
    "time-blocking-playground.js", "pdsa-run-chart-model.js", "pdsa-run-chart-playground.js",
    "state-capacity-model.js", "state-capacity-playground.js", "authority-routing-model.js",
    "authority-routing-playground.js", "value-stream-model.js", "value-stream-playground.js",
    "cynefin-ooda-playground.js", "eisenhower-smart-playground.js", "annotated-case-visuals.js",
    "case-previews.js", "cases.js", "field-guide.js",
    "atlas-routes.js", "shell.js", "diagnostic-map.js", "atlas-search.js", "reference-views.js",
)
TOKEN = re.compile(r"\{\{([A-Z][A-Z0-9_]*)\}\}")


def read_source(path: Path) -> str:
    return path.read_text(encoding="utf-8").strip()


def fill(template: str, values: dict[str, str]) -> str:
    def replace(match):
        key = match[1]
        if key not in values:
            raise ValueError(f"Unexpected Atlas template token: {key}")
        return values[key]

    return TOKEN.sub(replace, template)


def embed_json(value) -> str:
    # The HTML parser recognizes closing script tags even for inert JSON blocks.
    payload = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    return payload.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")


def validate_featured_cases(hero, cases):
    """Each overview link needs the case content that creates its target."""
    targets = {f"{kind}-{case['id']}" for case in cases
               for kind, field in (("playground", "model"), ("visual", "visual"), ("record", "artifact"))
               if case.get(field)}
    for destination in re.findall(r'href="#((?:playground|visual|record)-[^"]+)"', hero):
        if destination not in targets:
            raise ValueError(f"Missing featured case destination: {destination}")


def render_atlas(root: Path = ROOT) -> str:
    src = root / "src"
    data = {
        name: json.loads(read_source(root / "data" / filename))
        for name, filename in DATA_FILES.items()
    }
    goalcards = json.loads(read_source(root / "data" / "goalcards.json"))
    data["methodAnchors"] = build_method_anchors(data["methods"], goalcards)
    data["failureAnchors"] = build_goalcard_anchors(data["antiPatterns"], goalcards, "anti_pattern", "gc_antipattern_")
    validate_cases(data["cases"], data["selectionRules"], data["methodAnchors"])
    taxonomy = json.loads(read_source(root / "data" / "taxonomy.json"))
    validate_navigation(data, taxonomy)
    counts = {
        "METHOD_COUNT": str(len(data["methods"])),
        "ANTI_COUNT": str(len(data["antiPatterns"])),
        "CASE_COUNT": str(len(data["cases"])),
        "LENS_COUNT": str(len(data["lenses"])),
    }
    sections = {
        f"SECTION_{name.upper().replace('-', '_')}": fill(
            read_source(src / "sections" / f"{name}.html"), counts
        )
        for name in SECTIONS
    }
    validate_featured_cases(sections["SECTION_HERO"], data["cases"])
    styles = "\n\n".join(read_source(src / "styles" / name) for name in STYLES)
    features = [read_source(src / "features" / name) for name in FEATURES]
    scripts = "\n\n".join([*features, read_source(src / "app.js")])
    return fill(read_source(src / "index.html"), {
        **counts,
        **sections,
        "ATLAS_CSS": styles,
        "ATLAS_DATA": embed_json(data),
        "ATLAS_JS": f'(() => {{\n"use strict";\n\n{scripts}\n}})();',
    }) + "\n"


def build_atlas(root: Path = ROOT, *, check: bool = False) -> Path:
    target = root / OUTPUT
    result = render_atlas(root).encode("utf-8")
    if target.is_file() and target.read_bytes() == result:
        return target
    if check:
        raise ValueError(f"{target} is stale or missing. Run python scripts/build_atlas.py.")

    target.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=target.parent, delete=False) as output:
        temporary = Path(output.name)
    try:
        temporary.write_bytes(result)
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
    return target


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the artifact without writing")
    args = parser.parse_args()
    try:
        target = build_atlas(check=args.check)
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    action = "Verified" if args.check else "Built"
    print(f"{action} {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
