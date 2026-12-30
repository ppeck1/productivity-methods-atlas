function simulateValueStream(fixture, {waitMinutes}) {
  if (!Number.isSafeInteger(waitMinutes) || waitMinutes < 0) {
    throw new RangeError("Proposed wait must be a nonnegative whole number of minutes.");
  }
  if (!fixture.stages.some(stage => stage.id === fixture.adjustableStage)) {
    throw new RangeError("The adjustable stage must be in the value stream.");
  }

  function summarize(stages) {
    const touchMinutes = stages.reduce((sum, stage) => sum + stage.touchMinutes, 0);
    const waitMinutes = stages.reduce((sum, stage) => sum + stage.waitMinutes, 0);
    const leadMinutes = touchMinutes + waitMinutes;
    if (!Number.isSafeInteger(leadMinutes)) throw new RangeError("The workflow total exceeds the supported minute range.");
    return {stages, touchMinutes, waitMinutes, leadMinutes};
  }

  const current = summarize(fixture.stages.map(({label, touchMinutes, currentWaitMinutes}) => ({
    label, touchMinutes, waitMinutes: currentWaitMinutes,
  })));
  const proposed = summarize(fixture.stages.map(stage => ({
    label: stage.label,
    touchMinutes: stage.touchMinutes,
    waitMinutes: stage.id === fixture.adjustableStage ? waitMinutes : stage.proposedWaitMinutes,
  })));
  return {current, proposed, savings: current.leadMinutes - proposed.leadMinutes};
}
