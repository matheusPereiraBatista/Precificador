import { execSync } from 'node:child_process';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';

process.env.DATABASE_URL = 'file:./test.db';
let app: any, prisma: any;
const cookies = (res: any) => String(res.headers['set-cookie'] ?? '').split(';')[0];

beforeAll(async () => {
  execSync('npx prisma db push --schema prisma/schema.sqlite.prisma --skip-generate', { stdio: 'pipe', env: process.env });
  ({ prisma } = await import('../src/lib/db.js'));
  await prisma.sessao.deleteMany(); await prisma.produto.deleteMany();
  await prisma.productCatalog.deleteMany(); await prisma.userSettings.deleteMany();
  await prisma.rateLimit.deleteMany(); await prisma.usuario.deleteMany();
  // Hash no formato do PHP password_hash ($2y$) para provar compatibilidade.
  const phpHash = (await bcrypt.hash('senha123', 10)).replace(/^\$2a\$/, '$2y$');
  await prisma.usuario.create({ data: { nome: 'Admin', email: 'admin@teste.local', senha: phpHash, role: 'admin', statusAssinatura: 'ativa' } });
  await prisma.usuario.create({ data: { nome: 'User', email: 'user@teste.local', senha: await bcrypt.hash('senha123', 10), role: 'user', statusAssinatura: 'ativa' } });
  const { buildApp } = await import('../src/app.js');
  app = await buildApp();
});
afterAll(async () => { await app?.close(); await prisma?.$disconnect(); });

async function login(email: string) {
  const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, senha: 'senha123' } });
  return { res, cookie: cookies(res), csrf: res.json().csrfToken as string };
}

describe('API Node', () => {
  it('health e login com hash $2y$ do PHP', async () => {
    expect((await app.inject({ url: '/health' })).json()).toMatchObject({ ok: true });
    const { res } = await login('admin@teste.local');
    expect(res.statusCode).toBe(200);
    expect(res.json().user.role).toBe('admin');
    expect(String(res.headers['set-cookie'])).toContain('HttpOnly');
  });
  it('rotas do Meu Negócio exigem sessão e servem a página logado', async () => {
    const rotas = ['/meu-negocio', '/meu-negocio/dashboard/mensal', '/meu-negocio/dashboard/diario',
      '/meu-negocio/dashboard/pedidos-de-venda', '/meu-negocio/dashboard/vendas-canal', '/meu-negocio/dashboard/metas'];
    for (const url of rotas) {
      const semSessao = await app.inject({ url });
      expect(semSessao.statusCode).toBe(302);
      expect(semSessao.headers.location).toBe('/login');
    }
    const { cookie } = await login('user@teste.local');
    for (const url of rotas) {
      const res = await app.inject({ url, headers: { cookie } });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain('Meu Negócio');
    }
    const dados = await app.inject({ url: '/assets/meu-negocio-data.js' });
    expect(dados.statusCode).toBe(200);
    expect(dados.body).toContain('fictícios');
  });
  it('rotas de Cadastros exigem sessão e servem a página logado', async () => {
    const rotas = ['/cadastros/produtos', '/cadastros/clientes-fornecedores', '/cadastros/vendedores',
      '/cadastros/contas-financeiras', '/cadastros/categorias-financeiras', '/cadastros/formas-pagamento',
      '/cadastros/campanhas-ads', '/cadastros/categorias-produtos', '/cadastros/listas-precos',
      '/cadastros/relatorio-vendas'];
    for (const url of rotas) {
      const semSessao = await app.inject({ url });
      expect(semSessao.statusCode).toBe(302);
      expect(semSessao.headers.location).toBe('/login');
    }
    const { cookie } = await login('user@teste.local');
    for (const url of rotas) {
      const res = await app.inject({ url, headers: { cookie } });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain('Cadastros');
    }
    const dados = await app.inject({ url: '/assets/cadastros-data.js' });
    expect(dados.statusCode).toBe(200);
    expect(dados.body).toContain('fictícios');
  });
  it('rejeita sem sessão e sem CSRF', async () => {
    expect((await app.inject({ url: '/api/products' })).statusCode).toBe(401);
    const { cookie } = await login('user@teste.local');
    const res = await app.inject({ method: 'POST', url: '/api/products', headers: { cookie }, payload: { products: [] } });
    expect(res.statusCode).toBe(419);
  });
  it('pricing, products e settings com isolamento por usuário', async () => {
    const a = await login('admin@teste.local');
    const b = await login('user@teste.local');
    const pricing = await app.inject({ method: 'POST', url: '/api/pricing', headers: { cookie: a.cookie, 'x-csrf-token': a.csrf },
      payload: { data: { marketplace: 'shopee', tax: 8, fixedPct: 11, profit: 20, costProduct: 30 } } });
    expect(pricing.json().result.price).toBeCloseTo(46 / 0.47, 6);

    await app.inject({ method: 'POST', url: '/api/products', headers: { cookie: a.cookie, 'x-csrf-token': a.csrf },
      payload: { products: [{ id: 'p1', nome: 'Do admin' }] } });
    const bProducts = await app.inject({ url: '/api/products', headers: { cookie: b.cookie } });
    expect(bProducts.json().products).toEqual([]);

    await app.inject({ method: 'POST', url: '/api/settings', headers: { cookie: b.cookie, 'x-csrf-token': b.csrf },
      payload: { generalConfig: { tax: 5 }, channelConfig: null } });
    const settings = await app.inject({ url: '/api/settings', headers: { cookie: b.cookie } });
    expect(settings.json()).toMatchObject({ ok: true, generalConfig: { tax: 5 } });
  });
  it('catálogo é por usuário: import CSV, busca e delete isolados', async () => {
    const a = await login('admin@teste.local');
    const b = await login('user@teste.local');
    const boundary = '----testboundary';
    const csv = 'sku;nome do produto;valor\r\nSKU-1;Produto A;36,95\r\nSKU-2;Produto B;10,00\r\n';
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="products_file"; filename="produtos.csv"\r\nContent-Type: text/csv\r\n\r\n${csv}\r\n--${boundary}--\r\n`;
    const imported = await app.inject({ method: 'POST', url: '/api/product-catalog',
      headers: { cookie: a.cookie, 'x-csrf-token': a.csrf, 'content-type': `multipart/form-data; boundary=${boundary}` }, payload: body });
    expect(imported.json()).toMatchObject({ ok: true, imported: 2, skipped: 0 });

    const bSearch = await app.inject({ url: '/api/product-catalog?q=SKU', headers: { cookie: b.cookie } });
    expect(bSearch.json().products).toEqual([]);
    const aSearch = await app.inject({ url: '/api/product-catalog?q=SKU-1', headers: { cookie: a.cookie } });
    expect(aSearch.json().products[0]).toMatchObject({ sku: 'SKU-1', valor: 36.95 });

    const del = await app.inject({ method: 'POST', url: '/api/product-catalog', headers: { cookie: b.cookie, 'x-csrf-token': b.csrf },
      payload: { action: 'delete', skus: ['SKU-1'] } });
    expect(del.json().deleted).toBe(0); // não apaga catálogo de outro usuário
  });
  it('admin gerencia usuários; usuário comum não acessa', async () => {
    const a = await login('admin@teste.local');
    const b = await login('user@teste.local');
    expect((await app.inject({ url: '/api/admin/users', headers: { cookie: b.cookie } })).statusCode).toBe(403);
    const created = await app.inject({ method: 'POST', url: '/api/admin/users', headers: { cookie: a.cookie, 'x-csrf-token': a.csrf },
      payload: { nome: 'Novo', email: 'novo@teste.local', senha: 'abc123', role: 'user' } });
    expect(created.json().ok).toBe(true);
    const id = created.json().user.id;
    const off = await app.inject({ method: 'PATCH', url: `/api/admin/users/${id}`, headers: { cookie: a.cookie, 'x-csrf-token': a.csrf },
      payload: { acao: 'desativar_usuario' } });
    expect(off.json().message).toContain('bloqueado');
    const loginOff = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'novo@teste.local', senha: 'abc123' } });
    expect(loginOff.statusCode).toBe(403);
  });
  it('validação Zod rejeita login malformado', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'nao-e-email', senha: '' } });
    expect(res.statusCode).toBe(422);
  });
});
