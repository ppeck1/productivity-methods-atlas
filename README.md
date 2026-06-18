# Productivity Methods Atlas

An interactive diagnostic atlas for choosing productivity methods by failure mode rather than habit, taste, or tool fashion.

The atlas organizes productivity, workflow, safety, and governance methods around the practical question:

> What kind of failure is this, and what method actually changes the next decision?

## What is included

- 30 productivity and workflow method families
- 15 common failure patterns and anti-patterns
- 8 diagnostic selection lenses
- A constraint-first operating model
- Searchable method and anti-pattern catalogs
- Decision and failure matrices
- Structured JSON source data
- Portable MethodCards for record-level review
- A standalone HTML demo

## Demo

Open `index.html` locally or publish this repository with GitHub Pages.

The demo is generated from structured data and has no external runtime dependency.

## Repository layout

```text
data/       Structured method, anti-pattern, matrix, source, and card data
cards/      Portable MethodCard records for individual methods and anti-patterns
docs/       Public source notes and MethodCard schema
scripts/    Static atlas build script
templates/  HTML template used by the build script
tests/      Integrity checks for source counts and generated demo presence
index.html  Generated interactive atlas demo
```

## Build

```bash
python scripts/build_atlas.py
```

## Validate

```bash
python tests/test_repo_integrity.py
```

## Design posture

This is an evidence-aware synthesis and interface project, not a claim that every method has equal scientific status. Each method is treated as a candidate tool with a best-fit context, failure mode, misuse risk, and salvage strategy.

The core rule is simple: diagnose the failure substrate before choosing the method.
