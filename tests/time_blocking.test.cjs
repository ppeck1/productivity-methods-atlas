const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const modelPath = join(__dirname, "..", "src", "features", "time-blocking-model.js");
const source = readFileSync(modelPath, "utf8");
const simulateTimeBlocking = compileFunction(`${source}\nreturn simulateTimeBlocking;`, [], { filename: modelPath })();

const cases = JSON.parse(readFileSync(join(__dirname, "..", "data", "cases.json"), "utf8"));
const {fixture, preset: defaultControls, controls} = cases.find(record => record.id === "time-blocking");

function metrics({focusMinutes, medianResponseDelay, maxResponseDelay, answered, pending}) {
  return [focusMinutes, medianResponseDelay, maxResponseDelay, answered, pending];
}

test("the worked example compares the policies over the same arrivals", () => {
  const {immediate, batched} = simulateTimeBlocking(fixture, defaultControls);
  assert.deepEqual(metrics(immediate), [84, 2, 2, 6, 0]);
  assert.deepEqual(metrics(batched), [100, 25, 36, 6, 0]);
  assert.deepEqual(batched.responses.map(response => response.delay), [35, 25, 14, 36, 25, 13]);
  assert.deepEqual(batched.segments.filter(segment => segment.type === "reply"), [
    {type: "reply", start: 45, end: 51},
    {type: "reply", start: 95, end: 101},
  ]);
  assert.deepEqual(batched.segments.filter(segment => segment.type === "resumption"), [
    {type: "resumption", start: 51, end: 55},
    {type: "resumption", start: 101, end: 105},
  ]);
});

test("without resumption time the policies provide the same focus time", () => {
  const result = simulateTimeBlocking(fixture, {...defaultControls, resumptionMinutes: 0});
  assert.equal(result.immediate.focusMinutes, 108);
  assert.equal(result.batched.focusMinutes, 108);
  assert.ok(Object.values(result).every(run => run.segments.every(segment => segment.type !== "resumption")));
});

test("more reply windows can exchange focus time for faster responses", () => {
  const {batched} = simulateTimeBlocking(fixture, {...defaultControls, scheduleId: "four"});
  assert.deepEqual(metrics(batched), [92, 14.5, 16, 6, 0]);
});

test("every control combination accounts for the full timeline and all messages", () => {
  const {min, max} = controls.resumptionMinutes;
  for (let resumptionMinutes = min; resumptionMinutes <= max; resumptionMinutes += 1) {
    for (const schedule of fixture.schedules) {
      const comparison = simulateTimeBlocking(fixture, {resumptionMinutes, scheduleId: schedule.id});
      for (const run of Object.values(comparison)) {
        let cursor = 0;
        let focus = 0;
        for (const segment of run.segments) {
          assert.equal(segment.start, cursor);
          assert.ok(segment.end > segment.start && segment.end <= fixture.minutes);
          cursor = segment.end;
          if (segment.type === "focus") focus += segment.end - segment.start;
        }
        assert.equal(cursor, fixture.minutes);
        assert.equal(focus, run.focusMinutes);
        assert.deepEqual(run.responses.map(response => response.arrival), fixture.arrivals);
        assert.equal(run.answered + run.pending, fixture.arrivals.length);
        for (const {arrival, completedAt, delay} of run.responses) {
          assert.equal(delay, completedAt === null ? null : completedAt - arrival);
        }
      }
    }
  }
});

test("an overlapping batch admits requests by its scheduled opening, not its actual start", () => {
  const overlapping = {
    minutes: 20,
    arrivals: [5, 2, 1, 4],
    replyMinutes: 3,
    schedules: [{id: "two", starts: [2, 4]}],
  };
  const {immediate, batched} = simulateTimeBlocking(overlapping, {...defaultControls, resumptionMinutes: 2});
  assert.deepEqual(immediate.responses.map(response => response.completedAt), [4, 9, 14, 19]);
  assert.deepEqual(batched.responses, [
    {arrival: 1, completedAt: 5, delay: 4},
    {arrival: 2, completedAt: 8, delay: 6},
    {arrival: 4, completedAt: 13, delay: 9},
    {arrival: 5, completedAt: null, delay: null},
  ]);
  assert.deepEqual(batched.segments.filter(segment => segment.type === "reply"), [
    {type: "reply", start: 2, end: 8},
    {type: "reply", start: 10, end: 13},
  ]);
});

test("clips unfinished work and counts replies completed exactly at the end", () => {
  const short = {minutes: 9, arrivals: [0, 4, 7, 9], replyMinutes: 3, schedules: [{id: "two", starts: [0, 6]}]};
  const {immediate, batched} = simulateTimeBlocking(short, {...defaultControls, resumptionMinutes: 0});
  assert.deepEqual(immediate.responses.map(response => response.completedAt), [3, 7, null, null]);
  assert.deepEqual(batched.responses.map(response => response.completedAt), [3, 9, null, null]);
  assert.deepEqual(immediate.segments.at(-1), {type: "reply", start: 4, end: 9});
  assert.deepEqual(batched.segments.at(-1), {type: "reply", start: 6, end: 9});
  assert.equal(immediate.answered, 2);
  assert.equal(batched.pending, 2);
});

test("empty batches leave focus time intact and have no response statistics", () => {
  const sparse = {minutes: 20, arrivals: [14], replyMinutes: 2, schedules: [{id: "two", starts: [3, 8]}]};
  const noArrivals = simulateTimeBlocking({...sparse, arrivals: []}, defaultControls);
  const noBatchedReplies = simulateTimeBlocking(sparse, defaultControls).batched;
  assert.deepEqual(noArrivals.immediate, noArrivals.batched);
  assert.deepEqual(metrics(noArrivals.immediate), [20, null, null, 0, 0]);
  assert.deepEqual(metrics(noBatchedReplies), [20, null, null, 0, 1]);
  assert.deepEqual(noBatchedReplies.segments, [{type: "focus", start: 0, end: 20}]);
});

test("rejects invalid times and unknown schedules", () => {
  assert.throws(() => simulateTimeBlocking({...fixture, minutes: 0}, defaultControls), /minutes/);
  assert.throws(() => simulateTimeBlocking({...fixture, replyMinutes: 0}, defaultControls), /replyMinutes/);
  assert.throws(() => simulateTimeBlocking({...fixture, arrivals: [121]}, defaultControls), /arrival/);
  assert.throws(() => simulateTimeBlocking(fixture, {...defaultControls, resumptionMinutes: -1}), /resumptionMinutes/);
  assert.throws(() => simulateTimeBlocking(fixture, {...defaultControls, scheduleId: "missing"}), /scheduleId/);
  const misordered = {...fixture, schedules: [{id: "two", starts: [45, 45]}]};
  assert.throws(() => simulateTimeBlocking(misordered, defaultControls), /schedule start/);
  const outside = {...fixture, schedules: [{id: "two", starts: [120]}]};
  assert.throws(() => simulateTimeBlocking(outside, defaultControls), /schedule start/);
});
