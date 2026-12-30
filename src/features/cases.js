const caseBoardStages = [
  ["waiting", "Ready"],
  ["drafting", "Drafted today"],
  ["review", "Awaiting review"],
  ["finished", "Done"],
];

function renderCaseBoard(article, record, snapshot) {
  const baseline = record.baseline;
  const reviews = baseline.reviewCapacity === 1 ? "request" : "requests";
  article.querySelector("[data-case-snapshot]").textContent =
    `End of workday ${snapshot.day} · Baseline limit ${baseline.wipLimit} · Review ${baseline.reviewCapacity} ${reviews} per day`;

  const lanes = article.querySelector("[data-case-lanes]");
  for (const [key, label] of caseBoardStages) {
    const requests = snapshot[key];
    const lane = element("li", undefined, "case-board-lane");
    lane.dataset.stage = key;
    const heading = element("h5", label);
    heading.append(" ", element("span", String(requests.length), "case-board-count"));
    lane.append(heading, element("p", record.board.annotations[key], "case-board-annotation"));

    if (requests.length) {
      const tickets = element("ul", undefined, "case-board-requests");
      tickets.setAttribute("role", "list");
      for (const id of requests) tickets.append(element("li", `Request ${id}`));
      lane.append(tickets);
    } else {
      lane.append(element("p", "No requests", "mini case-board-empty"));
    }
    lanes.append(lane);
  }
}

function renderCaseSources(list, sources) {
  for (const source of sources) {
    const item = element("li");
    item.append(citationLink(source.url, source.label), element("span", ` ${source.note}`, "muted"));
    list.append(item);
  }
  list.hidden = !sources.length;
}

function renderCaseReferences(nav, ids, labels) {
  for (const id of ids) {
    if (!Object.hasOwn(labels, id)) continue;
    const link = element("a", labels[id]);
    link.href = `#${id}`;
    nav.append(link);
  }
  nav.hidden = !nav.childElementCount;
}

function renderCaseArtifact(article, record, hasMainAction) {
  const {artifact} = record;
  const section = article.querySelector("[data-case-artifact]");
  const jump = article.querySelector("[data-record-link]");
  if (!artifact) {
    section.remove();
    jump.remove();
    return;
  }

  section.id = `record-${record.id}`;
  const heading = section.querySelector("[data-case-artifact-title]");
  heading.id = `${section.id}-title`;
  heading.textContent = artifact.title;
  section.setAttribute("aria-labelledby", heading.id);
  jump.href = `#${section.id}`;
  if (!hasMainAction) jump.classList.replace("btn-outline", "btn-primary");
  const fields = section.querySelector("[data-case-artifact-fields]");
  for (const {label, value} of artifact.fields) {
    const field = element("div");
    field.append(element("dt", label), element("dd", value));
    fields.append(field);
  }
}

function renderCaseVisual(article, record, hasPlayground) {
  const section = article.querySelector("[data-case-visual]");
  const jump = article.querySelector("[data-visual-link]");
  if (!record.visual) {
    section.remove();
    jump.remove();
    return;
  }

  section.id = `visual-${record.id}`;
  jump.href = `#${section.id}`;
  if (!hasPlayground) jump.classList.replace("btn-outline", "btn-primary");
  mountAnnotatedCaseVisual(section, record);
}

function caseLibraryFormats(record) {
  const formats = [];
  if (record.model) formats.push("playground");
  if (record.visual) formats.push("visual");
  if (record.artifact) formats.push("record");
  return formats;
}

function caseLibraryCard(record, target, methodLabels, snapshot) {
  const previews = {
    "kanban-flow": "Workflow board and simulation",
    "time-blocking": "Interactive timeline",
    "pdsa-run-chart": "Interactive run chart",
    "state-capacity": "Interactive capacity comparison",
    "authority-routing": "Decision routing exercise",
    "value-stream": "Interactive value stream",
    "cynefin-ooda": "Invitation test and decision exercise",
    "eisenhower-smart": "Priority and goal-setting exercise",
  };
  const card = element("article", undefined, "case-library-card");
  const link = element("a", "Read case", "case-library-link");
  const heading = element("h3", record.title);
  const methods = element("p", record.methodIds.map(id => methodLabels[id]).join(" · "), "case-library-methods");
  const summary = element("p", record.summary);
  const formats = caseLibraryFormats(record);
  const labels = {
    playground: previews[record.model] ?? "Interactive playground",
    visual: "Annotated visual",
    record: "Sample record",
  };
  const type = formats.map(format => labels[format]).join(" · ") || "Worked example";
  const description = element("span", type, "case-library-type");
  link.id = `preview-${target}`;
  heading.id = `preview-${record.id}`;
  methods.id = `${heading.id}-methods`;
  summary.id = `${heading.id}-summary`;
  description.id = `${heading.id}-format`;
  card.setAttribute("aria-labelledby", heading.id);
  link.href = `#${target}`;
  link.setAttribute("aria-label", `Read case · ${record.title}`);
  link.setAttribute("aria-describedby", [summary.id, methods.id, description.id].join(" "));
  const actions = element("div", undefined, "case-library-actions");
  const jump = element("a", undefined, "case-library-jump");
  jump.id = `${link.id}-jump`;
  actions.append(link);
  if (formats.length) actions.append(jump);
  const diagram = casePreview(record, snapshot, link.id);
  if (diagram) card.append(diagram);
  card.append(description, heading, summary, methods, actions);
  return {record, card, jump, formats};
}

function mountCaseTopics(methodGroups, cards) {
  const filter = document.getElementById("case-topic");
  const format = document.getElementById("case-format");
  const count = document.getElementById("case-count");
  const empty = document.getElementById("case-filter-empty");
  const topics = new Map(methodGroups.map(({id, entryIds}) => [id, new Set(entryIds)]));
  for (const {id, title} of methodGroups) {
    const option = element("option", title);
    option.value = id;
    filter.append(option);
  }

  function update() {
    const methods = topics.get(filter.value);
    const actions = {playground: "Try playground", visual: "Explore visual", record: "View record"};
    let visible = 0;
    for (const {record, card, jump, formats} of cards) {
      const matchesTopic = !methods || record.methodIds.some(id => methods.has(id));
      const matchesFormat = !format.value || formats.includes(format.value);
      card.hidden = !matchesTopic || !matchesFormat;
      if (card.hidden) continue;
      visible += 1;
      // A filtered result should take the reader straight to the format they chose.
      const destination = format.value || formats[0];
      if (destination) {
        jump.href = `#${destination}-${record.id}`;
        jump.textContent = actions[destination];
        jump.setAttribute("aria-label", `${actions[destination]} · ${record.title}`);
      }
    }
    count.textContent = `${visible} of ${cards.length} worked cases`;
    empty.hidden = visible > 0;
  }

  filter.addEventListener("change", update);
  format.addEventListener("change", update);
  document.getElementById("case-filter-reset").addEventListener("click", () => {
    filter.value = "";
    format.value = "";
    update();
    filter.focus();
  });
  update();
}

function mountCases(atlas, modules, methodLabels) {
  const {cases: records, failureAnchors, failureReferences, methodGroups} = atlas;
  const failureLabels = Object.fromEntries(Object.entries(failureAnchors).map(([title, id]) => [id, title]));
  const failuresByCase = new Map();
  for (const [failure, reference] of Object.entries(failureReferences)) {
    for (const id of reference.caseIds) {
      if (!failuresByCase.has(id)) failuresByCase.set(id, []);
      failuresByCase.get(id).push(failure);
    }
  }
  const index = document.getElementById("case-index");
  const list = document.getElementById("case-list");
  const template = document.getElementById("atlas-case-template");
  index.replaceChildren();
  list.replaceChildren();
  const cards = [];

  for (const record of records) {
    const fragment = template.content.cloneNode(true);
    const article = fragment.querySelector("[data-case-article]");
    const heading = article.querySelector("[data-case-title]");
    article.id = `case-${record.id}`;
    heading.id = `${article.id}-title`;
    heading.textContent = record.title;
    article.setAttribute("aria-labelledby", heading.id);
    const module = modules[record.model];
    const baseline = record.baseline ? module?.simulate(record.fixture, record.baseline) : undefined;
    const snapshot = record.board && baseline?.days.find(day => day.day === record.board.day);
    const preview = caseLibraryCard(record, article.id, methodLabels, snapshot);
    index.append(preview.card);
    cards.push(preview);
    const diagram = casePreview(record, snapshot, article.id);
    if (diagram) article.querySelector(".case-header").append(diagram);

    article.querySelector("[data-case-summary]").textContent = record.summary;
    article.querySelector("[data-case-setting]").textContent = record.example.setting;
    const decision = article.querySelector("[data-case-decision]");
    decision.append(element("strong", "Decision "), record.example.decision);
    const steps = article.querySelector("[data-case-steps]");
    for (const step of record.example.steps) steps.append(element("li", step));
    const result = article.querySelector("[data-case-result]");
    result.append(element("strong", "Result "), record.example.result);
    article.querySelector("[data-case-limits]").textContent = record.example.limits;
    renderCaseSources(article.querySelector("[data-case-sources]"), record.sources);
    renderCaseReferences(article.querySelector("[data-case-methods]"), record.methodIds, methodLabels);
    const relatedFailures = failuresByCase.get(record.id) ?? [];
    if (relatedFailures.length) {
      renderCaseReferences(article.querySelector("[data-case-failures]"), relatedFailures, failureLabels);
    } else {
      article.querySelector("[data-case-failure-references]").remove();
    }

    renderCaseVisual(article, record, Boolean(module));
    renderCaseArtifact(article, record, Boolean(module || record.visual));
    if (snapshot) {
      renderCaseBoard(article, record, snapshot);
    } else {
      article.querySelector("[data-case-board]").remove();
    }

    const playground = article.querySelector("[data-case-playground]");
    const playgroundLink = article.querySelector("[data-playground-link]");
    if (module) {
      playground.id = `playground-${record.id}`;
      playgroundLink.href = `#${playground.id}`;
      if (module.beforeExample) article.querySelector("[data-case-example]").before(playground);
    } else {
      playground.remove();
      playgroundLink.remove();
    }
    if (!module && !record.artifact && !record.visual) article.querySelector(".case-actions").remove();
    list.append(fragment);
    if (module) module.mount(playground, record, module.simulate, baseline);
  }

  mountCaseTopics(methodGroups, cards);
  index.hidden = !records.length;
  document.getElementById("cases").hidden = !records.length;
}
