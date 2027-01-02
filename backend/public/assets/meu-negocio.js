// Meu Negócio — shell, componentes e views (dados mockados em meu-negocio-data.js).
(function () {
  const D = window.MEU_NEGOCIO_DATA;
  const app = document.getElementById('mn-app');
  const rota = location.pathname.replace(/\/$/, '') || '/meu-negocio';
  const estado = { loja: 'todas', situacoes: new Set(['Em andamento', 'Atendido', 'Verificado']), abaInicial: 'visao-geral', abaMetas: 'andamento' };

  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const moeda = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const numero = (v) => Math.round(v).toLocaleString('pt-BR');
  const fator = () => (D.lojas.find((l) => l.id === estado.loja) || D.lojas[0]).fator;

  function toast(msg) {
    const el = document.getElementById('mn-toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, 3200);
  }
  const emBreve = (nome) => toast(`${nome}: em breve. Esta categoria entra nas próximas etapas.`);

  // ---------- Componentes ----------
  function topbar() {
    const menuCadastros = [
      ['Cadastros', [['Produtos', '/cadastros/produtos'], ['Clientes e fornecedores', '/cadastros/clientes-fornecedores'], ['Vendedores', '/cadastros/vendedores'], ['Contas financeiras', '/cadastros/contas-financeiras'], ['Categorias financeiras', '/cadastros/categorias-financeiras'], ['Formas de pagamento', '/cadastros/formas-pagamento'], ['Ver relatórios de cadastros', '/cadastros/relatorio-vendas']]],
      ['Anúncios e publicidade', [['Gestão de campanhas (ADS)', '/cadastros/campanhas-ads']]],
      ['Ferramentas', [['Categorias de produtos', '/cadastros/categorias-produtos'], ['Listas de preços', '/cadastros/listas-precos']]],
      ['Relatórios', [['Relatório de vendas', '/cadastros/relatorio-vendas']]],
    ];
    return `<header class="mn-topbar">
      <a class="mn-brand" href="/"><span class="mn-brand-mark" aria-hidden="true">P</span> Precificador</a>
      <nav class="mn-vertentes" aria-label="Categorias do sistema">
        <a class="mn-vertente" href="/meu-negocio" aria-current="page">Meu Negócio ▾</a>
        <span class="cad-mega-wrap">
          <button class="mn-vertente" type="button" id="mn-cadastros-btn" aria-haspopup="menu" aria-expanded="false">Cadastros ▾</button>
          <div class="cad-mega" id="mn-cadastros-mega" hidden role="menu" aria-label="Cadastros">
            ${menuCadastros.map(([coluna, itens]) => `<div><h3>${coluna}</h3>
              ${itens.map(([nome, href]) => `<a href="${href}" role="menuitem">${nome}</a>`).join('')}</div>`).join('')}
          </div>
        </span>
        ${['Vendas', 'Estoque', 'Financeiro'].map((nome) => `<button class="mn-vertente" type="button" data-em-breve="${nome}">${nome} ▾<small>em breve</small></button>`).join('')}
      </nav>
      <label class="mn-busca"><span aria-hidden="true">⌕</span>
        <input id="mn-busca" type="search" placeholder="Pesquisar" aria-label="Pesquisar no Meu Negócio" /></label>
      <div class="mn-perfil"><span class="mn-avatar" aria-hidden="true">L</span><span>${esc(D.usuario.nome)}</span></div>
    </header>
    <p class="mn-demo">Ambiente de demonstração: todos os valores desta área são fictícios, para validar layout e fluxo.</p>`;
  }

  const SIDEBAR = [
    { titulo: 'Dashboard', itens: [
      ['Mensal', '/meu-negocio/dashboard/mensal'], ['Diário', '/meu-negocio/dashboard/diario']] },
    { titulo: 'Vendas', itens: [
      ['Pedidos de Venda', '/meu-negocio/dashboard/pedidos-de-venda'], ['Venda por Vendedor', null],
      ['Venda Canal (24 meses)', '/meu-negocio/dashboard/vendas-canal'], ['Previsão de Estoque', null]] },
    { titulo: 'Gestão de Marketplaces', itens: [['Canais conectados', null]] },
    { titulo: 'Produtos', itens: [['Listagem de produtos', '/cadastros/produtos']] },
    { titulo: 'Clientes', itens: [['Clientes e fornecedores', '/cadastros/clientes-fornecedores']] },
    { titulo: 'Desempenho', itens: [['Curva ABC', null], ['Metas', '/meu-negocio/dashboard/metas']] },
    { titulo: 'Acompanhe no WhatsApp', itens: [['Alertas de margem', null]] },
    { titulo: 'Ajustes', itens: [['Preferências do dashboard', null]] },
  ];
  function sidebar() {
    return `<aside class="mn-sidebar"><nav aria-label="Meu Negócio">
      <div class="mn-side-grupo"><a class="mn-side-item" href="/meu-negocio" ${rota === '/meu-negocio' ? 'aria-current="page"' : ''}>Página inicial</a></div>
      ${SIDEBAR.map((g) => `<div class="mn-side-grupo">
        <button class="mn-side-titulo" type="button" aria-expanded="true" data-grupo>${g.titulo}<span aria-hidden="true">▾</span></button>
        <div class="mn-side-itens">${g.itens.map(([nome, href]) => href
          ? `<a class="mn-side-item" href="${href}" ${rota === href ? 'aria-current="page"' : ''}>${nome}</a>`
          : `<button class="mn-side-item" type="button" data-em-breve="${nome}">${nome}<span class="mn-breve">em breve</span></button>`).join('')}
        </div></div>`).join('')}
    </nav></aside>`;
  }

  function seletorLojas() {
    return `<label class="mn-campo">Loja
      <select id="mn-loja" aria-label="Selecionar loja">
        ${D.lojas.map((l) => `<option value="${l.id}" ${l.id === estado.loja ? 'selected' : ''}>${l.nome}</option>`).join('')}
      </select></label>`;
  }
  function filtros({ periodo, comparacao, comSituacao = true }) {
    return `<form class="mn-filtros" data-filtros>
      ${comSituacao ? `<div class="mn-campo"><span>Situação de venda</span><div class="mn-chips" role="group" aria-label="Situação de venda">
        ${['Em andamento', 'Atendido', 'Verificado'].map((s) => `<button class="mn-chip" type="button" data-situacao="${s}" aria-pressed="${estado.situacoes.has(s)}">${s} ×</button>`).join('')}
      </div></div>` : '<div></div>'}
      <label class="mn-campo">Data<input name="periodo" value="${esc(periodo)}" aria-label="Período" /></label>
      ${comparacao ? `<label class="mn-campo">Data de comparação<input name="comparacao" value="${esc(comparacao)}" aria-label="Período de comparação" /></label>` : '<div></div>'}
      <button class="mn-btn mn-btn-primario" type="submit">Visualizar</button>
    </form>`;
  }
  function abasLojas() {
    return `<div class="mn-abas" role="tablist" aria-label="Lojas">
      ${D.lojas.map((l) => `<button class="mn-aba" role="tab" type="button" data-loja-aba="${l.id}" aria-selected="${l.id === estado.loja}">${l.nome}</button>`).join('')}
    </div>`;
  }
  function cardKpi(k) {
    const valor = k.formato === 'moeda' ? moeda(k.valor * fator()) : numero(k.valor * fator());
    const pct = Math.min(100, Math.abs(k.variacao) * 3 + 30);
    return `<article class="mn-card"><div class="mn-kpi-valor">${valor}</div>
      <div class="mn-kpi-rotulo">${esc(k.rotulo)}</div>
      <div class="mn-kpi-barra" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <div style="display:flex;justify-content:space-between;gap:10px">
        <span class="mn-var ${k.variacao >= 0 ? 'pos' : 'neg'}">${k.variacao >= 0 ? '▲' : '▼'} ${Math.abs(k.variacao)}%</span>
        <span class="mn-kpi-anterior">${esc(k.anterior)}</span></div></article>`;
  }
  function painelSituacao(itens) {
    const total = itens.reduce((s, i) => s + i.pedidos, 0) || 1;
    return `<section class="mn-card" aria-label="Situação dos pedidos"><h3>Situação</h3>
      ${itens.map((i) => `<div class="mn-situacao-item">
        <div class="mn-situacao-linha"><span>${esc(i.rotulo)} (${numero(i.pedidos * fator())}/${numero(total * fator())})</span><strong>${moeda(i.valor * fator())}</strong></div>
        <div class="mn-progresso"><i class="${i.classe}" style="width:${(i.pedidos / total) * 100}%"></i></div></div>`).join('')}
    </section>`;
  }
  function graficoLinhas(series, rotulos) {
    const w = 900, h = 300, pad = 44;
    const max = Math.max(...series.flatMap((s) => s.valores)) * 1.12;
    const x = (i, n) => pad + (i * (w - pad * 2)) / Math.max(1, n - 1);
    const y = (v) => h - pad - (v / max) * (h - pad * 2);
    const linhas = series.map((s) => {
      const pts = s.valores.map((v, i) => `${x(i, s.valores.length)},${y(v)}`).join(' ');
      const pontos = s.valores.map((v, i) => `<circle cx="${x(i, s.valores.length)}" cy="${y(v)}" r="4" fill="${s.cor}"><title>${esc(s.nome)}: ${moeda(v)}</title></circle>`).join('');
      return `<polyline points="${pts}" fill="none" stroke="${s.cor}" stroke-width="3" stroke-linejoin="round" ${s.tracejado ? 'stroke-dasharray="7 6"' : ''}/>${pontos}`;
    }).join('');
    const eixo = (rotulos || []).map((r, i, a) => `<text x="${x(i, a.length)}" y="${h - 14}" fill="#a79fd1" font-size="13" text-anchor="middle">${esc(r)}</text>`).join('');
    return `<div class="mn-legenda">${series.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div>
      <svg class="mn-grafico" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de linhas: ${series.map((s) => esc(s.nome)).join(', ')}">
      ${[0.25, 0.5, 0.75, 1].map((f) => `<line x1="${pad}" x2="${w - pad}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#2a2547"/><text x="4" y="${y(max * f) + 4}" fill="#a79fd1" font-size="12">${numero(max * f / 1000)}k</text>`).join('')}
      ${linhas}${eixo}</svg>`;
  }
  function graficoBarras(canais) {
    const w = 900, h = 320, pad = 50, max = Math.max(...canais.flatMap((c) => [c.hoje, c.ontem])) * 1.18;
    const grupo = (w - pad * 2) / canais.length, bw = Math.min(74, grupo / 3);
    const y = (v) => h - pad - (v / max) * (h - pad * 2);
    const barras = canais.map((c, i) => {
      const cx = pad + grupo * i + grupo / 2;
      return `<rect x="${cx - bw - 4}" y="${y(c.ontem)}" width="${bw}" height="${h - pad - y(c.ontem)}" rx="6" fill="#3b2f73"><title>${esc(c.nome)} ontem: ${moeda(c.ontem)}</title></rect>
        <rect x="${cx + 4}" y="${y(c.hoje)}" width="${bw}" height="${h - pad - y(c.hoje)}" rx="6" fill="#7c4dff"><title>${esc(c.nome)} hoje: ${moeda(c.hoje)}</title></rect>
        <text x="${cx}" y="${h - 16}" fill="#a79fd1" font-size="14" text-anchor="middle">${esc(c.nome)}</text>`;
    }).join('');
    return `<div class="mn-legenda"><span><i style="background:#3b2f73"></i>Período anterior</span><span><i style="background:#7c4dff"></i>Período atual</span></div>
      <svg class="mn-grafico" viewBox="0 0 ${w} ${h}" role="img" aria-label="Pedidos de venda por canal, hoje contra ontem">${barras}</svg>`;
  }
  function tabela(colunas, linhas) {
    return `<div class="mn-tabela-wrap"><table class="mn-tabela"><thead><tr>
      ${colunas.map((c) => `<th class="${c.num ? 'num' : ''}">${esc(c.titulo)}</th>`).join('')}</tr></thead>
      <tbody>${linhas.map((l) => `<tr>${l.map((cel, i) => `<td class="${colunas[i].num ? 'num' : ''}">${cel}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function exportBotoes(alvo) {
    return `<div class="mn-export" role="group" aria-label="Exportar ${alvo}">
      <button class="mn-btn" type="button" data-export="csv" data-alvo="${alvo}">CSV</button>
      <button class="mn-btn" type="button" data-export="excel" data-alvo="${alvo}">Excel</button>
      <button class="mn-btn" type="button" data-export="pdf" data-alvo="${alvo}">PDF</button></div>`;
  }
  function baixarCsv(nome, cabecalho, linhas) {
    const csv = '\uFEFF' + [cabecalho, ...linhas].map((l) => l.join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nome; a.click(); URL.revokeObjectURL(a.href);
  }

  // ---------- Views ----------
  function viewInicial() {
    const abas = [['visao-geral', 'Visão geral'], ['eventos', `Eventos<span class="mn-badge">${D.eventos.length}</span>`], ['conta', 'Conta digital']];
    const conteudo = estado.abaInicial === 'eventos'
      ? `<div class="mn-lista">${D.eventos.map((e) => `<div class="mn-lista-item"><strong>${esc(e.titulo)}</strong><span>${esc(e.quando)}</span></div>`).join('')}</div>`
      : estado.abaInicial === 'conta'
        ? `<div class="mn-novidades">${D.conta.map((c) => `<article class="mn-card"><h3>${esc(c.titulo)}</h3><p>${esc(c.texto)}</p></article>`).join('')}</div>`
        : `<div class="mn-grid mn-grid-kpi" style="grid-template-columns:repeat(2,1fr)">${D.mensal.kpis.slice(0, 2).map(cardKpi).join('')}</div>
           <h2 style="margin:26px 0 12px">Novidades no Precificador</h2>
           <div class="mn-novidades">${D.novidades.map((n) => `<article class="mn-card"><h3>${esc(n.titulo)}</h3><p>${esc(n.texto)}</p></article>`).join('')}</div>`;
    return `<div class="mn-inicial">
      <section aria-label="Perfil e atalhos">
        <div style="display:flex;gap:14px;align-items:center;margin-bottom:22px">
          <span class="mn-avatar" style="width:56px;height:56px;font-size:22px" aria-hidden="true">L</span>
          <div><strong style="font-size:20px">${esc(D.usuario.nome)}</strong><div style="color:var(--mn-muted)">${esc(D.usuario.detalhe)}</div></div>
        </div>
        <h2 style="font-size:16px">Atalhos favoritos <button class="mn-btn" type="button" id="mn-add-atalho" aria-label="Adicionar atalho" style="padding:2px 10px">+</button></h2>
        <div class="mn-atalhos" id="mn-atalhos">${D.atalhos.map((a) => `<button class="mn-atalho" type="button" data-atalho="${esc(a)}"><span>▸ ${esc(a)}</span><span aria-hidden="true">›</span></button>`).join('')}</div>
      </section>
      <section>
        <div class="mn-banners">${D.banners.map((b) => `<article class="mn-banner"><h3>${esc(b.titulo)}</h3><p>${esc(b.texto)}</p><a class="mn-btn mn-btn-primario" href="${b.href}">${esc(b.acao)}</a></article>`).join('')}</div>
        <div class="mn-abas" role="tablist" aria-label="Resumo">
          ${abas.map(([id, rotulo]) => `<button class="mn-aba" role="tab" type="button" data-aba-inicial="${id}" aria-selected="${estado.abaInicial === id}">${rotulo}</button>`).join('')}
        </div>${conteudo}
      </section></div>`;
  }

  function tituloPagina(nome, extra = '') {
    return `<div class="mn-titulo"><span class="mn-crumb">… ›</span><h1>${nome}</h1>${extra}
      <span class="mn-spacer"></span><button class="mn-btn" type="button" data-em-breve="Vídeo explicativo">▶ Como funciona</button></div>`;
  }

  function viewMensal() {
    const m = D.mensal;
    return `${tituloPagina('Dashboard Mensal', seletorLojas())}
      ${filtros(m)}${abasLojas()}
      <div class="mn-grid" style="grid-template-columns:1fr 1fr 1.2fr">
        <div class="mn-grid" style="grid-template-columns:1fr 1fr">${m.kpis.map(cardKpi).join('')}</div>
        <div></div>
        <section class="mn-card"><div style="display:flex;justify-content:space-between;align-items:center"><h3>◎ Metas em andamento</h3><a href="/meu-negocio/dashboard/metas">Todas as metas</a></div>
          ${D.metas.length ? D.metas.map((meta) => `<p><strong>${esc(meta.nome)}</strong><br><span style="color:var(--mn-muted)">${moeda(meta.atual)} de ${moeda(meta.objetivo)}</span></p>`).join('')
            : `<div class="mn-vazio"><div class="mn-vazio-icone" aria-hidden="true">▤+</div><p>Você ainda não possui metas em andamento.</p>
               <a class="mn-btn mn-btn-primario" href="/meu-negocio/dashboard/metas">+ Nova meta</a></div>`}
        </section>
      </div>
      <div class="mn-grid mn-grid-2" style="margin-top:16px">
        <section class="mn-card"><h3>Valor total de pedidos por dia</h3>
          ${graficoLinhas([
            { nome: 'Período anterior', cor: '#5b5486', valores: m.serieAnterior, tracejado: true },
            { nome: 'Período atual', cor: '#8b5cf6', valores: m.serieAtual },
          ], m.serieAtual.map((_, i) => `${String(i * 2 + 2).padStart(2, '0')} dez`))}
        </section>${painelSituacao(m.situacao)}
      </div>`;
  }

  function viewDiario() {
    const d = D.diario;
    return `${tituloPagina('Dashboard Diário')}
      ${filtros({ periodo: d.data, comparacao: d.comparacao })}${abasLojas()}
      <section class="mn-card"><h3>Pedidos de venda</h3>
        <div class="mn-kpi-valor">${moeda(d.total * fator())}</div>
        <p><span class="mn-var ${d.variacao >= 0 ? 'pos' : 'neg'}">${d.variacao >= 0 ? '▲' : '▼'} ${Math.abs(d.variacao)}%</span>
        <span style="color:var(--mn-muted)"> em relação ao dia anterior (demonstração)</span></p>
        ${graficoBarras(d.canais.map((c) => ({ ...c, hoje: c.hoje * fator(), ontem: c.ontem * fator() })))}
      </section>
      <div class="mn-grid" style="grid-template-columns:2fr 1fr;margin-top:16px">
        <div class="mn-grid" style="grid-template-columns:1fr 1fr">${d.kpis.map(cardKpi).join('')}</div>
        ${painelSituacao(d.situacao)}
      </div>`;
  }

  function viewPedidos() {
    const p = D.pedidos, r = p.resumo, maxValor = Math.max(...p.estados.map((e) => e.valor));
    return `${tituloPagina('Dashboard Pedidos de Venda', seletorLojas())}
      ${filtros({ periodo: p.periodo, comparacao: null })}${abasLojas()}
      <div class="mn-grid mn-grid-2">
        <section class="mn-card"><h3>⌖ Vendas por estado</h3>
          <div class="mn-mapa" role="img" aria-label="Grade ilustrativa de vendas por estado">
            ${p.estados.map((e) => `<div class="mn-uf" style="background:rgba(124,77,255,${0.12 + (e.valor / maxValor) * 0.55})" title="${e.uf}: ${moeda(e.valor * fator())}"><strong>${e.uf}</strong><span>${moeda(e.valor * fator())}</span></div>`).join('')}
          </div></section>
        <div class="mn-grid">
          <section class="mn-card mn-resumo" aria-label="Resumo do período">
            <div><span>Pedidos</span><strong>${numero(r.pedidos * fator())}</strong></div>
            <div><span>Quantidade</span><strong>${numero(r.quantidade * fator())}</strong></div>
            <div><span>Valor</span><strong>${moeda(r.valor * fator())}</strong></div>
            <div><span>Frete</span><strong>${moeda(r.frete * fator())}</strong></div>
            <div><span>Ticket médio</span><strong>${moeda(r.ticket)}</strong></div>
          </section>${painelSituacao(D.mensal.situacao)}
        </div>
      </div>
      <div class="mn-grid" style="grid-template-columns:1fr 1fr;margin-top:16px">
        <section class="mn-card"><h3>Vendas por estado</h3>${exportBotoes('estados')}
          ${tabela(
            [{ titulo: 'Estado' }, { titulo: 'Frete médio', num: 1 }, { titulo: 'Peças', num: 1 }, { titulo: 'Pedidos', num: 1 }, { titulo: 'Ticket médio', num: 1 }, { titulo: 'Valor', num: 1 }],
            p.estados.map((e) => [e.uf, moeda(e.freteMedio), numero(e.pecas * fator()), numero(e.pedidos * fator()), moeda(e.ticket), moeda(e.valor * fator())]))}
        </section>
        <section class="mn-card"><h3>Vendas por produto</h3>${exportBotoes('produtos')}
          ${tabela(
            [{ titulo: 'Código' }, { titulo: 'Descrição' }, { titulo: 'Quantidade', num: 1 }, { titulo: 'Custo', num: 1 }, { titulo: 'Valor', num: 1 }, { titulo: 'Margem bruta', num: 1 }],
            p.produtos.map((x) => [x.codigo, esc(x.descricao), numero(x.quantidade * fator()), moeda(x.custo), moeda(x.valor * fator()), `${x.margem.toLocaleString('pt-BR')}%`]))}
        </section>
      </div>`;
  }

  function viewVendasCanal() {
    return `${tituloPagina('Dashboard Vendas por Canal (24 meses)')}${abasLojas()}
      <section class="mn-card"><h3>Evolução por canal</h3>
        ${graficoLinhas(D.vendasCanal.series, D.vendasCanal.meses)}
        <p style="color:var(--mn-muted)">Valores fictícios de demonstração. Quando os canais forem conectados, esta tela lê as vendas reais por marketplace.</p>
      </section>`;
  }

  function viewMetas() {
    const lista = D.metas.filter((m) => (estado.abaMetas === 'andamento') === m.ativa);
    return `${tituloPagina('Dashboard Metas')}
      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
        <div class="mn-abas" role="tablist" aria-label="Metas" style="border:0;margin:0">
          <button class="mn-aba" role="tab" type="button" data-aba-metas="andamento" aria-selected="${estado.abaMetas === 'andamento'}">Metas em andamento</button>
          <button class="mn-aba" role="tab" type="button" data-aba-metas="inativas" aria-selected="${estado.abaMetas === 'inativas'}">Metas inativas</button>
        </div><span class="mn-spacer"></span>
        <button class="mn-btn mn-btn-primario" type="button" id="mn-nova-meta">+ Nova meta</button>
      </div>
      ${lista.length ? `<div class="mn-grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr));margin-top:18px">
          ${lista.map((m) => `<article class="mn-card"><h3>${esc(m.nome)}</h3>
            <div class="mn-kpi-valor">${moeda(m.atual)}</div><p style="color:var(--mn-muted)">de ${moeda(m.objetivo)} · até ${esc(m.prazo)}</p>
            <div class="mn-progresso"><i class="ok" style="width:${Math.min(100, (m.atual / m.objetivo) * 100)}%"></i></div></article>`).join('')}
        </div>`
        : `<div class="mn-vazio"><div class="mn-vazio-icone" aria-hidden="true">▤+</div>
            <h2>Você ainda não possui metas ${estado.abaMetas === 'andamento' ? 'cadastradas' : 'inativas'}</h2>
            <p>Crie uma para acompanhar seu objetivo de vendas.</p>
            <button class="mn-btn mn-btn-primario" type="button" id="mn-nova-meta-2">+ Nova meta</button></div>`}`;
  }

  const VIEWS = {
    '/meu-negocio': viewInicial,
    '/meu-negocio/dashboard/mensal': viewMensal,
    '/meu-negocio/dashboard/diario': viewDiario,
    '/meu-negocio/dashboard/pedidos-de-venda': viewPedidos,
    '/meu-negocio/dashboard/vendas-canal': viewVendasCanal,
    '/meu-negocio/dashboard/metas': viewMetas,
  };

  function render() {
    const view = VIEWS[rota] || viewInicial;
    app.innerHTML = `${topbar()}<div class="mn-layout">${sidebar()}<main class="mn-main" id="mn-main" tabindex="-1">${view()}</main></div>`;
    ligarEventos();
  }

  function modalMeta() {
    const fundo = document.createElement('div');
    fundo.className = 'mn-modal-fundo';
    fundo.innerHTML = `<div class="mn-modal" role="dialog" aria-modal="true" aria-labelledby="mn-meta-titulo">
      <h2 id="mn-meta-titulo">Nova meta de vendas</h2>
      <form id="mn-form-meta">
        <label class="mn-campo">Nome da meta<input name="nome" required placeholder="Ex.: Meta de janeiro" /></label>
        <label class="mn-campo">Objetivo (R$)<input name="objetivo" required type="number" min="1" step="0.01" placeholder="50000" /></label>
        <label class="mn-campo">Prazo<input name="prazo" required type="date" /></label>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="mn-btn" type="button" data-fechar>Cancelar</button>
          <button class="mn-btn mn-btn-primario" type="submit">Criar meta</button>
        </div></form></div>`;
    document.body.appendChild(fundo);
    fundo.querySelector('input').focus();
    fundo.addEventListener('click', (e) => { if (e.target === fundo || e.target.closest('[data-fechar]')) fundo.remove(); });
    fundo.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      D.metas.push({ nome: String(f.get('nome')), objetivo: Number(f.get('objetivo')), atual: 0, ativa: true,
        prazo: new Date(`${f.get('prazo')}T12:00:00`).toLocaleDateString('pt-BR') });
      fundo.remove(); estado.abaMetas = 'andamento'; render();
      toast('Meta criada (demonstração, ainda sem salvar no servidor).');
    });
  }

  function ligarEventos() {
    const btnCad = app.querySelector('#mn-cadastros-btn');
    const megaCad = app.querySelector('#mn-cadastros-mega');
    if (btnCad && megaCad) {
      btnCad.addEventListener('click', () => {
        megaCad.hidden = !megaCad.hidden;
        btnCad.setAttribute('aria-expanded', String(!megaCad.hidden));
      });
      document.addEventListener('click', (e) => {
        if (!megaCad.hidden && !e.target.closest('.cad-mega-wrap')) {
          megaCad.hidden = true; btnCad.setAttribute('aria-expanded', 'false');
        }
      });
    }
    app.querySelectorAll('[data-em-breve]').forEach((b) => b.addEventListener('click', () => emBreve(b.dataset.emBreve)));
    app.querySelectorAll('[data-grupo]').forEach((b) => b.addEventListener('click', () => {
      const itens = b.nextElementSibling, aberto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!aberto)); itens.hidden = aberto;
    }));
    const loja = app.querySelector('#mn-loja');
    if (loja) loja.addEventListener('change', () => { estado.loja = loja.value; render(); });
    app.querySelectorAll('[data-loja-aba]').forEach((b) => b.addEventListener('click', () => { estado.loja = b.dataset.lojaAba; render(); }));
    app.querySelectorAll('[data-situacao]').forEach((b) => b.addEventListener('click', () => {
      const s = b.dataset.situacao;
      estado.situacoes.has(s) ? estado.situacoes.delete(s) : estado.situacoes.add(s);
      b.setAttribute('aria-pressed', String(estado.situacoes.has(s)));
    }));
    const form = app.querySelector('[data-filtros]');
    if (form) form.addEventListener('submit', (e) => { e.preventDefault(); render(); toast('Filtro aplicado aos dados de demonstração.'); });
    app.querySelectorAll('[data-aba-inicial]').forEach((b) => b.addEventListener('click', () => { estado.abaInicial = b.dataset.abaInicial; render(); }));
    app.querySelectorAll('[data-aba-metas]').forEach((b) => b.addEventListener('click', () => { estado.abaMetas = b.dataset.abaMetas; render(); }));
    ['#mn-nova-meta', '#mn-nova-meta-2'].forEach((sel) => { const b = app.querySelector(sel); if (b) b.addEventListener('click', modalMeta); });
    app.querySelectorAll('[data-atalho]').forEach((b) => b.addEventListener('click', () => {
      const destinos = { 'Pedidos de venda': '/meu-negocio/dashboard/pedidos-de-venda', 'Precificação': '/', 'Central de Extensões': '/' };
      const href = destinos[b.dataset.atalho];
      if (href) location.href = href; else emBreve(b.dataset.atalho);
    }));
    const addAtalho = app.querySelector('#mn-add-atalho');
    if (addAtalho) addAtalho.addEventListener('click', () => {
      const extras = ['Dashboard mensal', 'Metas', 'Vendas por canal'];
      const novo = extras.find((x) => !D.atalhos.includes(x));
      if (!novo) return toast('Todos os atalhos de demonstração já foram adicionados.');
      D.atalhos.push(novo); render(); toast(`Atalho "${novo}" adicionado.`);
    });
    app.querySelectorAll('[data-export]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.export !== 'csv') return toast(`Exportação ${b.dataset.export === 'excel' ? 'Excel' : 'PDF'} entra com a API; o CSV já funciona.`);
      if (b.dataset.alvo === 'estados')
        baixarCsv('vendas-por-estado.csv', ['Estado', 'Frete médio', 'Peças', 'Pedidos', 'Ticket médio', 'Valor'],
          D.pedidos.estados.map((e) => [e.uf, e.freteMedio, Math.round(e.pecas * fator()), Math.round(e.pedidos * fator()), e.ticket, (e.valor * fator()).toFixed(2)]));
      else
        baixarCsv('vendas-por-produto.csv', ['Código', 'Descrição', 'Quantidade', 'Custo', 'Valor', 'Margem bruta %'],
          D.pedidos.produtos.map((x) => [x.codigo, x.descricao, Math.round(x.quantidade * fator()), x.custo, (x.valor * fator()).toFixed(2), x.margem]));
      toast('CSV de demonstração gerado.');
    }));
    const busca = app.querySelector('#mn-busca');
    if (busca) busca.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const q = busca.value.trim().toLowerCase();
      const alvo = Object.entries({ mensal: '/meu-negocio/dashboard/mensal', 'diário': '/meu-negocio/dashboard/diario', diario: '/meu-negocio/dashboard/diario',
        pedidos: '/meu-negocio/dashboard/pedidos-de-venda', canal: '/meu-negocio/dashboard/vendas-canal', metas: '/meu-negocio/dashboard/metas' })
        .find(([termo]) => q.includes(termo));
      if (alvo) location.href = alvo[1]; else toast('Nada encontrado na demonstração. Tente: mensal, diário, pedidos, canal ou metas.');
    });
  }

  render();
})();
