// Cadastros — shell, mega menu, componentes e views (dados mockados em cadastros-data.js).
(function () {
  const D = window.CADASTROS_DATA;
  const app = document.getElementById('cad-app');
  const rota = location.pathname.replace(/\/$/, '') || '/cadastros/produtos';
  const estado = { busca: '', aba: null, lojaCampanha: '', selecionados: new Set(), pagina: 1 };

  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const moeda = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const numero = (v) => Number(v).toLocaleString('pt-BR');

  function toast(msg) {
    const el = document.getElementById('cad-toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, 3200);
  }
  const emBreve = (nome) => toast(`${nome}: entra com a API de Cadastros. Na demonstração é só visual.`);

  // ---------- Shell ----------
  function megaMenu() {
    return `<div class="cad-mega" id="cad-mega" hidden role="menu" aria-label="Cadastros">
      ${D.menu.map((col) => `<div><h3>${esc(col.titulo)}</h3>
        ${col.itens.map(([nome, href]) => `<a href="${href}" role="menuitem" ${rota === href ? 'aria-current="page"' : ''}>${esc(nome)}</a>`).join('')}
      </div>`).join('')}
    </div>`;
  }
  function topbar() {
    return `<header class="mn-topbar">
      <a class="mn-brand" href="/"><span class="mn-brand-mark" aria-hidden="true">P</span> Precificador</a>
      <nav class="mn-vertentes" aria-label="Categorias do sistema">
        <a class="mn-vertente" href="/meu-negocio">Meu Negócio ▾</a>
        <span class="cad-mega-wrap">
          <button class="mn-vertente" type="button" id="cad-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-current="page">Cadastros ▾</button>
          ${megaMenu()}
        </span>
        ${['Vendas', 'Estoque', 'Financeiro'].map((n) => `<button class="mn-vertente" type="button" data-em-breve="${n}">${n} ▾<small>em breve</small></button>`).join('')}
      </nav>
      <label class="mn-busca"><span aria-hidden="true">⌕</span>
        <input id="cad-busca-global" type="search" placeholder="Pesquisar" aria-label="Pesquisar em Cadastros" /></label>
      <div class="mn-perfil"><span class="mn-avatar" aria-hidden="true">L</span><span>${esc(D.usuario.nome)}</span></div>
    </header>
    <p class="mn-demo">Ambiente de demonstração: todos os cadastros desta área são fictícios, para validar layout e fluxo.</p>`;
  }

  // ---------- Componentes reutilizáveis ----------
  function titulo(nome, seletor) {
    return `<div class="mn-titulo"><span class="mn-crumb">… ›</span><h1>${esc(nome)}</h1>
      ${seletor ? `<button class="cad-seletor" type="button" data-em-breve="Seleção de loja">${esc(seletor)} ▾</button>` : ''}
      <span class="mn-spacer"></span>
      <button class="mn-btn" type="button" data-em-breve="Vídeo explicativo">▶ Como funciona</button></div>`;
  }
  function badge(situacao) {
    const classe = { Ativo: 'ativo', Ativa: 'ativa', Inativo: 'inativo', Inativa: 'inativa',
      'Sem estoque': 'aviso', Pausada: 'aviso' }[situacao] || 'info';
    return `<span class="cad-badge ${classe}">${esc(situacao)}</span>`;
  }
  function toolbar({ placeholder, novo, importar = true, exportar = true,
    aplicado = 'Exibindo pela ordem de inclusão', buscaCurta = false }) {
    return `<div class="cad-toolbar">
      <label class="cad-busca${buscaCurta ? ' cad-busca-curta' : ''}"><input id="cad-busca" type="search" value="${esc(estado.busca)}"
        placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" /><span aria-hidden="true">⌕</span></label>
      ${importar ? '<button class="mn-btn" type="button" data-acao="importar">⇪ Importar</button>' : ''}
      ${exportar ? '<button class="mn-btn" type="button" data-acao="exportar">⇩ Exportar</button>' : ''}
      ${novo ? `<button class="mn-btn mn-btn-primario" type="button" data-acao="novo">+ ${esc(novo)}</button>` : ''}
    </div>
    <p class="cad-aplicado">${esc(aplicado)} <button type="button" data-acao="limpar" aria-label="Limpar filtros aplicados">× Limpar</button>
      <span id="cad-selecionados" aria-live="polite"></span></p>`;
  }
  function painelFiltros(campos) {
    if (!campos) return '';
    return `<aside class="cad-painel" aria-label="Filtros"><h3>▽ Filtrar</h3>
      <form class="cad-filtros" data-filtros>
        ${campos.map(([rotulo, opcoes]) => opcoes
          ? `<label class="mn-campo">${esc(rotulo)}
          <select aria-label="${esc(rotulo)}">${opcoes.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`
          : `<label class="mn-campo">${esc(rotulo)}
          <input type="text" aria-label="${esc(rotulo)}" /></label>`).join('')}
        <button class="mn-btn mn-btn-primario" type="submit">Filtrar</button>
      </form></aside>`;
  }
  function painelAcoes(grupos, info) {
    if (!grupos && !info) return '';
    return `<aside class="cad-painel" aria-label="Ações e informações"><div class="cad-acoes">
      ${(grupos || []).map((g) => `${g.titulo ? `<p class="cad-grupo">${esc(g.titulo)}</p>` : ''}
        ${g.itens.map((item) => `<button class="cad-acao" type="button" data-acao-item="${esc(item)}"><span aria-hidden="true">▸</span>${esc(item)}</button>`).join('')}`).join('')}
      </div>
      ${info ? `<div class="cad-info"><h3>Informações</h3><span>${esc(info[0])}</span><strong>${esc(info[1])}</strong></div>` : ''}
    </aside>`;
  }
  function tabelaCadastro(colunas, linhas, chave) {
    if (!linhas.length) return `<div class="cad-vazio"><div class="cad-vazio-icone" aria-hidden="true">▤+</div>
      <h2>Nenhum registro encontrado</h2><p>Ajuste a busca ou inclua o primeiro cadastro.</p></div>`;
    return `<div class="cad-tabela-wrap"><table class="cad-tabela"><thead><tr>
      <th><input type="checkbox" data-selecionar-todos aria-label="Selecionar todos" /></th>
      ${colunas.map((c) => `<th class="${c.num ? 'num' : ''}">${esc(c.titulo)}</th>`).join('')}<th aria-label="Ações"></th>
      </tr></thead><tbody>
      ${linhas.map((l, i) => `<tr>
        <td><input type="checkbox" data-selecionar="${esc(l[chave] ?? i)}" aria-label="Selecionar ${esc(l[chave] ?? i)}"
          ${estado.selecionados.has(String(l[chave] ?? i)) ? 'checked' : ''} /></td>
        ${colunas.map((c) => `<td class="${c.num ? 'num' : ''}">${c.render(l)}</td>`).join('')}
        <td><button class="cad-menu-linha" type="button" data-acao-item="Ações do registro" aria-label="Ações do registro">⋮</button></td>
      </tr>`).join('')}
      </tbody></table></div>${paginacao(linhas.length)}`;
  }
  function paginacao(total) {
    return `<nav class="cad-paginacao" aria-label="Paginação">
      <span>1 – ${total} de ${total}</span>
      <button type="button" disabled>Primeira</button><button type="button" disabled>Anterior</button>
      <strong aria-current="page">1</strong>
      <button type="button" disabled>Próxima</button><button type="button" disabled>Última</button>
      <label>Por página <select aria-label="Registros por página"><option>25</option><option>50</option><option>100</option></select></label>
    </nav>`;
  }
  function abas(itens, atual) {
    return `<div class="mn-abas" role="tablist">${itens.map(([id, rotulo]) =>
      `<button class="mn-aba" role="tab" type="button" data-aba="${id}" aria-selected="${atual === id}">${esc(rotulo)}</button>`).join('')}</div>`;
  }
  function vazio(tituloVazio, texto, botao) {
    return `<div class="cad-vazio"><div class="cad-vazio-icone" aria-hidden="true">▤+</div>
      <h2>${esc(tituloVazio)}</h2><p>${esc(texto)}</p>
      ${botao ? `<button class="mn-btn mn-btn-primario" type="button" data-acao="novo">+ ${esc(botao)}</button>` : ''}</div>`;
  }
  const filtrar = (itens, campos) => {
    const q = estado.busca.trim().toLowerCase();
    if (!q) return itens;
    return itens.filter((i) => campos.some((c) => String(i[c] ?? '').toLowerCase().includes(q)));
  };
  const layout = (filtros, conteudo, acoes) => {
    const classe = filtros && acoes ? '' : filtros ? 'sem-acoes' : acoes ? 'sem-filtros' : 'so-conteudo';
    return `<div class="cad-layout ${classe}">${filtros || ''}<section>${conteudo}</section>${acoes || ''}</div>`;
  };

  // ---------- Views ----------
  function viewProdutos() {
    const itens = filtrar(D.produtos, ['codigo', 'descricao', 'categoria', 'situacao']);
    const conteudo = `${toolbar({ placeholder: 'Pesquisar por código, descrição ou GTIN', novo: 'Incluir cadastro',
      aplicado: 'Situação: Últimos incluídos' })}
      <div class="cad-aviso"><span aria-hidden="true">ⓘ</span><div>
        <strong>Precificação ligada ao cadastro</strong>
        <p>Quando a API entrar, preço e custo daqui alimentam o cálculo de margem por canal.</p></div></div>
      ${tabelaCadastro([
        { titulo: 'Imagem', render: () => '<span class="cad-thumb" aria-hidden="true">▦</span>' },
        { titulo: 'Descrição', render: (p) => `${esc(p.descricao)}<span class="cad-sub">${esc(p.categoria)}</span>` },
        { titulo: 'Código', render: (p) => esc(p.codigo) },
        { titulo: 'Unidade', render: (p) => esc(p.unidade) },
        { titulo: 'Preço', num: 1, render: (p) => moeda(p.preco) },
        { titulo: 'Estoque', num: 1, render: (p) => numero(p.estoque) },
        { titulo: 'Situação', render: (p) => badge(p.situacao) },
      ], itens, 'codigo')}`;
    return titulo('Produtos', 'Todas as lojas') + layout(
      painelFiltros([
        ['Situação', ['Últimos incluídos', 'Ativos', 'Inativos', 'Sem estoque']],
        ['Estoque', ['Selecione uma opção', 'Com estoque', 'Sem estoque']],
        ['Imagens', ['Selecione uma opção', 'Com imagem', 'Sem imagem']],
        ['Lote', null],
        ['Tags', ['Todos', 'Exemplo', 'Promoção']],
        ['Categoria', ['Todas', 'Categoria exemplo A', 'Categoria exemplo B', 'Categoria exemplo C']],
        ['NCM', ['Selecione uma opção', 'Sem NCM', 'Com NCM']],
        ['Classificação', ['Todas', 'Produto', 'Serviço']],
        ['Tipo', ['Todos', 'Simples', 'Kit', 'Variação']],
        ['Lojas virtuais', ['Todos', 'Canal A', 'Canal B']],
        ['Marca', null],
        ['Fornecedor', null],
        ['Cód. fornecedor', null],
      ]),
      conteudo,
      painelAcoes([
        { itens: ['Exportar produtos multiloja', 'Sincronizar estoque com a loja', 'Sincronizar preços com a loja',
          'Incluir categorias para selecionados', 'Imprimir etiquetas selecionadas'] },
        { titulo: 'Mais ações', itens: ['Exportar dados para planilha', 'Exportar estrutura para planilha',
          'Incluir tags para selecionados', 'Reajuste e sincronização de preços'] },
      ], ['Quantidade de produtos (exemplo)', String(D.produtos.length)]));
  }

  function viewContatos() {
    const itens = filtrar(D.contatos, ['codigo', 'nome', 'tipo', 'cidade', 'situacao']);
    const conteudo = `${toolbar({ placeholder: 'Pesquisar por nome, fantasia, e-mail, CPF ou CNPJ', novo: 'Incluir cadastro' })}
      ${tabelaCadastro([
        { titulo: 'Código', render: (c) => esc(c.codigo) },
        { titulo: 'Nome', render: (c) => `${esc(c.nome)}<span class="cad-sub">${esc(c.tipo)}</span>` },
        { titulo: 'CPF/CNPJ', render: (c) => esc(c.documento) },
        { titulo: 'Cidade', render: (c) => esc(c.cidade) },
        { titulo: 'Telefone', render: (c) => esc(c.telefone) },
        { titulo: 'Situação', render: (c) => badge(c.situacao) },
      ], itens, 'codigo')}`;
    return titulo('Clientes e Fornecedores', 'Todos') + layout(null, conteudo,
      painelAcoes([
        { itens: ['Exportar para a planilha', 'Imprimir etiquetas', 'Vincular a vendedor'] },
        { titulo: 'Mais ações', itens: ['Imprimir contatos agrupados', 'Aniversariantes'] },
      ], ['Quantidade de contatos (exemplo)', String(D.contatos.length)]));
  }

  function viewVendedores() {
    const conteudo = `${toolbar({ placeholder: 'Pesquisar', novo: null, importar: false, exportar: false, buscaCurta: true })}
      ${D.vendedores.length
        ? tabelaCadastro([
            { titulo: 'Nome', render: (v) => esc(v.nome) },
            { titulo: 'E-mail', render: (v) => esc(v.email) },
            { titulo: 'Comissão', num: 1, render: (v) => `${numero(v.comissao)}%` },
            { titulo: 'Situação', render: (v) => badge(v.situacao) },
          ], filtrar(D.vendedores, ['nome', 'email']), 'nome')
        : vazio('Nenhum item registrado', 'Ainda não existem vendedores cadastrados. Comece incluindo o primeiro.', 'Incluir um vendedor')}`;
    return titulo('Vendedores', 'Todas as lojas') + layout(null, conteudo,
      painelAcoes([{ itens: ['Enviar e-mail'] }], ['Quantidade de vendedores', String(D.vendedores.length)]));
  }

  function viewContasFinanceiras() {
    const itens = filtrar(D.contasFinanceiras, ['instituicao', 'descricao', 'tipo', 'tipoConta', 'situacao']);
    const conteudo = `${toolbar({ placeholder: 'Pesquisar', novo: 'Incluir conta financeira' })}
      ${tabelaCadastro([
        { titulo: 'Instituição', render: (c) => esc(c.instituicao) },
        { titulo: 'Descrição', render: (c) => esc(c.descricao) },
        { titulo: 'Tipo', render: (c) => esc(c.tipo) },
        { titulo: 'Situação', render: (c) => badge(c.situacao) },
        { titulo: 'Emissão de boleto', render: (c) => esc(c.boleto) },
        { titulo: 'Tipo de conta', render: (c) => esc(c.tipoConta) },
      ], itens, 'descricao')}`;
    return titulo('Contas Financeiras') + layout(
      painelFiltros([['Situação', ['Ativo', 'Inativo', 'Todos']], ['Tipo de conta', ['Todos', 'Caixa', 'Corrente', 'Digital', 'Poupança']]]),
      conteudo,
      painelAcoes(null, ['Quantidade de contas (exemplo)', String(D.contasFinanceiras.length)]));
  }

  function viewCategoriasFinanceiras() {
    const aba = estado.aba || 'receitas';
    const itens = filtrar(D.categoriasFinanceiras[aba], ['nome']);
    const conteudo = `<div class="cad-toolbar">
        <label class="cad-busca"><input id="cad-busca" type="search" value="${esc(estado.busca)}"
          placeholder="Pesquise por nome da categoria" aria-label="Pesquise por nome da categoria" /><span aria-hidden="true">⌕</span></label>
        <button class="mn-btn" type="button" data-acao-item="Categorização para DRE">🏷 Categorização para DRE</button>
        <button class="mn-btn" type="button" data-acao-item="Mover categorias">⇅ Mover categorias</button>
        <button class="mn-btn" type="button" data-acao="importar">Importar categorias</button>
        <button class="mn-btn" type="button" data-acao="exportar">Exportar</button>
        <button class="mn-btn mn-btn-primario" type="button" data-acao="novo">+ Incluir categoria de ${aba}</button>
      </div>
      ${abas([['receitas', 'Receitas'], ['despesas', 'Despesas']], aba)}
      <div class="cad-arvore">${itens.map((c) => `<div class="cad-arvore-item ${c.grupo ? 'grupo' : ''}">
        <input type="checkbox" data-selecionar="${esc(c.nome)}" aria-label="Selecionar ${esc(c.nome)}" />
        <span class="${c.nivel ? 'cad-nivel-1' : ''}">${esc(c.nome)}</span>
        <span class="mn-spacer"></span>
        <button class="cad-menu-linha" type="button" data-acao-item="Ações da categoria" aria-label="Ações da categoria">⋮</button>
      </div>`).join('') || '<div class="cad-vazio"><h2>Nenhuma categoria encontrada</h2></div>'}</div>
      ${paginacao(itens.length)}`;
    return titulo('Categorias Financeiras') + layout(null, conteudo, null);
  }

  function viewFormasPagamento() {
    const aba = estado.aba || 'formas';
    const corpo = aba === 'maquinas'
      ? tabelaCadastro([
          { titulo: 'Descrição', render: (m) => esc(m.descricao) },
          { titulo: 'Operadora', render: (m) => esc(m.operadora) },
          { titulo: 'Conta financeira', render: (m) => esc(m.conta) },
          { titulo: 'Taxa', num: 1, render: (m) => esc(m.taxa) },
          { titulo: 'Situação', render: (m) => badge(m.situacao) },
        ], filtrar(D.maquinasPos, ['descricao', 'operadora']), 'descricao')
      : tabelaCadastro([
          { titulo: 'Descrição', render: (f) => esc(f.descricao) },
          { titulo: 'Tipo de pagamento', render: (f) => esc(f.tipo) },
          { titulo: 'Destino', render: (f) => esc(f.destino) },
          { titulo: 'Conta financeira', render: (f) => esc(f.conta) },
          { titulo: 'Aplicável a', render: (f) => esc(f.aplicavel) },
          { titulo: 'Situação', render: (f) => badge(f.situacao) },
        ], filtrar(D.formasPagamento, ['descricao', 'tipo', 'situacao']), 'descricao');
    const conteudo = `${toolbar({ placeholder: 'Pesquisar', novo: 'Incluir forma' })}
      ${abas([['formas', 'Formas de Pagamento'], ['maquinas', 'Máquinas POS']], aba)}${corpo}`;
    return titulo('Formas de Pagamento') + layout(null, conteudo,
      painelAcoes(null, ['Quantidade de formas (exemplo)', String(D.formasPagamento.length)]));
  }

  function viewCampanhas() {
    const selecionada = estado.lojaCampanha;
    const canal = selecionada === 'canal-a' ? 'Canal A' : 'Canal B';
    const itens = D.campanhas.itens.filter((c) => c.canal === canal);
    const conteudo = `<div class="cad-aviso"><span aria-hidden="true">ⓘ</span><div>
        <strong>Gestão de campanhas</strong>
        <p>Crie e acompanhe o desempenho das campanhas das suas lojas conectadas.</p></div></div>
      <section class="cad-campanha-card">
        <p>Escolha uma integração e a loja para visualizar suas campanhas:</p>
        <label class="mn-campo">Loja
          <select id="cad-loja-campanha" aria-label="Selecionar loja da campanha">
            ${D.campanhas.lojas.map((l) => `<option value="${l.id}" ${l.id === selecionada ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}
          </select></label>
      </section>
      ${selecionada
        ? `${toolbar({ placeholder: 'Pesquisar campanha', novo: 'Nova campanha' })}
           ${tabelaCadastro([
             { titulo: 'Campanha', render: (c) => esc(c.nome) },
             { titulo: 'Canal', render: (c) => esc(c.canal) },
             { titulo: 'Investimento', num: 1, render: (c) => moeda(c.investimento) },
             { titulo: 'Cliques', num: 1, render: (c) => numero(c.cliques) },
             { titulo: 'Vendas', num: 1, render: (c) => numero(c.vendas) },
             { titulo: 'Retorno', num: 1, render: (c) => `${c.retorno.toLocaleString('pt-BR')}x` },
             { titulo: 'Situação', render: (c) => badge(c.situacao) },
           ], filtrar(itens, ['nome', 'canal', 'situacao']), 'nome')}`
        : vazio('Nenhuma loja selecionada', 'Selecione uma loja no campo acima para ver as campanhas.', null)}`;
    return titulo('Gestão de Campanhas') + layout(null, conteudo, null);
  }

  function viewCategoriasProdutos() {
    const itens = filtrar(D.categoriasProdutos, ['nome', 'pai']);
    const conteudo = `${toolbar({ placeholder: 'Pesquisar por descrição', novo: 'Incluir categoria' })}
      ${tabelaCadastro([
        { titulo: 'Nome da categoria', render: (c) => `${c.nivel ? '└ ' : ''}${esc(c.nome)}` },
        { titulo: 'Categoria pai', render: (c) => esc(c.pai) },
        { titulo: 'Multiloja', render: (c) => esc(c.multiloja) },
      ], itens, 'nome')}`;
    return titulo('Categorias de produtos', 'Todas as lojas') + layout(null, conteudo,
      painelAcoes([{ itens: ['Vincular categorias multiloja', 'Exportar categorias', 'Clonar categoria'] }],
        ['Quantidade de categorias (exemplo)', String(D.categoriasProdutos.length)]));
  }

  function viewListasPrecos() {
    const aba = estado.aba || 'todas';
    const conteudo = `${toolbar({ placeholder: 'Nome da lista', novo: null })}
      ${abas([['todas', 'Todas as listas'], ['taxas', 'Taxas'], ['periodo', 'Por período'], ['customizada', 'Customizada']], aba)}
      ${D.listasPrecos.length
        ? tabelaCadastro([
            { titulo: 'Nome', render: (l) => esc(l.nome) },
            { titulo: 'Tipo', render: (l) => esc(l.tipo) },
            { titulo: 'Ajuste', num: 1, render: (l) => `${numero(l.ajuste)}%` },
            { titulo: 'Situação', render: (l) => badge(l.situacao) },
          ], filtrar(D.listasPrecos, ['nome', 'tipo']), 'nome')
        : vazio('Nenhuma lista registrada', 'Crie uma lista para aplicar regras de preço por canal ou período.', 'Incluir lista')}`;
    return titulo('Lista de preços') + layout(null, conteudo,
      painelAcoes([{ itens: ['Exportar dados para planilha'] }], ['Quantidade de registros', String(D.listasPrecos.length)]));
  }

  function viewRelatorioVendas() {
    const itens = filtrar(D.relatorioVendas, ['produto']);
    const linhas = itens.map((r) => ({ ...r, valor: r.quantidade * r.unitario,
      total: r.quantidade * r.unitario - r.desconto + r.frete + r.despesas - r.imposto }));
    const soma = (campo) => linhas.reduce((s, r) => s + r[campo], 0);
    const conteudo = `<div class="cad-aviso"><span aria-hidden="true">▤</span><div>
        <strong>Dicionário de dados: entenda cada coluna</strong>
        <p>Veja o significado, a fórmula e as regras de cada coluna do relatório.</p></div>
        <span class="mn-spacer"></span>
        <button class="mn-btn" type="button" data-acao-item="Dicionário de dados">Abrir dicionário</button></div>
      <form class="cad-rel-filtros" data-filtros>
        <label class="mn-campo">Data a considerar
          <select aria-label="Data a considerar"><option>Data do pedido</option><option>Data de faturamento</option></select></label>
        <label class="mn-campo">Período<input value="01/12/2026 a 31/12/2026" aria-label="Período" /></label>
        <label class="mn-campo">Situação dos pedidos
          <select aria-label="Situação dos pedidos"><option>Todas</option><option>Atendidos</option><option>Em andamento</option></select></label>
        <button class="mn-btn mn-btn-primario" type="submit">Aplicar filtros</button>
      </form>
      <div class="cad-toolbar">
        <label class="cad-busca"><input id="cad-busca" type="search" value="${esc(estado.busca)}"
          placeholder="Pesquisar produto" aria-label="Pesquisar produto" /><span aria-hidden="true">⌕</span></label>
        <button class="mn-btn" type="button" data-acao-item="Salvar visão">Salvar visão</button>
        <button class="mn-btn" type="button" data-acao-item="Carregar visão">Carregar visão</button>
        <button class="mn-btn" type="button" data-acao="exportar">⇩ Exportar</button>
        <button class="mn-btn" type="button" data-acao-item="Imprimir">Imprimir</button>
      </div>
      ${tabelaCadastro([
        { titulo: 'Produto', render: (r) => esc(r.produto) },
        { titulo: 'Quantidade', num: 1, render: (r) => numero(r.quantidade) },
        { titulo: 'Valor unit.', num: 1, render: (r) => moeda(r.unitario) },
        { titulo: 'Valor', num: 1, render: (r) => moeda(r.valor) },
        { titulo: 'Desconto', num: 1, render: (r) => moeda(r.desconto) },
        { titulo: 'Frete', num: 1, render: (r) => moeda(r.frete) },
        { titulo: 'Outras despesas', num: 1, render: (r) => moeda(r.despesas) },
        { titulo: 'Imposto', num: 1, render: (r) => moeda(r.imposto) },
        { titulo: 'Total da venda', num: 1, render: (r) => `<strong>${moeda(r.total)}</strong>` },
      ], linhas, 'produto')}
      <section class="cad-rel-resumo" aria-label="Totais do relatório">
        <div><span>Soma quantidade</span><strong>${numero(soma('quantidade'))}</strong></div>
        <div><span>Soma valor</span><strong>${moeda(soma('valor'))}</strong></div>
        <div><span>Soma desconto</span><strong>${moeda(soma('desconto'))}</strong></div>
        <div><span>Soma frete</span><strong>${moeda(soma('frete'))}</strong></div>
        <div><span>Soma total da venda</span><strong>${moeda(soma('total'))}</strong></div>
      </section>`;
    return titulo('Relatório de vendas') + layout(null, conteudo, null);
  }

  const VIEWS = {
    '/cadastros/produtos': viewProdutos,
    '/cadastros/clientes-fornecedores': viewContatos,
    '/cadastros/vendedores': viewVendedores,
    '/cadastros/contas-financeiras': viewContasFinanceiras,
    '/cadastros/categorias-financeiras': viewCategoriasFinanceiras,
    '/cadastros/formas-pagamento': viewFormasPagamento,
    '/cadastros/campanhas-ads': viewCampanhas,
    '/cadastros/categorias-produtos': viewCategoriasProdutos,
    '/cadastros/listas-precos': viewListasPrecos,
    '/cadastros/relatorio-vendas': viewRelatorioVendas,
  };

  // ---------- Novo registro (modal genérico, em memória) ----------
  const NOVOS = {
    '/cadastros/produtos': { titulo: 'Incluir produto', campos: [['descricao', 'Descrição'], ['codigo', 'Código'], ['preco', 'Preço (R$)', 'number']],
      criar: (f) => D.produtos.unshift({ codigo: f.codigo || `EX-${1000 + D.produtos.length + 1}`, descricao: f.descricao,
        unidade: 'UN', preco: Number(f.preco) || 0, estoque: 0, situacao: 'Ativo', categoria: 'Sem categoria' }) },
    '/cadastros/clientes-fornecedores': { titulo: 'Incluir cadastro', campos: [['nome', 'Nome'], ['tipo', 'Tipo (Cliente/Fornecedor)'], ['cidade', 'Cidade/UF']],
      criar: (f) => D.contatos.unshift({ codigo: `C-${String(D.contatos.length + 1).padStart(3, '0')}`, nome: f.nome,
        tipo: f.tipo || 'Cliente', documento: '000.000.000-00', cidade: f.cidade || '—', telefone: '—', situacao: 'Ativo' }) },
    '/cadastros/vendedores': { titulo: 'Incluir vendedor', campos: [['nome', 'Nome'], ['email', 'E-mail', 'email'], ['comissao', 'Comissão (%)', 'number']],
      criar: (f) => D.vendedores.unshift({ nome: f.nome, email: f.email || '—', comissao: Number(f.comissao) || 0, situacao: 'Ativo' }) },
    '/cadastros/contas-financeiras': { titulo: 'Incluir conta financeira', campos: [['instituicao', 'Instituição'], ['descricao', 'Descrição'], ['tipoConta', 'Tipo de conta']],
      criar: (f) => D.contasFinanceiras.unshift({ instituicao: f.instituicao, descricao: f.descricao, tipo: 'Manual',
        situacao: 'Ativo', boleto: 'Sem integração', tipoConta: f.tipoConta || 'Corrente' }) },
    '/cadastros/categorias-financeiras': { titulo: 'Incluir categoria', campos: [['nome', 'Nome da categoria']],
      criar: (f) => D.categoriasFinanceiras[estado.aba || 'receitas'].push({ nome: f.nome, nivel: 1 }) },
    '/cadastros/formas-pagamento': { titulo: 'Incluir forma de pagamento', campos: [['descricao', 'Descrição'], ['tipo', 'Tipo de pagamento']],
      criar: (f) => D.formasPagamento.unshift({ descricao: f.descricao, tipo: f.tipo || '—', destino: 'Conta a receber/pagar',
        conta: '—', aplicavel: 'Vendas e compras', situacao: 'Ativa' }) },
    '/cadastros/campanhas-ads': { titulo: 'Nova campanha', campos: [['nome', 'Nome da campanha'], ['investimento', 'Investimento (R$)', 'number']],
      criar: (f) => D.campanhas.itens.unshift({ nome: f.nome, canal: estado.lojaCampanha === 'canal-b' ? 'Canal B' : 'Canal A',
        investimento: Number(f.investimento) || 0, cliques: 0, vendas: 0, retorno: 0, situacao: 'Ativa' }) },
    '/cadastros/categorias-produtos': { titulo: 'Incluir categoria', campos: [['nome', 'Nome da categoria'], ['pai', 'Categoria pai']],
      criar: (f) => D.categoriasProdutos.push({ nome: f.nome, pai: f.pai || '—', multiloja: 'Não', nivel: f.pai ? 1 : 0 }) },
    '/cadastros/listas-precos': { titulo: 'Incluir lista de preços', campos: [['nome', 'Nome da lista'], ['tipo', 'Tipo'], ['ajuste', 'Ajuste (%)', 'number']],
      criar: (f) => D.listasPrecos.unshift({ nome: f.nome, tipo: f.tipo || 'Customizada', ajuste: Number(f.ajuste) || 0, situacao: 'Ativa' }) },
  };
  function modalNovo() {
    const cfg = NOVOS[rota];
    if (!cfg) return emBreve('Novo registro');
    const fundo = document.createElement('div');
    fundo.className = 'mn-modal-fundo';
    fundo.innerHTML = `<div class="mn-modal" role="dialog" aria-modal="true" aria-labelledby="cad-modal-titulo">
      <h2 id="cad-modal-titulo">${esc(cfg.titulo)}</h2>
      <form id="cad-form-novo">
        ${cfg.campos.map(([nome, rotulo, tipo], i) => `<label class="mn-campo">${esc(rotulo)}
          <input name="${nome}" type="${tipo || 'text'}" ${i === 0 ? 'required' : ''} ${tipo === 'number' ? 'step="0.01" min="0"' : ''} /></label>`).join('')}
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="mn-btn" type="button" data-fechar>Cancelar</button>
          <button class="mn-btn mn-btn-primario" type="submit">Salvar</button>
        </div></form></div>`;
    document.body.appendChild(fundo);
    fundo.querySelector('input').focus();
    fundo.addEventListener('click', (e) => { if (e.target === fundo || e.target.closest('[data-fechar]')) fundo.remove(); });
    fundo.addEventListener('keydown', (e) => { if (e.key === 'Escape') fundo.remove(); });
    fundo.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      cfg.criar(Object.fromEntries(new FormData(e.target).entries()));
      fundo.remove(); render();
      toast('Registro criado na demonstração (ainda sem salvar no servidor).');
    });
  }

  function baixarCsv(nome, linhas) {
    const csv = '\uFEFF' + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nome; a.click(); URL.revokeObjectURL(a.href);
  }
  function exportarCsv() {
    const tabelas = {
      '/cadastros/produtos': ['produtos.csv', [['Código', 'Descrição', 'Unidade', 'Preço', 'Estoque', 'Situação'],
        ...D.produtos.map((p) => [p.codigo, p.descricao, p.unidade, p.preco, p.estoque, p.situacao])]],
      '/cadastros/clientes-fornecedores': ['clientes-fornecedores.csv', [['Código', 'Nome', 'Tipo', 'Cidade', 'Situação'],
        ...D.contatos.map((c) => [c.codigo, c.nome, c.tipo, c.cidade, c.situacao])]],
      '/cadastros/relatorio-vendas': ['relatorio-vendas.csv', [['Produto', 'Quantidade', 'Valor unit.', 'Desconto', 'Frete', 'Total'],
        ...D.relatorioVendas.map((r) => [r.produto, r.quantidade, r.unitario, r.desconto, r.frete,
          (r.quantidade * r.unitario - r.desconto + r.frete + r.despesas - r.imposto).toFixed(2)])]],
    };
    const alvo = tabelas[rota];
    if (!alvo) return emBreve('Exportação desta tela');
    baixarCsv(alvo[0], alvo[1]);
    toast('CSV de demonstração gerado.');
  }

  // ---------- Render e eventos ----------
  function render(manterBusca) {
    const view = VIEWS[rota] || viewProdutos;
    app.innerHTML = `${topbar()}<main class="mn-main" id="cad-main" tabindex="-1" style="max-width:1560px;margin:0 auto">${view()}</main>`;
    ligarEventos();
    if (manterBusca) {
      const busca = app.querySelector('#cad-busca');
      if (busca) { busca.focus(); busca.setSelectionRange(busca.value.length, busca.value.length); }
    }
  }
  function ligarEventos() {
    const btnMenu = app.querySelector('#cad-menu-btn');
    const mega = app.querySelector('#cad-mega');
    btnMenu.addEventListener('click', () => {
      const abrir = mega.hidden;
      mega.hidden = !abrir;
      btnMenu.setAttribute('aria-expanded', String(abrir));
    });
    document.addEventListener('click', (e) => {
      if (!mega.hidden && !e.target.closest('.cad-mega-wrap')) {
        mega.hidden = true; btnMenu.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mega.hidden) { mega.hidden = true; btnMenu.setAttribute('aria-expanded', 'false'); btnMenu.focus(); }
    });
    app.querySelectorAll('[data-em-breve]').forEach((b) => b.addEventListener('click', () => emBreve(b.dataset.emBreve)));
    app.querySelectorAll('[data-acao-item]').forEach((b) => b.addEventListener('click', () => emBreve(b.dataset.acaoItem)));
    app.querySelectorAll('[data-acao]').forEach((b) => b.addEventListener('click', () => {
      const acao = b.dataset.acao;
      if (acao === 'novo') modalNovo();
      else if (acao === 'exportar') exportarCsv();
      else if (acao === 'limpar') { estado.busca = ''; estado.selecionados.clear(); render(); }
      else emBreve('Importação por planilha');
    }));
    const busca = app.querySelector('#cad-busca');
    if (busca) busca.addEventListener('input', () => { estado.busca = busca.value; render(true); });
    const global = app.querySelector('#cad-busca-global');
    global.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const q = global.value.trim().toLowerCase();
      const alvo = D.menu.flatMap((c) => c.itens).find(([nome]) => nome.toLowerCase().includes(q));
      if (alvo && q) location.href = alvo[1];
      else toast('Nada encontrado. Tente: produtos, vendedores, contas, campanhas ou relatório.');
    });
    app.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => { estado.aba = b.dataset.aba; render(); }));
    app.querySelectorAll('[data-filtros]').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); render(); toast('Filtro aplicado aos dados de demonstração.');
    }));
    const loja = app.querySelector('#cad-loja-campanha');
    if (loja) loja.addEventListener('change', () => { estado.lojaCampanha = loja.value; render(); });
    const atualizarSelecionados = () => {
      const el = app.querySelector('#cad-selecionados');
      if (el) el.textContent = estado.selecionados.size ? ` · ${estado.selecionados.size} selecionado(s)` : '';
    };
    app.querySelectorAll('[data-selecionar]').forEach((c) => c.addEventListener('change', () => {
      c.checked ? estado.selecionados.add(c.dataset.selecionar) : estado.selecionados.delete(c.dataset.selecionar);
      atualizarSelecionados();
    }));
    const todos = app.querySelector('[data-selecionar-todos]');
    if (todos) todos.addEventListener('change', () => {
      app.querySelectorAll('[data-selecionar]').forEach((c) => {
        c.checked = todos.checked;
        todos.checked ? estado.selecionados.add(c.dataset.selecionar) : estado.selecionados.delete(c.dataset.selecionar);
      });
      atualizarSelecionados();
    });
    atualizarSelecionados();
  }

  render();
})();
