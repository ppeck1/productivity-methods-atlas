const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { setImmediate } = require("node:timers/promises");
const { compileFunction } = require("node:vm");

const source = ["dom", "catalog", "catalog-references", "evidence"]
  .map(name => readFileSync(join(__dirname, "..", "src", "features", name + ".js"), "utf8")).join("\n");
const load = compileFunction(source + "\nreturn {mountEvidence, renderCatalogReference};",
  ["document", "location", "fetch"]);
const local = "http://127.0.0.1:8766/";

// Only the reference actions and evidence controls need a DOM for these tests.
function node() {
  return {
    children: [], dataset: {}, hidden: false, value: "",
    append(...items) {
      this.children.push(...items);
      for (const child of items) if (child && typeof child === "object") child.parent = this;
    },
    appendChild(child) { this.append(child); },
    replaceChildren(...items) { this.children = []; this.append(...items); },
    setAttribute(key, value) { this[key] = value; },
    addEventListener(type, listener) { this[type] = listener; },
    closest(selector) {
      if (selector === "[data-evidence-title]" && this.dataset.evidenceTitle) return this;
      if (selector === "[data-reference-detail]" && this.dataset.referenceDetail) return this;
      return this.parent?.closest(selector);
    },
  };
}

function setup(url = local, configured = true) {
  const elements = [];
  const controls = Object.fromEntries("evidence nav form question submit results mode status return scope"
    .split(" ").map(name => [name, node()]));
  controls.evidence.hidden = controls.nav.hidden = controls.return.hidden = controls.submit.disabled = true;
  controls.mode.value = "strict_answer";
  const document = Object.assign(node(), {
    createElement() { const item = node(); elements.push(item); return item; },
    getElementById(id) { return controls[id.slice(4)]; },
    querySelectorAll(selector) { return elements.filter(item => item.closest(selector) === item); },
  });
  const requests = [];
  const response = data => ({ok: true, json: async () => data});
  const fetch = (path, options) => {
    requests.push({path, ...options});
    if (path === "/boh/status") return Promise.resolve(response({configured, scope: "Test shelf"}));
    // Simulate a transport that can still deliver a late response after abort.
    return new Promise(resolve => {
      requests.at(-1).finish = text => resolve(response({
        documents: [], retrieval_result: {context_packs: [{text}]},
      }));
    });
  };
  const {mountEvidence, renderCatalogReference} = load(document, new URL(url), fetch);
  function reference(id, name, view = "methods") {
    const article = node();
    article.dataset.referenceDetail = true;
    renderCatalogReference(article, {
      id, record: {name, outputs: []}, cases: [],
      reference: {evidence: {type: "atlas-synthesis"}, steps: [], methodIds: []},
    }, {}, {id: view});
    return elements.find(el => el.href === "#boh-evidence" && el.closest("[data-reference-detail]") === article);
  }
  const click = (target, modifiers = {}) => document.click({target, button: 0, ...modifiers});
  const search = () => controls.form.submit({preventDefault() {}});
  const method = reference("gc_method_test", "Flow & focus (A/B)");
  mountEvidence();
  return {...controls, requests, reference, click, search, method};
}

test("the public site and offline file never contact BOH, and an unconfigured bridge keeps actions hidden", async () => {
  for (const url of ["https://ppeck.me/demo/productivity-methods-atlas/", "file:///atlas.html", local]) {
    const ui = setup(url, false);
    await setImmediate();
    assert.equal(ui.method.hidden, true);
    assert.equal(ui.reference("gc_antipattern_test", "Overload", "failures").hidden, true);
    assert.deepEqual(ui.requests.map(item => item.path), url === local ? ["/boh/status"] : []);
  }
});

test("connected references prefill plain titles and preserve the selected mode until explicit submission", async () => {
  const ui = setup();
  assert.equal(ui.method.hidden, true);
  await setImmediate();
  assert.equal(ui.method.hidden, false);
  ui.click(ui.method, {ctrlKey: true});
  assert.equal(ui.question.value, "");
  ui.click(ui.method);
  assert.equal(ui.question.value, "Flow & focus (A/B)");
  assert.equal(ui.mode.value, "strict_answer");
  assert.equal(ui.return.hidden, false);
  assert.equal(ui.return.href, "#gc_method_test");
  assert.ok(ui.return.textContent.includes(ui.question.value));
  assert.equal(ui.requests.length, 1);
  const pending = ui.search();
  const search = ui.requests.at(-1);
  search.finish("Method passage");
  await pending;
  assert.equal(search.path, "/boh/evidence");
  assert.deepEqual(JSON.parse(search.body), {query: "Flow & focus (A/B)", mode: "strict_answer"});
  assert.equal(ui.results.children[0].textContent, "Method passage");
  const pattern = ui.reference("gc_antipattern_test", "Multitasking", "failures");
  assert.equal(pattern.hidden, false);
  ui.click(pattern);
  assert.equal(ui.return.href, "#gc_antipattern_test");
  assert.equal(ui.question.value, "Multitasking");
  assert.equal(ui.results.children.length, 0);
  assert.equal(ui.requests.length, 2);
});

test("a new reference cancels the previous search and ignores any late result", async () => {
  const ui = setup();
  await setImmediate();
  ui.click(ui.method);
  const first = ui.search();
  const oldRequest = ui.requests.at(-1);
  ui.click(ui.reference("gc_method_next", "Kanban"));
  assert.equal(oldRequest.signal.aborted, true);
  assert.equal(ui.question.disabled, false);
  assert.equal(ui.submit.disabled, false);
  const second = ui.search();
  ui.requests.at(-1).finish("Current passage");
  await second;
  oldRequest.finish("Stale passage");
  await first;
  assert.deepEqual(ui.results.children.map(item => item.textContent), ["Current passage"]);
  assert.equal(ui.question.value, "Kanban");
  assert.equal(ui.return.href, "#gc_method_next");
});
