# MethodCard Schema

This repo uses `MethodCard` records as portable units for review, search, and future ingestion into structured knowledge systems.

The purpose is stable:

> one method, anti-pattern, matrix row, source note, or doctrine fragment should be independently preservable, interpretable, queryable, and reviewable.

## Why MethodCards exist

The full atlas is useful for humans, but structured reuse benefits from smaller records with explicit capability metadata. A MethodCard prevents the system from treating a large HTML artifact as one undifferentiated source.

## Required fields

```yaml
goalcard_id: gc_<stable_slug>
record_type: method | anti_pattern | selection_rule | source | doctrine
title: string
summary: string
domain: string | null
tags: []
source_refs: []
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

## Hard rule

`canon_eligible` defaults to false.

A MethodCard may be queryable and still not canonical. It becomes canonical only through review.
