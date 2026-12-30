function referenceBlock(container, title, content) {
  const section = element("section", undefined, "catalog-reference-block");
  section.append(element("h3", title), content);
  container.append(section);
}

function referenceList(values, tag = "ul") {
  const list = element(tag);
  for (const value of values) {
    const item = element("li");
    item.append(value);
    list.append(item);
  }
  return list;
}

function catalogReferenceLink(label, id) {
  const link = element("a", label);
  link.href = `#${id}`;
  return link;
}

const referenceEvidenceTypes = {
  "research-paper": "Research paper",
  "practice-guide": "Practice guide",
  "practice-account": "Practice account",
  "framework-source": "Framework source",
  "atlas-synthesis": "Atlas synthesis",
};

function referenceEvidence(evidence) {
  const detail = element("div", undefined, "catalog-reference-fit");
  detail.append(element("p", evidence.note));
  if (evidence.source) {
    const linkRow = element("p");
    linkRow.append(citationLink(evidence.source.url, evidence.source.label));
    detail.append(linkRow);
  }
  detail.append(element("p", "The badge describes the source for this entry. Judge its relevance to your setting and check what changes.", "mini"));
  return detail;
}

function renderCatalogReference(article, {id, record, reference, cases}, methodLabels, view) {
  const isMethod = view.id === "methods";
  const header = element("header", undefined, "catalog-reference-header");
  const back = catalogReferenceLink(view.back, view.id);
  back.className = "catalog-reference-back";
  const title = element("h2", record.name);
  title.id = `${id}-title`;
  const tags = isMethod ? [record.domain, referenceEvidenceTypes[reference.evidence.type]] : [`${record.severity} severity`];
  header.append(back, cardTags(tags), title, element("p", isMethod ? record.core : record.looks));
  // A connected local bridge can become ready after a bookmarked reference renders.
  const evidence = catalogReferenceLink(isMethod ? "Find evidence for this method" : "Find evidence for this pattern", "boh-evidence");
  evidence.className = "reference-evidence-link";
  evidence.id = `evidence-for-${id}`;
  evidence.dataset.evidenceTitle = record.name;
  evidence.hidden = document.getElementById("boh-evidence").hidden;
  header.append(evidence);
  const workedCases = element("nav", undefined, "catalog-reference-cases");
  const casesHeading = element("h3", "Worked cases");
  casesHeading.id = `${id}-cases`;
  workedCases.setAttribute("aria-labelledby", casesHeading.id);
  const links = cases.map(workedCase => catalogReferenceLink(workedCase.title, `case-${workedCase.id}`));
  workedCases.append(casesHeading, referenceList(links));
  header.append(workedCases);

  const body = element("div", undefined, "catalog-reference-body");
  referenceBlock(body, "Illustrative example", element("p", reference.example));
  referenceBlock(body, isMethod ? "Try it" : "How to recover", referenceList(reference.steps, "ol"));
  referenceBlock(body, "What to check", element("p", reference.check, "callout"));

  const sidebar = element("div", undefined, "catalog-reference-sidebar");
  if (isMethod) {
    referenceBlock(sidebar, "Evidence and scope", referenceEvidence(reference.evidence));
    const fit = element("div", undefined, "catalog-reference-fit");
    appendField(fit, "p", "Best when", record.best);
    appendField(fit, "p", "Use", record.use);
    appendField(fit, "p", "Boundary", record.avoid);
    appendField(fit, "p", "Main risk", record.risk);
    referenceBlock(sidebar, "When it fits", fit);
    referenceBlock(sidebar, "What it produces", referenceList(record.outputs));
  } else {
    referenceBlock(sidebar, "About severity", element("p", "The Atlas rates potential work disruption as low, medium, or high. Use the pattern’s frequency and consequences in your setting to decide when to act."));
    referenceBlock(sidebar, "Why it fails", element("p", record.why));
    referenceBlock(sidebar, "What to use instead", element("p", record.replace));
    const methods = reference.methodIds.map(method => catalogReferenceLink(methodLabels[method], method));
    referenceBlock(sidebar, "Method references", referenceList(methods));
  }
  const layout = element("div", undefined, "catalog-reference-layout");
  layout.append(body, sidebar);
  article.id = id;
  article.setAttribute("aria-labelledby", title.id);
  article.replaceChildren(header, layout);
}

function mountCatalogReferences(atlas, casesByMethod) {
  const methodLabels = Object.fromEntries(Object.entries(atlas.methodAnchors).map(([name, id]) => [id, name]));
  const casesById = new Map(atlas.cases.map(record => [record.id, record]));
  const catalogs = [
    {
      id: "methods", back: "Back to method catalog", labels: atlas.methodAnchors,
      records: atlas.methods, references: atlas.methodReferences,
      related: id => casesByMethod.get(id) ?? [],
    },
    {
      id: "failures", back: "Back to failure patterns", labels: atlas.failureAnchors,
      records: atlas.antiPatterns, references: atlas.failureReferences,
      related: (_id, reference) => reference.caseIds.map(caseId => casesById.get(caseId)),
    },
  ].map(view => {
    const section = document.getElementById(view.id);
    const records = new Map(view.records.map(record => {
      const id = view.labels[record.name];
      const reference = view.references[id];
      return [id, {id, record, reference, cases: view.related(id, reference)}];
    }));
    return {
      id: view.id, back: view.back, section, records,
      index: section.querySelector("[data-reference-index]"),
      article: section.querySelector("[data-reference-detail]"),
      indexLabel: section.getAttribute("aria-labelledby"),
    };
  });

  return function showReference(id) {
    for (const view of catalogs) {
      const match = view.records.get(id);
      if (match && view.article.id !== match.id) {
        renderCatalogReference(view.article, match, methodLabels, view);
      }
      view.section.setAttribute("aria-labelledby", match ? `${id}-title` : view.indexLabel);
      view.index.hidden = Boolean(match);
      view.article.hidden = !match;
    }
  };
}
