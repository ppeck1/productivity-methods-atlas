const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const modelPath = join(__dirname, "..", "src", "features", "state-capacity-model.js");
const source = readFileSync(modelPath, "utf8");
const simulateStateCapacity = compileFunction(`${source}\nreturn simulateStateCapacity;`, [], {filename: modelPath})();
const fixture = {workMinutes: 120, fullMinutes: 75, briefMinutes: 30, routineMinutes: 60};

test("a 45-minute focus window fits the decision summary while the original brief remains unfinished", () => {
  assert.deepEqual(simulateStateCapacity(fixture, {focusMinutes: 45}), {
    focusMinutes: 45,
    original: {deliverable: "unfinished", focusUsed: 45, routineDone: 60, unallocated: 15},
    adjusted: {deliverable: "summary", focusUsed: 30, routineDone: 60, unallocated: 30},
  });
});

test("both plans finish the full brief exactly at its threshold and cap routine work to the remaining window", () => {
  const result = simulateStateCapacity(fixture, {focusMinutes: 75});
  assert.deepEqual(result.original, {deliverable: "full", focusUsed: 75, routineDone: 45, unallocated: 0});
  assert.deepEqual(result.adjusted, result.original);
  assert.deepEqual(simulateStateCapacity(fixture, {focusMinutes: 120}).adjusted, result.adjusted);
});

test("the adjusted plan defers below the smaller-deliverable threshold and begins work exactly at it", () => {
  const tooShort = simulateStateCapacity(fixture, {focusMinutes: 29});
  assert.deepEqual(tooShort.adjusted, {deliverable: "deferred", focusUsed: 0, routineDone: 60, unallocated: 60});
  assert.equal(tooShort.original.deliverable, "unfinished");
  assert.equal(simulateStateCapacity(fixture, {focusMinutes: 30}).adjusted.deliverable, "summary");
  assert.equal(simulateStateCapacity(fixture, {focusMinutes: 0}).adjusted.focusUsed, 0);
});

test("each plan accounts for the whole block and limits routine work to the queue", () => {
  const sample = {workMinutes: 90, fullMinutes: 60, briefMinutes: 20, routineMinutes: 90};
  for (const focusMinutes of [0, 20, 35, 60, 90]) {
    const {original, adjusted} = simulateStateCapacity(sample, {focusMinutes});
    for (const plan of [original, adjusted]) {
      assert.equal(plan.focusUsed + plan.routineDone + plan.unallocated, sample.workMinutes);
      assert.ok(plan.focusUsed <= focusMinutes);
    }
  }
  assert.equal(simulateStateCapacity({...sample, routineMinutes: 0}, {focusMinutes: 20}).adjusted.routineDone, 0);
});

test("rejects fractions, negative minutes, impossible task estimates, and inputs beyond the block", () => {
  assert.throws(() => simulateStateCapacity(fixture, {focusMinutes: 1.5}), /focusMinutes/);
  assert.throws(() => simulateStateCapacity(fixture, {focusMinutes: 121}), /focusMinutes/);
  assert.throws(() => simulateStateCapacity({...fixture, routineMinutes: -1}, {focusMinutes: 45}), /routineMinutes/);
  assert.throws(() => simulateStateCapacity({...fixture, briefMinutes: 0}, {focusMinutes: 45}), /decision summary/);
  assert.throws(() => simulateStateCapacity({...fixture, briefMinutes: 75}, {focusMinutes: 45}), /decision summary/);
  assert.throws(() => simulateStateCapacity({...fixture, fullMinutes: 121}, {focusMinutes: 45}), /work block/);
});
