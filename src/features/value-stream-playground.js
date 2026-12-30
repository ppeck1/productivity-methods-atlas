function valueStreamRun(title, kind) {
  const card = element("div", undefined, "value-stream-run");
  card.dataset.valueStreamRun = kind;
  const label = element("span", title);
  const waiting = element("small");
  label.append(" ", waiting);
  const elapsed = element("b", undefined, "value-stream-lead");
  elapsed.dataset.valueStreamLead = "";
  const header = element("div", undefined, "value-stream-bar-info");
  header.append(label, elapsed);
  const bar = element("div", undefined, "value-stream-bar");
  bar.setAttribute("aria-hidden", "true");
  const work = element("span", undefined, "value-stream-work");
  const wait = element("span", undefined, "value-stream-wait");
  bar.append(work, wait);
  card.append(header, bar);
  return {card, elapsed, waiting, work, wait};
}

function renderValueStreamRun(view, run, fullScale) {
  view.elapsed.textContent = `${run.leadMinutes} min`;
  view.waiting.textContent = `${run.waitMinutes} min waiting`;
  view.work.style.width = `${100 * run.touchMinutes / fullScale}%`;
  view.wait.style.width = `${100 * run.waitMinutes / fullScale}%`;
}

function valueStreamBreakdown(fixture, current) {
  const details = element("details", undefined, "value-stream-stages");
  const table = element("table");
  table.append(element("caption", "Staffed minutes per request. Work time stays the same in both workflows."));
  const header = table.createTHead().insertRow();
  for (const label of ["Stage", "Work", "Current wait", "Proposed wait"]) {
    const heading = element("th", label);
    heading.scope = "col";
    header.append(heading);
  }
  function appendRow(section, label, work, wait, adjustable = false) {
    const row = section.insertRow();
    const name = element("th", label);
    name.scope = "row";
    const proposed = element("td");
    if (adjustable) row.classList.add("value-stream-variable");
    row.append(name, element("td", work), element("td", wait), proposed);
    return proposed;
  }
  const body = table.createTBody();
  const cells = fixture.stages.map(stage => appendRow(
    body, stage.label, stage.touchMinutes, stage.currentWaitMinutes, stage.id === fixture.adjustableStage,
  ));
  const total = appendRow(table.createTFoot(), "Total", current.touchMinutes, current.waitMinutes);
  details.append(element("summary", cells.length === 4 ? "See the four stages" : "See the stages"), table);
  function update(proposed) {
    proposed.stages.forEach((stage, index) => { cells[index].textContent = stage.waitMinutes; });
    total.textContent = proposed.waitMinutes;
  }
  return {details, update};
}

function mountValueStreamPlayground(slot, record, simulate) {
  const {fixture, preset, controls: {waitMinutes: settings}} = record;
  const maximum = simulate(fixture, {waitMinutes: settings.max});
  const scale = Math.max(maximum.current.leadMinutes, maximum.proposed.leadMinutes, 1);
  const workMinutes = maximum.current.touchMinutes;
  const adjustable = fixture.stages.find(stage => stage.id === fixture.adjustableStage);
  const currentWait = adjustable.currentWaitMinutes;
  const breakEven = settings.max + maximum.savings;
  slot.classList.add("value-stream-playground");
  const intro = playgroundIntro(slot, record, "Value stream mapping · Fictional museum", "Can the label arrive sooner?",
    `An exhibit label takes ${workMinutes} minutes of hands-on work. Change the wait for a reviewer to see how soon the label can go to print.`);

  const controls = element("div", undefined, "case-playground-controls value-stream-controls");
  const input = element("input");
  input.id = `${record.id}-wait`;
  input.dataset.valueStreamWait = "";
  input.type = "range";
  input.min = settings.min;
  input.max = settings.max;
  input.step = settings.step;
  input.value = preset.waitMinutes;
  input.setAttribute("aria-describedby", `${record.id}-playground-hint ${record.id}-scope`);
  const value = element("span", undefined, "value-stream-minutes");
  const presets = playgroundPresets([input], [
    ["Reset", preset.waitMinutes], ["Same queue", currentWait], ["Break even", breakEven], ["Longer queue", settings.max],
  ].filter(([, minutes]) => minutes >= settings.min && minutes <= settings.max && (minutes - settings.min) % settings.step === 0)
    .map(([label, minutes]) => [label, `${minutes} min`, minutes]), () => render(true));
  controls.append(playgroundRange(input, settings.label, value), presets.group);

  const result = playgroundResult("Time from request to delivery");
  result.outcome.dataset.valueStreamTakeaway = "";
  const current = valueStreamRun("Current", "current");
  const proposed = valueStreamRun("Proposed", "proposed");
  const legend = element("div", undefined, "value-stream-legend");
  for (const [type, text] of [["work", `${workMinutes} min working in both`], ["wait", "Waiting"]]) {
    const key = element("span");
    const swatch = element("i", undefined, `value-stream-${type}`);
    swatch.setAttribute("aria-hidden", "true");
    key.append(swatch, text);
    legend.append(key);
  }
  result.panel.append(current.card, proposed.card, legend);
  const explanation = element("div", undefined, "value-stream-explain");
  const scope = element("p", undefined, "value-stream-scope");
  scope.id = `${record.id}-scope`;
  for (const stage of fixture.stages) {
    if (stage === adjustable || stage.currentWaitMinutes === stage.proposedWaitMinutes) continue;
    const change = stage.currentWaitMinutes - stage.proposedWaitMinutes;
    scope.append(`Waiting for missing details falls from ${stage.currentWaitMinutes} to ${stage.proposedWaitMinutes} minutes. `,
      element("b", `That always ${change > 0 ? "saves" : "adds"} ${Math.abs(change)} minutes.`));
  }
  const tickets = element("div");
  tickets.append(element("h5", "Clearer tickets"), scope);
  const review = element("div");
  const reviewChange = element("b");
  const reviewWait = element("p", `The current wait is ${currentWait} minutes. `);
  reviewWait.append(reviewChange);
  review.append(element("h5", "Review queue"), reviewWait);
  explanation.append(tickets, review);

  const breakdown = valueStreamBreakdown(fixture, maximum.current);
  const exercise = element("div", undefined, "value-stream-exercise");
  exercise.append(playgroundPair(controls, result.panel), explanation, breakdown.details);
  const note = element("p", undefined, "mini");
  note.append(element("strong", "What else would you check? "), "In the fictional trial, one label out of six needed reissuing in each group. If reviews happen more often, track whether the extra interruptions create delays elsewhere.");
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(intro, exercise, note, status);

  function render(announce = false) {
    const waitMinutes = Number(input.value);
    const scenario = simulate(fixture, {waitMinutes});
    const {savings} = scenario;
    value.replaceChildren(element("b", waitMinutes), " min");
    input.setAttribute("aria-valuetext", `${waitMinutes} minutes`);
    presets.sync();
    renderValueStreamRun(current, scenario.current, scale);
    renderValueStreamRun(proposed, scenario.proposed, scale);
    breakdown.update(scenario.proposed);
    result.panel.dataset.state = savings > 0 ? "early" : savings < 0 ? "late" : "even";
    result.outcome.textContent = savings > 0 ? `${savings} min saved` :
      savings < 0 ? `${-savings} min longer` : "Same delivery time";
    const delta = currentWait - waitMinutes;
    reviewChange.classList.toggle("value-stream-cost", delta < 0);
    reviewChange.textContent = delta > 0 ? `The shorter queue saves another ${delta} minutes.` :
      delta < 0 ? `The longer queue adds ${-delta} minutes.` : "The review wait stays the same.";
    if (announce) status.textContent = `Review wait ${waitMinutes} minutes. Proposed delivery takes ${scenario.proposed.leadMinutes} minutes. ${result.outcome.textContent}.`;
  }
  input.addEventListener("input", () => render());
  input.addEventListener("change", () => render(true));
  render();
}
