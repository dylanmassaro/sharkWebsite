/* ============================================================
   SHARKPEDIA — app logic
   Data-driven rendering, search/filter/sort, modal, atmosphere
   ============================================================ */
(function () {
  "use strict";

  const D = window.SHARK_DATA || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const STATUS = {
    LC: { label: "Least Concern", color: "var(--st-LC)" },
    NT: { label: "Near Threatened", color: "var(--st-NT)" },
    VU: { label: "Vulnerable", color: "var(--st-VU)" },
    EN: { label: "Endangered", color: "var(--st-EN)" },
    CR: { label: "Critically Endangered", color: "var(--st-CR)" },
    DD: { label: "Data Deficient", color: "var(--st-DD)" },
    NE: { label: "Not Evaluated", color: "var(--st-NE)" },
  };
  const SIZE = {
    small: "Small (< 1.5 m)", medium: "Medium (1.5–3 m)",
    large: "Large (3–5 m)", giant: "Giant (> 5 m)",
  };
  const DANGER = {
    1: "Harmless", 2: "Very low risk", 3: "Potentially risky",
    4: "Dangerous", 5: "Has caused fatalities",
  };

  const fmtLen = (m) => (m >= 1 ? `${(+m).toFixed(m % 1 ? 1 : 0)} m` : `${Math.round(m * 100)} cm`);
  const fmtWeight = (kg) => {
    if (!kg && kg !== 0) return "—";
    if (kg >= 1000) return `${(kg / 1000).toFixed(kg % 1000 ? 1 : 0)} t`;
    if (kg >= 1) return `${Math.round(kg)} kg`;
    return `${(kg * 1000).toFixed(0)} g`;
  };

  /* ---------------- HERO / WELCOME ---------------- */
  function renderWelcome() {
    const w = D.welcome; if (!w) return;
    if (w.headline) $("#hero-title").textContent = w.headline;
    if (w.dedication) $("#hero-dedication").textContent = w.dedication;
    if (w.subtext) $("#hero-subtext").textContent = w.subtext;
    if (w.ctaLabel) $("#hero-cta").textContent = w.ctaLabel + " ↓";
  }

  /* ---------------- SPOTLIGHT ---------------- */
  function renderSpotlight() {
    const s = D.spotlight; if (!s) return;
    if (s.intro) $("#spotlight-intro").textContent = s.intro;

    const feats = $("#spotlight-features");
    feats.innerHTML = (s.sections || []).map((sec) => `
      <article class="feature">
        <h3>${esc(sec.heading)}</h3>
        <p>${esc(sec.body)}</p>
      </article>`).join("");

    const grid = $("#spotlight-species");
    grid.innerHTML = (s.species || []).map((sp) => `
      <div class="hh-species">
        <b>${esc(sp.commonName)}</b>
        <i>${esc(sp.scientificName)}</i>
        <span>${esc(sp.note)}</span>
      </div>`).join("");

    const facts = $("#spotlight-facts");
    facts.innerHTML = (s.funFacts || []).map((f) => `<li>${esc(f)}</li>`).join("");

    // annotations on the artwork
    const annot = $("#spotlight-annot");
    if (annot) annot.innerHTML = "";
  }

  /* ---------------- ORDERS ---------------- */
  function renderOrders() {
    const grid = $("#orders-grid"); if (!grid) return;
    grid.innerHTML = (D.orders || []).map((o, i) => `
      <article class="order-card">
        <div class="order-card__num">Order ${String(i + 1).padStart(2, "0")}</div>
        <div class="order-card__emoji">${esc(o.emoji || "🦈")}</div>
        <h3 class="order-card__name">${esc(o.name)}</h3>
        <div class="order-card__common">${esc(o.commonName)}</div>
        <div class="order-card__meaning">${esc(o.meaning)}</div>
        <p class="order-card__summary">${esc(o.summary)}</p>
        <div class="order-card__traits">${(o.keyTraits || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="order-card__meta">
          <span class="order-card__count">${esc(o.speciesCount || "")}</span>
          <span class="order-card__examples">${esc((o.exampleSpecies || []).slice(0, 3).join(" · "))}</span>
        </div>
      </article>`).join("");
  }

  /* ---------------- SPECIES EXPLORER ---------------- */
  const species = (D.species || []).slice();
  const state = { q: "", order: null, size: null, danger: null, status: null, sort: "order" };
  const orderIndex = {};
  (D.orders || []).forEach((o, i) => { orderIndex[o.name] = i; });

  function buildFilters() {
    // Order chips
    const orders = Array.from(new Set(species.map((s) => s.order)))
      .sort((a, b) => (orderIndex[a] ?? 99) - (orderIndex[b] ?? 99));
    chipGroup("#filter-order", "order", orders.map((o) => ({ val: o, label: o })), "All orders");

    // Size chips
    const sizes = ["small", "medium", "large", "giant"].filter((s) => species.some((sp) => sp.sizeClass === s));
    chipGroup("#filter-size", "size", sizes.map((s) => ({ val: s, label: SIZE[s] })), "Any size");

    // Danger chips
    chipGroup("#filter-danger", "danger", [
      { val: "low", label: "🕊️ Harmless (1–2)" },
      { val: "mid", label: "⚠️ Caution (3)" },
      { val: "high", label: "🦈 Dangerous (4–5)" },
    ], "Any risk");

    // Conservation chips
    const statuses = Object.keys(STATUS).filter((c) => species.some((sp) => sp.conservationCode === c));
    chipGroup("#filter-status", "status", statuses.map((c) => ({
      val: c, label: c, dot: STATUS[c].color, title: STATUS[c].label,
    })), "Any status");
  }

  function chipGroup(sel, key, items, allLabel) {
    const box = $(sel); if (!box) return;
    const all = `<button class="chip" data-key="${key}" data-val="" aria-pressed="true">${esc(allLabel)}</button>`;
    box.innerHTML = all + items.map((it) => `
      <button class="chip" data-key="${key}" data-val="${esc(it.val)}" aria-pressed="false"${it.title ? ` title="${esc(it.title)}"` : ""}>
        ${it.dot ? `<span class="chip__dot" style="background:${it.dot}"></span>` : ""}${esc(it.label)}
      </button>`).join("");
  }

  function matchDanger(band, lvl) {
    if (band === "low") return lvl <= 2;
    if (band === "mid") return lvl === 3;
    if (band === "high") return lvl >= 4;
    return true;
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = species.filter((s) => {
      if (state.order && s.order !== state.order) return false;
      if (state.size && s.sizeClass !== state.size) return false;
      if (state.status && s.conservationCode !== state.status) return false;
      if (state.danger && !matchDanger(state.danger, s.dangerLevel)) return false;
      if (q) {
        const hay = [s.commonName, s.scientificName, s.family, s.order, s.distinctiveFeature, s.description, s.habitat, (s.funFacts || []).join(" ")].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const by = state.sort;
    list.sort((a, b) => {
      if (by === "name") return a.commonName.localeCompare(b.commonName);
      if (by === "size-desc") return b.maxLength_m - a.maxLength_m;
      if (by === "size-asc") return a.maxLength_m - b.maxLength_m;
      if (by === "danger") return b.dangerLevel - a.dangerLevel || b.maxLength_m - a.maxLength_m;
      // by order, then size desc
      return (orderIndex[a.order] ?? 99) - (orderIndex[b.order] ?? 99) || b.maxLength_m - a.maxLength_m;
    });
    return list;
  }

  function speciesCard(s) {
    const st = STATUS[s.conservationCode] || STATUS.NE;
    const dm = [1, 2, 3, 4, 5].map((n) => `<i class="${n <= s.dangerLevel ? "on" : ""}"></i>`).join("");
    return `
      <button class="species-card" data-id="${esc(s.id)}" aria-label="${esc(s.commonName)} — open profile">
        <div class="species-card__top">
          <span class="species-card__emoji">${esc(s.emoji || "🦈")}</span>
          <span class="species-card__status" style="background:${st.color}22;color:${st.color}" title="${esc(st.label)}">${esc(s.conservationCode)}</span>
        </div>
        <div class="species-card__body">
          <div class="species-card__name">${esc(s.commonName)}</div>
          <div class="species-card__sci">${esc(s.scientificName)}</div>
          <div class="species-card__feature">${esc(s.distinctiveFeature)}</div>
          <div class="species-card__foot">
            <span class="species-card__size">Up to <b>${fmtLen(s.maxLength_m)}</b></span>
            <span class="danger-meter" title="${esc(DANGER[s.dangerLevel] || "")}" aria-label="Danger ${s.dangerLevel} of 5">${dm}</span>
          </div>
        </div>
        <span class="species-card__order-tag">${esc(s.order)}</span>
      </button>`;
  }

  function renderGrid() {
    const grid = $("#species-grid");
    const list = filtered();
    grid.innerHTML = list.map(speciesCard).join("");
    $("#result-count").textContent = `${list.length} shark${list.length === 1 ? "" : "s"}`;
    $("#explorer-empty").hidden = list.length !== 0;
    const anyFilter = state.q || state.order || state.size || state.danger || state.status;
    $("#clear-filters").hidden = !anyFilter;
  }

  /* ---------------- MODAL ---------------- */
  let lastFocused = null;
  let trapHandler = null;

  // Split a description into paragraphs. Data uses \n\n between paragraphs;
  // also break on sentence + double-space. Avoids regex lookbehind so the
  // whole script keeps parsing on older Safari/iOS engines.
  function toParagraphs(text) {
    const t = String(text || "").replace(/([.!?])\s{2,}/g, "$1\n\n").split(/\n\n+/)
      .map((p) => p.trim()).filter(Boolean);
    return t.length ? t : [String(text || "")];
  }

  function focusables(root) {
    return Array.from(root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
    )).filter((el) => el.offsetParent !== null);
  }
  function setPageInert(on) {
    document.querySelectorAll("header.nav, main, footer.footer").forEach((el) => {
      if (on) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); }
      else { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); }
    });
  }
  function installTrap(panel) {
    trapHandler = (e) => {
      if (e.key !== "Tab") return;
      const list = focusables(panel);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", trapHandler, true);
  }
  function removeTrap() {
    if (trapHandler) { document.removeEventListener("keydown", trapHandler, true); trapHandler = null; }
  }

  function openModal(id) {
    const s = species.find((x) => x.id === id); if (!s) return;
    const st = STATUS[s.conservationCode] || STATUS.NE;
    const stat = (label, val) => `<div class="md-stat"><span>${label}</span><b>${val}</b></div>`;
    $("#modal-content").innerHTML = `
      <div class="md-hero">
        <div class="md-emoji">${esc(s.emoji || "🦈")}</div>
        <h2 class="md-name" id="modal-name">${esc(s.commonName)}</h2>
        <div class="md-sci">${esc(s.scientificName)}</div>
        <div class="md-tags">
          <span class="md-tag">${esc(s.order)}</span>
          <span class="md-tag">${esc(s.family)}</span>
          <span class="md-tag" style="color:${st.color};border-color:${st.color}55">${esc(st.label)}</span>
          <span class="md-tag">${esc(SIZE[s.sizeClass] || "")}</span>
        </div>
      </div>
      <div class="md-feature">${esc(s.distinctiveFeature)}</div>
      <div class="md-body">${toParagraphs(s.description).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      <div class="md-stats">
        ${stat("Max length", fmtLen(s.maxLength_m))}
        ${stat("Typical length", fmtLen(s.typicalLength_m))}
        ${stat("Weight", fmtWeight(s.weight_kg))}
        ${stat("Lifespan", s.lifespan_years ? `${s.lifespan_years} yrs` : "—")}
        ${stat("Depth", esc(s.depthRange || "—"))}
        ${stat("Diet", esc(s.diet))}
        ${stat("Habitat", esc(s.habitat))}
        ${stat("Found in", esc(s.distribution))}
        ${stat("Danger to people", esc(DANGER[s.dangerLevel] || "—"))}
      </div>
      <div class="md-facts">
        <h4>Fun facts 🐠</h4>
        <ul>${(s.funFacts || []).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        <p style="margin-top:14px;color:var(--muted);font-size:.9rem">${esc(s.dangerNote || "")}</p>
      </div>`;
    lastFocused = document.activeElement;
    const modal = $("#modal");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    setPageInert(true);
    installTrap(modal.querySelector(".modal__panel"));
    $("#modal .modal__close").focus();
    modal.querySelector(".modal__scroll").scrollTop = 0;
  }
  function closeModal() {
    if ($("#modal").hidden) return;
    removeTrap();
    setPageInert(false);
    $("#modal").hidden = true;
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  /* ---------------- SUPPORTING SECTIONS ---------------- */
  function renderAnatomy() {
    if (D.anatomy && D.anatomy.intro) $("#anatomy-intro").textContent = D.anatomy.intro;
    const grid = $("#anatomy-grid"); if (!grid) return;
    grid.innerHTML = ((D.anatomy && D.anatomy.parts) || []).map((p) => `
      <article class="anatomy-card reveal">
        <div class="anatomy-card__icon">${esc(p.icon || "🦈")}</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
      </article>`).join("");
  }
  function renderMyths() {
    if (D.myths && D.myths.intro) $("#myths-intro").textContent = D.myths.intro;
    const grid = $("#myths-grid"); if (!grid) return;
    grid.innerHTML = ((D.myths && D.myths.myths) || []).map((m) => `
      <article class="myth-card reveal">
        <div class="myth-card__myth"><p>“${esc(m.myth)}”</p></div>
        <div class="myth-card__fact"><p>${esc(m.fact)}</p></div>
      </article>`).join("");
  }
  function renderConservation() {
    const c = D.conservation; if (!c) return;
    if (c.intro) $("#cons-intro").textContent = c.intro;
    $("#threats-list").innerHTML = (c.threats || []).map((t) => `
      <li><b>${esc(t.name)}</b><span>${esc(t.description)}</span></li>`).join("");
    $("#status-list").innerHTML = (c.statusLevels || []).map((s) => {
      const col = (STATUS[s.code] || {}).color || "var(--muted)";
      return `<li><span class="code" style="background:${col}22;color:${col}">${esc(s.code)}</span><div><b>${esc(s.label)}</b> — <span>${esc(s.description)}</span></div></li>`;
    }).join("");
    $("#help-list").innerHTML = (c.howToHelp || []).map((h) => `<li>${esc(h)}</li>`).join("");
  }
  function renderGlossary() {
    const list = $("#glossary-list"); if (!list) return;
    list.innerHTML = (D.glossary || []).slice().sort((a, b) => a.term.localeCompare(b.term))
      .map((g) => `<div class="glossary__item"><dt>${esc(g.term)}</dt><dd>${esc(g.definition)}</dd></div>`).join("");
  }

  /* ---------------- INTERACTIONS ---------------- */
  function wireEvents() {
    // Chips
    $$(".filter-group").forEach((group) => {
      group.addEventListener("click", (e) => {
        const chip = e.target.closest(".chip"); if (!chip) return;
        const key = chip.dataset.key, val = chip.dataset.val || null;
        state[key] = val;
        $$(".chip", group).forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.val || null) === val)));
        renderGrid();
      });
    });
    // Search
    let t;
    $("#search").addEventListener("input", (e) => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = e.target.value; renderGrid(); }, 120);
    });
    // Sort
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
    // Clear
    $("#clear-filters").addEventListener("click", () => {
      Object.assign(state, { q: "", order: null, size: null, danger: null, status: null });
      $("#search").value = "";
      $$(".chip").forEach((c) => c.setAttribute("aria-pressed", String(!c.dataset.val)));
      renderGrid();
    });
    // Species cards (delegate)
    $("#species-grid").addEventListener("click", (e) => {
      const card = e.target.closest(".species-card"); if (card) openModal(card.dataset.id);
    });
    // Modal close
    $("#modal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

    // Nav mobile
    const nav = $(".nav"), toggle = $("#nav-toggle");
    const setNav = (open) => {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    toggle.addEventListener("click", () => setNav(!nav.classList.contains("open")));
    $$(".nav__links a").forEach((a) => a.addEventListener("click", () => setNav(false)));
    $("#to-top").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  /* ---------------- SCROLL REVEAL ---------------- */
  function initReveal() {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      $$(".reveal").forEach((el) => el.classList.add("in")); return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en, i) => {
        if (en.isIntersecting) {
          en.target.style.transitionDelay = `${Math.min(i * 60, 240)}ms`;
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  /* ---------------- MARINE SNOW ---------------- */
  function initSnow() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = $("#marine-snow"); if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w, h, parts, raf;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = canvas.width = innerWidth * DPR; h = canvas.height = innerHeight * DPR;
      canvas.style.width = innerWidth + "px"; canvas.style.height = innerHeight + "px";
      const count = Math.round((innerWidth * innerHeight) / 26000);
      parts = Array.from({ length: count }, () => spawn());
    }
    function spawn() {
      return {
        x: Math.random() * w, y: Math.random() * h,
        r: (Math.random() * 1.6 + 0.4) * DPR,
        vy: (Math.random() * 0.28 + 0.06) * DPR,
        vx: (Math.random() - 0.5) * 0.12 * DPR,
        a: Math.random() * 0.5 + 0.15,
        tw: Math.random() * Math.PI * 2,
      };
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y += p.vy; p.x += p.vx; p.tw += 0.02;
        if (p.y > h + 6) { p.y = -6; p.x = Math.random() * w; }
        const a = p.a * (0.6 + 0.4 * Math.sin(p.tw));
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180,230,255,${a})`; ctx.fill();
      }
      if (running) raf = requestAnimationFrame(tick);
    }
    let running = true;
    resize(); tick();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 200); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (!running) { running = true; tick(); }
    });
  }

  /* ---------------- HERO PARALLAX ---------------- */
  function initHeroParallax() {
    const shark = $(".hero__shark");
    if (shark && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      addEventListener("scroll", () => {
        const y = window.scrollY;
        if (y < innerHeight) shark.style.transform = `translateY(calc(-50% + ${y * 0.15}px))`;
      }, { passive: true });
    }
  }

  /* ---------------- INIT ---------------- */
  function init() {
    renderWelcome();
    renderSpotlight();
    renderOrders();
    buildFilters();
    renderGrid();
    renderAnatomy();
    renderMyths();
    renderConservation();
    renderGlossary();
    wireEvents();
    initReveal();
    initSnow();
    initHeroParallax();
  }

  function safeInit() {
    try { init(); }
    catch (err) {
      console.error("Sharkpedia init failed:", err);
      // Never leave the page stuck behind hidden reveal elements.
      $$(".reveal").forEach((el) => el.classList.add("in"));
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", safeInit);
  else safeInit();
})();
