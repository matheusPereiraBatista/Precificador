(() => {
  const search = document.getElementById("adminUserSearch");
  const status = document.getElementById("adminStatusFilter");
  const clear = document.getElementById("adminClearFilters");
  const cards = Array.from(document.querySelectorAll("[data-admin-user-card]"));

  function applyFilters() {
    const term = (search?.value || "").trim().toLowerCase();
    const selectedStatus = status?.value || "";

    cards.forEach((card) => {
      const name = card.getAttribute("data-name") || "";
      const cardStatus = card.getAttribute("data-status") || "";
      const matchTerm = term === "" || name.includes(term);
      const matchStatus = selectedStatus === "" || cardStatus === selectedStatus;
      card.style.display = matchTerm && matchStatus ? "" : "none";
    });
  }

  search?.addEventListener("input", applyFilters);
  status?.addEventListener("change", applyFilters);
  clear?.addEventListener("click", () => {
    if (search) search.value = "";
    if (status) status.value = "";
    applyFilters();
  });
})();
