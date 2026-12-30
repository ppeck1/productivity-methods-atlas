function simulateStateCapacity(fixture, {focusMinutes}) {
  const {workMinutes, fullMinutes, briefMinutes, routineMinutes} = fixture;
  const minutes = {workMinutes, fullMinutes, briefMinutes, routineMinutes, focusMinutes};
  for (const [name, value] of Object.entries(minutes)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${name} must be a nonnegative integer.`);
    }
  }
  if (briefMinutes === 0 || briefMinutes >= fullMinutes || fullMinutes > workMinutes) {
    throw new RangeError("The decision summary must take less time than the full brief, which must fit inside the work block.");
  }
  if (focusMinutes > workMinutes) throw new RangeError("focusMinutes must fit inside the work block.");

  function plan(deliverable, focusUsed) {
    const remaining = workMinutes - focusUsed;
    const routineDone = Math.min(routineMinutes, remaining);
    return {deliverable, focusUsed, routineDone, unallocated: remaining - routineDone};
  }

  const fullFits = focusMinutes >= fullMinutes;
  const original = plan(fullFits ? "full" : "unfinished", Math.min(focusMinutes, fullMinutes));
  let adjusted;
  if (fullFits) adjusted = plan("full", fullMinutes);
  else if (focusMinutes >= briefMinutes) adjusted = plan("summary", briefMinutes);
  else adjusted = plan("deferred", 0);
  return {focusMinutes, original, adjusted};
}
