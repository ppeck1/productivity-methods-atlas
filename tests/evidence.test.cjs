const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const path = join(__dirname, "..", "src", "features", "evidence.js");
const { evidenceOutcome, evidenceHighlights, evidenceSourceNote } = compileFunction(
  readFileSync(path, "utf8") + "\nreturn { evidenceOutcome, evidenceHighlights, evidenceSourceNote };",
  [], {filename: path},
)();

function response(exact_lookup, count = 0) {
  return {retrieval: {exact_lookup}, context_packs: Array.from({length: count}, () => ({}))};
}

test("ranked results distinguish returned passages from successfully opened sources", () => {
  const result = evidenceOutcome(response(undefined, 5), [{body: "draft"}, {body: null}]);
  assert.equal(result.status, "5 passages · 1 of 2 sources opened");
  assert.equal(result.note, "");
});

test("work limits take precedence over empty or reviewed-only search messages", () => {
  for (const mode of ["exploration", "strict_answer"]) {
    const result = evidenceOutcome(response({state: "unknown", reason: "work_budget"}), [], mode);
    assert.equal(result.incomplete, true);
    assert.match(result.status, /incomplete/);
    assert.match(result.note, /search limit/);
  }
  const result = evidenceOutcome(response({state: "partial", reason: "field_budget"}, 1), [{body: "x"}]);
  assert.match(result.status, /incomplete.*1 passage · 1 of 1 source opened/);
  assert.match(result.note, /too large/);
});

test("a completed exact lookup and strict withholding have distinct empty states", () => {
  assert.match(evidenceOutcome(response({state: "complete"}), []).status, /No eligible exact match/);
  assert.match(evidenceOutcome(response(), [], "strict_answer").status, /No eligible reviewed evidence/);
});

test("the summary uses source wording for both a method and its failure condition", () => {
  const packs = [
    {heading_path: "Introduction", text: "## Introduction"},
    {heading_path: "Model > Decision rule", text: "Check the decision."},
    {heading_path: "Model > Method action", text: "Limit work."},
    {heading_path: "Risks > Failure condition", text: "Avoid overloading review."}
  ];
  assert.deepEqual(evidenceHighlights(packs), [
    {title: "Method action", value: "Limit work.", caution: false},
    {title: "Failure condition", value: "Avoid overloading review.", caution: true}
  ]);
  assert.deepEqual(evidenceHighlights([packs[0]]), []);
  assert.equal(evidenceHighlights([packs[3]]).length, 1);
  assert.equal(evidenceHighlights([packs[1]])[0].title, "Decision rule");
});

test("current files never receive the retained revision verification label", () => {
  const revision = {revision_id: "revision", body: "snapshot"};
  assert.match(evidenceSourceNote({body: "current"}), /may differ/);
  assert.match(evidenceSourceNote({body: null}), /could not be opened/);
  assert.match(evidenceSourceNote({...revision, body: null}), /No current file was substituted/);
  assert.match(evidenceSourceNote({...revision, reader_matches_cited_revision: "unverified"}), /could not be verified/);
  assert.match(evidenceSourceNote({...revision, reader_matches_cited_revision: true}), /Verified copy/);
});
