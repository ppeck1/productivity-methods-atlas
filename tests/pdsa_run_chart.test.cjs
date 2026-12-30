const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const modelPath = join(__dirname, "..", "src", "features", "pdsa-run-chart-model.js");
const source = readFileSync(modelPath, "utf8");
const simulatePdsaRunChart = compileFunction(`${source}\nreturn simulatePdsaRunChart;`, [], { filename: modelPath })();
const cases = JSON.parse(readFileSync(join(__dirname, "..", "data", "cases.json"), "utf8"));
const {fixture, preset} = cases.find(record => record.id === "pdsa-rework");

test("the authored chart freezes its median and puts follow-up on continuous workdays", () => {
  const chart = simulatePdsaRunChart(fixture, preset);
  assert.equal(chart.baselineMedian, 20);
  assert.equal(chart.interventionDay, 13);
  assert.equal(chart.totalDays, 22);
  assert.equal(chart.shiftLength, 6);
  assert.deepEqual(chart.baseline[0], {day: 1, reviewed: 20, reworked: 4, rate: 20});
  assert.deepEqual(chart.scenarios.map(scenario => scenario.observations[0]), [
    {day: 13, reviewed: 20, reworked: 1, rate: 5},
    {day: 13, reviewed: 20, reworked: 1, rate: 5},
  ]);
  assert.ok(chart.scenarios.every(scenario => scenario.observations.at(-1).day === 22));
});

test("both first days look identical and the full chart horizon stays visible", () => {
  const chart = simulatePdsaRunChart(fixture, {followUpDays: 1});
  assert.equal(chart.baselineMedian, 20);
  assert.equal(chart.totalDays, 22);
  assert.deepEqual(chart.scenarios.map(({observations, longestBelow, longestAbove, shift}) => ({
    observations, longestBelow, longestAbove, shift,
  })), Array.from({length: 2}, () => ({
    observations: [{day: 13, reviewed: 20, reworked: 1, rate: 5}],
    longestBelow: 1,
    longestAbove: 0,
    shift: null,
  })));
});

test("the sustained shift first appears on follow-up day seven, skipping a tie", () => {
  const before = simulatePdsaRunChart(fixture, {followUpDays: 6});
  const after = simulatePdsaRunChart(fixture, {followUpDays: 7});
  assert.equal(before.scenarios[1].longestBelow, 5);
  assert.equal(before.scenarios[1].shift, null);
  assert.equal(after.scenarios[1].longestBelow, 6);
  assert.deepEqual(after.scenarios[1].shift, {direction: "below", startDay: 13, endDay: 19});
  assert.equal(after.scenarios[1].observations[3].rate, after.baselineMedian);
  assert.equal(simulatePdsaRunChart(fixture, preset).scenarios[0].longestBelow, 1);
  assert.equal(simulatePdsaRunChart(fixture, preset).scenarios[0].shift, null);
});

test("computes an even median from rates and skips exactly equal mixed denominators", () => {
  const sample = {
    baseline: [{reviewed: 14, reworked: 1}, {reviewed: 7, reworked: 1}],
    scenarios: [{id: "above", label: "Above median", observations: [
      {reviewed: 3, reworked: 1}, {reviewed: 28, reworked: 3}, {reviewed: 4, reworked: 1},
      {reviewed: 5, reworked: 1}, {reviewed: 20, reworked: 1},
    ]}],
    shiftLength: 3,
  };
  const chart = simulatePdsaRunChart(sample, {followUpDays: 5});
  assert.equal(chart.baselineMedian, 3 / 28 * 100);
  assert.deepEqual(chart.scenarios[0].shift, {direction: "above", startDay: 3, endDay: 6});
  assert.equal(chart.scenarios[0].longestAbove, 3);
  assert.equal(chart.scenarios[0].longestBelow, 1);
});

test("counts only follow-up observations and keeps the first qualifying shift", () => {
  const sample = {
    baseline: [8, 8, 5, 5, 5].map(reworked => ({reviewed: 10, reworked})),
    scenarios: [{id: "mixed", label: "Mixed sides", observations: [
      6, 4, 3, 9, 8, 7,
    ].map(reworked => ({reviewed: 10, reworked}))}],
    shiftLength: 2,
  };
  const chart = simulatePdsaRunChart(sample, {followUpDays: 6});
  assert.equal(chart.scenarios[0].longestBelow, 2);
  assert.equal(chart.scenarios[0].longestAbove, 3);
  assert.deepEqual(chart.scenarios[0].shift, {direction: "below", startDay: 7, endDay: 8});
});

test("can show the baseline alone without a shift or an abbreviated horizontal scale", () => {
  const chart = simulatePdsaRunChart(fixture, {followUpDays: 0});
  assert.equal(chart.baselineMedian, 20);
  assert.equal(chart.totalDays, 22);
  assert.ok(chart.scenarios.every(({observations, longestBelow, longestAbove, shift}) =>
    observations.length === 0 && longestBelow === 0 && longestAbove === 0 && shift === null));
});

test("rejects missing or impossible counts, duplicate scenarios and excessive follow-up", () => {
  const chart = {...fixture};
  assert.throws(() => simulatePdsaRunChart({...chart, baseline: []}, preset), /baseline/);
  assert.throws(() => simulatePdsaRunChart({...chart, baseline: [{reviewed: 0, reworked: 0}]}, preset), /reviewed/);
  assert.throws(() => simulatePdsaRunChart({...chart, baseline: [{reviewed: 5, reworked: 6}]}, preset), /reworked/);
  assert.throws(() => simulatePdsaRunChart({...chart, scenarios: [chart.scenarios[0], chart.scenarios[0]]}, preset), /unique/);
  assert.throws(() => simulatePdsaRunChart({...chart, shiftLength: 0}, preset), /shiftLength/);
  assert.throws(() => simulatePdsaRunChart(chart, {followUpDays: 11}), /followUpDays/);
});
