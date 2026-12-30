---
{
  "goalcard_id": "gc_method_checklists-sops",
  "record_type": "method",
  "title": "Checklists / SOPs",
  "summary": "Externalize critical steps so memory failure does not become system failure.",
  "domain": "Safety",
  "evidence_posture": "Strong for repeatable critical steps",
  "risk": "Checklist theater; rote compliance without attention",
  "best_when": "Known-risk processes where omission is more dangerous than variation.",
  "use": "Use for startup/shutdown, release gates, ingestion gates, clinical handoffs, safety checks.",
  "avoid": "Avoid checklists for work that requires diagnosis unless the checklist includes decision points.",
  "outputs": [
    "critical-step list",
    "pause point",
    "signoff",
    "exception path"
  ],
  "tags": [
    "SOP",
    "memory aid",
    "gate",
    "verification"
  ],
  "source_refs": [
    "data/method_references.json#/gc_method_checklists-sops"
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
    "plane_default": "evidence",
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

# Checklists / SOPs

## Core

Externalize critical steps so memory failure does not become system failure.

## Best when

Known-risk processes where omission is more dangerous than variation.

## Use

Use for startup/shutdown, release gates, ingestion gates, clinical handoffs, safety checks.

## Avoid

Avoid checklists for work that requires diagnosis unless the checklist includes decision points.

## Main risk

Checklist theater; rote compliance without attention

## Outputs

- critical-step list
- pause point
- signoff
- exception path

## Tags

SOP, memory aid, gate, verification

## Record posture

This card is preserved, interpretable, and advisory-queryable. It is not canon-eligible by default.
