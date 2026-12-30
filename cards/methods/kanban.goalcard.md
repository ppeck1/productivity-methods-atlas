---
{
  "goalcard_id": "gc_method_kanban",
  "record_type": "method",
  "title": "Kanban",
  "summary": "Visualize workflow, limit work in progress, manage flow, and improve based on observed bottlenecks.",
  "domain": "Flow",
  "evidence_posture": "Strong as visual control + WIP discipline",
  "risk": "Task-board decoration without WIP limits",
  "best_when": "Personal or team work where too much parallel work hides blockers and inflates cycle time.",
  "use": "Use when the main problem is uncontrolled concurrency, hidden stuck work, or repeated re-orientation.",
  "avoid": "Avoid treating Kanban as a to-do list. Without WIP limits and explicit policies, it is just a wall of anxiety.",
  "outputs": [
    "workflow board",
    "WIP caps",
    "blocked lane",
    "cycle-time signal"
  ],
  "tags": [
    "WIP",
    "flow",
    "pull",
    "blocked",
    "cycle time"
  ],
  "source_refs": [
    "data/method_references.json#/gc_method_kanban"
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

# Kanban

## Core

Visualize workflow, limit work in progress, manage flow, and improve based on observed bottlenecks.

## Best when

Personal or team work where too much parallel work hides blockers and inflates cycle time.

## Use

Use when the main problem is uncontrolled concurrency, hidden stuck work, or repeated re-orientation.

## Avoid

Avoid treating Kanban as a to-do list. Without WIP limits and explicit policies, it is just a wall of anxiety.

## Main risk

Task-board decoration without WIP limits

## Outputs

- workflow board
- WIP caps
- blocked lane
- cycle-time signal

## Tags

WIP, flow, pull, blocked, cycle time

## Record posture

This card is preserved, interpretable, and advisory-queryable. It is not canon-eligible by default.
