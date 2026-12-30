function fillTable(id, records, cells) {
  const rows = document.getElementById(id).tBodies[0];
  for (const record of records) {
    const row = rows.insertRow();
    for (const content of cells(record)) row.insertCell().append(content);
  }
}

function citationLink(url, label = url) {
  let target;
  try {
    target = new URL(url);
  } catch {
    return label;
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") return label;
  const link = element("a", label);
  link.href = target.href;
  return link;
}

function decisionSymptom(rule) {
  if (!rule.caseId) return rule.symptom;
  const link = element("a", rule.symptom, "decision-case-link");
  link.href = `#case-${rule.caseId}`;
  return link;
}

function renderDecisionCard(rule) {
  const card = element("article", undefined, "card decision-card");
  card.id = `decision-${rule.id}`;
  card.tabIndex = -1;
  const title = element("h3", rule.symptom);
  title.id = `${card.id}-title`;
  card.setAttribute("aria-labelledby", title.id);
  card.append(title, element("p", rule.diagnosis, "muted"));

  const actions = element("dl", undefined, "decision-options");
  for (const [label, value] of [["Recommended", rule.primary], ["First step", rule.first], ["Also consider", rule.secondary]]) {
    const group = element("div");
    group.append(element("dt", label), element("dd", value));
    actions.append(group);
  }
  card.append(actions);
  if (rule.caseId) {
    const link = element("a", "Open worked case", "decision-card-link");
    link.href = `#case-${rule.caseId}`;
    link.setAttribute("aria-label", `Open worked case for ${rule.symptom}`);
    card.append(link);
  }
  return card;
}

function mountDecisionTables({selectionRules}) {
  document.getElementById("decision-guide-list").replaceChildren(...selectionRules.map(renderDecisionCard));
  fillTable("chooserTable", selectionRules, rule => [
    decisionSymptom(rule), rule.diagnosis, element("strong", rule.primary), rule.secondary, rule.first,
  ]);
}
