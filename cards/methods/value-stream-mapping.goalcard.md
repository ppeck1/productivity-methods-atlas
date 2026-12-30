---
{
  "goalcard_id": "gc_method_value-stream-mapping",
  "record_type": "method",
  "title": "Value Stream Mapping",
  "summary": "Map value-adding and non-value-adding steps across the full stream from demand to delivery.",
  "domain": "Flow",
  "evidence_posture": "Strong process-visibility tool",
  "risk": "Pretty map without intervention",
  "best_when": "Understanding end-to-end delay, handoffs, rework, and queues.",
  "use": "Use before automation. It exposes where automation would merely speed up waste.",
  "avoid": "Avoid mapping only the visible work. Include waiting, approvals, rework, and information loss.",
  "outputs": [
    "current-state map",
    "future-state map",
    "delay inventory",
    "improvement backlog"
  ],
  "tags": [
    "value stream",
    "handoff",
    "delay",
    "current state"
  ],
  "source_refs": [
    "data/method_references.json#/gc_method_value-stream-mapping"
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

# Value Stream Mapping

## Core

Map value-adding and non-value-adding steps across the full stream from demand to delivery.

## Best when

Understanding end-to-end delay, handoffs, rework, and queues.

## Use

Use before automation. It exposes where automation would merely speed up waste.

## Avoid

Avoid mapping only the visible work. Include waiting, approvals, rework, and information loss.

## Main risk

Pretty map without intervention

## Outputs

- current-state map
- future-state map
- delay inventory
- improvement backlog

## Tags

value stream, handoff, delay, current state

## Record posture

This card is preserved, interpretable, and advisory-queryable. It is not canon-eligible by default.
