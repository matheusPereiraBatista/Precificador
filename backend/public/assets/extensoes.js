// Central de Extensões — somente visual.
// Nenhuma chamada ao servidor: conectar marketplace entra numa etapa futura.
(function () {
  const MARKETPLACES = [
    { name: "Mercado Livre", tagline: "mercado livre", desc: "Plataforma de e-commerce e marketplace.", bg: "#ffe600", fg: "#2d3277", recommended: true },
    { name: "Shopee", tagline: "Shopee", desc: "Marketplace de produtos variados.", bg: "#ee4d2d", fg: "#ffffff", recommended: true },
    { name: "TikTok Shop", tagline: "TikTok Shop", desc: "Marketplace integrado ao TikTok.", bg: "#000000", fg: "#ffffff", recommended: true },
    { name: "Amazon", tagline: "amazon", desc: "Plataforma de marketplace.", bg: "#232f3e", fg: "#ff9900", recommended: true },
    { name: "Magalu", tagline: "magalu", desc: "Marketplace da Magazine Luiza.", bg: "#0086ff", fg: "#ffffff" },
    { name: "Temu", tagline: "TEMU", desc: "Marketplace internacional de varejo.", bg: "#fb7701", fg: "#ffffff" },
    { name: "Shein", tagline: "SHEIN", desc: "Marketplace de moda e variedades.", bg: "#000000", fg: "#ffffff" },
    { name: "Americanas", tagline: "americanas", desc: "Marketplace da Americanas.", bg: "#e60014", fg: "#ffffff" },
    { name: "Casas Bahia", tagline: "casas bahia", desc: "Marketplace da Casas Bahia.", bg: "#0033a0", fg: "#ffffff" },
  ];

  const esc = (v) => String(v ?? "").replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function cardHtml(m) {
    return `<article class="ext-card" data-ext-card data-search="${esc((m.name + " " + m.desc).toLowerCase())}">
      <div class="ext-card-brand" style="background:${m.bg};color:${m.fg}"><span>${esc(m.tagline)}</span></div>
      <div class="ext-card-body">
        <h3>${esc(m.name)}</h3>
        <p>${esc(m.desc)}</p>
        ${m.recommended ? '<span class="ext-badge"><i data-lucide="badge-check" aria-hidden="true"></i>Recomendado</span>' : ""}
        <button class="ext-connect-btn" type="button" data-ext-connect="${esc(m.name)}">Conectar</button>
      </div>
    </article>`;
  }

  function init() {
    const btn = document.getElementById("tabBtnExtensions");
    const panel = document.getElementById("tabExtensions");
    if (!btn || !panel) return;

    const grid = panel.querySelector("[data-ext-grid]");
    const empty = panel.querySelector("[data-ext-empty]");
    const noResults = panel.querySelector("[data-ext-no-results]");
    const search = panel.querySelector("[data-ext-search]");
    const innerTabs = panel.querySelectorAll("[data-ext-inner-tab]");
    const backdrop = panel.querySelector("[data-ext-modal]");
    let innerTab = "descubra";

    grid.innerHTML = MARKETPLACES.map(cardHtml).join("");
    if (window.lucide) window.lucide.createIcons();

    function applyView() {
      const term = (search.value || "").trim().toLowerCase();
      const showGrid = innerTab !== "instalacoes";
      grid.hidden = !showGrid;
      empty.hidden = showGrid;
      let visible = 0;
      grid.querySelectorAll("[data-ext-card]").forEach((card) => {
        const match = !term || card.dataset.search.includes(term);
        card.hidden = !match;
        if (match) visible += 1;
      });
      noResults.hidden = !(showGrid && visible === 0);
    }

    innerTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        innerTab = tab.dataset.extInnerTab;
        innerTabs.forEach((t) => t.classList.toggle("active", t === tab));
        applyView();
      });
    });
    search.addEventListener("input", applyView);

    // Ativa a aba Extensões e desativa as demais (o setActiveTab do app
    // principal não conhece esta aba, então o controle fica aqui).
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p === panel));
      document.querySelectorAll(".service-tabs .tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      localStorage.setItem("pricingActiveTab", "extensions");
      applyView();
    });
    document.querySelectorAll(".service-tabs .tab-btn").forEach((other) => {
      if (other === btn) return;
      other.addEventListener("click", () => {
        panel.classList.remove("active");
        btn.classList.remove("active");
      });
    });
    if (localStorage.getItem("pricingActiveTab") === "extensions") btn.click();

    // Modal placeholder do botão Conectar (sem OAuth/servidor ainda).
    grid.addEventListener("click", (event) => {
      const connect = event.target.closest("[data-ext-connect]");
      if (!connect) return;
      const market = MARKETPLACES.find((m) => m.name === connect.dataset.extConnect);
      if (!market) return;
      const brand = backdrop.querySelector("[data-ext-modal-brand]");
      brand.style.background = market.bg;
      brand.style.color = market.fg;
      brand.querySelector("span").textContent = market.tagline;
      backdrop.querySelector("[data-ext-modal-title]").textContent = `Conectar ${market.name}`;
      backdrop.classList.add("open");
    });
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop || event.target.closest("[data-ext-modal-close]")) {
        backdrop.classList.remove("open");
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") backdrop.classList.remove("open");
    });

    applyView();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
