const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const {compileFunction} = require("node:vm");

const root = join(__dirname, "..");
const source = readFileSync(join(root, "src", "features", "value-stream-model.js"), "utf8");
const simulate = compileFunction(`${source}\nreturn simulateValueStream;`, [])();
const record = JSON.parse(readFileSync(join(root, "data", "cases.json"), "utf8"))
  .find(caseRecord => caseRecord.id === "value-stream-lean");
const {fixture, preset, controls} = record;

test("the preset matches the worked example and separates hands-on time from waiting", () => {
  const {current, proposed, savings} = simulate(fixture, preset);
  assert.deepEqual([current.touchMinutes, current.waitMinutes, current.leadMinutes], [40, 260, 300]);
  assert.deepEqual([proposed.touchMinutes, proposed.waitMinutes, proposed.leadMinutes], [40, 80, 120]);
  assert.equal(savings, 180);
});

test("every control setting adjusts only the proposed review wait", () => {
  const base = simulate(fixture, preset);
  const {min, max, step} = controls.waitMinutes;
  for (let waitMinutes = min; waitMinutes <= max; waitMinutes += step) {
    const result = simulate(fixture, {waitMinutes});
    assert.deepEqual(result.current, base.current);
    assert.equal(result.proposed.touchMinutes, base.proposed.touchMinutes);
    assert.equal(result.proposed.leadMinutes, 80 + waitMinutes);
    assert.equal(result.savings, 220 - waitMinutes);
    assert.deepEqual(result.proposed.stages.map(stage => stage.waitMinutes), [0, 20, waitMinutes, 20]);
  }
});

test("the model reports a tie or extra delay when the proposed wait is long", () => {
  assert.equal(simulate(fixture, {waitMinutes: 220}).savings, 0);
  assert.equal(simulate(fixture, {waitMinutes: 260}).savings, -40);
});

test("an invalid wait or missing adjustable stage cannot produce an outcome", () => {
  for (const waitMinutes of [-1, 1.5, Number.NaN, Infinity]) {
    assert.throws(() => simulate(fixture, {waitMinutes}), /nonnegative whole number/);
  }
  assert.throws(() => simulate({...fixture, adjustableStage: "missing"}, preset), /in the value stream/);
});
