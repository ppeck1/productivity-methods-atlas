const atlasSearchStopWords = new Set([
  "a", "an", "and", "are", "at", "can", "did", "do", "does", "for", "how", "i", "in", "is", "it", "my",
  "of", "on", "or", "our", "should", "that", "the", "this", "to", "was", "we", "were", "what", "which", "with", "you", "your",
]);

// A general focus complaint can mean interruptions or a change in capacity.
const atlasFocusAliases = ["can't focus", "cannot focus", "can't concentrate", "cannot concentrate", "trouble focusing", "trouble concentrating"];
const atlasCaseSearchAliases = {
  "time-blocking": [...atlasFocusAliases, "distractions", "distraction", "distracted", "constant interruptions", "keep losing focus"],
  "state-capacity": [...atlasFocusAliases, "afternoon slump", "too tired to focus", "can't focus in the afternoon", "low energy after lunch", "overwhelmed"],
  "eisenhower-smart": ["overwhelmed", "too much to do", "where do I start", "what to prioritize"],
  "meeting-reset": ["meeting overload", "too many meetings", "back to back meetings", "overwhelmed by meetings", "overwhelmed with meetings"],
  "knowledge-handoff": ["why did we decide this", "why did we choose this", "nobody remembers why we decided this", "why was this decision made", "lost the decision rationale"],
  "authority-routing": ["who approves", "who has final sign-off", "who should sign off", "how do I unblock an approval", "my approver is out"],
  "safety-stop-check": ["I spotted a mistake before sending", "I found the wrong date in the print proof", "caught an error before release", "wrong version about to go out"],
};

function normalizeAtlasSearch(value) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/['‘’]/g, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
}

function atlasSearchWordForm(word) {
  if (/^approv(?:e[drs]?|ers|ing|als?)$/.test(word)) return "approve";
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && /[^su]s$/.test(word)) return word.slice(0, -1);
  return word;
}

function buildAtlasSearchIndex(atlas) {
  const {methods, antiPatterns, cases, lenses, selectionRules, methodAnchors, failureAnchors,
    methodReferences = {}, failureReferences = {}} = atlas;
  const methodNames = Object.fromEntries(Object.entries(methodAnchors).map(([name, id]) => [id, name]));
  const caseNames = Object.fromEntries(cases.map(({ id, title }) => [id, title]));
  const entries = [];

  function add(href, type, title, summary, keywords, body, aliases = []) {
    const normalize = values => normalizeAtlasSearch(values.flat().filter(Boolean).join(" "));
    const searchTitle = normalizeAtlasSearch(title);
    entries.push({
      href,
      type,
      title,
      summary,
      searchTitle,
      titleWords: searchTitle.split(" "),
      keywordWords: normalize(keywords).split(" "),
      bodyWords: normalize(body).split(" "),
      aliases: aliases.map(normalizeAtlasSearch),
    });
  }

  for (const method of methods) {
    const id = methodAnchors[method.name];
    const {example, steps, check} = methodReferences[id] ?? {};
    add(`#${id}`, "Method", method.name, method.core,
      [method.domain, method.tags, method.outputs], [method.best, method.core, method.use, method.risk, method.avoid, example, steps, check]);
  }
  for (const record of cases) {
    add(`#case-${record.id}`, "Worked case", record.title, record.summary,
      [record.methodIds.map(id => methodNames[id]), record.searchTerms, record.model && "interactive playground",
        record.visual && "annotated visual"],
      [record.summary, record.example.setting, record.example.decision, record.example.steps, record.example.result,
        record.visual?.title, record.artifact?.title, record.artifact?.fields.map(({label, value}) => `${label} ${value}`)],
      atlasCaseSearchAliases[record.id]);
  }
  for (const lens of lenses) {
    add(`#lens-${lens.id}`, "Diagnostic lens", lens.title, lens.description,
      [lens.label, lens.symptoms], [lens.description]);
  }
  for (const rule of selectionRules) {
    add(`#decision-${rule.id}`, "Decision guide", rule.symptom, rule.first,
      [rule.primary, rule.secondary, caseNames[rule.caseId]], [rule.diagnosis, rule.first]);
  }
  for (const pattern of antiPatterns) {
    const id = failureAnchors[pattern.name];
    const {example, steps, check} = failureReferences[id] ?? {};
    add(`#${id}`, "Failure pattern", pattern.name, pattern.looks,
      [pattern.severity], [pattern.looks, pattern.why, pattern.replace, example, steps, check]);
  }
  return entries;
}

function searchAtlas(index, query, {workedCasesOnly = false, partial = false} = {}) {
  const phrase = normalizeAtlasSearch(query);
  if (!phrase) return [];

  const words = [...new Set(phrase.split(" "))];
  const terms = words.filter(word => !atlasSearchStopWords.has(word));
  if (terms.length === 0) return [];
  const paddedPhrase = ` ${phrase} `;
  const minimumRelated = Math.max(2, Math.ceil(terms.length * .6));

  const ranked = [];

  function match(words, term, exact, prefix) {
    if (words.includes(term)) return exact;
    if (term.length < 2) return 0;
    const form = atlasSearchWordForm(term);
    return words.some(word => word.startsWith(term) || atlasSearchWordForm(word) === form) ? prefix : 0;
  }

  for (const entry of index) {
    if (workedCasesOnly && entry.type !== "Worked case") continue;
    const scores = terms.map(term =>
      match(entry.titleWords, term, 12, 8) || match(entry.keywordWords, term, 6, 4) || match(entry.bodyWords, term, 2, 1),
    );
    const matched = scores.filter(Boolean).length;
    // Prefer a specific phrase ("can't focus in the afternoon") to its shorter match.
    let aliasBonus = 0;
    for (const alias of entry.aliases) {
      if (paddedPhrase.includes(` ${alias} `)) aliasBonus = Math.max(aliasBonus, 34 + 3 * alias.split(" ").length);
    }
    if (partial) {
      if (matched < minimumRelated) continue;
      if (!scores.some(score => score >= 4) && scores.filter(score => score === 2).length < 3) continue;
    } else if (matched !== terms.length && !aliasBonus) {
      continue;
    }

    let titleBonus = 0;
    if (entry.searchTitle === phrase) titleBonus = 100;
    else if (` ${entry.searchTitle} `.includes(` ${phrase} `)) titleBonus = 40;
    const score = titleBonus + aliasBonus + scores.reduce((total, value) => total + value, 0);
    ranked.push({entry, score, matched});
  }

  ranked.sort((left, right) => (partial ? right.matched - left.matched : 0) ||
    right.score - left.score || left.entry.title.localeCompare(right.entry.title));
  return (partial ? ranked.slice(0, 5) : ranked).map(({entry}) => entry);
}

function mountAtlasSearch(atlas) {
  const root = document.getElementById("atlas-global-search");
  const form = root.querySelector("form");
  const input = document.getElementById("atlas-search-input");
  const fullHint = input.placeholder;
  const narrow = window.matchMedia("(max-width: 480px)");
  function updateHint() {
    input.placeholder = narrow.matches ? "Search the Atlas" : fullHint;
  }
  updateHint();
  narrow.addEventListener("change", updateHint);
  const clear = document.getElementById("atlas-search-clear");
  const shortcut = root.querySelector(".atlas-search-shortcut");
  const panel = document.getElementById("atlas-search-results");
  const summary = document.getElementById("atlas-search-summary");
  const status = document.getElementById("atlas-search-status");
  const list = document.getElementById("atlas-search-list");
  const empty = document.getElementById("atlas-search-empty");
  const examples = document.getElementById("atlas-search-examples");
  const scopes = [...panel.querySelectorAll("[data-search-scope]")];
  const more = document.getElementById("atlas-search-more");
  const index = buildAtlasSearchIndex(atlas);
  const pageSize = 8;
  let matches = [];
  let workedCasesOnly = false;

  function close() {
    panel.hidden = true;
  }

  function renderResult(entry) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const text = document.createElement("span");
    const title = document.createElement("span");
    const type = document.createElement("span");
    link.href = entry.href;
    text.className = "atlas-search-result-copy";
    title.className = "atlas-search-result-title";
    title.textContent = entry.title;
    type.className = "atlas-search-result-type";
    type.textContent = entry.type;
    text.append(title);
    if (entry.summary) {
      const detail = document.createElement("span");
      detail.className = "atlas-search-result-context";
      detail.textContent = entry.summary;
      text.append(detail);
    }
    link.append(text, type);
    item.append(link);
    return item;
  }

  function showMore(focusNewResults = false) {
    const visible = list.childElementCount;
    const next = matches.slice(visible, visible + pageSize);
    list.append(...next.map(renderResult));
    const remaining = matches.length - list.childElementCount;
    more.hidden = remaining === 0;
    more.textContent = `Show ${Math.min(pageSize, remaining)} more results`;
    if (focusNewResults) list.children[visible]?.querySelector("a").focus();
  }

  function populate(announce = false) {
    const query = input.value.trim();
    clear.hidden = !input.value;
    shortcut.hidden = Boolean(input.value);

    matches = searchAtlas(index, query, {workedCasesOnly});
    let related = false;
    if (query && !matches.length) {
      matches = searchAtlas(index, query, {workedCasesOnly, partial: true});
      related = matches.length > 0;
    }
    list.replaceChildren();
    empty.hidden = !query || matches.length > 0;
    examples.hidden = matches.length > 0;
    const resultCount = matches.length;
    const countText = `${resultCount} ${related ? "related " : ""}${resultCount === 1 ? "result" : "results"}`;
    const message = resultCount ? countText : "No results";
    summary.textContent = query ? (related ? `No exact results. Showing ${countText}.` : message) : "Try a work symptom";
    if (announce) {
      const scope = workedCasesOnly ? "Worked cases" : "All results";
      const result = related ? `No exact results for ${query}. Showing ${countText}.` : `${message} for ${query}.`;
      status.textContent = query ? `${scope}. ${result}` : `${scope}.`;
    }
    panel.hidden = false;
    panel.scrollTop = 0;
    showMore();
  }

  input.addEventListener("input", () => populate(true));
  input.addEventListener("focus", () => populate());
  input.addEventListener("click", () => {
    if (panel.hidden) populate();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (panel.hidden) populate(true);
    (list.querySelector("a") ?? scopes[0]).focus();
  });
  clear.addEventListener("click", () => {
    input.value = "";
    input.focus();
    populate();
    close();
    status.textContent = "Search cleared.";
  });
  for (const scope of scopes) {
    scope.addEventListener("click", () => {
      workedCasesOnly = scope.dataset.searchScope === "cases";
      for (const button of scopes) button.setAttribute("aria-pressed", String(button === scope));
      populate(true);
    });
  }
  examples.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    input.value = button.textContent;
    input.focus();
    populate(true);
  });
  more.addEventListener("click", () => showMore(true));
  list.addEventListener("click", event => {
    if (event.target.closest("a") && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) close();
  });
  root.addEventListener("focusout", event => {
    if (!root.contains(event.relatedTarget)) close();
  });
  window.addEventListener("hashchange", close);
  document.addEventListener("pointerdown", event => {
    if (!root.contains(event.target)) close();
  });

  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      input.focus();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    if (event.target === input && panel.hidden) populate();
    if (panel.hidden) return;
    const results = [...list.querySelectorAll("a")];
    const options = [input, ...(results.length ? results : scopes)];
    if (!more.hidden) options.push(more);
    const current = options.indexOf(event.target);
    const next = event.key === "ArrowDown" ? current + 1 : current - 1;
    if (current < 0 || !options[next]) return;
    event.preventDefault();
    options[next].focus();
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
        root.closest("[inert]") || event.target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    event.preventDefault();
    input.focus();
  });
}
