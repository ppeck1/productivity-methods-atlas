const atlas = JSON.parse(document.getElementById("atlas-data").textContent);
const methodLabels = Object.fromEntries(Object.entries(atlas.methodAnchors).map(([label, anchor]) => [anchor, label]));
const caseModules = {
  "kanban-flow": {simulate: simulateKanbanFlow, mount: mountCasePlayground},
  "time-blocking": {simulate: simulateTimeBlocking, mount: mountTimeBlockingPlayground},
  "pdsa-run-chart": {simulate: simulatePdsaRunChart, mount: mountPdsaRunChartPlayground},
  "state-capacity": {simulate: simulateStateCapacity, mount: mountStateCapacityPlayground},
  "authority-routing": {simulate: simulateAuthorityRouting, mount: mountAuthorityRoutingPlayground},
  "value-stream": {simulate: simulateValueStream, mount: mountValueStreamPlayground},
  "cynefin-ooda": {mount: mountCynefinOodaPlayground, beforeExample: true},
  "eisenhower-smart": {mount: mountEisenhowerSmartPlayground, beforeExample: true},
};

const catalogs = mountCatalogs(atlas);
mountDecisionTables(atlas);
mountReferenceViews(atlas);
mountCases(atlas, caseModules, methodLabels);
document.getElementById("cases-nav").hidden = !atlas.cases.length;
mountDiagnosticMap(atlas.lenses, methodLabels, atlas.cases);
mountAtlasSearch(atlas);
mountFieldGuide(atlas);
mountAtlasShell();
mountAtlasRoutes(catalogs);
mountOperatingModel();
mountEvidence();
document.getElementById("print-atlas").addEventListener("click", () => window.print());
