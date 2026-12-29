import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { prisma } from './lib/db.js';
import { calculatePricing, DEFAULT_CHANNEL_CONFIG } from './lib/pricing.js';
import { importItems, rowsFromFile } from './lib/catalog.js';
import {
  createSession, currentUser, destroySession, ensureDefaultAdmin, hashPassword, rateLimitAttempt,
  rateLimitClear, rateLimitMessage, requireAdmin, requireUser, verifyCsrf, verifyPassword,
} from './lib/auth.js';

const publicUser = (u: any) => ({ id: u.id, nome: u.nome, email: u.email, role: u.role, status_assinatura: u.statusAssinatura });

export async function buildApp() {
  const app = Fastify({ logger: false });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });
  app.addHook('onSend', async (_req, reply) => { reply.header('Cache-Control', 'no-store'); });

  app.get('/health', async () => ({ ok: true, service: 'precificador-backend' }));

  // ---------- Front-end estático (tela do precificador + login) ----------
  const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
  // wildcard:false serve cada arquivo de public/ (index.html em /) sem colidir com a API.
  await app.register(fastifyStatic, { root: publicDir, prefix: '/', wildcard: false });
  app.get('/login', async (_req, reply) => reply.sendFile('login.html'));

  // ---------- Meu Negócio (categoria baseada nos sketches; dados de demonstração no front) ----------
  // Mesma proteção da área logada: sem sessão ativa, volta para /login.
  const meuNegocioRoutes = [
    '/meu-negocio',
    '/meu-negocio/dashboard/mensal',
    '/meu-negocio/dashboard/diario',
    '/meu-negocio/dashboard/pedidos-de-venda',
    '/meu-negocio/dashboard/vendas-canal',
    '/meu-negocio/dashboard/metas',
  ];
  for (const route of meuNegocioRoutes) {
    app.get(route, async (req, reply) => {
      const auth = await currentUser(req);
      if (!auth || auth.user.statusAssinatura === 'inativa') return reply.redirect('/login');
      return reply.sendFile('meu-negocio.html');
    });
  }

  // ---------- Cadastros (categoria baseada nos sketches; dados de demonstração no front) ----------
  const cadastrosRoutes = [
    '/cadastros/produtos',
    '/cadastros/clientes-fornecedores',
    '/cadastros/vendedores',
    '/cadastros/contas-financeiras',
    '/cadastros/categorias-financeiras',
    '/cadastros/formas-pagamento',
    '/cadastros/campanhas-ads',
    '/cadastros/categorias-produtos',
    '/cadastros/listas-precos',
    '/cadastros/relatorio-vendas',
  ];
  for (const route of cadastrosRoutes) {
    app.get(route, async (req, reply) => {
      const auth = await currentUser(req);
      if (!auth || auth.user.statusAssinatura === 'inativa') return reply.redirect('/login');
      return reply.sendFile('cadastros.html');
    });
  }

  // ---------- Auth (login.php / logout.php) ----------
  const loginSchema = z.object({ email: z.string().email(), senha: z.string().min(1) });
  app.post('/api/auth/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ ok: false, message: 'E-mail ou senha invalidos.' });
    const email = parsed.data.email.trim().toLowerCase();
    const blocked = await rateLimitAttempt('login', email, req.ip, 5, 900);
    if (blocked > 0) return reply.code(429).send({ ok: false, message: rateLimitMessage(blocked) });
    const user = await prisma.usuario.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(parsed.data.senha, user.senha)))
      return reply.code(401).send({ ok: false, message: 'E-mail ou senha invalidos.' });
    if (user.statusAssinatura === 'inativa')
      return reply.code(403).send({ ok: false, message: 'Usuario inativo. Solicite liberacao ao administrador.' });
    await rateLimitClear('login', email, req.ip);
    const csrfToken = await createSession(reply, user.id);
    return { ok: true, user: publicUser(user), csrfToken };
  });
  app.post('/api/auth/logout', async (req, reply) => { await destroySession(req, reply); return { ok: true }; });
  app.get('/api/auth/me', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    return { ok: true, user: publicUser(auth.user), csrfToken: auth.csrfToken };
  });

  // ---------- Pricing (api/pricing.php) ----------
  app.post('/api/pricing', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const payload = (req.body ?? {}) as any;
    if (typeof payload !== 'object') return reply.code(400).send({ ok: false, message: 'Dados inválidos.' });
    if ((payload.action ?? 'calculate') !== 'calculate') return reply.code(400).send({ ok: false, message: 'Ação inválida.' });
    return calculatePricing(payload.data ?? {}, payload.channelConfig ?? DEFAULT_CHANNEL_CONFIG);
  });

  // ---------- Products (api/products.php) ----------
  app.get('/api/products', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    const rows = await prisma.produto.findMany({ where: { usuarioId: auth.user.id }, orderBy: { updatedAt: 'desc' } });
    const products = rows.map(r => { try { return JSON.parse(r.dados); } catch { return null; } }).filter(Boolean);
    return { ok: true, products };
  });
  app.post('/api/products', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const parsed = z.object({ products: z.array(z.record(z.unknown())).default([]) }).safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, message: 'Dados inválidos.' });
    const items = parsed.data.products.filter(p => String((p as any).id ?? '') !== '');
    await prisma.$transaction(async tx => {
      await tx.produto.deleteMany({ where: { usuarioId: auth.user.id } });
      for (const p of items)
        await tx.produto.create({ data: { usuarioId: auth.user.id, clientId: String((p as any).id), dados: JSON.stringify(p) } });
    });
    return { ok: true };
  });

  // ---------- Settings (api/settings.php) ----------
  app.get('/api/settings', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    const row = await prisma.userSettings.findUnique({ where: { usuarioId: auth.user.id } });
    const parse = (s?: string | null) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
    return { ok: true, generalConfig: parse(row?.generalConfig), channelConfig: parse(row?.channelConfig) };
  });
  app.post('/api/settings', async (req, reply) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const payload = (req.body ?? {}) as any;
    const data = {
      generalConfig: payload.generalConfig ? JSON.stringify(payload.generalConfig) : null,
      channelConfig: payload.channelConfig ? JSON.stringify(payload.channelConfig) : null,
    };
    await prisma.userSettings.upsert({ where: { usuarioId: auth.user.id }, create: { usuarioId: auth.user.id, ...data }, update: data });
    return { ok: true };
  });

  // ---------- Catálogo por usuário (api/product-catalog.php + product-catalog-actions.php) ----------
  const catalogGet = async (req: any, reply: any) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    if (req.query?.template === 'csv') {
      reply.header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', 'attachment; filename="modelo_upload_produtos.csv"');
      return '\uFEFFsku;nome do produto;valor\r\nSKU-001;Produto exemplo A;36,95\r\nSKU-002;Produto exemplo B;52,50\r\nSKU-003;Produto exemplo C;19,90\r\n';
    }
    const q = String(req.query?.q ?? '').trim();
    const limit = Math.min(30, Math.max(1, parseInt(req.query?.limit ?? '10', 10) || 10));
    const rows = await prisma.productCatalog.findMany({
      where: { usuarioId: auth.user.id, ...(q ? { OR: [{ sku: { contains: q } }, { nome: { contains: q } }] } : {}) },
      orderBy: q ? { nome: 'asc' } : { updatedAt: 'desc' }, take: limit,
    });
    const rank = (r: any) => r.sku === q ? 0 : r.nome === q ? 1 : r.sku.startsWith(q) ? 2 : 3;
    const sorted = q ? [...rows].sort((a, b) => rank(a) - rank(b)) : rows;
    return { ok: true, products: sorted.map(r => ({ sku: r.sku, nome: r.nome, valor: Number(r.valor) })) };
  };
  const catalogPost = async (req: any, reply: any) => {
    const auth = await requireUser(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    if (req.isMultipart()) {
      const file = await req.file();
      if (!file) return reply.code(422).send({ ok: false, message: 'Envie um arquivo CSV ou Excel.' });
      const ext = file.filename.toLowerCase().split('.').pop();
      if (!['csv', 'xls', 'xlsx'].includes(ext ?? ''))
        return reply.code(422).send({ ok: false, message: 'Formato invalido. Use CSV, XLS ou XLSX.' });
      const rows = await rowsFromFile(await file.toBuffer(), file.filename);
      const result = importItems(rows);
      if (!result.ok) return reply.code(422).send(result);
      for (const item of result.items)
        await prisma.productCatalog.upsert({
          where: { usuarioId_sku: { usuarioId: auth.user.id, sku: item.sku } },
          create: { usuarioId: auth.user.id, ...item }, update: { nome: item.nome, valor: item.valor },
        });
      return { ok: true, imported: result.items.length, skipped: result.skipped };
    }
    const payload = (req.body ?? {}) as any;
    if (payload.action === 'delete') {
      const skus: string[] = [...new Set<string>((Array.isArray(payload.skus) ? payload.skus : []).map((s: any) => String(s).trim()).filter((s: string) => s !== ''))];
      if (!skus.length) return reply.code(422).send({ ok: false, message: 'Selecione ao menos um SKU para excluir.' });
      const { count } = await prisma.productCatalog.deleteMany({ where: { usuarioId: auth.user.id, sku: { in: skus } } });
      return { ok: true, deleted: count };
    }
    return reply.code(400).send({ ok: false, message: 'Acao invalida.' });
  };
  for (const path of ['/api/product-catalog', '/product-catalog-actions']) {
    app.get(path, catalogGet);
    app.post(path, catalogPost);
  }

  // ---------- Lojas (store-accounts.php, somente admin) ----------
  const storeSchema = z.object({
    loja: z.string().trim().min(1), responsavel: z.string().trim().default(''), status: z.string().trim().default(''),
    marketplace: z.string().trim().default(''), envios: z.string().trim().default(''), erp: z.string().trim().default(''),
    cnpj: z.string().trim().default(''), observacoes: z.string().trim().default(''),
  });
  app.get('/store-accounts', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    const stores = await prisma.storeAccount.findMany({ orderBy: [{ loja: 'asc' }, { id: 'asc' }] });
    return { ok: true, stores: stores.map(({ createdAt, updatedAt, ...s }) => s) };
  });
  app.post('/store-accounts', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const payload = (req.body ?? {}) as any;
    const id = Number(payload.id ?? 0);
    if (payload.action === 'delete') {
      if (id <= 0) return reply.code(422).send({ ok: false, message: 'Loja invalida.' });
      const { count } = await prisma.storeAccount.deleteMany({ where: { id } });
      if (!count) return reply.code(404).send({ ok: false, message: 'Loja nao encontrada ou ja excluida. Atualize a pagina.' });
      return { ok: true, deleted: count };
    }
    if (payload.action === 'create' || payload.action === 'update') {
      const parsed = storeSchema.safeParse(payload.store ?? {});
      if (!parsed.success) return reply.code(422).send({ ok: false, message: 'Informe o nome da loja.' });
      if (payload.action === 'create') {
        const created = await prisma.storeAccount.create({ data: parsed.data });
        return { ok: true, id: created.id };
      }
      if (id <= 0) return reply.code(422).send({ ok: false, message: 'Loja invalida.' });
      const { count } = await prisma.storeAccount.updateMany({ where: { id }, data: parsed.data });
      return { ok: true, updated: count };
    }
    return reply.code(400).send({ ok: false, message: 'Acao invalida.' });
  });
  // Exportação XLSX das lojas (store-export.php)
  app.get('/store-export', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    const rows = await prisma.storeAccount.findMany({ orderBy: [{ loja: 'asc' }, { id: 'asc' }] });
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Lojas');
    sheet.addRow(['Loja', 'Responsável', 'Status', 'Marketplace / Loja', 'Envios', 'CNPJ principal', 'Observação']);
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4830B9' } };
    for (const r of rows) sheet.addRow([r.loja, r.responsavel ?? '', r.status ?? '', r.marketplace ?? '', r.envios ?? '', r.cnpj ?? '', r.observacoes ?? '']);
    sheet.autoFilter = { from: 'A1', to: `G${rows.length + 1}` };
    const buffer = await wb.xlsx.writeBuffer();
    reply.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename="lojas-${new Date().toISOString().slice(0, 10)}.xlsx"`)
      .header('X-Content-Type-Options', 'nosniff');
    return reply.send(Buffer.from(buffer as any));
  });

  // ---------- Admin de usuários (admin.php) ----------
  app.get('/api/admin/users', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    const users = await prisma.usuario.findMany({ orderBy: { id: 'desc' }, include: { _count: { select: { produtos: true } } } });
    return { ok: true, users: users.map(u => ({ ...publicUser(u), created_at: u.createdAt, total_produtos: u._count.produtos })) };
  });
  app.get('/api/admin/users/export', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    const rows = await prisma.usuario.findMany({ orderBy: { id: 'desc' } });
    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const html = '\uFEFF<table border="1"><thead><tr><th>ID</th><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Criado em</th></tr></thead><tbody>' +
      rows.map(r => `<tr><td>${r.id}</td><td>${esc(r.nome)}</td><td>${esc(r.email)}</td><td>${esc(r.role)}</td><td>${esc(r.statusAssinatura)}</td><td>${esc(r.createdAt?.toISOString() ?? '')}</td></tr>`).join('') +
      '</tbody></table>';
    reply.header('Content-Type', 'application/vnd.ms-excel; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="usuarios-internos-${new Date().toISOString().slice(0, 10)}.xls"`);
    return html;
  });
  const createUserSchema = z.object({
    nome: z.string().trim().min(1), email: z.string().email(), senha: z.string().min(6),
    role: z.enum(['user', 'admin']).default('user'),
  });
  app.post('/api/admin/users', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ ok: false, message: 'Informe nome, e-mail valido e senha com pelo menos 6 caracteres.' });
    try {
      const user = await prisma.usuario.create({
        data: { nome: parsed.data.nome, email: parsed.data.email.toLowerCase(), senha: await hashPassword(parsed.data.senha), role: parsed.data.role, statusAssinatura: 'ativa', emailVerifiedAt: new Date() },
      });
      return { ok: true, message: 'Usuario criado e liberado para acesso.', user: publicUser(user) };
    } catch { return reply.code(422).send({ ok: false, message: 'Nao foi possivel criar o usuario. Verifique se o e-mail ja existe.' }); }
  });
  app.patch('/api/admin/users/:id', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const id = Number((req.params as any).id);
    const body = (req.body ?? {}) as any;
    const target = await prisma.usuario.findUnique({ where: { id } });
    if (!target) return reply.code(404).send({ ok: false, message: 'Usuario nao encontrado.' });
    if (body.acao === 'ativar_usuario') { await prisma.usuario.update({ where: { id }, data: { statusAssinatura: 'ativa' } }); return { ok: true, message: 'Acesso liberado.' }; }
    if (body.acao === 'desativar_usuario') {
      if (id === auth.user.id) return reply.code(422).send({ ok: false, message: 'Voce nao pode desativar sua propria conta administrativa.' });
      await prisma.usuario.update({ where: { id }, data: { statusAssinatura: 'inativa' } }); return { ok: true, message: 'Acesso bloqueado.' };
    }
    if (body.acao === 'alterar_perfil') {
      const role = body.role === 'admin' ? 'admin' : 'user';
      if (id === auth.user.id && role !== 'admin') return reply.code(422).send({ ok: false, message: 'Voce nao pode remover seu proprio perfil de administrador.' });
      await prisma.usuario.update({ where: { id }, data: { role } }); return { ok: true, message: 'Perfil atualizado.' };
    }
    if (body.acao === 'trocar_senha') {
      if (String(body.nova_senha ?? '').length < 6) return reply.code(422).send({ ok: false, message: 'A nova senha deve ter pelo menos 6 caracteres.' });
      await prisma.usuario.update({ where: { id }, data: { senha: await hashPassword(String(body.nova_senha)) } });
      return { ok: true, message: 'Senha alterada.' };
    }
    return reply.code(400).send({ ok: false, message: 'Acao invalida.' });
  });
  app.delete('/api/admin/users/:id', async (req, reply) => {
    const auth = await requireAdmin(req, reply); if (!auth) return;
    if (!verifyCsrf(req, reply, auth.csrfToken)) return;
    const id = Number((req.params as any).id);
    if (id === auth.user.id) return reply.code(422).send({ ok: false, message: 'Voce nao pode excluir sua propria conta administrativa.' });
    if (!(await verifyPassword(String((req.body as any)?.senha_admin ?? ''), auth.user.senha)))
      return reply.code(422).send({ ok: false, message: 'Senha do administrador invalida. Usuario nao excluido.' });
    await prisma.$transaction(async tx => {
      await tx.produto.deleteMany({ where: { usuarioId: id } });
      await tx.userSettings.deleteMany({ where: { usuarioId: id } });
      await tx.productCatalog.deleteMany({ where: { usuarioId: id } });
      await tx.sessao.deleteMany({ where: { usuarioId: id } });
      await tx.usuario.delete({ where: { id } });
    });
    return { ok: true, message: 'Usuario excluido.' };
  });

  await ensureDefaultAdmin().catch(() => undefined);
  return app;
}
