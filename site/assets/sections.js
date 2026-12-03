/* 3harness — Lower Flagship Sections Controller (#proof, #compare, #final-cta)
 * Self-contained IIFE, zero dependencies, strict CSP safe (no innerHTML, no inline styles).
 */
(() => {
  "use strict";

  const reduceMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)");

  const isReducedMotion = () => Boolean(reduceMotion && reduceMotion.matches);

  const liveRegion = document.getElementById("live-region");
  const announce = (msg) => {
    if (!liveRegion || !msg) return;
    liveRegion.textContent = "";
    window.setTimeout(() => {
      liveRegion.textContent = msg;
    }, 10);
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const copyText = async (text, btn) => {
    if (!text) return false;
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
      ta.className = "sr-only";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
      if (btn) btn.focus();
    }

    if (!ok) {
      announce("Copy failed. Select the text manually.");
      return false;
    }

    if (btn) {
      const orig = btn.getAttribute("data-copy-label") || btn.textContent;
      btn.setAttribute("data-copy-label", orig);
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      const prevTimer = Number(btn.getAttribute("data-copy-timer") || "0");
      if (prevTimer) window.clearTimeout(prevTimer);
      const nextTimer = window.setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("is-copied");
      }, 1800);
      btn.setAttribute("data-copy-timer", String(nextTimer));
    }
    announce("Copied to clipboard.");
    return true;
  };

  // =========================================================================
  // 1. Live Verification Replay & Proof Tab Switcher (.verify-console)
  // =========================================================================
  const VERIFY_STEPS = [
    { label: "syntax: 100 JS", time: "142ms", elapsed: 0.14 },
    { label: "syntax: 8 JSON", time: "38ms", elapsed: 0.18 },
    { label: "secrets: clean", time: "94ms", elapsed: 0.27 },
    { label: "tests: 411/411 pass", time: "12.84s", elapsed: 13.11 },
    { label: "site: SITE OK", time: "410ms", elapsed: 13.52 },
    { label: "doctor: 11/11 green", time: "4.89s", elapsed: 18.42 },
  ];

  const DOCTOR_CHECKS = [
    ["01", "Node.js runtime", "v24.0.0 ESM built-ins (0 npm deps)", "PASS"],
    ["02", "Worker OS accounts", "desk-1, desk-2, claude-1 + SpecialAccounts hidden", "PASS"],
    ["03", "DPAPI credential vault", "Local machine user scope unlocked", "PASS"],
    ["04", "Provider binaries", "agy, claude, codex + Ollama reachable", "PASS"],
    ["05", "ConPTY runner", "C:\\agy\\bin\\ptyrun.exe verified", "PASS"],
    ["06", "Atomic lockfile", "O_EXCL + stale-PID cleanup ready", "PASS"],
    ["07", "Workspace clone", "git --no-hardlinks + dirty patch transfer", "PASS"],
    ["08", "File claims ledger", "0 overlapping active locks", "PASS"],
    ["09", "Telemetry log", "~/.3harness/telemetry.jsonl writable", "PASS"],
    ["10", "MCP stdio server", "ui://3harness/dashboard reachable", "PASS"],
    ["11", "Stale jobs & slots", "0 orphaned worker processes", "PASS"],
  ];

  const PROOF_RECEIPT = {
    schema: "3harness.proof.v1",
    snapshot: "2026-12-03",
    node: "v24.0.0",
    npm_deps: 0,
    checks: {
      syntax_js: "100/100",
      syntax_json: "8/8",
      secrets_scan: "clean",
      tests: "411/411",
      site_gate: "SITE OK",
      doctor: "11/11",
    },
    duration_sec: 18.42,
    receipt_sha256: "9c72c7e104ad5d1c8b2e4490f12a77b4c8e1d9a0f3b2c4d5e6f7a8b93fd0b822",
  };

  const SECURITY_INVARIANTS = [
    {
      title: "DPAPI + Hidden Local Users",
      body: "Worker passwords are encrypted with Windows DPAPI and accounts are hidden from the sign-in screen via SpecialAccounts\\UserList.",
      file: "lib/accounts.mjs · scripts/agy-users-setup.ps1",
    },
    {
      title: "Atomic O_EXCL Dispatch Lock",
      body: "Parallel dispatches coordinate through an atomic O_EXCL lockfile with stale-PID eviction so two waves never collide.",
      file: "lib/lock.mjs · lib/pool.mjs",
    },
    {
      title: "Isolated Clones + Secret Scan",
      body: "Workspaces clone with --no-hardlinks and scan diffs for secret patterns and size caps before merge.",
      file: "lib/workspace.mjs",
    },
    {
      title: "Cross-Account Review Gate",
      body: "Builder jobs require a passing verify_cmd and cross-review from a separate worker account before merging to main.",
      file: "lib/pool.mjs · mcp/server.mjs",
    },
  ];

  const verifyConsole = document.querySelector(".verify-console");
  if (verifyConsole) {
    const outputEl =
      verifyConsole.querySelector("[data-verify-output]") ||
      verifyConsole.querySelector(".verify-body");
    const statusEl =
      verifyConsole.querySelector("[data-verify-status]") ||
      verifyConsole.querySelector(".verify-status");
    const timerEl =
      verifyConsole.querySelector("[data-verify-timer]") ||
      verifyConsole.querySelector(".verify-timer");
    const replayBtn = verifyConsole.querySelector("[data-replay-verify]");
    const copyProofBtn = verifyConsole.querySelector("[data-copy-proof]");
    const proofTabs = Array.from(verifyConsole.querySelectorAll("[data-proof-tab]"));

    let activeProofTab = "verify";
    let replayTimers = [];

    const clearReplayTimers = () => {
      for (const id of replayTimers) window.clearTimeout(id);
      replayTimers = [];
    };

    const setStatus = (state, label) => {
      if (!statusEl) return;
      statusEl.setAttribute("data-state", state);
      statusEl.textContent = label;
    };

    const setTimerText = (sec) => {
      if (!timerEl) return;
      timerEl.textContent = `${sec.toFixed(2)}s`;
    };

    const createVerifyRow = (step) => {
      const row = el("div", "verify-line");
      row.appendChild(el("span", "verify-pass", "PASS"));
      row.appendChild(el("span", "verify-step-text", step.label));
      row.appendChild(el("span", "verify-time", step.time));
      return row;
    };

    const createVerifySummary = () => {
      const row = el("div", "verify-line verify-line-summary");
      row.appendChild(el("span", "verify-pass", "VERIFY OK"));
      row.appendChild(el("span", "verify-step-text", "6/6 stages passed · 0 warnings"));
      row.appendChild(el("span", "verify-time", "18.42s"));
      return row;
    };

    const renderVerifyStatic = () => {
      if (!outputEl) return;
      const list = el("div", "verify-lines");
      for (const step of VERIFY_STEPS) {
        list.appendChild(createVerifyRow(step));
      }
      list.appendChild(createVerifySummary());
      outputEl.replaceChildren(list);
      setStatus("pass", "VERIFY OK");
      setTimerText(18.42);
    };

    const renderDoctorTable = () => {
      if (!outputEl) return;
      const table = el("table", "verify-doctor-table");
      const thead = el("thead");
      const headRow = el("tr");
      for (const h of ["#", "Check", "Detail", "Status"]) {
        headRow.appendChild(el("th", "", h));
      }
      thead.appendChild(headRow);
      const tbody = el("tbody");
      for (const [idx, name, detail, status] of DOCTOR_CHECKS) {
        const tr = el("tr");
        tr.appendChild(el("td", "verify-doctor-idx", idx));
        tr.appendChild(el("td", "verify-step-text", name));
        tr.appendChild(el("td", "", detail));
        const stCell = el("td");
        stCell.appendChild(el("span", "verify-pass", status));
        tr.appendChild(stCell);
        tbody.appendChild(tr);
      }
      table.appendChild(thead);
      table.appendChild(tbody);
      outputEl.replaceChildren(table);
    };

    const renderReceiptJson = () => {
      if (!outputEl) return;
      const pre = el("pre", "verify-json-pre");
      const code = el("code");
      const raw = JSON.stringify(PROOF_RECEIPT, null, 2);
      const lines = raw.split("\n");
      lines.forEach((line, idx) => {
        const m = line.match(/^(\s*)"([^"]+)":\s*(.+?)(,?)$/);
        if (m) {
          code.appendChild(document.createTextNode(m[1]));
          code.appendChild(el("span", "verify-json-key", `"${m[2]}"`));
          code.appendChild(document.createTextNode(": "));
          const val = m[3];
          if (val.startsWith('"')) {
            code.appendChild(el("span", "verify-json-str", val));
          } else if (/^\d/.test(val)) {
            code.appendChild(el("span", "verify-json-num", val));
          } else {
            code.appendChild(document.createTextNode(val));
          }
          if (m[4]) code.appendChild(document.createTextNode(m[4]));
        } else {
          code.appendChild(document.createTextNode(line));
        }
        if (idx < lines.length - 1) code.appendChild(document.createTextNode("\n"));
      });
      pre.appendChild(code);
      outputEl.replaceChildren(pre);
    };

    const renderInvariants = () => {
      if (!outputEl) return;
      const grid = el("div", "verify-invariants-grid");
      for (const item of SECURITY_INVARIANTS) {
        const card = el("div", "verify-invariant-card");
        card.appendChild(el("strong", "", item.title));
        card.appendChild(el("p", "", item.body));
        card.appendChild(el("span", "verify-invariant-file", item.file));
        grid.appendChild(card);
      }
      outputEl.replaceChildren(grid);
    };

    const selectProofTab = (tabName, focusTab) => {
      activeProofTab = tabName;
      clearReplayTimers();
      if (replayBtn) replayBtn.disabled = false;
      for (const tab of proofTabs) {
        const isSel = tab.getAttribute("data-proof-tab") === tabName;
        tab.setAttribute("aria-selected", isSel ? "true" : "false");
        tab.tabIndex = isSel ? 0 : -1;
        if (isSel && focusTab) tab.focus();
      }
      if (tabName === "verify") renderVerifyStatic();
      else if (tabName === "doctor") renderDoctorTable();
      else if (tabName === "receipt") renderReceiptJson();
      else if (tabName === "invariants") renderInvariants();
      announce(`${tabName} proof view selected.`);
    };

    const runReplay = () => {
      if (!outputEl) return;
      clearReplayTimers();
      if (activeProofTab !== "verify") {
        selectProofTab("verify", false);
      }

      if (isReducedMotion()) {
        renderVerifyStatic();
        announce("Verification replay complete: 6 of 6 stages passed.");
        return;
      }

      const list = el("div", "verify-lines");
      outputEl.replaceChildren(list);
      setStatus("running", "RUNNING");
      setTimerText(0);
      if (replayBtn) replayBtn.disabled = true;

      const stepDelay = 180;
      VERIFY_STEPS.forEach((step, idx) => {
        const tid = window.setTimeout(() => {
          list.appendChild(createVerifyRow(step));
          setTimerText(step.elapsed);
          outputEl.scrollTop = outputEl.scrollHeight;
        }, (idx + 1) * stepDelay);
        replayTimers.push(tid);
      });

      const doneId = window.setTimeout(() => {
        list.appendChild(createVerifySummary());
        setStatus("pass", "VERIFY OK");
        setTimerText(18.42);
        if (replayBtn) replayBtn.disabled = false;
        outputEl.scrollTop = outputEl.scrollHeight;
        announce("Verification replay complete: VERIFY OK in 18.42 seconds.");
      }, (VERIFY_STEPS.length + 1) * stepDelay);
      replayTimers.push(doneId);
    };

    for (let i = 0; i < proofTabs.length; i += 1) {
      const tab = proofTabs[i];
      tab.addEventListener("click", () => {
        const key = tab.getAttribute("data-proof-tab") || "verify";
        selectProofTab(key, false);
      });
      tab.addEventListener("keydown", (ev) => {
        let nextIdx = -1;
        if (ev.key === "ArrowRight") nextIdx = (i + 1) % proofTabs.length;
        else if (ev.key === "ArrowLeft") nextIdx = (i - 1 + proofTabs.length) % proofTabs.length;
        else if (ev.key === "Home") nextIdx = 0;
        else if (ev.key === "End") nextIdx = proofTabs.length - 1;
        if (nextIdx >= 0) {
          ev.preventDefault();
          const nextTab = proofTabs[nextIdx];
          selectProofTab(nextTab.getAttribute("data-proof-tab") || "verify", true);
        }
      });
    }

    if (replayBtn) {
      replayBtn.addEventListener("click", runReplay);
    }

    if (copyProofBtn) {
      copyProofBtn.addEventListener("click", () => {
        copyText(JSON.stringify(PROOF_RECEIPT, null, 2), copyProofBtn);
      });
    }
  }

  // =========================================================================
  // 2. Scenario & Rival Comparison Controller (.compare-engine)
  // =========================================================================
  const SCENARIO_VERDICTS = {
    parallel: {
      tone: "harness",
      badge: "BEST FIT · 3HARNESS",
      title: "One login → multiple parallel workers on your Windows host",
      body: "Local OS-user accounts (desk-1, desk-2, claude-1) + DPAPI credentials let one subscription drive parallel waves without cloud seat sprawl.",
      target: "Focus: 3harness",
      focusCol: "harness",
    },
    custody: {
      tone: "harness",
      badge: "ZERO-TRUST · 3HARNESS",
      title: "Zero-trust local code & key custody with no cloud broker",
      body: "Source clones stay on disk (--no-hardlinks), secrets stay in Windows DPAPI, and every merge passes an explicit verify_cmd + cross-review gate.",
      target: "Focus: 3harness",
      focusCol: "harness",
    },
    cloud: {
      tone: "rival",
      badge: "HONEST FIT · CLOUD / MAC",
      title: "Need mobile / cloud PR bots without Windows? Pick Cursor or Devin",
      body: "3harness is built for local Windows worker pools. If your team wants hosted Linux sandboxes, mobile triggers, or macOS cloud PR bots, Cursor Background Agents or Devin fits better.",
      target: "Focus: Cursor / Devin",
      focusCol: "cursor",
    },
  };

  const RIVAL_VERDICTS = {
    all: {
      tone: "harness",
      badge: "SIDE-BY-SIDE",
      title: "Choose based on where your code, keys, and review gates live",
      body: "Compare local Windows OS-user pools against hosted cloud agents and worktree managers across isolation, provider mix, and merge verification.",
      target: "Showing all tools",
      focusCol: "all",
    },
    cursor: {
      tone: "harness",
      badge: "VS CURSOR",
      title: "Local Windows pool vs Cursor Background Agents",
      body: "Keep Cursor for IDE-integrated cloud PRs; switch to 3harness when you want mixed providers (agy, Claude, Codex) and local DPAPI custody.",
      target: "Focus: Cursor",
      focusCol: "cursor",
    },
    squad: {
      tone: "harness",
      badge: "VS CLAUDE SQUAD",
      title: "OS-user isolation & verify gates vs Claude Squad worktrees",
      body: "Claude Squad is great for lightweight Claude-only tmux worktrees; 3harness adds OS-user boundaries, file-claim ledgers, and cross-account review.",
      target: "Focus: Claude Squad",
      focusCol: "squad",
    },
    devin: {
      tone: "harness",
      badge: "VS DEVIN",
      title: "Zero-broker local execution vs hosted Devin workspaces",
      body: "Devin excels at turnkey cloud delegation; 3harness keeps every file, token, and test run on your own machine with zero external subscriptions.",
      target: "Focus: Devin",
      focusCol: "devin",
    },
  };

  const compareEngine = document.querySelector(".compare-engine") || document.getElementById("compare");
  if (compareEngine) {
    const scenarioBtns = Array.from(compareEngine.querySelectorAll("[data-scenario]"));
    const rivalBtns = Array.from(compareEngine.querySelectorAll("[data-rival-filter]"));
    const verdictEl = compareEngine.querySelector(".scenario-verdict");
    const verdictBadge = compareEngine.querySelector(".verdict-badge");
    const verdictTitle = compareEngine.querySelector(".verdict-copy strong");
    const verdictBody = compareEngine.querySelector(".verdict-copy p");
    const verdictTarget = compareEngine.querySelector(".verdict-target");
    const tableEl = compareEngine.querySelector(".compare-pro-table, .compare-table");

    const applyVerdict = (info) => {
      if (!info) return;
      if (verdictEl) verdictEl.setAttribute("data-verdict-tone", info.tone);
      if (verdictBadge) verdictBadge.textContent = info.badge;
      if (verdictTitle) verdictTitle.textContent = info.title;
      if (verdictBody) verdictBody.textContent = info.body;
      if (verdictTarget) verdictTarget.textContent = info.target;

      if (tableEl) {
        tableEl.setAttribute("data-focus-col", info.focusCol);
        for (const cell of tableEl.querySelectorAll("[data-col], [data-column]")) {
          const col = cell.getAttribute("data-col") || cell.getAttribute("data-column");
          cell.classList.toggle("is-focused", info.focusCol !== "all" && col === info.focusCol);
        }
      }
    };

    for (const btn of scenarioBtns) {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-scenario");
        for (const item of scenarioBtns) {
          const active = item === btn;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const item of rivalBtns) {
          item.classList.remove("is-selected");
          item.setAttribute("aria-pressed", "false");
        }
        const info = SCENARIO_VERDICTS[key];
        applyVerdict(info);
        if (info) announce(`Scenario selected: ${info.title}`);
      });
    }

    for (const pill of rivalBtns) {
      pill.addEventListener("click", () => {
        const key = pill.getAttribute("data-rival-filter") || "all";
        for (const item of rivalBtns) {
          const active = item === pill;
          item.classList.toggle("is-selected", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const item of scenarioBtns) {
          item.classList.remove("is-active");
          item.setAttribute("aria-pressed", "false");
        }
        const info = RIVAL_VERDICTS[key] || RIVAL_VERDICTS.all;
        applyVerdict(info);
        announce(`Comparison filter: ${info.target}`);
      });
    }
  }

  // =========================================================================
  // 3. Interactive CTA Command Builder (.cta-builder)
  // =========================================================================
  const HOST_FLAGS = {
    antigravity: "antigravity",
    claude: "claude",
    codex: "codex",
    opencode: "opencode",
    vscode: "vscode",
  };

  const PACK_FLAGS = {
    "frontend-design": "frontend-design",
    "backend-api": "backend-api",
    "security-audit": "security-audit",
  };

  const ctaBuilder = document.querySelector(".cta-builder");
  if (ctaBuilder) {
    const hostBtns = Array.from(ctaBuilder.querySelectorAll("[data-cta-host]"));
    const packBtns = Array.from(ctaBuilder.querySelectorAll("[data-cta-pack]"));
    const cmdOutput = document.getElementById("cta-cmd-output");
    const copyBtn =
      ctaBuilder.querySelector("[data-cta-copy]") ||
      ctaBuilder.querySelector(".cta-copy-btn");

    const findInitial = (btns, attr, fallback) => {
      const active = btns.find(
        (b) => b.classList.contains("is-active") || b.getAttribute("aria-pressed") === "true"
      );
      return (active && active.getAttribute(attr)) || fallback;
    };

    const state = {
      host: findInitial(hostBtns, "data-cta-host", "antigravity"),
      pack: findInitial(packBtns, "data-cta-pack", "frontend-design"),
    };

    const buildCommand = () => {
      const host = HOST_FLAGS[state.host] || "antigravity";
      const pack = PACK_FLAGS[state.pack] || "frontend-design";
      return [
        "npm i -g 3harness",
        `3harness doctor && 3harness adapter install ${host}`,
        `3harness init --pack ${pack}`,
      ].join("\n");
    };

    const renderCommand = () => {
      const cmd = buildCommand();
      if (cmdOutput) cmdOutput.textContent = cmd;
    };

    for (const btn of hostBtns) {
      btn.addEventListener("click", () => {
        const nextHost = btn.getAttribute("data-cta-host");
        if (!nextHost) return;
        state.host = nextHost;
        for (const item of hostBtns) {
          const active = item === btn;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        }
        renderCommand();
        announce(`Host set to ${nextHost}.`);
      });
    }

    for (const btn of packBtns) {
      btn.addEventListener("click", () => {
        const nextPack = btn.getAttribute("data-cta-pack");
        if (!nextPack) return;
        state.pack = nextPack;
        for (const item of packBtns) {
          const active = item === btn;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        }
        renderCommand();
        announce(`Starter pack set to ${nextPack}.`);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        copyText(buildCommand(), copyBtn);
      });
    }

    renderCommand();
  }
})();
