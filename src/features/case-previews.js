// Keep the miniature and the detail header on the same scale. Each diagram
// has a text equivalent and reads only the starting scenario, never user input.
function casePreview(record, snapshot, scope) {
  const {fixture, visual} = record;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 280 104");
  svg.setAttribute("role", "img");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", "case-preview");
  svg.setAttribute("data-format", caseLibraryFormats(record)[0] ?? "case");

  const ink = "currentColor";
  const mint = "var(--preview-mint)";
  const gold = "var(--preview-gold)";
  const track = "var(--preview-track)";

  function draw(tag, attributes, content, parent = svg) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    parent.append(node);
    return node;
  }

  function text(x, y, value, anchor = "start", fill = ink) {
    draw("text", {x, y, "text-anchor": anchor, fill}, value);
  }

  function rect(x, y, width, height, fill, rx = 3) {
    draw("rect", {x, y, width, height, fill, rx});
  }

  function line(d, stroke = mint, width = 2) {
    draw("path", {d, stroke, fill: "none", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round"});
  }

  function describe(label) {
    svg.setAttribute("aria-label", label);
    return svg;
  }

  function pair(title, rows) {
    text(16, 23, title, "start", gold);
    rows.forEach(([key, value], i) => {
      const y = 51 + i * 30;
      line(`M16 ${y - 18}h248`, track, 1);
      text(16, y, key);
      text(264, y, value, "end");
    });
    return describe(`${title}. ${rows.map(row => row.join(", ")).join(". ")}.`);
  }

  function counts(title, rows) {
    text(16, 23, title);
    rows.forEach(([name, count, total], row) => {
      const y = 52 + row * 29;
      text(16, y, name);
      const color = row ? mint : gold;
      if (total > 32) {
        rect(93, y - 11, 116, 13, track);
        rect(93, y - 11, 116 * count / total, 13, color);
      } else {
        const step = 116 / total;
        for (let i = 0; i < total; i++) {
          rect(93 + i * step, y - 11, step - 1.5, 13, i < count ? color : track, 1.5);
        }
      }
      text(264, y, `${count}/${total}`, "end");
    });
    return describe(`${title}. ${rows.map(([name, count, total]) => `${name}, ${count} of ${total}`).join(". ")}.`);
  }

  switch (record.id) {
    case "kanban-constraints": {
      if (!snapshot) return null;
      const lanes = [["Ready", snapshot.waiting], ["Draft", snapshot.drafting],
        ["Review", snapshot.review], ["Done", snapshot.finished]];
      const height = Math.min(9, 48 / Math.max(...lanes.map(([, items]) => items.length)));
      text(16, 21, `Day ${snapshot.day} · Workflow board`);
      lanes.forEach(([label, items], i) => {
        const x = 15 + i * 64;
        const color = label === "Review" ? gold : mint;
        rect(x, 29, 58, 65, track, 5);
        text(x + 29, 44, `${label} ${items.length}`, "middle", color);
        items.forEach((_, j) => rect(x + 6, 50 + j * height, 46, height * .68, color, 1.5));
      });
      return describe(`Day ${snapshot.day}. ${lanes.map(([label, items]) => `${label} ${items.length}`).join(", ")}.`);
    }
    case "time-blocking": {
      const {arrivals, schedules, minutes} = fixture;
      const {starts} = schedules.find(schedule => schedule.id === record.preset.scheduleId);
      const x = minute => 70 + 188 * minute / minutes;
      text(16, 22, `${arrivals.length} messages · ${starts.length} reply windows`);
      for (const [name, y] of [["Inbox", 43], ["Reply", 68]]) {
        text(16, y + 4, name);
        line(`M70 ${y}H258`, track, 4);
      }
      for (const minute of arrivals) draw("circle", {cx: x(minute), cy: 43, r: 4.8, fill: mint});
      for (const minute of starts) rect(x(minute) - 3, 60, 6, 16, gold, 2);
      text(70, 92, "0", "middle");
      text(x(minutes / 2), 92, minutes / 2, "middle");
      text(258, 92, `${minutes} min`, "end");
      return describe(`${arrivals.length} messages over ${minutes} minutes. Reply windows start at minutes ${starts.join(" and ")}.`);
    }
    case "pdsa-rework": {
      const {baseline, scenarios} = fixture;
      const scenario = scenarios.find(option => option.id === "sustained-change");
      if (!scenario) return null;
      const rates = [...baseline, ...scenario.observations].map(point => 100 * point.reworked / point.reviewed);
      const ceiling = Math.max(10, Math.ceil(Math.max(...rates) / 10) * 10);
      const x = i => 47 + 214 * i / (rates.length - 1);
      const y = rate => 88 - 53 * rate / ceiling;
      text(16, 21, "Rework rate · Sustained change");
      for (const rate of [0, ceiling / 2, ceiling]) {
        text(39, y(rate) + 4, `${rate}%`, "end");
        line(`M47 ${y(rate)}H261`, track, 1);
      }
      draw("path", {d: `M${x(baseline.length - .5)} 31V89`, stroke: gold, "stroke-dasharray": "3 3"});
      line("M" + rates.map((rate, i) => `${x(i)} ${y(rate)}`).join("L"));
      rates.forEach((rate, i) => draw("circle", {cx: x(i), cy: y(rate), r: 2.6, fill: i < baseline.length ? mint : gold}));
      return describe(`Rework rate in the sustained change scenario. The dashed line marks the checklist after ${baseline.length} baseline days.`);
    }
    case "state-capacity": {
      const {fullMinutes, briefMinutes, workMinutes} = fixture;
      const {focusMinutes} = record.preset;
      const scale = minutes => minutes / workMinutes * 116;
      text(16, 23, `${focusMinutes} min available for focused work`);
      for (const [label, time, y] of [["Full brief", fullMinutes, 48], ["Summary", briefMinutes, 77]]) {
        text(16, y + 4, label);
        rect(93, y - 6, 116, 12, track);
        rect(93, y - 6, scale(time), 12, time > focusMinutes ? gold : mint);
        text(264, y + 4, `${time} min`, "end");
      }
      draw("path", {d: `M${93 + scale(focusMinutes)} 33V92`, stroke: ink, "stroke-dasharray": "4 3", "stroke-width": 2});
      return describe(`${focusMinutes} minutes available. The full brief needs ${fullMinutes} focused minutes and the summary needs ${briefMinutes}.`);
    }
    case "authority-routing": {
      const approver = id => fixture.decisionTypes.find(item => item.id === id)?.approver;
      if (!approver("routine") || !approver("scope")) return null;
      text(16, 22, "Who can approve?");
      for (const [name, id, y] of [["Layout", "routine", 46], ["Scope", "scope", 77]]) {
        text(16, y + 4, name);
        line(`M72 ${y}h42m-5 -5l5 5-5 5`, id === "routine" ? mint : gold);
        rect(126, y - 13, 138, 26, track, 5);
        text(195, y + 4, approver(id), "middle");
      }
      return describe(`Layout changes go to the ${approver("routine")}. Scope increases go to the ${approver("scope")}.`);
    }
    case "value-stream-lean": {
      const comparison = simulateValueStream(fixture, record.preset);
      const {touchMinutes: work, waitMinutes: current} = comparison.current;
      const proposed = comparison.proposed.waitMinutes;
      const scale = minutes => minutes / Math.max(1, comparison.current.leadMinutes, comparison.proposed.leadMinutes) * 132;
      const id = `${scope}-wait-pattern`;
      const pattern = draw("pattern", {id, patternUnits: "userSpaceOnUse", width: 6, height: 6, patternTransform: "rotate(38)"});
      draw("rect", {width: 6, height: 6, fill: gold}, undefined, pattern);
      draw("path", {d: "M1 0V6", stroke: "#956b32", "stroke-width": 2}, undefined, pattern);
      rect(16, 13, 14, 11, mint);
      text(36, 23, "Hands-on work");
      rect(163, 13, 14, 11, `url(#${id})`);
      text(183, 23, "Waiting");
      for (const [label, wait, y] of [["Current", current, 49], ["Proposed", proposed, 78]]) {
        text(16, y + 4, label);
        rect(81, y - 7, 132, 14, track);
        rect(81, y - 7, scale(work), 14, mint);
        rect(81 + scale(work), y - 7, scale(wait), 14, `url(#${id})`);
        text(266, y + 4, `${work + wait} min`, "end");
      }
      return describe(`Hands-on work takes ${work} minutes. Waiting changes from ${current} to ${proposed} minutes.`);
    }
    case "eisenhower-smart": {
      text(16, 22, `${fixture.tasks.length} requests · ${fixture.capacityMinutes} minutes today`);
      ["Do", "Schedule", "Delegate", "Drop"].forEach((label, i) => {
        const x = 16 + i % 2 * 127;
        const y = i < 2 ? 32 : 64;
        rect(x, y, 121, 26, track, 4);
        rect(x, y, 4, 26, i < 2 ? mint : gold, 2);
        text(x + 61, y + 18, label, "middle");
      });
      return describe(`Sort ${fixture.tasks.length} requests into do, schedule, delegate or drop. ${fixture.capacityMinutes} minutes available today.`);
    }
    case "cynefin-ooda": {
      text(16, 22, `${fixture.conversationsPerInvitation} conversations per invitation`);
      ["Watch a repair", "Bring a question"].forEach((label, i) => {
        const x = 16 + i * 128;
        rect(x, 34, 120, 54, track, 6);
        const color = i ? gold : mint;
        line(`M${x + 45} 44h30v13h-16l-6 5v-5h-8z`, color, 1.5);
        line(`M${x + 52} 50h16`, color);
        text(x + 60, 80, label, "middle");
      });
      return describe(`Watch a repair or bring a question. Test each invitation in ${fixture.conversationsPerInvitation} conversations.`);
    }
    case "zettelkasten-synthesis":
      visual.notes.forEach(({id}, i) => {
        const y = 22 + 30 * i;
        rect(16, y - 12, 68, 24, track);
        text(50, y + 4, id, "middle");
        line(`M84 ${y}C117 ${y} 100 52 132 52`, i === 2 ? gold : mint);
      });
      line("M132 52h9m-5 -5l5 5-5 5");
      rect(151, 36, 113, 32, track, 6);
      text(207, 56, "Decision brief", "middle");
      return describe(`Evidence notes ${visual.notes.map(note => note.id).join(", ")} feed one decision brief.`);
    case "cognitive-load-redesign":
      return counts("Both fields correct without help",
        [["Old guide", visual.scores.before, visual.scores.total], ["New guide", visual.scores.after, visual.scores.total]]);
    case "dmaic-rework":
      return counts("Listings returned for correction",
        visual.routes.map(({returns, total}, index) => [index ? "Brief" : "Archive", returns, total]));
    // Record-only cases have descriptive fields in cases.json. These short
    // captions summarize the examples without parsing numbers out of prose.
    case "knowledge-handoff":
      return pair("Workshop registration", [["First 24 signups", "Confirm seats"], ["Next signup", "Offer waitlist"]]);
    case "safety-stop-check":
      return pair("Book fair date check", [["Proof v2", "Sunday"], ["Approved brief", "Saturday"]]);
    case "scrum-feedback":
      return counts("Understood approval was pending", [["First review", 2, 5], ["Next review", 4, 5]]);
    case "hoshin-okrs":
      return counts("Rehearsals meeting the threshold", [["Before", 12, 20], ["Pilot", 17, 20]]);
    case "pomodoro-if-then":
      text(16, 21, "First draft · 25 min work + 5 min break");
      rect(16, 37, 205, 23, mint);
      rect(223, 37, 41, 23, gold);
      text(16, 81, "9:07 start");
      text(264, 81, "9:32 break", "end");
      return describe("Draft for 25 minutes from 9:07 to 9:32, then take a five-minute break.");
    case "woop-follow-through":
      return pair("Ask by Wednesday noon", [["Obstacle", "Polishing again"], ["Plan", "Send a working draft"]]);
    case "premortem-after-action":
      return counts("Found the template in two minutes", [["Target", 20, 20], ["Observed", 16, 20]]);
    case "viable-system-escalation":
      return pair("Booking conflict", [["Overlap", "Try a swap"], ["No swap", "Network coordinator"]]);
    case "inbox-next-action":
      return pair("Floor plan handoff", [["Thursday noon", "Send revision"], ["Friday noon", "Check for reply"]]);
    case "meeting-reset":
      return pair("Wednesday morning", [["9:00–11:00", "Protected work"], ["11:30–11:45", "Price decisions"]]);
    default:
      return null;
  }
}
