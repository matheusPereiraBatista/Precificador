// Porte fiel de includes/PricingCalculator.php (paridade numérica).
export interface Rule { min: number; max: number | null; commission: number; fee: number }
export const DEFAULT_GENERAL_CONFIG = { tax: 8, fixedPct: 11 };
export const DEFAULT_CHANNEL_CONFIG = {
  commissions: { ml: 12.5, 'ml-premium': 16.5, amazon: 15, magalu: 16 },
  customChannels: [] as unknown[],
  shopeeRules: [
    { min: 0, max: 79.99, commission: 20, fee: 4 },
    { min: 80, max: 99.99, commission: 14, fee: 16 },
    { min: 100, max: 199.99, commission: 14, fee: 20 },
    { min: 200, max: 499.99, commission: 14, fee: 26 },
    { min: 500, max: null, commission: 14, fee: 26 },
  ] as Rule[],
  tiktokRules: [
    { min: 0, max: 49.99, commission: 10, fee: 4 },
    { min: 50, max: null, commission: 6, fee: 6 },
  ] as Rule[],
};
const num = (v: unknown): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return 0;
};
const bool = (v: unknown): boolean => v === true || v === 1 || v === '1' || v === 'true' || v === 'yes' || v === 'on';

function normalizeRules(rules: unknown, fallback: Rule[]): Rule[] {
  const list = Array.isArray(rules) && rules.length ? rules : fallback;
  return list.map((r: any) => ({
    min: num(r?.min), max: r?.max === null || r?.max === '' || r?.max === undefined ? null : num(r.max),
    commission: num(r?.commission), fee: num(r?.fee),
  })).sort((a, b) => a.min - b.min);
}
export function validateRules(rules: Rule[], prefix = ''): string[] {
  const errors: string[] = [];
  const sorted = [...rules].sort((a, b) => a.min - b.min);
  sorted.forEach((rule, idx) => {
    const label = `${prefix}Faixa ${idx + 1}`;
    if (rule.min < 0 || rule.fee < 0 || rule.commission < 0) errors.push(`${label}: valores não podem ser negativos.`);
    if (rule.max !== null && rule.max < rule.min) errors.push(`${label}: máximo deve ser maior ou igual ao mínimo.`);
    if (idx > 0) {
      const prev = sorted[idx - 1];
      if (prev.max !== null && rule.min <= prev.max) errors.push(`${label}: faixa sobreposta com a anterior.`);
      if (prev.max !== null && rule.min > prev.max + 0.01) errors.push(`${label}: há um espaço sem cobertura antes desta faixa.`);
    }
  });
  return errors;
}
const findRule = (rules: Rule[], price: number) => rules.find(r => price >= r.min && (r.max === null || price <= r.max)) ?? null;

export function calculatePricing(data: Record<string, any> = {}, channelConfig: Record<string, any> = DEFAULT_CHANNEL_CONFIG) {
  const d = {
    marketplace: String(data.marketplace ?? 'ml').trim(),
    commission: num(data.commission), tax: num(data.tax), fixedPct: num(data.fixedPct),
    profit: num(data.profit), costProduct: num(data.costProduct), shipping: num(data.shipping),
    shippingEnabled: !('shippingEnabled' in data) || bool(data.shippingEnabled),
    packaging: num(data.packaging), itemFee: num(data.itemFee), manualPrice: num(data.manualPrice),
  };
  const rules = normalizeRules(channelConfig.shopeeRules, DEFAULT_CHANNEL_CONFIG.shopeeRules);
  const tiktokRules = normalizeRules(channelConfig.tiktokRules, DEFAULT_CHANNEL_CONFIG.tiktokRules);

  const errors: string[] = [];
  const money: [keyof typeof d, string][] = [['costProduct','Custo do produto'],['shipping','Custo de envio'],['packaging','Custo embalagem'],['itemFee','Taxa por item vendido'],['manualPrice','Preço de venda']];
  const pct: [keyof typeof d, string][] = [['commission','Comissão do canal'],['tax','Impostos'],['fixedPct','Custo fixo'],['profit','Lucro desejado']];
  for (const [k, label] of [...money, ...pct]) if ((d[k] as number) < 0) errors.push(`${label} não pode ser negativo.`);
  if (d.marketplace !== 'shopee') {
    if (d.marketplace !== 'tiktok' && d.shippingEnabled && d.shipping <= 0)
      errors.push('Informe o custo de envio. Ele é obrigatório para a maioria dos marketplaces.');
    if (d.commission + d.tax + d.fixedPct + d.profit >= 100)
      errors.push('A soma de comissão, imposto, custo fixo e lucro deve ser menor que 100%.');
  }
  errors.push(...validateRules(rules), ...validateRules(tiktokRules, 'TikTok - '));
  if (errors.length) return { ok: false, message: errors[0] };

  const baseCost = d.costProduct + d.shipping + d.packaging;
  const programEnabled = d.marketplace === 'tiktok' && !!data.tiktokShippingProgram;
  const programCap = Math.max(0, num(channelConfig.tiktokShippingCap ?? 50));
  const programRate = Math.min(100, Math.max(0, num(channelConfig.tiktokShippingRate ?? 6))) / 100;
  let price = 0, commission = d.commission, marketplaceFee = 0, ruleMessage = '';

  if (d.manualPrice > 0) {
    price = d.manualPrice;
    if (d.marketplace === 'shopee' || d.marketplace === 'tiktok') {
      const rule = findRule(d.marketplace === 'shopee' ? rules : tiktokRules, price);
      const nome = d.marketplace === 'shopee' ? 'Shopee' : 'TikTok';
      if (rule) { commission = rule.commission; marketplaceFee = rule.fee; ruleMessage = `Regra da ${nome === 'Shopee' ? 'Shopee' : 'TikTok'} aplicada ao preço informado.`; }
      else ruleMessage = `Preço manual fora das faixas cadastradas ${nome === 'Shopee' ? 'da Shopee' : 'do TikTok'}.`;
    } else { marketplaceFee = d.itemFee; ruleMessage = 'Preço manual aplicado.'; }
  } else if (d.marketplace === 'shopee') {
    let solved: { price: number; commission: number; marketplaceFee: number } | null = null;
    for (const rule of rules) {
      const denominator = 1 - (rule.commission + d.tax + d.fixedPct + d.profit) / 100;
      if (denominator <= 0) continue;
      const candidate = (baseCost + rule.fee) / denominator;
      if (candidate >= rule.min && (rule.max === null || candidate <= rule.max)) {
        solved = { price: candidate, commission: rule.commission, marketplaceFee: rule.fee }; break;
      }
    }
    if (!solved) return { ok: false, message: 'Não foi possível calcular o preço com as faixas cadastradas da Shopee.' };
    ({ price, commission, marketplaceFee } = solved); ruleMessage = 'Regra da Shopee aplicada.';
  } else if (d.marketplace === 'tiktok') {
    let solved: { price: number; commission: number; marketplaceFee: number } | null = null;
    for (const rule of tiktokRules) {
      const denominator = 1 - (rule.commission + d.tax + d.fixedPct + d.profit) / 100;
      if (denominator <= 0) continue;
      const uncappedDenominator = denominator - (programEnabled ? programRate : 0);
      const uncapped = uncappedDenominator > 0 ? (baseCost + rule.fee) / uncappedDenominator : Infinity;
      const required = programEnabled && uncapped * programRate > programCap
        ? (baseCost + rule.fee + programCap) / denominator : uncapped;
      const candidate = Math.max(Math.ceil((required - 1e-9) * 100) / 100, rule.min);
      if (rule.max === null || candidate <= rule.max) {
        solved = { price: candidate, commission: rule.commission, marketplaceFee: rule.fee }; break;
      }
    }
    if (!solved) return { ok: false, message: 'Não foi possível calcular o preço com as faixas cadastradas do TikTok.' };
    ({ price, commission, marketplaceFee } = solved); ruleMessage = 'Regra do TikTok aplicada.';
  } else {
    const denominator = 1 - (d.commission + d.tax + d.fixedPct + d.profit) / 100;
    if (denominator <= 0) return { ok: false, message: 'A soma de comissão, imposto, custo fixo e lucro deve ser menor que 100%.' };
    price = (baseCost + d.itemFee) / denominator;
    marketplaceFee = d.itemFee;
  }

  const commissionValue = price * commission / 100;
  const taxValue = price * d.tax / 100;
  const fixedValue = price * d.fixedPct / 100;
  const programFee = programEnabled ? Math.min(price * programRate, programCap) : 0;
  const costsTotal = commissionValue + taxValue + fixedValue + marketplaceFee + programFee;
  const totalCost = baseCost + costsTotal;
  const realProfit = price - totalCost;
  return {
    ok: true, message: '', ruleInfo: ruleMessage,
    result: {
      price, costPct: commission + d.tax + d.fixedPct + (price > 0 ? programFee / price * 100 : 0),
      totalCost, realProfit, realProfitPct: price > 0 ? realProfit / price * 100 : 0,
      baseCost, commissionValue, marketplaceFee, tiktokProgramFee: programFee,
      itemFee: d.itemFee, taxValue, fixedValue, costsTotal, commission,
    },
  };
}
