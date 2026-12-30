function valueStreamRun(title, kind, stages) {
  const card = element("div", undefined, "case-playground-run value-stream-run");
  card.dataset.valueStreamRun = kind;
  const elapsed = element("p", undefined, "value-stream-lead");
  elapsed.dataset.valueStreamLead = "";
  const bar = element("div", undefined, "value-stream-bar");
  bar.setAttribute("aria-hidden", "true");
  const work = element("span", undefined, "value-stream-work");
  const wait = element("span", undefined, "value-stream-wait");
  bar.append(work, wait);
  const totals = element("p", undefined, "case-playground-settings");
  const breakdown = element("dl", undefined, "value-stream-stages");
  const totalsByStage = stages.map(stage => {
    const row = element("div");
    const minutes = element("dd");
    row.append(element("dt", stage.label), minutes);
    breakdown.append(row);
    return minutes;
  });
  card.append(element("h5", title), elapsed, bar, totals, breakdown);
  return {card, elapsed, totals, work, wait, totalsByStage};
}

function renderValueStreamRun(view, run, fullScale) {
  view.elapsed.textContent = `${run.leadMinutes} min elapsed`;
  view.totals.textContent = `${run.touchMinutes} min hands-on · ${run.waitMinutes} min waiting`;
  view.work.style.width = `${100 * run.touchMinutes / fullScale}%`;
  view.wait.style.width = `${100 * run.waitMinutes / fullScale}%`;
  for (const [index, {touchMinutes, waitMinutes}] of run.stages.entries()) {
    view.totalsByStage[index].textContent = `${waitMinutes} min wait · ${touchMinutes} min work`;
  }
}

function mountValueStreamPlayground(slot, record, simulate) {
  const {fixture, preset, controls: {waitMinutes: settings}} = record;
  slot.classList.add("case-playground");
  const heading = element("h4", "See where the time goes");
  heading.id = `${record.id}-timeline-heading`;
  slot.setAttribute("aria-labelledby", heading.id);
  const assumptions = element("p", "This comparison uses fictional case data. Both workflows show average staffed minutes per request. Solid bars show hands-on work and stripes show waiting.", "case-playground-assumptions");
  const adjustable = fixture.stages.find(stage => stage.id === fixture.adjustableStage);
  const fixedChanges = fixture.stages.filter(stage =>
    stage !== adjustable && stage.currentWaitMinutes !== stage.proposedWaitMinutes);
  const scope = element("p", [
    `The slider changes only the proposed wait before ${adjustable.label.toLowerCase()}.`,
    ...fixedChanges.map(stage => {
      const wait = stage.waitLabel ?? `wait before ${stage.label.toLowerCase()}`;
      return `The proposed ${wait} stays at ${stage.proposedWaitMinutes} minutes as you move the slider. It was ${stage.currentWaitMinutes} minutes in the current workflow.`;
    }),
  ].join(" "), "case-playground-assumptions value-stream-scope");
  scope.id = `${record.id}-scope`;
  const controls = element("div", undefined, "case-playground-controls value-stream-controls");
  const field = element("div", undefined, "field");
  const controlLabel = element("div", undefined, "value-stream-label");
  const label = element("label", settings.label);
  const input = element("input");
  input.id = `${record.id}-wait`;
  input.dataset.valueStreamWait = "";
  input.type = "range";
  input.min = settings.min;
  input.max = settings.max;
  input.step = settings.step;
  input.value = preset.waitMinutes;
  input.setAttribute("aria-describedby", scope.id);
  label.htmlFor = input.id;
  const value = element("span", undefined, "case-playground-settings");
  value.setAttribute("aria-hidden", "true");
  controlLabel.append(label, value);
  field.append(controlLabel, input);
  const reset = element("button", "Reset scenario", "btn case-playground-reset");
  reset.type = "button";
  controls.append(field, reset);

  const comparison = element("div", undefined, "case-playground-comparison");
  const current = valueStreamRun("Current workflow", "current", fixture.stages);
  const proposed = valueStreamRun("Proposed workflow", "proposed", fixture.stages);
  comparison.append(current.card, proposed.card);
  const takeaway = element("p", undefined, "callout value-stream-takeaway");
  takeaway.dataset.valueStreamTakeaway = "";
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  slot.append(heading, assumptions, scope, controls, comparison, takeaway, status);

  const maximum = simulate(fixture, {waitMinutes: settings.max});
  const scale = Math.max(maximum.current.leadMinutes, maximum.proposed.leadMinutes, 1);
  function render(announce = false) {
    const waitMinutes = Number(input.value);
    const result = simulate(fixture, {waitMinutes});
    value.textContent = `${waitMinutes} min`;
    input.setAttribute("aria-valuetext", `${waitMinutes} minutes`);
    renderValueStreamRun(current, result.current, scale);
    renderValueStreamRun(proposed, result.proposed, scale);
    const change = result.savings > 0 ? `The proposed workflow saves ${result.savings} minutes of waiting.` :
      result.savings < 0 ? `The proposed workflow adds ${Math.abs(result.savings)} minutes of waiting.` :
        "Both workflows have the same elapsed time.";
    takeaway.textContent = `${change} Hands-on work stays at ${result.current.touchMinutes} minutes.`;
    if (announce) status.textContent = `${settings.label} is ${waitMinutes} minutes. ${takeaway.textContent}`;
  }

  input.addEventListener("input", () => render());
  input.addEventListener("change", () => render(true));
  reset.addEventListener("click", () => {
    input.value = preset.waitMinutes;
    render(true);
  });
  render();
}
