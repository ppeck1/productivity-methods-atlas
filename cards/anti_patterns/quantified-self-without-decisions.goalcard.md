---
{
  "goalcard_id": "gc_antipattern_quantified-self-without-decisions",
  "record_type": "anti_pattern",
  "title": "Quantified self without decisions",
  "summary": "Measurement that does not alter action becomes surveillance of the self.",
  "severity": "Medium",
  "looks_like": "Tracking sleep, steps, mood, calories, focus, and time without changing behavior.",
  "replacement": "For each metric, define a threshold, decision, and review cadence.",
  "domain": "Feedback",
  "tags": [
    "self-tracking",
    "thresholds",
    "decisions"
  ],
  "source_refs": [
    "data/failure_references.json#/gc_antipattern_quantified-self-without-decisions"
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

# Quantified self without decisions

## Looks like

Tracking sleep, steps, mood, calories, focus, and time without changing behavior.

## Why it fails

Measurement that does not alter action becomes surveillance of the self.

## Replace with

For each metric, define a threshold, decision, and review cadence.

## Severity

Medium

## Tags

self-tracking, thresholds, decisions

## Record posture

This card is preserved, interpretable, and advisory-queryable. It is not canon-eligible by default.
