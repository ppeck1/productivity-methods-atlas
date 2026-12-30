// The eight playgrounds share an illustrated question and the same control and result layout.
function playgroundIllustration(model) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 196 136");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "case-playground-art");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  function draw(d, fill = "none", offset = 0) {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", fill);
    if (offset) path.setAttribute("transform", `translate(${offset} 0)`);
    svg.append(path);
    return path;
  }
  const paper = "var(--surface)";
  const mint = "var(--pine-mist)";
  draw("M71 57a53 53 0 1 0 106 0a53 53 0 1 0-106 0", "#efd8ab").setAttribute("stroke", "none");
  draw("M10 122h177M28 129h78m6 0h9m9 0h32");
  switch (model) {
    case "value-stream":
      draw("M21 113h147v9H21zM27 106h135v7H27z", "var(--paper)");
      draw("M22 51v-8l72-32 73 32v8H22Z", paper);
      draw("M40 43l54-24 55 24H40ZM27 51h135v8H27z", mint);
      draw("M89 34a5 5 0 1 0 10 0a5 5 0 1 0-10 0", paper);
      for (const x of [0, 35, 70, 105]) {
        draw("M32 59h20v5h-3v37h3v5H32v-5h3V64h-3zM35 64h14m-14 37h14M41 69v28", paper, x);
      }
      draw("M58 81h3m-3 6h3m67-6h3m-3 6h3");
      break;
    case "kanban-flow":
      draw("M49 105v17m98-17v17M23 25h150v80H23z", paper);
      draw("M23 43h150M73 25v80m50-80v80M32 34h19m30 0h25m26 0h16");
      draw("M32 52h32v15H32zM32 75h32v15H32zM82 52h32v15H82zM132 52h32v15h-32Z", mint);
      draw("M40 59h12m-12 23h15m35-23h13m39 0 4 4 8-8");
      break;
    case "time-blocking":
      draw("M38 70a52 52 0 1 0 104 0a52 52 0 1 0-104 0", paper);
      draw("M90 29a41 41 0 0 1 41 41H90Z", mint);
      draw("M90 29v6m41 35h-6M90 111v-6M49 70h6m14-22 21 22 19 10");
      draw("M115 84h60v38h-60zM115 84l30 22 30-22", paper);
      break;
    case "pdsa-run-chart":
      draw("M40 122h108m-54 0v-19M24 22h142v81H24z", paper);
      draw("M36 34v56h118M36 62h118", mint).setAttribute("stroke-dasharray", "4 5");
      draw("M37 55l15 13 15-26 17 19 15 15 18-7 17 9 18-6");
      draw("M91 20v84M102 30h48m-48 7h25");
      break;
    case "state-capacity":
      draw("M33 21h90l16 16v85H33zM123 21v16h16", paper);
      draw("M48 44h40m-40 9h62m-62 15h66m-66 9h55m-55 9h62M48 104h27");
      draw("M94 61h69v61H94z", mint);
      draw("M105 76h36m-36 10h46m-46 10h28m3 13 4 4 12-12");
      break;
    case "authority-routing":
      draw("M91 122V14h11v108z", paper);
      draw("M36 26h117l18 15-18 15H36z", mint);
      draw("M153 68H40L22 83l18 15h113z", paper);
      draw("M56 41h20m7 0h49M56 83h45m8 0h14M66 122l5-10 6 10m49 0-2-8-5 8");
      break;
    case "eisenhower-smart":
      draw("M37 18h114v104H37z", paper);
      draw("M47 39h94v73H47zM94 39v73m-47-37h94");
      draw("M47 39h47v36H47zM71 12h46v14H71z", mint);
      draw("M59 56l7 8 15-15m27 9h20m-66 34h17m31-6 14 14m-14 0 14-14");
      break;
    case "cynefin-ooda":
      draw("M25 36h104v86H25zM36 54h82m-82 11h48m-48 11h43M36 104h34", paper);
      draw("M81 19h91v76h-48l-23 19V95H81z", mint);
      draw("M112 44c0-19 30-19 30 0 0 12-15 11-15 22m0 10v2");
      break;
  }
  return svg;
}

function playgroundIntro(slot, record, eyebrow, question, description) {
  slot.classList.add("case-playground");
  const intro = element("div", undefined, "case-playground-intro");
  const copy = element("div");
  const heading = element("h4", question);
  heading.id = `${record.id}-playground-heading`;
  slot.setAttribute("aria-labelledby", heading.id);
  const hint = element("p", description, "case-playground-assumptions");
  hint.id = `${record.id}-playground-hint`;
  copy.append(element("p", eyebrow, "case-playground-eyebrow"), heading, hint);
  intro.append(copy, playgroundIllustration(record.model));
  return intro;
}

function playgroundResult(label) {
  const panel = element("div", undefined, "case-playground-result");
  const outcome = element("p", undefined, "case-playground-outcome");
  const note = element("p", undefined, "case-playground-note");
  panel.append(element("h5", label, "case-playground-eyebrow"), outcome, note);
  return {panel, outcome, note};
}

function playgroundPair(controls, panel) {
  const pair = element("div", undefined, "case-playground-pair");
  pair.append(controls, panel);
  return pair;
}

function playgroundRange(input, label, count) {
  const field = element("div", undefined, "field");
  const row = element("div", undefined, "case-playground-range");
  const caption = element("label", label);
  caption.htmlFor = input.id;
  count.setAttribute("aria-hidden", "true");
  row.append(caption, count);
  const ends = element("div", undefined, "case-playground-ends");
  ends.setAttribute("aria-hidden", "true");
  const unit = input.name === "followUpDays" ? "" : " min";
  ends.append(element("span", input.min + unit), element("span", input.max + unit));
  field.append(row, input, ends);
  return field;
}

// The first choice always restores the authored preset. Keep the selected state
// in sync when a person changes a field directly or uses a shortcut.
function playgroundPresets(inputs, choices, render, resetName = "Reset scenario") {
  const group = element("div", undefined, "case-playground-presets");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Try a scenario");
  const buttons = choices.map(([label, detail, ...values], index) => {
    const button = element("button", label);
    button.type = "button";
    button.append(element("span", detail));
    if (index === 0) {
      button.classList.add("case-playground-reset");
      button.setAttribute("aria-label", resetName);
    }
    button.addEventListener("click", () => {
      inputs.forEach((input, i) => { input.value = String(values[i]); });
      render(index === 0);
    });
    group.append(button);
    return {button, values};
  });
  function sync() {
    for (const {button, values} of buttons) {
      const selected = inputs.every((input, i) => input.value === String(values[i]));
      button.setAttribute("aria-pressed", String(selected));
    }
    const [input] = inputs;
    if (input.type === "range") {
      const fraction = (input.value - input.min) / (input.max - input.min || 1);
      input.style.setProperty("--fill", `${100 * fraction}%`);
    }
  }
  return {group, reset: buttons[0].button, sync};
}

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
  const intro = playgroundIntro(slot, record, "Kanban · Fictional design team", "Can the team finish more requests?",
    `${playgroundQuantity(fixture.arrivalsPerDay, "request")} arrive each day for ${playgroundQuantity(fixture.arrivalDays, "workday")}. Try limiting active work, then add a review slot.`);
  const assumptions = element("p", `Each day the team starts up to ${playgroundQuantity(fixture.draftCapacity, "draft")} before reviews free up space. Reviewers take the oldest drafts first, starting the day after drafting.`, "mini");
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
  const presets = playgroundPresets([wipLimit, reviewCapacity], [
    ["Reset", `Limit ${preset.wipLimit}`, preset.wipLimit, preset.reviewCapacity],
    ["Baseline", `Limit ${baseline.wipLimit}`, baseline.wipLimit, baseline.reviewCapacity],
    ["One at a time", "Limit 1", controls.wipLimit.min, preset.reviewCapacity],
    ["Extra review", `Limit ${preset.wipLimit}`, preset.wipLimit, controls.reviewCapacity.max],
  ], reset => updateScenario(reset ? "Scenario reset." : "Scenario updated."));
  fields.append(presets.group);
  const review = playgroundResult(`After ${playgroundQuantity(fixture.days, "workday")}`);

  const comparison = element("div", undefined, "case-playground-comparison");
  const baselineView = createPlaygroundRun("baseline", "Baseline");
  const scenarioView = createPlaygroundRun("scenario", "Your scenario");
  comparison.append(baselineView.run, scenarioView.run);
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(intro, playgroundPair(fields, review.panel), comparison, assumptions, status);

  function updateScenario(announcement = "Scenario updated.") {
    const settings = {wipLimit: Number(wipLimit.value), reviewCapacity: Number(reviewCapacity.value)};
    const result = simulate(fixture, settings);
    presets.sync();
    const count = fixture.arrivalDays * fixture.arrivalsPerDay;
    const change = result.finished - baselineResult.finished;
    review.outcome.textContent = `${result.finished} of ${count} finished`;
    review.note.textContent = (change === 0 ? "The team finishes as many requests as before." :
      `The team finishes ${Math.abs(change)} ${change > 0 ? "more" : "fewer"} than before.`) +
      ` ${result.inProgress} in progress, ${result.waiting} waiting to start.`;
    renderPlaygroundRun(scenarioView, settings, result);
    if (announcement) {
      status.textContent = `${announcement} ${result.finished} finished, ${result.inProgress} in progress, ${result.waiting} waiting to start. ` +
        `Median time among finished requests. Start to finish ${scenarioView.cycle.textContent}. Arrival to finish ${scenarioView.lead.textContent}.`;
    }
  }

  wipLimit.addEventListener("change", () => updateScenario());
  reviewCapacity.addEventListener("change", () => updateScenario());
  renderPlaygroundRun(baselineView, baseline, baselineResult);
  updateScenario("");
}
