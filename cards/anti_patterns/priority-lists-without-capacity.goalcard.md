---
{
  "goalcard_id": "gc_antipattern_priority-lists-without-capacity",
  "record_type": "anti_pattern",
  "title": "Priority lists without capacity",
  "summary": "Priority without deletion still overloads the system.",
  "severity": "High",
  "looks_like": "Everything is ranked, but nothing is removed.",
  "replacement": "Priority + WIP cap + explicit kill/defer list.",
  "domain": "Prioritization",
  "tags": [
    "workload",
    "capacity",
    "WIP",
    "defer"
  ],
  "source_refs": [
    "data/failure_references.json#/gc_antipattern_priority-lists-without-capacity"
  ],
  "capability": {
    "discovered": true,
    "preservable": true,
    "normalizable": true,
    "interpretable": true,
    "queryable": true,
    "canon_eligible": false,
    "required_adapter": "markdown_goalcard_adapter",
    "safety_lane": "accept",
    "failure_reason": null
  },
  "governance": {
    "authority_default": "advisory",
    "plane_default": "interpretation",
    "canon_status": "not_promoted",
    "review_required_for_canon": true
  },
  "version_provenance": {
    "schema_version": "0.1.0",
    "source_artifact": "productivity_methods_interactive_atlas_expanded.html",
    "created_at": "2026-05-28T00:00:00-04:00"
  }
}
---

# Priority lists without capacity

## Looks like

Everything is ranked, but nothing is removed.

## Why it fails

Priority without deletion still overloads the system.

## Replace with

Priority + WIP cap + explicit kill/defer list.

## Severity

High

## Tags

workload, capacity, WIP, defer

## Record posture

This card is preserved, interpretable, and advisory-queryable. It is not canon-eligible by default.
