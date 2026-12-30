function createLensMethods(ids, methodLabels) {
  const links = element("ul", undefined, "diagnostic-lens-methods");
  for (const id of ids) {
    const link = element("a", methodLabels[id]);
    link.href = `#${id}`;
    const item = element("li");
    item.append(link);
    links.append(item);
  }
  const group = element("div", undefined, "diagnostic-lens-group");
  group.append(element("h4", "Methods to try"), links);
  return group;
}

function createLensCases(ids, casesById) {
  const links = element("ul", undefined, "diagnostic-lens-cases");
  links.setAttribute("aria-label", "Worked cases");
  links.setAttribute("role", "list");
  for (const id of ids) {
    const record = casesById.get(id);
    const format = record.model ? "Interactive playground" : record.artifact ? "Sample record" : "Worked example";
    const marker = element("span", "→", "diagnostic-case-arrow");
    marker.setAttribute("aria-hidden", "true");
    const link = element("a");
    link.href = `#case-${id}`;
    link.append(
      element("span", format, "diagnostic-case-format"),
      element("span", record.title, "diagnostic-case-title"),
      marker,
    );
    const item = element("li");
    item.append(link);
    links.append(item);
  }
  return links;
}

function createLensPanel(lens, methodLabels, casesById) {
  const tabId = `lens-${lens.id}`;
  const tab = element("a", undefined, "diagnostic-lens-tab");
  tab.id = tabId;
  tab.href = `#${tabId}`;
  tab.dataset.lensId = lens.id;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", `${tabId}-detail`);
  tab.append(
    element("span", lens.label, "diagnostic-lens-label"),
    element("span", lens.title, "diagnostic-lens-title"),
  );

  const detail = element("section", undefined, "diagnostic-lens-panel");
  detail.id = `${tabId}-detail`;
  detail.dataset.lensPanel = lens.id;
  detail.setAttribute("role", "tabpanel");
  detail.setAttribute("aria-labelledby", tabId);
  detail.tabIndex = 0;
  const intro = element("div", undefined, "diagnostic-lens-intro");
  intro.append(
    element("p", lens.label, "diagnostic-lens-label"),
    element("h3", lens.title),
  );
  if (lens.caseIds.length) intro.append(createLensCases(lens.caseIds, casesById));
  intro.append(element("p", lens.description, "diagnostic-lens-description"));
  const cues = element("ul", undefined, "diagnostic-lens-cues");
  for (const symptom of lens.symptoms) cues.append(element("li", symptom));
  const symptoms = element("div", undefined, "diagnostic-lens-group");
  symptoms.append(element("h4", "What to look for"), cues);

  detail.append(
    intro,
    symptoms,
    createLensMethods(lens.methodIds, methodLabels),
  );
  return {tab, detail};
}

function mountDiagnosticMap(lenses, methodLabels, cases) {
  const tabList = document.getElementById("lens-tabs");
  const details = document.getElementById("lens-details");
  const casesById = new Map(cases.map(record => [record.id, record]));
  const views = lenses.map(lens => createLensPanel(lens, methodLabels, casesById));
  if (!views.length) return;

  function selectLens(index) {
    for (const [position, {tab, detail}] of views.entries()) {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      detail.hidden = !selected;
    }
  }

  function showHash() {
    const match = views.findIndex(({tab}) => tab.hash === window.location.hash);
    if (match >= 0) selectLens(match);
  }

  function activate(index, historyMethod) {
    selectLens(index);
    const {tab} = views[index];
    if (tab.hash === window.location.hash) return;
    try {
      window.history[historyMethod](window.history.state, "", tab.hash);
      // History writes skip hashchange. Let the portfolio update its share link too.
      window.dispatchEvent(new Event("atlas:destination"));
    } catch {
      window.location.hash = tab.hash;
    }
  }

  for (const [index, {tab, detail}] of views.entries()) {
    tabList.append(tab);
    details.append(detail);
    tab.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(index, "pushState");
      const firstAction = detail.querySelector(".diagnostic-lens-cases a") ?? detail;
      const panelIsBelowTabs = details.getBoundingClientRect().top > tabList.getBoundingClientRect().top;
      if (event.detail && panelIsBelowTabs && firstAction.getBoundingClientRect().bottom > window.innerHeight) {
        detail.scrollIntoView({block: "start"});
      }
    });
    tab.addEventListener("keydown", event => {
      if (event.key === " ") {
        event.preventDefault();
        activate(index, "pushState");
        return;
      }
      const shifts = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2};
      let target;
      if (event.key === "Home") target = 0;
      else if (event.key === "End") target = views.length - 1;
      else if (Object.hasOwn(shifts, event.key)) {
        target = (index + shifts[event.key] + views.length) % views.length;
      } else return;
      event.preventDefault();
      activate(target, "replaceState");
      views[target].tab.focus();
    });
  }

  selectLens(0);
  showHash();
  window.addEventListener("hashchange", showHash);
}
