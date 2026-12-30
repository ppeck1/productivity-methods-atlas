"""Exercise the standalone release and its embedded data."""

import copy
import json
import shutil
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_atlas


class AtlasDataParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.datasets = []
        self._inside_data = False

    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("id") == "atlas-data":
            self.datasets.append({"type": dict(attrs).get("type"), "body": ""})
            self._inside_data = True

    def handle_endtag(self, tag):
        if tag == "script":
            self._inside_data = False

    def handle_data(self, data):
        if self._inside_data:
            self.datasets[-1]["body"] += data


class BuildTests(unittest.TestCase):
    def test_featured_exercises_require_renderable_content(self):
        hero = (ROOT / "src/sections/hero.html").read_text(encoding="utf-8")
        cases = json.loads((ROOT / "data/cases.json").read_text(encoding="utf-8"))
        for case_id, field in (("cognitive-load-redesign", "visual"), ("cynefin-ooda", "model"),
                               ("value-stream-lean", "model")):
            with self.subTest(case_id=case_id):
                edited = copy.deepcopy(cases)
                next(case for case in edited if case["id"] == case_id).pop(field)
                with self.assertRaisesRegex(ValueError, f"Missing featured case destination: .*{case_id}"):
                    build_atlas.validate_featured_cases(hero, edited)

    def test_release_matches_project_sources(self):
        self.assertEqual(build_atlas.build_atlas(check=True), build_atlas.OUT)

    def test_release_contains_canonical_data_as_inert_json(self):
        parser = AtlasDataParser()
        parser.feed(build_atlas.render_atlas())
        self.assertEqual(len(parser.datasets), 1)
        dataset = parser.datasets[0]
        self.assertEqual(dataset["type"], "application/json")
        expected_sources = {
            "methods": "methods",
            "antiPatterns": "anti_patterns",
            "selectionRules": "selection_rules",
            "failureMatrix": "failure_matrix",
            "sources": "sources",
            "cases": "cases",
            "lenses": "lenses",
            "methodGroups": "method_groups",
            "failureGroups": "failure_groups",
            "methodReferences": "method_references",
            "failureReferences": "failure_references",
        }
        expected = {
            key: json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))
            for key, name in expected_sources.items()
        }
        goalcards = json.loads((ROOT / "data" / "goalcards.json").read_text(encoding="utf-8"))
        expected["methodAnchors"] = {
            card["title"]: card["goalcard_id"]
            for card in goalcards if card["record_type"] == "method"
        }
        expected["failureAnchors"] = {
            card["title"]: card["goalcard_id"]
            for card in goalcards if card["record_type"] == "anti_pattern"
        }
        self.assertEqual(json.loads(dataset["body"]), expected)

    def test_navigation_requires_existing_destinations(self):
        parser = AtlasDataParser()
        parser.feed(build_atlas.render_atlas())
        data = json.loads(parser.datasets[0]["body"])
        taxonomy = json.loads((ROOT / "data" / "taxonomy.json").read_text(encoding="utf-8"))
        invalid_rule = copy.deepcopy(data)
        invalid_rule["selectionRules"][1]["id"] = invalid_rule["selectionRules"][0]["id"]
        with self.assertRaisesRegex(ValueError, "Decision Guide has an invalid or duplicate ID"):
            build_atlas.validate_navigation(invalid_rule, taxonomy)
        for field, missing in (("methodIds", "gc_method_absent"), ("caseIds", "absent")):
            with self.subTest(field=field):
                invalid_lens = copy.deepcopy(data)
                invalid_lens["lenses"][0][field].append(missing)
                with self.assertRaisesRegex(ValueError, f"invalid {field} link"):
                    build_atlas.validate_navigation(invalid_lens, taxonomy)

    def test_reference_topics_cover_each_catalog_card_once(self):
        parser = AtlasDataParser()
        parser.feed(build_atlas.render_atlas())
        data = json.loads(parser.datasets[0]["body"])
        taxonomy = json.loads((ROOT / "data" / "taxonomy.json").read_text(encoding="utf-8"))
        cases = (
            ("methodGroups", "invalid or duplicate entry", lambda groups: groups[0]["entryIds"].append(groups[1]["entryIds"][0])),
            ("failureGroups", "must cover every catalog entry", lambda groups: groups[0]["entryIds"].pop()),
        )
        for field, message, change in cases:
            with self.subTest(field=field):
                changed = copy.deepcopy(data)
                change(changed[field])
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_navigation(changed, taxonomy)

    def test_expanded_references_require_content_and_existing_destinations(self):
        parser = AtlasDataParser()
        parser.feed(build_atlas.render_atlas())
        data = json.loads(parser.datasets[0]["body"])
        taxonomy = json.loads((ROOT / "data" / "taxonomy.json").read_text(encoding="utf-8"))
        method = data["methodAnchors"]["Kanban"]
        failure = data["failureAnchors"]["Multitasking as productivity"]
        changes = (
            ("Method references must cover every catalog entry", lambda data: data["methodReferences"].pop(method)),
            ("must have practical steps", lambda data: data["methodReferences"][method].update(steps=[])),
            ("Method references need a worked case", lambda data: data["cases"][0]["methodIds"].remove(method)),
            ("invalid methodIds link", lambda data: data["failureReferences"][failure].update(methodIds=["missing"])),
            ("invalid caseIds link", lambda data: data["failureReferences"][failure].update(caseIds=["missing"])),
            ("invalid caseIds link", lambda data: data["failureReferences"][failure].update(caseIds=[])),
        )
        for message, change in changes:
            with self.subTest(message=message):
                altered = copy.deepcopy(data)
                change(altered)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_navigation(altered, taxonomy)

    def test_case_contract_rejects_broken_links_and_model_inputs(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        cases = read("cases")
        rules = read("selection_rules")
        anchors = build_atlas.build_method_anchors(read("methods"), read("goalcards"))
        build_atlas.validate_cases(cases, rules, anchors)
        changes = (
            ("caseId must name an existing case", lambda cases, rules: rules[0].update(caseId="missing")),
            ("unknown method anchor", lambda cases, rules: cases[0].update(methodIds=["gc_method_missing"])),
            ("board.day exceeds", lambda cases, rules: cases[0]["board"].update(day=11)),
            ("preset.wipLimit must fall inside", lambda cases, rules: cases[0]["preset"].update(wipLimit=99)),
        )
        for message, change in changes:
            with self.subTest(message=message):
                altered_cases, altered_rules = copy.deepcopy((cases, rules))
                change(altered_cases, altered_rules)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_cases(altered_cases, altered_rules, anchors)

    def test_case_can_be_authored_without_a_board_or_playground(self):
        data = json.loads((ROOT / "data" / "cases.json").read_text(encoding="utf-8"))
        plain_case = {field: data[0][field] for field in ("id", "title", "summary", "methodIds", "example", "sources")}
        anchors = {"Kanban": "gc_method_kanban", "Theory of Constraints": "gc_method_theory-of-constraints-toc"}
        build_atlas.validate_cases([plain_case], [{"caseId": plain_case["id"]}], anchors)

    def test_each_map_lens_links_to_a_case_reachable_from_the_guide(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        lenses = {lens["id"]: lens["caseIds"] for lens in read("lenses")}
        rules = {rule["id"]: rule.get("caseId") for rule in read("selection_rules")}
        for lens_id, case_ids in lenses.items():
            with self.subTest(lens=lens_id):
                self.assertTrue(case_ids)
        for lens_id, rule_id, case_id in (
            ("state", "capacity-drops", "state-capacity"),
            ("knowledge", "lost-context", "knowledge-handoff"),
            ("authority", "approver-unclear", "authority-routing"),
            ("safety", "unsafe-or-unclear", "safety-stop-check"),
        ):
            with self.subTest(lens=lens_id):
                self.assertIn(case_id, lenses[lens_id])
                self.assertEqual(rules[rule_id], case_id)

    def test_capacity_routing_and_artifact_validate_authoring_errors(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        cases = {record["id"]: record for record in read("cases")}
        anchors = build_atlas.build_method_anchors(read("methods"), read("goalcards"))
        changes = (
            ("state-capacity", "must fit the shorter summary", lambda case: case["fixture"].update(briefMinutes=75)),
            ("state-capacity", "align with step", lambda case: case["preset"].update(focusMinutes=46)),
            ("authority-routing", "requires a distinct named approver", lambda case: case["fixture"]["decisionTypes"][2].update(backup="Deputy")),
            ("authority-routing", "must name a listed decision type", lambda case: case["preset"].update(decisionType="absent")),
            ("knowledge-handoff", "artifact.fields must list", lambda case: case["artifact"].update(fields=[])),
        )
        for case_id, message, change in changes:
            with self.subTest(case_id=case_id, message=message):
                altered = copy.deepcopy(cases[case_id])
                change(altered)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_cases([altered], [{"caseId": case_id}], anchors)

    def test_annotated_visuals_and_decision_exercises_validate_case_data(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        cases = {case["id"]: case for case in read("cases")}
        anchors = build_atlas.build_method_anchors(read("methods"), read("goalcards"))
        changes = (
            ("cognitive-load-redesign", "cannot exceed total", lambda case: case["visual"]["scores"].update(after=5)),
            ("dmaic-rework", "cannot exceed first-route returns", lambda case: case["visual"].update(staleReturns=19)),
            ("zettelkasten-synthesis", "must have distinct IDs", lambda case: case["visual"]["notes"][1].update(id="V-12")),
            ("cynefin-ooda", "probe counts must fit", lambda case: case["fixture"].update(questionDropOffQuestions=10)),
            ("eisenhower-smart", "case plan exceeds", lambda case: case["fixture"].update(capacityMinutes=45)),
            ("eisenhower-smart", "must name a listed goal", lambda case: case["fixture"].update(expectedGoal="missing")),
        )
        for case_id, message, change in changes:
            with self.subTest(case_id=case_id, message=message):
                altered = copy.deepcopy(cases[case_id])
                change(altered)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_cases([altered], [], anchors)

    def test_time_blocking_validates_timeline_and_schedule_preset(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        case = next(record for record in read("cases") if record["model"] == "time-blocking")
        anchors = build_atlas.build_method_anchors(read("methods"), read("goalcards"))
        rule = next(row for row in read("selection_rules") if row.get("caseId") == case["id"])
        build_atlas.validate_cases([case], [rule], anchors)
        changes = (
            ("arrivals must be ordered", lambda case: case["fixture"].update(arrivals=[5, 1])),
            ("starts must be strictly increasing", lambda case: case["fixture"]["schedules"][0].update(starts=[45, 45])),
            ("starts must be strictly increasing", lambda case: case["fixture"]["schedules"][0].update(starts=[120])),
            ("duplicate schedule ID", lambda case: case["fixture"]["schedules"][1].update(id="two")),
            ("scheduleId must name", lambda case: case["preset"].update(scheduleId="missing")),
            ("resumptionMinutes must fall inside", lambda case: case["preset"].update(resumptionMinutes=9)),
        )
        for message, change in changes:
            with self.subTest(message=message):
                altered = copy.deepcopy(case)
                change(altered)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_cases([altered], [rule], anchors)

    def test_pdsa_run_chart_validates_counts_and_comparison_window(self):
        def read(name):
            return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))

        case = next(record for record in read("cases") if record.get("model") == "pdsa-run-chart")
        anchors = build_atlas.build_method_anchors(read("methods"), read("goalcards"))
        rule = next(row for row in read("selection_rules") if row.get("caseId") == case["id"])
        build_atlas.validate_cases([case], [rule], anchors)
        changes = (
            ("reworked cannot exceed reviewed", lambda case: case["fixture"]["baseline"][0].update(reworked=21)),
            ("reviewed must be a safe integer", lambda case: case["fixture"]["baseline"][0].update(reviewed=0)),
            ("shiftLength must be a safe integer", lambda case: case["fixture"].update(shiftLength=1)),
            ("same follow-up length", lambda case: case["fixture"]["scenarios"][1]["observations"].pop()),
            ("id is invalid or duplicated", lambda case: case["fixture"]["scenarios"][1].update(id="one-day")),
            ("max exceeds the follow-up period", lambda case: case["controls"]["followUpDays"].update(max=11)),
            ("preset.followUpDays must fall inside", lambda case: case["preset"].update(followUpDays=11)),
        )
        for message, change in changes:
            with self.subTest(message=message):
                altered = copy.deepcopy(case)
                change(altered)
                with self.assertRaisesRegex(ValueError, message):
                    build_atlas.validate_cases([altered], [rule], anchors)

    def test_embedded_json_survives_script_boundary_characters(self):
        value = {"label": "Literal </ScRiPt> with ampersand & Unicode café"}
        encoded = build_atlas.embed_json(value)
        parser = AtlasDataParser()
        parser.feed(f'<script type="application/json" id="atlas-data">{encoded}</script>')
        self.assertEqual(len(parser.datasets), 1)
        self.assertEqual(json.loads(parser.datasets[0]["body"]), value)

    def test_build_creates_destination_and_check_detects_drift(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / "data", root / "data")
            shutil.copytree(ROOT / "src", root / "src")
            expected = root / build_atlas.OUT.relative_to(ROOT)
            self.assertFalse(expected.parent.exists())
            self.assertEqual(build_atlas.build_atlas(root), expected)
            first_build = expected.read_bytes()
            self.assertEqual(build_atlas.build_atlas(root), expected)
            self.assertEqual(expected.read_bytes(), first_build)
            self.assertEqual(build_atlas.build_atlas(root, check=True), expected)
            expected.write_text("stale", encoding="utf-8")
            with self.assertRaises(ValueError):
                build_atlas.build_atlas(root, check=True)
            self.assertEqual(expected.read_text(encoding="utf-8"), "stale")
