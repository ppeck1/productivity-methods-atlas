function mountAtlasRoutes({showReference}) {
  const main = document.getElementById("main-content");
  const sections = new Map([...main.children].filter(node => node.matches("section[id]")).map(node => [node.id, node]));
  const caseView = sections.get("cases");
  const caseCards = [...caseView.querySelectorAll(".case-article")];
  const entries = new Map();
  const visit = Math.random().toString(36);
  let pendingClick = null;

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  function currentEntry() {
    const marker = history.state?.atlasEntry;
    if (marker?.visit === visit && marker.hash === location.hash) return entries.get(marker.key);
  }

  function remember() {
    const existing = currentEntry();
    if (existing) return existing;
    const key = entries.size;
    const entry = {};
    try {
      history.replaceState({...history.state, atlasEntry: {visit, key, hash: location.hash}}, "");
      entries.set(key, entry);
    } catch {
      // Leave native fragment navigation available when history state cannot be written.
    }
    return entry;
  }

  function detailId(element) {
    return element?.closest(".case-article, [data-reference-detail]")?.id;
  }

  function listHash(link) {
    if (link.closest(".atlas-featured")) return "#top";
    if (link.closest("#case-index")) return "#cases";
    if (link.closest("[data-reference-index]")) return `#${main.dataset.atlasView}`;
  }

  function restorePlace(place) {
    const link = place.link.isConnected ? place.link : document.getElementById(place.link.id);
    if (!link?.getClientRects().length || link.closest("[inert]")) return false;

    const {top} = link.getBoundingClientRect();
    window.scrollTo({top: window.scrollY + top - place.offset, behavior: "instant"});
    link.focus({preventScroll: true});
    const rect = link.getBoundingClientRect();
    const toolbarBottom = document.querySelector(".atlas-toolbar")?.getBoundingClientRect().bottom ?? 0;
    if (rect.top < toolbarBottom || rect.bottom > window.innerHeight) {
      link.scrollIntoView({block: "center", behavior: "instant"});
    }
    return true;
  }

  function render({click, restore, traversed = false} = {}) {
    const id = location.hash.slice(1);
    if (id === main.id && main.dataset.atlasView) return false;
    showReference(id);
    const destination = document.getElementById(id);

    const page = destination?.closest("#main-content > section[id]");
    const active = page && !page.hidden ? page : sections.get("top");
    const currentCase = active === caseView ? destination?.closest(".case-article") : null;
    caseView.dataset.caseView = currentCase ? "detail" : "library";
    for (const card of caseCards) card.classList.toggle("is-current-case", card === currentCase);

    main.dataset.atlasView = active.id;
    for (const section of sections.values()) section.classList.toggle("is-atlas-view", section === active);
    document.dispatchEvent(new CustomEvent("atlas:route", {detail: {section: active.id}}));

    // Carry a list origin through jumps within the same detail, such as a case's playground.
    const detail = detailId(destination);
    if (click && detail) {
      const origin = click.listOrigin ?? (detail === click.detail ? click.detailOrigin : undefined);
      if (origin) remember().origin = origin;
    }
    if (restore && restorePlace(restore)) return true;
    if ((!id && !traversed) || id === main.id) return false;
    const isStart = !page || page !== active || destination === active;
    const focus = isStart ? active.querySelector("h1, h2") : destination;
    if (focus && !focus.matches("a, button, input, select, textarea, [tabindex]")) focus.tabIndex = -1;
    // Keep the tab order at the shared exercise on a fresh page load.
    const focusOptions = {preventScroll: true};
    if (!click && !traversed && focus?.tabIndex === -1) focusOptions.focusVisible = false;
    focus?.focus(focusOptions);
    if (isStart) {
      window.scrollTo({top: 0, behavior: "instant"});
    } else {
      destination.scrollIntoView({block: "start", behavior: "instant"});
    }
    return true;
  }

  window.addEventListener("hashchange", event => {
    if (event.newURL !== location.href) return;
    const click = pendingClick?.from === event.oldURL && pendingClick.to === event.newURL ? pendingClick : undefined;
    pendingClick = null;
    // The direct return links should create a normal history entry just like other links.
    render({click, restore: click ? click.restore : currentEntry()?.place, traversed: true});
  });
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href^='#']");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;

    if (link.hash === location.hash) {
      if (render()) event.preventDefault();
      return;
    }

    const list = listHash(link);
    const detail = detailId(link);
    const detailOrigin = currentEntry()?.origin;
    const place = list || detail ? {link, offset: link.getBoundingClientRect().top, list} : undefined;
    if (place) remember().place = place;
    pendingClick = {
      from: location.href,
      to: link.href,
      listOrigin: list ? place : undefined,
      detail,
      detailOrigin,
      restore: detailOrigin?.list === link.hash && link.matches(".case-return, .catalog-reference-back") ? detailOrigin : undefined,
    };
  });
  const evidence = sections.get("boh-evidence");
  new MutationObserver(() => {
    if (location.hash === "#boh-evidence") render();
  }).observe(evidence, {attributes: true, attributeFilter: ["hidden"]});
  render();
}
