const defaultGeneralConfig = { tax: 8, fixedPct: 11 };
const defaultChannelConfig = {
  commissions: { ml: 12.5, "ml-premium": 16.5, amazon: 15, magalu: 16 },
  customChannels: [],
  shopeeRules: [
    { min: 0, max: 79.99, commission: 20, fee: 4 },
    { min: 80, max: 99.99, commission: 14, fee: 16 },
    { min: 100, max: 199.99, commission: 14, fee: 20 },
    { min: 200, max: 499.99, commission: 14, fee: 26 },
    { min: 500, max: Infinity, commission: 14, fee: 26 }
  ],
  tiktokRules: [
    { min: 0, max: 49.99, commission: 10, fee: 4 },
    { min: 50, max: Infinity, commission: 6, fee: 6 }
  ]
};

let generalConfig = { ...defaultGeneralConfig };
let channelConfig = cloneChannelConfig(defaultChannelConfig);
let editingId = null;
let savedProductsSort = { key: "date", direction: "desc" };
let latestCalculation = null;
let recalcTimer = null;
let productsSyncTimer = null;
let settingsSyncTimer = null;
let catalogSearchTimer = null;
let settingsDirty = false;
let shippingEnabled = true;
let lastShippingValue = 0;
let selectedProductIds = new Set();
let selectedCatalogSkus = new Set();
let catalogPage = 1;
const catalogPageSize = 50;
let catalogTotal = 0;
let catalogQuery = "";
let catalogListSearchTimer = null;
const isDemoMode = document.body?.dataset?.demoMode === "1";
let lastSelectedMarketplace = localStorage.getItem("pricingLastMarketplace") || "ml";
let currentTheme = localStorage.getItem("pricingTheme") || "light";
let currentLayout = localStorage.getItem("pricingLayout") || "classic";

const fields = ["productName", "marketplace", "commission", "itemFee", "tax", "fixedPct", "profit", "costProduct", "shipping", "packaging", "manualPrice"];
const text = (id) => document.getElementById(id).value.trim();
const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const money = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => `${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

function cloneChannelConfig(config) {
  return {
    commissions: { ...(config.commissions || {}) },
    customChannels: (config.customChannels || []).map((c) => ({ ...c })),
    shopeeRules: (config.shopeeRules || []).map((rule) => ({ ...rule })),
    tiktokRules: (config.tiktokRules || []).map((rule) => ({ ...rule })),
    tiktokShippingCap: config.tiktokShippingCap ?? 50,
    tiktokShippingRate: config.tiktokShippingRate ?? 6
  };
}

function parseBRNumber(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\s/g, "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}
function read(id) { return parseBRNumber(document.getElementById(id).value); }
function formatNumberBR(n) {
  return Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function setFmt(id, n) {
  const el = document.getElementById(id);
  if (el) el.value = formatNumberBR(n);
}
function writeText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}
function writeHtml(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}
function rememberMarketplace(value) {
  if (!value) return;
  lastSelectedMarketplace = value;
  localStorage.setItem("pricingLastMarketplace", value);
}
function setShippingEnabled(enabled) {
  const shippingInput = document.getElementById("shipping");
  if (!shippingInput) return;

  if (enabled) {
    shippingEnabled = true;
    setFmt("shipping", lastShippingValue);
  } else {
    lastShippingValue = read("shipping");
    shippingEnabled = false;
    setFmt("shipping", 0);
  }
  const toggle = document.getElementById("shippingToggle");
  const shell = document.getElementById("shippingShell");
  if (toggle) {
    toggle.classList.toggle("active", shippingEnabled);
    toggle.setAttribute("aria-pressed", shippingEnabled ? "true" : "false");
    toggle.setAttribute("aria-label", shippingEnabled ? "Usar custo de envio no cálculo" : "Ignorar custo de envio no cálculo");
  }
  if (shell) shell.classList.toggle("disabled-value", !shippingEnabled);
}
function slugify(value) {
  return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function showStatus(message) {
  const statusBox = document.getElementById("statusBox");
  statusBox.textContent = message;
  statusBox.style.display = "block";
  window.clearTimeout(showStatus.timer);
  showStatus.timer = window.setTimeout(() => { statusBox.style.display = "none"; }, 3200);
}

async function copyTextToClipboard(value) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return true;
  }
  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.top = "-1000px";
  document.body.appendChild(textArea);
  textArea.select();
  const ok = document.execCommand("copy");
  textArea.remove();
  return ok;
}

async function copySalePrice() {
  const value = document.getElementById("priceOut")?.textContent?.trim() || "";
  const button = document.getElementById("copyPriceBtn");
  const hint = document.getElementById("copyPriceHint");
  if (!value) return;
  try {
    await copyTextToClipboard(value);
    button?.classList.add("copied");
    if (hint) hint.textContent = "Preço copiado";
    window.clearTimeout(copySalePrice.timer);
    copySalePrice.timer = window.setTimeout(() => {
      button?.classList.remove("copied");
      if (hint) hint.textContent = "Sugestão ideal";
    }, 1800);
  } catch {
    showStatus("Não foi possível copiar o preço.");
  }
}

function setMobilePricingView(view) {
  const isResult = view === "result";
  document.body.classList.toggle("mobile-pricing-result", isResult);
  document.body.classList.toggle("mobile-pricing-inputs", !isResult);
  document.querySelectorAll("[data-mobile-pricing-view]").forEach((button) => {
    button.classList.toggle("active", button.getAttribute("data-mobile-pricing-view") === view);
  });
}

function initMobilePricingFlow() {
  const media = window.matchMedia("(max-width: 720px)");
  function sync() {
    if (media.matches) {
      if (!document.body.classList.contains("mobile-pricing-result")) setMobilePricingView("inputs");
    } else {
      document.body.classList.remove("mobile-pricing-inputs", "mobile-pricing-result");
      document.querySelectorAll("[data-mobile-pricing-view]").forEach((button) => button.classList.remove("active"));
      document.querySelector('[data-mobile-pricing-view="inputs"]')?.classList.add("active");
    }
  }
  sync();
  media.addEventListener?.("change", sync);
}

function togglePriceComposition() {
  const card = document.querySelector(".service-result-card");
  const button = document.getElementById("toggleCompositionBtn");
  if (!card || !button) return;
  const open = !card.classList.contains("composition-open");
  card.classList.toggle("composition-open", open);
  button.setAttribute("aria-expanded", open ? "true" : "false");
  button.textContent = open ? "Ocultar composição do preço" : "Ver composição do preço";
}

function applyTheme(theme) {
  currentTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = currentTheme;
  localStorage.setItem("pricingTheme", currentTheme);
  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.classList.toggle("active", button.getAttribute("data-theme-choice") === currentTheme);
  });
}

function applyLayout(layout) {
  currentLayout = layout === "compact" ? "compact" : "classic";
  document.documentElement.dataset.layout = currentLayout;
  localStorage.setItem("pricingLayout", currentLayout);
  document.querySelectorAll("[data-layout-choice]").forEach((button) => {
    button.classList.toggle("active", button.getAttribute("data-layout-choice") === currentLayout);
  });
}

function bindMaskedInput(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("focus", () => { el.value = String(parseBRNumber(el.value)).replace(".", ","); });
  el.addEventListener("blur", () => {
    setFmt(id, parseBRNumber(el.value));
    if (id.startsWith("purchase")) updatePurchaseIdeal();
    else scheduleRecalc();
  });
}

function setActiveTab(tab) {
  ["Pricing", "Purchase", "Config", "General", "Products", "Stores"].forEach((name) => {
    const key = name.toLowerCase();
    document.getElementById(`tab${name}`)?.classList.toggle("active", tab === key);
    document.getElementById(`tabBtn${name}`)?.classList.toggle("active", tab === key);
  });
  if (document.getElementById(`tab${tab.charAt(0).toUpperCase()}${tab.slice(1)}`)) {
    localStorage.setItem("pricingActiveTab", tab);
  }
}

function reloadKeepingTab(tab = "stores") {
  sessionStorage.setItem("pricingActiveTabAfterReload", tab);
  localStorage.setItem("pricingActiveTab", tab);
  const baseUrl = `${window.location.pathname}${window.location.search}`;
  window.location.href = `${baseUrl}#${tab}`;
  window.location.reload();
}

function getInitialActiveTab() {
  const fromHash = normalizeText(window.location.hash.replace("#", ""));
  const fromSession = sessionStorage.getItem("pricingActiveTabAfterReload");
  if (fromSession) sessionStorage.removeItem("pricingActiveTabAfterReload");
  const requested = fromHash || fromSession || localStorage.getItem("pricingActiveTab") || "pricing";
  const allowed = ["pricing", "purchase", "config", "general", "products", "stores"];
  const tab = allowed.includes(requested) ? requested : "pricing";
  const id = `tab${tab.charAt(0).toUpperCase()}${tab.slice(1)}`;
  return document.getElementById(id) ? tab : "pricing";
}

function normalizeText(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function setStoreFilterOptions(selectId, rows, getter, allLabel) {
  const select = document.getElementById(selectId);
  if (!select) return;
  const currentValue = select.value;
  const options = new Map();

  rows.forEach((row) => {
    const entry = getter(row);
    const value = normalizeText(entry.value);
    const label = String(entry.label || "").trim();
    if (!value || !label || options.has(value)) return;
    options.set(value, label);
  });

  select.innerHTML = "";
  const all = document.createElement("option");
  all.value = "";
  all.textContent = allLabel;
  select.appendChild(all);

  [...options.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))
    .forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.appendChild(option);
    });

  select.value = options.has(currentValue) ? currentValue : "";
}

function refreshStoreFilters() {
  const rows = [...document.querySelectorAll("[data-store-row]")];
  setStoreFilterOptions("storeStatusFilter", rows, (row) => {
    const text = row.getAttribute("data-status-text") || "Sem status";
    return { value: text || "sem-status", label: text || "Sem status" };
  }, "Todos os status");
  setStoreFilterOptions("storeMarketplaceFilter", rows, (row) => {
    const text = row.getAttribute("data-marketplace-text") || "";
    return { value: text, label: text };
  }, "Todos os canais");
  setStoreFilterOptions("storeOwnerFilter", rows, (row) => {
    const text = row.getAttribute("data-responsavel") || "";
    return { value: text || "sem-responsavel", label: text || "Sem responsavel" };
  }, "Todos os responsaveis");
}

function filterStoreRows() {
  const search = normalizeText(document.getElementById("storeSearch")?.value || "");
  const status = normalizeText(document.getElementById("storeStatusFilter")?.value || "");
  const marketplace = normalizeText(document.getElementById("storeMarketplaceFilter")?.value || "");
  const owner = normalizeText(document.getElementById("storeOwnerFilter")?.value || "");
  let visible = 0;

  document.querySelectorAll("[data-store-row]").forEach((row) => {
    const rowSearch = normalizeText(row.getAttribute("data-search") || "");
    const rowStatus = normalizeText(row.getAttribute("data-status") || "");
    const rowMarketplace = normalizeText(row.getAttribute("data-marketplace") || "");
    const rowOwner = normalizeText(row.getAttribute("data-owner") || "");
    const matchesSearch = !search || rowSearch.includes(search);
    const matchesStatus = !status || rowStatus.includes(status);
    const matchesMarketplace = !marketplace || rowMarketplace.includes(marketplace);
    const matchesOwner = !owner || rowOwner === owner;
    const show = matchesSearch && matchesStatus && matchesMarketplace && matchesOwner;
    row.hidden = !show;
    if (show) visible++;
  });

  const count = document.getElementById("storeVisibleCount");
  if (count) count.textContent = String(visible);
}

function clearStoreFilters() {
  ["storeSearch", "storeStatusFilter", "storeMarketplaceFilter", "storeOwnerFilter"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  filterStoreRows();
}

function selectStoreCard(row) {
  if (!row) return;
  document.querySelectorAll("[data-store-row].selected").forEach((card) => {
    if (card !== row) card.classList.remove("selected");
  });
  row.classList.toggle("selected");
}

function setStoreStatus(message, type = "status") {
  const box = document.getElementById("storeStatusBox");
  if (!box) return;
  box.className = type === "warn" ? "warn" : "status";
  box.textContent = message;
  box.style.display = "block";
}

function setStoreEditorVisible(visible) {
  const editor = document.getElementById("storeEditor");
  if (editor) editor.hidden = !visible;
}

function openStoreEditor(row = null) {
  document.getElementById("storeEditorTitle").textContent = row ? "Editar loja" : "Nova loja";
  document.getElementById("storeEditId").value = row?.dataset.storeId || "";
  document.getElementById("storeEditLoja").value = row?.dataset.loja || "";
  document.getElementById("storeEditResponsavel").value = row?.dataset.responsavel || "";
  document.getElementById("storeEditStatus").value = row?.dataset.statusText || "Ativo";
  document.getElementById("storeEditMarketplace").value = row?.dataset.marketplaceText || "";
  document.getElementById("storeEditEnvios").value = row?.dataset.envios || "";
  document.getElementById("storeEditCnpj").value = row?.dataset.cnpj || "";
  document.getElementById("storeEditObservacoes").value = row?.dataset.observacoes || "";
  setStoreEditorVisible(true);
  const box = document.getElementById("storeStatusBox");
  if (box) box.style.display = "none";
  document.getElementById("storeEditLoja")?.focus();
}

function getStoreEditorPayload() {
  return {
    loja: document.getElementById("storeEditLoja").value.trim(),
    responsavel: document.getElementById("storeEditResponsavel").value.trim(),
    status: document.getElementById("storeEditStatus").value.trim(),
    marketplace: document.getElementById("storeEditMarketplace").value.trim(),
    envios: document.getElementById("storeEditEnvios").value.trim(),
    cnpj: document.getElementById("storeEditCnpj").value.trim(),
    observacoes: document.getElementById("storeEditObservacoes").value.trim()
  };
}

async function saveStoreEditor() {
  if (isDemoMode) {
    setStoreStatus("Modo demonstracao: conecte ao banco para salvar lojas.", "warn");
    return;
  }
  const id = Number(document.getElementById("storeEditId").value || 0);
  const store = getStoreEditorPayload();
  if (!store.loja) {
    setStoreStatus("Informe o nome da loja.", "warn");
    return;
  }
  const button = document.getElementById("storeEditorSaveBtn");
  button.disabled = true;
  button.textContent = "Salvando...";
  try {
    const response = await fetch("store-accounts.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: id ? "update" : "create", id, store })
    });
    const payload = await response.json().catch(() => ({ ok: false, message: "Nao foi possivel salvar a loja." }));
    if (!payload.ok) {
      setStoreStatus(payload.message || "Nao foi possivel salvar a loja.", "warn");
      return;
    }
    reloadKeepingTab("stores");
  } catch (_) {
    setStoreStatus("Nao foi possivel salvar a loja.", "warn");
  } finally {
    button.disabled = false;
    button.textContent = "Salvar loja";
  }
}

async function deleteStoreRow(row) {
  if (!row) return;
  if (isDemoMode) {
    setStoreStatus("Modo demonstracao: conecte ao banco para excluir lojas.", "warn");
    return;
  }
  const id = Number(row.dataset.storeId || 0);
  const loja = row.dataset.loja || "esta loja";
  if (!id) return;
  if (!window.confirm(`Excluir ${loja}?`)) return;
  try {
    const response = await fetch("store-accounts.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "delete", id })
    });
    const payload = await response.json().catch(() => ({ ok: false, message: "Nao foi possivel excluir a loja." }));
    if (!payload.ok) {
      setStoreStatus(payload.message || "Nao foi possivel excluir a loja.", "warn");
      return;
    }
    row.remove();
    refreshStoreFilters();
    filterStoreRows();
    setStoreStatus("Loja excluida.");
  } catch (_) {
    setStoreStatus("Nao foi possivel excluir a loja.", "warn");
  }
}

function loadGeneralConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem("pricingGeneralConfig") || "{}");
    generalConfig = {
      tax: Number.isFinite(Number(raw.tax)) ? Number(raw.tax) : defaultGeneralConfig.tax,
      fixedPct: Number.isFinite(Number(raw.fixedPct)) ? Number(raw.fixedPct) : defaultGeneralConfig.fixedPct
    };
  } catch (_) {
    generalConfig = { ...defaultGeneralConfig };
  }
}
function saveGeneralConfig() {
  localStorage.setItem("pricingGeneralConfig", JSON.stringify(generalConfig));
  settingsDirty = true;
  scheduleSettingsSync();
}
function syncGeneralFormValues() {
  setFmt("generalTax", generalConfig.tax);
  setFmt("generalFixedPct", generalConfig.fixedPct);
}
function applyGeneralToPricingInputs() {
  setFmt("tax", generalConfig.tax);
  setFmt("fixedPct", generalConfig.fixedPct);
}

function loadChannelConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem("pricingChannelConfig") || "{}");
    const parsedRules = Array.isArray(raw.shopeeRules) ? raw.shopeeRules : [];
    const parsedTikTokRules = Array.isArray(raw.tiktokRules) ? raw.tiktokRules : [];
    channelConfig = {
      commissions: {
        ml: Number.isFinite(Number(raw.commissions?.ml)) ? Number(raw.commissions.ml) : defaultChannelConfig.commissions.ml,
        "ml-premium": Number.isFinite(Number(raw.commissions?.["ml-premium"])) ? Number(raw.commissions["ml-premium"]) : defaultChannelConfig.commissions["ml-premium"],
        amazon: Number.isFinite(Number(raw.commissions?.amazon)) ? Number(raw.commissions.amazon) : defaultChannelConfig.commissions.amazon,
        magalu: Number.isFinite(Number(raw.commissions?.magalu)) ? Number(raw.commissions.magalu) : defaultChannelConfig.commissions.magalu
      },
      customChannels: Array.isArray(raw.customChannels) ? raw.customChannels.filter((c) => c?.key && c?.label).map((c) => ({
        ...c,
        commission: Number(c.commission) || 0,
        itemFee: Number(c.itemFee) || 0
      })) : [],
      shopeeRules: parsedRules.length ? parsedRules.map((rule) => ({
        min: Number(rule.min) || 0,
        max: rule.max === null || rule.max === "" ? Infinity : Number(rule.max),
        commission: Number(rule.commission) || 0,
        fee: Number(rule.fee) || 0
      })) : defaultChannelConfig.shopeeRules,
      tiktokRules: parsedTikTokRules.length ? parsedTikTokRules.map((rule) => ({
        min: Number(rule.min) || 0,
        max: rule.max === null || rule.max === "" ? Infinity : Number(rule.max),
        commission: Number(rule.commission) || 0,
        fee: Number(rule.fee) || 0
      })) : defaultChannelConfig.tiktokRules,
      tiktokShippingCap: Number.isFinite(Number(raw.tiktokShippingCap)) && raw.tiktokShippingCap != null ? Math.max(0, Number(raw.tiktokShippingCap)) : 50,
      tiktokShippingRate: Number.isFinite(Number(raw.tiktokShippingRate)) && raw.tiktokShippingRate != null ? Math.min(100, Math.max(0, Number(raw.tiktokShippingRate))) : 6
    };
  } catch (_) {
    channelConfig = cloneChannelConfig(defaultChannelConfig);
  }
}
function saveChannelConfig() {
  localStorage.setItem("pricingChannelConfig", JSON.stringify(getSerializableChannelConfig()));
  settingsDirty = true;
  scheduleSettingsSync();
}

function getSerializableChannelConfig() {
  return {
    commissions: channelConfig.commissions,
    tiktokShippingCap: channelConfig.tiktokShippingCap ?? 50,
    tiktokShippingRate: channelConfig.tiktokShippingRate ?? 6,
    customChannels: channelConfig.customChannels || [],
    shopeeRules: (channelConfig.shopeeRules || []).map((rule) => ({
      min: rule.min,
      max: rule.max === Infinity ? null : rule.max,
      commission: rule.commission,
      fee: rule.fee
    })),
    tiktokRules: (channelConfig.tiktokRules || []).map((rule) => ({
      min: rule.min,
      max: rule.max === Infinity ? null : rule.max,
      commission: rule.commission,
      fee: rule.fee
    }))
  };
}

function scheduleSettingsSync() {
  window.clearTimeout(settingsSyncTimer);
  settingsSyncTimer = window.setTimeout(persistSettingsToServer, 300);
}

async function persistSettingsToServer() {
  if (isDemoMode) return;
  try {
    const response = await fetch("api/settings.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ generalConfig, channelConfig: getSerializableChannelConfig() })
    });
    if (response.ok) settingsDirty = false;
  } catch (_) {}
}

async function syncSettingsFromServer() {
  if (isDemoMode) return;
  try {
    const response = await fetch("api/settings.php", { credentials: "same-origin" });
    const payload = await response.json();
    if (!payload.ok) return;
    if (settingsDirty) return;
    if (payload.generalConfig) {
      localStorage.setItem("pricingGeneralConfig", JSON.stringify(payload.generalConfig));
      loadGeneralConfig();
    }
    if (payload.channelConfig) {
      localStorage.setItem("pricingChannelConfig", JSON.stringify(payload.channelConfig));
      loadChannelConfig();
      channelConfig.customChannelsDraft = [];
    }
    initViews(false);
  } catch (_) {}
}

function getMarketplaceCatalog() {
  return [
    { key: "ml", label: "Mercado Livre (Clássico)" },
    { key: "ml-premium", label: "Mercado Livre (Premium)" },
    { key: "shopee", label: "Shopee" },
    { key: "tiktok", label: "TikTok Shop" },
    { key: "amazon", label: "Amazon" },
    { key: "magalu", label: "Magalu" },
    ...(channelConfig.customChannels || []).map((c) => ({ key: c.key, label: c.label }))
  ];
}
function getMarketplaceLabel(key) {
  return getMarketplaceCatalog().find((m) => m.key === key)?.label || key;
}
function getPurchaseSelectedCustomChannel() {
  const marketplace = document.getElementById("purchaseMarketplace")?.value;
  return (channelConfig.customChannels || []).find((c) => c.key === marketplace) || null;
}
function getShopeeRuleForPrice(price) {
  return (channelConfig.shopeeRules || []).find((rule) => {
    const min = Number(rule.min || 0);
    const max = rule.max === Infinity ? Infinity : Number(rule.max || 0);
    return price >= min && price <= max;
  }) || (channelConfig.shopeeRules || [])[0] || { commission: 0, fee: 0 };
}
function getTikTokRuleForPrice(price) {
  return (channelConfig.tiktokRules || []).find((rule) => {
    const min = Number(rule.min || 0);
    const max = rule.max === Infinity ? Infinity : Number(rule.max || 0);
    return price >= min && price <= max;
  }) || (channelConfig.tiktokRules || [])[0] || { commission: 0, fee: 0 };
}
function getSelectedCustomChannel() {
  const marketplace = document.getElementById("marketplace").value;
  return (channelConfig.customChannels || []).find((c) => c.key === marketplace) || null;
}
function isCustomChannelItemFeeEnabled(channel) {
  if (!channel) return false;
  const hasName = String(channel.label || "").trim() !== "";
  const hasCommission = Number(channel.commission) > 0;
  const hasItemFee = Number(channel.itemFee) > 1;
  return hasName && hasCommission && hasItemFee;
}
function renderMarketplaceOptions() {
  const select = document.getElementById("marketplace");
  const current = select.value || "ml";
  const options = getMarketplaceCatalog();
  select.replaceChildren(...options.map((opt) => new Option(opt.label, opt.key)));
  select.value = options.some((opt) => opt.key === current) ? current : "ml";
}
function renderMarketplaceFilterOptions() {
  const select = document.getElementById("marketplaceFilter");
  const current = select.value;
  select.replaceChildren(new Option("Todos os marketplaces", ""), ...getMarketplaceCatalog().map((opt) => new Option(opt.label, opt.key)));
  select.value = getMarketplaceCatalog().some((opt) => opt.key === current) ? current : "";
}
function renderPurchaseMarketplaceOptions() {
  const select = document.getElementById("purchaseMarketplace");
  if (!select) return;
  const current = select.value || lastSelectedMarketplace || "ml";
  const options = getMarketplaceCatalog();
  select.replaceChildren(...options.map((opt) => new Option(opt.label, opt.key)));
  select.value = options.some((opt) => opt.key === current) ? current : "ml";
}

function renderCustomChannelsInConfigCard() {
  const body = document.getElementById("customChannelsConfigBody");
  const list = channelConfig.customChannels || [];
  body.innerHTML = "";
  if (!list.length) {
    body.innerHTML = `<tr><td colspan="4">Nenhum canal adicional salvo.</td></tr>`;
    return;
  }
  list.forEach((c, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="text" data-config-custom-label="${idx}" value="${c.label || ""}" placeholder="Nome do canal"></td>
      <td><input type="text" data-config-custom-commission="${idx}" value="${formatNumberBR(c.commission)}"></td>
      <td><input type="text" data-config-custom-item-fee="${idx}" value="${formatNumberBR(c.itemFee || 0)}"></td>
      <td><button type="button" class="danger" data-config-custom-del="${idx}">Remover</button></td>`;
    body.appendChild(tr);
  });
}
function addConfigCustomChannelRow() {
  channelConfig.customChannels = [...(channelConfig.customChannels || []), { key: `custom-${uid()}`, label: "Novo canal", commission: 0, itemFee: 0 }];
  renderCustomChannelsInConfigCard();
  const inputs = document.querySelectorAll("[data-config-custom-label]");
  inputs[inputs.length - 1]?.focus();
}
function setConfigFormValues() {
  setFmt("cfgTikTokShippingCap", channelConfig.tiktokShippingCap ?? 50);
  setFmt("cfgTikTokShippingRate", channelConfig.tiktokShippingRate ?? 6);
  setFmt("configMlCommission", channelConfig.commissions.ml);
  setFmt("configMlPremiumCommission", channelConfig.commissions["ml-premium"]);
  setFmt("configAmazonCommission", channelConfig.commissions.amazon);
  setFmt("configMagaluCommission", channelConfig.commissions.magalu);
  renderCustomChannelsInConfigCard();
  (channelConfig.shopeeRules || []).forEach((rule, i) => {
    setFmt(`cfgShopeeMin${i}`, rule.min);
    document.getElementById(`cfgShopeeMax${i}`).value = rule.max === Infinity ? "" : formatNumberBR(rule.max);
    setFmt(`cfgShopeeCom${i}`, rule.commission);
    setFmt(`cfgShopeeFee${i}`, rule.fee);
  });
  (channelConfig.tiktokRules || []).forEach((rule, i) => {
    setFmt(`cfgTikTokMin${i}`, rule.min);
    document.getElementById(`cfgTikTokMax${i}`).value = rule.max === Infinity ? "" : formatNumberBR(rule.max);
    setFmt(`cfgTikTokCom${i}`, rule.commission);
    setFmt(`cfgTikTokFee${i}`, rule.fee);
  });
}

function getCurrentData() {
  return {
    id: editingId || uid(),
    sku: text("sku"),
    productName: text("productName") || "Produto sem nome",
    marketplace: document.getElementById("marketplace").value,
    tiktokShippingProgram: document.getElementById("marketplace").value === "tiktok" && !!document.getElementById("tiktokProgram")?.checked,
    commission: read("commission"),
    itemFee: read("itemFee"),
    tax: read("tax"),
    fixedPct: read("fixedPct"),
    profit: read("profit"),
    costProduct: read("costProduct"),
    shipping: shippingEnabled ? read("shipping") : 0,
    shippingEnabled,
    shippingDisplayValue: shippingEnabled ? read("shipping") : lastShippingValue,
    packaging: read("packaging"),
    manualPrice: read("manualPrice")
  };
}
async function requestPricing(data) {
  if (isDemoMode) return calculatePricingLocally(data);

  const response = await fetch("api/pricing.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ action: "calculate", data, channelConfig })
  });
  const result = await response.json().catch(() => ({ ok: false, message: "Não foi possível calcular agora." }));
  if (!response.ok && !result.message) result.message = "Não foi possível calcular agora.";
  return result;
}

function calculatePricingLocally(data) {
  let commission = Number(data.commission || 0);
  const baseCost = Number(data.costProduct || 0) + Number(data.shipping || 0) + Number(data.packaging || 0);
  let marketplaceFee = Number(data.itemFee || 0);
  const tax = Number(data.tax || 0);
  const fixedPct = Number(data.fixedPct || 0);
  const profit = Number(data.profit || 0);
  const manualPrice = Number(data.manualPrice || 0);
  const programEnabled = data.marketplace === "tiktok" && data.tiktokShippingProgram;
  const programCap = channelConfig.tiktokShippingCap ?? 50;
  const programRate = (channelConfig.tiktokShippingRate ?? 6) / 100;
  const suggestedForRule = (candidate) => {
    const denominator = 1 - (Number(candidate.commission || 0) + tax + fixedPct + profit) / 100;
    if (denominator <= 0) return Infinity;
    const uncappedDenominator = denominator - (programEnabled ? programRate : 0);
    const uncapped = uncappedDenominator > 0 ? (baseCost + Number(candidate.fee || 0)) / uncappedDenominator : Infinity;
    const required = programEnabled && uncapped * programRate > programCap ? (baseCost + Number(candidate.fee || 0) + programCap) / denominator : uncapped;
    return Math.max(Math.ceil((required - 1e-9) * 100) / 100, Number(candidate.min || 0));
  };
  let price = manualPrice;
  if (data.marketplace === "tiktok") {
    if (manualPrice > 0) {
      const rule = getTikTokRuleForPrice(manualPrice);
      commission = Number(rule.commission || 0);
      marketplaceFee = Number(rule.fee || 0);
    } else {
      const rule = (channelConfig.tiktokRules || []).find((candidate) => {
        const suggested = suggestedForRule(candidate);
        const max = candidate.max === Infinity ? Infinity : Number(candidate.max || 0);
        return suggested >= Number(candidate.min || 0) && suggested <= max;
      });
      if (!rule) return { ok: false, message: "Não foi possível calcular o preço com as faixas cadastradas do TikTok." };
      commission = Number(rule.commission || 0);
      marketplaceFee = Number(rule.fee || 0);
      price = suggestedForRule(rule);
    }
  } else {
    const totalPct = (commission + tax + fixedPct + profit) / 100;
    const denominator = 1 - totalPct;
    price = manualPrice > 0 ? manualPrice : (denominator > 0 ? (baseCost + marketplaceFee) / denominator : 0);
  }
  const commissionValue = price * (commission / 100);
  const taxValue = price * (tax / 100);
  const fixedValue = price * (fixedPct / 100);
  const tiktokProgramFee = programEnabled ? Math.min(price * programRate, programCap) : 0;
  const costsTotal = baseCost + marketplaceFee + commissionValue + taxValue + fixedValue + tiktokProgramFee;
  const realProfit = price - costsTotal;
  const realProfitPct = price > 0 ? (realProfit / price) * 100 : 0;

  return {
    ok: true,
    result: {
      price,
      commission,
      commissionValue,
      marketplaceFee,
      tiktokProgramFee,
      taxValue,
      fixedValue,
      baseCost,
      costsTotal,
      totalCost: costsTotal,
      costPct: price > 0 ? (costsTotal / price) * 100 : 0,
      realProfit,
      realProfitPct
    },
    ruleInfo: "Modo local de demonstracao."
  };
}

function updateResultView(payload) {
  const warnBox = document.getElementById("warnBox");
  const ruleInfo = document.getElementById("ruleInfo");
  const formulaInfo = document.getElementById("formulaInfo");
  if (!payload?.ok) {
    latestCalculation = null;
    warnBox.style.display = "block";
    warnBox.textContent = payload?.message || "Não foi possível calcular com esses dados.";
    ruleInfo.textContent = "";
    formulaInfo.textContent = "";
    renderPriceComposition(null);
    return;
  }
  const result = payload.result;
  latestCalculation = payload;
  warnBox.style.display = "none";
  ruleInfo.textContent = payload.ruleInfo || "";
  formulaInfo.textContent = "Cálculo processado com segurança no servidor.";
  if (Number.isFinite(Number(result.commission))) setFmt("commission", Number(result.commission));
  if (document.getElementById("marketplace")?.value === "tiktok") setFmt("itemFee", Number(result.marketplaceFee || 0));
  writeText("priceOut", money(result.price));
  writeText("costPctOut", pct(result.costPct));
  writeText("totalCostOut", money(result.totalCost));
  writeText("realProfitOut", money(result.realProfit));
  writeText("realProfitPctOut", pct(result.realProfitPct));
  writeText("lineBaseCost", money(result.baseCost));
  writeText("lineCommission", money(result.commissionValue));
  writeText("lineMarketplaceFee", money(result.marketplaceFee));
  const isTikTok = document.getElementById("marketplace")?.value === "tiktok";
  const programEnabled = isTikTok && document.getElementById("tiktokProgram")?.checked;
  const programRow = document.getElementById("tiktokProgramDetailRow");
  if (programRow) programRow.style.display = isTikTok ? "" : "none";
  writeText("lineTikTokProgram", programEnabled ? `${money(result.tiktokProgramFee || 0)} (${pct(channelConfig.tiktokShippingRate ?? 6)}; teto ${money(channelConfig.tiktokShippingCap ?? 50)})` : "Não aplicado");
  writeText("lineTax", money(result.taxValue));
  writeText("lineFixedPct", money(result.fixedValue));
  writeHtml("lineCostsTotal", `<strong>${money(result.costsTotal)}</strong>`);
  writeHtml("lineTotalCost", `<strong>${money(result.totalCost)}</strong>`);
  writeText("profitHint", `${pct(result.realProfitPct)} de margem`);
  renderPriceComposition(result);
}
function renderPriceComposition(result) {
  const donut = document.getElementById("priceDonut");
  const list = document.getElementById("compositionList");
  if (!donut || !list) return;
  if (!result) {
    donut.style.background = "conic-gradient(#e9eef5 0 100%)";
    list.innerHTML = "";
    return;
  }
  const items = [
    { label: "Custo do produto", value: read("costProduct"), color: "#6d4cff" },
    { label: document.getElementById("marketplace")?.value === "tiktok" ? "Envio adicional" : "Custo de envio", value: result.baseCost - read("costProduct") - read("packaging"), color: "#1478ff" },
    { label: "Embalagem", value: read("packaging"), color: "#13b8a6" },
    { label: "Comissão marketplace", value: result.commissionValue, color: "#ffb020" },
    { label: "Taxa fixa do canal", value: result.marketplaceFee, color: "#ff8a3d" },
    { label: "Programa de frete grátis TikTok", value: result.tiktokProgramFee || 0, color: "#168a89" },
    { label: "Impostos", value: result.taxValue, color: "#f56565" },
    { label: "Custo fixo", value: result.fixedValue, color: "#8b5cf6" },
    { label: "Lucro", value: Math.max(result.realProfit, 0), color: "#40c463" }
  ].filter((item) => Number(item.value) > 0);
  const total = items.reduce((sum, item) => sum + Number(item.value), 0) || 1;
  let cursor = 0;
  const segments = items.map((item) => {
    const start = cursor;
    cursor += (Number(item.value) / total) * 100;
    return `${item.color} ${start}% ${cursor}%`;
  });
  donut.style.background = `conic-gradient(${segments.join(", ")})`;
  list.innerHTML = items.map((item) => {
    const percent = (Number(item.value) / total) * 100;
    return `<div class="composition-item"><span style="--dot:${item.color}"></span><strong>${item.label}</strong><em>${money(item.value)}</em><small>${pct(percent)}</small></div>`;
  }).join("");
}
function refreshPurchaseChannelFields() {
  const marketplace = document.getElementById("purchaseMarketplace")?.value || "ml";
  const price = read("purchaseSalePrice");
  if (marketplace === "shopee" || marketplace === "tiktok") {
    const rule = marketplace === "shopee" ? getShopeeRuleForPrice(price) : getTikTokRuleForPrice(price);
    setFmt("purchaseCommission", Number(rule.commission || 0));
    setFmt("purchaseItemFee", Number(rule.fee || 0));
    return;
  }
  const custom = getPurchaseSelectedCustomChannel();
  setFmt("purchaseCommission", custom ? Number(custom.commission || 0) : Number(channelConfig.commissions[marketplace] || 0));
  setFmt("purchaseItemFee", isCustomChannelItemFeeEnabled(custom) ? Number(custom.itemFee || 0) : 0);
}
function pctOfSale(value, salePrice) {
  return salePrice > 0 ? pct((Number(value || 0) / salePrice) * 100) : "0,00%";
}
function updatePurchaseIdeal() {
  if (!document.getElementById("purchaseMaxCost")) return;
  const isTikTok = document.getElementById("purchaseMarketplace")?.value === "tiktok";
  document.getElementById("purchaseTikTokProgramRow").style.display = isTikTok ? "block" : "none";

  const salePrice = read("purchaseSalePrice");
  const commissionPct = read("purchaseCommission");
  const taxPct = read("purchaseTax");
  const fixedPct = read("purchaseFixedPct");
  const profitPct = read("purchaseProfit");
  const itemFee = read("purchaseItemFee");
  const shipping = read("purchaseShipping");
  const packaging = read("purchasePackaging");

  const commissionValue = salePrice * (commissionPct / 100);
  const taxValue = salePrice * (taxPct / 100);
  const fixedValue = salePrice * (fixedPct / 100);
  const profitValue = salePrice * (profitPct / 100);
  const programFee = isTikTok && document.getElementById("purchaseTikTokProgram").checked ? Math.min(salePrice * (channelConfig.tiktokShippingRate ?? 6) / 100, channelConfig.tiktokShippingCap ?? 50) : 0;
  const maxCost = salePrice - commissionValue - itemFee - shipping - packaging - taxValue - fixedValue - profitValue - programFee;
  const channelCosts = commissionValue + itemFee + shipping + packaging + taxValue + fixedValue + programFee;
  const totalPct = salePrice > 0 ? ((channelCosts + profitValue) / salePrice) * 100 : 0;

  writeText("purchaseMaxCost", money(maxCost));
  writeText("purchaseStatus", maxCost >= 0 ? "Valor limite para manter a margem planejada." : "A venda não cobre taxas, frete e lucro desejado.");
  writeText("purchaseProfitValue", money(profitValue));
  writeText("purchaseChannelCosts", money(channelCosts));
  writeText("purchaseTotalPct", pct(totalPct));
  writeText("purchaseLineSale", money(salePrice));
  writeText("purchaseLineCommission", money(commissionValue));
  writeText("purchaseLineCommissionPct", pct(commissionPct));
  writeText("purchaseLineFee", money(itemFee));
  writeText("purchaseLineFeePct", pctOfSale(itemFee, salePrice));
  const programEnabled = isTikTok && document.getElementById("purchaseTikTokProgram").checked;
  const programRow = document.getElementById("purchaseTikTokProgramDetailRow");
  if (programRow) programRow.style.display = isTikTok ? "" : "none";
  writeText("purchaseLineTikTokProgram", programEnabled ? `${money(programFee)} (${pct(channelConfig.tiktokShippingRate ?? 6)}; teto ${money(channelConfig.tiktokShippingCap ?? 50)})` : "Não aplicado");
  writeText("purchaseLineTikTokProgramPct", programEnabled ? pctOfSale(programFee, salePrice) : "—");
  writeText("purchaseLineShippingLabel", isTikTok ? "Envio adicional" : "Frete");
  writeText("purchaseLineShipping", money(shipping));
  writeText("purchaseLineShippingPct", pctOfSale(shipping, salePrice));
  writeText("purchaseLinePackaging", money(packaging));
  writeText("purchaseLinePackagingPct", pctOfSale(packaging, salePrice));
  writeText("purchaseLineTax", money(taxValue));
  writeText("purchaseLineTaxPct", pct(taxPct));
  writeText("purchaseLineFixed", money(fixedValue));
  writeText("purchaseLineFixedPct", pct(fixedPct));
  writeText("purchaseLineProfit", money(profitValue));
  writeText("purchaseLineProfitPct", pct(profitPct));
  writeHtml("purchaseLineMaxCost", `<strong>${money(maxCost)}</strong>`);
  writeText("purchaseLineMaxCostPct", pctOfSale(maxCost, salePrice));

  document.querySelector(".purchase-main-result")?.classList.toggle("negative", maxCost < 0);
}
function getPurchaseHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem("purchaseIdealHistory") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}
function savePurchaseHistory(list) {
  localStorage.setItem("purchaseIdealHistory", JSON.stringify(list));
}
function getPurchaseSnapshot() {
  const salePrice = read("purchaseSalePrice");
  const commissionPct = read("purchaseCommission");
  const taxPct = read("purchaseTax");
  const fixedPct = read("purchaseFixedPct");
  const profitPct = read("purchaseProfit");
  const itemFee = read("purchaseItemFee");
  const shipping = read("purchaseShipping");
  const packaging = read("purchasePackaging");
  const commissionValue = salePrice * (commissionPct / 100);
  const taxValue = salePrice * (taxPct / 100);
  const fixedValue = salePrice * (fixedPct / 100);
  const profitValue = salePrice * (profitPct / 100);
  const programEnabled = document.getElementById("purchaseMarketplace").value === "tiktok" && document.getElementById("purchaseTikTokProgram").checked;
  const programFee = programEnabled ? Math.min(salePrice * (channelConfig.tiktokShippingRate ?? 6) / 100, channelConfig.tiktokShippingCap ?? 50) : 0;
  const maxCost = salePrice - commissionValue - itemFee - shipping - packaging - taxValue - fixedValue - profitValue - programFee;
  const productName = document.getElementById("purchaseProductName")?.value.trim() || "";
  const productLink = document.getElementById("purchaseProductLink")?.value.trim() || "";
  const marketplace = document.getElementById("purchaseMarketplace")?.value || "ml";
  return {
    id: uid(),
    productName,
    productLink,
    marketplace,
    marketplaceLabel: getMarketplaceLabel(marketplace),
    salePrice,
    commissionPct,
    itemFee,
    tiktokShippingProgram: programEnabled,
    tiktokProgramFee: programFee,
    shipping,
    packaging,
    taxPct,
    fixedPct,
    profitPct,
    profitValue,
    maxCost,
    createdAt: new Date().toISOString()
  };
}
function renderPurchaseHistory() {
  const body = document.getElementById("purchaseHistoryBody");
  if (!body) return;
  const items = getPurchaseHistory().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  body.innerHTML = "";
  if (!items.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 8;
    td.textContent = "Nenhuma análise salva ainda.";
    tr.appendChild(td);
    body.appendChild(tr);
    return;
  }
  items.forEach((item) => {
    const tr = document.createElement("tr");
    const date = new Date(item.createdAt || Date.now()).toLocaleDateString("pt-BR");
    const values = [
      date,
      item.productName || "Produto sem nome",
      item.marketplaceLabel || getMarketplaceLabel(item.marketplace),
      money(item.salePrice),
      money(item.maxCost),
      pct(item.profitPct)
    ];
    values.forEach((value, index) => {
      const td = document.createElement("td");
      if (index === 1) {
        td.className = "purchase-history-product";
        const strong = document.createElement("strong");
        strong.textContent = value;
        const small = document.createElement("span");
        small.textContent = item.productLink ? item.productLink.replace(/^https?:\/\//, "").slice(0, 54) : "Sem link informado";
        td.append(strong, small);
      } else {
        td.textContent = value;
        if (index >= 3) td.className = "num";
      }
      tr.appendChild(td);
    });
    const linkTd = document.createElement("td");
    if (item.productLink) {
      const link = document.createElement("a");
      link.href = item.productLink;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Abrir";
      linkTd.appendChild(link);
    } else {
      linkTd.textContent = "-";
    }
    tr.appendChild(linkTd);
    const actionsTd = document.createElement("td");
    actionsTd.innerHTML = `<div class="actions inline-actions purchase-row-actions">
      <button type="button" data-purchase-load="${item.id}">Carregar</button>
      <button type="button" class="danger" data-purchase-delete="${item.id}">Excluir</button>
    </div>`;
    tr.appendChild(actionsTd);
    body.appendChild(tr);
  });
}
function saveCurrentPurchaseAnalysis() {
  const snapshot = getPurchaseSnapshot();
  if (!snapshot.productName) {
    showStatus("Informe o nome do produto para salvar no histórico.");
    document.getElementById("purchaseProductName")?.focus();
    return;
  }
  const items = getPurchaseHistory();
  items.push(snapshot);
  savePurchaseHistory(items);
  renderPurchaseHistory();
  showStatus("Análise salva no histórico.");
}
function fillPurchaseAnalysis(item) {
  if (!item) return;
  document.getElementById("purchaseProductName").value = item.productName || "";
  document.getElementById("purchaseProductLink").value = item.productLink || "";
  if ([...document.getElementById("purchaseMarketplace").options].some((option) => option.value === item.marketplace)) {
    document.getElementById("purchaseMarketplace").value = item.marketplace;
  }
  setFmt("purchaseSalePrice", item.salePrice);
  setFmt("purchaseCommission", item.commissionPct);
  setFmt("purchaseItemFee", item.itemFee);
  document.getElementById("purchaseTikTokProgram").checked = !!item.tiktokShippingProgram;
  setFmt("purchaseShipping", item.shipping);
  setFmt("purchasePackaging", item.packaging);
  setFmt("purchaseTax", item.taxPct);
  setFmt("purchaseFixedPct", item.fixedPct);
  setFmt("purchaseProfit", item.profitPct);
  updatePurchaseIdeal();
  setActiveTab("purchase");
  showStatus("Análise carregada.");
}
function clearPurchaseAnalysisForm() {
  const name = document.getElementById("purchaseProductName");
  const link = document.getElementById("purchaseProductLink");
  if (name) name.value = "";
  if (link) link.value = "";
  showStatus("Campos de produto e link limpos.");
}
function exportPurchaseHistoryCsv() {
  const items = getPurchaseHistory();
  if (!items.length) {
    showStatus("Nenhuma análise para exportar.");
    return;
  }
  const header = [
    "Data",
    "Produto",
    "Link",
    "Marketplace",
    "Preço de venda informado",
    "Comissão marketplace",
    "Comissão %",
    "Taxa fixa do canal",
    "Taxa fixa %",
    "Programa frete grátis TikTok",
    "Frete",
    "Frete %",
    "Embalagem",
    "Embalagem %",
    "Impostos",
    "Impostos %",
    "Custo fixo",
    "Custo fixo %",
    "Lucro desejado",
    "Lucro desejado %",
    "Custo máximo de compra",
    "Custo máximo de compra %"
  ];
  const pctOf = (value, salePrice) => salePrice > 0 ? (Number(value || 0) / salePrice) * 100 : 0;
  const lines = items.map((item) => {
    const salePrice = Number(item.salePrice || 0);
    const commissionValue = salePrice * (Number(item.commissionPct || 0) / 100);
    const taxValue = salePrice * (Number(item.taxPct || 0) / 100);
    const fixedValue = salePrice * (Number(item.fixedPct || 0) / 100);
    const profitValue = Number.isFinite(Number(item.profitValue))
      ? Number(item.profitValue)
      : salePrice * (Number(item.profitPct || 0) / 100);
    return [
      new Date(item.createdAt || Date.now()).toLocaleDateString("pt-BR"),
      item.productName || "",
      item.productLink || "",
      item.marketplaceLabel || getMarketplaceLabel(item.marketplace),
      formatNumberBR(salePrice),
      formatNumberBR(commissionValue),
      formatNumberBR(item.commissionPct),
      formatNumberBR(item.itemFee),
      formatNumberBR(pctOf(item.itemFee, salePrice)),
      formatNumberBR(item.tiktokProgramFee || 0),
      formatNumberBR(item.shipping),
      formatNumberBR(pctOf(item.shipping, salePrice)),
      formatNumberBR(item.packaging),
      formatNumberBR(pctOf(item.packaging, salePrice)),
      formatNumberBR(taxValue),
      formatNumberBR(item.taxPct),
      formatNumberBR(fixedValue),
      formatNumberBR(item.fixedPct),
      formatNumberBR(profitValue),
      formatNumberBR(item.profitPct),
      formatNumberBR(item.maxCost),
      formatNumberBR(pctOf(item.maxCost, salePrice))
    ];
  });
  const csv = [header, ...lines].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(";")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "historico-compra-ideal.csv";
  a.click();
  URL.revokeObjectURL(url);
}
function handlePurchaseInput(event) {
  const target = event?.target;
  if (target?.id === "purchaseSalePrice" || target?.id === "purchaseMarketplace") {
    refreshPurchaseChannelFields();
  }
  updatePurchaseIdeal();
}
function syncPurchaseDefaults() {
  if (!document.getElementById("purchaseMarketplace")) return;
  renderPurchaseMarketplaceOptions();
  const currentMarketplace = document.getElementById("marketplace")?.value || lastSelectedMarketplace || "ml";
  if ([...document.getElementById("purchaseMarketplace").options].some((option) => option.value === currentMarketplace)) {
    document.getElementById("purchaseMarketplace").value = currentMarketplace;
  }
  setFmt("purchaseTax", generalConfig.tax);
  setFmt("purchaseFixedPct", generalConfig.fixedPct);
  refreshPurchaseChannelFields();
  updatePurchaseIdeal();
  renderPurchaseHistory();
}
async function recalc() {
  updateResultView(await requestPricing(getCurrentData()));
}
function scheduleRecalc() {
  window.clearTimeout(recalcTimer);
  recalcTimer = window.setTimeout(recalc, 250);
}
function handleShippingInput() {
  if (shippingEnabled) {
    lastShippingValue = read("shipping");
  }
  scheduleRecalc();
}

function loadStorage() {
  try {
    const parsed = JSON.parse(localStorage.getItem("pricingProducts") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}
function saveStorage(list) {
  localStorage.setItem("pricingProducts", JSON.stringify(list));
  scheduleProductsSync(list);
}
function saveStorageLocalOnly(list) {
  localStorage.setItem("pricingProducts", JSON.stringify(list));
}
function scheduleProductsSync(list = loadStorage()) {
  window.clearTimeout(productsSyncTimer);
  productsSyncTimer = window.setTimeout(() => persistProductsToServer(list), 350);
}
async function persistProductsToServer(list = loadStorage()) {
  if (isDemoMode) return;
  try {
    await fetch("api/products.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ products: list })
    });
  } catch (_) {}
}
async function syncProductsFromServer() {
  if (isDemoMode) return;
  try {
    const response = await fetch("api/products.php", { credentials: "same-origin" });
    const payload = await response.json();
    if (!payload.ok || !Array.isArray(payload.products)) return;
    const local = loadStorage();
    if (payload.products.length || !local.length) {
      saveStorageLocalOnly(payload.products);
      renderSavedProducts();
    } else {
      scheduleProductsSync(local);
    }
  } catch (_) {}
}
function parseSavedNumber(value) { return parseBRNumber(value); }
function parseSavedDate(value) {
  const raw = String(value || "");
  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime() : 0;
}
function getProductSortValue(item, key) {
  const values = {
    marketplace: item.marketplaceLabel || getMarketplaceLabel(item.marketplace),
    productName: item.productName || "",
    price: parseSavedNumber(item.savedPrice),
    profit: parseSavedNumber(item.savedProfit),
    profitPct: parseSavedNumber(item.savedProfitPct),
    date: parseSavedDate(item.savedAt)
  };
  return values[key] ?? "";
}
function getMarginClass(item) {
  const value = parseSavedNumber(item.savedProfitPct);
  if (value < 5) return "margin-low";
  if (value < 10) return "margin-mid";
  return "margin-ok";
}
function updateSortButtons() {
  document.querySelectorAll("[data-sort-key]").forEach((button) => {
    const active = button.getAttribute("data-sort-key") === savedProductsSort.key;
    button.classList.toggle("active", active);
    button.setAttribute("data-sort-dir", active ? (savedProductsSort.direction === "asc" ? " asc" : " desc") : "");
  });
}
function renderSavedProducts() {
  const tableBody = document.getElementById("productsTableBody");
  const selectAll = document.getElementById("selectAllProducts");
  const search = document.getElementById("productSearch")?.value.trim().toLowerCase() || "";
  const marketplaceFilter = document.getElementById("marketplaceFilter")?.value || "";
  const items = loadStorage()
    .filter((item) => String(item.productName || "").toLowerCase().includes(search))
    .filter((item) => !marketplaceFilter || item.marketplace === marketplaceFilter)
    .sort((a, b) => {
      const left = getProductSortValue(a, savedProductsSort.key);
      const right = getProductSortValue(b, savedProductsSort.key);
      const result = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "pt-BR", { sensitivity: "base" });
      return savedProductsSort.direction === "asc" ? result : -result;
    });
  tableBody.innerHTML = "";
  if (!items.length) {
    tableBody.innerHTML = `<tr><td colspan="8">${search || marketplaceFilter ? "Nenhum produto encontrado." : "Nenhum produto salvo ainda."}</td></tr>`;
    updateSortButtons();
    if (selectAll) {
      selectAll.checked = false;
      selectAll.indeterminate = false;
      selectAll.disabled = true;
    }
    updateBulkDeleteState(items);
    return;
  }
  items.forEach((item) => {
    const tr = document.createElement("tr");
    tr.className = getMarginClass(item);
    const selectCell = document.createElement("td");
    selectCell.className = "select-col";
    selectCell.innerHTML = `<input class="product-select" type="checkbox" data-select-id="${item.id}" aria-label="Selecionar ${item.productName || "produto"}" ${selectedProductIds.has(item.id) ? "checked" : ""}>`;
    tr.appendChild(selectCell);
    [item.marketplaceLabel || getMarketplaceLabel(item.marketplace), item.productName, item.savedPrice ?? "-", item.savedProfit ?? "-"].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });
    const marginCell = document.createElement("td");
    marginCell.innerHTML = `<span class="margin-badge">${item.savedProfitPct ?? "-"}</span>`;
    tr.appendChild(marginCell);
    const dateCell = document.createElement("td");
    dateCell.textContent = item.savedAt || "-";
    tr.appendChild(dateCell);
    const actionsCell = document.createElement("td");
    actionsCell.innerHTML = `<div class="actions inline-actions">
      <button type="button" data-edit-id="${item.id}">Editar</button>
      <button type="button" data-dup-id="${item.id}">Duplicar</button>
      <button type="button" class="danger" data-del-id="${item.id}">Remover</button>
    </div>`;
    tr.appendChild(actionsCell);
    tableBody.appendChild(tr);
  });
  updateSortButtons();
  updateBulkDeleteState(items);
}

function updateBulkDeleteState(visibleItems = null) {
  const visible = visibleItems || Array.from(document.querySelectorAll("[data-select-id]")).map((input) => ({ id: input.getAttribute("data-select-id") }));
  const visibleIds = visible.map((item) => item.id).filter(Boolean);
  const selectedVisibleCount = visibleIds.filter((id) => selectedProductIds.has(id)).length;
  const deleteBtn = document.getElementById("deleteSelectedBtn");
  const selectAll = document.getElementById("selectAllProducts");

  if (deleteBtn) {
    deleteBtn.disabled = selectedProductIds.size === 0;
    deleteBtn.textContent = selectedProductIds.size > 0 ? `Remover selecionados (${selectedProductIds.size})` : "Remover selecionados";
  }

  if (selectAll) {
    selectAll.disabled = visibleIds.length === 0;
    selectAll.checked = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
    selectAll.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;
  }
}

function removeSelectedProducts() {
  if (!selectedProductIds.size) return;
  const total = selectedProductIds.size;
  if (!window.confirm(`Deseja remover ${total} produto${total > 1 ? "s" : ""} selecionado${total > 1 ? "s" : ""}?`)) return;
  const ids = new Set(selectedProductIds);
  saveStorage(loadStorage().filter((item) => !ids.has(item.id)));
  if (editingId && ids.has(editingId)) editingId = null;
  selectedProductIds.clear();
  renderSavedProducts();
  recalc();
  showStatus(total > 1 ? "Produtos removidos." : "Produto removido.");
}

function csvCell(value) { return `"${String(value).replaceAll('"', '""')}"`; }
function csvNumber(value) {
  return formatNumberBR(parseBRNumber(value));
}
function downloadTextFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
function exportBackup() {
  downloadTextFile("backup-precificador.json", JSON.stringify({ products: loadStorage(), generalConfig, channelConfig }, null, 2), "application/json;charset=utf-8");
}
function exportCsv() {
  const header = ["Marketplace", "Produto", "Preço", "Lucro", "Lucro %", "Data"];
  const rows = loadStorage().map((item) => [
    getMarketplaceLabel(item.marketplace),
    item.productName,
    csvNumber(item.savedPrice),
    csvNumber(item.savedProfit),
    item.savedProfitPct,
    item.savedAt
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  downloadTextFile("produtos-precificador.csv", `\uFEFFsep=;\r\n${csv}`, "text/csv;charset=utf-8");
}
function importBackupFile(file) {
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const payload = JSON.parse(String(reader.result || "{}"));
      if (payload.generalConfig) localStorage.setItem("pricingGeneralConfig", JSON.stringify(payload.generalConfig));
      if (payload.channelConfig) localStorage.setItem("pricingChannelConfig", JSON.stringify(payload.channelConfig));
      if (Array.isArray(payload.products)) {
        const mode = document.getElementById("importMode")?.value || "merge";
        saveStorage(mode === "replace" ? payload.products : [...loadStorage(), ...payload.products.map((item) => ({ ...item, id: item.id || uid() }))]);
      }
      loadGeneralConfig();
      loadChannelConfig();
      initViews();
      showStatus("Backup importado.");
    } catch (_) {
      showStatus("Arquivo de backup inválido.");
    }
  });
  reader.readAsText(file);
}

function setCatalogStatus(message, type = "status") {
  const box = document.getElementById("catalogStatus");
  if (!box) return;
  box.className = type === "warn" ? "warn" : "status";
  box.textContent = message;
  box.style.display = "block";
}

async function fetchCatalogProducts(query = "", limit = 10) {
  if (isDemoMode) return [];
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set("q", query);
  const response = await fetch(`product-catalog-actions.php?${params.toString()}`, { credentials: "same-origin" });
  const payload = await response.json().catch(() => ({ ok: false, products: [] }));
  return payload.ok && Array.isArray(payload.products) ? payload.products : [];
}

async function loadCatalogProducts() {
  const body = document.getElementById("catalogProductsBody");
  if (!body) return;
  const params = new URLSearchParams({ page: String(catalogPage), limit: String(catalogPageSize) });
  if (catalogQuery) params.set("q", catalogQuery);
  const response = await fetch(`product-catalog-actions.php?${params.toString()}`, { credentials: "same-origin" });
  const payload = await response.json().catch(() => ({ ok: false, products: [], total: 0 }));
  const products = payload.ok && Array.isArray(payload.products) ? payload.products : [];
  catalogTotal = Number(payload.total || products.length || 0);
  const totalPages = Math.max(1, Math.ceil(catalogTotal / catalogPageSize));
  if (catalogPage > totalPages) {
    catalogPage = totalPages;
    await loadCatalogProducts();
    return;
  }
  const visibleSkus = products.map((product) => product.sku).filter(Boolean);
  selectedCatalogSkus = new Set([...selectedCatalogSkus].filter((sku) => visibleSkus.includes(sku)));
  body.innerHTML = "";
  if (!products.length) {
    body.innerHTML = `<tr><td colspan="5">${catalogQuery ? "Nenhum produto encontrado para a pesquisa." : "Nenhum produto importado ainda."}</td></tr>`;
    updateCatalogSelectionState(products);
    updateCatalogPagination();
    return;
  }
  products.forEach((product) => {
    const tr = document.createElement("tr");
    const selectCell = document.createElement("td");
    selectCell.className = "select-col";
    const checkbox = document.createElement("input");
    checkbox.className = "catalog-select";
    checkbox.type = "checkbox";
    checkbox.dataset.catalogSku = product.sku || "";
    checkbox.setAttribute("aria-label", `Selecionar SKU ${product.sku || ""}`);
    checkbox.checked = selectedCatalogSkus.has(product.sku);
    selectCell.appendChild(checkbox);
    tr.appendChild(selectCell);
    [product.sku, product.nome, money(product.valor)].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value || "-";
      tr.appendChild(td);
    });
    const actionsCell = document.createElement("td");
    actionsCell.innerHTML = `<div class="actions inline-actions catalog-row-actions">
      <button type="button" data-catalog-edit="${product.sku || ""}">Editar</button>
      <button type="button" class="danger" data-catalog-delete="${product.sku || ""}">Excluir</button>
    </div>`;
    tr.appendChild(actionsCell);
    body.appendChild(tr);
  });
  updateCatalogSelectionState(products);
  updateCatalogPagination();
}

async function importCatalogFile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = document.getElementById("catalogImportBtn");
  const input = document.getElementById("catalogFile");
  const file = input?.files?.[0];
  if (!file) {
    setCatalogStatus("Selecione um arquivo CSV ou Excel.", "warn");
    return;
  }

  button.disabled = true;
  button.textContent = "Importando...";
  try {
    const response = await fetch("product-catalog-actions.php", {
      method: "POST",
      credentials: "same-origin",
      body: new FormData(form)
    });
    const payload = await response.json().catch(() => ({ ok: false, message: "Nao foi possivel importar o arquivo." }));
    if (!payload.ok) {
      setCatalogStatus(payload.message || "Nao foi possivel importar o arquivo.", "warn");
      return;
    }
    setCatalogStatus(`Produtos importados: ${payload.imported}. Ignorados: ${payload.skipped}.`);
    input.value = "";
    await loadCatalogProducts();
  } catch (_) {
    setCatalogStatus("Nao foi possivel importar o arquivo.", "warn");
  } finally {
    button.disabled = false;
    button.textContent = "Importar produtos";
  }
}

function updateCatalogSelectionState(visibleProducts = null) {
  const products = visibleProducts || Array.from(document.querySelectorAll("[data-catalog-sku]")).map((input) => ({ sku: input.getAttribute("data-catalog-sku") }));
  const visibleSkus = products.map((product) => product.sku).filter(Boolean);
  const selectedVisibleCount = visibleSkus.filter((sku) => selectedCatalogSkus.has(sku)).length;
  const selectAll = document.getElementById("catalogSelectAll");
  const deleteBtn = document.getElementById("catalogDeleteSelectedBtn");

  if (selectAll) {
    selectAll.disabled = visibleSkus.length === 0;
    selectAll.checked = visibleSkus.length > 0 && selectedVisibleCount === visibleSkus.length;
    selectAll.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleSkus.length;
  }

  if (deleteBtn) {
    deleteBtn.disabled = selectedCatalogSkus.size === 0;
    deleteBtn.textContent = selectedCatalogSkus.size > 0 ? `Excluir selecionados (${selectedCatalogSkus.size})` : "Excluir selecionados";
  }
}

async function deleteCatalogSkus(skus) {
  const list = Array.isArray(skus) ? skus.filter(Boolean) : [];
  if (!list.length) {
    setCatalogStatus("Selecione ao menos um SKU para excluir.", "warn");
    return;
  }
  const total = list.length;
  if (!window.confirm(`Excluir ${total} SKU${total > 1 ? "s" : ""} importado${total > 1 ? "s" : ""}?`)) return;

  try {
    const response = await fetch("product-catalog-actions.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "delete", skus: list })
    });
    const payload = await response.json().catch(() => ({ ok: false, message: "Nao foi possivel excluir os SKUs." }));
    if (!payload.ok) {
      setCatalogStatus(payload.message || "Nao foi possivel excluir os SKUs.", "warn");
      return;
    }
    list.forEach((sku) => selectedCatalogSkus.delete(sku));
    setCatalogStatus(`SKUs excluidos: ${payload.deleted}.`);
    await loadCatalogProducts();
  } catch (_) {
    setCatalogStatus("Nao foi possivel excluir os SKUs.", "warn");
  }
}

function updateCatalogPagination() {
  const info = document.getElementById("catalogPageInfo");
  const prev = document.getElementById("catalogPrevPageBtn");
  const next = document.getElementById("catalogNextPageBtn");
  if (!info || !prev || !next) return;
  const totalPages = Math.max(1, Math.ceil(catalogTotal / catalogPageSize));
  const start = catalogTotal ? ((catalogPage - 1) * catalogPageSize) + 1 : 0;
  const end = Math.min(catalogPage * catalogPageSize, catalogTotal);
  info.textContent = catalogTotal
    ? `Página ${catalogPage} de ${totalPages} | ${start}-${end} de ${catalogTotal} produtos`
    : "Página 1 de 1 | 0 produtos";
  prev.disabled = catalogPage <= 1;
  next.disabled = catalogPage >= totalPages;
}

function handleCatalogListSearch(event) {
  catalogQuery = String(event.target.value || "").trim();
  selectedCatalogSkus.clear();
  catalogPage = 1;
  updateCatalogSelectionState([]);
  window.clearTimeout(catalogListSearchTimer);
  catalogListSearchTimer = window.setTimeout(loadCatalogProducts, 250);
}

async function updateCatalogProduct(originalSku, product) {
  try {
    const response = await fetch("product-catalog-actions.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: originalSku ? "update" : "create", originalSku, product })
    });
    const payload = await response.json().catch(() => ({ ok: false, message: "Nao foi possivel atualizar o produto." }));
    if (!payload.ok) {
      setCatalogStatus(payload.message || "Nao foi possivel atualizar o produto.", "warn");
      return;
    }
    if (originalSku !== product.sku) selectedCatalogSkus.delete(originalSku);
    if (!originalSku) catalogPage = 1;
    setCatalogStatus(originalSku ? "Produto atualizado." : "Produto adicionado.");
    await loadCatalogProducts();
  } catch (_) {
    setCatalogStatus("Nao foi possivel atualizar o produto.", "warn");
  }
}

function setCatalogEditorVisible(visible) {
  const editor = document.getElementById("catalogEditor");
  if (editor) editor.hidden = !visible;
}

function openCatalogEditor(product = null) {
  document.getElementById("catalogEditorTitle").textContent = product ? "Editar produto" : "Adicionar produto";
  document.getElementById("catalogOriginalSku").value = product?.sku || "";
  document.getElementById("catalogEditSku").value = product?.sku || "";
  document.getElementById("catalogEditName").value = product?.nome || "";
  setFmt("catalogEditValue", Number(product?.valor || 0));
  setCatalogEditorVisible(true);
  document.getElementById("catalogEditSku")?.focus();
}

function editCatalogProductFromRow(button) {
  const row = button.closest("tr");
  const cells = row ? row.querySelectorAll("td") : [];
  openCatalogEditor({
    sku: button.getAttribute("data-catalog-edit") || "",
    nome: cells[2]?.textContent?.trim() || "",
    valor: parseBRNumber(cells[3]?.textContent || "")
  });
}

async function saveCatalogEditor() {
  const originalSku = document.getElementById("catalogOriginalSku").value.trim();
  const product = {
    sku: document.getElementById("catalogEditSku").value.trim(),
    nome: document.getElementById("catalogEditName").value.trim(),
    valor: read("catalogEditValue")
  };
  if (!product.sku || !product.nome || product.valor < 0) {
    setCatalogStatus("Informe SKU, nome do produto e valor validos.", "warn");
    return;
  }
  await updateCatalogProduct(originalSku, product);
  setCatalogEditorVisible(false);
}

function hideCatalogSuggestions() {
  document.querySelectorAll(".autocomplete-list").forEach((list) => {
    list.classList.remove("active");
    list.innerHTML = "";
  });
}

function applyCatalogProduct(product) {
  document.getElementById("sku").value = product.sku || "";
  document.getElementById("productName").value = product.nome || "";
  setFmt("costProduct", Number(product.valor || 0));
  hideCatalogSuggestions();
  recalc();
}

function renderCatalogSuggestions(listId, products) {
  const list = document.getElementById(listId);
  if (!list) return;
  list.innerHTML = "";
  if (!products.length) {
    list.classList.remove("active");
    return;
  }
  products.forEach((product) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "autocomplete-option";
    const title = document.createElement("strong");
    title.textContent = product.sku || "-";
    const name = document.createElement("span");
    name.textContent = product.nome || "-";
    const price = document.createElement("em");
    price.textContent = money(product.valor);
    button.append(title, name, price);
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
      applyCatalogProduct(product);
    });
    list.appendChild(button);
  });
  list.classList.add("active");
}

function bindCatalogAutocomplete(inputId, listId, mode) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.addEventListener("input", () => {
    window.clearTimeout(catalogSearchTimer);
    const query = input.value.trim();
    if (!query) {
      document.getElementById(listId)?.classList.remove("active");
      return;
    }
    catalogSearchTimer = window.setTimeout(async () => {
      const products = await fetchCatalogProducts(query, 10);
      const exact = products.find((product) => {
        const value = mode === "sku" ? product.sku : product.nome;
        return String(value || "").toLowerCase() === query.toLowerCase();
      });
      if ((mode === "sku" && products.length === 1) || (exact && products.length === 1)) {
        applyCatalogProduct(exact || products[0]);
        return;
      }
      renderCatalogSuggestions(listId, products);
    }, 180);
  });
  input.addEventListener("blur", () => window.setTimeout(hideCatalogSuggestions, 160));
}

function initServiceSplitter() {
  const grid = document.querySelector(".service-grid");
  const splitter = document.getElementById("serviceSplitter");
  if (!grid || !splitter) return;

  const saved = Number(localStorage.getItem("serviceSplitLeft") || 50);
  const initial = Number.isFinite(saved) ? Math.min(72, Math.max(28, saved)) : 50;
  grid.style.setProperty("--split-left", `${initial}%`);
  splitter.setAttribute("aria-valuemin", "28");
  splitter.setAttribute("aria-valuemax", "72");
  splitter.setAttribute("aria-valuenow", String(Math.round(initial)));

  function setSplit(clientX) {
    const rect = grid.getBoundingClientRect();
    const percent = ((clientX - rect.left) / rect.width) * 100;
    const value = Math.min(72, Math.max(28, percent));
    grid.style.setProperty("--split-left", `${value}%`);
    splitter.setAttribute("aria-valuenow", String(Math.round(value)));
    localStorage.setItem("serviceSplitLeft", String(value));
  }

  function stopDrag() {
    splitter.classList.remove("dragging");
    document.body.classList.remove("resizing-panels");
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stopDrag);
  }

  function onMove(event) {
    setSplit(event.clientX);
  }

  splitter.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    splitter.classList.add("dragging");
    document.body.classList.add("resizing-panels");
    splitter.setPointerCapture?.(event.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stopDrag);
  });

  splitter.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = Number(splitter.getAttribute("aria-valuenow") || 50);
    const next = event.key === "Home" ? 28 : event.key === "End" ? 72 : current + (event.key === "ArrowLeft" ? -2 : 2);
    const value = Math.min(72, Math.max(28, next));
    grid.style.setProperty("--split-left", `${value}%`);
    splitter.setAttribute("aria-valuenow", String(Math.round(value)));
    localStorage.setItem("serviceSplitLeft", String(value));
  });

  splitter.addEventListener("dblclick", () => {
    grid.style.setProperty("--split-left", "50%");
    splitter.setAttribute("aria-valuenow", "50");
    localStorage.setItem("serviceSplitLeft", "50");
  });
}

function refreshCommissionByMarketplace() {
  const marketplace = document.getElementById("marketplace").value;
  if (marketplace === "shopee") {
    setFmt("itemFee", 0);
    return;
  }
  if (marketplace === "tiktok") {
    const rule = getTikTokRuleForPrice(read("manualPrice"));
    setFmt("commission", Number(rule.commission || 0));
    setFmt("itemFee", Number(rule.fee || 0));
    return;
  }
  const custom = getSelectedCustomChannel();
  setFmt("commission", custom ? custom.commission : Number(channelConfig.commissions[marketplace] || 0));
  setFmt("itemFee", isCustomChannelItemFeeEnabled(custom) ? Number(custom.itemFee || 0) : 0);
}
function syncMarketplaceState() {
  window.updateMarketplaceIdentity?.();
  const marketplace = document.getElementById("marketplace").value;
  const isShopee = marketplace === "shopee";
  const isTikTok = marketplace === "tiktok";
  document.getElementById("tiktokProgramRow").style.display = isTikTok ? "block" : "none";
  const itemFee = read("itemFee");
  const custom = getSelectedCustomChannel();
  const itemFeeRow = document.getElementById("itemFeeRow");
  const commissionInput = document.getElementById("commission");
  const shippingInput = document.getElementById("shipping");
  const shippingToggle = document.getElementById("shippingToggle");
  const shippingNotice = document.getElementById("shippingNotice");
  commissionInput.readOnly = isShopee || isTikTok;
  itemFeeRow.classList.toggle("active", isTikTok || (!isShopee && isCustomChannelItemFeeEnabled(custom) && itemFee > 1));
  shippingNotice.style.display = isShopee ? "none" : "block";
  if (isShopee) {
    lastShippingValue = 0;
    setFmt("shipping", 0);
    setShippingEnabled(false);
  }
  if (isShopee) setFmt("itemFee", 0);
  document.getElementById("itemFee").readOnly = isTikTok;
  if (!isShopee && !isTikTok && shippingEnabled && read("shipping") <= 0) showStatus("Informe o custo de envio para este marketplace.");
  shippingInput.readOnly = isShopee;
  if (shippingToggle) shippingToggle.disabled = isShopee;
}

async function buildSavedPayload(source) {
  const calc = await requestPricing(source);
  if (!calc.ok) {
    showStatus(calc.message || "Não foi possível salvar: parâmetros inválidos.");
    return null;
  }
  const nowIso = new Date().toISOString();
  return {
    ...source,
    marketplaceLabel: getMarketplaceLabel(source.marketplace),
    savedPrice: money(calc.result.price),
    savedProfit: money(calc.result.realProfit),
    savedProfitPct: pct(calc.result.realProfitPct),
    savedAt: new Date(nowIso).toLocaleDateString("pt-BR"),
    updatedAt: nowIso
  };
}
async function saveProduct() {
  const current = getCurrentData();
  const payload = await buildSavedPayload(current);
  if (!payload) return;
  const items = loadStorage();
  const index = items.findIndex((x) => x.id === current.id);
  if (index >= 0) {
    items[index] = { ...items[index], ...payload, createdAt: items[index].createdAt || payload.updatedAt };
    showStatus("Produto atualizado.");
  } else {
    items.push({ ...payload, createdAt: payload.updatedAt });
    showStatus("Produto salvo.");
  }
  saveStorage(items);
  renderSavedProducts();
}
async function duplicateSavedProduct(sourceId) {
  const items = loadStorage();
  const source = items.find((item) => item.id === sourceId);
  if (!source) return;
  const duplicate = { ...source, id: uid(), productName: `Cópia de ${source.productName || "Produto"}` };
  const payload = await buildSavedPayload(duplicate);
  if (!payload) return;
  items.push({ ...payload, createdAt: payload.updatedAt });
  saveStorage(items);
  renderSavedProducts();
  showStatus("Produto duplicado.");
}
function fillForm(item) {
  editingId = item.id;
  document.getElementById("sku").value = item.sku || "";
  document.getElementById("productName").value = item.productName;
  document.getElementById("marketplace").value = item.marketplace;
  document.getElementById("tiktokProgram").checked = !!item.tiktokShippingProgram;
  rememberMarketplace(item.marketplace);
  ["commission", "itemFee", "tax", "fixedPct", "profit", "costProduct", "shipping", "packaging", "manualPrice"].forEach((id) => setFmt(id, item[id] ?? 0));
  lastShippingValue = Number.isFinite(Number(item.shippingDisplayValue)) ? Number(item.shippingDisplayValue) : Number(item.shipping || 0);
  setFmt("shipping", lastShippingValue);
  setShippingEnabled(item.shippingEnabled ?? true);
  syncMarketplaceState();
  recalc();
  showStatus("Produto carregado para edição.");
}
function clearForm(marketplaceToKeep = null) {
  editingId = null;
  document.getElementById("tiktokProgram").checked = false;
  const currentMarketplace = marketplaceToKeep || document.getElementById("marketplace").value || lastSelectedMarketplace || "ml";
  const custom = (channelConfig.customChannels || []).find((c) => c.key === currentMarketplace);
  document.getElementById("sku").value = "";
  document.getElementById("productName").value = "Novo produto";
  document.getElementById("marketplace").value = currentMarketplace;
  rememberMarketplace(currentMarketplace);
  setFmt("commission", custom ? custom.commission : Number(channelConfig.commissions[currentMarketplace] || 0));
  setFmt("itemFee", 0);
  setFmt("tax", generalConfig.tax);
  setFmt("fixedPct", generalConfig.fixedPct);
  setFmt("profit", 10);
  setFmt("costProduct", 0);
  lastShippingValue = 0;
  setFmt("shipping", 0);
  setShippingEnabled(true);
  setFmt("packaging", 0);
  setFmt("manualPrice", 0);
  refreshCommissionByMarketplace();
  syncMarketplaceState();
  recalc();
}

function saveCommissionsCardOnly() {
  channelConfig.commissions = {
    ml: read("configMlCommission"),
    "ml-premium": read("configMlPremiumCommission"),
    amazon: read("configAmazonCommission"),
    magalu: read("configMagaluCommission")
  };
  document.querySelectorAll("[data-config-custom-label]").forEach((input) => {
    const idx = Number(input.getAttribute("data-config-custom-label"));
    if (!channelConfig.customChannels[idx]) return;
    const label = String(input.value || "").trim();
    channelConfig.customChannels[idx].label = label || "Canal sem nome";
    channelConfig.customChannels[idx].key = `custom-${slugify(label) || uid()}`;
  });
  document.querySelectorAll("[data-config-custom-commission]").forEach((input) => {
    const idx = Number(input.getAttribute("data-config-custom-commission"));
    if (channelConfig.customChannels[idx]) channelConfig.customChannels[idx].commission = parseBRNumber(input.value);
  });
  document.querySelectorAll("[data-config-custom-item-fee]").forEach((input) => {
    const idx = Number(input.getAttribute("data-config-custom-item-fee"));
    if (channelConfig.customChannels[idx]) channelConfig.customChannels[idx].itemFee = parseBRNumber(input.value);
  });
  const seen = new Set(["ml", "ml-premium", "shopee", "tiktok", "amazon", "magalu"]);
  channelConfig.customChannels = (channelConfig.customChannels || []).filter((c) => {
    if (!c.label || seen.has(c.key)) return false;
    seen.add(c.key);
    return true;
  });
  saveChannelConfig();
  initViews(false);
  persistSettingsToServer();
  showStatus("Configurações de canal salvas.");
}
function saveShopeeRulesCardOnly() {
  channelConfig.shopeeRules = Array.from({ length: 5 }, (_, i) => ({
    min: read(`cfgShopeeMin${i}`),
    max: text(`cfgShopeeMax${i}`) === "" ? Infinity : read(`cfgShopeeMax${i}`),
    commission: read(`cfgShopeeCom${i}`),
    fee: read(`cfgShopeeFee${i}`)
  })).sort((a, b) => a.min - b.min);
  saveChannelConfig();
  initViews(false);
  persistSettingsToServer();
  showStatus("Regras da Shopee salvas.");
}
function saveTikTokRulesCardOnly() {
  const programRate = read("cfgTikTokShippingRate");
  if (programRate < 0 || programRate > 100) {
    showStatus("A taxa do programa de frete grátis deve estar entre 0% e 100%.");
    return;
  }
  channelConfig.tiktokShippingRate = programRate;
  channelConfig.tiktokShippingCap = read("cfgTikTokShippingCap");
  channelConfig.tiktokRules = Array.from({ length: 2 }, (_, i) => ({
    min: read(`cfgTikTokMin${i}`),
    max: text(`cfgTikTokMax${i}`) === "" ? Infinity : read(`cfgTikTokMax${i}`),
    commission: read(`cfgTikTokCom${i}`),
    fee: read(`cfgTikTokFee${i}`)
  })).sort((a, b) => a.min - b.min);
  saveChannelConfig();
  initViews(false);
  persistSettingsToServer();
  showStatus("Regras do TikTok salvas.");
}

function bindEvents() {
  document.getElementById("tiktokProgram").addEventListener("change", recalc);
  document.getElementById("purchaseTikTokProgram").addEventListener("change", updatePurchaseIdeal);
  bindMaskedInput("cfgTikTokShippingCap");
  bindMaskedInput("cfgTikTokShippingRate");
  document.querySelectorAll("[data-layout-choice]").forEach((button) => {
    button.addEventListener("click", () => applyLayout(button.getAttribute("data-layout-choice") || "classic"));
  });
  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.addEventListener("click", () => applyTheme(button.getAttribute("data-theme-choice") || "light"));
  });
  document.querySelectorAll("[data-mobile-pricing-view]").forEach((button) => {
    button.addEventListener("click", () => setMobilePricingView(button.getAttribute("data-mobile-pricing-view") || "inputs"));
  });
  document.getElementById("toggleCompositionBtn")?.addEventListener("click", togglePriceComposition);
  document.getElementById("tabBtnPricing").addEventListener("click", () => setActiveTab("pricing"));
  document.getElementById("tabBtnPurchase")?.addEventListener("click", () => {
    syncPurchaseDefaults();
    setActiveTab("purchase");
  });
  document.getElementById("tabBtnConfig").addEventListener("click", () => setActiveTab("config"));
  document.getElementById("tabBtnGeneral").addEventListener("click", () => setActiveTab("general"));
  document.getElementById("tabBtnStores")?.addEventListener("click", () => {
    setActiveTab("stores");
    refreshStoreFilters();
    filterStoreRows();
  });
  document.getElementById("tabBtnProducts")?.addEventListener("click", () => {
    setActiveTab("products");
    loadCatalogProducts();
  });
  document.getElementById("saveGeneralBtn").addEventListener("click", () => {
    generalConfig.tax = read("generalTax");
    generalConfig.fixedPct = read("generalFixedPct");
    saveGeneralConfig();
    applyGeneralToPricingInputs();
    recalc();
    showStatus("Configurações gerais salvas.");
    setActiveTab("pricing");
  });
  document.getElementById("marketplace").addEventListener("change", (e) => {
    rememberMarketplace(e.target.value);
    if (e.target.value !== "shopee") refreshCommissionByMarketplace();
    if (e.target.value !== "shopee" && !shippingEnabled) setShippingEnabled(true);
    if (e.target.value === "tiktok") setFmt("shipping", 0);
    syncMarketplaceState();
    recalc();
  });
  document.getElementById("purchaseMarketplace")?.addEventListener("change", (event) => {
    if (event.target.value === "tiktok") setFmt("purchaseShipping", 0);
    handlePurchaseInput(event);
  });
  document.getElementById("savePurchaseAnalysisBtn")?.addEventListener("click", saveCurrentPurchaseAnalysis);
  document.getElementById("clearPurchaseAnalysisBtn")?.addEventListener("click", clearPurchaseAnalysisForm);
  document.getElementById("exportPurchaseHistoryBtn")?.addEventListener("click", exportPurchaseHistoryCsv);
  document.getElementById("clearPurchaseHistoryBtn")?.addEventListener("click", () => {
    if (!window.confirm("Deseja limpar todo o histórico de compra ideal?")) return;
    savePurchaseHistory([]);
    renderPurchaseHistory();
    showStatus("Histórico de compra ideal limpo.");
  });
  document.getElementById("purchaseHistoryBody")?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const loadId = target.getAttribute("data-purchase-load");
    const deleteId = target.getAttribute("data-purchase-delete");
    if (loadId) {
      fillPurchaseAnalysis(getPurchaseHistory().find((item) => item.id === loadId));
    } else if (deleteId && window.confirm("Deseja excluir esta análise?")) {
      savePurchaseHistory(getPurchaseHistory().filter((item) => item.id !== deleteId));
      renderPurchaseHistory();
      showStatus("Análise removida.");
    }
  });
  document.getElementById("shippingToggle").addEventListener("click", () => {
    setShippingEnabled(!shippingEnabled);
    syncMarketplaceState();
    recalc();
  });
  document.getElementById("addConfigCustomChannelBtn").addEventListener("click", addConfigCustomChannelRow);
  document.getElementById("customChannelsConfigBody").addEventListener("click", (e) => {
    const del = e.target instanceof HTMLElement ? e.target.getAttribute("data-config-custom-del") : null;
    if (del === null) return;
    channelConfig.customChannels = (channelConfig.customChannels || []).filter((_, i) => i !== Number(del));
    saveChannelConfig();
    initViews(false);
    persistSettingsToServer();
    showStatus("Canal adicional removido.");
  });
  document.getElementById("saveCommissionsBtn").addEventListener("click", saveCommissionsCardOnly);
  document.getElementById("saveShopeeRulesBtn").addEventListener("click", saveShopeeRulesCardOnly);
  document.getElementById("saveTikTokRulesBtn").addEventListener("click", saveTikTokRulesCardOnly);
  document.getElementById("resetConfigBtn").addEventListener("click", () => {
    channelConfig = cloneChannelConfig(defaultChannelConfig);
    channelConfig.customChannelsDraft = [];
    saveChannelConfig();
    initViews(false);
    persistSettingsToServer();
    showStatus("Configurações de canal restauradas.");
  });
  document.getElementById("saveProductBtn").addEventListener("click", saveProduct);
  document.getElementById("copyPriceBtn")?.addEventListener("click", copySalePrice);
  document.getElementById("newProductBtn").addEventListener("click", () => {
    const marketplaceToKeep = document.getElementById("marketplace").value;
    clearForm(marketplaceToKeep);
    showStatus("Pronto para cadastrar um novo produto.");
  });
  document.getElementById("productsTableBody").addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const selectId = target.getAttribute("data-select-id");
    if (selectId) {
      if (target.checked) selectedProductIds.add(selectId);
      else selectedProductIds.delete(selectId);
      updateBulkDeleteState();
      return;
    }
    const editId = target.getAttribute("data-edit-id");
    const dupId = target.getAttribute("data-dup-id");
    const delId = target.getAttribute("data-del-id");
    if (editId) {
      const item = loadStorage().find((x) => x.id === editId);
      if (item) fillForm(item);
      setActiveTab("pricing");
    } else if (dupId) {
      await duplicateSavedProduct(dupId);
    } else if (delId && window.confirm("Deseja remover este produto salvo?")) {
      saveStorage(loadStorage().filter((x) => x.id !== delId));
      if (editingId === delId) editingId = null;
      renderSavedProducts();
      recalc();
      showStatus("Produto removido.");
    }
  });
  document.getElementById("selectAllProducts").addEventListener("change", (e) => {
    const checked = e.target.checked;
    document.querySelectorAll("[data-select-id]").forEach((input) => {
      const id = input.getAttribute("data-select-id");
      if (!id) return;
      input.checked = checked;
      if (checked) selectedProductIds.add(id);
      else selectedProductIds.delete(id);
    });
    updateBulkDeleteState();
  });
  document.getElementById("deleteSelectedBtn").addEventListener("click", removeSelectedProducts);
  document.getElementById("productSearch").addEventListener("input", () => {
    selectedProductIds.clear();
    renderSavedProducts();
  });
  document.getElementById("marketplaceFilter").addEventListener("change", () => {
    selectedProductIds.clear();
    renderSavedProducts();
  });
  document.querySelectorAll("[data-sort-key]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.getAttribute("data-sort-key");
      savedProductsSort = savedProductsSort.key === key
        ? { key, direction: savedProductsSort.direction === "asc" ? "desc" : "asc" }
        : { key, direction: key === "productName" || key === "marketplace" ? "asc" : "desc" };
      renderSavedProducts();
    });
  });
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("exportDataBtn").addEventListener("click", exportBackup);
  document.getElementById("importDataBtn").addEventListener("click", () => document.getElementById("importDataInput").click());
  document.getElementById("importDataInput").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) importBackupFile(file);
    e.target.value = "";
  });
  document.getElementById("catalogImportForm")?.addEventListener("submit", importCatalogFile);
  document.getElementById("catalogAddBtn")?.addEventListener("click", () => openCatalogEditor());
  document.getElementById("catalogEditorSaveBtn")?.addEventListener("click", saveCatalogEditor);
  document.getElementById("catalogEditorCancelBtn")?.addEventListener("click", () => setCatalogEditorVisible(false));
  document.getElementById("catalogEditorCloseBtn")?.addEventListener("click", () => setCatalogEditorVisible(false));
  document.getElementById("catalogDeleteSelectedBtn")?.addEventListener("click", () => deleteCatalogSkus([...selectedCatalogSkus]));
  ["storeSearch", "storeStatusFilter", "storeMarketplaceFilter", "storeOwnerFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", filterStoreRows);
    document.getElementById(id)?.addEventListener("change", filterStoreRows);
  });
  document.getElementById("storeClearFilters")?.addEventListener("click", clearStoreFilters);
  document.getElementById("storeAddBtn")?.addEventListener("click", () => openStoreEditor());
  document.getElementById("storeEditorSaveBtn")?.addEventListener("click", saveStoreEditor);
  document.getElementById("storeEditorCancelBtn")?.addEventListener("click", () => setStoreEditorVisible(false));
  document.getElementById("storeEditorCloseBtn")?.addEventListener("click", () => setStoreEditorVisible(false));
  document.getElementById("storeTableBody")?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const row = target.closest("[data-store-row]");
    if (target.hasAttribute("data-store-edit")) {
      openStoreEditor(row);
    } else if (target.hasAttribute("data-store-delete")) {
      deleteStoreRow(row);
    } else if (row) {
      selectStoreCard(row);
    }
  });
  document.getElementById("catalogSearchInput")?.addEventListener("input", handleCatalogListSearch);
  document.getElementById("catalogPrevPageBtn")?.addEventListener("click", async () => {
    if (catalogPage <= 1) return;
    catalogPage--;
    await loadCatalogProducts();
  });
  document.getElementById("catalogNextPageBtn")?.addEventListener("click", async () => {
    const totalPages = Math.max(1, Math.ceil(catalogTotal / catalogPageSize));
    if (catalogPage >= totalPages) return;
    catalogPage++;
    await loadCatalogProducts();
  });
  document.getElementById("catalogSelectAll")?.addEventListener("change", (e) => {
    const checked = e.target.checked;
    document.querySelectorAll("[data-catalog-sku]").forEach((input) => {
      const sku = input.getAttribute("data-catalog-sku");
      if (!sku) return;
      input.checked = checked;
      if (checked) selectedCatalogSkus.add(sku);
      else selectedCatalogSkus.delete(sku);
    });
    updateCatalogSelectionState();
  });
  document.getElementById("catalogProductsBody")?.addEventListener("change", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const sku = target.getAttribute("data-catalog-sku");
    if (sku) {
      if (target.checked) selectedCatalogSkus.add(sku);
      else selectedCatalogSkus.delete(sku);
      updateCatalogSelectionState();
      return;
    }
  });
  document.getElementById("catalogProductsBody")?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const editSku = target.getAttribute("data-catalog-edit");
    const deleteSku = target.getAttribute("data-catalog-delete");
    if (editSku) {
      editCatalogProductFromRow(target);
    } else if (deleteSku) {
      deleteCatalogSkus([deleteSku]);
    }
  });
  bindCatalogAutocomplete("sku", "skuSuggestions", "sku");
  bindCatalogAutocomplete("productName", "productNameSuggestions", "name");
  fields.filter((id) => id !== "shipping").forEach((id) => document.getElementById(id)?.addEventListener("input", scheduleRecalc));
  document.getElementById("shipping")?.addEventListener("input", handleShippingInput);
  ["purchaseSalePrice", "purchaseCommission", "purchaseItemFee", "purchaseShipping", "purchasePackaging", "purchaseTax", "purchaseFixedPct", "purchaseProfit"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", handlePurchaseInput);
  });
  ["costProduct", "packaging", "shipping", "manualPrice", "itemFee", "purchaseSalePrice", "purchaseCommission", "purchaseItemFee", "purchaseShipping", "purchasePackaging", "purchaseTax", "purchaseFixedPct", "purchaseProfit", "catalogEditValue", "cfgShopeeMin0", "cfgShopeeMin1", "cfgShopeeMin2", "cfgShopeeMin3", "cfgShopeeMin4", "cfgShopeeMax0", "cfgShopeeMax1", "cfgShopeeMax2", "cfgShopeeMax3", "cfgShopeeMax4", "cfgShopeeFee0", "cfgShopeeFee1", "cfgShopeeFee2", "cfgShopeeFee3", "cfgShopeeFee4", "cfgTikTokMin0", "cfgTikTokMin1", "cfgTikTokMax0", "cfgTikTokMax1", "cfgTikTokFee0", "cfgTikTokFee1", "commission", "tax", "fixedPct", "profit", "generalTax", "generalFixedPct", "configMlCommission", "configMlPremiumCommission", "configAmazonCommission", "configMagaluCommission", "cfgShopeeCom0", "cfgShopeeCom1", "cfgShopeeCom2", "cfgShopeeCom3", "cfgShopeeCom4", "cfgTikTokCom0", "cfgTikTokCom1"].forEach(bindMaskedInput);
}

function initViews(loadRemote = true) {
  syncGeneralFormValues();
  setConfigFormValues();
  renderMarketplaceOptions();
  renderMarketplaceFilterOptions();
  renderPurchaseMarketplaceOptions();
  const marketplaceSelect = document.getElementById("marketplace");
  if ([...marketplaceSelect.options].some((option) => option.value === lastSelectedMarketplace)) {
    marketplaceSelect.value = lastSelectedMarketplace;
  }
  applyGeneralToPricingInputs();
  refreshCommissionByMarketplace();
  syncMarketplaceState();
  syncPurchaseDefaults();
  setActiveTab(getInitialActiveTab());
  renderSavedProducts();
  refreshStoreFilters();
  filterStoreRows();
  if (loadRemote && !isDemoMode) {
    syncSettingsFromServer();
    syncProductsFromServer();
    loadCatalogProducts();
  }
  recalc();
}

loadGeneralConfig();
loadChannelConfig();
channelConfig.customChannelsDraft = [];
bindEvents();
applyTheme(currentTheme);
applyLayout(currentLayout);
initServiceSplitter();
initMobilePricingFlow();
initViews();
