function flowInteger(name, value, minimum) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new RangeError(`${name} must be an integer of at least ${minimum}.`);
  }
  return value;
}

function flowMedian(values) {
  if (values.length === 0) return null;
  const ordered = values.slice().sort((left, right) => left - right);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
}

function simulateKanbanFlow(fixture, controls) {
  const days = flowInteger("days", fixture.days, 1);
  const arrivalDays = flowInteger("arrivalDays", fixture.arrivalDays, 0);
  const arrivalsPerDay = flowInteger("arrivalsPerDay", fixture.arrivalsPerDay, 0);
  const draftCapacity = flowInteger("draftCapacity", fixture.draftCapacity, 0);
  const wipLimit = flowInteger("wipLimit", controls.wipLimit, 1);
  const reviewCapacity = flowInteger("reviewCapacity", controls.reviewCapacity, 0);
  if (arrivalDays > days) throw new RangeError("arrivalDays must fit within the simulation.");
  if (!Number.isSafeInteger(arrivalDays * arrivalsPerDay)) {
    throw new RangeError("The total number of requests must fit within safe integer IDs.");
  }

  const waiting = [];
  const review = [];
  const finished = [];
  const snapshots = [];
  let requestId = 0;

  for (let day = 1; day <= days; day += 1) {
    if (day <= arrivalDays) {
      for (let arrival = 0; arrival < arrivalsPerDay; arrival += 1) {
        requestId += 1;
        waiting.push({ id: requestId, arrived: day });
      }
    }

    // Drafts use the open slots at the start of the day. They become eligible
    // for review the following day, after this day's existing queue is served.
    const openSlots = wipLimit - review.length;
    const drafting = waiting.splice(0, Math.min(draftCapacity, openSlots));
    for (const item of drafting) item.started = day;
    for (const item of review.splice(0, reviewCapacity)) {
      item.completed = day;
      finished.push(item);
    }

    snapshots.push({
      day,
      waiting: waiting.map(item => item.id),
      drafting: drafting.map(item => item.id),
      review: review.map(item => item.id),
      finished: finished.map(item => item.id),
    });
    for (const item of drafting) review.push(item);
  }

  return {
    days: snapshots,
    finished: finished.length,
    inProgress: review.length,
    waiting: waiting.length,
    cycleMedian: flowMedian(finished.map(item => item.completed - item.started)),
    leadMedian: flowMedian(finished.map(item => item.completed - item.arrived)),
  };
}
