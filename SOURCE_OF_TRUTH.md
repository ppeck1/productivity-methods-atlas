# Source of Truth Contract

## Layer hierarchy

```text
Tier 0: Historical release tagged 2026-06-18
Tier 1: JSON data files in /data
Tier 2: GoalCards in /cards
Tier 3: Markdown doctrine in /docs
Tier 4: Presentation source in /src
Tier 5: Generated HTML in /dist
```

## Practical rule

- Edit JSON for structured method records.
- Edit `data/method_references.json` and `data/failure_references.json` for expanded catalog references. Key them by the existing GoalCard IDs and use `example`, ordered `steps`, and `check`. Failure references link to replacement methods through `methodIds` and can link to worked cases through `caseIds`.
- In method references, use `evidence.type` and `evidence.note` to describe the basis and scope of the guidance. A linked `evidence.source` supplies its label and URL. Use `atlas-synthesis` for Atlas-authored guidance whose scope needs to be explained without a single source.
- Edit `data/cases.json` for worked examples, source links, and scenario inputs. A Decision Guide row can refer to a case by its `caseId`.
- Edit Markdown for explanatory doctrine.
- Keep each Markdown GoalCard's metadata identical to its entry in `data/goalcards.json`. See the [ingestion contract](docs/goalcard_ingestion_contract.md).
- Edit `src/sections/` for the interface text and HTML, `src/features/` for interactions, and `src/styles/` for presentation.
- Run `python scripts/build_atlas.py` to regenerate HTML from its source.
- Run `python scripts/build_atlas.py --check` to verify the delivered HTML.

## Release history

The tag `2026-06-18` preserves the earlier public version. Build the current standalone file at `dist/productivity_methods_interactive_atlas_expanded.html`. The public portfolio serves an exact copy of that export.
