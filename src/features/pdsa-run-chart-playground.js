const pdsaSvgNamespace = "http://www.w3.org/2000/svg";
const pdsaNumber = new Intl.NumberFormat("en", {maximumFractionDigits: 1});

function pdsaPercent(rate) {
  return `${pdsaNumber.format(rate)}%`;
}

function pdsaSvg(tag, attributes = {}, text) {
  const node = document.createElementNS(pdsaSvgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function pdsaShiftText(scenario, interventionDay) {
  if (!scenario.shift) return "No shift in the days shown.";
  const end = scenario.shift.endDay - interventionDay + 1;
  const direction = scenario.shift.direction === "below" ? "Below" : "Above";
  return `${direction}-median shift by follow-up day ${end}.`;
}

function pdsaDrawSeries(name, label, observations, x, y, shape, precedingPoint) {
  const group = pdsaSvg("g", {"data-pdsa-series": name, class: `pdsa-series pdsa-series-${shape}`});
  const linePoints = precedingPoint ? [precedingPoint, ...observations] : observations;
  if (linePoints.length > 1) {
    const points = linePoints.map(point => `${x(point.day)},${y(point.rate)}`).join(" ");
    group.append(pdsaSvg("polyline", {class: "pdsa-trace", points}));
  }
  for (const {day, reviewed, reworked, rate} of observations) {
    const cx = x(day);
    const cy = y(rate);
    const attributes = {"data-pdsa-point": "", "data-day": day, "data-rate": rate};
    const mark = shape === "dashed"
      ? pdsaSvg("rect", {...attributes, x: cx - 3.5, y: cy - 3.5, width: 7, height: 7})
      : pdsaSvg("circle", {...attributes, cx, cy, r: shape === "solid" ? 2.7 : 2.2});
    mark.append(pdsaSvg("title", {}, `Day ${day}, ${label}. ${reworked} of ${reviewed} reworked (${pdsaPercent(rate)}).`));
    group.append(mark);
  }
  return group;
}

function pdsaDrawChart(chart, caseId, result, width, yLimit, yStep) {
  const height = width < 420 ? 224 : 270;
  const left = 38;
  const right = width - 12;
  const top = 31;
  const bottom = height - 28;
  const x = day => left + (day - 1) / (result.totalDays - 1) * (right - left);
  const y = rate => bottom - rate / yLimit * (bottom - top);
  chart.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const title = pdsaSvg("title", {id: `${caseId}-chart-title`}, "Run chart of daily rework rates");
  const description = [
    `The common baseline median is ${pdsaPercent(result.baselineMedian)}.`,
    `The checklist begins on workday ${result.interventionDay}.`,
    ...result.scenarios.map(scenario => `${scenario.label}. ${pdsaShiftText(scenario, result.interventionDay)}`),
    "Exact counts are available under Daily rework counts.",
  ].join(" ");
  const desc = pdsaSvg("desc", {id: `${caseId}-chart-description`}, description);
  const grid = pdsaSvg("g", {class: "pdsa-grid"});
  for (let rate = 0; rate <= yLimit; rate += yStep) {
    const row = y(rate);
    grid.append(
      pdsaSvg("line", {x1: left, x2: right, y1: row, y2: row}),
      pdsaSvg("text", {x: left - 7, y: row + 4, "text-anchor": "end"}, `${rate}%`),
    );
  }
  const days = new Set([1, result.interventionDay, result.totalDays]);
  if (width >= 420) {
    days.add(Math.floor(result.interventionDay / 2));
    days.add(Math.floor((result.interventionDay + result.totalDays) / 2));
  }
  for (const day of days) {
    grid.append(pdsaSvg("text", {x: x(day), y: bottom + 19, "text-anchor": "middle"}, day));
  }

  const medianY = y(result.baselineMedian);
  const median = pdsaSvg("line", {
    class: "pdsa-median", "data-pdsa-median": result.baselineMedian,
    x1: left, x2: right, y1: medianY, y2: medianY,
  });
  const boundary = x(result.interventionDay);
  const labelFitsRight = right - boundary >= 89;
  const intervention = pdsaSvg("line", {
    class: "pdsa-intervention", "data-pdsa-intervention": result.interventionDay,
    x1: boundary, x2: boundary, y1: top - 7, y2: bottom,
  });
  const annotation = pdsaSvg("text", {
    class: "pdsa-annotation", x: boundary + (labelFitsRight ? 5 : -5), y: 15,
    "text-anchor": labelFitsRight ? "start" : "end",
  }, "Checklist starts");

  const common = pdsaDrawSeries("baseline", "Baseline", result.baseline, x, y, "baseline");
  const traces = result.scenarios.map((scenario, index) => pdsaDrawSeries(
    scenario.id, scenario.label, scenario.observations, x, y,
    index % 2 === 0 ? "dashed" : "solid", result.baseline.at(-1),
  ));
  chart.replaceChildren(title, desc, grid, median, intervention, annotation, common, ...traces);
}

function pdsaCreateObservationTable() {
  const details = element("details", undefined, "pdsa-observations");
  const table = element("table");
  const header = table.createTHead().insertRow();
  for (const label of ["Day", "Pattern", "Reworked"]) {
    const cell = element("th", label);
    cell.scope = "col";
    header.append(cell);
  }
  const rows = table.createTBody();
  details.append(element("summary", "Daily rework counts"), table);
  return {details, rows};
}

function pdsaUpdateObservationTable(rows, result) {
  function makeRow(id, label, {day, reviewed, reworked, rate}) {
    const row = element("tr");
    row.dataset.pdsaObservation = id;
    row.dataset.day = day;
    row.dataset.reviewed = reviewed;
    row.dataset.reworked = reworked;
    row.dataset.rate = rate;
    const date = element("th", day);
    date.scope = "row";
    row.append(date, element("td", label), element("td", `${reworked} of ${reviewed} (${pdsaPercent(rate)})`));
    return row;
  }

  const baseline = result.baseline.map(point => makeRow("baseline", "Baseline", point));
  const followUp = result.scenarios.flatMap(scenario => scenario.observations.map(point => ({scenario, point})));
  followUp.sort((left, right) => left.point.day - right.point.day);
  rows.replaceChildren(...baseline, ...followUp.map(({scenario, point}) => makeRow(scenario.id, scenario.label, point)));
}

function pdsaCreateReadout(scenario, index) {
  const card = element("div", undefined, `case-playground-run pdsa-readout pdsa-series-${index % 2 === 0 ? "dashed" : "solid"}`);
  card.dataset.pdsaScenario = scenario.id;
  const longest = element("dd");
  const summary = element("dl", undefined, "pdsa-run-length");
  summary.append(element("dt", "Longest run below the median"), longest);
  const shift = element("p", undefined, "pdsa-shift");
  card.append(element("h5", scenario.label), summary, shift);
  return {card, longest, shift};
}

function mountPdsaRunChartPlayground(slot, record, simulate) {
  const {fixture, preset, controls} = record;
  slot.classList.add("pdsa-playground");
  const intro = playgroundIntro(slot, record, "PDSA · Simulated checklist trial", "Does the drop in rework last?",
    "Start with one day after the checklist was introduced. Reveal more days to see when the two patterns tell different stories.");

  const fields = element("div", undefined, "case-playground-controls pdsa-controls");
  const control = element("input");
  control.type = "range";
  control.id = `${record.id}-follow-up-days`;
  control.name = "followUpDays";
  const {label, min, max} = controls.followUpDays;
  control.min = min;
  control.max = max;
  control.value = preset.followUpDays;
  const dayCount = element("span", undefined, "pdsa-day-count");
  const complete = simulate(fixture, {followUpDays: max});
  const shift = complete.scenarios.find(row => row.shift)?.shift;
  const shiftDay = shift ? shift.endDay - complete.interventionDay + 1 : null;
  const choices = [["Reset", preset.followUpDays], ["First day", min]];
  if (shiftDay && shiftDay > min + 1) choices.push(["Day before", shiftDay - 1], ["First shift", shiftDay]);
  const presets = playgroundPresets([control], choices.map(([name, day]) => [name, `Day ${day}`, day]),
    reset => render(reset ? "View reset." : "Follow-up updated."), "Reset view");
  presets.reset.classList.add("pdsa-reset");
  fields.append(playgroundRange(control, label, dayCount), presets.group);
  const summary = playgroundResult("Evidence of a shift");

  const figure = element("figure", undefined, "pdsa-figure");
  const legend = element("ul", undefined, "pdsa-legend");
  legend.setAttribute("role", "list");
  const medianLabel = element("li", undefined, "pdsa-key-median");
  const scenarios = fixture.scenarios.map((scenario, index) => (
    element("li", scenario.label, index % 2 === 0 ? "pdsa-series-dashed" : "pdsa-series-solid")
  ));
  legend.append(element("li", "Baseline", "pdsa-series-baseline"), medianLabel, ...scenarios);
  const chart = pdsaSvg("svg", {
    class: "pdsa-chart", role: "img", focusable: "false",
    "aria-labelledby": `${record.id}-chart-title ${record.id}-chart-description`,
  });
  figure.append(element("figcaption", "Reworked requests by workday"), legend, chart);

  const readouts = fixture.scenarios.map(pdsaCreateReadout);
  const comparison = element("div", undefined, "case-playground-comparison");
  comparison.append(...readouts.map(view => view.card));
  const explanation = element("p", `The shift check counts ${fixture.shiftLength} consecutive points on one side of the frozen median. Points on the median are skipped.`, "mini");
  const {details, rows} = pdsaCreateObservationTable();
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(intro, playgroundPair(fields, summary.panel), figure, comparison, explanation, details, status);

  const observations = [...fixture.baseline, ...fixture.scenarios.flatMap(scenario => scenario.observations)];
  const highest = Math.max(...observations.map(point => point.reworked / point.reviewed * 100));
  const yStep = highest <= 15 ? 5 : highest <= 40 ? 10 : 20;
  const yLimit = Math.max(2 * yStep, Math.ceil(highest / yStep) * yStep);
  let result;
  let drawnWidth = 0;

  function redraw() {
    const width = Math.max(160, chart.clientWidth || 600);
    if (width === drawnWidth) return;
    drawnWidth = width;
    pdsaDrawChart(chart, record.id, result, width, yLimit, yStep);
  }

  function render(announcement) {
    const followUpDays = Number(control.value);
    result = simulate(fixture, {followUpDays});
    presets.sync();
    const signals = result.scenarios.filter(row => row.shift);
    const longest = Math.max(...result.scenarios.map(row => row.longestBelow));
    summary.outcome.textContent = signals.length ? `${signals.length} of ${result.scenarios.length} patterns` : "No shift yet";
    summary.note.textContent = signals.length
      ? signals.map(row => `${row.label}. ${pdsaShiftText(row, result.interventionDay)}`).join(" ")
      : `The longest run below the baseline median has ${playgroundQuantity(longest, "point")}. A shift takes ${fixture.shiftLength}.`;
    dayCount.textContent = `${followUpDays} of ${max}`;
    const daysText = `${followUpDays} follow-up ${followUpDays === 1 ? "day" : "days"}`;
    control.setAttribute("aria-valuetext", `${daysText} shown`);
    medianLabel.textContent = `Baseline median ${pdsaPercent(result.baselineMedian)}`;
    for (const [index, scenario] of result.scenarios.entries()) {
      const view = readouts[index];
      view.longest.dataset.pdsaLongestBelow = scenario.longestBelow;
      view.longest.textContent = `${scenario.longestBelow} ${scenario.longestBelow === 1 ? "point" : "points"}`;
      view.shift.dataset.pdsaShift = scenario.shift?.direction ?? "";
      if (scenario.shift) view.shift.dataset.endDay = scenario.shift.endDay;
      else delete view.shift.dataset.endDay;
      view.shift.textContent = pdsaShiftText(scenario, result.interventionDay);
    }
    pdsaUpdateObservationTable(rows, result);
    drawnWidth = 0;
    redraw();
    if (announcement) {
      const signals = result.scenarios.map(scenario => `${scenario.label}. ${pdsaShiftText(scenario, result.interventionDay)}`);
      status.textContent = [announcement, `Showing ${daysText}.`, ...signals].join(" ");
    }
  }

  control.addEventListener("input", () => render());
  control.addEventListener("change", () => render("Follow-up updated."));
  render();
  new ResizeObserver(redraw).observe(chart);
}
