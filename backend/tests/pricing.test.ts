import { describe, expect, it } from 'vitest';
import { calculatePricing, DEFAULT_CHANNEL_CONFIG } from '../src/lib/pricing.js';

describe('precificação (paridade com PricingCalculator.php)', () => {
  it('Mercado Livre: preço = custo / (1 - percentuais)', () => {
    const r: any = calculatePricing({ marketplace: 'ml', commission: 12.5, tax: 8, fixedPct: 11, profit: 20, costProduct: 50, shipping: 10, packaging: 2 }, DEFAULT_CHANNEL_CONFIG);
    expect(r.ok).toBe(true);
    expect(r.result.price).toBeCloseTo(62 / 0.485, 6);
    expect(r.result.realProfitPct).toBeCloseTo(20, 6);
  });
  it('Shopee: pula faixa inviável e aplica a faixa de 80–99,99', () => {
    const r: any = calculatePricing({ marketplace: 'shopee', tax: 8, fixedPct: 11, profit: 20, costProduct: 30, shipping: 0, packaging: 0 }, DEFAULT_CHANNEL_CONFIG);
    expect(r.ok).toBe(true);
    expect(r.result.commission).toBe(14);
    expect(r.result.marketplaceFee).toBe(16);
    expect(r.result.price).toBeCloseTo(46 / 0.47, 6);
  });
  it('Shopee preço manual usa a faixa do preço informado', () => {
    const r: any = calculatePricing({ marketplace: 'shopee', manualPrice: 50, tax: 8, fixedPct: 11, costProduct: 20 }, DEFAULT_CHANNEL_CONFIG);
    expect(r.result.commission).toBe(20);
    expect(r.result.marketplaceFee).toBe(4);
    expect(r.ruleInfo).toContain('Shopee');
  });
  it('TikTok: arredonda para cima no centavo e aplica 2ª faixa', () => {
    const r: any = calculatePricing({ marketplace: 'tiktok', tax: 8, fixedPct: 11, profit: 20, costProduct: 20, shipping: 5 }, DEFAULT_CHANNEL_CONFIG);
    expect(r.ok).toBe(true);
    expect(r.result.price).toBe(56.37);
    expect(r.result.commission).toBe(6);
    expect(r.result.marketplaceFee).toBe(6);
  });
  it('TikTok programa de frete: taxa percentual com teto', () => {
    const r: any = calculatePricing({ marketplace: 'tiktok', tiktokShippingProgram: true, tax: 0, fixedPct: 0, profit: 0, costProduct: 100 }, DEFAULT_CHANNEL_CONFIG);
    expect(r.ok).toBe(true);
    expect(r.result.price).toBe(120.46);
    expect(r.result.tiktokProgramFee).toBeCloseTo(120.46 * 0.06, 6);
  });
  it('validações iguais às do PHP', () => {
    expect((calculatePricing({ marketplace: 'ml', costProduct: -1, shipping: 5 }, DEFAULT_CHANNEL_CONFIG) as any).message).toContain('não pode ser negativo');
    expect((calculatePricing({ marketplace: 'ml', costProduct: 10, shipping: 0 }, DEFAULT_CHANNEL_CONFIG) as any).message).toContain('custo de envio');
    expect((calculatePricing({ marketplace: 'amazon', commission: 60, tax: 20, fixedPct: 11, profit: 20, costProduct: 10, shipping: 5 }, DEFAULT_CHANNEL_CONFIG) as any).message).toContain('menor que 100%');
  });
});
