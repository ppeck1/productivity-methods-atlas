const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const modelPath = join(__dirname, "..", "src", "features", "kanban-flow.js");
const modelSource = readFileSync(modelPath, "utf8");
const loadModel = compileFunction(`${modelSource}\nreturn simulateKanbanFlow;`, [], { filename: modelPath });
const simulateKanbanFlow = loadModel();

const fixture = Object.freeze({ days: 10, arrivalDays: 6, arrivalsPerDay: 2, draftCapacity: 3 });
const examples = [
  ["baseline", { wipLimit: 8, reviewCapacity: 1 }, [9, 3, 0, 3, 3]],
  ["lower limit", { wipLimit: 3, reviewCapacity: 1 }, [9, 2, 1, 2, 3]],
  ["one active request", { wipLimit: 1, reviewCapacity: 1 }, [5, 0, 7, 1, 4]],
  ["extra review capacity", { wipLimit: 3, reviewCapacity: 2 }, [12, 0, 0, 1, 2]],
];

function metrics({ finished, inProgress, waiting, cycleMedian, leadMedian }) {
  return [finished, inProgress, waiting, cycleMedian, leadMedian];
}

for (const [name, controls, expected] of examples) {
  test(`the worked example returns the expected ${name} results`, () => {
    const run = simulateKanbanFlow(fixture, Object.freeze({ ...controls }));
    assert.deepEqual(metrics(run), expected);
    assert.deepEqual(run, simulateKanbanFlow(fixture, controls));
  });
}

test("each snapshot accounts for every arrival and respects the active-work cap", () => {
  for (let wipLimit = 1; wipLimit <= 8; wipLimit += 1) {
    for (const reviewCapacity of [1, 2]) {
      const run = simulateKanbanFlow(fixture, { wipLimit, reviewCapacity });
      assert.equal(run.days.length, fixture.days);
      for (const snapshot of run.days) {
        const { day, drafting, review, waiting, finished } = snapshot;
        const total = Math.min(day, fixture.arrivalDays) * fixture.arrivalsPerDay;
        const ids = [...drafting, ...review, ...waiting, ...finished].sort((left, right) => left - right);
        assert.deepEqual(ids, Array.from({ length: total }, (_, index) => index + 1));
        assert.ok(drafting.length + review.length <= wipLimit);
        assert.ok(drafting.length <= fixture.draftCapacity);
      }
    }
  }
});

test("same-day drafts wait for review and freed slots are filled the next day", () => {
  const run = simulateKanbanFlow(fixture, { wipLimit: 1, reviewCapacity: 1 });
  assert.deepEqual(run.days.slice(0, 3), [
    { day: 1, waiting: [2], drafting: [1], review: [], finished: [] },
    { day: 2, waiting: [2, 3, 4], drafting: [], review: [], finished: [1] },
    { day: 3, waiting: [3, 4, 5, 6], drafting: [2], review: [], finished: [1] },
  ]);
});

test("reports absent medians for an empty or stopped workflow", () => {
  const controls = { wipLimit: 3, reviewCapacity: 1 };
  const empty = simulateKanbanFlow({ ...fixture, arrivalsPerDay: 0 }, controls);
  const stopped = simulateKanbanFlow(fixture, { ...controls, reviewCapacity: 0 });
  assert.deepEqual(metrics(empty), [0, 0, 0, null, null]);
  assert.deepEqual(metrics(stopped), [0, 3, 9, null, null]);
});

test("rejects invalid fixture and control values", () => {
  const controls = { wipLimit: 3, reviewCapacity: 1 };
  assert.throws(() => simulateKanbanFlow({ ...fixture, days: 0 }, controls), /days/);
  assert.throws(() => simulateKanbanFlow({ ...fixture, arrivalDays: 11 }, controls), /arrivalDays/);
  assert.throws(() => simulateKanbanFlow({ ...fixture, arrivalsPerDay: 1.5 }, controls), /arrivalsPerDay/);
  assert.throws(() => simulateKanbanFlow({ ...fixture, draftCapacity: -1 }, controls), /draftCapacity/);
  assert.throws(() => simulateKanbanFlow(fixture, { ...controls, wipLimit: 0 }), /wipLimit/);
  assert.throws(() => simulateKanbanFlow(fixture, { ...controls, reviewCapacity: "1" }), /reviewCapacity/);
});
