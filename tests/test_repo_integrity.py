#!/usr/bin/env python3
"""Check the Atlas catalog, card metadata, and portable Markdown copies."""

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_data(name):
    return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))


class RepoIntegrityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cards = read_data("goalcards")

    def test_catalog_has_expected_records(self):
        methods = read_data("methods")
        anti_patterns = read_data("anti_patterns")
        self.assertEqual(len(methods), 30)
        self.assertEqual(len(anti_patterns), 15)
        self.assertEqual(len(self.cards), 45)
        self.assertCountEqual(
            [(card["record_type"], card["title"]) for card in self.cards],
            [("method", row["name"]) for row in methods]
            + [("anti_pattern", row["name"]) for row in anti_patterns],
        )

    def test_atomic_goalcards_match_json_records(self):
        manifest = {card["goalcard_id"]: card for card in self.cards}
        self.assertEqual(len(manifest), len(self.cards), "GoalCard IDs must be unique")
        recorded_ids = []
        for path in sorted((ROOT / "cards").glob("*/*.goalcard.md")):
            with self.subTest(path=path.name):
                text = path.read_text(encoding="utf-8")
                self.assertTrue(text.startswith("---\n"))
                frontmatter, delimiter, body = text.removeprefix("---\n").partition("\n---\n")
                self.assertEqual(delimiter, "\n---\n")
                card = json.loads(frontmatter)
                card_id = card["goalcard_id"]
                recorded_ids.append(card_id)
                self.assertEqual(card, manifest[card_id])
                self.assertIn(f"\n## Tags\n\n{', '.join(card['tags'])}\n", body)
        self.assertCountEqual(recorded_ids, [card["goalcard_id"] for card in self.cards])

    def test_goalcards_describe_catalog_records(self):
        domains = read_data("taxonomy")["primary_domains"]
        methods = {row["name"]: row for row in read_data("methods")}
        failures = {row["name"]: row for row in read_data("anti_patterns")}
        for card in self.cards:
            with self.subTest(card=card["goalcard_id"]):
                self.assertIn(card["domain"], domains)
                tags = card["tags"]
                self.assertIsInstance(tags, list)
                self.assertTrue(tags)
                for tag in tags:
                    self.assertIsInstance(tag, str)
                    self.assertTrue(tag.strip())
                    self.assertEqual(tag, tag.strip())
                self.assertEqual(len(tags), len({tag.casefold() for tag in tags}))
                if card["record_type"] == "method":
                    method = methods[card["title"]]
                    self.assertEqual(card["summary"], method["core"])
                    self.assertEqual(card["domain"], method["domain"])
                    self.assertEqual(tags, method["tags"])
                else:
                    self.assertEqual(card["summary"], failures[card["title"]]["why"])

    def test_goalcards_point_to_their_own_reference(self):
        files = {"method": "method_references", "anti_pattern": "failure_references"}
        references = {name: read_data(name) for name in files.values()}
        for card in self.cards:
            card_id = card["goalcard_id"]
            with self.subTest(card=card_id):
                name = files[card["record_type"]]
                self.assertEqual(card["source_refs"], [f"data/{name}.json#/{card_id}"])
                self.assertIn(card_id, references[name])

    def test_goalcards_stay_advisory_until_review(self):
        required_capability = {
            "discovered",
            "preservable",
            "normalizable",
            "interpretable",
            "queryable",
            "canon_eligible",
            "required_adapter",
            "safety_lane",
            "failure_reason",
        }
        for card in self.cards:
            with self.subTest(card=card["goalcard_id"]):
                capability = card["capability"]
                self.assertLessEqual(required_capability, capability.keys())
                self.assertIs(capability["canon_eligible"], False)
                governance = card["governance"]
                self.assertEqual(governance["authority_default"], "advisory")
                self.assertEqual(governance["canon_status"], "not_promoted")
                self.assertIs(governance["review_required_for_canon"], True)
                plane = "evidence" if card["record_type"] == "method" else "interpretation"
                self.assertEqual(governance["plane_default"], plane)


if __name__ == "__main__":
    unittest.main()
