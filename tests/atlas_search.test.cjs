const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const path = join(__dirname, "..", "src", "features", "atlas-search.js");
const source = readFileSync(path, "utf8");
const { buildAtlasSearchIndex, searchAtlas } = compileFunction(
  source + "\nreturn { buildAtlasSearchIndex, searchAtlas };", [], { filename: path },
)();

const index = buildAtlasSearchIndex({
  methods: [
    { name: "Time Blocking", domain: "Attention", tags: ["batching"], core: "Reserve a period for focused work." },
    { name: "Kanban", domain: "Flow", tags: ["throughput"], core: "Limit work in progress." },
  ],
  antiPatterns: [{ name: "Multitasking as productivity", severity: "High", looks: "Too many open tabs." }],
  cases: [{
    id: "cafe-plan", title: "Café plan", summary: "Compare scheduled replies.", methodIds: ["gc_method_time-blocking"],
    example: { decision: "Can the noon window handle routine messages?" },
  }],
  lenses: [{
    id: "flow", label: "Flow", title: "Work keeps piling up", description: "Waits at handoffs",
    symptoms: ["A full review queue"],
  }],
  selectionRules: [{ id: "busy", symptom: "Too much work at once", first: "Create a board", primary: "Kanban" }],
  methodAnchors: { "Time Blocking": "gc_method_time-blocking", Kanban: "gc_method_kanban" },
  failureAnchors: { "Multitasking as productivity": "gc_failure_multitasking" },
});

test("ranks a method title above matching case, tag, or guidance text", () => {
  assert.deepEqual(searchAtlas(index, "TIME BLOCKING").map(({ href }) => href), [
    "#gc_method_time-blocking", "#case-cafe-plan",
  ]);
  assert.equal(searchAtlas(index, "kanban")[0].href, "#gc_method_kanban");
});

test("handles punctuation, accents, term prefixes, and words across fields", () => {
  assert.equal(searchAtlas(index, "Cafe-plan")[0].href, "#case-cafe-plan");
  assert.equal(searchAtlas(index, "time batch")[0].href, "#gc_method_time-blocking");
  assert.equal(searchAtlas(index, "noon window")[0].href, "#case-cafe-plan");
  assert.equal(searchAtlas(index, "noon windows")[0].href, "#case-cafe-plan");
});

test("returns real diagnostic, decision, and failure pattern anchors", () => {
  assert.equal(searchAtlas(index, "review queue")[0].href, "#lens-flow");
  assert.equal(searchAtlas(index, "too much work")[0].href, "#decision-busy");
  assert.equal(searchAtlas(index, "many open tabs")[0].href, "#gc_failure_multitasking");
});

test("returns no results for an empty query or missing required terms", () => {
  assert.deepEqual(searchAtlas(index, ""), []);
  assert.deepEqual(searchAtlas(index, "! ?"), []);
  assert.deepEqual(searchAtlas(index, "time nonexistent"), []);
});

test("case filtering excludes other types without changing the unfiltered order", () => {
  assert.equal(searchAtlas(index, "Time Blocking")[0].type, "Method");
  assert.deepEqual(searchAtlas(index, "Time Blocking", {workedCasesOnly: true}).map(({href}) => href), ["#case-cafe-plan"]);
  assert.deepEqual(searchAtlas(index, "review queue", {workedCasesOnly: true}), []);
});

test("related suggestions require several signals and respect the case filter", () => {
  assert.deepEqual(searchAtlas(index, "cafe noon unavailable"), []);
  assert.deepEqual(searchAtlas(index, "cafe noon unavailable", {partial: true, workedCasesOnly: true})
    .map(({href}) => href), ["#case-cafe-plan"]);
  assert.deepEqual(searchAtlas(index, "time nonexistent", {partial: true}), []);
  assert.deepEqual(searchAtlas(index, "noon window unavailable", {partial: true}), []);
  assert.equal(searchAtlas(index, "which windows handle unexpected routine messages", {partial: true})[0]?.href, "#case-cafe-plan");
});

const readData = name => JSON.parse(readFileSync(join(__dirname, "..", "data", `${name}.json`), "utf8"));
const goalCards = readData("goalcards");
const methodAnchors = Object.fromEntries(goalCards.filter(card => card.record_type === "method")
  .map(card => [card.title, card.goalcard_id]));

test("matches first-visit phrases and modelled cases when looking for a playground", () => {
  const cases = readData("cases");
  const caseIndex = buildAtlasSearchIndex({cases, methodAnchors, methods: [], antiPatterns: [], lenses: [], selectionRules: []});
  for (const [query, href] of [
    ["my tasks never finish", "#case-kanban-constraints"],
    ["Kanban playground", "#case-kanban-constraints"],
    ["batch replies", "#case-time-blocking"],
    ["batch messages", "#case-time-blocking"],
    ["sustained change playground", "#case-pdsa-rework"],
    ["limited focus time", "#case-state-capacity"],
    ["lost decision context", "#case-knowledge-handoff"],
    ["who can approve", "#case-authority-routing"],
    ["stop work", "#case-safety-stop-check"],
    ["proof v2", "#case-safety-stop-check"],
  ]) {
    assert.equal(searchAtlas(caseIndex, query)[0]?.href, href);
  }
});

const failureAnchors = Object.fromEntries(goalCards.filter(card => card.record_type === "anti_pattern")
  .map(card => [card.title, card.goalcard_id]));
const fullIndex = buildAtlasSearchIndex({
  methods: readData("methods"), antiPatterns: readData("anti_patterns"), cases: readData("cases"),
  lenses: readData("lenses"), selectionRules: readData("selection_rules"), methodAnchors, failureAnchors,
  methodReferences: readData("method_references"), failureReferences: readData("failure_references"),
});

test("everyday questions find these worked cases alongside the full Atlas catalog", () => {
  for (const [query, href] of [
    ["afternoon slump", "#case-state-capacity"],
    ["I can’t focus in the afternoon", "#case-state-capacity"],
    ["distractions", "#case-time-blocking"],
    ["I keep getting distracted", "#case-time-blocking"],
    ["meeting overload", "#case-meeting-reset"],
    ["back-to-back meetings", "#case-meeting-reset"],
    ["I'm overwhelmed by meetings", "#case-meeting-reset"],
    ["why did we decide this", "#case-knowledge-handoff"],
    ["who approves", "#case-authority-routing"],
    ["I spotted a mistake before sending", "#case-safety-stop-check"],
  ]) {
    assert.equal(searchAtlas(fullIndex, query)[0]?.href, href);
    assert.equal(searchAtlas(fullIndex, query, {workedCasesOnly: true})[0]?.href, href);
  }
  assert.equal(searchAtlas(fullIndex, "who can approve")[0]?.href, "#decision-approver-unclear");
  assert.equal(searchAtlas(fullIndex, "duplicate entry disappears")[0]?.href, "#gc_method_lean-toyota-production-system");
  assert.equal(searchAtlas(fullIndex, "eight reminder emails")[0]?.href, "#gc_antipattern_okr-vanity-metrics");
});

test("ambiguous symptoms offer relevant alternatives in both search scopes", () => {
  for (const workedCasesOnly of [false, true]) {
    const firstTwo = query => searchAtlas(fullIndex, query, {workedCasesOnly}).slice(0, 2).map(entry => entry.href).sort();
    for (const query of ["I can't focus", "I can’t concentrate", "I cannot focus"]) {
      assert.deepEqual(firstTwo(query), ["#case-state-capacity", "#case-time-blocking"], query);
    }
    assert.deepEqual(firstTwo("I’m overwhelmed"), ["#case-eisenhower-smart", "#case-state-capacity"]);
  }
});

test("short symptom aliases respect word boundaries and every full title still ranks first", () => {
  assert.deepEqual(searchAtlas(fullIndex, "undistracted"), []);
  for (const entry of fullIndex) {
    assert.equal(searchAtlas(fullIndex, entry.title)[0]?.href, entry.href, entry.title);
  }
});
