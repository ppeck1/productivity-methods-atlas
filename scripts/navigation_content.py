"""Validate the authored map and searchable Atlas destinations."""

import re
from urllib.parse import urlsplit


METHOD_EVIDENCE_TYPES = {
    "research-paper", "practice-guide", "practice-account", "framework-source", "atlas-synthesis",
}


def validate_slugs(records, group):
    if not isinstance(records, list) or not records:
        raise ValueError(f"{group} must be a non-empty list.")
    ids = set()
    for record in records:
        slug = record.get("id") if isinstance(record, dict) else None
        if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or slug in ids:
            raise ValueError(f"{group} has an invalid or duplicate ID: {slug}")
        ids.add(slug)


def validate_topic_groups(groups, anchors, label):
    validate_slugs(groups, label)
    expected = set(anchors.values())
    seen = set()
    for group in groups:
        for field in ("title", "description"):
            value = group.get(field)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"{label} group {group['id']} needs text in {field}.")
        entries = group.get("entryIds")
        if not isinstance(entries, list) or not entries:
            raise ValueError(f"{label} group {group['id']} must list entries.")
        for entry in entries:
            if not isinstance(entry, str) or entry not in expected or entry in seen:
                raise ValueError(f"{label} has an invalid or duplicate entry: {entry}")
            seen.add(entry)
    if seen != expected:
        raise ValueError(f"{label} must cover every catalog entry.")


def validate_references(references, anchors, label):
    if not isinstance(references, dict) or references.keys() != set(anchors.values()):
        raise ValueError(f"{label} must cover every catalog entry.")
    for anchor, reference in references.items():
        if not isinstance(reference, dict):
            raise ValueError(f"{label} entry {anchor} must be an object.")
        steps = reference.get("steps")
        if not isinstance(steps, list) or not steps:
            raise ValueError(f"{label} entry {anchor} must have practical steps.")
        for value in (reference.get("example"), reference.get("check"), *steps):
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"{label} entry {anchor} needs an example, steps, and a check in plain text.")


def validate_method_evidence(references):
    for anchor, reference in references.items():
        evidence = reference.get("evidence")
        kind = evidence.get("type") if isinstance(evidence, dict) else None
        if not isinstance(kind, str) or kind not in METHOD_EVIDENCE_TYPES:
            raise ValueError(f"Method reference {anchor} has an invalid evidence type.")
        note = evidence.get("note")
        if not isinstance(note, str) or not note.strip():
            raise ValueError(f"Method reference {anchor} needs an evidence scope note.")
        source = evidence.get("source")
        if kind == "atlas-synthesis" and source is None:
            continue
        if not isinstance(source, dict) or any(
            not isinstance(source.get(field), str) or not source[field].strip() for field in ("label", "url")
        ):
            raise ValueError(f"Method reference {anchor} needs a labeled evidence source.")
        try:
            target = urlsplit(source["url"])
            valid_target = target.scheme in ("http", "https") and target.hostname and not target.username
        except ValueError:
            valid_target = False
        if not valid_target:
            raise ValueError(f"Method reference {anchor} needs a valid web evidence source.")


def validate_navigation(data, taxonomy):
    lenses = data["lenses"]
    validate_slugs(data["selectionRules"], "Decision Guide")
    validate_slugs(lenses, "Diagnostic map")
    validate_topic_groups(data["methodGroups"], data["methodAnchors"], "Method topics")
    validate_topic_groups(data["failureGroups"], data["failureAnchors"], "Failure pattern topics")
    if [lens.get("label") for lens in lenses] != taxonomy["diagnostic_lenses"]:
        raise ValueError("Diagnostic map labels must follow the diagnostic lenses in the taxonomy.")

    methods = set(data["methodAnchors"].values())
    cases = {case["id"] for case in data["cases"]}
    validate_references(data["methodReferences"], data["methodAnchors"], "Method references")
    validate_method_evidence(data["methodReferences"])
    validate_references(data["failureReferences"], data["failureAnchors"], "Failure references")
    methods_with_cases = {anchor for case in data["cases"] for anchor in case["methodIds"]}
    if missing := methods - methods_with_cases:
        raise ValueError(f"Method references need a worked case: {', '.join(sorted(missing))}.")
    for anchor, reference in data["failureReferences"].items():
        for field, targets in (("methodIds", methods), ("caseIds", cases)):
            links = reference.get(field, [])
            if not isinstance(links, list) or not links or any(
                not isinstance(link, str) or link not in targets for link in links
            ) or len(links) != len(set(links)):
                raise ValueError(f"Failure reference {anchor} has an invalid {field} link.")

    for lens in lenses:
        label = lens["label"]
        for name in ("title", "description"):
            value = lens.get(name)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"{label} lens needs text in {name}.")
        symptoms = lens.get("symptoms")
        if not isinstance(symptoms, list) or not symptoms or any(not isinstance(value, str) or not value.strip() for value in symptoms):
            raise ValueError(f"{label} lens needs symptoms.")
        for field, targets in (("methodIds", methods), ("caseIds", cases)):
            links = lens.get(field)
            if not isinstance(links, list) or any(not isinstance(link, str) or link not in targets for link in links):
                raise ValueError(f"{label} lens has an invalid {field} link.")
