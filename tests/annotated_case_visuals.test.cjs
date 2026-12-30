const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const {compileFunction} = require("node:vm");

const root = join(__dirname, "..");
const source = readFileSync(join(root, "src", "features", "annotated-case-visuals.js"), "utf8");
const {matchesLoanField, intakeDecision, visualNoteQuestions} = compileFunction(
  `${source}\nreturn {matchesLoanField, intakeDecision, visualNoteQuestions};`, [],
)();
const cases = JSON.parse(readFileSync(join(root, "data", "cases.json"), "utf8"));
const visual = id => cases.find(record => record.id === id).visual;

test("practice accepts the staffed day in either order and rejects the loan day or a contradictory weekday", () => {
  const {fields, scores} = visual("cognitive-load-redesign");
  const date = fields.find(field => field.label === "Return date").example;
  for (const value of ["Thu 16 July", "Thursday, July 16", " 16 Jul ", "july 16", "16 July"]) {
    assert.ok(matchesLoanField(value, date), value);
  }
  for (const value of ["", "15 July", "Wednesday 16 July", "16 June", "July", "Thu 16 July tomorrow"]) {
    assert.equal(matchesLoanField(value, date), false, value);
  }
  assert.deepEqual(scores, {before: 2, after: 4, total: 4});
});

test("the loan confirmation keeps the exact ticket digits and prefix", () => {
  const code = visual("cognitive-load-redesign").fields.find(field => field.label === "Confirmation code").example;
  assert.ok(matchesLoanField(" ln-047 ", code));
  for (const value of ["047", "LN-47", "LN-074", "LN047", "LN-0470", ""]) {
    assert.equal(matchesLoanField(value, code), false, value);
  }
});

test("the intake response starts strictly above the batch limit, independent of the pilot", () => {
  const {threshold, pilot} = visual("dmaic-rework");
  for (let count = 0; count <= threshold.total; count++) {
    const {inspect, rate} = intakeDecision(count, threshold);
    assert.equal(inspect, count >= 4);
    assert.equal(rate, Number((100 * count / 30).toFixed(1)));
  }
  assert.deepEqual(intakeDecision(2, {total: 8, returns: 1}), {inspect: true, rate: 25});
  assert.equal(pilot.returns, 5);
});

test("each note has one matching role even if the order changes", () => {
  const {notes} = visual("zettelkasten-synthesis");
  const reordered = [...notes].reverse();
  const questions = visualNoteQuestions(reordered);
  assert.equal(questions.length, 3);
  questions.forEach(({label, matches, roles, hint}, index) => {
    assert.ok(label.includes(reordered[index].id));
    assert.equal(roles.length, 3);
    assert.equal(matches(""), false);
    assert.deepEqual(roles.filter(matches), [reordered[index].role]);
    assert.ok(hint);
  });
});
