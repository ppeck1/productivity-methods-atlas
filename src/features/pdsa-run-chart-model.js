function pdsaInteger(name, value, minimum, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}.`);
  }
  return value;
}

function pdsaObservations(records, name, firstDay = 1) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new TypeError(`${name} must contain at least one observation.`);
  }
  return records.map((record, index) => {
    const day = firstDay + index;
    const reviewed = pdsaInteger(`${name} day ${day} reviewed`, record?.reviewed, 1);
    const reworked = pdsaInteger(`${name} day ${day} reworked`, record?.reworked, 0, reviewed);
    return {day, reviewed, reworked, rate: reworked / reviewed * 100};
  });
}

function comparePdsaRates(left, right) {
  // Compare exact ratios so equivalent counts never break a run at the median.
  const difference = BigInt(left.reworked) * BigInt(right.reviewed) - BigInt(right.reworked) * BigInt(left.reviewed);
  if (difference < 0n) return -1;
  if (difference > 0n) return 1;
  return 0;
}

function pdsaMedian(baseline) {
  const ordered = baseline.slice().sort(comparePdsaRates);
  const middle = Math.floor(ordered.length / 2);
  if (ordered.length % 2) return ordered[middle];

  const lower = ordered[middle - 1];
  const upper = ordered[middle];
  return {
    reworked: BigInt(lower.reworked) * BigInt(upper.reviewed) + BigInt(upper.reworked) * BigInt(lower.reviewed),
    reviewed: 2n * BigInt(lower.reviewed) * BigInt(upper.reviewed),
  };
}

function pdsaShifts(observations, median, shiftLength) {
  const longest = {below: 0, above: 0};
  let current = null;
  let shift = null;
  for (const observation of observations) {
    const side = comparePdsaRates(observation, median);
    if (side === 0) continue;

    const direction = side < 0 ? "below" : "above";
    if (current?.direction !== direction) {
      current = {direction, startDay: observation.day, length: 0};
    }
    current.length += 1;
    longest[direction] = Math.max(longest[direction], current.length);
    if (!shift && current.length === shiftLength) {
      shift = {direction, startDay: current.startDay, endDay: observation.day};
    }
  }
  return {longestBelow: longest.below, longestAbove: longest.above, shift};
}

function simulatePdsaRunChart(fixture, {followUpDays}) {
  const {shiftLength} = fixture;
  pdsaInteger("shiftLength", shiftLength, 1);
  const baseline = pdsaObservations(fixture.baseline, "baseline");
  const interventionDay = baseline.length + 1;
  if (!Array.isArray(fixture.scenarios) || fixture.scenarios.length === 0) {
    throw new TypeError("scenarios must contain at least one follow-up pattern.");
  }

  const ids = new Set();
  const followUp = fixture.scenarios.map(scenario => {
    const {id, label, observations} = scenario;
    if (typeof id !== "string" || !id.trim() || ids.has(id) || typeof label !== "string" || !label.trim()) {
      throw new TypeError("Each scenario needs a unique ID and a label.");
    }
    ids.add(id);
    return {id, label, observations: pdsaObservations(observations, id, interventionDay)};
  });
  const horizon = Math.max(...followUp.map(scenario => scenario.observations.length));
  pdsaInteger("followUpDays", followUpDays, 0, horizon);
  const median = pdsaMedian(baseline);
  const scenarios = followUp.map(scenario => {
    const observations = scenario.observations.slice(0, followUpDays);
    return {...scenario, observations, ...pdsaShifts(observations, median, shiftLength)};
  });
  return {
    baselineMedian: Number(median.reworked) / Number(median.reviewed) * 100,
    baseline,
    scenarios,
    totalDays: baseline.length + horizon,
    interventionDay,
    shiftLength,
  };
}
