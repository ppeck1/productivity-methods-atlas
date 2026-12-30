const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const {compileFunction} = require("node:vm");
const cases = require("../data/cases.json");

// Exercise the actual mount and event handlers without a browser dependency.
function node(tag) {
  const el = {
    tag, children: [], dataset: {}, className: "", style: {setProperty(key, value) { this[key] = value; }},
    classList: {
      add(name) { el.className += " " + name; },
      toggle(name, active) { el[name] = active; },
    },
    get textContent() { return this.children.map(item => item.textContent ?? item).join(""); },
    set textContent(value) { this.children = [String(value)]; },
    set value(value) { this._value = String(value); },
    get value() { return this._value ?? ""; },
    append(...items) {
      for (const item of items) if (item.tag) item.parentElement = this;
      this.children.push(...items);
    },
    replaceChildren(...items) { this.children = []; this.append(...items); },
    setAttribute(key, value) { this[key] = String(value); },
    addEventListener(name, fn) { this[name] = fn; },
    add(name) { const child = node(name); this.append(child); return child; },
    createTHead() { return this.add("thead"); },
    createTBody() { return this.add("tbody"); },
    createTFoot() { return this.add("tfoot"); },
    insertRow() { return this.add("tr"); },
    all() { return [this, ...this.children.flatMap(item => item.tag ? item.all() : [])]; },
    querySelectorAll(name) { return this.all().filter(item => item.tag === name); },
    querySelector(name) {
      assert.equal(name, "input:checked");
      return this.querySelectorAll("input").find(item => item.checked);
    },
    focus() { this.focused = true; },
    reset() { this.all().forEach(item => { item.checked = false; }); },
  };
  return el;
}

const models = {
  "kanban-flow": ["Case", "KanbanFlow"],
  "time-blocking": ["TimeBlocking"],
  "pdsa-run-chart": ["PdsaRunChart"],
  "state-capacity": ["StateCapacity"],
  "authority-routing": ["AuthorityRouting"],
  "value-stream": ["ValueStream"],
  "cynefin-ooda": ["CynefinOoda", null],
  "eisenhower-smart": ["EisenhowerSmart", null],
};
const feature = name => readFileSync(join(__dirname, "..", "src", "features", name + ".js"), "utf8");
test("featured situations support keyboard selection and use the museum simulator's totals", () => {
  const html = readFileSync(join(__dirname, "..", "src", "sections", "hero.html"), "utf8");
  const panels = new Map([...html.matchAll(/<article id="(guide-[^"]+)"/g)]
    .map(([, id]) => [id, node("article")]));
  const choices = [...html.matchAll(/<button [^>]*aria-controls="([^"]+)"/g)]
    .map(([, id]) => ({...node("button"), getAttribute: name => name === "aria-controls" && id}));
  assert.equal(choices.length, 3);
  const comparison = node("div");
  const doc = {
    createElement: node,
    querySelectorAll: () => choices,
    getElementById: id => id === "guide-comparison" ? comparison : panels.get(id),
  };
  const mountPicks = compileFunction(["dom", "value-stream-model", "field-guide"].map(feature).join("\n")
    + "\nreturn mountFeaturedSituations;", ["document"])(doc);
  mountPicks(cases);
  assert.match(comparison.textContent, /Current300 minProposed120 min40 min/);
  choices[1].click();
  assert.equal(panels.get("guide-form").hidden, false);
  assert.equal(panels.get("guide-wait").hidden, true);
  choices[1].keydown({key: "ArrowDown", preventDefault() {}});
  assert.equal(panels.get("guide-invite").hidden, false);
  assert.equal(choices[2].focused, true);
  assert.deepEqual(choices.map(choice => choice["aria-pressed"]), ["false", "false", "true"]);
});

function mount(model) {
  const record = cases.find(row => row.model === model);
  const [view, simulator = view] = models[model];
  const files = ["dom", "case-playground"];
  if (simulator) files.push(model === "kanban-flow" ? model : model + "-model");
  if (view !== "Case") files.push(model + "-playground");
  const run = compileFunction(files.map(feature).join("\n") +
    `\nreturn [mount${view}Playground, ${simulator ? "simulate" + simulator : "null"}];`, ["document", "ResizeObserver"]);
  const [render, simulate] = run({createElement: node, createElementNS: (_, name) => node(name)}, class { observe() {} });
  const slot = node("section");
  render(slot, record, simulate, record.baseline && simulate(record.fixture, record.baseline));
  const find = name => slot.all().find(item => item.className.split(" ").includes(name));
  const data = key => slot.all().filter(item => key in item.dataset);
  return {slot, find, data, outcome: find("case-playground-outcome"), buttons: find("case-playground-presets")?.children};
}

test("scenario shortcuts select one setting and reset to the authored result in all six simulations", () => {
  for (const [model, [, simulator]] of Object.entries(models)) {
    if (simulator === null) continue;
    const {slot, buttons, outcome} = mount(model);
    assert.equal(buttons.length, 4, model);
    const start = outcome.textContent;
    assert.ok(start.length, model);
    for (const button of [...buttons.slice(1), buttons[0]]) {
      button.click();
      assert.equal(button["aria-pressed"], "true", model);
      assert.equal(buttons.filter(item => item["aria-pressed"] === "true").length, 1, model);
      assert.doesNotMatch(slot.textContent, /undefined|NaN|Infinity/, model);
      assert.ok(slot.all().find(item => item.role === "status").textContent, model);
    }
    assert.equal(outcome.textContent, start, model);
  }
});

test("museum totals, review row and bars agree for every slider position, including break-even", () => {
  const {data, slot, buttons, outcome, find} = mount("value-stream");
  const [wait] = data("valueStreamWait");
  const [current, proposed] = data("valueStreamLead");
  const [, proposedBar] = slot.all().filter(item => item.className === "value-stream-wait");
  for (let minutes = 0; minutes <= 260; minutes += 10) {
    wait.value = minutes;
    wait.input();
    assert.equal(wait["aria-valuetext"], minutes + " minutes");
    assert.equal(current.textContent, "300 min");
    assert.equal(proposed.textContent, (minutes + 80) + " min");
    assert.equal(find("value-stream-variable").children.at(-1).textContent, String(minutes));
    assert.equal(proposedBar.style.width, (100 * (40 + minutes) / 340) + "%");
    assert.equal(outcome.textContent, minutes < 220 ? (220 - minutes) + " min saved" :
      minutes > 220 ? (minutes - 220) + " min longer" : "Same delivery time");
  }
  buttons[1].click();
  assert.equal(outcome.textContent, "40 min saved");
  buttons[2].click();
  assert.equal(outcome.textContent, "Same delivery time");
  assert.match(find("case-playground-status").textContent, /300 minutes/);
});

test("shortcuts show the trade-offs for focus, daily reviews, rework and delegated authority", () => {
  const time = mount("time-blocking");
  assert.equal(time.outcome.textContent, "16 min more focus");
  time.buttons[2].click();
  assert.match(time.find("case-playground-note").textContent, /6 of 6/);
  const review = mount("kanban-flow");
  review.buttons[3].click();
  assert.equal(review.outcome.textContent, "12 of 12 finished");
  const chart = mount("pdsa-run-chart");
  chart.buttons[2].click();
  assert.equal(chart.outcome.textContent, "No shift yet");
  chart.buttons[3].click();
  assert.equal(chart.outcome.textContent, "1 of 2 patterns");
  const routing = mount("authority-routing");
  routing.buttons[1].click();
  assert.equal(routing.outcome.textContent, "Deputy design lead");
  routing.buttons[2].click();
  assert.equal(routing.data("authorityOutcome")[0].dataset.authorityStatus, "hold");
  const focus = mount("state-capacity");
  focus.buttons[3].click();
  assert.equal(focus.data("stateDeliverable")[1].textContent, "Full brief completed");
});

test("invitation preview follows the choice and reset, and the priority budget tracks overspending", () => {
  const library = mount("cynefin-ooda");
  const first = library.slot.querySelectorAll("form")[0];
  library.data("cynefinInvitation")[1].checked = true;
  first.change();
  assert.equal(library.outcome.textContent, "Bring a question");
  first.submit({preventDefault() {}});
  library.data("cynefinReset")[0].click();
  assert.equal(library.outcome.textContent, "Repair day at the library");
  const budget = mount("eisenhower-smart");
  const [form] = budget.slot.querySelectorAll("form");
  budget.data("priorityTask").forEach(task => { task.value = "do"; });
  form.change();
  assert.equal(budget.outcome.textContent, "150 min over");
  assert.match(budget.data("priorityBudget")[0].textContent, /270 of 120 minutes/);
});
