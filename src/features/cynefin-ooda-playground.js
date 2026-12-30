function cynefinExerciseStage(id, key, title) {
  const section = element("section", undefined, "case-playground-run cynefin-stage");
  section.dataset.cynefinStage = key;
  const heading = element("h5", title);
  heading.id = `${id}-${key}-heading`;
  heading.tabIndex = -1;
  section.setAttribute("aria-labelledby", heading.id);
  section.append(heading);
  return {section, heading};
}

function cynefinChoiceForm(id, question, options, submitText) {
  const form = element("form", undefined, "cynefin-choice-form");
  const fields = element("fieldset", undefined, "cynefin-choices");
  const optionsGrid = element("div", undefined, "cynefin-option-grid");
  for (const {value, label, description} of options) {
    const choice = element("label", undefined, "cynefin-option");
    const input = element("input");
    input.type = "radio";
    input.name = id;
    input.value = value;
    input.required = true;
    const copy = element("span", undefined, "cynefin-option-copy");
    copy.append(element("strong", label), element("span", description));
    choice.append(input, copy);
    optionsGrid.append(choice);
  }
  fields.append(element("legend", question), optionsGrid);
  const submit = element("button", submitText, "btn btn-primary");
  submit.type = "submit";
  form.append(fields, submit);
  return {form, fields, submit};
}

function cynefinProbe(label, key, requests, conversations) {
  const card = element("div", undefined, "cynefin-tally");
  card.dataset.cynefinResponse = key;
  const amount = element("p", `${requests} of ${conversations}`, "cynefin-tally-number");
  const bar = element("div", undefined, "cynefin-tally-bar");
  const fill = element("span");
  fill.style.width = `${requests / conversations * 100}%`;
  bar.setAttribute("aria-hidden", "true");
  bar.append(fill);
  card.append(element("strong", label), amount, element("p", "asked for event details"), bar);
  return card;
}

function mountCynefinOodaPlayground(slot, record) {
  const {conversationsPerInvitation, watchRequests, questionRequests, questionDropOffQuestions} = record.fixture;
  slot.classList.add("cynefin-playground");
  const intro = playgroundIntro(slot, record, "Cynefin & OODA · Fictional library", "Which invitation would you try?",
    `Two branches are promoting a repair demonstration. Pick a card, then compare what happened in ${conversationsPerInvitation} conversations per card.`);

  const invitationOptions = [
    {value: "watch", label: "Watch a repair", description: "Lead with the chance to see a repair demonstrated."},
    {value: "questions", label: "Bring a question", description: "Lead with the chance to ask about an object."},
  ];
  const nextOptions = [
    {value: "keep", label: "Keep the wording", description: "Run the question-led card again as written."},
    {value: "revise", label: "Revise and retest", description: "Invite questions and clarify what happens at the event."},
    {value: "withdraw", label: "Withdraw the card", description: "Stop using the question-led invitation."},
  ];
  const followUp = {
    keep: "The detail requests show interest in the question-led angle. Keeping the wording can leave the same expectation in place about dropping off items for repair.",
    revise: "The revision keeps an angle people asked about and makes the event’s scope explicit. Another round can show whether the clarification changes what visitors expect.",
    withdraw: "Removing the card avoids repeating wording that prompted the drop-off questions. Withdrawal also gives up the chance to see whether a clearer version can keep the interest while setting the right expectations.",
  };

  const invite = cynefinExerciseStage(record.id, "invite", "Pick your starting point");
  const first = cynefinChoiceForm(`${record.id}-invitation`, "Choose one invitation", invitationOptions, "Reveal the tallies");
  for (const input of first.fields.querySelectorAll("input")) input.dataset.cynefinInvitation = input.value;
  const preview = playgroundResult("Invitation preview");
  preview.panel.setAttribute("role", "status");
  preview.panel.setAttribute("aria-atomic", "true");
  function showCard() {
    const selected = first.fields.querySelector("input:checked");
    const choice = invitationOptions.find(option => option.value === selected?.value);
    preview.outcome.textContent = choice?.label ?? "Repair day at the library";
    preview.note.textContent = !choice ? "Choose the message you think will prompt more people to ask for details." :
      choice.value === "watch" ? "See a volunteer demonstrate a repair, step by step." :
        "Have questions about a broken object? Bring them to our volunteers on repair day.";
  }
  showCard();
  first.form.addEventListener("change", showCard);
  invite.section.append(playgroundPair(first.form, preview.panel));

  const counts = cynefinExerciseStage(record.id, "counts", "Observe the responses");
  const opening = element("p");
  const tallies = element("div", undefined, "case-playground-comparison");
  tallies.append(
    cynefinProbe("Watch a repair", "watch", watchRequests, conversationsPerInvitation),
    cynefinProbe("Bring a question", "questions", questionRequests, conversationsPerInvitation),
  );
  const readNote = element("button", "Read the desk notes", "btn btn-primary");
  readNote.type = "button";
  counts.section.append(opening, tallies, readNote);

  const note = cynefinExerciseStage(record.id, "note", "Make sense of the desk notes");
  const noteText = element("p", undefined, "cynefin-desk-note");
  noteText.append(element("strong", `${questionDropOffQuestions} of the ${questionRequests}`), " people who asked for details about the question-led card asked if they could leave an object for repair. The volunteers clarified that it was a demonstration.");
  const next = cynefinChoiceForm(`${record.id}-action`, "What would you do with the question-led card?", nextOptions, "Compare with the team’s decision");
  for (const input of next.fields.querySelectorAll("input")) input.dataset.cynefinAction = input.value;
  note.section.append(noteText, next.form);

  const decision = cynefinExerciseStage(record.id, "decision", "Compare your decision with the team’s");
  const choiceLabel = element("p", undefined, "cynefin-choice-result");
  const rationale = element("p");
  const team = element("div", undefined, "cynefin-team-outcome case-playground-result");
  team.append(
    element("p", "The team’s decision", "case-playground-eyebrow"),
    element("p", "Revise and retest", "case-playground-outcome"),
    element("p", "Staff kept the question-led invitation and clarified the format. The next probe tracks requests for details and whether people still expect to leave an item. Stop early if someone leaves one for repair. Withdraw the card if the revised wording still suggests a repair service."),
  );
  decision.section.dataset.cynefinOutcome = "";
  decision.section.append(choiceLabel, rationale, team, element("p", "The fictional tallies capture requests for details. Attendance is outside the tally.", "case-playground-settings"));

  const reset = element("button", "Reset exercise", "btn case-playground-reset cynefin-reset");
  reset.type = "button";
  reset.dataset.cynefinReset = "";
  const laterStages = [counts, note, decision];
  for (const stage of laterStages) stage.section.hidden = true;
  reset.hidden = true;
  slot.append(intro, invite.section, counts.section, note.section, decision.section, reset);

  function reveal(stage) {
    stage.section.hidden = false;
    stage.heading.focus();
  }

  first.form.addEventListener("submit", event => {
    event.preventDefault();
    const selected = first.fields.querySelector("input:checked");
    if (!selected) return;
    const choice = invitationOptions.find(option => option.value === selected.value);
    opening.textContent = `You chose “${choice.label}.” The team alternated both cards at the library desk before committing to either one.`;
    first.fields.disabled = true;
    first.submit.hidden = true;
    reset.hidden = false;
    reveal(counts);
  });

  readNote.addEventListener("click", () => {
    readNote.hidden = true;
    reveal(note);
  });

  next.form.addEventListener("submit", event => {
    event.preventDefault();
    const selected = next.fields.querySelector("input:checked");
    if (!selected) return;
    const choice = nextOptions.find(option => option.value === selected.value);
    choiceLabel.textContent = `You chose “${choice.label}.”`;
    rationale.textContent = followUp[choice.value];
    decision.section.dataset.cynefinOutcome = choice.value;
    next.fields.disabled = true;
    next.submit.hidden = true;
    reveal(decision);
  });

  reset.addEventListener("click", () => {
    for (const stage of laterStages) stage.section.hidden = true;
    for (const form of [first, next]) {
      form.form.reset();
      form.fields.disabled = false;
      form.submit.hidden = false;
    }
    decision.section.dataset.cynefinOutcome = "";
    showCard();
    readNote.hidden = false;
    reset.hidden = true;
    invite.heading.focus();
  });
}
