(() => {
  const brands = {
    ml: { name: "Mercado Livre", logo: "mercado-livre.png", color: "#e2c327", full: true },
    "ml-premium": { name: "Mercado Livre", logo: "mercado-livre.png", color: "#e2c327", full: true },
    shopee: { name: "Shopee", logo: "shopee.png", color: "#ee4d2d", full: true },
    amazon: { name: "Amazon", logo: "amazon.svg", color: "#e99b24", full: true },
    magalu: { name: "Magalu", logo: "magalu.svg", color: "#1684e2", full: true },
    tiktok: { name: "TikTok Shop", logo: "tiktok.svg", color: "#15a8a6" }
  };
  const select = document.getElementById("marketplace");
  const card = document.querySelector(".service-input-card");
  const logo = document.getElementById("marketplaceIdentityLogo");
  const name = document.getElementById("marketplaceIdentityName");
  if (!select || !card || !logo || !name) return;
  logo.addEventListener("error", () => { logo.hidden = true; name.hidden = false; });
  window.updateMarketplaceIdentity = () => {
    const brand = brands[select.value];
    const label = brand?.name || select.selectedOptions[0]?.textContent?.trim() || "Canal";
    card.classList.add("marketplace-identity-card");
    card.style.setProperty("--marketplace-border", brand?.color || "#94a3b8");
    name.textContent = label;
    name.hidden = !!brand?.full;
    logo.alt = brand?.full ? label : "";
    logo.classList.toggle("marketplace-symbol", !!brand && !brand.full);
    logo.hidden = !brand;
    if (brand) logo.src = `assets/marketplaces/${brand.logo}`;
    else logo.removeAttribute("src");
  };
  select.addEventListener("change", window.updateMarketplaceIdentity);
  window.updateMarketplaceIdentity();
})();
