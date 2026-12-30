// Practice sessions live only in the mounted controls. The example scores
// and counts belong to the case, never to the visitor's attempt.
function visualExerciseAction(label, action) {
  const button = element("button", label, "btn");
  button.type = "button";
  button.addEventListener("click", action);
  return button;
}

function makeVisualExercise(heading, caption) {
  const panel = element("div", undefined, "visual-exercise");
  const controls = element("div", undefined, "visual-exercise-controls");
  controls.append(element("h6", heading));
  const result = element("div", undefined, "visual-exercise-result");
  result.setAttribute("role", "status");
  result.setAttribute("aria-atomic", "true");
  const label = element("p", caption, "visual-exercise-label");
  const outcome = element("strong", undefined, "visual-exercise-outcome");
  const advice = element("p");
  result.append(label, outcome, advice);
  panel.append(controls, result);
  return {panel, controls, result, label, outcome, advice};
}

function matchesLoanField(value, example) {
  const answer = value.trim().toLowerCase();
  const expected = example.trim().toLowerCase();
  if (answer === expected) return true;
  // The guide uses a short weekday, day and month. Accept the natural
  // long or short English variants, but never ignore an incorrect weekday.
  const date = /^(mon|tue|wed|thu|fri|sat|sun) (\d{1,2}) ([a-z]+)$/.exec(expected);
  if (!date) return false;
  const [, day, number, month] = date;
  const weekdays = {mon: "monday", tue: "tuesday", wed: "wednesday", thu: "thursday",
    fri: "friday", sat: "saturday", sun: "sunday"};
  const parts = answer.replaceAll(",", " ").trim().split(/\s+/);
  if (parts[0] === day || parts[0] === weekdays[day]) parts.shift();
  if (parts.length !== 2) return false;
  const isMonth = part => part === month || part === month.slice(0, 3);
  return (parts[0] === number && isMonth(parts[1])) || (parts[1] === number && isMonth(parts[0]));
}

function makeVisualQuiz(id, {heading, prompt, instruction, submitText, success, questions}) {
  const view = makeVisualExercise(heading, "Your practice");
  const form = element("form", undefined, "visual-exercise-fields");
  form.autocomplete = "off";
  view.controls.append(element("p", prompt), form);
  let attempts = 0;
  const entries = questions.map((question, index) => {
    const field = element("div", undefined, "field");
    const label = element("label", question.label);
    const control = question.control;
    control.id = `${id}-practice-${index}`;
    label.htmlFor = control.id;
    const feedback = element("span", undefined, "visual-exercise-feedback");
    feedback.id = `${control.id}-feedback`;
    feedback.hidden = true;
    field.append(label, control);
    if (question.rule) {
      question.rule.id = `${control.id}-rule`;
      field.append(question.rule);
    }
    control.setAttribute("aria-describedby", feedback.id);
    field.append(feedback);
    form.append(field);
    return {...question, feedback};
  });
  const actions = element("div", undefined, "visual-exercise-actions");
  const check = element("button", submitText, "btn btn-primary");
  check.type = "submit";
  const rules = entries.filter(entry => entry.rule);
  function reveal(open) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Hide rules" : "Show rules";
    for (const {control, feedback, rule} of rules) {
      rule.hidden = !open;
      control.setAttribute("aria-describedby", open ? `${rule.id} ${feedback.id}` : feedback.id);
    }
  }
  const toggle = visualExerciseAction("Show rules", () => reveal(toggle.getAttribute("aria-expanded") !== "true"));
  if (rules.length) {
    toggle.setAttribute("aria-controls", rules.map(({rule}) => rule.id).join(" "));
    reveal(false);
  }
  function clearFeedback(entry) {
    entry.control.removeAttribute("aria-invalid");
    entry.feedback.hidden = true;
    entry.feedback.textContent = "";
  }
  function promptForCheck() {
    delete view.outcome.dataset.checked;
    view.outcome.textContent = attempts ? "Check your changes" : "Ready to try?";
    view.advice.textContent = instruction;
  }
  for (const entry of entries) {
    entry.control.addEventListener("input", () => {
      clearFeedback(entry);
      if (attempts && view.outcome.dataset.checked) {
        promptForCheck();
      }
    });
  }
  const reset = visualExerciseAction("Reset", () => {
    form.reset();
    attempts = 0;
    entries.forEach(clearFeedback);
    if (rules.length) reveal(false);
    view.label.textContent = "Your practice";
    promptForCheck();
    entries[0].control.focus();
  });
  actions.append(check);
  if (rules.length) actions.append(toggle);
  actions.append(reset);
  form.append(actions);
  promptForCheck();
  form.addEventListener("submit", event => {
    event.preventDefault();
    const missed = [];
    for (const {control, matches, hint, feedback, explanation} of entries) {
      const correct = matches(control.value);
      control.setAttribute("aria-invalid", String(!correct));
      feedback.textContent = correct ? `Correct. ${explanation}` : hint;
      feedback.hidden = false;
      if (!correct) missed.push(control);
    }
    attempts++;
    view.label.textContent = `Your practice · Attempt ${attempts}`;
    view.outcome.textContent = `${entries.length - missed.length} of ${entries.length} correct`;
    view.outcome.dataset.checked = "true";
    view.advice.textContent = missed.length ? "Use the hints beside your answers and try again." : success;
    if (missed.length) missed[0].focus();
  });
  return view.panel;
}

function loanPractice(id, {fields, scenario}) {
  return makeVisualQuiz(id, {
    heading: "Enter the practice loan",
    prompt: scenario,
    instruction: "Try both fields from memory, or show the rules beside them. Your attempts stay separate from the fictional volunteer scores.",
    submitText: "Check entry",
    success: "The loan is ready to record. Compare the guides below. Which instruction was easier to use beside its field?",
    questions: fields.map(({label, example, guidance}) => {
      const control = element("input", undefined, "search");
      control.type = "text";
      control.spellcheck = false;
      control.maxLength = 64;
      if (label === "Return date") control.placeholder = "Day and month, e.g. 5 May";
      if (label === "Confirmation code") control.autocapitalize = "characters";
      const hint = label === "Return date" ? "Use the next staffed day. Enter a day and month, e.g. 5 May."
        : label === "Confirmation code" ? "Use LN- and all three digits, including any leading zero."
        : guidance;
      return {control, label, matches: value => matchesLoanField(value, example),
        rule: element("span", guidance, "case-visual-field-note"), hint, explanation: example};
    }),
  });
}

function visualNoteQuestions(notes) {
  const roles = [...new Set(notes.map(note => note.role))].sort();
  const hints = {
    "Symptom": "A support ticket tells you what someone asked about.",
    "Possible explanation": "The page layout offers a clue about why people ask.",
    "Exception to preserve": "Look for a group that needs a different rule.",
  };
  return notes.map(note => ({
    label: `${note.id} · ${note.label} — ${note.text}`,
    roles,
    matches: value => value === note.role,
    hint: hints[note.role] ?? "Look again at what the note contributes.",
    explanation: note.role,
  }));
}

function evidencePractice(id, {notes, recommendation}) {
  return makeVisualQuiz(id, {
    heading: "Build the case for a pilot",
    prompt: "A market wants to improve vendor renewals. Match each note to the role it plays in the decision. Use each role once.",
    instruction: "Which note shows a problem? Which suggests a cause? What would a shorter guide still need to cover?",
    submitText: "Check links",
    success: recommendation,
    questions: visualNoteQuestions(notes).map(question => {
      const control = element("select", undefined, "select");
      const placeholder = element("option", "Choose a role");
      placeholder.value = "";
      control.append(placeholder);
      for (const role of question.roles) {
        control.append(element("option", role));
      }
      return {...question, control};
    }),
  });
}

function intakeDecision(count, threshold) {
  const inspect = count > threshold.returns;
  return {inspect, rate: Math.round(1000 * count / threshold.total) / 10};
}

function intakePractice(id, {threshold}) {
  const view = makeVisualExercise("Test the next batch", "Your simulated batch");
  const {returns, total} = threshold;
  const label = element("label", `Listings returned out of ${total}`);
  const count = element("strong", undefined, "visual-exercise-count");
  const slider = element("input");
  slider.type = "range";
  slider.id = `${id}-returns`;
  label.htmlFor = slider.id;
  slider.min = "0";
  slider.max = String(total);
  slider.value = String(returns);
  const row = element("div", undefined, "visual-exercise-row");
  row.append(label, count);
  const options = element("div", undefined, "visual-exercise-actions");
  const presets = [[returns, "At limit"], [returns + 1, "First trigger"], [0, "None"]];
  for (const [value, title] of presets) {
    if (value === 0 && title === "None" && returns === 0) continue;
    const button = visualExerciseAction(`${title} · ${value}`, () => {
      slider.value = String(value);
      update();
    });
    button.dataset.count = String(value);
    options.append(button);
  }
  const meter = element("div", undefined, "visual-exercise-meter");
  const mark = element("span");
  meter.setAttribute("aria-hidden", "true");
  meter.append(mark);
  view.result.insertBefore(meter, view.advice);
  function update() {
    const value = Number(slider.value);
    const {inspect, rate} = intakeDecision(value, threshold);
    count.textContent = String(value);
    slider.setAttribute("aria-valuetext", `${value} returned out of ${total}`);
    for (const option of options.children) {
      option.setAttribute("aria-pressed", String(option.dataset.count === slider.value));
    }
    view.label.textContent = `Your batch · ${value} of ${total} returned · ${rate}%`;
    view.outcome.textContent = inspect ? "Inspect the briefs" : "Keep tracking";
    mark.style.width = `${rate}%`;
    view.advice.textContent = inspect
      ? "Group the corrections by source. Check for old dates and room numbers before changing review staffing."
      : `Inspection starts at ${returns + 1} returns. ${value === returns ? "One more return would trigger it." : "Keep the same check for the next batch."}`;
  }
  view.controls.append(element("p", `The publishing lead checks the briefs when more than ${returns} listings come back. Change the count to see when to act.`), row, slider, options);
  slider.addEventListener("input", update);
  update();
  return view.panel;
}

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
  const visual = {
    "form-comparison": [loanPractice, renderCaseFormComparison, "the two guides and fictional scores"],
    "intake-breakdown": [intakePractice, renderCaseIntakeBreakdown, "the baseline and pilot"],
    "evidence-map": [evidencePractice, renderCaseEvidenceMap, "the linked notes and pilot decision"],
  }[record.visual.type];
  if (!visual) return;
  const [practice, render, description] = visual;

  slot.classList.add("case-visual");
  slot.dataset.visualType = record.visual.type;
  const title = element("h5", record.visual.title, "case-visual-title");
  title.id = `${slot.id}-title`;
  slot.setAttribute("aria-labelledby", title.id);
  const figure = element("figure", undefined, "case-visual-figure");
  figure.id = `${slot.id}-example`;
  render(figure, record.visual);
  figure.append(element("figcaption", record.visual.caption, "case-visual-caption"));
  const details = visualExerciseAction("", () => showExample(details.getAttribute("aria-expanded") !== "true"));
  details.classList.add("visual-exercise-disclosure");
  details.setAttribute("aria-controls", figure.id);
  function showExample(open) {
    details.setAttribute("aria-expanded", String(open));
    details.textContent = `${open ? "Hide" : "Show"} ${description}`;
  }
  showExample(record.visual.type === "intake-breakdown");
  slot.append(title, practice(slot.id, record.visual), details, figure);
}
