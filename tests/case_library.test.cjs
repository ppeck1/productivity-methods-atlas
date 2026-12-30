const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");
const cases = require("../data/cases.json");

const feature = name => readFileSync(join(__dirname, "..", "src", "features", name + ".js"), "utf8");
const loadLibrary = compileFunction(
  ["kanban-flow", "value-stream-model", "case-previews", "cases"].map(feature).join("\n") +
    "\nreturn { casePreview, caseLibraryCard, mountCaseTopics, simulateKanbanFlow };",
  ["document", "element"],
);

function element(tag, textContent, className) {
  return {
    tag, textContent, className, value: "", children: [],
    append(...items) { this.children.push(...items); },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(event, handler) { this[event] = handler; },
    focus() { this.focused = true; },
  };
}

function library(records = cases) {
  const topic = element();
  const format = element();
  const count = element();
  const empty = element();
  const reset = element();
  const controls = {
    "case-topic": topic, "case-format": format, "case-count": count,
    "case-filter-empty": empty, "case-filter-reset": reset,
  };
  const { casePreview, caseLibraryCard, mountCaseTopics, simulateKanbanFlow } = loadLibrary({
    getElementById: id => controls[id],
    createElementNS: (namespaceURI, tag) => ({ ...element(tag), namespaceURI }),
  }, element);
  const cards = records.map(record => {
    const snapshot = record.board && simulateKanbanFlow(record.fixture, record.baseline).days[record.board.day - 1];
    return caseLibraryCard(record, "case-" + record.id, {}, snapshot);
  });
  mountCaseTopics([{ id: "time", title: "Time", entryIds: ["gc_method_time-blocking"] }], cards);
  const visible = () => cards.filter(({ card }) => !card.hidden).map(({ record }) => record.id);
  return { topic, format, count, empty, reset, visible, cards, casePreview };
}

test("every format filter includes all matching cases once, including shared sample records", () => {
  const { format, count, visible } = library();
  for (const [value, key, total] of [
    ["record", "artifact", 16], ["playground", "model", 8], ["visual", "visual", 3], ["", "id", 21],
  ]) {
    format.value = value;
    format.change();
    assert.deepEqual(visible(), cases.filter(record => record[key]).map(record => record.id));
    assert.equal(count.textContent, total + " of 21 worked cases");
  }
});

test("topic and format intersect, and clearing an empty result restores all cases", () => {
  const { topic, format, count, empty, reset, visible } = library();
  format.value = "record";
  format.change();
  topic.value = "time";
  topic.change();
  assert.deepEqual(visible(), ["meeting-reset"]);
  assert.equal(count.textContent, "1 of 21 worked cases");
  format.value = "visual";
  format.change();
  assert.equal(empty.hidden, false);
  assert.equal(count.textContent, "0 of 21 worked cases");
  reset.click();
  assert.equal(visible().length, 21);
  assert.equal(empty.hidden, true);
  assert.equal(topic.focused, true);
});

test("a case with all three formats advertises each in its accessible description", () => {
  const record = { ...cases[0], visual: {}, artifact: {} };
  const { format, cards, visible } = library([record]);
  for (const value of ["playground", "visual", "record"]) {
    format.value = value;
    format.change();
    assert.deepEqual(visible(), [record.id]);
  }
  const { card } = cards[0];
  const link = card.children.find(child => child.className === "case-library-actions").children[0];
  const label = card.children.find(child => child.className === "case-library-type");
  assert.equal(label.textContent, "Workflow board and simulation · Annotated visual · Sample record");
  assert.ok(link["aria-describedby"].split(" ").includes(label.id));
});

test("all cases offer distinct labelled diagrams and separate reading and format links", () => {
  const { cards } = library();
  const descriptions = new Set();
  for (const { card, record, jump } of cards) {
    const [diagram] = card.children;
    assert.equal(diagram.tag, "svg");
    assert.equal(diagram.role, "img");
    assert.ok(diagram["aria-label"]?.length > 15, record.id);
    assert.doesNotMatch(JSON.stringify(diagram), /NaN|Infinity|undefined/);
    descriptions.add(diagram["aria-label"]);
    const actions = card.children.find(child => child.className === "case-library-actions");
    assert.deepEqual(actions.children.map(child => child.tag), ["a", "a"]);
    assert.equal(actions.children[0].href, "#case-" + record.id);
    assert.equal(actions.children[0].id, "preview-case-" + record.id);
    assert.equal(actions.children[1], jump);
    const destination = record.model ? "playground" : record.visual ? "visual" : "record";
    assert.equal(jump.href, "#" + destination + "-" + record.id);
    assert.ok(jump["aria-label"].includes(record.title));
  }
  assert.equal(descriptions.size, cases.length);
});

test("filtered quick links go to the selected format, then restore the default", () => {
  const { cards, format, reset } = library();
  for (const value of ["playground", "visual", "record"]) {
    format.value = value;
    format.change();
    for (const { card, record, jump } of cards) {
      if (!card.hidden) assert.equal(jump.href, "#" + value + "-" + record.id);
    }
  }
  reset.click();
  assert.equal(cards.find(({record}) => record.id === "value-stream-lean").jump.href, "#playground-value-stream-lean");
});

test("previews use the exercise data and scope the SVG hatch to each view", () => {
  const { cards, casePreview } = library();
  const preview = id => cards.find(({record}) => record.id === id).card.children[0];
  assert.match(preview("kanban-constraints")["aria-label"], /Day 6.*Review 5/);
  assert.match(preview("time-blocking")["aria-label"], /45 and 95/);
  const stream = cards.find(({record}) => record.id === "value-stream-lean").record;
  const initial = preview(stream.id);
  assert.match(initial["aria-label"], /40 minutes.*260 to 80/);
  const changed = structuredClone(stream);
  changed.preset.waitMinutes = 50;
  const detail = casePreview(changed, null, "case-" + stream.id);
  assert.match(detail["aria-label"], /260 to 90/);
  const patternId = svg => svg.children.find(child => child.tag === "pattern").id;
  assert.notEqual(patternId(initial), patternId(detail));
  for (const svg of [initial, detail]) {
    assert.ok(svg.children.some(child => child.fill === "url(#" + patternId(svg) + ")"));
  }
  const intake = structuredClone(cards.find(({record}) => record.id === "dmaic-rework").record);
  intake.visual.routes[1].total = 45;
  assert.match(casePreview(intake)["aria-label"], /Archive, 18 of 30.*Brief, 3 of 45/);
});
