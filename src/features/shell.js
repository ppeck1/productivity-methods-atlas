function mountAtlasShell() {
  const layout = document.getElementById("atlas-layout");
  const sidebar = document.getElementById("atlas-sidebar");
  const content = document.getElementById("atlas-content");
  const main = document.getElementById("main-content");
  const toggle = document.getElementById("atlas-menu-toggle");
  const close = document.getElementById("atlas-menu-close");
  const scrim = document.getElementById("atlas-menu-scrim");
  const links = document.querySelectorAll(".atlas-side-link, .toolbar-nav a");
  let drawerOpen = false;

  function showCurrent(section) {
    for (const link of links) {
      if (link.hash === `#${section}`) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function syncMenu() {
    layout.dataset.drawerOpen = drawerOpen;
    toggle.setAttribute("aria-expanded", String(drawerOpen));
    scrim.hidden = !drawerOpen;
    content.inert = drawerOpen;
    document.documentElement.classList.toggle("atlas-drawer-open", drawerOpen);
    if (drawerOpen) {
      sidebar.setAttribute("role", "dialog");
      sidebar.setAttribute("aria-modal", "true");
    } else {
      sidebar.removeAttribute("role");
      sidebar.removeAttribute("aria-modal");
    }
  }

  function closeNavigation(returnFocus = true) {
    drawerOpen = false;
    syncMenu();
    if (returnFocus) toggle.focus();
  }

  toggle.addEventListener("click", () => {
    drawerOpen = true;
    syncMenu();
    close.focus();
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
  document.addEventListener("atlas:route", event => {
    showCurrent(event.detail.section);
    if (drawerOpen) closeNavigation();
  });
  showCurrent(main.dataset.atlasView || "top");
  syncMenu();
}
