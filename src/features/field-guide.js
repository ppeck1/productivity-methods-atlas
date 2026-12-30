// The overview uses the same museum fixture and calculation as the exercise.
function mountFeaturedSituations(cases) {
  const choices = [...document.querySelectorAll(".guide-options button")];
  const panels = choices.map(button => document.getElementById(button.getAttribute("aria-controls")));
  function choose(index) {
    choices.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(index === i));
      panels[i].hidden = index !== i;
    });
  }
  choices.forEach((button, i) => {
    button.addEventListener("click", () => choose(i));
    button.addEventListener("keydown", event => {
      const step = {ArrowUp: -1, ArrowDown: 1}[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (i + step + choices.length) % choices.length;
      choose(next);
      choices[next].focus();
    });
  });

  const {fixture, preset} = cases.find(record => record.id === "value-stream-lean");
  const {current, proposed} = simulateValueStream(fixture, preset);
  const comparison = document.getElementById("guide-comparison");
  for (const [name, run] of [["Current", current], ["Proposed", proposed]]) {
    const row = element("div", undefined, "guide-bar-row");
    const track = element("div", undefined, "guide-track");
    track.setAttribute("aria-hidden", "true");
    for (const minutes of [run.touchMinutes, run.waitMinutes]) {
      const bar = element("span");
      bar.style.width = 100 * minutes / Math.max(current.leadMinutes, proposed.leadMinutes) + "%";
      track.append(bar);
    }
    row.append(name, track, element("b", run.leadMinutes + " min"));
    comparison.append(row);
  }
  comparison.append(element("p", current.touchMinutes + " min of work in both · Stripes show waiting"));
}

// Draw the same ink-and-paper motifs as the exercises. These paths are decorative.
const guideArtwork = {
  compass: [
    "M34 95h103M52 101h62M65 22l-5-7 15-7 4 8",
    "M117 56a37 37 0 1 1-74 0 37 37 0 1 1 74 0Z",
    "M111 56a31 31 0 1 1-62 0 31 31 0 1 1 62 0ZM80 29v5m0 44v5M53 56h5m44 0h5",
    "M97 38 85 61 63 74l12-23Z",
    "M75 51l10 10M30 32h10m-5-5v10m89 31h8m-4-4v8"
  ],
  books: [
    "M14 94h133M40 100h48m8 0h22",
    "M122 94H36a9 9 0 0 1 0-18h86Z M38 76V59h87a8.5 8.5 0 0 1 0 17Z",
    "M44 81h69m-69 7h51m-6-24h35M24 59H49V18H24Z M29 24h15m-15 5h15m-15 23h15",
    "M54 59h21V10H54Z M83 59l-6-38 20-3 6 41Z M109 59l8-38 17 4-8 34Z",
    "M60 19h9m-9 5h9m-9 25h9m14-19 10-2m-8 21 10-2m24-16 9 2m-12 14 8 2M46 64v7m5-7v7"
  ],
  folder: [
    "M14 94h132M42 100h66",
    "M26 93V32a4 4 0 0 1 4-4h28l8 9h55v56Z",
    "M43 69V21h60l10 11v38Z M103 21v11h10M53 34h32M53 41h48",
    "M26 93l11-41a5 5 0 0 1 5-4h91l-12 45Z",
    "M63 61h40l-3 14H60ZM71 68h21m39-44h12m-6-6v12"
  ],
  bridge: [
    "M8 94h145M26 100h28m12 0h55",
    "M15 68q65-77 130 0v12H15Z",
    "M31 59v20m15-30v30m17-36v36m17-38v38m17-36v36m17-30v30m15-20v20",
    "M13 69h134v10H13Z M27 79h15v15H27ZM118 79h15v15h-15Z",
    "M50 88q6-5 12 0t12 0 12 0 12 0 12 0M39 23h12m-6-6v12"
  ]
};

function guideIllustration(kind) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 160 110");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "guide-illustration");
  const sun = document.createElementNS(ns, "circle");
  for (const [key, value] of Object.entries({cx: 95, cy: 48, r: 39, fill: "#f3d9a7", stroke: "none"})) sun.setAttribute(key, value);
  svg.append(sun);
  guideArtwork[kind].forEach((d, i) => {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    if (i === 1) path.setAttribute("fill", "var(--surface)");
    if (i === 3) path.setAttribute("fill", "#b6d5bd");
    svg.append(path);
  });
  return svg;
}

function mountFieldGuide(atlas) {
  mountFeaturedSituations(atlas.cases);
  const sections = [
    ["map", "Diagnostic map", "compass"],
    ["chooser", "Decision guide", "bridge"],
    ["cases", "Practice", "folder"],
    ["methods", "Reference", "books"],
    ["failures", "Troubleshooting", "bridge"],
    ["matrix", "Troubleshooting", "folder"],
    ["operating-model", "Field guide", "compass"],
    ["sources", "Reading list", "books"],
    ["boh-evidence", "Local evidence", "folder"],
  ];
  for (const [id, label, kind] of sections) {
    const heading = document.querySelector("#" + id + " .section-heading");
    heading.prepend(element("span", label, "guide-kicker"));
    heading.append(guideIllustration(kind));
  }
}
