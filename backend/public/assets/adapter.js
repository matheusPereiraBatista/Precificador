// Adaptador front PHP -> back-end Node.
// Mapeia as URLs .php que o app-copy-price.js chama para os endpoints Node,
// injeta o header x-csrf-token nas mutações e redireciona 401 para /login.
(function () {
  const URL_MAP = [
    [/^store-accounts\.php/, '/store-accounts'],
    [/^api\/settings\.php/, '/api/settings'],
    [/^api\/pricing\.php/, '/api/pricing'],
    [/^api\/products\.php/, '/api/products'],
    [/^product-catalog-actions\.php/, '/api/product-catalog'],
  ];
  const nativeFetch = window.fetch.bind(window);
  let csrfToken = sessionStorage.getItem('csrfToken') || '';

  async function ensureCsrf() {
    if (csrfToken) return csrfToken;
    const res = await nativeFetch('/api/auth/me', { credentials: 'same-origin' });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      csrfToken = data.csrfToken || '';
      if (csrfToken) sessionStorage.setItem('csrfToken', csrfToken);
      window.__currentUser = data.user || null;
    }
    return csrfToken;
  }
  window.__ensureCsrf = ensureCsrf;

  window.fetch = async function (input, init) {
    let url = typeof input === 'string' ? input : input.url;
    for (const [pattern, replacement] of URL_MAP) {
      if (pattern.test(url)) { url = url.replace(pattern, replacement); break; }
    }
    const options = { ...(init || {}), credentials: 'same-origin' };
    const method = String(options.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      await ensureCsrf();
      options.headers = { ...(options.headers || {}), 'x-csrf-token': csrfToken };
    }
    const response = await nativeFetch(url, options);
    if (response.status === 401 && !url.includes('/api/auth/')) {
      sessionStorage.removeItem('csrfToken');
      window.location.href = '/login';
    }
    return response;
  };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function storeCard(s) {
    const status = String(s.status || '').trim();
    const owner = String(s.responsavel || '').trim();
    const market = String(s.marketplace || '').trim();
    const lower = status.toLowerCase();
    const statusClass = /suspensa|desativada|inativa/.test(lower) ? 'off' : lower.includes('restricao') ? 'warn' : status === '' ? 'empty' : 'ok';
    const search = [s.loja, s.responsavel, s.status, s.marketplace, s.envios, s.erp, s.cnpj, s.observacoes].join(' ').toLowerCase();
    const detail = (label, value, cls = '') =>
      `<div class="${cls}"><span>${label}</span><strong>${esc(value || '-')}</strong></div>`;
    return `<article class="store-account-card store-card-${statusClass}" data-store-row
      data-store-id="${esc(s.id)}" data-search="${esc(search)}"
      data-status="${esc(lower || 'sem-status')}" data-marketplace="${esc(market.toLowerCase())}"
      data-owner="${esc(owner.toLowerCase() || 'sem-responsavel')}" data-loja="${esc(s.loja)}"
      data-responsavel="${esc(owner)}" data-status-text="${esc(status)}" data-marketplace-text="${esc(market)}"
      data-envios="${esc(s.envios)}" data-cnpj="${esc(s.cnpj)}" data-observacoes="${esc(s.observacoes)}">
      <div class="store-card-main">
        <div class="store-card-title"><span>Loja</span><strong>${esc(s.loja)}</strong></div>
        <div class="store-card-badges">
          <span class="store-owner-pill ${owner === '' ? 'empty' : ''}">${esc(owner || 'Sem responsavel')}</span>
          <span class="store-status-pill ${statusClass}">${esc(status || 'Sem status')}</span>
          <span class="store-market-pill">${esc(market || '-')}</span>
        </div>
        <div class="actions inline-actions store-row-actions">
          <button type="button" data-store-edit>Editar</button>
          <button class="danger" type="button" data-store-delete>Excluir</button>
        </div>
      </div>
      <div class="store-card-details">
        ${detail('Responsavel', owner || 'Sem responsavel')}
        ${detail('Status', status || 'Sem status')}
        ${detail('Marketplace / Loja', market)}
        ${detail('Envios', s.envios)}
        ${detail('CNPJ principal', s.cnpj, 'store-card-cnpj')}
        ${detail('Observacao', s.observacoes, 'store-card-note')}
      </div>
    </article>`;
  }

  async function loadStores() {
    const body = document.getElementById('storeTableBody');
    if (!body) return;
    try {
      const res = await nativeFetch('/store-accounts', { credentials: 'same-origin' });
      if (!res.ok) { body.innerHTML = '<p class="small">Lojas visíveis apenas para administradores.</p>'; return; }
      const data = await res.json();
      const stores = data.stores || [];
      body.innerHTML = stores.length ? stores.map(storeCard).join('') : '<p class="small">Nenhuma loja cadastrada ainda. Use "Nova loja".</p>';
      const totals = document.querySelectorAll('[data-store-total]');
      const count = (fn) => stores.filter(fn).length;
      const values = [
        count((s) => /ativo/i.test(s.status || '')),
        count((s) => /suspensa/i.test(s.status || '')),
        count((s) => /restricao/i.test(s.status || '')),
        count((s) => !String(s.responsavel || '').trim()),
      ];
      totals.forEach((el, i) => { el.textContent = String(values[i] ?? 0); });
      if (typeof refreshStoreFilters === 'function') refreshStoreFilters();
      if (typeof filterStoreRows === 'function') filterStoreRows();
    } catch (_) { /* tela principal segue funcional sem lojas */ }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    // Confirma sessão; sem login volta para /login.
    const res = await nativeFetch('/api/auth/me', { credentials: 'same-origin' });
    if (!res.ok) { window.location.href = '/login'; return; }
    const data = await res.json().catch(() => ({}));
    csrfToken = data.csrfToken || csrfToken;
    if (csrfToken) sessionStorage.setItem('csrfToken', csrfToken);
    const user = data.user || {};
    window.__currentUser = user;
    document.body.dataset.userRole = user.role === 'admin' ? 'admin' : 'user';
    if (user.role !== 'admin') {
      document.getElementById('tabBtnProducts')?.remove();
      document.getElementById('tabProducts')?.remove();
      document.getElementById('storeAddBtn')?.remove();
    }
    document.getElementById('logoutBtn')?.addEventListener('click', async (e) => {
      e.preventDefault();
      await ensureCsrf();
      await nativeFetch('/api/auth/logout', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'x-csrf-token': csrfToken },
      }).catch(() => undefined);
      sessionStorage.removeItem('csrfToken');
      window.location.href = '/login';
    });
    loadStores();
  });
})();
