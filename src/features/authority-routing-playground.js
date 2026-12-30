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
  slot.classList.add("case-playground", "authority-playground");
  const heading = element("h4", "Find the decision owner");
  heading.id = `${record.id}-playground-heading`;
  slot.setAttribute("aria-labelledby", heading.id);
  const assumptions = element("p", "Choose a request and see who can decide for this fictional team.", "case-playground-assumptions");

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
  const reset = element("button", "Reset scenario", "btn case-playground-reset");
  reset.type = "button";
  reset.dataset.authorityReset = "";
  fields.append(decision.field, availability.field, reset);

  const result = element("div", undefined, "case-playground-run authority-outcome");
  result.dataset.authorityOutcome = "";
  const action = element("h5");
  const destination = element("p", undefined, "authority-destination");
  destination.dataset.authorityDestination = "";
  const reason = element("p", undefined, "authority-reason");
  const roles = element("dl", undefined, "authority-roles");
  const roleValues = ["Driver", "Named approver", "Informed"].map(label => {
    const group = element("div");
    const value = element("dd");
    group.append(element("dt", label), value);
    roles.append(group);
    return value;
  });
  result.append(action, destination, reason, roles);
  const announcement = element("p", undefined, "case-playground-status");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-atomic", "true");
  slot.append(heading, assumptions, fields, result, announcement);

  function render(announce = false) {
    const outcome = simulate(fixture, {
      decisionType: decision.select.value,
      approverAvailable: availability.select.value === "available",
    });
    availability.select.disabled = outcome.namedApprover === null;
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

  function restore(announce = false) {
    decision.select.value = preset.decisionType;
    availability.select.value = preset.approverAvailable ? "available" : "unavailable";
    render(announce);
  }

  decision.select.addEventListener("change", () => render(true));
  availability.select.addEventListener("change", () => render(true));
  reset.addEventListener("click", () => restore(true));
  restore();
}
