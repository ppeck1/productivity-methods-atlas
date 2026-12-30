function simulateAuthorityRouting(fixture, {decisionType, approverAvailable}) {
  if (typeof approverAvailable !== "boolean") {
    throw new TypeError("Approver availability must be a boolean.");
  }

  const decision = fixture.decisionTypes.find(record => record.id === decisionType);
  if (!decision) throw new RangeError(`Unknown decision type: ${decisionType}`);

  let decisionOwner = null;
  let status = "hold";
  if (decision.approver && approverAvailable) {
    decisionOwner = decision.approver;
    status = "primary";
  } else if (decision.approver && decision.backup) {
    decisionOwner = decision.backup;
    status = "backup";
  }

  return {
    status,
    decisionLabel: decision.label,
    driver: fixture.driver,
    namedApprover: decision.approver,
    decisionOwner,
    escalationContact: status === "hold" ? fixture.escalation : null,
    informed: fixture.informed,
  };
}
