function authorityRoutingSelect(id, label, options) {
  const field = element("div", undefined, "field");
  const caption = element("label", label);
  const select = element("select", undefined, "select");
  select.id = id;
  caption.htmlFor = id;
  for (const {value, text} of options) {
    const option = element("option", text);
    option.value = value;
    select.append(option);
  }
  field.append(caption, select);
  return {field, select};
}

function mountAuthorityRoutingPlayground(slot, record, simulate) {
  const {fixture, preset, controls} = record;
  slot.classList.add("authority-playground");
  const intro = playgroundIntro(slot, record, "Decision roles · Fictional delivery team", "Who can approve the change?",
    "Pick a request, then try it while the approver is away. Check who has authority to decide and when the project lead needs to ask for help.");

  const fields = element("div", undefined, "case-playground-controls authority-controls");
  const decision = authorityRoutingSelect(
    `${record.id}-decision-type`, controls?.decisionType?.label ?? "Decision type",
    fixture.decisionTypes.map(({id, label}) => ({value: id, text: label})),
  );
  decision.select.name = "decisionType";
  decision.select.dataset.authorityDecision = "";
  const availability = authorityRoutingSelect(
    `${record.id}-approver-available`, controls?.approverAvailable?.label ?? "Is the named approver available?",
    [{value: "available", text: "Available"}, {value: "unavailable", text: "Unavailable"}],
  );
  availability.select.name = "approverAvailable";
  availability.select.dataset.authorityAvailability = "";
  const presets = playgroundPresets([decision.select, availability.select], [
    ["Reset", "Routine", preset.decisionType, preset.approverAvailable ? "available" : "unavailable"],
    ["Lead away", "Routine", fixture.decisionTypes.find(type => type.backup)?.id, "unavailable"],
    ["Sponsor away", "Scope", fixture.decisionTypes.find(type => type.approver && !type.backup)?.id, "unavailable"],
    ["No approver", "Unassigned", fixture.decisionTypes.find(type => !type.approver)?.id, "unavailable"],
  ].filter(([, , id]) => id), () => render(true));
  presets.reset.dataset.authorityReset = "";
  fields.append(decision.field, availability.field, presets.group);

  const result = element("div", undefined, "case-playground-result authority-outcome");
  result.dataset.authorityOutcome = "";
  const action = element("h5", undefined, "case-playground-eyebrow");
  const destination = element("p", undefined, "case-playground-outcome authority-destination");
  destination.dataset.authorityDestination = "";
  const reason = element("p", undefined, "case-playground-note authority-reason");
  const roles = element("dl", undefined, "authority-roles");
  const roleValues = ["Driver", "Named approver", "Informed"].map(label => {
    const group = element("div");
    const value = element("dd");
    group.append(element("dt", label), value);
    roles.append(group);
    return value;
  });
  result.append(action, destination, reason);
  const announcement = element("p", undefined, "case-playground-status");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-atomic", "true");
  slot.append(intro, playgroundPair(fields, result), roles, announcement);

  function render(announce = false) {
    const outcome = simulate(fixture, {
      decisionType: decision.select.value,
      approverAvailable: availability.select.value === "available",
    });
    availability.select.disabled = outcome.namedApprover === null;
    if (availability.select.disabled) availability.select.value = "unavailable";
    presets.sync();
    result.dataset.authorityStatus = outcome.status;

    if (outcome.status === "primary") {
      action.textContent = "Route to the named approver";
      reason.textContent = "The driver prepares the request and sends it to the person assigned to decide.";
    } else if (outcome.status === "backup") {
      action.textContent = "Route to the authorized backup";
      reason.textContent = "The named approver is unavailable. The backup has delegated authority for this decision type.";
    } else {
      action.textContent = "Hold and escalate";
      reason.textContent = "Ask the escalation contact to assign or confirm an authorized approver before the work proceeds.";
    }

    destination.textContent = outcome.decisionOwner ?? outcome.escalationContact;
    roleValues[0].textContent = outcome.driver;
    roleValues[1].textContent = outcome.namedApprover ?? "Unassigned";
    roleValues[2].textContent = outcome.informed;
    if (announce) {
      announcement.textContent = `${outcome.decisionLabel}. ${action.textContent}. ${destination.textContent}. ${reason.textContent}`;
    }
  }

  decision.select.addEventListener("change", () => render(true));
  availability.select.addEventListener("change", () => render(true));
  decision.select.value = preset.decisionType;
  availability.select.value = preset.approverAvailable ? "available" : "unavailable";
  render();
}
