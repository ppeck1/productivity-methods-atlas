const stateCapacityDeliverables = {
  full: "Full brief completed",
  summary: "Decision summary completed",
  unfinished: "Full brief unfinished",
  deferred: "Brief deferred",
};

function stateCapacityCard(heading, id) {
  const card = element("div", undefined, "case-playground-run state-capacity-run");
  card.dataset.statePlan = id;
  const deliverable = element("p", undefined, "state-capacity-deliverable");
  deliverable.dataset.stateDeliverable = "";
  const reason = element("p", undefined, "case-playground-settings");
  const allocation = element("div", undefined, "state-capacity-allocation");
  allocation.setAttribute("aria-hidden", "true");
  const totals = element("dl", undefined, "state-capacity-totals");
  const allocations = [
    {key: "focusUsed", hook: "stateFocused", label: "Demanding work"},
    {key: "routineDone", hook: "stateRoutine", label: "Routine work"},
    {key: "unallocated", hook: "stateUnallocated", label: "Unallocated"},
  ].map(({key, hook, label}) => {
    const fill = element("span");
    fill.dataset.stateSegment = key;
    const pair = element("div");
    pair.dataset.stateSegment = key;
    const total = element("dd");
    total.dataset[hook] = "";
    pair.append(element("dt", label), total);
    allocation.append(fill);
    totals.append(pair);
    return {key, fill, total};
  });
  card.append(element("h5", heading), deliverable, reason, allocation, totals);
  return {card, deliverable, reason, allocations};
}

function stateCapacityRenderCard(view, plan, fixture, available) {
  const label = stateCapacityDeliverables[plan.deliverable];
  const reasons = {
    full: `The full brief fits within the ${available} available minutes of demanding work.`,
    summary: `The shorter summary fits. Move the full brief to another block.`,
    unfinished: `The block provides ${plan.focusUsed} of the ${fixture.fullMinutes} demanding minutes the full brief needs.`,
    deferred: `Even the smaller summary needs ${fixture.briefMinutes} demanding minutes. Use the block for routine work or leave time open.`,
  };
  view.deliverable.textContent = label;
  view.deliverable.dataset.outcome = plan.deliverable;
  view.reason.textContent = reasons[plan.deliverable];
  for (const {key, fill, total} of view.allocations) {
    fill.style.flexGrow = plan[key];
    total.textContent = `${plan[key]} min`;
  }
}

function mountStateCapacityPlayground(slot, record, simulate) {
  const {fixture, controls, preset} = record;
  const settings = controls.focusMinutes;
  slot.classList.add("state-capacity-playground");
  const intro = playgroundIntro(slot, record, "Capacity planning · Fictional afternoon", "What can you finish by check-in?",
    `In a ${fixture.workMinutes}-minute block, the full brief needs ${fixture.fullMinutes} minutes of focus. The team will accept a ${fixture.briefMinutes}-minute summary. Set your available focus time.`);

  const toolbar = element("div", undefined, "case-playground-controls state-capacity-controls");
  const focus = element("input");
  focus.type = "range";
  focus.id = `${record.id}-available-focus`;
  focus.name = "focusMinutes";
  focus.min = settings.min;
  focus.max = settings.max;
  focus.step = settings.step;
  focus.value = preset.focusMinutes;
  focus.dataset.stateFocus = "";
  const amount = element("span", undefined, "state-capacity-current");
  const presets = playgroundPresets([focus], [
    ["Reset", preset.focusMinutes], ["Short block", fixture.briefMinutes - settings.step],
    ["Summary", fixture.briefMinutes], ["Full brief", fixture.fullMinutes],
  ].filter(([, minutes]) => minutes >= settings.min && minutes <= settings.max && (minutes - settings.min) % settings.step === 0)
    .map(([label, minutes]) => [label, `${minutes} min`, minutes]),
    reset => render(reset ? "Scenario reset." : "Scenario updated."));
  presets.reset.dataset.stateReset = "";
  toolbar.append(playgroundRange(focus, settings.label, amount), presets.group);
  const summary = playgroundResult("What fits in the adjusted plan");

  const originalView = stateCapacityCard("Keep the original plan", "original");
  const adjustedView = stateCapacityCard("Adjust the plan", "adjusted");
  const comparison = element("div", undefined, "case-playground-comparison");
  comparison.append(originalView.card, adjustedView.card);
  const status = element("p", undefined, "case-playground-status");
  status.dataset.stateStatus = "";
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(intro, playgroundPair(toolbar, summary.panel), comparison, status);

  function render(announcement) {
    const result = simulate(fixture, {focusMinutes: Number(focus.value)});
    presets.sync();
    amount.textContent = `${result.focusMinutes} min`;
    focus.setAttribute("aria-valuetext", `${result.focusMinutes} minutes`);
    const {adjusted} = result;
    const queued = fixture.routineMinutes - adjusted.routineDone;
    summary.outcome.textContent = {full: "Full brief", summary: "Decision summary", deferred: "Defer the brief"}[adjusted.deliverable];
    summary.note.textContent = `${adjusted.routineDone} of ${fixture.routineMinutes} routine minutes fit. ` +
      (queued ? `${queued} minutes of routine work carry over.` : `${adjusted.unallocated} minutes stay open.`);
    stateCapacityRenderCard(originalView, result.original, fixture, result.focusMinutes);
    stateCapacityRenderCard(adjustedView, result.adjusted, fixture, result.focusMinutes);
    if (announcement) {
      const describe = plan => `${stateCapacityDeliverables[plan.deliverable]}, ${plan.routineDone} minutes of routine work handled.`;
      status.textContent = `${announcement} ${result.focusMinutes} minutes available. Original plan. ${describe(result.original)} Adjusted plan. ${describe(result.adjusted)}`;
    }
  }

  focus.addEventListener("input", () => render());
  focus.addEventListener("change", () => render("Scenario updated."));
  render();
}
