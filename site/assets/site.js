(() => {
  "use strict";

  const liveRegion = document.getElementById("live-region");
  const announce = (msg) => {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(() => { liveRegion.textContent = msg; }, 10);
  };

  // Theme toggle (dark studio default, persisted in localStorage)
  const rootEl = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const applyTheme = (theme) => {
    const next = theme === "light" ? "light" : "dark";
    rootEl.setAttribute("data-theme", next);
    if (themeBtn) {
      themeBtn.textContent = next === "light" ? "Dark studio" : "Light studio";
      themeBtn.setAttribute("aria-pressed", next === "light" ? "true" : "false");
    }
    if (themeMeta) {
      themeMeta.setAttribute("content", next === "light" ? "#f7f4ed" : "#0d0f14");
    }
  };
  try {
    const saved = window.localStorage.getItem("3harness-theme");
    if (saved === "light" || saved === "dark") applyTheme(saved);
  } catch {}
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur = rootEl.getAttribute("data-theme") === "light" ? "light" : "dark";
      const next = cur === "light" ? "dark" : "light";
      applyTheme(next);
      try { window.localStorage.setItem("3harness-theme", next); } catch {}
      announce(`Switched to ${next} studio theme.`);
    });
  }

  // Copy-to-clipboard buttons (1800ms confirmation)
  for (const btn of document.querySelectorAll("[data-copy]")) {
    btn.hidden = false;
    let timer = 0;
    btn.addEventListener("click", async () => {
      const box = btn.closest("[data-copy-root]") || btn.closest(".code-block") || btn.parentElement;
      const src = box ? box.querySelector("pre code, code, pre") : null;
      const text = btn.getAttribute("data-copy") || (src ? src.textContent.trim() : "");
      if (!text) return;

      let ok = false;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try { await navigator.clipboard.writeText(text); ok = true; } catch {}
      }
      if (!ok) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.className = "sr-only";
        document.body.appendChild(ta);
        ta.select();
        try { ok = document.execCommand("copy"); } catch {}
        document.body.removeChild(ta);
        btn.focus();
      }
      if (!ok) {
        announce("Copy failed. Select the command text manually.");
        return;
      }

      const orig = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", orig);
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      announce("Copied to clipboard.");
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("is-copied");
      }, 1800);
    });
  }

  // Accessible tablists (click + Left/Right/Home/End)
  for (const root of document.querySelectorAll("[data-tabs]")) {
    const tablist = root.querySelector('[role="tablist"]');
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = Array.from(root.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || !tabs.length || !panels.length) continue;

    tablist.hidden = false;
    const activate = (nextTab, focus) => {
      const id = nextTab.getAttribute("aria-controls");
      for (const t of tabs) {
        const sel = t === nextTab;
        t.setAttribute("aria-selected", sel ? "true" : "false");
        t.tabIndex = sel ? 0 : -1;
      }
      for (const p of panels) { p.hidden = p.id !== id; }
      if (focus) nextTab.focus();
    };

    const initial = tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0];
    activate(initial, false);

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (ev) => {
        let next = -1;
        if (ev.key === "ArrowRight") next = (idx + 1) % tabs.length;
        else if (ev.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === "Home") next = 0;
        else if (ev.key === "End") next = tabs.length - 1;
        if (next >= 0) {
          ev.preventDefault();
          activate(tabs[next], true);
        }
      });
    });
  }

  // Interactive 3-View Pool Simulator
  const simRoot = document.getElementById("sim-root");
  if (simRoot) {
    const btnRun = document.getElementById("sim-run");
    const btnReset = document.getElementById("sim-reset");
    const btnUngated = document.getElementById("sim-ungated");
    const timerEl = document.getElementById("sim-timer");
    const stageEl = document.getElementById("sim-stage");
    const ledgerEl = document.getElementById("sim-ledger");
    const refusalEl = document.getElementById("sim-refusal");

    const FRAMES = [
      {
        at: 0,
        stage: "IDLE · 3 desks ready",
        ledger: "pool_ledger: 0 active claims. Click Run 3-Desk Wave to dispatch j_88c2, j_88c3, j_88c4.",
        caps: [0, 0, 0],
        desks: [
          { id: "desk-1", cls: "st-idle", st: "IDLE", job: "—", files: "unclaimed", gate: "—" },
          { id: "claude-1", cls: "st-idle", st: "IDLE", job: "—", files: "unclaimed", gate: "—" },
          { id: "codex-1", cls: "st-idle", st: "IDLE", job: "—", files: "unclaimed", gate: "—" },
        ],
      },
      {
        at: 800,
        stage: "DISPATCH & CLAIM · O_EXCL lock + ledger check",
        ledger: "pool_ledger: locked src/auth.mjs (desk-1) & test/auth.test.mjs (claude-1). Overlap on src/auth.mjs rejected.",
        caps: [28, 24, 15],
        desks: [
          { id: "desk-1", cls: "st-running", st: "CLAIMED", job: "j_88c2", files: "src/auth.mjs", gate: "pending" },
          { id: "claude-1", cls: "st-running", st: "CLAIMED", job: "j_88c3", files: "test/auth.test.mjs", gate: "pending" },
          { id: "codex-1", cls: "st-cooling", st: "STANDBY", job: "j_88c4", files: "awaiting diff", gate: "—" },
        ],
      },
      {
        at: 2600,
        stage: "PARALLEL BUILD · isolated C:\\agy-work clones",
        ledger: "pool_ledger: 2 active clones (--no-hardlinks). Main working tree untouched.",
        caps: [74, 68, 20],
        desks: [
          { id: "desk-1", cls: "st-running", st: "BUILDING", job: "j_88c2", files: "src/auth.mjs", gate: "running" },
          { id: "claude-1", cls: "st-running", st: "TESTING", job: "j_88c3", files: "test/auth.test.mjs", gate: "running" },
          { id: "codex-1", cls: "st-idle", st: "QUEUED", job: "j_88c4", files: "review slot", gate: "—" },
        ],
      },
      {
        at: 5000,
        stage: "VERIFY GATE · npm test exit 0",
        ledger: "verify_cmd: npm test passed (exit 0) on agy/j_88c2 and agy/j_88c3.",
        caps: [92, 90, 35],
        desks: [
          { id: "desk-1", cls: "st-verified", st: "VERIFIED", job: "j_88c2", files: "src/auth.mjs", gate: "exit 0" },
          { id: "claude-1", cls: "st-verified", st: "VERIFIED", job: "j_88c3", files: "test/auth.test.mjs", gate: "exit 0" },
          { id: "codex-1", cls: "st-reviewing", st: "REVIEWING", job: "j_88c4", files: "codex-1 !== desk-1", gate: "inspecting" },
        ],
      },
      {
        at: 6600,
        stage: "CROSS-REVIEW · codex-1 !== desk-1",
        ledger: "pool_review: codex-1 inspecting diff of j_88c2 (separate account invariant enforced).",
        caps: [100, 100, 82],
        desks: [
          { id: "desk-1", cls: "st-verified", st: "VERIFIED", job: "j_88c2", files: "src/auth.mjs", gate: "exit 0" },
          { id: "claude-1", cls: "st-verified", st: "VERIFIED", job: "j_88c3", files: "test/auth.test.mjs", gate: "exit 0" },
          { id: "codex-1", cls: "st-reviewing", st: "REVIEWING", job: "j_88c4", files: "diff j_88c2", gate: "checking" },
        ],
      },
      {
        at: 8000,
        stage: "DELIVERED · APPROVE (ready for pool_merge)",
        ledger: "pool_merge: j_88c2 gate=verified, review=APPROVE. Safe to merge into main.",
        caps: [100, 100, 100],
        desks: [
          { id: "desk-1", cls: "st-verified", st: "VERIFIED", job: "j_88c2", files: "src/auth.mjs", gate: "exit 0" },
          { id: "claude-1", cls: "st-verified", st: "VERIFIED", job: "j_88c3", files: "test/auth.test.mjs", gate: "exit 0" },
          { id: "codex-1", cls: "st-verified", st: "APPROVE", job: "j_88c4", files: "codex-1 !== desk-1", gate: "APPROVE" },
        ],
      },
    ];

    let rafId = 0;
    let startTs = 0;

    const renderFrame = (frame, elapsedMs) => {
      if (timerEl) timerEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
      if (stageEl) stageEl.textContent = frame.stage;
      if (ledgerEl) ledgerEl.textContent = frame.ledger;

      frame.desks.forEach((d, i) => {
        const badge = simRoot.querySelector(`[data-sim-badge="${d.id}"]`);
        const jobEl = simRoot.querySelector(`[data-sim-job="${d.id}"]`);
        const filesEl = simRoot.querySelector(`[data-sim-files="${d.id}"]`);
        const gateEl = simRoot.querySelector(`[data-sim-gate="${d.id}"]`);
        const cardBadge = simRoot.querySelector(`[data-sim-card-badge="${d.id}"]`);
        const cardNote = simRoot.querySelector(`[data-sim-card-note="${d.id}"]`);
        const capFill = simRoot.querySelector(`[data-sim-cap="${d.id}"]`);
        const capVal = simRoot.querySelector(`[data-sim-cap-val="${d.id}"]`);

        if (badge) { badge.className = `badge ${d.cls}`; badge.textContent = d.st; }
        if (cardBadge) { cardBadge.className = `badge ${d.cls}`; cardBadge.textContent = d.st; }
        if (jobEl) jobEl.textContent = d.job;
        if (filesEl) filesEl.textContent = d.files;
        if (gateEl) gateEl.textContent = d.gate;
        if (cardNote) cardNote.textContent = `${d.job} · ${d.files}`;
        if (capFill) capFill.setAttribute("data-pct", String(frame.caps[i]));
        if (capVal) capVal.textContent = `${frame.caps[i]}%`;
      });
    };

    const stopWave = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    if (btnRun) {
      btnRun.addEventListener("click", () => {
        stopWave();
        if (refusalEl) refusalEl.hidden = true;
        startTs = performance.now();
        announce("Running 3-desk verification wave.");
        const tick = (now) => {
          const elapsed = Math.min(8000, now - startTs);
          let current = FRAMES[0];
          for (const f of FRAMES) {
            if (elapsed >= f.at) current = f;
          }
          renderFrame(current, elapsed);
          if (elapsed < 8000) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            rafId = 0;
            announce("Wave delivered: verified and approved by cross-review.");
          }
        };
        rafId = window.requestAnimationFrame(tick);
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", () => {
        stopWave();
        if (refusalEl) refusalEl.hidden = true;
        renderFrame(FRAMES[0], 0);
        announce("Simulator reset to idle.");
      });
    }

    if (btnUngated) {
      btnUngated.addEventListener("click", () => {
        stopWave();
        if (refusalEl) {
          refusalEl.hidden = false;
          refusalEl.textContent = "ERROR: merge refused for j_88c2 (gate: ungated). Pass --verify-cmd or re-run with --force. (exit code: 3)";
        }
        if (stageEl) stageEl.textContent = "MERGE REFUSED · exit code 3";
        announce("Merge refused for ungated job j_88c2, exit code 3.");
      });
    }
  }

  // Plan tab: proof receipt preview toggle
  const receiptBtn = document.getElementById("sim-receipt-toggle");
  const receiptEl = document.getElementById("sim-receipt");
  if (receiptBtn && receiptEl) {
    receiptBtn.addEventListener("click", () => {
      const open = receiptEl.hidden;
      receiptEl.hidden = !open;
      receiptBtn.setAttribute("aria-expanded", open ? "true" : "false");
      announce(open ? "Proof receipt shown." : "Proof receipt hidden.");
    });
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---- Home: 3D stage controls (page-home only) ----
  const chapters = document.getElementById("chapters");
  if (chapters) {
    const $ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
    const stage = () => window.HARNESS_STAGE || null;
    const behavior = () => (reduceMotion.matches ? "auto" : "smooth");

    // The stage derives progress from scrollY / (scrollHeight - innerHeight). Scope that to the
    // chapter stack so the four acts line up with the chapters and the workbench stays "locked".
    try {
      Object.defineProperty(rootEl, "scrollHeight", {
        configurable: true,
        get: () => Math.round(chapters.offsetTop + chapters.offsetHeight + window.innerHeight),
      });
    } catch {}
    const progress = () => {
      const max = Math.max(1, rootEl.scrollHeight - window.innerHeight);
      return Math.min(1, Math.max(0, window.scrollY / max));
    };

    // Hide the fixed 3D stage + dock once the chapter band has scrolled away.
    const syncStage = () => { const past = chapters.getBoundingClientRect().bottom <= window.innerHeight; document.documentElement.classList.toggle("stage-off", past); };
    window.addEventListener("scroll", syncStage, { passive: true });
    window.addEventListener("resize", syncStage);
    syncStage();

    // Act sync: HUD pills follow stage3d:act; without WebGL, chapters drive data-act themselves.
    const hudActs = $(".hud-act");
    const setHud = (act) => {
      for (const b of hudActs) b.setAttribute("aria-current", b.dataset.jump === String(act) ? "true" : "false");
    };
    window.addEventListener("stage3d:act", (ev) => setHud(ev.detail.act));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (!rootEl.classList.contains("stage3d-fallback")) return;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          rootEl.dataset.act = e.target.dataset.act;
          setHud(e.target.dataset.act);
        }
      }, { rootMargin: "-45% 0px -45% 0px" });
      $(".chapter").forEach((c) => io.observe(c));
    }
    for (const b of hudActs) {
      b.addEventListener("click", () => {
        const i = Number(b.dataset.jump);
        if (stage()) stage().jumpToAct(i);
        const el = document.getElementById("act-" + i);
        if (el) el.scrollIntoView({ behavior: behavior(), block: "start" });
        announce("Act " + (i + 1) + " of 4.");
      });
    }

    // Scroll progress hairline
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        rootEl.style.setProperty("--scroll-p", progress().toFixed(4));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();

    // Explode / Assemble (HUD + Act 2 card), kept in sync with the stage state
    const exploders = $("[data-explode]");
    let syncTimer = 0;
    const syncExplode = () => {
      const st = stage() && stage().getState();
      if (!st) return;
      for (const b of exploders) {
        b.setAttribute("aria-pressed", st.exploded ? "true" : "false");
        b.textContent = st.exploded ? "Assemble" : "Explode";
      }
    };
    const queueSync = () => { window.clearTimeout(syncTimer); syncTimer = window.setTimeout(syncExplode, 90); };
    for (const b of exploders) {
      b.addEventListener("click", () => {
        if (!stage()) return;
        stage().toggleExplode();
        queueSync();
        window.setTimeout(() => announce(stage().getState().exploded ? "Rig exploded." : "Rig assembled."), 120);
      });
    }
    window.addEventListener("scroll", queueSync, { passive: true });
    window.addEventListener("stage3d:act", queueSync);
    const reset = document.getElementById("hud-reset");
    if (reset) reset.addEventListener("click", () => { if (stage()) { stage().resetOrbit(); announce("Orbit reset."); } });

    // Desk selector <-> 3D selection, and the node inspector
    const deskBtns = $(".desk-btn");
    for (const b of deskBtns) {
      b.addEventListener("click", () => {
        if (!stage()) return;
        const id = b.dataset.node;
        stage().selectNode(stage().getState().selected === id ? null : id);
      });
    }
    const insp = document.getElementById("node-inspector");
    const put = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || ""; };
    window.addEventListener("stage3d:select", (ev) => {
      const d = ev.detail;
      for (const b of deskBtns) b.setAttribute("aria-pressed", d && b.dataset.node === d.id ? "true" : "false");
      if (!insp) return;
      insp.hidden = !d;
      if (!d) return;
      put("insp-title", d.title);
      put("insp-layer", d.layer);
      put("insp-boundary", d.boundary);
      put("insp-metric", d.metric);
      announce("Selected " + d.title + ".");
    });
    const close = document.getElementById("inspector-close");
    if (close) close.addEventListener("click", () => { if (stage()) stage().selectNode(null); else if (insp) insp.hidden = true; });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && insp && !insp.hidden && stage()) stage().selectNode(null);
    });
  }

  // Flagship host selector, preflight handshake, proof switcher and inspector.
  const hostConfigs = {
    antigravity: ["Antigravity · adapter", "3harness adapter install antigravity"],
    claude: ["Claude Code · adapter", "3harness adapter install claude"],
    codex: ["Codex CLI · adapter", "3harness adapter install codex"],
    opencode: ["OpenCode · adapter", "3harness adapter install opencode"],
    vscode: ["VS Code · adapter", "3harness adapter install vscode"],
    cursor: ["Cursor · adapter", "3harness adapter install cursor"],
    terminal: ["Terminal CLI · any shell", '3harness dispatch --repo . --prompt "fix parser" --verify-cmd "npm test"'],
  };
  const pinPositions = {
    "pin-core": ["68%", "31%"], "pin-agy": ["72%", "49%"], "pin-claude": ["28%", "58%"],
    "pin-codex": ["77%", "67%"], "pin-barrier": ["29%", "38%"], "pin-gate": ["67%", "76%"],
  };
  const pinsForAct = [["pin-core"], ["pin-agy", "pin-claude", "pin-codex"], ["pin-barrier"], ["pin-gate"]];
  const updateStagePins = (act) => {
    for (const [id, position] of Object.entries(pinPositions)) {
      const pin = document.getElementById(id);
      if (!pin) continue;
      if (document.documentElement.classList.contains("stage3d-fallback")) {
        pin.style.left = position[0];
        pin.style.top = position[1];
      }
      pin.dataset.visible = (pinsForAct[Number(act)] || []).includes(id) ? "true" : "false";
    }
  };
  window.addEventListener("stage3d:act", (event) => updateStagePins(event.detail?.act ?? 0));
  updateStagePins(document.documentElement.dataset.act || 0);
  const configLabel = document.getElementById("host-config-label");
  const configCode = document.getElementById("host-config-code");
  for (const tab of document.querySelectorAll("[data-host]")) {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-host]").forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("is-current", selected);
        item.setAttribute("aria-selected", selected ? "true" : "false");
      });
      const [label, snippet] = hostConfigs[tab.dataset.host] || hostConfigs.antigravity;
      if (configLabel) configLabel.textContent = label;
      if (configCode) configCode.textContent = snippet;
      const hostCopy = document.getElementById("host-copy");
      if (hostCopy) hostCopy.setAttribute("data-copy", snippet);
      announce(`${label} configuration selected.`);
    });
  }

  // Install page OS switcher
  for (const btn of document.querySelectorAll("[data-os]")) {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-os]").forEach((b) => { const on = b === btn; b.classList.toggle("is-current", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
      document.querySelectorAll("[data-os-pane]").forEach((p) => { p.hidden = p.dataset.osPane !== btn.dataset.os; });
    });
  }

  const preflight = document.getElementById("preflight-run");
  const checks = Array.from(document.querySelectorAll("#preflight-results [data-check]"));
  if (preflight && checks.length) {
    preflight.addEventListener("click", () => {
      preflight.disabled = true;
      checks.forEach((row) => row.classList.remove("is-done", "is-checking"));
      let index = 0;
      const step = () => {
        const row = checks[index];
        if (!row) {
          preflight.disabled = false;
          preflight.textContent = "Preflight complete ✓";
          announce("Preflight passed: node, workers, vault, and providers ready.");
          return;
        }
        row.classList.add("is-checking");
        window.setTimeout(() => {
          row.classList.remove("is-checking");
          row.classList.add("is-done");
          const icon = row.querySelector("i");
          if (icon) icon.textContent = "✓";
          index += 1;
          step();
        }, reduceMotion.matches ? 0 : 380);
      };
      step();
    });
  }

  const proofData = {
    verify: ["verification · 2026-12-03", "› npm run verify\n✓ 411 tests passed\n✓ 11 doctor checks passed\n✓ 0 external npm dependencies\n✓ multiple isolated desks · 3 providers\ncompleted in 18.42s"],
    doctor: ["3harness doctor · 2026-12-03", "✓ node v24 · supported\n✓ multiple local worker accounts\n✓ DPAPI vault unlocked\n✓ 3 provider families ready\n✓ no stale jobs or slots\n11/11 checks passed"],
    sha: ["proof-receipt.json · SHA-256", '{\n  "snapshot": "2026-12-03",\n  "tests": "411/411",\n  "doctor": "11/11",\n  "receipt_sha256": "9c72c7e104ad5d1c…3fd0b822"\n}'],
  };
  const artifactTitle = document.getElementById("artifact-title");
  const artifactContent = document.querySelector("#artifact-content code");
  for (const tab of document.querySelectorAll("[data-artifact]")) {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-artifact]").forEach((item) => item.setAttribute("aria-selected", item === tab ? "true" : "false"));
      const [label, output] = proofData[tab.dataset.artifact];
      if (artifactTitle) artifactTitle.textContent = label;
      if (artifactContent) artifactContent.textContent = output;
      announce(`${label} proof artifact shown.`);
    });
  }

  const rivalCopy = {
    all: ["You want local OS isolation, mixed providers and a test gate you control.", "You prefer a managed cloud workspace, its native workflow, or a non-Windows setup."],
    cursor: ["You want worker accounts and mixed providers on your own Windows host.", "You want Cursor-managed cloud agents and its integrated review workflow."],
    squad: ["You need provider choice, OS-user isolation and merge gates around parallel work.", "You want a lightweight local manager dedicated to Claude Code worktrees."],
    devin: ["You need local credential custody and direct control of worker processes.", "You want a managed cloud agent with a turnkey hosted workspace."],
  };
  const compareSummary = document.getElementById("compare-summary");
  for (const pill of document.querySelectorAll("[data-rival]")) {
    pill.addEventListener("click", () => {
      document.querySelectorAll("[data-rival]").forEach((item) => {
        item.classList.toggle("is-selected", item === pill);
        item.setAttribute("aria-pressed", item === pill ? "true" : "false");
      });
      document.querySelectorAll("[data-column]").forEach((cell) => {
        cell.classList.toggle("is-focused", pill.dataset.rival !== "all" && cell.dataset.column === pill.dataset.rival);
      });
      if (compareSummary) {
        const paragraphs = compareSummary.querySelectorAll("p");
        const copy = rivalCopy[pill.dataset.rival] || rivalCopy.all;
        paragraphs.forEach((p, i) => { p.textContent = copy[i]; });
      }
    });
  }

  const agentCopy = {
    "desk-1": ["stream-json · assistant.started", "Read task contract and site checks", "Updated 3 claimed files · 0 outside scope", "npm run verify · exit 0", "3 files changed", "+284 −96 · clean worktree", "EXIT 0"],
    "claude-1": ["stream-json · tool_use: test", "Ran node --test test/*.test.mjs", "411 assertions passed · no retries", "Doctor checks · 11/11 green", "2 files changed", "+46 −12 · clean worktree", "EXIT 0"],
    "codex-1": ["stream-json · review.started", "Compared diff against file claims", "No credentials or out-of-scope edits", "Cross-review result · APPROVE", "Review complete", "builder account differs · verified", "APPROVED"],
  };
  for (const row of document.querySelectorAll("[data-agent]")) {
    row.addEventListener("click", () => {
      document.querySelectorAll("[data-agent]").forEach((item) => {
        item.classList.toggle("is-active", item === row);
        item.setAttribute("aria-pressed", item === row ? "true" : "false");
      });
      const data = agentCopy[row.dataset.agent];
      const agentName = document.getElementById("beat-agent");
      if (agentName) agentName.textContent = row.dataset.agent;
      data.slice(0, 4).forEach((value, i) => { const line = document.getElementById(`beat-line-${i + 1}`); if (line) line.textContent = value; });
      const title = document.getElementById("diff-title");
      const detail = document.getElementById("diff-detail");
      const status = document.getElementById("beat-status");
      if (title) title.textContent = data[4];
      if (detail) detail.textContent = data[5];
      if (status) status.textContent = data[6];
      announce(`${row.dataset.agent} inspector selected.`);
    });
  }

  // Structured data for landing page (no inline <script> allowed by CSP)
  if (document.body.dataset.page === "home") {
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "3harness",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Windows 10, Windows 11",
      softwareVersion: "2.5.0",
      license: "https://opensource.org/license/mit",
      sameAs: "https://github.com/janmejai2002/3harness",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
    document.head.appendChild(ld);
  }
  if (["cli", "security"].includes(document.body.dataset.page)) {
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: document.title,
      description: (document.querySelector('meta[name="description"]') || {}).content || "",
      about: { "@type": "SoftwareApplication", name: "3harness", applicationCategory: "DeveloperApplication", license: "https://opensource.org/license/mit" },
      author: { "@type": "Organization", name: "3harness" },
    });
    document.head.appendChild(ld);
  }
  // Mobile/tablet drawer: built here so every page shares one accessible implementation.
  (() => {
    const header = document.querySelector(".site-header .header-inner");
    const me = document.querySelector('script[src$="assets/site.js"]');
    if (!header || !me || document.getElementById("nav-toggle")) return;
    const root = me.getAttribute("src").replace(/assets\/site\.js$/, "");
    const items = [["Install", "install.html"], ["Architecture", "architecture/"], ["Self-Driving", "self-driving/"], ["vs Cursor", "vs/cursor-background-agents/"], ["vs Claude Squad", "vs/claude-squad/"], ["vs Devin", "vs/devin/"]];
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "nav-toggle"; btn.className = "nav-toggle";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "nav-drawer"); btn.textContent = "Menu";
    const drawer = document.createElement("nav");
    drawer.id = "nav-drawer"; drawer.className = "nav-drawer"; drawer.hidden = true; drawer.setAttribute("aria-label", "Site pages");
    for (const [label, href] of items) { const a = document.createElement("a"); a.href = root + href; a.textContent = label; drawer.appendChild(a); }
    const set = (open) => { drawer.hidden = !open; btn.setAttribute("aria-expanded", String(open)); btn.textContent = open ? "Close" : "Menu"; };
    btn.addEventListener("click", () => set(drawer.hidden));
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !drawer.hidden) { set(false); btn.focus(); } });
    drawer.addEventListener("click", (ev) => { if (ev.target.closest("a")) set(false); });
    const actions = header.querySelector(".header-actions");
    header.insertBefore(btn, actions);
    header.after(drawer);
  })();
})();
