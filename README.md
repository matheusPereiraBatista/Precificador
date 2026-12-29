<div align="center">

# 🏷️ Precificador Fácil

### Precificação inteligente para marketplaces, sem prejuízo escondido na taxa

Calcule o preço de venda ideal no **Mercado Livre, Shopee, TikTok Shop, Amazon e Magalu**
considerando comissão, taxa fixa por faixa, frete, embalagem, imposto e a margem de lucro que você quer — de verdade.

<br>

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![PHP](https://img.shields.io/badge/PHP_8.3-777BB4?style=for-the-badge&logo=php&logoColor=white)

![Testes](https://img.shields.io/badge/testes-12%2F12_passando-brightgreen?style=flat-square)
![Status](https://img.shields.io/badge/status-migração_PHP_→_Node-blue?style=flat-square)

</div>

---

## 📖 Sobre o projeto

Quem vende em marketplace sabe: o preço errado não aparece no anúncio, aparece no fim do mês.
Cada canal cobra comissão diferente, a Shopee e o TikTok Shop mudam a taxa conforme a **faixa de preço**,
e ainda entram frete, embalagem, imposto e custos fixos na conta.

O **Precificador Fácil** nasceu da operação real de e-commerce para resolver isso em segundos:
você informa o custo e a margem desejada, e ele devolve o preço de venda que **garante** aquela margem
depois de todas as taxas — incluindo pular automaticamente as faixas inviáveis da Shopee e do TikTok Shop.

O sistema original roda em **PHP 8.3 + MySQL**. Nesta branch (`node-implemention`), o back-end foi
**refatorado para Node.js + TypeScript**, com paridade numérica comprovada por testes, mantendo o PHP
como reserva durante a migração por partes.

---

## ✨ Funcionalidades

| Recurso | O que faz |
|---|---|
| 🎯 **Precificação por marketplace** | Preço ideal para Mercado Livre, Shopee, TikTok Shop, Amazon e Magalu, cada um com suas regras |
| 📊 **Faixas automáticas** | Shopee e TikTok Shop: detecta a faixa de taxa pelo preço, pula faixas inviáveis e aplica arredondamento e teto do programa de frete |
| 📦 **Catálogo de produtos** | Importação em massa via **CSV e XLSX**, busca por SKU/nome e catálogo **isolado por usuário** |
| 🏪 **Múltiplas lojas** | Cadastro de contas de loja por canal, com configurações próprias |
| 🛒 **Compra ideal** | Descobre o custo máximo de compra para atingir a margem alvo no preço praticado |
| 💾 **Produtos salvos** | Histórico de precificações por usuário, pronto para revisar e reajustar |
| ⚙️ **Configurações por canal** | Comissão, imposto e custos fixos configuráveis por marketplace |
| 👑 **Admin e assinatura** | Painel administrativo, controle de usuários, status de assinatura e exportação |
| 📤 **Exportação** | Relatórios em XLSX/CSV de lojas, usuários e catálogo |

---

## 🧮 Como o cálculo funciona

A lógica central é direta — o preço precisa cobrir todos os custos **e** sobrar a margem:

```text
                    custo do produto + frete + embalagem + taxa fixa
preço de venda  =  ───────────────────────────────────────────────────
                   1 − (comissão + imposto + custos fixos + lucro)
```

Exemplo real (Shopee): custo de R$ 30, imposto de 8%, custos fixos de 11% e lucro alvo de 20%.

- A faixa inicial da Shopee tornaria o preço inviável, então o sistema **pula para a faixa de R$ 80–99,99**
- Comissão da faixa: **14%** · Taxa fixa: **R$ 16**
- Preço calculado: **R$ 97,87** — com os 20% de lucro preservados

> 💡 É esse tipo de detalhe que uma calculadora genérica não faz: a taxa muda conforme o preço,
> então o cálculo precisa testar as faixas até achar uma que feche a conta.

---

## 🛠️ Stack

| Camada | Tecnologia | Papel |
|---|---|---|
| Back-end (novo) | **Node.js + TypeScript** | API principal, tipada de ponta a ponta |
| Framework HTTP | **Fastify** | Rotas rápidas com validação integrada |
| ORM | **Prisma** | MySQL em produção, SQLite em dev/teste |
| Validação | **Zod** | Contratos de entrada seguros em todas as rotas |
| Testes | **Vitest** | 12 testes: paridade de cálculo, auth, isolamento, admin |
| Banco de dados | **MySQL** | Mesmo banco do sistema PHP, sem migração de dados |
| Sistema original | **PHP 8.3 + Apache** | Versão em produção, mantida como reserva |
| Front-end | JavaScript + CSS | Interface de precificação (`app-copy-price.js`) |

---

## 🚀 Como rodar

### Pré-requisitos

- [Node.js](https://nodejs.org) 20 ou superior
- npm
- Git

### Passo a passo (desenvolvimento, SQLite)

```bash
# 1. Baixe a branch com o back-end Node
git fetch origin
git checkout node-implemention

# 2. Entre no back-end e configure o ambiente
cd backend
cp .env.example .env        # ajuste ADMIN_EMAIL e ADMIN_PASSWORD

# 3. Instale as dependências
npm install

# 4. Prepare o banco de desenvolvimento (SQLite)
npm run db:generate         # gera o Prisma Client
npm run db:push             # cria as tabelas
npm run db:seed             # cria o admin inicial

# 5. Suba o servidor
npm run dev                 # http://localhost:3333
```

### Testar no navegador

Depois do `npm run dev`, abra **http://localhost:3333**: a tela de login
aparece e, após entrar com o admin do seed do `.env` (exemplo do
`.env.example`: `admin@precificador.local` / `admin123`, troque antes de uso
real), o precificador abre já conectado ao back-end Node — precificação,
produtos, catálogo, configurações e lojas funcionando pela API.

Confira se está no ar:

```bash
curl http://localhost:3333/health
# {"ok":true,...}
```

Rode a suíte de testes:

```bash
npm test                    # 12 testes — precificação + API
```

### Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Conexão do banco (SQLite em dev, MySQL em produção) |
| `PORT` / `HOST` | Porta e host do servidor (padrão: `3333`) |
| `NODE_ENV` | `development` ou `production` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Admin inicial criado pelo seed |

---

## 🏭 Produção (MySQL, sem migração de dados)

O back-end Node aponta para o **mesmo MySQL do PHP**: usuários, produtos, catálogo,
configurações e lojas já estão lá. Não há migração de dados — o `db:push` cria apenas
a nova tabela `sessoes`.

```bash
DATABASE_URL="mysql://usuario:senha@localhost:3306/precificador" npm run db:push:mysql
DATABASE_URL="mysql://usuario:senha@localhost:3306/precificador" NODE_ENV=production npm start
```

> ⚠️ **Atenção:** no PHP, o catálogo antigo ficou gravado no `usuario_id` do admin (defeito conhecido).
> No Node, cada usuário vê só o próprio catálogo — reatribua as linhas ao dono correto com um
> `UPDATE product_catalog SET usuario_id = ...` se necessário.

---

## 🔌 Endpoints da API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Status do servidor |
| `POST` | `/api/auth/login` | Login (JSON `{email, senha}`) |
| `POST` | `/api/auth/logout` | Logout |
| `GET` | `/api/auth/me` | Usuário logado + token CSRF |
| `POST` | `/api/pricing` | Cálculo de precificação |
| `GET` `POST` | `/api/products` | Produtos salvos do usuário |
| `GET` `POST` | `/api/settings` | Configurações gerais e por canal |
| `GET` `POST` | `/api/product-catalog` | Catálogo: busca, template CSV, import CSV/XLSX, exclusão |
| `GET` `POST` | `/store-accounts` | Contas de loja (admin) |
| `GET` | `/store-export` | Exportação de lojas em XLSX (admin) |
| `GET` `POST` | `/api/admin/users` | Listar e criar usuários (admin) |
| `PATCH` `DELETE` | `/api/admin/users/:id` | Ativar, bloquear, perfil, senha, excluir (admin) |
| `GET` | `/api/admin/users/export` | Exportação de usuários (admin) |

Os contratos JSON são os mesmos que o front já consome na versão PHP.

---

## 🔐 Segurança

- **Senhas com bcrypt** — inclusive compatível com o hash `$2y$` do `password_hash` do PHP:
  usuários existentes logam sem precisar resetar a senha
- **Sessão no servidor** — token com hash no banco, cookie `httpOnly` + `SameSite=Lax`
  (`Secure` em produção)
- **CSRF** — toda mutação exige o header `x-csrf-token`, devolvido no login e em `/api/auth/me`
- **Rate limit de login** — 5 tentativas a cada 15 minutos por e-mail + IP
- **Isolamento por usuário** — produtos e catálogo de um cliente nunca vazam para outro
- **Validação com Zod** em todas as entradas da API
- **Segredos fora do código** — tudo via variáveis de ambiente

---

## 📁 Estrutura do projeto

```text
Precificador/
├── backend/                  # 🆕 Back-end Node.js + TypeScript
│   ├── src/
│   │   ├── app.ts            #    Fastify + registro das rotas
│   │   ├── server.ts         #    Entrada do servidor (porta 3333)
│   │   └── lib/
│   │       ├── pricing.ts    #    Regra de precificação (paridade com o PHP)
│   │       ├── auth.ts       #    Sessão, CSRF, rate limit, bcrypt
│   │       ├── catalog.ts    #    Importação CSV/XLSX
│   │       └── db.ts         #    Prisma Client
│   ├── prisma/
│   │   ├── schema.prisma         # Schema MySQL (produção)
│   │   ├── schema.sqlite.prisma  # Schema SQLite (dev/teste)
│   │   └── seed.ts               # Admin inicial
│   ├── tests/                # 12 testes (Vitest)
│   └── README.md             # Detalhes da migração
│
├── api/                      # Endpoints PHP originais
├── includes/                 # App.php + PricingCalculator.php
├── servico.php               # Tela principal de precificação
├── admin.php                 # Painel administrativo (PHP)
├── app-copy-price.js         # Front-end da calculadora
└── config.php                # Configuração e conexão MySQL (PHP)
```

---

## 🗺️ Roadmap

### Produto
- [x] Precificação Mercado Livre, Shopee, TikTok Shop, Amazon e Magalu
- [x] Faixas automáticas de taxa (Shopee/TikTok Shop)
- [x] Catálogo com importação CSV/XLSX
- [x] Back-end refatorado para Node.js + TypeScript
- [x] Catálogo isolado por usuário
- [ ] Front apontando para a API Node, tela por tela
- [ ] Cadastro público e recuperação de senha
- [ ] Pagamento recorrente de assinatura
- [ ] Validação com vendedores pagantes

### Integrações via API oficial dos marketplaces
Roadmap de acesso legal e aprovado (OAuth, sandbox, homologação) para sincronizar
preço, estoque, pedidos e taxas direto da fonte:

- [ ] Mercado Livre
- [ ] Shopee
- [ ] Amazon (SP-API)
- [ ] Magalu
- [ ] TikTok Shop
- [ ] Temu
- [ ] Shein
- [ ] Americanas Marketplace
- [ ] Casas Bahia Marketplace

---

## 🤝 Como contribuir

1. Faça um fork do projeto
2. Crie uma branch para a sua alteração: `git checkout -b minha-melhoria`
3. Rode os testes antes e depois: `cd backend && npm test`
4. Commit com mensagem clara em português: `git commit -m "Descreve a mudança"`
5. Envie a branch e abra um Pull Request

> ⚠️ Mudou a regra de precificação? Adicione ou ajuste os testes de paridade em
> `backend/tests/pricing.test.ts`. Erro de cálculo vira prejuízo do cliente.

---

<div align="center">

Feito com ☕ e experiência real de marketplace por

**Matheus Henrique Pereira Batista**

E-commerce · Marketplaces · Software web

</div>
