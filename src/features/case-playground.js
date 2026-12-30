const playgroundStages = [
  ["finished", "Finished"],
  ["inProgress", "In progress"],
  ["waiting", "Waiting to start"],
];

function playgroundQuantity(value, unit) {
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

function createPlaygroundRun(runName, heading) {
  const run = element("div", undefined, "case-playground-run");
  run.dataset.playgroundRun = runName;
  const settings = element("p", undefined, "case-playground-settings");
  const bar = element("div", undefined, "case-playground-bar");
  bar.setAttribute("aria-hidden", "true");
  const counts = element("dl", undefined, "case-playground-counts");
  const times = element("dl", undefined, "case-playground-times");

  function addReadout(list, key, label) {
    const entry = element("div");
    const number = element("dd");
    number.dataset.metric = key;
    entry.append(element("dt", label), number);
    list.append(entry);
    return number;
  }

  const stages = playgroundStages.map(([key, label]) => {
    const segment = element("span");
    segment.dataset.stage = key;
    bar.append(segment);
    const readout = addReadout(counts, key, label);
    readout.parentElement.dataset.stage = key;
    return {key, segment, readout};
  });
  const cycle = addReadout(times, "cycleMedian", "Start to finish");
  const lead = addReadout(times, "leadMedian", "Arrival to finish");
  run.append(
    element("h5", heading), settings, bar, counts,
    element("p", "Median time among finished requests", "case-playground-median"), times,
  );
  return {run, settings, stages, cycle, lead};
}

function renderPlaygroundRun(view, controls, result) {
  view.settings.textContent = `Active limit ${controls.wipLimit} · ${playgroundQuantity(controls.reviewCapacity, "review")} per workday`;
  for (const {key, segment, readout} of view.stages) {
    segment.hidden = result[key] === 0;
    segment.style.flexGrow = result[key];
    readout.textContent = result[key];
  }
  view.cycle.textContent = result.cycleMedian === null ? "Unavailable" : playgroundQuantity(result.cycleMedian, "workday");
  view.lead.textContent = result.leadMedian === null ? "Unavailable" : playgroundQuantity(result.leadMedian, "workday");
}

function mountCasePlayground(slot, record, simulate, baselineResult) {
  const {fixture, baseline, preset, controls} = record;
  slot.classList.add("case-playground");
  const heading = element("h4", "Compare workflow rules");
  heading.id = `${record.id}-playground-heading`;
  slot.setAttribute("aria-labelledby", heading.id);
  const assumptions = element("p", [
    `Both simulations run for ${playgroundQuantity(fixture.days, "workday")} with the same fictional arrivals.`,
    `Daily arrivals are ${playgroundQuantity(fixture.arrivalsPerDay, "request")} for the first ${playgroundQuantity(fixture.arrivalDays, "workday")}.`,
    `Each day starts up to ${playgroundQuantity(fixture.draftCapacity, "draft")} before review frees active-work space.`,
    "Drafts can be reviewed the next workday, oldest first.",
  ].join(" "), "case-playground-assumptions");
  const fields = element("div", undefined, "case-playground-controls");

  function addControl(key, label, suffix = "") {
    const range = controls[key];
    const field = element("div", undefined, "field");
    const input = element("select", undefined, "select");
    input.name = key;
    input.id = `${record.id}-playground-${key}`;
    for (let value = range.min; value <= range.max; value += 1) {
      const option = element("option", `${playgroundQuantity(value, "request")}${suffix}`);
      option.value = String(value);
      input.append(option);
    }
    input.value = String(preset[key]);
    const labelElement = element("label", range.label || label);
    labelElement.htmlFor = input.id;
    field.append(labelElement, input);
    fields.append(field);
    return input;
  }

  const wipLimit = addControl("wipLimit", "Active work limit");
  const reviewCapacity = addControl("reviewCapacity", "Review capacity", " per workday");
  const reset = element("button", "Reset scenario", "btn case-playground-reset");
  reset.type = "button";
  fields.append(reset);

  const comparison = element("div", undefined, "case-playground-comparison");
  const baselineView = createPlaygroundRun("baseline", "Baseline");
  const scenarioView = createPlaygroundRun("scenario", "Your scenario");
  comparison.append(baselineView.run, scenarioView.run);
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(heading, assumptions, fields, comparison, status);

  function updateScenario(announcement = "Scenario updated.") {
    const settings = {wipLimit: Number(wipLimit.value), reviewCapacity: Number(reviewCapacity.value)};
    const result = simulate(fixture, settings);
    renderPlaygroundRun(scenarioView, settings, result);
    if (announcement) {
      status.textContent = `${announcement} ${result.finished} finished, ${result.inProgress} in progress, ${result.waiting} waiting to start. ` +
        `Median time among finished requests. Start to finish ${scenarioView.cycle.textContent}. Arrival to finish ${scenarioView.lead.textContent}.`;
    }
  }

  wipLimit.addEventListener("change", () => updateScenario());
  reviewCapacity.addEventListener("change", () => updateScenario());
  reset.addEventListener("click", () => {
    wipLimit.value = String(preset.wipLimit);
    reviewCapacity.value = String(preset.reviewCapacity);
    updateScenario("Scenario reset.");
  });
  renderPlaygroundRun(baselineView, baseline, baselineResult);
  updateScenario("");
}
