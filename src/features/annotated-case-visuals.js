function appendLoanFields(sheet, fields, showGuidance) {
  const list = element("dl", undefined, "case-visual-fields");
  for (const {label, example, guidance} of fields) {
    const row = element("div");
    const value = element("dd");
    const entry = element("span", showGuidance ? example : "Blank field", "case-visual-mock-input");
    value.append(entry);
    if (showGuidance) value.append(element("span", guidance, "case-visual-field-note"));
    row.append(element("dt", label), value);
    list.append(row);
  }
  sheet.append(list);
}

function makeLoanGuide(fields, score, total, integrated) {
  const guide = element("section", undefined, "case-visual-loan-guide");
  guide.dataset.visualVersion = integrated ? "after" : "before";
  const top = element("header", undefined, "case-visual-guide-header");
  const title = integrated ? "After · One-page guide" : "Before · Two-page guide";
  const scoreNote = element("p", undefined, "case-visual-guide-score");
  scoreNote.append(element("strong", `${score} of ${total}`), " correct");
  top.append(element("h6", title), scoreNote);

  const sheet = element("div", undefined, "case-visual-loan-sheet");
  sheet.append(element("p", integrated ? "Worked loan entry" : "Blank loan entry", "case-visual-sheet-heading"));
  appendLoanFields(sheet, fields, integrated);
  guide.append(top, sheet);

  if (!integrated) {
    const rules = element("div", undefined, "case-visual-loan-sheet case-visual-rules-sheet");
    const list = element("dl", undefined, "case-visual-rules");
    for (const {label, guidance} of fields) {
      const row = element("div");
      row.append(element("dt", label), element("dd", guidance));
      list.append(row);
    }
    rules.append(element("p", "Separate rules page", "case-visual-sheet-heading"), list);
    guide.append(rules);
  }
  return guide;
}

function renderCaseFormComparison(figure, {scenario, fields, scores}) {
  const examples = element("div", undefined, "case-visual-loan-comparison");
  examples.append(
    makeLoanGuide(fields, scores.before, scores.total, false),
    makeLoanGuide(fields, scores.after, scores.total, true),
  );
  figure.append(element("p", scenario, "case-visual-scenario"), examples);
}

function makeIntakeRate({label, returns, total}, kind) {
  const rate = Math.round(1000 * returns / total) / 10;
  const row = element("div", undefined, "case-visual-rate");
  row.dataset.visualRate = kind;
  const numerator = element("p", undefined, "case-visual-rate-value");
  numerator.append(element("strong", `${returns} of ${total}`), ` returned · ${rate}%`);
  row.append(element("p", label, "case-visual-rate-label"), numerator);
  if (kind !== "pooled") {
    const meter = element("div", undefined, "case-visual-rate-meter");
    const fill = element("span");
    fill.style.width = `${rate}%`;
    meter.setAttribute("aria-hidden", "true");
    meter.append(fill);
    row.append(meter);
  }
  return row;
}

function renderCaseIntakeBreakdown(figure, {routes, staleReturns, pilot, threshold}) {
  const pooled = {
    label: "All listings before the change",
    returns: routes.reduce((sum, route) => sum + route.returns, 0),
    total: routes.reduce((sum, route) => sum + route.total, 0),
  };
  const breakdown = element("section", undefined, "case-visual-intake-breakdown");
  const comparison = element("div", undefined, "case-visual-intake-routes");
  const archive = makeIntakeRate(routes[0], "archive");
  const finding = element("p", undefined, "case-visual-intake-finding");
  finding.append(element("strong", `${staleReturns} of the ${routes[0].returns} returns`), " involved an old date or room number. Replaying a copied listing showed where those details came from.");
  archive.append(finding);
  comparison.append(archive, makeIntakeRate(routes[1], "current"));
  breakdown.append(element("h6", "Split the baseline by intake route"), comparison);

  const trial = element("section", undefined, "case-visual-intake-trial");
  const pilotRate = makeIntakeRate(pilot, "pilot");
  pilotRate.append(element("p", "Start with blank date and room fields so current details must be entered.", "case-visual-intake-change"));
  const followup = element("div", undefined, "case-visual-intake-control");
  followup.append(
    element("p", "Response rule", "case-visual-rate-label"),
    element("strong", `More than ${threshold.returns} in a batch of ${threshold.total}`),
    element("p", "Inspect the briefs and group the returns by source."),
  );
  trial.append(element("h6", "Change the intake and check the next batch"), pilotRate, followup);
  figure.append(makeIntakeRate(pooled, "pooled"), breakdown, trial);
}

function renderCaseEvidenceMap(figure, {notes, recommendation, check}) {
  const evidence = element("ul", undefined, "case-visual-evidence-notes");
  evidence.setAttribute("role", "list");
  for (const {id, label, role, text} of notes) {
    const item = element("li");
    const note = element("div", undefined, "case-visual-evidence-note");
    const source = element("p", undefined, "case-visual-note-source");
    source.append(element("span", id, "case-visual-note-id"), element("strong", label));
    note.append(source, element("p", text));
    item.append(note, element("p", role, "case-visual-evidence-role"));
    evidence.append(item);
  }

  const decision = element("section", undefined, "case-visual-evidence-decision");
  const followup = element("p", undefined, "case-visual-evidence-check");
  followup.append(element("strong", "Next check"), check);
  decision.append(element("h6", "Pilot decision"), element("p", recommendation), followup);
  figure.append(evidence, decision);
}

function mountAnnotatedCaseVisual(slot, record) {
  const render = {
    "form-comparison": renderCaseFormComparison,
    "intake-breakdown": renderCaseIntakeBreakdown,
    "evidence-map": renderCaseEvidenceMap,
  }[record.visual.type];
  if (!render) return;

  slot.classList.add("case-visual");
  slot.dataset.visualType = record.visual.type;
  const title = element("h5", record.visual.title, "case-visual-title");
  title.id = `${slot.id}-title`;
  slot.setAttribute("aria-labelledby", title.id);
  const figure = element("figure", undefined, "case-visual-figure");
  render(figure, record.visual);
  figure.append(element("figcaption", record.visual.caption, "case-visual-caption"));
  slot.append(title, figure);
}
