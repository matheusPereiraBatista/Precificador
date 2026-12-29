<div align="center">

# Precificador Meu Negócio

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![PHP](https://img.shields.io/badge/PHP_8.3-777BB4?style=for-the-badge&logo=php&logoColor=white)

![Testes](https://img.shields.io/badge/testes-14%2F14_passando-brightgreen?style=flat-square)
![Status](https://img.shields.io/badge/status-em_desenvolvimento-blue?style=flat-square)

</div>

## Sobre esse projeto

Quem vende em marketplace perde dinheiro na taxa que não viu. Cada canal cobra
comissão diferente, Shopee e TikTok Shop mudam a taxa conforme a faixa de preço,
e ainda entram frete, embalagem e imposto na conta.

O Precificador Meu Negócio mostra, taxa a taxa, quanto o vendedor realmente
recebe — e devolve o preço de venda que preserva a margem desejada depois de
todos os custos, pulando automaticamente as faixas de taxa inviáveis.

Nasceu de operação real de e-commerce. O sistema original é PHP 8.3 + MySQL;
o back-end atual é Node.js + TypeScript, com paridade de cálculo comprovada
por testes.

## O que já funciona

- **Precificação por canal** — Mercado Livre, Shopee, TikTok Shop, Amazon e
  Magalu, cada um com suas regras de comissão, taxa fixa e frete.
- **Faixas automáticas** — na Shopee e no TikTok Shop, o cálculo testa as
  faixas de taxa até achar a que fecha a conta com a margem alvo.
- **Catálogo por usuário** — importação CSV/XLSX, busca por SKU e isolamento
  total entre clientes.
- **Compra ideal** — o custo máximo de compra para atingir a margem no preço
  praticado.
- **Central de Extensões** — vitrine dos marketplaces para conectar a loja
  (visual por enquanto; a integração começa pelo Mercado Livre).
- **Meu Negócio e Cadastros** — dashboards e telas de cadastro já programados
  com dados fictícios de demonstração, aguardando revisão.

Exemplo: custo de R$ 30 na Shopee, com imposto de 8%, custos fixos de 11% e
lucro alvo de 20%, vira preço de **R$ 97,87** — comissão de 14% e taxa fixa de
R$ 16 da faixa de R$ 80–99,99, com os 20% preservados.

## Telas e rotas

Todas exigem login; sem sessão, redirecionam para `/login`.

| Categoria | Rotas |
|---|---|
| Precificação | `/` |
| Meu Negócio | `/meu-negocio`, `/meu-negocio/dashboard/mensal`, `/diario`, `/pedidos-de-venda`, `/vendas-canal`, `/metas` |
| Cadastros | `/cadastros/produtos`, `/clientes-fornecedores`, `/vendedores`, `/contas-financeiras`, `/categorias-financeiras`, `/formas-pagamento`, `/campanhas-ads`, `/categorias-produtos`, `/listas-precos`, `/relatorio-vendas` |

## Como rodar

```bash
cd backend
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Abra **http://localhost:3333** e entre com o login de desenvolvimento:

- E-mail: `admin@precificador.local`
- Senha: `admin123`

Testes e tipos:

```bash
npm test
npm run typecheck
```

Em produção, o back-end Node aponta para o mesmo MySQL do sistema PHP — sem
migração de dados, só a nova tabela de sessões. Detalhes no
[README do back-end](backend/README.md).

## Stack

Node.js + TypeScript · Fastify · Prisma (MySQL em produção, SQLite em dev) ·
Zod · Vitest · front em HTML/CSS/JS com tema roxo próprio.

Segurança: senhas com bcrypt, sessão no servidor com cookie `httpOnly`, CSRF
nas mutações, rate limit de login e validação de entrada em todas as rotas.

## Visão

1. **Precificador junto ao cliente** — precificação precisa, com a loja
   conectada por integração direta, começando pelo Mercado Livre.
2. **RP completo** — evoluir para um sistema de gestão no escopo dos ERPs de
   marketplace, mais simples e mais barato.
3. **Divulgação** — ferramenta de promoções em grupos de WhatsApp e Telegram
   dentro do próprio sistema.

## Estrutura

```text
backend/
├── src/        # API Fastify: rotas, precificação, auth, catálogo
├── public/     # Telas: precificação, Meu Negócio, Cadastros, Extensões
├── prisma/     # Schemas MySQL e SQLite + seed
└── tests/      # Testes de cálculo e API

api/ · includes/ · servico.php   # Sistema PHP original, mantido como reserva
```

---

<div align="center">

**Matheus Henrique Pereira Batista**

E-commerce · Marketplaces · Software web

</div>
