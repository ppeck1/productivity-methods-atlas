const referenceMethodAliases = {
  gtd: "Getting Things Done (GTD)",
  pomodoro: "Pomodoro Technique",
  lean: "Lean / Toyota Production System",
  checklists: "Checklists / SOPs",
};

const referenceSourceGroups = [
  {title: "Method guides", hosts: ["kanban.university", "gettingthingsdone.com", "scrumguides.org", "sps.columbia.edu"]},
  {title: "Research and explainers", hosts: ["apa.org", "arxiv.org"]},
  {title: "Workplace and safety context", hosts: ["cdc.gov"]},
];

function referenceMethodLink(name, anchors) {
  const key = name.toLowerCase();
  const anchor = anchors.get((referenceMethodAliases[key] ?? name).toLowerCase());
  if (!anchor) return name;
  const link = element("a", name);
  link.href = `#${anchor}`;
  return link;
}

function mountFailureMatrix(records, methodAnchors) {
  const anchors = new Map(Object.entries(methodAnchors).map(([name, anchor]) => [name.toLowerCase(), anchor]));
  const ordered = [...records].sort((left, right) => left.method.localeCompare(right.method, "en"));
  const filter = document.getElementById("matrix-method");
  const count = document.getElementById("matrix-count");
  const list = document.getElementById("matrix-cards");

  const cards = ordered.map(record => {
    const option = element("option", record.method);
    option.value = record.method;
    filter.append(option);

    const card = element("article", undefined, "card reference-matrix-card");
    const title = element("h3");
    title.textContent = record.method;
    const notes = element("dl", undefined, "reference-matrix-notes");
    for (const [label, text] of [["Breaks when", record.does_not_work_when], ["How to adapt", record.salvage]]) {
      const note = element("div");
      note.append(element("dt", label), element("dd", text));
      notes.append(note);
    }
    card.append(title, notes);
    const reference = referenceMethodLink(record.method, anchors);
    if (typeof reference !== "string") {
      reference.className = "catalog-card-reference";
      reference.textContent = "Open method reference";
      reference.setAttribute("aria-label", `Open method reference for ${record.method}`);
      card.append(reference);
    }
    return {card, method: record.method};
  });
  list.replaceChildren(...cards.map(({card}) => card));

  function filterCards() {
    let visible = 0;
    for (const {card, method} of cards) {
      card.hidden = Boolean(filter.value) && filter.value !== method;
      if (!card.hidden) visible += 1;
    }
    count.textContent = `${visible} of ${records.length} methods`;
  }

  filter.addEventListener("change", filterCards);
  filterCards();

  fillTable("failTable", ordered, record => [
    referenceMethodLink(record.method, anchors), record.does_not_work_when, record.salvage,
  ]);
}

function referenceSourceHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function referenceSourceList(sources) {
  const list = element("ul", undefined, "reference-links");
  for (const source of sources) {
    const entry = element("li");
    entry.append(citationLink(source.url, source.label));
    if (source.note) entry.append(element("p", source.note, "muted"));
    list.append(entry);
  }
  return list;
}

function mountSourceNotes(sources, cases) {
  const groups = referenceSourceGroups.map(group => ({...group, sources: []}));
  const other = {title: "Additional background", sources: []};
  for (const source of sources) {
    const host = referenceSourceHost(source.url);
    const group = groups.find(candidate => candidate.hosts.includes(host)) ?? other;
    group.sources.push(source);
  }
  const sourceCards = [...groups, other].filter(group => group.sources.length).map(group => {
    const card = element("article", undefined, "card reference-source-card");
    card.append(element("h4", group.title), referenceSourceList(group.sources));
    return card;
  });
  document.getElementById("source-groups").replaceChildren(...sourceCards);

  const caseCards = cases.filter(record => record.sources.length).map(record => {
    const card = element("article", undefined, "card reference-source-card");
    const link = element("a", record.title);
    const title = element("h4");
    link.href = `#case-${record.id}`;
    title.append(link);
    card.append(title, referenceSourceList(record.sources));
    return card;
  });
  document.getElementById("case-source-groups").replaceChildren(...caseCards);

  fillTable("sourceTable", sources, source => [source.label, citationLink(source.url)]);
}

function mountReferenceViews({failureMatrix, methodAnchors, sources, cases}) {
  mountFailureMatrix(failureMatrix, methodAnchors);
  mountSourceNotes(sources, cases);
}
