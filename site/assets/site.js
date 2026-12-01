(() => {
  "use strict";

  const liveRegion = document.getElementById("live-region");
  const announce = (msg) => {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(() => {
      liveRegion.textContent = msg;
    }, 10);
  };

  // Progressive enhancement: reveal copy buttons only when JS is active.
  for (const btn of document.querySelectorAll("[data-copy]")) {
    btn.hidden = false;
    let resetTimer = 0;

    btn.addEventListener("click", async () => {
      const container = btn.closest("[data-copy-root]") || btn.closest(".code-block") || btn.parentElement;
      const source = container ? container.querySelector("pre code, code, pre") : null;
      const text = btn.getAttribute("data-copy") || (source ? source.textContent.trim() : "");
      if (!text) return;

      let ok = false;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(text);
          ok = true;
        } catch {
          ok = false;
        }
      }
      if (!ok) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
        document.body.removeChild(ta);
        btn.focus();
      }

      if (!ok) {
        announce("Copy failed. Select the command text to copy manually.");
        return;
      }

      const origLabel = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", origLabel);
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      announce("Command copied to clipboard.");

      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.textContent = origLabel;
        btn.classList.remove("is-copied");
      }, 1500);
    });
  }

  // Orchestrator tabs: all panels remain visible if JS is disabled.
  for (const root of document.querySelectorAll("[data-tabs]")) {
    const tablist = root.querySelector('[role="tablist"]');
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = Array.from(root.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || !tabs.length || !panels.length) continue;

    tablist.hidden = false;

    const activate = (nextTab, moveFocus) => {
      const targetId = nextTab.getAttribute("aria-controls");
      for (const tab of tabs) {
        const selected = tab === nextTab;
        tab.setAttribute("aria-selected", selected ? "true" : "false");
        tab.tabIndex = selected ? 0 : -1;
      }
      for (const panel of panels) {
        panel.hidden = panel.id !== targetId;
      }
      if (moveFocus) nextTab.focus();
    };

    const initial = tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0];
    activate(initial, false);

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (ev) => {
        let nextIdx = -1;
        if (ev.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
        else if (ev.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === "Home") nextIdx = 0;
        else if (ev.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx >= 0) {
          ev.preventDefault();
          activate(tabs[nextIdx], true);
        }
      });
    });
  }

  // Structured data for the landing page (injected here because inline scripts are disallowed).
  if (document.body.dataset.page === "home") {
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "3harness",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Windows 10, Windows 11",
      softwareVersion: "1.4.0",
      license: "MIT (planned)",
      sameAs: "https://github.com/janmejai2002/3harness-site",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    });
    document.head.appendChild(ld);
  }
})();
