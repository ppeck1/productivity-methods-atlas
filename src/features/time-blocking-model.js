function timeBlockingInteger(name, value, minimum, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    const bounds = maximum === Number.MAX_SAFE_INTEGER ? `at least ${minimum}` : `from ${minimum} to ${maximum}`;
    throw new RangeError(`${name} must be an integer ${bounds}.`);
  }
  return value;
}

function batchReplyBlocks(arrivals, starts) {
  const blocks = [];
  let first = 0;
  for (const start of starts) {
    let end = first;
    while (end < arrivals.length && arrivals[end] <= start) end += 1;
    if (end > first) blocks.push({start, first, end});
    first = end;
  }
  return blocks;
}

function runTimeBlocking({minutes, arrivals, replyMinutes, resumptionMinutes}, blocks) {
  const segments = [];
  const responses = arrivals.map(arrival => ({arrival, completedAt: null, delay: null}));
  let cursor = 0;
  let focusMinutes = 0;

  function advance(type, end) {
    if (end <= cursor) return;
    const previous = segments.at(-1);
    if (previous?.type === type) {
      previous.end = end;
    } else {
      segments.push({type, start: cursor, end});
    }
    if (type === "focus") focusMinutes += end - cursor;
    cursor = end;
  }

  for (const block of blocks) {
    if (cursor === minutes) break;
    advance("focus", block.start);
    for (let index = block.first; index < block.end; index += 1) {
      const available = minutes - cursor;
      advance("reply", cursor + Math.min(replyMinutes, available));
      if (available < replyMinutes) break;
      const response = responses[index];
      response.completedAt = cursor;
      response.delay = cursor - response.arrival;
    }
    advance("resumption", cursor + Math.min(resumptionMinutes, minutes - cursor));
  }
  advance("focus", minutes);

  const delays = responses.flatMap(response => response.delay === null ? [] : [response.delay]);
  delays.sort((left, right) => left - right);
  const middle = Math.floor(delays.length / 2);
  let medianResponseDelay = null;
  if (delays.length) {
    const lower = delays[Math.floor((delays.length - 1) / 2)];
    medianResponseDelay = lower + (delays[middle] - lower) / 2;
  }
  return {
    segments,
    responses,
    focusMinutes,
    medianResponseDelay,
    maxResponseDelay: delays.at(-1) ?? null,
    answered: delays.length,
    pending: arrivals.length - delays.length,
  };
}

function simulateTimeBlocking(fixture, controls) {
  const minutes = timeBlockingInteger("minutes", fixture.minutes, 1);
  const replyMinutes = timeBlockingInteger("replyMinutes", fixture.replyMinutes, 1);
  const resumptionMinutes = timeBlockingInteger("resumptionMinutes", controls.resumptionMinutes, 0);
  if (!Array.isArray(fixture.arrivals)) throw new TypeError("arrivals must be an array of minutes.");
  const arrivals = fixture.arrivals.map(arrival => timeBlockingInteger("arrival", arrival, 0, minutes));
  arrivals.sort((left, right) => left - right);

  if (!Array.isArray(fixture.schedules)) throw new TypeError("schedules must be an array of reply schedules.");
  const schedule = fixture.schedules.find(entry => entry.id === controls.scheduleId);
  if (!schedule) throw new RangeError("scheduleId must name a reply schedule.");
  if (!Array.isArray(schedule.starts)) throw new TypeError("schedule starts must be an array of minutes.");
  let previousStart = -1;
  for (const minute of schedule.starts) {
    previousStart = timeBlockingInteger("schedule start", minute, previousStart + 1, minutes - 1);
  }

  const settings = {minutes, arrivals, replyMinutes, resumptionMinutes};
  const immediateBlocks = arrivals.map((start, index) => ({start, first: index, end: index + 1}));
  return {
    immediate: runTimeBlocking(settings, immediateBlocks),
    batched: runTimeBlocking(settings, batchReplyBlocks(arrivals, schedule.starts)),
  };
}
