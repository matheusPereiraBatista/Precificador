# Precificador — back-end Node.js (migração do PHP)

Back-end em **Node.js + TypeScript + Fastify + Prisma + Zod**, equivalente ao PHP
(`config.php`, `includes/`, `api/`, `admin.php`, `store-*.php`, `product-catalog-actions.php`).
O PHP **não foi apagado**: continua como reserva durante a migração por partes.

## Como rodar (dev, SQLite)

```bash
cd backend
cp .env.example .env        # ajuste ADMIN_EMAIL/ADMIN_PASSWORD
npm install
npm run db:generate         # gera o Prisma Client (schema SQLite)
npm run db:push             # cria as tabelas no dev.db
npm run db:seed             # cria o admin inicial (se não houver admin)
npm run dev                 # http://localhost:3333
npm test                    # 12 testes (precificação + API)
```

> Se o download dos engines do Prisma falhar na sua rede, baixe os binários de
> `binaries.prisma.sh/all_commits/<enginesVersion>/debian-openssl-3.0.x/` para
> `node_modules/@prisma/engines/` e exporte `PRISMA_QUERY_ENGINE_LIBRARY`,
> `PRISMA_SCHEMA_ENGINE_BINARY` e `PRISMA_FMT_BINARY` apontando para eles.

## Testar no navegador (front + back-end Node)

O Fastify serve o front-end estático de `backend/public/` (tela do precificador
extraída de `servico.php`, sem PHP e sem dados de lojas embutidos; lojas,
produtos, catálogo e configurações vêm da API Node).

1. Rode os passos acima (`npm run dev`).
2. Abra **http://localhost:3333** — sem sessão, você cai na tela de login
   (**http://localhost:3333/login**).
3. Entre com o admin do seed definido no `.env` (valores de exemplo do
   `.env.example`: `admin@precificador.local` / `admin123` — **troque antes de
   qualquer uso real**).
4. A tela do precificador carrega já conectada: precificação, produtos,
   catálogo, configurações e lojas chamam os endpoints Node com sessão e
   CSRF (`x-csrf-token`) automáticos via `public/assets/adapter.js`.

O front/PHP original (`servico.php`, `app-copy-price.js` na raiz) não foi
apagado e continua como reserva.

## Produção (MySQL, mesmo banco do PHP)

`prisma/schema.prisma` é o schema MySQL espelhando as tabelas atuais
(`usuarios`, `produtos`, `product_catalog`, `user_settings`, `store_accounts`,
`rate_limits`) + a nova tabela `sessoes`. `prisma/schema.sqlite.prisma` é o mesmo
modelo para dev/teste sem MySQL.

```bash
DATABASE_URL="mysql://usuario:senha@localhost:3306/precificador" npm run db:push:mysql
DATABASE_URL="mysql://usuario:senha@localhost:3306/precificador" NODE_ENV=production npm start
```

Migração de dados: apontando para o **mesmo MySQL do PHP**, não há migração —
usuários (hash bcrypt `$2y$` do `password_hash` é verificado), produtos,
catálogo, settings e lojas já estão lá. O `db:push` só cria a tabela `sessoes`.
Atenção: o catálogo antigo está gravado no `usuario_id` do admin (defeito do PHP);
no Node cada usuário vê só o próprio catálogo, então reatribua as linhas ao dono
correto com um `UPDATE product_catalog SET usuario_id = ...` se necessário.

## Variáveis de ambiente

Ver `.env.example`: `DATABASE_URL`, `PORT`, `HOST`, `NODE_ENV`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (admin inicial, igual ao PHP).

## Endpoints portados (contratos JSON iguais aos do front)

| PHP | Node |
|---|---|
| `login.php` / `logout.php` | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| `api/pricing.php` | `POST /api/pricing` |
| `api/products.php` | `GET/POST /api/products` |
| `api/settings.php` | `GET/POST /api/settings` |
| `api/product-catalog.php` + `product-catalog-actions.php` | `GET/POST /api/product-catalog` (alias `/product-catalog-actions`) |
| `store-accounts.php` | `GET/POST /store-accounts` (admin) |
| `store-export.php` | `GET /store-export` (XLSX, admin) |
| `admin.php` | `GET/POST /api/admin/users`, `PATCH/DELETE /api/admin/users/:id`, `GET /api/admin/users/export` |

## Diferenças intencionais em relação ao PHP

1. **Catálogo por usuário** (corrige `app_catalog_owner_id()`): import, busca e
   exclusão atuam só no catálogo do usuário logado. No PHP, import/delete eram
   só do admin sobre o catálogo compartilhado.
2. **Sessão no servidor** (tabela `sessoes`, token com hash, cookie
   `httpOnly` + `SameSite=Lax`, `Secure` em produção) em vez de sessão PHP.
3. **CSRF**: toda mutação exige header `x-csrf-token` (token devolvido no login
   e em `/api/auth/me`). O front precisa enviar esse header — é o único ajuste
   necessário no `app-copy-price.js` ao trocar a URL da API.
4. Login é JSON (`{email, senha}`), sem as páginas HTML de `login.php`/`admin.php`
   nem o modo demo `?demo=1` / `admin123` embutido (use `ADMIN_*` no `.env`).
5. As lojas padrão com dados reais de `store-accounts-lib.php` **não** foram
   copiadas para seed; em produção elas já existem no MySQL.
6. Import de catálogo aceita CSV e XLSX (ExcelJS); `.xls` antigo é tratado como XLSX.

## Testes

`npm test` — precificação com paridade numérica (ML, faixas Shopee/TikTok,
programa de frete TikTok, validações), login com hash `$2y$`, CSRF, isolamento
por usuário (produtos e catálogo), import CSV, admin e validação Zod.
