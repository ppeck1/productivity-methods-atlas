function mountAtlasShell() {
  const layout = document.getElementById("atlas-layout");
  const sidebar = document.getElementById("atlas-sidebar");
  const content = document.getElementById("atlas-content");
  const main = document.getElementById("main-content");
  const toggle = document.getElementById("atlas-menu-toggle");
  const close = document.getElementById("atlas-menu-close");
  const scrim = document.getElementById("atlas-menu-scrim");
  const context = document.getElementById("atlas-toolbar-context");
  const links = [...sidebar.querySelectorAll(".atlas-side-link")];
  const mobile = window.matchMedia("(max-width: 860px)");
  let desktopCollapsed = false;
  let drawerOpen = false;

  function showCurrent(section) {
    for (const link of links) {
      if (link.hash === `#${section}`) {
        link.setAttribute("aria-current", "location");
        context.textContent = link.textContent.trim();
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function syncMenu() {
    const showingDrawer = mobile.matches && drawerOpen;
    layout.dataset.railCollapsed = desktopCollapsed;
    layout.dataset.drawerOpen = showingDrawer;
    toggle.setAttribute("aria-expanded", String(mobile.matches ? showingDrawer : !desktopCollapsed));
    scrim.hidden = !showingDrawer;
    content.inert = showingDrawer;
    document.documentElement.classList.toggle("atlas-drawer-open", showingDrawer);
    if (showingDrawer) {
      sidebar.setAttribute("role", "dialog");
      sidebar.setAttribute("aria-modal", "true");
    } else {
      sidebar.removeAttribute("role");
      sidebar.removeAttribute("aria-modal");
    }
  }

  function closeNavigation(returnFocus = true) {
    if (mobile.matches) drawerOpen = false;
    else desktopCollapsed = true;
    syncMenu();
    if (returnFocus) toggle.focus();
  }

  toggle.addEventListener("click", () => {
    if (mobile.matches) {
      drawerOpen = true;
      syncMenu();
      close.focus();
      return;
    }

    desktopCollapsed = !desktopCollapsed;
    syncMenu();
    if (!desktopCollapsed) (sidebar.querySelector('[aria-current="location"]') || close).focus();
  });

  close.addEventListener("click", () => closeNavigation());
  scrim.addEventListener("click", () => closeNavigation());

  sidebar.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!drawerOpen || !link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closeNavigation(false);
    toggle.focus({preventScroll: true});
  });

  document.addEventListener("keydown", event => {
    if (!drawerOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeNavigation();
    }
    if (event.key !== "Tab") return;

    const focusable = [...sidebar.querySelectorAll("a[href], button")].filter(element => element.getClientRects().length);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  mobile.addEventListener("change", () => {
    const sidebarHeldFocus = sidebar.contains(document.activeElement);
    drawerOpen = false;
    syncMenu();
    if (sidebarHeldFocus && (mobile.matches || desktopCollapsed)) toggle.focus();
  });

  document.addEventListener("atlas:route", event => {
    showCurrent(event.detail.section);
    if (drawerOpen) closeNavigation();
  });
  showCurrent(main.dataset.atlasView || "top");
  syncMenu();
}
