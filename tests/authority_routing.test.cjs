const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const modelPath = join(__dirname, "..", "src", "features", "authority-routing-model.js");
const source = readFileSync(modelPath, "utf8");
const simulateAuthorityRouting = compileFunction(`${source}\nreturn simulateAuthorityRouting;`, [], { filename: modelPath })();
const cases = JSON.parse(readFileSync(join(__dirname, "..", "data", "cases.json"), "utf8"));
const { fixture, preset } = cases.find(record => record.model === "authority-routing");

test("the preset sends the routine decision to the named approver", () => {
  const outcome = simulateAuthorityRouting(fixture, preset);
  assert.deepEqual(outcome, {
    status: "primary",
    decisionLabel: "Routine layout change",
    driver: "Project lead",
    namedApprover: "Design lead",
    decisionOwner: "Design lead",
    escalationContact: null,
    informed: "Delivery team",
  });
});

test("the authorized backup can decide when the primary is unavailable", () => {
  const outcome = simulateAuthorityRouting(fixture, {decisionType: "routine", approverAvailable: false});
  assert.equal(outcome.status, "backup");
  assert.equal(outcome.namedApprover, "Design lead");
  assert.equal(outcome.decisionOwner, "Deputy design lead");
  assert.equal(outcome.escalationContact, null);
});

test("a scope increase goes to its sponsor or waits for assignment", () => {
  const available = simulateAuthorityRouting(fixture, {decisionType: "scope", approverAvailable: true});
  assert.equal(available.decisionOwner, "Project sponsor");
  const unavailable = simulateAuthorityRouting(fixture, {decisionType: "scope", approverAvailable: false});
  assert.equal(unavailable.status, "hold");
  assert.equal(unavailable.decisionOwner, null);
  assert.equal(unavailable.escalationContact, "Program owner");
});

test("availability cannot authorize an unassigned request", () => {
  for (const approverAvailable of [true, false]) {
    const outcome = simulateAuthorityRouting(fixture, {decisionType: "unassigned", approverAvailable});
    assert.equal(outcome.status, "hold");
    assert.equal(outcome.namedApprover, null);
    assert.equal(outcome.decisionOwner, null);
    assert.equal(outcome.escalationContact, "Program owner");
  }
});

test("rejects unknown decisions and non-boolean availability", () => {
  assert.throws(() => simulateAuthorityRouting(fixture, {...preset, decisionType: "other"}), /Unknown decision type/);
  assert.throws(() => simulateAuthorityRouting(fixture, {...preset, approverAvailable: "false"}), TypeError);
});
