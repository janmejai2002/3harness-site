(() => {
  "use strict";

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

  const fineQuery = window.matchMedia("(pointer: fine)");
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const init = () => {
    const root = document.documentElement;
    const isReducedMotion = () => motionQuery.matches;
    const isFinePointer = () => fineQuery.matches;

    // -----------------------------------------------------------------------
    // 1. Top Scroll-Progress Reading Bar (#scroll-progress-bar)
    // -----------------------------------------------------------------------
    let progressBar = document.getElementById("scroll-progress-bar");
    if (!progressBar && document.body) {
      progressBar = document.createElement("div");
      progressBar.id = "scroll-progress-bar";
      progressBar.setAttribute("aria-hidden", "true");
      document.body.appendChild(progressBar);
    }

    if (progressBar) {
      let scrollRaf = 0;
      const updateProgress = () => {
        scrollRaf = 0;
        const maxScroll = root.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? clamp(window.scrollY / maxScroll, 0, 1) : 0;
        progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      };
      const scheduleProgress = () => {
        if (!scrollRaf) scrollRaf = window.requestAnimationFrame(updateProgress);
      };
      window.addEventListener("scroll", scheduleProgress, { passive: true });
      window.addEventListener("resize", scheduleProgress, { passive: true });
      updateProgress();
    }

    // -----------------------------------------------------------------------
    // 2. Custom Interactive Studio Cursor
    // -----------------------------------------------------------------------
    const CURSOR_LABELS = {
      copy: "COPY",
      run: "RUN",
      inspect: "INSPECT",
    };

    let dotEl = null;
    let ringEl = null;
    let labelEl = null;
    let cursorMounted = false;
    let cursorRaf = 0;
    let targetX = -100;
    let targetY = -100;
    let dotX = -100;
    let dotY = -100;
    let ringX = -100;
    let ringY = -100;
    let currentMode = "";

    const mountCursor = () => {
      if (cursorMounted || !document.body) return;
      cursorMounted = true;

      dotEl = document.createElement("div");
      dotEl.className = "mc-cursor-dot";
      dotEl.setAttribute("aria-hidden", "true");
      const dotInner = document.createElement("div");
      dotInner.className = "mc-cursor-dot-inner";
      dotEl.appendChild(dotInner);

      ringEl = document.createElement("div");
      ringEl.className = "mc-cursor-ring";
      ringEl.setAttribute("aria-hidden", "true");
      const ringInner = document.createElement("div");
      ringInner.className = "mc-cursor-ring-inner";
      labelEl = document.createElement("span");
      labelEl.className = "mc-cursor-label";
      ringInner.appendChild(labelEl);
      ringEl.appendChild(ringInner);

      document.body.appendChild(ringEl);
      document.body.appendChild(dotEl);
    };

    const setCursorMode = (mode) => {
      if (!dotEl || !ringEl || !labelEl || mode === currentMode) return;
      currentMode = mode;
      if (mode) {
        dotEl.setAttribute("data-mode", mode);
        ringEl.setAttribute("data-mode", mode);
      } else {
        dotEl.removeAttribute("data-mode");
        ringEl.removeAttribute("data-mode");
      }
      labelEl.textContent = CURSOR_LABELS[mode] || "";
    };

    const renderCursor = () => {
      cursorRaf = 0;
      if (!dotEl || !ringEl) return;

      dotX += (targetX - dotX) * 0.45;
      dotY += (targetY - dotY) * 0.45;
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;

      dotEl.style.transform = `translate3d(${dotX.toFixed(2)}px, ${dotY.toFixed(2)}px, 0)`;
      ringEl.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0)`;

      const settled =
        Math.abs(targetX - dotX) < 0.05 &&
        Math.abs(targetY - dotY) < 0.05 &&
        Math.abs(targetX - ringX) < 0.05 &&
        Math.abs(targetY - ringY) < 0.05;

      if (!settled) {
        cursorRaf = window.requestAnimationFrame(renderCursor);
      } else {
        dotX = targetX;
        dotY = targetY;
        ringX = targetX;
        ringY = targetY;
        dotEl.style.transform = `translate3d(${dotX.toFixed(2)}px, ${dotY.toFixed(2)}px, 0)`;
        ringEl.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0)`;
      }
    };

    const canUseCursor = () => isFinePointer() && !isReducedMotion();

    const disableCursor = () => {
      root.classList.remove("has-custom-cursor", "is-cursor-visible");
      if (cursorRaf) {
        window.cancelAnimationFrame(cursorRaf);
        cursorRaf = 0;
      }
    };

    const onPointerMove = (e) => {
      if (!canUseCursor()) {
        disableCursor();
        return;
      }
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") {
        return;
      }

      if (!cursorMounted) {
        mountCursor();
        dotX = e.clientX;
        dotY = e.clientY;
        ringX = e.clientX;
        ringY = e.clientY;
      }

      targetX = e.clientX;
      targetY = e.clientY;

      root.classList.add("has-custom-cursor", "is-cursor-visible");

      const target = e.target instanceof Element ? e.target.closest("[data-cursor]") : null;
      const mode = target ? (target.getAttribute("data-cursor") || "").toLowerCase() : "";
      setCursorMode(mode);

      if (!cursorRaf) {
        cursorRaf = window.requestAnimationFrame(renderCursor);
      }
    };

    const onPointerDown = () => {
      if (!cursorMounted || !canUseCursor()) return;
      dotEl.classList.add("is-pressed");
      ringEl.classList.add("is-pressed");
    };

    const onPointerUp = () => {
      if (!cursorMounted) return;
      dotEl.classList.remove("is-pressed");
      ringEl.classList.remove("is-pressed");
    };

    const onPointerLeaveWindow = () => {
      root.classList.remove("is-cursor-visible");
      onPointerUp();
    };

    if (canUseCursor()) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointerup", onPointerUp, { passive: true });
      window.addEventListener("pointercancel", onPointerUp, { passive: true });
      root.addEventListener("mouseleave", onPointerLeaveWindow, { passive: true });
      window.addEventListener("blur", onPointerLeaveWindow, { passive: true });
    }

    const handleMediaChange = () => {
      if (!canUseCursor()) disableCursor();
    };
    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", handleMediaChange);
      fineQuery.addEventListener("change", handleMediaChange);
    }

    // -----------------------------------------------------------------------
    // 3. Magnetic Primary CTAs ([data-magnetic])
    // -----------------------------------------------------------------------
    const MAX_MAG_OFFSET = 6;
    for (const el of document.querySelectorAll("[data-magnetic]")) {
      const resetMagnetic = () => {
        el.classList.remove("is-magnetic-active");
        el.style.setProperty("--mc-mag-x", "0px");
        el.style.setProperty("--mc-mag-y", "0px");
      };

      el.addEventListener("pointermove", (e) => {
        if (!canUseCursor()) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const relX = clamp((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
        const relY = clamp((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
        el.classList.add("is-magnetic-active");
        el.style.setProperty("--mc-mag-x", `${(relX * MAX_MAG_OFFSET).toFixed(2)}px`);
        el.style.setProperty("--mc-mag-y", `${(relY * MAX_MAG_OFFSET).toFixed(2)}px`);
      }, { passive: true });

      el.addEventListener("pointerleave", resetMagnetic, { passive: true });
      el.addEventListener("pointercancel", resetMagnetic, { passive: true });
    }

    // -----------------------------------------------------------------------
    // 4. Linear / Vercel Radial Spotlight Cards ([data-spotlight])
    // -----------------------------------------------------------------------
    const spotlightTargets = new Set(
      document.querySelectorAll(
        "[data-spotlight], .proof-tile, .scenario-card, .control-room, .host-workbench, .cta-builder"
      )
    );

    for (const card of spotlightTargets) {
      const clearSpotlight = () => card.classList.remove("is-spotlight");

      card.addEventListener("pointermove", (e) => {
        if (!isFinePointer()) return;
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty("--mx", `${x.toFixed(1)}px`);
        card.style.setProperty("--my", `${y.toFixed(1)}px`);
        card.classList.add("is-spotlight");
      }, { passive: true });

      card.addEventListener("pointerleave", clearSpotlight, { passive: true });
      card.addEventListener("pointercancel", clearSpotlight, { passive: true });
    }

    // -----------------------------------------------------------------------
    // 5. Editorial Scroll-Linked Reveals ([data-reveal])
    // -----------------------------------------------------------------------
    const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
    if (revealEls.length) {
      if (isReducedMotion() || typeof window.IntersectionObserver !== "function") {
        for (const el of revealEls) el.classList.add("is-revealed");
      } else {
        root.classList.add("mc-reveal-ready");
        const revealObserver = new IntersectionObserver(
          (entries, obs) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              entry.target.classList.add("is-revealed");
              obs.unobserve(entry.target);
            }
          },
          { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
        );
        for (const el of revealEls) revealObserver.observe(el);
      }
    }

    // -----------------------------------------------------------------------
    // 6. Tabular Metric Count-Up ([data-countup])
    // -----------------------------------------------------------------------
    const countupEls = Array.from(document.querySelectorAll("[data-countup]"));
    if (countupEls.length) {
      const parseCountup = (el) => {
        const raw = (el.getAttribute("data-countup") || "").trim();
        const target = Number(raw);
        if (!Number.isFinite(target)) return null;
        const prefix = el.getAttribute("data-countup-prefix") || "";
        const explicitSuffix = el.getAttribute("data-countup-suffix");
        let suffix = explicitSuffix !== null ? explicitSuffix : "";
        if (explicitSuffix === null) {
          const match = (el.textContent || "").trim().match(/^[\d.,\s]+([^\d.,\s].*)$/);
          if (match) suffix = match[1];
        }
        const decimals = raw.includes(".") ? (raw.split(".")[1] || "").length : 0;
        return { target, prefix, suffix, decimals };
      };

      const formatValue = (val, decimals, prefix, suffix) => {
        const num = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
        return `${prefix}${num}${suffix}`;
      };

      const runCountup = (el, spec) => {
        if (el.dataset.countupDone === "1") return;
        el.dataset.countupDone = "1";

        if (isReducedMotion()) {
          el.textContent = formatValue(spec.target, spec.decimals, spec.prefix, spec.suffix);
          return;
        }

        const duration = 900;
        const start = performance.now();
        const tick = (now) => {
          const t = clamp((now - start) / duration, 0, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          el.textContent = formatValue(spec.target * eased, spec.decimals, spec.prefix, spec.suffix);
          if (t < 1) {
            window.requestAnimationFrame(tick);
          } else {
            el.textContent = formatValue(spec.target, spec.decimals, spec.prefix, spec.suffix);
          }
        };
        window.requestAnimationFrame(tick);
      };

      if (isReducedMotion() || typeof window.IntersectionObserver !== "function") {
        for (const el of countupEls) {
          const spec = parseCountup(el);
          if (spec) runCountup(el, spec);
        }
      } else {
        const countObserver = new IntersectionObserver(
          (entries, obs) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const spec = parseCountup(entry.target);
              if (spec) runCountup(entry.target, spec);
              obs.unobserve(entry.target);
            }
          },
          { threshold: 0.25 }
        );
        for (const el of countupEls) countObserver.observe(el);
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
