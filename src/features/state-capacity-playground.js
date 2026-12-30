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
  slot.classList.add("case-playground", "state-capacity-playground");
  const heading = element("h4", "Fit the plan to the work block");
  heading.id = `${record.id}-capacity-heading`;
  slot.setAttribute("aria-labelledby", heading.id);
  const assumptions = element("p", `Both plans use a ${fixture.workMinutes}-minute block. The full brief needs ${fixture.fullMinutes} minutes of demanding work and the smaller decision summary needs ${fixture.briefMinutes}. Routine work can use up to ${fixture.routineMinutes} of the remaining minutes.`, "case-playground-assumptions");

  const toolbar = element("div", undefined, "case-playground-controls state-capacity-controls");
  const field = element("div", undefined, "field");
  const caption = element("div", undefined, "state-capacity-control-label");
  const focus = element("input");
  focus.type = "range";
  focus.id = `${record.id}-available-focus`;
  focus.name = "focusMinutes";
  focus.min = settings.min;
  focus.max = settings.max;
  focus.step = settings.step;
  focus.value = preset.focusMinutes;
  focus.dataset.stateFocus = "";
  const label = element("label", settings.label);
  label.htmlFor = focus.id;
  const amount = element("span", undefined, "state-capacity-current");
  amount.setAttribute("aria-hidden", "true");
  caption.append(label, amount);
  field.append(caption, focus);
  const reset = element("button", "Reset scenario", "btn case-playground-reset");
  reset.type = "button";
  reset.dataset.stateReset = "";
  toolbar.append(field, reset);

  const original = stateCapacityCard("Keep the original plan", "original");
  const adjusted = stateCapacityCard("Adjust the plan", "adjusted");
  const comparison = element("div", undefined, "case-playground-comparison");
  comparison.append(original.card, adjusted.card);
  const status = element("p", undefined, "case-playground-status");
  status.dataset.stateStatus = "";
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(heading, assumptions, toolbar, comparison, status);

  function render(announcement) {
    const result = simulate(fixture, {focusMinutes: Number(focus.value)});
    amount.textContent = `${result.focusMinutes} min`;
    focus.setAttribute("aria-valuetext", `${result.focusMinutes} minutes`);
    stateCapacityRenderCard(original, result.original, fixture, result.focusMinutes);
    stateCapacityRenderCard(adjusted, result.adjusted, fixture, result.focusMinutes);
    if (announcement) {
      const describe = plan => `${stateCapacityDeliverables[plan.deliverable]}, ${plan.routineDone} minutes of routine work handled.`;
      status.textContent = `${announcement} ${result.focusMinutes} minutes available. Original plan. ${describe(result.original)} Adjusted plan. ${describe(result.adjusted)}`;
    }
  }

  focus.addEventListener("input", () => render());
  focus.addEventListener("change", () => render("Scenario updated."));
  reset.addEventListener("click", () => {
    focus.value = preset.focusMinutes;
    render("Scenario reset.");
  });
  render();
}
