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
        'tiktokRules' => [
            ['min' => 0, 'max' => 49.99, 'commission' => 10, 'fee' => 4],
            ['min' => 50, 'max' => null, 'commission' => 6, 'fee' => 6],
        ],
    ];

    public static function calculate(array $data, array $channelConfig): array
    {
        $normalized = self::normalizePricingData($data);
        $rules = self::normalizeShopeeRules($channelConfig['shopeeRules'] ?? []);
        $tiktokRules = self::normalizeTikTokRules($channelConfig['tiktokRules'] ?? []);
        $validationErrors = self::validatePricingData($normalized, $rules, $tiktokRules);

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
        $programEnabled = $marketplace === 'tiktok' && !empty($data['tiktokShippingProgram']);
        $programCap = max(0, self::number($channelConfig['tiktokShippingCap'] ?? 50));
        $programRate = min(100, max(0, self::number($channelConfig['tiktokShippingRate'] ?? 6))) / 100;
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
            } elseif ($marketplace === 'tiktok') {
                $rule = self::findTikTokRule($tiktokRules, $price);
                if ($rule) {
                    $commission = $rule['commission'];
                    $marketplaceFee = $rule['fee'];
                    $ruleMessage = 'Regra do TikTok aplicada ao preço informado.';
                } else {
                    $ruleMessage = 'Preço manual fora das faixas cadastradas do TikTok.';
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
        } elseif ($marketplace === 'tiktok') {
            $solved = self::solveTikTokPrice($normalized, $tiktokRules, $programEnabled, $programCap, $programRate);
            if (!$solved) {
                return ['ok' => false, 'message' => 'Não foi possível calcular o preço com as faixas cadastradas do TikTok.'];
            }
            $price = $solved['price'];
            $commission = $solved['commission'];
            $marketplaceFee = $solved['marketplaceFee'];
            $ruleMessage = 'Regra do TikTok aplicada.';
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
        $programFee = $programEnabled ? min($price * $programRate, $programCap) : 0.0;
        $costsTotal = $commissionValue + $taxValue + $fixedValue + $marketplaceFee + $programFee;
        $totalCost = $baseCost + $costsTotal;
        $realProfit = $price - $totalCost;
        $realProfitPct = $price > 0 ? ($realProfit / $price) * 100 : 0;

        return [
            'ok' => true,
            'message' => '',
            'ruleInfo' => $ruleMessage,
            'result' => [
                'price' => $price,
                'costPct' => $commission + $tax + $fixedPct + ($price > 0 ? $programFee / $price * 100 : 0),
                'totalCost' => $totalCost,
                'realProfit' => $realProfit,
                'realProfitPct' => $realProfitPct,
                'baseCost' => $baseCost,
                'commissionValue' => $commissionValue,
                'marketplaceFee' => $marketplaceFee,
                'tiktokProgramFee' => $programFee,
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

    private static function normalizeTikTokRules(array $rules): array
    {
        if (!$rules) $rules = self::DEFAULT_CHANNEL_CONFIG['tiktokRules'];
        return self::normalizeShopeeRules($rules);
    }

    private static function validatePricingData(array $data, array $rules, array $tiktokRules): array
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
            if ($data['marketplace'] !== 'tiktok' && $data['shippingEnabled'] && $data['shipping'] <= 0) {
                $errors[] = 'Informe o custo de envio. Ele é obrigatório para a maioria dos marketplaces.';
            }

            $totalPercent = $data['commission'] + $data['tax'] + $data['fixedPct'] + $data['profit'];
            if ($totalPercent >= 100) {
                $errors[] = 'A soma de comissão, imposto, custo fixo e lucro deve ser menor que 100%.';
            }
        }

        return array_merge($errors, self::validateShopeeRules($rules), self::validateTikTokRules($tiktokRules));
    }

    private static function validateTikTokRules(array $rules): array
    {
        $errors = self::validateShopeeRules($rules);
        return array_map(static fn(string $error): string => str_replace('Faixa ', 'TikTok - faixa ', $error), $errors);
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

    private static function solveTikTokPrice(array $data, array $rules, bool $programEnabled, float $programCap, float $programRate): ?array
    {
        foreach ($rules as $rule) {
            $denominator = 1 - (($rule['commission'] + $data['tax'] + $data['fixedPct'] + $data['profit']) / 100);
            if ($denominator <= 0) continue;
            $uncappedDenominator = $denominator - ($programEnabled ? $programRate : 0);
            $uncapped = $uncappedDenominator > 0 ? (self::baseCost($data) + $rule['fee']) / $uncappedDenominator : INF;
            $required = $programEnabled && $uncapped * $programRate > $programCap
                ? (self::baseCost($data) + $rule['fee'] + $programCap) / $denominator
                : $uncapped;
            $price = max(ceil(($required - 1e-9) * 100) / 100, $rule['min']);
            if ($rule['max'] === null || $price <= $rule['max']) {
                return ['price' => $price, 'commission' => $rule['commission'], 'marketplaceFee' => $rule['fee']];
            }
        }
        return null;
    }

    private static function findTikTokRule(array $rules, float $price): ?array
    {
        return self::findShopeeRule($rules, $price);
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
