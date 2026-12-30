const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");
const cases = require("../data/cases.json");

const path = join(__dirname, "..", "src", "features", "cases.js");
const loadLibrary = compileFunction(
  readFileSync(path, "utf8") + "\nreturn { caseLibraryLink, mountCaseTopics };",
  ["document", "element"], { filename: path },
);

function element(tag, textContent, className) {
  return {
    textContent, className, value: "", children: [],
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
  const { caseLibraryLink, mountCaseTopics } = loadLibrary({ getElementById: id => controls[id] }, element);
  const cards = records.map(record => [record, caseLibraryLink(record, "case-" + record.id, {})]);
  mountCaseTopics([{ id: "time", title: "Time", entryIds: ["gc_method_time-blocking"] }], cards);
  const visible = () => cards.filter(([, link]) => !link.hidden).map(([record]) => record.id);
  return { topic, format, count, empty, reset, visible, cards };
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
  const link = cards[0][1];
  const label = link.children.find(child => child.className === "case-library-type");
  assert.equal(label.textContent, "Workflow board and simulation · Annotated visual · Sample record");
  assert.ok(link["aria-describedby"].split(" ").includes(label.id));
});
