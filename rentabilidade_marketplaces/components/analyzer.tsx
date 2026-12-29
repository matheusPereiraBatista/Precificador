"use client";

import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertCircle,
  ArrowDownToLine,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Cost = { sku: string; description: string; value: number };
type UploadedFile = { name: string; data: ArrayBuffer };
type ShopeeSource = {
  itemId: string;
  shippingMethod: string;
  unitValue: number;
  shopeeBilling: number;
  actualIncome: number;
  coupon: number;
  affiliateCommission: number;
  salesFee: number;
  adjustments: number;
  rebate: number;
  buyerFreight: number;
  sellerFreight: number;
  directDeliveryFreight: number;
};
type Consolidated = {
  date: Date;
  orderId: string;
  sku: string;
  product: string;
  sold: number;
  refunded: number;
  netQty: number;
  status: string;
  revenue: number;
  shippingCredit: number;
  promotions: number;
  sellingFees: number;
  fbaFees: number;
  otherFees: number;
  shippingService: number;
  amazonNet: number;
  unitCost: number | null;
  productCost: number;
  tax: number;
  fixedCost: number;
  profit: number;
  margin: number | null;
  shopee?: ShopeeSource;
};
type Analysis = {
  rows: Consolidated[];
  sourceRows: number;
  orders: number;
  pending: string[];
  unmatchedIncome?: string[];
  revenue: number;
  amazonNet: number;
  cmv: number;
  tax: number;
  fixedCost: number;
  profit: number;
  margin: number;
  quantity: number;
  refunds: number;
  period: string;
};
type Platform = "amazon" | "mercado_livre" | "shopee";

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const number = new Intl.NumberFormat("pt-BR");
const round = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;
const parseMoney = (value: unknown) => {
  if (typeof value === "number") return value;
  const text = String(value ?? "")
    .trim()
    .replace(/R\$\s?/g, "");
  if (!text) return 0;
  return (
    (text.includes(",")
      ? Number(text.replace(/\./g, "").replace(",", "."))
      : Number(text)) || 0
  );
};
const normalized = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function parseCsv(text: string) {
  const result: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      result.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    result.push(row);
  }
  return result;
}

const ptMonths: Record<string, number> = {
  jan: 0,
  fev: 1,
  mar: 2,
  abr: 3,
  mai: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  set: 8,
  out: 9,
  nov: 10,
  dez: 11,
};
function parseAmazonDate(value: string) {
  const match = value.match(
    /^(\d{1,2}) de ([a-zç]+)\. de (\d{4}) (\d{2}):(\d{2}):(\d{2})(?: GMT([+-]\d+))?/i,
  );
  if (!match) return new Date(Number.NaN);
  const offset = Number(match[7] || 0);
  return new Date(
    Date.UTC(
      +match[3],
      ptMonths[match[2].slice(0, 3).toLowerCase()],
      +match[1],
      +match[4] - offset,
      +match[5],
      +match[6],
    ),
  );
}
const mlMonths: Record<string, number> = {
  janeiro: 0,
  fevereiro: 1,
  marco: 2,
  abril: 3,
  maio: 4,
  junho: 5,
  julho: 6,
  agosto: 7,
  setembro: 8,
  outubro: 9,
  novembro: 10,
  dezembro: 11,
};
function parseMercadoLivreDate(value: string) {
  const match = normalized(value).match(
    /^(\d{1,2}) de ([a-z]+) de (\d{4}) (\d{1,2}) (\d{2})/,
  );
  if (!match || mlMonths[match[2]] == null) return new Date(Number.NaN);
  return new Date(
    +match[3],
    mlMonths[match[2]],
    +match[1],
    +match[4],
    +match[5],
  );
}

function readCosts(file: UploadedFile): Map<string, Cost> {
  const book = XLSX.read(file.data, { type: "array" });
  const costs = new Map<string, Cost>();
  for (const sheetName of book.SheetNames) {
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      book.Sheets[sheetName],
      { defval: "" },
    );
    for (const row of raw) {
      const entries = Object.entries(row);
      const skuEntry = entries.find(
        ([key]) =>
          normalized(key) === "sku" || normalized(key).includes("codigo sku"),
      );
      const costEntry =
        entries.find(([key]) => normalized(key).includes("custo unitario")) ??
        entries.find(([key]) => normalized(key).startsWith("custo"));
      const descEntry = entries.find(
        ([key]) =>
          normalized(key).includes("descricao") ||
          normalized(key).includes("produto"),
      );
      const sku = String(skuEntry?.[1] ?? "").trim();
      if (sku && costEntry)
        costs.set(sku, {
          sku,
          description: String(descEntry?.[1] ?? ""),
          value: parseMoney(costEntry[1]),
        });
    }
  }
  if (!costs.size)
    throw new Error(
      "Não encontrei as colunas SKU e Custo Unitário na planilha de custos.",
    );
  return costs;
}

function analyzeAmazon(
  file: UploadedFile,
  costs: Map<string, Cost>,
  month: string,
  taxRate: number,
  fixedRate: number,
): Analysis {
  const parsed = parseCsv(new TextDecoder("utf-8").decode(file.data));
  const headerRow = parsed.findIndex(
    (row) => normalized(row[0]) === "data hora",
  );
  if (headerRow < 0)
    throw new Error(
      "O arquivo não parece ser um Relatório de Transações da Amazon.",
    );
  const headers = parsed[headerRow];
  const index = new Map(headers.map((header, i) => [normalized(header), i]));
  const col = (name: string) => index.get(normalized(name)) ?? -1;
  const [selectedYear, selectedMonth] = month.split("-").map(Number);
  const rawRows = parsed.slice(headerRow + 1).filter((row) => {
    if (!row.some(Boolean)) return false;
    const date = parseAmazonDate(row[col("data/hora")] ?? "");
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === selectedYear &&
      date.getMonth() + 1 === selectedMonth
    );
  });
  if (!rawRows.length)
    throw new Error(
      "Não encontrei transações no mês selecionado. Confira o mês e o arquivo da Amazon.",
    );
  const numeric = [
    "vendas do produto",
    "creditos de remessa",
    "descontos promocionais",
    "tarifas de venda",
    "taxas fba",
    "taxas de outras transacoes",
    "outro",
    "total",
  ];
  type Group = {
    date: Date;
    orderId: string;
    sku: string;
    product: string;
    sold: number;
    refunded: number;
    sums: Record<string, number>;
    service: number;
  };
  const groups = new Map<string, Group>();
  const services = new Map<string, number>();
  const overhead: Group[] = [];
  for (const row of rawRows) {
    const get = (name: string) => row[col(name)] ?? "";
    const type = get("tipo");
    const orderId = get("id do pedido");
    const sku = get("sku");
    const date = parseAmazonDate(get("data/hora"));
    if (type === "Transferir") continue;
    if (type === "Serviços de Envio") {
      services.set(
        orderId,
        (services.get(orderId) ?? 0) + parseMoney(get("total")),
      );
      continue;
    }
    const isProductMovement =
      ["Pedido", "Reembolso", "Reembolsos", "Reembolso de SAFE-T"].includes(
        type,
      ) && Boolean(orderId);
    if (!isProductMovement) {
      const sums = Object.fromEntries(
        numeric.map((name) => [name, parseMoney(get(name))]),
      );
      overhead.push({
        date,
        orderId: "SEM PEDIDO",
        sku: "",
        product: `${type}: ${get("descrição")}`,
        sold: 0,
        refunded: 0,
        sums,
        service: 0,
      });
      continue;
    }
    const key = `${orderId}|${sku}`;
    const group = groups.get(key) ?? {
      date,
      orderId,
      sku,
      product: get("descrição"),
      sold: 0,
      refunded: 0,
      sums: Object.fromEntries(numeric.map((name) => [name, 0])),
      service: 0,
    };
    if (date < group.date) group.date = date;
    if (type === "Pedido") {
      group.sold += Number(get("quantidade") || 0);
      group.product = get("descrição") || group.product;
    }
    if (type === "Reembolso")
      group.refunded += Math.abs(Number(get("quantidade") || 0));
    numeric.forEach((name) => {
      group.sums[name] += parseMoney(get(name));
    });
    groups.set(key, group);
  }
  for (const [orderId, amount] of services) {
    const matches = [...groups.values()].filter(
      (group) => group.orderId === orderId,
    );
    if (!matches.length) {
      overhead.push({
        date: new Date(),
        orderId,
        sku: "",
        product: "Serviço de envio sem produto relacionado",
        sold: 0,
        refunded: 0,
        sums: Object.fromEntries(
          numeric.map((name) => [name, name === "total" ? amount : 0]),
        ),
        service: 0,
      });
      continue;
    }
    const weights = matches.map((group) =>
      Math.abs(group.sums["vendas do produto"]),
    );
    const total =
      weights.reduce((sum, value) => sum + value, 0) || matches.length;
    let used = 0;
    matches.forEach((group, i) => {
      const allocated =
        i === matches.length - 1
          ? amount - used
          : amount *
            (total === matches.length
              ? 1 / matches.length
              : weights[i] / total);
      group.service += allocated;
      used += allocated;
    });
  }
  const pending = new Set<string>();
  const rows: Consolidated[] = [...groups.values(), ...overhead]
    .map((group) => {
      const netQty = Math.max(0, group.sold - group.refunded);
      const cost = group.sku ? costs.get(group.sku) : undefined;
      if (group.sku && netQty > 0 && !cost) pending.add(group.sku);
      const revenue = Math.max(0, group.sums["vendas do produto"]);
      const amazonNet = group.sums.total + group.service;
      const productCost = cost ? cost.value * netQty : 0;
      const tax = revenue * taxRate;
      const fixedCost = revenue * fixedRate;
      const profit = amazonNet - productCost - tax - fixedCost;
      const status =
        group.orderId === "SEM PEDIDO" || !group.sku
          ? "TAXA/AJUSTE"
          : group.refunded === 0
            ? "CONCRETIZADA"
            : netQty === 0
              ? "REEMBOLSADA"
              : "PARCIALMENTE REEMBOLSADA";
      return {
        date: group.date,
        orderId: group.orderId,
        sku: group.sku,
        product: group.product,
        sold: group.sold,
        refunded: group.refunded,
        netQty,
        status,
        revenue: round(revenue),
        shippingCredit: round(group.sums["creditos de remessa"]),
        promotions: round(group.sums["descontos promocionais"]),
        sellingFees: round(group.sums["tarifas de venda"]),
        fbaFees: round(group.sums["taxas fba"]),
        otherFees: round(
          group.sums["taxas de outras transacoes"] + group.sums.outro,
        ),
        shippingService: round(group.service),
        amazonNet: round(amazonNet),
        unitCost: cost?.value ?? null,
        productCost: round(productCost),
        tax: round(tax),
        fixedCost: round(fixedCost),
        profit: round(profit),
        margin: revenue ? profit / revenue : null,
      };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const sum = (key: keyof Consolidated) =>
    rows.reduce(
      (total, row) =>
        total + (typeof row[key] === "number" ? Number(row[key]) : 0),
      0,
    );
  const revenue = sum("revenue");
  const profit = sum("profit");
  const dates = rows
    .map((row) => row.date)
    .filter((date) => !Number.isNaN(date.getTime()));
  return {
    rows,
    sourceRows: rawRows.length,
    orders: groups.size,
    pending: [...pending].sort(),
    revenue,
    amazonNet: sum("amazonNet"),
    cmv: sum("productCost"),
    tax: sum("tax"),
    fixedCost: sum("fixedCost"),
    profit,
    margin: revenue ? profit / revenue : 0,
    quantity: sum("netQty"),
    refunds: rows.filter((row) => row.status === "REEMBOLSADA").length,
    period: dates.length
      ? `${dates[0].toLocaleDateString("pt-BR")} a ${dates[dates.length - 1].toLocaleDateString("pt-BR")}`
      : "—",
  };
}

function analyzeMercadoLivre(
  file: UploadedFile,
  costs: Map<string, Cost>,
  month: string,
  taxRate: number,
  fixedRate: number,
): Analysis {
  const book = XLSX.read(file.data, { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const parsed = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  });
  const headerRow = parsed.findIndex((row) =>
    normalized(row[0]).includes("n de venda"),
  );
  if (headerRow < 0)
    throw new Error(
      "O arquivo não parece ser o relatório de Vendas do Mercado Livre.",
    );
  const headers = parsed[headerRow].map(normalized);
  const col = (name: string) =>
    headers.findIndex((header) => header === normalized(name));
  const [selectedYear, selectedMonth] = month.split("-").map(Number);
  const rawRows = parsed.slice(headerRow + 1).filter((row) => {
    if (!row[col("N.º de venda")]) return false;
    const date = parseMercadoLivreDate(String(row[col("Data da venda")] ?? ""));
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === selectedYear &&
      date.getMonth() + 1 === selectedMonth
    );
  });
  if (!rawRows.length)
    throw new Error(
      "Não encontrei vendas do Mercado Livre no mês selecionado. Confira o mês e o relatório.",
    );
  const pending = new Set<string>();
  const rows: Consolidated[] = rawRows
    .map((raw) => {
      const get = (name: string) => raw[col(name)] ?? "";
      const state = String(get("Estado"));
      const stateKey = normalized(state);
      const units = Number(get("Unidades") || 0);
      const refund = parseMoney(get("Cancelamentos e reembolsos (BRL)"));
      const fullyReversed =
        stateKey.includes("cancelad") ||
        stateKey.includes("devolucao finalizada com reembolso") ||
        stateKey === "devolucao entregue" ||
        (refund < 0 && parseMoney(get("Total (BRL)")) === 0);
      const netQty = fullyReversed ? 0 : units;
      const sku = String(get("SKU")).trim();
      const cost = costs.get(sku);
      if (sku && netQty > 0 && !cost) pending.add(sku);
      const gross = parseMoney(get("Receita por produtos (BRL)"));
      const revenue = fullyReversed ? 0 : gross;
      const amazonNet = parseMoney(get("Total (BRL)"));
      const productCost = cost ? cost.value * netQty : 0;
      const tax = revenue * taxRate;
      const fixedCost = revenue * fixedRate;
      const profit = amazonNet - productCost - tax - fixedCost;
      return {
        date: parseMercadoLivreDate(String(get("Data da venda"))),
        orderId: String(get("N.º de venda")),
        sku,
        product: String(get("Título do anúncio")),
        sold: units,
        refunded: fullyReversed ? units : 0,
        netQty,
        status: fullyReversed ? "CANCELADA/REEMBOLSADA" : state,
        revenue: round(revenue),
        shippingCredit: round(parseMoney(get("Receita por envio (BRL)"))),
        promotions: round(
          parseMoney(get("Descontos e bônus")) +
            parseMoney(
              get("Receita por acréscimo no preço (pago pelo comprador)"),
            ) +
            parseMoney(get("Taxa de parcelamento equivalente ao acréscimo")),
        ),
        sellingFees: round(parseMoney(get("Tarifa de venda e impostos (BRL)"))),
        fbaFees: 0,
        otherFees: round(refund),
        shippingService: round(parseMoney(get("Tarifas de envio (BRL)"))),
        amazonNet: round(amazonNet),
        unitCost: cost?.value ?? null,
        productCost: round(productCost),
        tax: round(tax),
        fixedCost: round(fixedCost),
        profit: round(profit),
        margin: revenue ? profit / revenue : null,
      };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const sum = (key: keyof Consolidated) =>
    rows.reduce(
      (total, row) =>
        total + (typeof row[key] === "number" ? Number(row[key]) : 0),
      0,
    );
  const revenue = sum("revenue");
  const profit = sum("profit");
  const dates = rows.map((row) => row.date);
  return {
    rows,
    sourceRows: rawRows.length,
    orders: new Set(rows.map((row) => row.orderId)).size,
    pending: [...pending].sort(),
    revenue,
    amazonNet: sum("amazonNet"),
    cmv: sum("productCost"),
    tax: sum("tax"),
    fixedCost: sum("fixedCost"),
    profit,
    margin: revenue ? profit / revenue : 0,
    quantity: sum("netQty"),
    refunds: rows.filter((row) => row.refunded > 0).length,
    period: `${dates[0].toLocaleDateString("pt-BR")} a ${dates[dates.length - 1].toLocaleDateString("pt-BR")}`,
  };
}

function parseShopeeDate(value: unknown) {
  const match = String(value ?? "").match(
    /^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?/,
  );
  if (!match) return new Date(Number.NaN);
  return new Date(
    +match[1],
    +match[2] - 1,
    +match[3],
    +(match[4] || 0),
    +(match[5] || 0),
  );
}
type ShopeeBalance = { net: number; adjustments: number };
function readShopeeBalance(file: UploadedFile) {
  const book = XLSX.read(file.data, { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const parsed = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  });
  const headerRow = parsed.findIndex(
    (row) =>
      normalized(row[0]) === "data" &&
      normalized(row[1]) === "tipo de transacao" &&
      normalized(row[3]) === "id do pedido",
  );
  if (headerRow < 0)
    throw new Error(
      "O arquivo financeiro não parece ser o relatório my_balance_transaction_report da Shopee.",
    );
  const headers = parsed[headerRow].map(normalized);
  const col = (name: string) =>
    headers.findIndex((header) => header === normalized(name));
  const balances = new Map<string, ShopeeBalance>();
  for (const row of parsed.slice(headerRow + 1)) {
    const orderId = String(row[col("ID do pedido")] ?? "").trim();
    const type = normalized(row[col("Tipo de transação")]);
    const status = normalized(row[col("Status")]);
    if (!orderId || type === "saques" || (status && !status.includes("completa")))
      continue;
    const value = parseMoney(row[col("Valor")]);
    const current = balances.get(orderId) ?? { net: 0, adjustments: 0 };
    current.net += value;
    if (type === "ajuste") current.adjustments += value;
    balances.set(orderId, current);
  }
  return balances;
}
function analyzeShopee(
  file: UploadedFile,
  balanceFile: UploadedFile,
  costs: Map<string, Cost>,
  month: string,
  taxRate: number,
  fixedRate: number,
): Analysis {
  const balances = readShopeeBalance(balanceFile);
  const book = XLSX.read(file.data, { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const parsed = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  });
  const headerRow = parsed.findIndex(
    (row) => normalized(row[0]) === "id do pedido",
  );
  if (headerRow < 0)
    throw new Error(
      "O arquivo não parece ser o relatório Order.all da Shopee.",
    );
  const headers = parsed[headerRow].map(normalized);
  const col = (name: string) =>
    headers.findIndex((header) => header === normalized(name));
  const [selectedYear, selectedMonth] = month.split("-").map(Number);
  const rawRows = parsed.slice(headerRow + 1).filter((row) => {
    if (!row[col("ID do pedido")]) return false;
    const date = parseShopeeDate(row[col("Data de criação do pedido")]);
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === selectedYear &&
      date.getMonth() + 1 === selectedMonth
    );
  });
  if (!rawRows.length)
    throw new Error(
      "Não encontrei pedidos da Shopee no mês selecionado. Confira o mês e o relatório Order.all.",
    );
  const byOrder = new Map<string, unknown[][]>();
  for (const row of rawRows) {
    const id = String(row[col("ID do pedido")]);
    const items = byOrder.get(id) ?? [];
    items.push(row);
    byOrder.set(id, items);
  }
  const pending = new Set<string>();
  const unmatchedIncome = new Set<string>();
  const rows: Consolidated[] = [];
  for (const [orderId, items] of byOrder) {
    const first = items[0];
    const getFirst = (name: string) => first[col(name)] ?? "";
    const status = String(getFirst("Status do pedido"));
    const refundStatus = String(getFirst("Status da Devolução / Reembolso"));
    const buyerShipping = parseMoney(
      getFirst("Taxa de envio pagas pelo comprador"),
    );
    const commissionNet = parseMoney(getFirst("Taxa de comissão líquida"));
    const serviceNet = parseMoney(getFirst("Taxa de serviço líquida"));
    const reverseShipping = parseMoney(getFirst("Taxa de Envio Reversa"));
    const orderBilling = parseMoney(getFirst("Total global"));
    const cancelled =
      normalized(status) === "cancelado" ||
      (Boolean(refundStatus) && parseMoney(getFirst("Valor Total")) <= 0);
    const balance = balances.get(orderId);
    const settled = Boolean(balance) && !cancelled;
    if (normalized(status) === "concluido" && !cancelled && !balance)
      unmatchedIncome.add(orderId);
    const weights = items.map((row) =>
      Math.max(0, parseMoney(row[col("Subtotal do produto")] ?? 0)),
    );
    const weightTotal =
      weights.reduce((sum, value) => sum + value, 0) || items.length;
    items.forEach((row, itemIndex) => {
      const get = (name: string) => row[col(name)] ?? "";
      const share =
        weightTotal === items.length
          ? 1 / items.length
          : weights[itemIndex] / weightTotal;
      const parentSku = String(get("Nº de referência do SKU principal")).trim();
      const variantSku = String(get("Número de referência SKU")).trim();
      const baseSku = variantSku.replace(/-S\d+$/i, "");
      const candidates = [parentSku, variantSku, baseSku].filter(Boolean);
      const cost = candidates.map((sku) => costs.get(sku)).find(Boolean);
      const sku = cost?.sku || parentSku || baseSku || variantSku || "SEM SKU";
      const units = Number(get("Quantidade") || 0);
      const netQty = settled ? units : 0;
      if (netQty > 0 && !cost) pending.add(sku);
      const unitValue =
        parseMoney(get("Preço acordado")) ||
        (units ? parseMoney(get("Subtotal do produto")) / units : 0);
      const productRevenue = unitValue * units;
      const buyerFreight = buyerShipping * share;
      const shopeeBilling = orderBilling * share;
      const actualIncome = (balance?.net ?? 0) * share;
      const coupon =
        parseMoney(get("Cupom do vendedor")) +
        parseMoney(
          get(
            "Coin Cashback Voucher Amount Sponsored by Seller",
          ),
        );
      const affiliateCommission = serviceNet * share;
      const salesFee = commissionNet * share;
      const adjustments = (balance?.adjustments ?? 0) * share;
      const rebate = 0;
      const sellerFreight = -reverseShipping * share;
      const directDeliveryFreight = normalized(
        get("Opção de envio"),
      ).includes("entrega direta")
        ? parseMoney(getFirst("Valor estimado do frete")) * share
        : 0;
      const productCost = cost ? cost.value * netQty : 0;
      const revenue = settled ? productRevenue : 0;
      const tax = settled ? productRevenue * taxRate : 0;
      const fixedCost = settled ? productRevenue * fixedRate : 0;
      const contribution = settled
        ? actualIncome - productCost - tax - fixedCost
        : 0;
      const amazonNet = settled ? actualIncome : 0;
      const profit = contribution;
      rows.push({
        date: parseShopeeDate(get("Data de criação do pedido")),
        orderId,
        sku,
        product: String(get("Nome do Produto")),
        sold: units,
        refunded: cancelled ? units : 0,
        netQty,
        status: cancelled
          ? "CANCELADO/REEMBOLSADO"
          : settled
            ? balance!.net >= 0
              ? "RENDA REAL LANÇADA"
              : "AJUSTE/ESTORNO LANÇADO"
            : "AGUARDANDO LANÇAMENTO FINANCEIRO",
        revenue: round(revenue),
        shippingCredit: round(buyerFreight),
        promotions: round(coupon),
        sellingFees: round(salesFee),
        fbaFees: round(affiliateCommission),
        otherFees: round(adjustments + rebate),
        shippingService: round(sellerFreight),
        amazonNet: round(amazonNet),
        unitCost: cost?.value ?? null,
        productCost: round(productCost),
        tax: round(tax),
        fixedCost: round(fixedCost),
        profit: round(profit),
        margin: productRevenue ? profit / productRevenue : null,
        shopee: {
          itemId: String(get("ID do item") || get("Número do anúncio")),
          shippingMethod: String(get("Opção de envio")),
          unitValue: round(unitValue),
          shopeeBilling: round(settled ? shopeeBilling : 0),
          actualIncome: round(settled ? actualIncome : 0),
          coupon: round(settled ? coupon : 0),
          affiliateCommission: round(
            settled ? affiliateCommission : 0,
          ),
          salesFee: round(settled ? salesFee : 0),
          adjustments: round(settled ? adjustments : 0),
          rebate: round(settled ? rebate : 0),
          buyerFreight: round(settled ? buyerFreight : 0),
          sellerFreight: round(settled ? sellerFreight : 0),
          directDeliveryFreight: round(
            settled ? directDeliveryFreight : 0,
          ),
        },
      });
    });
  }
  rows.sort((a, b) => a.date.getTime() - b.date.getTime());
  const sum = (key: keyof Consolidated) =>
    rows.reduce(
      (total, row) =>
        total + (typeof row[key] === "number" ? Number(row[key]) : 0),
      0,
    );
  const revenue = sum("revenue");
  const profit = sum("profit");
  const dates = rows.map((row) => row.date);
  return {
    rows,
    sourceRows: rawRows.length,
    orders: byOrder.size,
    pending: [...pending].sort(),
    unmatchedIncome: [...unmatchedIncome].sort(),
    revenue,
    amazonNet: sum("amazonNet"),
    cmv: sum("productCost"),
    tax: sum("tax"),
    fixedCost: sum("fixedCost"),
    profit,
    margin: revenue ? profit / revenue : 0,
    quantity: sum("netQty"),
    refunds: rows.filter((row) => row.refunded > 0).length,
    period: `${dates[0].toLocaleDateString("pt-BR")} a ${dates[dates.length - 1].toLocaleDateString("pt-BR")}`,
  };
}

function MetricCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative";
}) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong
        className={
          tone === "positive"
            ? "text-emerald-700"
            : tone === "negative"
              ? "text-rose-700"
              : ""
        }
      >
        {value}
      </strong>
    </div>
  );
}

export function Analyzer() {
  const [platform, setPlatform] = useState<Platform>("amazon");
  const [storeName, setStoreName] = useState("");
  const [month, setMonth] = useState("2026-08");
  const [taxRate, setTaxRate] = useState("11");
  const [fixedRate, setFixedRate] = useState("11");
  const [costFile, setCostFile] = useState<UploadedFile | null>(null);
  const [amazonFile, setAmazonFile] = useState<UploadedFile | null>(null);
  const [balanceFile, setBalanceFile] = useState<UploadedFile | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const costInput = useRef<HTMLInputElement>(null);
  const amazonInput = useRef<HTMLInputElement>(null);
  const balanceInput = useRef<HTMLInputElement>(null);
  const platformName =
    platform === "amazon"
      ? "Amazon"
      : platform === "mercado_livre"
        ? "Mercado Livre"
        : "Shopee";
  const displayStoreName = storeName.trim() || "Minha loja";
  const hasPendingFinancial = (analysis?.unmatchedIncome?.length ?? 0) > 0;
  const isProvisional = Boolean(analysis && (analysis.pending.length > 0 || hasPendingFinancial));
  const topProducts = useMemo(
    () =>
      analysis?.rows
        .filter((row) => row.revenue > 0)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 12) ?? [],
    [analysis],
  );
  async function captureFile(
    file: File | undefined,
    setter: (value: UploadedFile | null) => void,
  ) {
    if (!file) {
      setter(null);
      return;
    }
    setError("");
    try {
      const data = await file.arrayBuffer();
      setter({ name: file.name, data });
    } catch {
      setter(null);
      setError(
        "O navegador não conseguiu abrir o arquivo. Selecione-o novamente e aguarde aparecer como carregado.",
      );
    }
  }
  async function process() {
    if (!costFile || !amazonFile || (platform === "shopee" && !balanceFile)) {
      setError(
        platform === "shopee"
          ? "Envie a planilha de custos, o Order.all e o relatório financeiro da Shopee."
          : `Envie a planilha de custos e o relatório do ${platformName}.`,
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      const costs = readCosts(costFile);
      const rates: [number, number] = [
        Number(taxRate) / 100,
        Number(fixedRate) / 100,
      ];
      setAnalysis(
        platform === "amazon"
          ? analyzeAmazon(amazonFile, costs, month, ...rates)
          : platform === "mercado_livre"
            ? analyzeMercadoLivre(amazonFile, costs, month, ...rates)
            : analyzeShopee(amazonFile, balanceFile!, costs, month, ...rates),
      );
    } catch (reason) {
      setAnalysis(null);
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível analisar os arquivos.",
      );
    } finally {
      setLoading(false);
    }
  }
  function changePlatform(value: string) {
    setPlatform(value as Platform);
    setAnalysis(null);
    setError("");
    setAmazonFile(null);
    setBalanceFile(null);
    if (amazonInput.current) amazonInput.current.value = "";
    if (balanceInput.current) balanceInput.current.value = "";
  }
  function reset() {
    setAnalysis(null);
    setError("");
    setCostFile(null);
    setAmazonFile(null);
    setBalanceFile(null);
    if (costInput.current) costInput.current.value = "";
    if (amazonInput.current) amazonInput.current.value = "";
    if (balanceInput.current) balanceInput.current.value = "";
  }
  function downloadCostTemplate() {
    const rows = [
      ["SKU", "Descrição", "Custo Unitário"],
      ["TAPBER2445", "BERÇO JOLY CINZA | 774501", "249,15"],
      ["TAPALM1918_K", "ALMOFADA TURMA DO BANHO ROSA | 8521824", "44,28"],
    ];
    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(";"),
      )
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modelo_planilha_custos.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
  function exportReport() {
    if (!analysis) return;
    const safeStore =
      displayStoreName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "Minha_loja";
    const summary = [
      [`RELATÓRIO DE RENTABILIDADE ${platformName.toUpperCase()}`],
      ["Loja", displayStoreName],
      ["Plataforma", platformName],
      ["Mês", month],
      ["Período identificado", analysis.period],
      [],
      ["Receita concretizada", analysis.revenue],
      [
        platform === "shopee"
          ? "Renda real Shopee"
          : `Líquido ${platformName}`,
        analysis.amazonNet,
      ],
      ["CMV conhecido", analysis.cmv],
      ["Imposto", analysis.tax],
      ["Custo fixo", analysis.fixedCost],
      [platform === "shopee" ? "Margem de contribuição" : "Lucro", analysis.pending.length ? "INDISPONÍVEL: CUSTOS PENDENTES" : analysis.profit],
      [platform === "shopee" ? "MC (%)" : "Margem", analysis.pending.length ? "INDISPONÍVEL: CUSTOS PENDENTES" : analysis.margin],
      ["Quantidade concretizada", analysis.quantity],
      ["Pedidos reembolsados", analysis.refunds],
      ["SKUs com custo pendente", analysis.pending.length],
      ["Pedidos sem lançamento financeiro", analysis.unmatchedIncome?.length ?? 0],
      ["Status", isProvisional ? "PROVISÓRIO" : "DEFINITIVO"],
    ];
    const base = analysis.rows.map((row) =>
      platform === "shopee"
        ? {
            "ID Venda": row.orderId,
            "ID do Item": row.shopee?.itemId ?? "",
            Título: row.product,
            SKU: row.sku,
            Data: row.date.toLocaleDateString("pt-BR"),
            Frete: row.shopee?.shippingMethod ?? "",
            "Valor Unit.": row.shopee?.unitValue ?? 0,
            "Qtde.": row.netQty,
            "Faturamento SHP": row.shopee?.shopeeBilling ?? 0,
            "Renda Real Shopee (=)": row.shopee?.actualIncome ?? 0,
            "Custo (-)": row.productCost,
            "Imposto (-)": row.tax,
            "Cupom (-)": row.shopee?.coupon ?? 0,
            "Comissão Afiliado (-)":
              row.shopee?.affiliateCommission ?? 0,
            "Tarifa de Venda (-)": row.shopee?.salesFee ?? 0,
            "Ajustes da Shopee": row.shopee?.adjustments ?? 0,
            "Rebate Shopee (+)": row.shopee?.rebate ?? 0,
            "Frete Comprador (-)": row.shopee?.buyerFreight ?? 0,
            "Frete Vendedor (-)": row.shopee?.sellerFreight ?? 0,
            "Frete Entrega Direta":
              row.shopee?.directDeliveryFreight ?? 0,
            "Custo Fixo (-)": row.fixedCost,
            "Margem Contrib. (=)": row.unitCost == null && row.netQty > 0 ? "CUSTO PENDENTE" : row.profit,
            "MC (%)":
              row.unitCost == null && row.netQty > 0 ? "" : row.margin == null ? "" : round(row.margin * 100),
          }
        : {
            Loja: displayStoreName,
            Plataforma: platformName,
            Data: row.date,
            Pedido: row.orderId,
            SKU: row.sku,
            Produto: row.product,
            "Qtd Vendida": row.sold,
            "Qtd Reembolsada": row.refunded,
            "Qtd Concretizada": row.netQty,
            Status: row.status,
            Receita: row.revenue,
            "Crédito Frete": row.shippingCredit,
            "Descontos e bônus": row.promotions,
            "Tarifas de venda": row.sellingFees,
            "Taxas FBA": row.fbaFees,
            "Cancelamentos/Reembolsos": row.otherFees,
            "Tarifa de envio": row.shippingService,
            "Líquido da plataforma": row.amazonNet,
            "Custo Unitário": row.unitCost ?? "PENDENTE",
            CMV: row.productCost,
            Imposto: row.tax,
            "Custo Fixo": row.fixedCost,
            Lucro: row.unitCost == null && row.netQty > 0 ? "CUSTO PENDENTE" : row.profit,
            Margem: row.unitCost == null && row.netQty > 0 ? "" : row.margin ?? "",
          },
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet(summary),
      "Resumo",
    );
    const baseSheet = XLSX.utils.json_to_sheet(base);
    if (platform === "shopee") {
      analysis.rows.forEach((row, index) => {
        const excelRow = index + 2;
        if (row.unitCost == null && row.netQty > 0) return;
        baseSheet[`V${excelRow}`] = {
          t: "n",
          f: `J${excelRow}-K${excelRow}-L${excelRow}-U${excelRow}`,
          v: row.profit,
        };
        baseSheet[`W${excelRow}`] = {
          t: "n",
          f: `IFERROR(V${excelRow}/(G${excelRow}*H${excelRow})*100,0)`,
          v: row.margin == null ? 0 : round(row.margin * 100),
        };
      });
      baseSheet["!autofilter"] = { ref: baseSheet["!ref"] ?? "A1:W1" };
      baseSheet["!cols"] = [
        { wch: 18 }, { wch: 15 }, { wch: 55 }, { wch: 18 },
        { wch: 12 }, { wch: 20 }, { wch: 13 }, { wch: 9 },
        ...Array.from({ length: 15 }, () => ({ wch: 18 })),
      ];
    }
    XLSX.utils.book_append_sheet(workbook, baseSheet, "Base_Vendas");
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([
        ["SKU com custo pendente"],
        ...analysis.pending.map((sku) => [sku]),
      ]),
      "Custos_Pendentes",
    );
    XLSX.writeFile(
      workbook,
      `Rentabilidade_${platformName.replace(/\s+/g, "_")}_${safeStore}_${month}.xlsx`,
    );
  }
  return (
    <main className="min-h-screen">
      <header className="app-header">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="brand-mark">
              <BarChart3 />
            </div>
            <div>
              <h1>Rentabilidade Marketplaces</h1>
              <p>Amazon, Mercado Livre e Shopee</p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="hidden gap-1.5 border-white/20 bg-white/10 text-white sm:flex"
          >
            <ShieldCheck className="size-3.5" /> Processamento no navegador
          </Badge>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1500px] gap-6 px-5 py-6 lg:grid-cols-[360px_1fr] lg:px-8 lg:py-8">
        <aside className="space-y-5">
          <Card className="upload-panel">
            <CardHeader>
              <div className="step-number">1</div>
              <CardTitle>Configurar análise</CardTitle>
              <CardDescription>
                Identifique a loja, o marketplace e o mês.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="field">
                <Label htmlFor="store-name">
                  Nome da loja{" "}
                  <span className="font-normal text-muted-foreground">
                    (opcional)
                  </span>
                </Label>
                <Input
                  id="store-name"
                  type="text"
                  placeholder="Ex.: BH STORE"
                  value={storeName}
                  onChange={(event) => setStoreName(event.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="field">
                <Label>Marketplace</Label>
                <Select value={platform} onValueChange={changePlatform}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="amazon">Amazon</SelectItem>
                    <SelectItem value="mercado_livre">Mercado Livre</SelectItem>
                    <SelectItem value="shopee">Shopee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <Label htmlFor="month">Mês analisado</Label>
                <Input
                  id="month"
                  type="month"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="field">
                  <Label htmlFor="tax">Imposto (%)</Label>
                  <Input
                    id="tax"
                    type="number"
                    min="0"
                    step="0.1"
                    value={taxRate}
                    onChange={(event) => setTaxRate(event.target.value)}
                  />
                </div>
                <div className="field">
                  <Label htmlFor="fixed">Custo fixo (%)</Label>
                  <Input
                    id="fixed"
                    type="number"
                    min="0"
                    step="0.1"
                    value={fixedRate}
                    onChange={(event) => setFixedRate(event.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="upload-panel">
            <CardHeader>
              <div className="step-number">2</div>
              <CardTitle>Enviar arquivos</CardTitle>
              <CardDescription>
                Os arquivos são processados localmente.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className={`dropzone ${costFile ? "has-file" : ""}`}>
                <input
                  ref={costInput}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(event) =>
                    void captureFile(event.target.files?.[0], setCostFile)
                  }
                />
                <FileSpreadsheet />
                <div>
                  <strong>
                    {costFile ? costFile.name : "Planilha de custos"}
                  </strong>
                  <span>
                    {costFile ? "Arquivo carregado" : "XLSX, XLS ou CSV"}
                  </span>
                </div>
                {costFile && <CheckCircle2 className="file-check" />}
              </label>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-center"
                onClick={downloadCostTemplate}
              >
                <ArrowDownToLine /> Baixar modelo de custos
              </Button>
              <label className={`dropzone ${amazonFile ? "has-file" : ""}`}>
                <input
                  ref={amazonInput}
                  type="file"
                  accept={platform === "amazon" ? ".csv" : ".xlsx,.xls"}
                  onChange={(event) =>
                    void captureFile(event.target.files?.[0], setAmazonFile)
                  }
                />
                <UploadCloud />
                <div>
                  <strong>
                    {amazonFile
                      ? amazonFile.name
                      : `Relatório do ${platformName}`}
                  </strong>
                  <span>
                    {amazonFile
                      ? "Arquivo carregado"
                      : platform === "amazon"
                        ? "CSV de transações unificadas"
                        : platform === "mercado_livre"
                          ? "XLSX de Vendas do Mercado Livre"
                          : "XLSX Order.all da Shopee"}
                  </span>
                </div>
                {amazonFile && <CheckCircle2 className="file-check" />}
              </label>
              {platform === "shopee" && (
                <label className={`dropzone ${balanceFile ? "has-file" : ""}`}>
                  <input
                    ref={balanceInput}
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(event) =>
                      void captureFile(event.target.files?.[0], setBalanceFile)
                    }
                  />
                  <FileSpreadsheet />
                  <div>
                    <strong>
                      {balanceFile
                        ? balanceFile.name
                        : "Relatório financeiro Shopee"}
                    </strong>
                    <span>
                      {balanceFile
                        ? "Arquivo carregado"
                        : "XLSX my_balance_transaction_report"}
                    </span>
                  </div>
                  {balanceFile && <CheckCircle2 className="file-check" />}
                </label>
              )}
              <Button
                className="mt-2 h-11 w-full"
                onClick={process}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <RefreshCw className="animate-spin" /> Analisando arquivos
                  </>
                ) : (
                  <>
                    <BarChart3 /> Gerar análise
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          <div className="privacy-note">
            <ShieldCheck />
            <p>
              <strong>Seus dados permanecem privados.</strong>
              <br />O processamento acontece no seu navegador.
            </p>
          </div>
        </aside>
        <section className="min-w-0 space-y-5">
          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Não foi possível gerar a análise</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {!analysis ? (
            <div className="empty-workspace">
              <div className="empty-orbit">
                <ShoppingBag />
              </div>
              <h2>Envie os dois arquivos para começar</h2>
              <p>
                A central cruza os custos dos SKUs com vendas, tarifas, fretes,
                cancelamentos e reembolsos do {platformName}.
              </p>
              <div className="empty-steps">
                <span>
                  <b>1</b> Custos por SKU
                </span>
                <span>
                  <b>2</b> Vendas do {platformName}
                </span>
                <span>
                  <b>3</b> Relatório de lucro
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="results-heading">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        isProvisional
                          ? "bg-amber-100 text-amber-900"
                          : "bg-emerald-100 text-emerald-900"
                      }
                    >
                      {isProvisional
                        ? "RESULTADO PROVISÓRIO"
                        : "RESULTADO DEFINITIVO"}
                    </Badge>
                    <span>{analysis.period}</span>
                  </div>
                  <h2>
                    {displayStoreName} · {platformName} ·{" "}
                    {month.split("-").reverse().join("/")}
                  </h2>
                  <p>
                    {number.format(analysis.sourceRows)} transações processadas
                    em {number.format(analysis.rows.length)} linhas
                    consolidadas.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={reset}>
                    <RefreshCw /> Nova análise
                  </Button>
                  <Button onClick={exportReport}>
                    <ArrowDownToLine /> Baixar Excel
                  </Button>
                </div>
              </div>
              {analysis.pending.length > 0 && (
                <Alert className="border-amber-300 bg-amber-50">
                  <AlertCircle className="text-amber-700" />
                  <AlertTitle>
                    {analysis.pending.length} SKUs estão sem custo
                  </AlertTitle>
                  <AlertDescription>
                    O lucro e a margem totais não podem ser determinados enquanto
                    houver produtos sem custo. Preencha os custos pendentes para
                    obter um resultado confiável.
                  </AlertDescription>
                </Alert>
              )}
              {platform === "shopee" &&
                (analysis.unmatchedIncome?.length ?? 0) > 0 && (
                  <Alert className="border-amber-300 bg-amber-50">
                    <AlertCircle className="text-amber-700" />
                    <AlertTitle>
                      {analysis.unmatchedIncome?.length} pedidos aguardam lançamento financeiro
                    </AlertTitle>
                    <AlertDescription>
                      Esses pedidos concluídos ainda não aparecem no relatório de saldo e não entram no resultado. Para incluí-los, envie um relatório financeiro que alcance a data de liberação do dinheiro.
                    </AlertDescription>
                  </Alert>
                )}
              {platform === "shopee" && (
                <Alert className="border-sky-200 bg-sky-50">
                  <AlertCircle className="text-sky-700" />
                  <AlertTitle>Renda conciliada com a Shopee</AlertTitle>
                  <AlertDescription>
                    O programa cruza cada ID do Order.all com o relatório de saldo e usa a renda efetivamente lançada pela Shopee, incluindo ajustes e estornos. Depois desconta apenas custo do produto, imposto e custo fixo, sem cobrar as taxas da plataforma duas vezes.
                  </AlertDescription>
                </Alert>
              )}
              <div className="metrics-grid">
                <MetricCard
                  label="Receita concretizada"
                  value={money.format(analysis.revenue)}
                />
                <MetricCard
                  label={
                    platform === "shopee"
                      ? "Renda real Shopee"
                      : `Líquido ${platformName}`
                  }
                  value={money.format(analysis.amazonNet)}
                />
                <MetricCard
                  label="CMV conhecido"
                  value={money.format(analysis.cmv)}
                />
                <MetricCard
                  label={
                    platform === "shopee"
                      ? "Margem de contribuição"
                      : "Lucro líquido"
                  }
                  value={analysis.pending.length ? "Indisponível" : money.format(analysis.profit)}
                  tone={analysis.pending.length ? "default" : analysis.profit >= 0 ? "positive" : "negative"}
                />
                <MetricCard
                  label={
                    platform === "shopee" ? "MC (%)" : "Margem líquida"
                  }
                  value={analysis.pending.length ? "Indisponível" : `${(analysis.margin * 100).toFixed(2).replace(".", ",")}%`}
                  tone={analysis.pending.length ? "default" : analysis.margin >= 0 ? "positive" : "negative"}
                />
                <MetricCard
                  label="Qtd. concretizada"
                  value={number.format(analysis.quantity)}
                />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Produtos com maior receita</CardTitle>
                  <CardDescription>
                    Visão rápida dos principais SKUs no período.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>SKU / Produto</TableHead>
                          <TableHead className="text-right">Qtd.</TableHead>
                          <TableHead className="text-right">Receita</TableHead>
                          <TableHead className="text-right">Líquido</TableHead>
                          <TableHead className="text-right">Lucro</TableHead>
                          <TableHead className="text-right">Margem</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {topProducts.map((row) => (
                          <TableRow key={`${row.orderId}-${row.sku}`}>
                            <TableCell>
                              <div className="max-w-[420px]">
                                <strong className="block text-sm">
                                  {row.sku || "Sem SKU"}
                                </strong>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {row.product}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              {row.netQty}
                            </TableCell>
                            <TableCell className="text-right">
                              {money.format(row.revenue)}
                            </TableCell>
                            <TableCell className="text-right">
                              {money.format(row.amazonNet)}
                            </TableCell>
                            <TableCell
                              className={`text-right font-medium ${row.unitCost == null && row.netQty > 0 ? "text-amber-700" : row.profit < 0 ? "text-rose-700" : "text-emerald-700"}`}
                            >
                              {row.unitCost == null && row.netQty > 0 ? "Custo pendente" : money.format(row.profit)}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.unitCost == null && row.netQty > 0 ? "—" : row.margin == null
                                ? "—"
                                : `${(row.margin * 100).toFixed(1).replace(".", ",")}%`}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
