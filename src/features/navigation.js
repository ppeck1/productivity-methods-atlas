function mountOperatingModel() {
  const tabs = [...document.querySelectorAll("#operating-model [role=tab]")];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));

  function activate(index) {
    for (const [position, tab] of tabs.entries()) {
      const isActive = position === index;
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      panels[position].hidden = !isActive;
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => activate(index));
    tab.addEventListener("keydown", event => {
      const targets = {
        ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const next = targets[event.key];
      activate(next);
      tabs[next].focus();
    });
  }
}
