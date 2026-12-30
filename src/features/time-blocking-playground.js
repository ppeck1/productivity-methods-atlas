const timeBlockingPhases = {
  focus: "Focus",
  reply: "Replying",
  resumption: "Refocusing",
  arrival: "Request arrival",
};

const timeBlockingMetrics = [
  ["focusMinutes", "Focus time"],
  ["medianResponseDelay", "Median reply delay"],
  ["maxResponseDelay", "Longest reply delay"],
];

function timeBlockingMinutes(minutes) {
  return `${minutes} min`;
}

function createTimeBlockingControl(caseId, name, label, options, value) {
  const field = element("div", undefined, "field");
  const select = element("select", undefined, "select");
  select.name = name;
  select.id = `${caseId}-playground-${name}`;
  const caption = element("label", label);
  caption.htmlFor = select.id;
  for (const [key, text] of options) {
    const option = element("option", text);
    option.value = String(key);
    select.append(option);
  }
  select.value = String(value);
  field.append(caption, select);
  return {field, select};
}

function createTimeBlockingPolicy(key, label) {
  const row = element("div", undefined, "time-blocking-policy");
  row.dataset.timePolicy = key;
  const header = element("div", undefined, "time-blocking-policy-header");
  const replies = element("p", undefined, "mini");
  header.append(element("h5", label), replies);
  const track = element("div", undefined, "time-blocking-track");
  track.setAttribute("aria-hidden", "true");
  const metrics = element("dl", undefined, "time-blocking-metrics");
  const readouts = {};
  for (const [metric, caption] of timeBlockingMetrics) {
    const item = element("div");
    const value = element("dd");
    value.dataset.timeMetric = metric;
    readouts[metric] = value;
    item.append(element("dt", caption), value);
    metrics.append(item);
  }
  row.append(header, track, metrics);
  return {row, track, replies, readouts};
}

function createTimeBlockingComparison(fixture, immediateView, batchedView) {
  const figure = element("figure", undefined, "time-blocking-comparison");
  const caption = element("figcaption", "Minutes since the block began");
  const legend = element("ul", undefined, "time-blocking-legend");
  legend.setAttribute("role", "list");
  for (const [key, label] of Object.entries(timeBlockingPhases)) {
    const item = element("li", label);
    item.dataset.timePhase = key;
    legend.append(item);
  }
  const axis = element("div", undefined, "time-blocking-axis");
  axis.setAttribute("aria-hidden", "true");
  const ticks = new Set([0, .25, .5, .75, 1].map(fraction => Math.round(fixture.minutes * fraction)));
  for (const minute of ticks) {
    const label = element("span", minute);
    label.dataset.tick = minute === 0 ? "first" : minute === fixture.minutes ? "last" : "middle";
    label.style.left = `${minute / fixture.minutes * 100}%`;
    axis.append(label);
  }
  const arrivals = element("div", undefined, "time-blocking-arrivals");
  arrivals.setAttribute("aria-hidden", "true");
  for (const minute of fixture.arrivals) {
    const marker = element("span");
    marker.style.left = `${minute / fixture.minutes * 100}%`;
    marker.title = `Request at minute ${minute}`;
    arrivals.append(marker);
  }
  figure.append(caption, legend, axis, arrivals, immediateView.row, batchedView.row);
  return figure;
}

function createTimeBlockingDetails() {
  const details = element("details", undefined, "time-blocking-delays");
  const table = element("table");
  table.append(element("caption", "Response delay from request arrival to completed reply"));
  const headings = table.createTHead().insertRow();
  for (const label of ["Arrival minute", "Reply right away", "Batch replies"]) {
    const cell = element("th", label);
    cell.scope = "col";
    headings.append(cell);
  }
  const rows = table.createTBody();
  details.append(element("summary", "Response delay by request"), table);
  return {details, rows};
}

function renderTimeBlockingPolicy(view, result, windowMinutes) {
  const segments = result.segments.map(({type, start, end}) => {
    const segment = element("span");
    segment.dataset.timeSegment = type;
    segment.dataset.start = start;
    segment.dataset.end = end;
    segment.style.left = `${start / windowMinutes * 100}%`;
    segment.style.width = `${(end - start) / windowMinutes * 100}%`;
    segment.title = `${timeBlockingPhases[type]} from minute ${start} to ${end}`;
    return segment;
  });
  view.track.replaceChildren(...segments);
  view.replies.textContent = `${result.answered} of ${result.answered + result.pending} replied within the block`;
  for (const [metric, value] of Object.entries(view.readouts)) {
    value.textContent = result[metric] === null ? "Unavailable" : timeBlockingMinutes(result[metric]);
  }
}

function renderTimeBlockingDetails(rows, immediate, batched) {
  const requests = immediate.responses.map((response, index) => {
    const row = element("tr");
    const arrival = element("th", response.arrival);
    arrival.scope = "row";
    row.append(arrival);
    for (const delay of [response.delay, batched.responses[index].delay]) {
      row.append(element("td", delay === null ? "Pending at end" : timeBlockingMinutes(delay)));
    }
    return row;
  });
  if (!requests.length) {
    const row = element("tr");
    const cell = element("td", "No requests during this block.");
    cell.colSpan = 3;
    row.append(cell);
    requests.push(row);
  }
  rows.replaceChildren(...requests);
}

function mountTimeBlockingPlayground(slot, record, simulate) {
  const {fixture, preset, controls} = record;
  slot.classList.add("time-blocking-playground");
  const intro = playgroundIntro(slot, record, "Time blocking · Simulated inbox", "Can you protect focus and reply on time?",
    `You have ${fixture.minutes} minutes to write and ${fixture.arrivals.length} messages to answer. Each reply takes ${fixture.replyMinutes} minutes. Try to answer every message within 30 minutes.`);

  const fields = element("div", undefined, "case-playground-controls time-blocking-controls");
  const refocusOptions = [];
  for (let minute = controls.resumptionMinutes.min; minute <= controls.resumptionMinutes.max; minute += 1) {
    refocusOptions.push([minute, timeBlockingMinutes(minute)]);
  }
  const refocus = createTimeBlockingControl(
    record.id, "resumptionMinutes", controls.resumptionMinutes.label, refocusOptions, preset.resumptionMinutes,
  );
  const windowOptions = fixture.schedules.map(schedule => [
    schedule.id, `${schedule.label} · min ${schedule.starts.join(", ")}`,
  ]);
  const schedule = createTimeBlockingControl(record.id, "scheduleId", "Batch reply windows", windowOptions, preset.scheduleId);
  const presets = playgroundPresets([refocus.select, schedule.select], [
    ["Reset", fixture.schedules.find(row => row.id === preset.scheduleId).label, preset.resumptionMinutes, preset.scheduleId],
    ...fixture.schedules.filter(row => row.id !== preset.scheduleId).map(row =>
      [row.label, `${preset.resumptionMinutes} min refocus`, preset.resumptionMinutes, row.id]),
    ["Fast refocus", `${controls.resumptionMinutes.min} min`, controls.resumptionMinutes.min, preset.scheduleId],
  ], reset => render(reset ? "Scenario reset." : "Scenario updated."));
  presets.reset.classList.add("time-blocking-reset");
  fields.append(refocus.field, schedule.field, presets.group);
  const summary = playgroundResult("Batching compared with immediate replies");

  const immediateView = createTimeBlockingPolicy("immediate", "Reply right away");
  const batchedView = createTimeBlockingPolicy("batched", "Batch replies");
  const comparison = createTimeBlockingComparison(fixture, immediateView, batchedView);
  const delayNote = element("p", "You refocus after each immediate reply or once after each batch. A batch includes messages waiting when its window opens. Delays run from arrival to a completed reply within this block.", "mini");
  const {details, rows} = createTimeBlockingDetails();
  const status = element("p", undefined, "case-playground-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  slot.append(intro, playgroundPair(fields, summary.panel), comparison, delayNote, details, status);

  function render(announcement) {
    const selected = {resumptionMinutes: Number(refocus.select.value), scheduleId: schedule.select.value};
    const {immediate, batched} = simulate(fixture, selected);
    presets.sync();
    const difference = batched.focusMinutes - immediate.focusMinutes;
    summary.outcome.textContent = difference === 0 ? "Same focus time" :
      `${Math.abs(difference)} min ${difference > 0 ? "more" : "less"} focus`;
    const onTime = batched.responses.filter(({delay}) => delay !== null && delay <= 30).length;
    const longest = batched.maxResponseDelay === null ? "" : ` The longest took ${batched.maxResponseDelay} minutes.`;
    summary.note.textContent = `${onTime} of ${fixture.arrivals.length} batched replies met the 30-minute target.` + longest;
    renderTimeBlockingPolicy(immediateView, immediate, fixture.minutes);
    renderTimeBlockingPolicy(batchedView, batched, fixture.minutes);
    renderTimeBlockingDetails(rows, immediate, batched);
    if (announcement) {
      const describe = result => {
        const focus = `${timeBlockingMinutes(result.focusMinutes)} of focus`;
        return result.medianResponseDelay === null
          ? `${focus} with no completed replies`
          : `${focus} and a median reply delay of ${timeBlockingMinutes(result.medianResponseDelay)}`;
      };
      status.textContent = `${announcement} Replying right away gives ${describe(immediate)}. Batching gives ${describe(batched)}. ${summary.note.textContent}`;
    }
  }

  for (const control of [refocus.select, schedule.select]) {
    control.addEventListener("change", () => render("Scenario updated."));
  }
  render();
}
