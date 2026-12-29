// Dados de demonstração do Meu Negócio (100% fictícios).
// Preparado para trocar por chamadas à API: cada view consome só este objeto.
window.MEU_NEGOCIO_DATA = {
  demo: true,
  usuario: { nome: 'Loja Exemplo', detalhe: 'Conta de demonstração' },
  lojas: [
    { id: 'todas', nome: 'Todas as lojas', fator: 1 },
    { id: 'canal-a', nome: 'Canal A', fator: 0.52 },
    { id: 'canal-b', nome: 'Canal B', fator: 0.33 },
    { id: 'canal-c', nome: 'Canal C', fator: 0.15 },
  ],
  atalhos: ['Pedidos de venda', 'Listagem de produtos', 'Precificação', 'Central de Extensões', 'Pedidos de compra', 'Clientes e fornecedores'],
  banners: [
    { titulo: 'Margem sob controle', texto: 'Veja quanto sobra de cada venda, taxa a taxa, antes de publicar o preço.', acao: 'Abrir precificação', href: '/' },
    { titulo: 'Conecte seus canais', texto: 'Integre a loja e sincronize anúncios sem retrabalho.', acao: 'Ver extensões', href: '/' },
    { titulo: 'Preço certo, sem surpresa', texto: 'Piso de margem e alertas quando a taxa do canal mudar.', acao: 'Entender regras', href: '/meu-negocio/dashboard/mensal' },
  ],
  novidades: [
    { titulo: 'Dashboard de margem', texto: 'Acompanhe valor, pedidos, ticket médio e margem prevista em um só lugar.' },
    { titulo: 'Metas de venda', texto: 'Crie objetivos por período e acompanhe o progresso dia a dia.' },
  ],
  eventos: [
    { titulo: 'Revisar preços do Canal A', quando: 'Hoje, 14h' },
    { titulo: 'Conferir estoque dos itens em alta', quando: 'Amanhã, 9h' },
    { titulo: 'Fechamento mensal', quando: 'Último dia útil do mês' },
  ],
  conta: [
    { titulo: 'Saldo de demonstração', texto: 'R$ 12.480,00 disponíveis para saque (valor fictício).' },
    { titulo: 'Repasse previsto', texto: 'R$ 3.210,00 em processamento (valor fictício).' },
  ],
  mensal: {
    periodo: '01/12/2026 a 29/12/2026', comparacao: '01/11/2026 a 29/11/2026',
    kpis: [
      { rotulo: 'Valor total', valor: 84500, formato: 'moeda', variacao: -12, anterior: 'R$ 96.020,00' },
      { rotulo: 'Quantidade de pedidos', valor: 920, formato: 'numero', variacao: -8, anterior: '1.000 pedidos' },
      { rotulo: 'Produtos vendidos', valor: 1040, formato: 'numero', variacao: -6, anterior: '1.106 peças' },
      { rotulo: 'Ticket médio', valor: 91.85, formato: 'moeda', variacao: -4, anterior: 'R$ 95,68' },
    ],
    serieAtual: [3200, 4100, 3800, 5200, 6100, 4700, 3900, 4400, 3600, 3300, 4200, 5600, 6800, 5900],
    serieAnterior: [3800, 4600, 5200, 6400, 7200, 6800, 5400, 4900, 4300, 4100, 4600, 5200, 6100, 6400],
    situacao: [
      { rotulo: 'Atendido', pedidos: 860, valor: 79100, classe: 'ok' },
      { rotulo: 'Cancelado', pedidos: 48, valor: 4300, classe: 'erro' },
      { rotulo: 'Em andamento', pedidos: 12, valor: 1100, classe: 'info' },
    ],
  },
  diario: {
    data: '29/12/2026', comparacao: '28/12/2026', total: 2840.5, variacao: 9,
    canais: [
      { nome: 'Canal A', hoje: 1520, ontem: 1310 },
      { nome: 'Canal B', hoje: 940, ontem: 1010 },
      { nome: 'Canal C', hoje: 380.5, ontem: 260 },
    ],
    kpis: [
      { rotulo: 'Pedidos de venda', valor: 31, formato: 'numero', variacao: 11, anterior: '28 no dia anterior' },
      { rotulo: 'Produtos vendidos', valor: 38, formato: 'numero', variacao: 6, anterior: '36 no dia anterior' },
      { rotulo: 'Ticket médio', valor: 91.63, formato: 'moeda', variacao: -2, anterior: 'R$ 93,50' },
      { rotulo: 'Novos clientes', valor: 9, formato: 'numero', variacao: 13, anterior: '8 no dia anterior' },
    ],
    situacao: [
      { rotulo: 'Atendido', pedidos: 29, valor: 2650.5, classe: 'ok' },
      { rotulo: 'Em andamento', pedidos: 2, valor: 190, classe: 'info' },
    ],
  },
  pedidos: {
    periodo: '01/12/2026 a 31/12/2026',
    resumo: { pedidos: 920, quantidade: 1040, valor: 84500, frete: 612.4, ticket: 91.85 },
    estados: [
      { uf: 'SP', freteMedio: 0.82, pecas: 332, pedidos: 305, ticket: 96.4, valor: 29402 },
      { uf: 'MG', freteMedio: 0.74, pecas: 128, pedidos: 116, ticket: 88.2, valor: 10231.2 },
      { uf: 'PR', freteMedio: 0.69, pecas: 96, pedidos: 87, ticket: 90.1, valor: 7838.7 },
      { uf: 'RJ', freteMedio: 0.91, pecas: 84, pedidos: 76, ticket: 94.6, valor: 7189.6 },
      { uf: 'BA', freteMedio: 1.12, pecas: 61, pedidos: 55, ticket: 86.3, valor: 4746.5 },
      { uf: 'RS', freteMedio: 0.98, pecas: 58, pedidos: 52, ticket: 89.9, valor: 4674.8 },
      { uf: 'SC', freteMedio: 0.88, pecas: 54, pedidos: 49, ticket: 92.4, valor: 4527.6 },
      { uf: 'GO', freteMedio: 1.05, pecas: 43, pedidos: 39, ticket: 84.7, valor: 3303.3 },
      { uf: 'PE', freteMedio: 1.18, pecas: 39, pedidos: 35, ticket: 83.5, valor: 2922.5 },
      { uf: 'CE', freteMedio: 1.21, pecas: 36, pedidos: 33, ticket: 82.9, valor: 2735.7 },
      { uf: 'DF', freteMedio: 1.02, pecas: 31, pedidos: 28, ticket: 97.8, valor: 2738.4 },
      { uf: 'ES', freteMedio: 0.95, pecas: 28, pedidos: 25, ticket: 90.6, valor: 2265 },
    ],
    produtos: [
      { codigo: 'SKU-001', descricao: 'Produto exemplo A', quantidade: 148, custo: 21.5, valor: 9860.4, margem: 34.2 },
      { codigo: 'SKU-002', descricao: 'Produto exemplo B', quantidade: 121, custo: 18.9, valor: 8422.1, margem: 31.8 },
      { codigo: 'SKU-003', descricao: 'Produto exemplo C', quantidade: 97, custo: 24.3, valor: 7905.6, margem: 29.4 },
      { codigo: 'SKU-004', descricao: 'Kit exemplo D (3 itens)', quantidade: 64, custo: 41.2, valor: 7318.9, margem: 36.1 },
      { codigo: 'SKU-005', descricao: 'Produto exemplo E', quantidade: 58, custo: 15.7, valor: 5120.3, margem: 27.6 },
    ],
  },
  vendasCanal: {
    meses: ['Set/2026', 'Out/2026', 'Nov/2026', 'Dez/2026'],
    series: [
      { nome: 'Canal A', cor: '#8b5cf6', valores: [18200, 26400, 39100, 43800] },
      { nome: 'Canal B', cor: '#38bdf8', valores: [21400, 33800, 30200, 27600] },
      { nome: 'Canal C', cor: '#f59e0b', valores: [4200, 9800, 17600, 13100] },
    ],
  },
  metas: [],
};
