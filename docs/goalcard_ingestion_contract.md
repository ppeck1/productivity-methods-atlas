# GoalCard ingestion contract

A GoalCard represents one method or failure pattern. The Atlas stores its structured record in [goalcards.json](../data/goalcards.json) and copies that record into the JSON front matter of one Markdown file under [cards](../cards/). A reader can use the Markdown body on its own.

## Required fields

| Field | Meaning |
| --- | --- |
| `goalcard_id` | Unique, stable key. Method IDs start with `gc_method_` and failure IDs with `gc_antipattern_`. |
| `record_type` | `method` or `anti_pattern` |
| `title` | The catalog entry's name |
| `summary` | The method's `core` or the failure pattern's `why` |
| `domain` | A primary domain from [taxonomy.json](../data/taxonomy.json) |
| `tags` | A nonempty list of distinct terms, also displayed in the Markdown body |
| `source_refs` | A list containing the repository-relative path and JSON Pointer to this card's expanded reference |
| `capability` | Supported intake operations and review requirements |
| `governance` | Advisory status and how to interpret the record |
| `version_provenance` | Original schema version, source artifact and creation time |

## Resolving a source reference

Start at the repository root. Split the reference at `#`, load the JSON file on the left, and follow the pointer on the right. The key equals the GoalCard ID, so sorting or adding other entries leaves the link intact.

- The Kanban card points to `data/method_references.json#/gc_method_kanban`. The method's `evidence` object describes the guidance, its scope and any external citation. `atlas-synthesis` indicates the Atlas author's own synthesis.
- The multitasking card points to `data/failure_references.json#/gc_antipattern_multitasking-as-productivity`. The reference connects the interpretation to replacement methods and worked cases.

These links identify the Atlas material behind a record. Follow the method evidence note or the case's sources when assessing external support.

## Review status

The default intake settings for methods are shown below. Failure patterns use `interpretation` for `plane_default`. All records remain advisory and require review before promotion.

```yaml
capability:
  discovered: true
  preservable: true
  normalizable: true
  interpretable: true
  queryable: true
  canon_eligible: false
  required_adapter: markdown_goalcard_adapter
  safety_lane: accept
  failure_reason: null
governance:
  authority_default: advisory
  plane_default: evidence
  canon_status: not_promoted
  review_required_for_canon: true
```

Run `python -m unittest discover -s tests -p test_repo_integrity.py` from the repository root to check the manifest, source references and Markdown copies.
