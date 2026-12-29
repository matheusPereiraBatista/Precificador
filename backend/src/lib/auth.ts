import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from './db.js';

export const SESSION_COOKIE = 'precificador_session';
const SESSION_DAYS = 7;
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

// PHP password_hash() gera bcrypt $2y$; bcryptjs verifica $2a$/$2b$. Normaliza o prefixo.
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  const normalized = hash.replace(/^\$2y\$/, '$2a$');
  try { return await bcrypt.compare(plain, normalized); } catch { return false; }
}
export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);

export async function createSession(reply: FastifyReply, usuarioId: number) {
  const token = randomBytes(32).toString('hex');
  const csrfToken = randomBytes(32).toString('hex');
  await prisma.sessao.create({
    data: { id: sha256(token), usuarioId, csrfToken, expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5) },
  });
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/',
    secure: process.env.NODE_ENV === 'production', maxAge: SESSION_DAYS * 86400,
  });
  return csrfToken;
}
export async function destroySession(req: FastifyRequest, reply: FastifyReply) {
  const token = (req.cookies as any)?.[SESSION_COOKIE];
  if (token) await prisma.sessao.deleteMany({ where: { id: sha256(token) } });
  reply.clearCookie(SESSION_COOKIE, { path: '/' });
}
export async function currentUser(req: FastifyRequest) {
  const token = (req.cookies as any)?.[SESSION_COOKIE];
  if (!token) return null;
  const sessao = await prisma.sessao.findUnique({ where: { id: sha256(token) }, include: { usuario: true } });
  if (!sessao || sessao.expiresAt < new Date()) return null;
  return { user: sessao.usuario, csrfToken: sessao.csrfToken };
}
const isActive = (u: any) => u && u.statusAssinatura !== 'inativa';
export async function requireUser(req: FastifyRequest, reply: FastifyReply) {
  const auth = await currentUser(req);
  if (!auth) { reply.code(401).send({ ok: false, message: 'Acesso não autorizado.' }); return null; }
  if (!isActive(auth.user)) { reply.code(403).send({ ok: false, message: 'Usuario inativo. Solicite liberacao ao administrador.' }); return null; }
  return auth;
}
export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  const auth = await requireUser(req, reply);
  if (!auth) return null;
  if (auth.user.role !== 'admin') { reply.code(403).send({ ok: false, message: 'Acesso restrito ao administrador.' }); return null; }
  return auth;
}
// CSRF: token da sessão enviado no header x-csrf-token (double-submit via /api/auth/me ou login).
export function verifyCsrf(req: FastifyRequest, reply: FastifyReply, csrfToken: string): boolean {
  const sent = String(req.headers['x-csrf-token'] ?? '');
  const a = Buffer.from(sent), b = Buffer.from(csrfToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    reply.code(419).send({ ok: false, message: 'Sessão expirada. Volte e tente novamente.' });
    return false;
  }
  return true;
}
// Porte de app_rate_limit_attempt: retorna segundos de bloqueio (0 = liberado).
export async function rateLimitAttempt(bucket: string, identifier: string, ip: string, maxAttempts: number, windowSeconds: number): Promise<number> {
  const now = new Date();
  const key = sha256(`${bucket}|${identifier.trim().toLowerCase()}|${ip}`);
  const row = await prisma.rateLimit.findUnique({ where: { rateKey: key } });
  if (row?.blockedUntil && row.blockedUntil > now)
    return Math.max(1, Math.ceil((row.blockedUntil.getTime() - now.getTime()) / 1000));
  const within = row && (now.getTime() - row.firstAttemptAt.getTime()) / 1000 < windowSeconds;
  const attempts = within ? row.attempts + 1 : 1;
  const firstAttemptAt = attempts === 1 ? now : row!.firstAttemptAt;
  const blockedUntil = attempts > maxAttempts ? new Date(now.getTime() + windowSeconds * 1000) : null;
  const data = { bucket, identifierHash: sha256(identifier.trim().toLowerCase()), attempts, firstAttemptAt, lastAttemptAt: now, blockedUntil };
  await prisma.rateLimit.upsert({ where: { rateKey: key }, create: { rateKey: key, ...data }, update: data });
  return blockedUntil ? windowSeconds : 0;
}
export async function rateLimitClear(bucket: string, identifier: string, ip: string) {
  await prisma.rateLimit.deleteMany({ where: { rateKey: sha256(`${bucket}|${identifier.trim().toLowerCase()}|${ip}`) } });
}
export const rateLimitMessage = (seconds: number) => {
  const m = Math.max(1, Math.ceil(seconds / 60));
  return `Muitas tentativas. Aguarde ${m} minuto${m === 1 ? '' : 's'} e tente novamente.`;
};
export async function ensureDefaultAdmin() {
  const count = await prisma.usuario.count({ where: { role: 'admin' } });
  if (count > 0) return;
  const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!email || !password) return;
  await prisma.usuario.upsert({
    where: { email },
    create: { nome: process.env.ADMIN_NAME ?? 'Administrador', email, senha: await hashPassword(password), role: 'admin', statusAssinatura: 'ativa', emailVerifiedAt: new Date() },
    update: { role: 'admin', statusAssinatura: 'ativa' },
  });
}
