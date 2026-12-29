<?php
if (!defined('APP_INTERNAL')) {
    http_response_code(404);
    exit;
}

final class PricingCalculator
{
    public const DEFAULT_GENERAL_CONFIG = [
        'tax' => 8,
        'fixedPct' => 11,
    ];

    public const DEFAULT_CHANNEL_CONFIG = [
        'commissions' => [
            'ml' => 12.5,
            'ml-premium' => 16.5,
            'amazon' => 15,
            'magalu' => 16,
        ],
        'customChannels' => [],
        'shopeeRules' => [
            ['min' => 0, 'max' => 79.99, 'commission' => 20, 'fee' => 4],
            ['min' => 80, 'max' => 99.99, 'commission' => 14, 'fee' => 16],
            ['min' => 100, 'max' => 199.99, 'commission' => 14, 'fee' => 20],
            ['min' => 200, 'max' => 499.99, 'commission' => 14, 'fee' => 26],
            ['min' => 500, 'max' => null, 'commission' => 14, 'fee' => 26],
        ],
    ];

    public static function calculate(array $data, array $channelConfig): array
    {
        $normalized = self::normalizePricingData($data);
        $rules = self::normalizeShopeeRules($channelConfig['shopeeRules'] ?? []);
        $validationErrors = self::validatePricingData($normalized, $rules);

        if ($validationErrors) {
            return [
                'ok' => false,
                'message' => $validationErrors[0],
            ];
        }

        $marketplace = $normalized['marketplace'];
        $commission = $normalized['commission'];
        $tax = $normalized['tax'];
        $fixedPct = $normalized['fixedPct'];
        $profit = $normalized['profit'];
        $manualPrice = $normalized['manualPrice'];
        $itemFee = $normalized['itemFee'];
        $baseCost = self::baseCost($normalized);
        $price = 0.0;
        $marketplaceFee = 0.0;
        $ruleMessage = '';

        if ($manualPrice > 0) {
            $price = $manualPrice;
            if ($marketplace === 'shopee') {
                $rule = self::findShopeeRule($rules, $price);
                if ($rule) {
                    $commission = $rule['commission'];
                    $marketplaceFee = $rule['fee'];
                    $ruleMessage = 'Regra da Shopee aplicada ao preco informado.';
                } else {
                    $ruleMessage = 'Preço manual fora das faixas cadastradas da Shopee.';
                }
            } else {
                $marketplaceFee = $itemFee;
                $ruleMessage = 'Preço manual aplicado.';
            }
        } elseif ($marketplace === 'shopee') {
            $solved = self::solveShopeePrice($normalized, $rules);
            if (!$solved) {
                return [
                    'ok' => false,
                    'message' => 'Não foi possível calcular o preço com as faixas cadastradas da Shopee.',
                ];
            }

            $price = $solved['price'];
            $commission = $solved['commission'];
            $marketplaceFee = $solved['marketplaceFee'];
            $ruleMessage = 'Regra da Shopee aplicada.';
        } else {
            $totalPercent = ($commission + $tax + $fixedPct + $profit) / 100;
            $denominator = 1 - $totalPercent;

            if ($denominator <= 0) {
                return [
                    'ok' => false,
                    'message' => 'A soma de comissão, imposto, custo fixo e lucro deve ser menor que 100%.',
                ];
            }

            $price = ($baseCost + $itemFee) / $denominator;
            $marketplaceFee = $itemFee;
        }

        $commissionValue = $price * ($commission / 100);
        $taxValue = $price * ($tax / 100);
        $fixedValue = $price * ($fixedPct / 100);
        $costsTotal = $commissionValue + $taxValue + $fixedValue + $marketplaceFee;
        $totalCost = $baseCost + $costsTotal;
        $realProfit = $price - $totalCost;
        $realProfitPct = $price > 0 ? ($realProfit / $price) * 100 : 0;

        return [
            'ok' => true,
            'message' => '',
            'ruleInfo' => $ruleMessage,
            'result' => [
                'price' => $price,
                'costPct' => $commission + $tax + $fixedPct,
                'totalCost' => $totalCost,
                'realProfit' => $realProfit,
                'realProfitPct' => $realProfitPct,
                'baseCost' => $baseCost,
                'commissionValue' => $commissionValue,
                'marketplaceFee' => $marketplaceFee,
                'itemFee' => $itemFee,
                'taxValue' => $taxValue,
                'fixedValue' => $fixedValue,
                'costsTotal' => $costsTotal,
                'commission' => $commission,
            ],
        ];
    }

    public static function validateShopeeRules(array $rules): array
    {
        $errors = [];
        $normalized = self::normalizeShopeeRules($rules);

        usort($normalized, static function ($a, $b) {
            return $a['min'] <=> $b['min'];
        });

        foreach ($normalized as $idx => $rule) {
            $label = 'Faixa ' . ($idx + 1);
            if ($rule['min'] < 0 || $rule['fee'] < 0 || $rule['commission'] < 0) {
                $errors[] = "$label: valores não podem ser negativos.";
            }
            if ($rule['max'] !== null && $rule['max'] < $rule['min']) {
                $errors[] = "$label: máximo deve ser maior ou igual ao mínimo.";
            }
            if ($idx > 0) {
                $previous = $normalized[$idx - 1];
                if ($previous['max'] !== null && $rule['min'] <= $previous['max']) {
                    $errors[] = "$label: faixa sobreposta com a anterior.";
                }
                if ($previous['max'] !== null && $rule['min'] > $previous['max'] + 0.01) {
                    $errors[] = "$label: há um espaço sem cobertura antes desta faixa.";
                }
            }
        }

        return $errors;
    }

    private static function normalizePricingData(array $data): array
    {
        return [
            'marketplace' => trim((string)($data['marketplace'] ?? 'ml')),
            'commission' => self::number($data['commission'] ?? 0),
            'tax' => self::number($data['tax'] ?? 0),
            'fixedPct' => self::number($data['fixedPct'] ?? 0),
            'profit' => self::number($data['profit'] ?? 0),
            'costProduct' => self::number($data['costProduct'] ?? 0),
            'shipping' => self::number($data['shipping'] ?? 0),
            'shippingEnabled' => !array_key_exists('shippingEnabled', $data) || filter_var($data['shippingEnabled'], FILTER_VALIDATE_BOOLEAN),
            'packaging' => self::number($data['packaging'] ?? 0),
            'itemFee' => self::number($data['itemFee'] ?? 0),
            'manualPrice' => self::number($data['manualPrice'] ?? 0),
        ];
    }

    private static function normalizeShopeeRules(array $rules): array
    {
        if (!$rules) {
            $rules = self::DEFAULT_CHANNEL_CONFIG['shopeeRules'];
        }

        $normalized = [];
        foreach ($rules as $rule) {
            $max = $rule['max'] ?? null;
            $normalized[] = [
                'min' => self::number($rule['min'] ?? 0),
                'max' => $max === null || $max === '' ? null : self::number($max),
                'commission' => self::number($rule['commission'] ?? 0),
                'fee' => self::number($rule['fee'] ?? 0),
            ];
        }

        usort($normalized, static function ($a, $b) {
            return $a['min'] <=> $b['min'];
        });

        return $normalized;
    }

    private static function validatePricingData(array $data, array $rules): array
    {
        $errors = [];
        $moneyFields = [
            'costProduct' => 'Custo do produto',
            'shipping' => 'Custo de envio',
            'packaging' => 'Custo embalagem',
            'itemFee' => 'Taxa por item vendido',
            'manualPrice' => 'Preço de venda',
        ];
        $pctFields = [
            'commission' => 'Comissão do canal',
            'tax' => 'Impostos',
            'fixedPct' => 'Custo fixo',
            'profit' => 'Lucro desejado',
        ];

        foreach ($moneyFields as $key => $label) {
            if ($data[$key] < 0) {
                $errors[] = "$label não pode ser negativo.";
            }
        }

        foreach ($pctFields as $key => $label) {
            if ($data[$key] < 0) {
                $errors[] = "$label não pode ser negativo.";
            }
        }

        if ($data['marketplace'] !== 'shopee') {
            if ($data['shippingEnabled'] && $data['shipping'] <= 0) {
                $errors[] = 'Informe o custo de envio. Ele é obrigatório para a maioria dos marketplaces.';
            }

            $totalPercent = $data['commission'] + $data['tax'] + $data['fixedPct'] + $data['profit'];
            if ($totalPercent >= 100) {
                $errors[] = 'A soma de comissão, imposto, custo fixo e lucro deve ser menor que 100%.';
            }
        }

        return array_merge($errors, self::validateShopeeRules($rules));
    }

    private static function solveShopeePrice(array $data, array $rules): ?array
    {
        $baseCost = self::baseCost($data);

        foreach ($rules as $rule) {
            $totalPercent = ($rule['commission'] + $data['tax'] + $data['fixedPct'] + $data['profit']) / 100;
            $denominator = 1 - $totalPercent;
            if ($denominator <= 0) {
                continue;
            }

            $candidatePrice = ($baseCost + $rule['fee']) / $denominator;
            $max = $rule['max'];
            if ($candidatePrice >= $rule['min'] && ($max === null || $candidatePrice <= $max)) {
                return [
                    'price' => $candidatePrice,
                    'commission' => $rule['commission'],
                    'marketplaceFee' => $rule['fee'],
                ];
            }
        }

        return null;
    }

    private static function findShopeeRule(array $rules, float $price): ?array
    {
        foreach ($rules as $rule) {
            if ($price >= $rule['min'] && ($rule['max'] === null || $price <= $rule['max'])) {
                return $rule;
            }
        }

        return null;
    }

    private static function baseCost(array $data): float
    {
        return $data['costProduct'] + $data['shipping'] + $data['packaging'];
    }

    private static function number($value): float
    {
        if (is_numeric($value)) {
            return (float)$value;
        }

        return 0.0;
    }
}
