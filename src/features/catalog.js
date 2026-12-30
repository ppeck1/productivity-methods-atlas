function cardTags(tags) {
  const row = element("div", undefined, "pillrow");
  for (const tag of tags) row.append(element("span", tag, "tag"));
  return row;
}

function labelCatalogCard(article, title, anchor) {
  title.id = `preview-${anchor}-title`;
  article.setAttribute("aria-labelledby", title.id);
}

function openCatalogReference(name, anchor) {
  const link = catalogReferenceLink("Open reference", anchor);
  link.id = `preview-${anchor}-open`;
  link.className = "catalog-card-reference";
  link.setAttribute("aria-label", `Open reference for ${name}`);
  return link;
}

function methodCaseLinks(cases, anchor) {
  const group = element("div", undefined, "method-case-links");
  group.append(element("p", cases.length === 1 ? "Worked case" : "Worked cases"));
  const list = element("ul");
  for (const record of cases) {
    const link = element("a", record.title);
    link.id = `preview-${anchor}-case-${record.id}`;
    link.href = `#case-${record.id}`;
    const row = element("li");
    row.append(link);
    list.append(row);
  }
  group.append(list);
  return group;
}

function methodCard(method, anchor, cases) {
  const article = element("article", undefined, "card method col-4");
  const title = element("h4", method.name);
  labelCatalogCard(article, title, anchor);
  article.append(cardTags([method.domain]), title);
  appendField(article, "p", "Best when", method.best, "catalog-card-summary");
  article.append(openCatalogReference(method.name, anchor));

  const details = element("details", undefined, "catalog-card-details");
  const notes = element("ul");
  appendField(notes, "li", "Main risk:", method.risk);
  appendField(notes, "li", "Use:", method.use);
  appendField(notes, "li", "Avoid:", method.avoid);
  appendField(notes, "li", "Outputs:", method.outputs.join(", "));
  details.append(element("summary", cases.length ? "Notes and worked cases" : "Operating notes"), notes, cardTags(method.tags));
  if (cases.length) details.append(methodCaseLinks(cases, anchor));
  article.append(details);
  return article;
}

function antiPatternCard(pattern, anchor) {
  const article = element("article", undefined, "card anti col-4");
  const title = element("h4", pattern.name);
  labelCatalogCard(article, title, anchor);
  article.append(title, element("p", pattern.looks, "catalog-card-summary"));
  article.append(openCatalogReference(pattern.name, anchor));

  const details = element("details", undefined, "catalog-card-details");
  details.append(element("summary", "Why it fails and what to use instead"));
  appendField(details, "p", "Why it fails:", pattern.why);
  appendField(details, "p", "Replace with:", pattern.replace);
  article.append(details);
  return article;
}

function mountCatalog({gridId, searchId, filterId, countId, topicsId, catalog, groups, anchors, categories, renderCard, label}) {
  const grid = document.getElementById(gridId);
  const search = document.getElementById(searchId);
  const filter = document.getElementById(filterId);
  const count = document.getElementById(countId);
  const topics = document.getElementById(topicsId);
  const filterPanel = filter.closest(".catalog-filters");
  const filterLabel = filterPanel.querySelector("[data-catalog-filter-label]");
  const compact = window.matchMedia("(max-width: 860px)");
  const setFilterDefault = () => { filterPanel.open = !compact.matches; };
  compact.addEventListener("change", setFilterDefault);
  setFilterDefault();
  let activeTopic = "";
  const detailControls = document.querySelectorAll(`[data-details-target="${gridId}"]`);
  for (const category of categories) {
    const option = element("option", category);
    option.value = category;
    filter.append(option);
  }
  const topicButtons = new Map();
  for (const [id, title] of [["", "All topics"], ...groups.map(group => [group.id, group.title])]) {
    const button = element("button", title, "btn catalog-topic");
    button.type = "button";
    button.addEventListener("click", () => {
      activeTopic = id;
      render();
    });
    topics.append(button);
    topicButtons.set(id, button);
  }

  function clearFilters() {
    search.value = "";
    filter.value = "all";
    activeTopic = "";
    render();
  }

  function render() {
    const matches = new Map(catalog.select(search.value, filter.value).map(record => [anchors[record.name], record]));
    const visible = [];
    let resultCount = 0;
    for (const group of groups) {
      if (activeTopic && activeTopic !== group.id) continue;
      const entries = group.entryIds.filter(id => matches.has(id));
      if (entries.length === 0) continue;
      resultCount += entries.length;
      const section = element("section", undefined, "catalog-group");
      const title = element("h3", group.title);
      title.id = `${gridId}-${group.id}-title`;
      section.setAttribute("aria-labelledby", title.id);
      const heading = element("div", undefined, "catalog-group-heading");
      heading.append(title, element("p", group.description));
      const groupGrid = element("div", undefined, "catalog-grid");
      groupGrid.append(...entries.map(id => renderCard(matches.get(id), id)));
      section.append(heading, groupGrid);
      visible.push(section);
    }
    for (const [id, button] of topicButtons) button.setAttribute("aria-pressed", String(id === activeTopic));
    const activeFilters = Number(Boolean(activeTopic)) + Number(filter.value !== "all");
    filterLabel.textContent = activeFilters ? `Filters (${activeFilters} active)` : "Filters";
    count.textContent = `${resultCount} of ${catalog.total} ${label}`;
    for (const button of detailControls) button.disabled = resultCount === 0;
    if (resultCount) {
      grid.replaceChildren(...visible);
      return;
    }

    const empty = element("div", undefined, "card empty-state col-12");
    const reset = element("button", "Clear filters", "btn");
    reset.type = "button";
    reset.addEventListener("click", () => {
      clearFilters();
      search.focus();
    });
    empty.append(element("p", `No ${label} match your filters.`), reset);
    grid.replaceChildren(empty);
  }

  search.addEventListener("input", render);
  filter.addEventListener("change", render);
  for (const button of detailControls) {
    button.addEventListener("click", () => {
      for (const details of grid.querySelectorAll("details")) {
        details.open = button.dataset.detailsOpen === "true";
      }
    });
  }
  render();
}

function mountCatalogs(atlas) {
  const {methods, antiPatterns, methodAnchors, failureAnchors, methodGroups, failureGroups, cases} = atlas;
  const methodCatalog = createCatalog(methods, "domain");
  const failureCatalog = createCatalog(antiPatterns, "severity");
  const severityOrder = ["High", "Medium", "Low"];
  const casesByMethod = new Map();
  for (const record of cases) {
    for (const id of record.methodIds) {
      if (!casesByMethod.has(id)) casesByMethod.set(id, []);
      casesByMethod.get(id).push(record);
    }
  }

  mountCatalog({
    gridId: "methodGrid", searchId: "search", filterId: "domainFilter", countId: "method-count",
    topicsId: "method-topics", groups: methodGroups, anchors: methodAnchors,
    catalog: methodCatalog, categories: methodCatalog.categories,
    renderCard: (method, anchor) => methodCard(method, anchor, casesByMethod.get(anchor) ?? []), label: "methods",
  });
  mountCatalog({
    gridId: "antiGrid", searchId: "antiSearch", filterId: "sevFilter", countId: "anti-count",
    topicsId: "failure-topics", groups: failureGroups, anchors: failureAnchors,
    catalog: failureCatalog,
    categories: [
      ...severityOrder.filter(severity => failureCatalog.categories.includes(severity)),
      ...failureCatalog.categories.filter(severity => !severityOrder.includes(severity)),
    ],
    renderCard: antiPatternCard, label: "failure patterns",
  });
  return {showReference: mountCatalogReferences(atlas, casesByMethod)};
}
