<?php
if (session_status() !== PHP_SESSION_ACTIVE) session_start();

$isDemoMode = !empty($_SESSION['demo_user']) && is_array($_SESSION['demo_user']);
if ($isDemoMode) {
    $user = $_SESSION['demo_user'];
    $isAdmin = true;
} else {
    session_write_close();
    require 'config.php';
    $user = app_require_internal_user($pdo);
    $isAdmin = app_is_admin($user);
}

header('Content-Type: text/html; charset=utf-8');

$storeRows = [
    ['loja' => 'BABY MARKETING', 'responsavel' => '', 'status' => 'Suspensa', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'SILVIA DINA SALAMON 07.130.931/0001-53'],
    ['loja' => 'BRINCAKI', 'responsavel' => 'Francini Moraes', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'BABY E HOME COMERCIO DE BRINQUEDOS LTDA 35.796.876/0001-70'],
    ['loja' => 'BH STORE (LOJA OFICIAL)', 'responsavel' => 'Gleidson Santos', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'MAGIC BABY COMERCIO DE BRINQUEDOS LTDA 42.590.665/0001-42'],
    ['loja' => 'KK TOYS', 'responsavel' => 'Julia Bastos', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'NASH INDUSTRIA E CONFECCOES LTDA 33.066.006/0001-10'],
    ['loja' => 'BEST OFERTA', 'responsavel' => 'Gleidson Santos', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'JS COMERCIO DE BRINQUEDOS LTDA 33.194.319/0001-54'],
    ['loja' => 'SALOMARKET', 'responsavel' => 'Julia Bastos', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'KOTEL COMERCIAL LTDA 28.250.831/0001-30'],
    ['loja' => 'BABY FUN', 'responsavel' => 'Francini Moraes', 'status' => 'Ativo', 'marketplace' => 'Mercado Livre', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'R.R COMERCIO DE BRINQUEDOS LTDA 40.020.957/0001-14'],
    ['loja' => 'BH / SALOMARKET', 'responsavel' => '', 'status' => 'Restricao, Ativo', 'marketplace' => 'Shopee', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'M R V D COMERCIO DE BRINQUEDOS EIRELI 39.592.275/0001-05'],
    ['loja' => 'KD BRINQUEDOS (KDKIDSEBABY)', 'responsavel' => 'Francini Moraes', 'status' => 'Ativo', 'marketplace' => 'Shopee', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'KD COMERCIO DE BRINQUEDOS EIRELI 39.591.812/0001-94'],
    ['loja' => 'KBRINQUEDOS - KOTEL', 'responsavel' => 'Julia Bastos', 'status' => 'Ativo', 'marketplace' => 'Shopee', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'KOTEL COMERCIAL EIRELI 28.250.831/0001-30'],
    ['loja' => 'BH.STORE', 'responsavel' => '', 'status' => 'Ativo', 'marketplace' => 'Site (Nuvem Shope)', 'envios' => 'Transportadora', 'erp' => 'Aton - AmbarX', 'cnpj' => 'SILVIA DINA SALAMON 07.130.931/0001-53'],
    ['loja' => 'BEST OFERTA', 'responsavel' => 'Matheus Pereira', 'status' => 'Ativo', 'marketplace' => 'Magalu', 'envios' => 'Full, Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'S.E.L.Y. COMERCIO DE BRINQUEDOS LTDA 39.915.999/0001-34'],
    ['loja' => 'SALOMARKETSTORE', 'responsavel' => 'Matheus Pereira', 'status' => 'Ativo', 'marketplace' => 'Magalu', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'R S L Y COMERCIO DE BRINQUEDOS LTDA 41.298.115/0001-91'],
    ['loja' => 'MAMAEUQUEROS2', 'responsavel' => 'Matheus Pereira', 'status' => 'Suspensa', 'marketplace' => 'Magalu', 'envios' => 'Coleta', 'erp' => 'Aton - AmbarX', 'cnpj' => 'SILVIA DINA SALAMON 07.130.931/0001-53'],
    ['loja' => 'SALONET (administrativo@bhstore.com.br)', 'responsavel' => 'Matheus Pereira', 'status' => 'Ativo', 'marketplace' => 'Amazon', 'envios' => 'FBA (Fulfillment by Amazon), DBA Amazon (Coleta)', 'erp' => 'Aton - AmbarX', 'cnpj' => ''],
    ['loja' => 'BH.STORE (mfuter.kotel@gmail.com)', 'responsavel' => 'Matheus Pereira', 'status' => 'Ativo', 'marketplace' => 'Amazon', 'envios' => 'DBA Amazon (Coleta)', 'erp' => 'Aton - AmbarX', 'cnpj' => ''],
    ['loja' => 'SSB BRINQUEDOS (scbrinquedos1826@gmail.com)', 'responsavel' => 'Matheus Pereira', 'status' => 'Ativo', 'marketplace' => 'Amazon', 'envios' => 'Correios, DBA Amazon (Coleta)', 'erp' => 'Aton - AmbarX', 'cnpj' => ''],
    ['loja' => 'BH STORE TEMU', 'responsavel' => '', 'status' => 'Suspensa', 'marketplace' => 'Temu', 'envios' => '', 'erp' => 'bling!', 'cnpj' => 'SSB COMERCIO DE BRINQUEDOS LTDA 40.087.460/0001-13'],
    ['loja' => 'SSB BRINQUEDOS', 'responsavel' => 'Francini Moraes', 'status' => 'Ativo', 'marketplace' => 'Shopee', 'envios' => 'Coleta, Full', 'erp' => 'Aton - AmbarX', 'cnpj' => 'SSB COMERCIO DE BRINQUEDOS LTDA 40.087.460/0001-13'],
    ['loja' => 'BHS BRINQUEDOS (NASH!)', 'responsavel' => '', 'status' => '', 'marketplace' => 'Shopee', 'envios' => '', 'erp' => '', 'cnpj' => 'B.H. EZER COMERCIO DE PRODUTOS LTDA 38.715.608/0001-75'],
    ['loja' => 'BH STORE (TIKTOK)', 'responsavel' => 'Julia Bastos', 'status' => 'Ativo', 'marketplace' => 'tiktok', 'envios' => '', 'erp' => '', 'cnpj' => 'R.R COMERCIO DE BRINQUEDOS LTDA 40.020.957/0001-14'],
];

if (!$isDemoMode && isset($pdo)) {
    require_once __DIR__ . '/store-accounts-lib.php';
    $storeRows = store_account_rows($pdo);
}

$storeTotals = [
    'total' => count($storeRows),
    'ativas' => count(array_filter($storeRows, static fn($row) => stripos((string)$row['status'], 'Ativo') !== false)),
    'suspensas' => count(array_filter($storeRows, static fn($row) => stripos((string)$row['status'], 'Suspensa') !== false)),
    'restricoes' => count(array_filter($storeRows, static fn($row) => stripos((string)$row['status'], 'Restricao') !== false)),
    'sem_responsavel' => count(array_filter($storeRows, static fn($row) => trim((string)$row['responsavel']) === '')),
];
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Precificador Interno</title>
<script>
  document.documentElement.dataset.theme = localStorage.getItem("pricingTheme") || "light";
  document.documentElement.dataset.layout = localStorage.getItem("pricingLayout") || "classic";
</script>
<link rel="stylesheet" href="styles-copy-price.css?v=20261002-compra-ideal" />
<link rel="stylesheet" href="marketplace-identity.css?v=20261204-4" />
<link rel="stylesheet" href="menu-lateral.css?v=20261127-margens" />
<script defer src="https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js"></script>
</head>

<?php
$bodyClasses = [];
$bodyClasses[] = 'compact-pricing';
if (($_GET['nograph'] ?? '') === '1') $bodyClasses[] = 'no-graph-demo';
?>
<body class="<?php echo htmlspecialchars(implode(' ', $bodyClasses), ENT_QUOTES, 'UTF-8'); ?>" data-user-role="<?php echo $isAdmin ? 'admin' : 'user'; ?>" data-demo-mode="<?php echo $isDemoMode ? '1' : '0'; ?>">
  <div class="container service-page">
    <section class="service-hero">
      <div>
        <div class="profile-breadcrumb"><span>Ferramentas</span><span>›</span><span>Precificador</span></div>
        <h1>Precificador Interno</h1>
        <p>Calcule o preco ideal do produto e acompanhe a margem em tempo real.</p>
      </div>
      <div class="header-actions">
        <div class="layout-toggle" role="group" aria-label="Layout da tela">
          <button class="active" type="button" data-layout-choice="classic">Clássico</button>
          <button type="button" data-layout-choice="compact">Compacto</button>
        </div>
        <div class="theme-toggle" role="group" aria-label="Tema da tela">
          <button class="active" type="button" data-theme-choice="light" aria-label="Usar tema claro">
            <span class="theme-icon" aria-hidden="true">☼</span>
          </button>
          <button type="button" data-theme-choice="dark" aria-label="Usar tema escuro">
            <span class="theme-icon" aria-hidden="true">☾</span>
          </button>
        </div>
        <?php if ($isAdmin): ?><a class="secondary-link" href="admin.php">Administrador</a><?php endif; ?>
        <a class="primary-link" href="logout.php">Sair</a>
      </div>
    </section>

    <div class="tabs service-tabs">
      <div class="sidebar-brand"><span class="sidebar-logo">P</span><span><strong>Precificador</strong><small>Área de trabalho</small></span></div>
      <div class="sidebar-label">Operação</div>
      <button id="tabBtnPricing" class="tab-btn active" type="button"><i data-lucide="calculator" aria-hidden="true"></i><span>Precificação</span></button>
      <button id="tabBtnPurchase" class="tab-btn" type="button"><i data-lucide="shopping-cart" aria-hidden="true"></i><span>Compra ideal</span></button>
      <?php if ($isAdmin): ?><button id="tabBtnProducts" class="tab-btn" type="button"><i data-lucide="package" aria-hidden="true"></i><span>Produtos</span></button><?php endif; ?>
      <button id="tabBtnStores" class="tab-btn" type="button"><i data-lucide="store" aria-hidden="true"></i><span>Lojas</span></button>
      <div class="sidebar-label sidebar-administration">Administração</div>
      <button id="tabBtnConfig" class="tab-btn" type="button"><i data-lucide="settings-2" aria-hidden="true"></i><span>Configuração de canal</span></button>
      <button id="tabBtnGeneral" class="tab-btn" type="button"><i data-lucide="sliders-horizontal" aria-hidden="true"></i><span>Configurações gerais</span></button>
    </div>

    <section id="tabPricing" class="tab-panel active">
      <div class="mobile-pricing-switch" aria-label="Alternar visualizacao da precificacao">
        <button class="active" type="button" data-mobile-pricing-view="inputs">Entradas</button>
        <button type="button" data-mobile-pricing-view="result">Resultado</button>
      </div>

      <div class="grid service-grid">

        <section class="card service-input-card">
          <div class="marketplace-identity-header"><h2>Entradas</h2><div class="marketplace-identity" id="marketplaceIdentity"><img id="marketplaceIdentityLogo" alt="" hidden /><span id="marketplaceIdentityName"></span></div></div>
          <div class="form-section-label">Produto</div>

          <div class="row autocomplete-row product-lookup-row">
            <label for="sku">SKU</label>
            <div class="autocomplete-field">
              <input id="sku" type="text" placeholder="Digite ou busque o SKU" autocomplete="off" />
              <div class="autocomplete-list" id="skuSuggestions"></div>
            </div>
          </div>

          <div class="row product-lookup-row">
            <label for="productName">Nome do produto</label>
            <div class="autocomplete-field">
              <input id="productName" type="text" value="Produto Exemplo" autocomplete="off" />
              <div class="autocomplete-list" id="productNameSuggestions"></div>
            </div>
          </div>

          <div class="row">
            <label for="costProduct">Custo do produto</label>
            <div class="input-shell">
              <span>R$</span>
              <input id="costProduct" type="text" value="36,95" />
            </div>
          </div>

          <div class="row">
            <label for="packaging">Custo embalagem</label>
            <div class="input-shell">
              <span>R$</span>
              <input id="packaging" type="text" value="0,00" />
            </div>
          </div>

          <hr class="sep-dash" />
          <div class="form-section-label">Marketplace e vendas</div>

          <div class="row">
            <label for="marketplace">Marketplace</label>
            <select id="marketplace">
              <option value="ml">Mercado Livre (Clássico)</option>
              <option value="ml-premium">Mercado Livre (Premium)</option>
              <option value="shopee">Shopee</option>
              <option value="amazon">Amazon</option>
              <option value="magalu">Magalu</option>
            </select>
          </div>

          <div class="row">
            <label for="commission">Comissão do canal</label>
            <div class="input-shell suffix">
              <input id="commission" type="text" value="12,50" />
              <span>%</span>
            </div>
          </div>

          <div class="row conditional-row" id="itemFeeRow">
            <label for="itemFee">Taxa por item vendido</label>
            <div class="input-shell">
              <span>R$</span>
              <input id="itemFee" type="text" value="0,00" readonly />
            </div>
          </div>
          <div id="tiktokProgramRow" style="display:none"><label><input id="tiktokProgram" type="checkbox" style="width:auto;min-height:0" /> Programa de frete grátis</label><small> Taxa adicional configurada no canal, limitada por produto.</small></div>

          <div class="row">
            <label for="shipping">Custo de Envio</label>
            <div class="input-shell toggle-input-shell" id="shippingShell">
              <button id="shippingToggle" class="field-toggle active" type="button" aria-label="Usar custo de envio no cálculo" aria-pressed="true"></button>
              <span>R$</span>
              <input id="shipping" type="text" value="7,95" />
            </div>
          </div>

          <div class="notice" id="shippingNotice">
            Informe o custo dos envios. Ele é obrigatório para a maioria dos marketplaces.
          </div>

          <hr class="sep-dash" />
          <div class="form-section-label">Impostos e lucro</div>

          <div class="row">
            <label for="tax">Impostos (%)</label>
            <div class="input-shell suffix">
              <input id="tax" type="text" value="8,00" />
              <span>%</span>
            </div>
          </div>

          <div class="row">
            <label for="fixedPct">Custo fixo</label>
            <div class="input-shell suffix">
              <input id="fixedPct" type="text" value="11,00" />
              <span>%</span>
            </div>
          </div>

          <div class="row">
            <label for="profit">Lucro desejado</label>
            <div class="input-shell suffix">
              <input id="profit" type="text" value="10,00" />
              <span>%</span>
            </div>
          </div>

          <hr class="sep-dash" />

          <div class="row">
            <label for="manualPrice">Preço de venda (opcional)</label>
            <div class="input-shell">
              <span>R$</span>
              <input id="manualPrice" type="text" value="0,00" />
            </div>
          </div>

          <div class="actions">
            <button id="saveProductBtn" type="button">Salvar produto</button>
            <button id="newProductBtn" class="secondary-link" type="button">Novo produto</button>
          </div>

          <div class="small">Dados salvos na sua conta e no navegador.</div>
        </section>

        <div id="serviceSplitter" class="service-splitter" role="separator" aria-label="Redimensionar painéis" aria-orientation="vertical" tabindex="0">
          <span></span>
        </div>

        <section class="card service-result-card">
          <div class="section-heading">
            <div>
              <h2>Resultado</h2>
              <p>Resumo da precificação</p>
            </div>
          </div>

          <div class="summary result-summary">
            <div class="kpi featured copyable-kpi">
              <div class="label">Preço de venda</div>
              <div class="value copy-price-value">
                <span id="priceOut">R$ 0,00</span>
                <button id="copyPriceBtn" class="copy-price-btn" type="button" aria-label="Copiar preço de venda" title="Copiar preço de venda">
                  <span aria-hidden="true"></span>
                </button>
              </div>
              <small id="copyPriceHint">Sugestão ideal</small>
            </div>
            <div class="kpi success-kpi"><div class="label">Lucro real</div><div class="value" id="realProfitOut">R$ 0,00</div><small id="profitHint">Margem de lucro</small></div>
            <div class="kpi"><div class="label">Total custo</div><div class="value" id="totalCostOut">R$ 0,00</div><small>Custo total do produto</small></div>
            <div class="kpi"><div class="label">Total custos (%)</div><div class="value" id="costPctOut">0,00%</div><small>Percentual sobre preço</small></div>
            <div class="kpi"><div class="label">Lucro em %</div><div class="value" id="realProfitPctOut">0,00%</div><small>Margem de lucro</small></div>
          </div>

          <button id="toggleCompositionBtn" class="composition-toggle" type="button" aria-expanded="false">Ver composição do preço</button>

          <div class="price-composition" id="priceCompositionPanel">
            <div>
              <h3>Composição do preço</h3>
              <div class="donut-chart" id="priceDonut" aria-label="Composição visual do preço"></div>
            </div>
            <div class="composition-list" id="compositionList"></div>
          </div>

          <table class="result-table">
            <thead><tr><th>Componente</th><th>Valor</th></tr></thead>
            <tbody>
              <tr><td>Total (Custo Produto + Custo de Envio + Embalagem)</td><td id="lineBaseCost">R$ 0,00</td></tr>
              <tr><td>Comissão marketplace</td><td id="lineCommission">R$ 0,00</td></tr>
              <tr><td>Taxa fixa do canal</td><td id="lineMarketplaceFee">R$ 0,00</td></tr>
              <tr id="tiktokProgramDetailRow" style="display:none"><td>Programa de frete grátis TikTok</td><td id="lineTikTokProgram">Não aplicado</td></tr>
              <tr><td>Impostos</td><td id="lineTax">R$ 0,00</td></tr>
              <tr><td>Custo fixo</td><td id="lineFixedPct">R$ 0,00</td></tr>
              <tr><td><strong>Total custos</strong></td><td id="lineCostsTotal"><strong>R$ 0,00</strong></td></tr>
              <tr><td><strong>Total custo</strong></td><td id="lineTotalCost"><strong>R$ 0,00</strong></td></tr>
            </tbody>
          </table>

          <div class="small" id="ruleInfo"></div>
          <div class="small" id="formulaInfo"></div>
          <div class="warn" id="warnBox"></div>
        </section>

        <section class="card full saved-products-card">
          <div class="section-heading">
            <div>
              <h2>Produtos precificados</h2>
              <p>Gerencie, filtre e exporte os produtos precificados cadastrados.</p>
            </div>
          </div>

          <div class="toolbar">
            <div class="filters">
              <input id="productSearch" type="search" placeholder="Buscar produto precificado salvo" />
              <select id="marketplaceFilter">
                <option value="">Todos os marketplaces</option>
              </select>
            </div>

            <div class="actions">
              <button id="exportCsvBtn" type="button">Exportar CSV</button>
              <button id="exportDataBtn" type="button">Backup JSON</button>
              <button id="deleteSelectedBtn" class="danger" type="button" disabled>Remover selecionados</button>

              <select id="importMode">
                <option value="merge">Somar importação</option>
                <option value="replace">Substituir produtos</option>
              </select>

              <button id="importDataBtn" type="button">Importar JSON</button>
              <input id="importDataInput" class="ghost-input" type="file" accept="application/json,.json" />
            </div>
          </div>

          <div class="status" id="statusBox"></div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th class="select-col"><input id="selectAllProducts" type="checkbox" aria-label="Selecionar produtos visíveis"></th>
                  <th><button class="sort-btn" data-sort-key="marketplace">Marketplace</button></th>
                  <th><button class="sort-btn" data-sort-key="productName">Nome do produto</button></th>
                  <th><button class="sort-btn" data-sort-key="price">Preço de Vendas</button></th>
                  <th><button class="sort-btn" data-sort-key="profit">Lucro Real</button></th>
                  <th><button class="sort-btn" data-sort-key="profitPct">Lucro em %</button></th>
                  <th><button class="sort-btn" data-sort-key="date">Data</button></th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody id="productsTableBody"></tbody>
            </table>
          </div>
        </section>

      </div>
    </section>

    <section id="tabPurchase" class="tab-panel">
      <div class="purchase-ideal-page">
        <section class="card purchase-ideal-card">
          <div class="section-heading">
            <div>
              <h2>Compra ideal</h2>
              <p>Informe o preço de venda e veja o custo máximo de compra para manter a margem.</p>
            </div>
            <span class="purchase-badge">Cálculo inverso</span>
          </div>

          <div class="purchase-history-form">
            <div class="row">
              <label for="purchaseProductName">Nome do produto</label>
              <input id="purchaseProductName" type="text" placeholder="Ex.: Berço Joly Cinza" autocomplete="off" />
            </div>
            <div class="row">
              <label for="purchaseProductLink">Link da página</label>
              <input id="purchaseProductLink" type="url" placeholder="https://..." autocomplete="off" />
            </div>
            <div class="actions purchase-history-actions">
              <button id="savePurchaseAnalysisBtn" type="button">Salvar análise</button>
              <button id="clearPurchaseAnalysisBtn" class="secondary-link" type="button">Limpar</button>
            </div>
          </div>

          <div class="purchase-layout">
            <div class="purchase-inputs">
              <div class="row">
                <label for="purchaseMarketplace">Marketplace</label>
                <select id="purchaseMarketplace">
                  <option value="ml">Mercado Livre (Clássico)</option>
                  <option value="ml-premium">Mercado Livre (Premium)</option>
                  <option value="shopee">Shopee</option>
                  <option value="amazon">Amazon</option>
                  <option value="magalu">Magalu</option>
                </select>
              </div>

              <div class="row">
                <label for="purchaseSalePrice">Preço de venda</label>
                <div class="input-shell">
                  <span>R$</span>
                  <input id="purchaseSalePrice" type="text" value="100,00" />
                </div>
              </div>

              <div class="row">
                <label for="purchaseCommission">Comissão do canal</label>
                <div class="input-shell suffix">
                  <input id="purchaseCommission" type="text" value="12,50" />
                  <span>%</span>
                </div>
              </div>

              <div class="row">
                <label for="purchaseItemFee">Taxa fixa do canal</label>
                <div class="input-shell">
                  <span>R$</span>
                  <input id="purchaseItemFee" type="text" value="0,00" />
                </div>
              </div>

              <div class="row">
                <label for="purchaseShipping">Custo de envio</label>
                <div class="input-shell">
                  <span>R$</span>
                  <input id="purchaseShipping" type="text" value="7,95" />
                </div>
              </div>
              <div id="purchaseTikTokProgramRow" style="display:none"><label><input id="purchaseTikTokProgram" type="checkbox" style="width:auto;min-height:0" /> Programa de frete grátis</label><small> Taxa adicional configurada no canal, limitada por produto.</small></div>

              <div class="row">
                <label for="purchasePackaging">Custo embalagem</label>
                <div class="input-shell">
                  <span>R$</span>
                  <input id="purchasePackaging" type="text" value="0,00" />
                </div>
              </div>

              <hr class="sep-dash" />

              <div class="row">
                <label for="purchaseTax">Impostos (%)</label>
                <div class="input-shell suffix">
                  <input id="purchaseTax" type="text" value="8,00" />
                  <span>%</span>
                </div>
              </div>

              <div class="row">
                <label for="purchaseFixedPct">Custo fixo (%)</label>
                <div class="input-shell suffix">
                  <input id="purchaseFixedPct" type="text" value="11,00" />
                  <span>%</span>
                </div>
              </div>

              <div class="row">
                <label for="purchaseProfit">Lucro desejado (%)</label>
                <div class="input-shell suffix">
                  <input id="purchaseProfit" type="text" value="10,00" />
                  <span>%</span>
                </div>
              </div>
            </div>

            <div class="purchase-result">
              <div class="purchase-main-result">
                <span>Custo máximo de compra</span>
                <strong id="purchaseMaxCost">R$ 0,00</strong>
                <small id="purchaseStatus">Valor limite para manter a margem planejada.</small>
              </div>

              <div class="purchase-kpis">
                <div><span>Lucro planejado</span><strong id="purchaseProfitValue">R$ 0,00</strong></div>
                <div><span>Custos do canal</span><strong id="purchaseChannelCosts">R$ 0,00</strong></div>
                <div><span>% comprometido</span><strong id="purchaseTotalPct">0,00%</strong></div>
              </div>

              <table class="result-table purchase-summary-table">
                <thead><tr><th>Componente</th><th>Valor</th><th>% venda</th></tr></thead>
                <tbody>
                  <tr><td>Preço de venda informado</td><td id="purchaseLineSale">R$ 0,00</td><td>100,00%</td></tr>
                  <tr><td>Comissão marketplace</td><td id="purchaseLineCommission">R$ 0,00</td><td id="purchaseLineCommissionPct">0,00%</td></tr>
                  <tr><td>Taxa fixa do canal</td><td id="purchaseLineFee">R$ 0,00</td><td id="purchaseLineFeePct">0,00%</td></tr>
                  <tr id="purchaseTikTokProgramDetailRow" style="display:none"><td>Programa de frete grátis TikTok</td><td id="purchaseLineTikTokProgram">Não aplicado</td><td id="purchaseLineTikTokProgramPct">—</td></tr>
                  <tr><td id="purchaseLineShippingLabel">Frete</td><td id="purchaseLineShipping">R$ 0,00</td><td id="purchaseLineShippingPct">0,00%</td></tr>
                  <tr><td>Embalagem</td><td id="purchaseLinePackaging">R$ 0,00</td><td id="purchaseLinePackagingPct">0,00%</td></tr>
                  <tr><td>Impostos</td><td id="purchaseLineTax">R$ 0,00</td><td id="purchaseLineTaxPct">0,00%</td></tr>
                  <tr><td>Custo fixo</td><td id="purchaseLineFixed">R$ 0,00</td><td id="purchaseLineFixedPct">0,00%</td></tr>
                  <tr><td>Lucro desejado</td><td id="purchaseLineProfit">R$ 0,00</td><td id="purchaseLineProfitPct">0,00%</td></tr>
                  <tr class="purchase-final-row"><td><strong>Custo máximo de compra</strong></td><td id="purchaseLineMaxCost"><strong>R$ 0,00</strong></td><td id="purchaseLineMaxCostPct">0,00%</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="purchase-history-card">
            <div class="section-heading">
              <div>
                <h2>Produtos analisados</h2>
                <p>Histórico das simulações salvas com nome do produto e link da página.</p>
              </div>
              <div class="actions">
                <button id="exportPurchaseHistoryBtn" class="secondary-link" type="button">Exportar CSV</button>
                <button id="clearPurchaseHistoryBtn" class="danger" type="button">Limpar histórico</button>
              </div>
            </div>

            <div class="table-wrap purchase-history-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Produto</th>
                    <th>Marketplace</th>
                    <th>Venda</th>
                    <th>Compra ideal</th>
                    <th>Lucro %</th>
                    <th>Link</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody id="purchaseHistoryBody"></tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </section>

    <section id="tabConfig" class="tab-panel">
      <div class="grid">

        <section class="card">
          <h2>Configurações de canal</h2>

          <div class="row">
            <label for="configMlCommission">Comissão Mercado Livre</label>
            <div class="input-shell suffix"><input id="configMlCommission" type="text" value="12,50" /><span>%</span></div>
          </div>

          <div class="row">
            <label for="configMlPremiumCommission">Comissão Mercado Livre Premium</label>
            <div class="input-shell suffix"><input id="configMlPremiumCommission" type="text" value="16,50" /><span>%</span></div>
          </div>

          <div class="row">
            <label for="configAmazonCommission">Comissão Amazon</label>
            <div class="input-shell suffix"><input id="configAmazonCommission" type="text" value="15,00" /><span>%</span></div>
          </div>

          <div class="row">
            <label for="configMagaluCommission">Comissão Magalu</label>
            <div class="input-shell suffix"><input id="configMagaluCommission" type="text" value="16,00" /><span>%</span></div>
          </div>

          <div class="table-wrap">
            <table>
              <thead><tr><th>Nome do canal</th><th>Comissão (%)</th><th>Taxa por item vendido (R$)</th><th>Ação</th></tr></thead>
              <tbody id="customChannelsConfigBody"></tbody>
            </table>
          </div>

          <div class="actions">
            <button id="addConfigCustomChannelBtn" type="button">Adicionar canal</button>
            <button id="saveCommissionsBtn" type="button">Salvar</button>
          </div>
        </section>

        <section class="card full">
          <h2>Shopee por faixa de preço final (máx vazio = sem limite).</h2>

          <div class="table-wrap">
            <table>
              <thead><tr><th>Faixa</th><th>Mín (R$)</th><th>Máx (R$)</th><th>Comissão (%)</th><th>Taxa fixa (R$)</th></tr></thead>
              <tbody>
                <tr><td>1</td><td><input id="cfgShopeeMin0" type="text" value="0,00" /></td><td><input id="cfgShopeeMax0" type="text" value="79,99" /></td><td><input id="cfgShopeeCom0" type="text" value="20,00" /></td><td><input id="cfgShopeeFee0" type="text" value="4,00" /></td></tr>
                <tr><td>2</td><td><input id="cfgShopeeMin1" type="text" value="80,00" /></td><td><input id="cfgShopeeMax1" type="text" value="99,99" /></td><td><input id="cfgShopeeCom1" type="text" value="14,00" /></td><td><input id="cfgShopeeFee1" type="text" value="16,00" /></td></tr>
                <tr><td>3</td><td><input id="cfgShopeeMin2" type="text" value="100,00" /></td><td><input id="cfgShopeeMax2" type="text" value="199,99" /></td><td><input id="cfgShopeeCom2" type="text" value="14,00" /></td><td><input id="cfgShopeeFee2" type="text" value="20,00" /></td></tr>
                <tr><td>4</td><td><input id="cfgShopeeMin3" type="text" value="200,00" /></td><td><input id="cfgShopeeMax3" type="text" value="499,99" /></td><td><input id="cfgShopeeCom3" type="text" value="14,00" /></td><td><input id="cfgShopeeFee3" type="text" value="26,00" /></td></tr>
                <tr><td>5</td><td><input id="cfgShopeeMin4" type="text" value="500,00" /></td><td><input id="cfgShopeeMax4" type="text" value="" placeholder="infinito" /></td><td><input id="cfgShopeeCom4" type="text" value="14,00" /></td><td><input id="cfgShopeeFee4" type="text" value="26,00" /></td></tr>
              </tbody>
            </table>
          </div>

          <div class="actions">
            <button id="saveShopeeRulesBtn" type="button">Salvar</button>
            <button id="resetConfigBtn" type="button">Restaurar padrão</button>
          </div>
        </section>

        <section class="card full">
          <h2>TikTok Shop por faixa de preço final (máx vazio = sem limite).</h2>
          <p class="muted">A comissão e a taxa fixa são aplicadas automaticamente ao resultado da faixa de preço.</p>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Faixa</th><th>Mín (R$)</th><th>Máx (R$)</th><th>Comissão (%)</th><th>Taxa fixa por item (R$)</th></tr></thead>
              <tbody>
                <tr><td>1</td><td><input id="cfgTikTokMin0" type="text" value="0,00" /></td><td><input id="cfgTikTokMax0" type="text" value="49,99" /></td><td><input id="cfgTikTokCom0" type="text" value="10,00" /></td><td><input id="cfgTikTokFee0" type="text" value="4,00" /></td></tr>
                <tr><td>2</td><td><input id="cfgTikTokMin1" type="text" value="50,00" /></td><td><input id="cfgTikTokMax1" type="text" value="" placeholder="infinito" /></td><td><input id="cfgTikTokCom1" type="text" value="6,00" /></td><td><input id="cfgTikTokFee1" type="text" value="6,00" /></td></tr>
              </tbody>
            </table>
          </div>
          <div class="row"><label for="cfgTikTokShippingRate">Taxa do programa de frete grátis</label><div class="input-shell"><input id="cfgTikTokShippingRate" type="text" value="6,00" /><span>%</span></div></div>
          <div class="row"><label for="cfgTikTokShippingCap">Teto da taxa de frete grátis por produto</label><div class="input-shell"><span>R$</span><input id="cfgTikTokShippingCap" type="text" value="50,00" /></div></div>
          <div class="actions"><button id="saveTikTokRulesBtn" type="button">Salvar regras do TikTok</button></div>
        </section>

      </div>
    </section>

    <section id="tabGeneral" class="tab-panel">
      <div class="grid">

        <section class="card">
          <h2>Configurações gerais da precificação</h2>
          <div class="small">Esses valores alteram automaticamente os campos Impostos e Custo fixo na aba Precificação.</div>

          <div class="row">
            <label for="generalTax">Impostos (%)</label>
            <div class="input-shell suffix">
              <input id="generalTax" type="text" value="8,00" />
              <span>%</span>
            </div>
          </div>

          <div class="row">
            <label for="generalFixedPct">Custo fixo (%)</label>
            <div class="input-shell suffix">
              <input id="generalFixedPct" type="text" value="11,00" />
              <span>%</span>
            </div>
          </div>

          <div class="actions">
            <button id="saveGeneralBtn" type="button">Salvar</button>
          </div>
        </section>

      </div>
    </section>

    <section id="tabStores" class="tab-panel">
      <div class="store-map-page">
        <section class="card full store-map-card">
          <div class="section-heading">
            <div>
              <h2>Gestao de lojas</h2>
              <p>Responsaveis, canais, envios e CNPJ principal em uma visao unica.</p>
            </div>
            <div class="actions store-map-actions">
              <?php if ($isAdmin): ?>
              <button id="storeAddBtn" type="button">Nova loja</button>
              <?php if (!$isDemoMode): ?><a class="secondary-link" href="store-export.php">Baixar Excel</a><?php endif; ?>
              <?php endif; ?>
              <button id="storeClearFilters" class="secondary-link" type="button">Limpar filtros</button>
            </div>
          </div>

          <div class="store-summary-bar">
            <span>Total <strong id="storeVisibleCount"><?php echo (int)$storeTotals['total']; ?></strong></span>
            <span class="store-summary-sep">|</span>
            <span>Ativas <strong><?php echo (int)$storeTotals['ativas']; ?></strong></span>
            <span class="store-summary-sep">|</span>
            <span>Suspensas <strong><?php echo (int)$storeTotals['suspensas']; ?></strong></span>
            <span class="store-summary-sep">|</span>
            <span>Restricao <strong><?php echo (int)$storeTotals['restricoes']; ?></strong></span>
            <span class="store-summary-sep">|</span>
            <span>Sem responsavel <strong><?php echo (int)$storeTotals['sem_responsavel']; ?></strong></span>
          </div>

          <div class="store-filter-bar">
            <input id="storeSearch" type="search" placeholder="Buscar loja, responsavel ou CNPJ" autocomplete="off" />
            <select id="storeStatusFilter" aria-label="Filtrar status">
              <option value="">Todos os status</option>
              <option value="ativo">Ativo</option>
              <option value="suspensa">Suspensa</option>
              <option value="restricao">Restricao</option>
              <option value="sem-status">Sem status</option>
            </select>
            <select id="storeMarketplaceFilter" aria-label="Filtrar marketplace">
              <option value="">Todos os canais</option>
              <option value="mercado livre">Mercado Livre</option>
              <option value="shopee">Shopee</option>
              <option value="magalu">Magalu</option>
              <option value="amazon">Amazon</option>
              <option value="temu">Temu</option>
              <option value="tiktok">TikTok</option>
              <option value="site">Site</option>
            </select>
            <select id="storeOwnerFilter" aria-label="Filtrar responsavel">
              <option value="">Todos os responsaveis</option>
              <option value="francini moraes">Francini Moraes</option>
              <option value="gleidson santos">Gleidson Santos</option>
              <option value="julia bastos">Julia Bastos</option>
              <option value="matheus pereira">Matheus Pereira</option>
              <option value="sem-responsavel">Sem responsavel</option>
            </select>
          </div>

          <?php if ($isAdmin): ?>
          <div id="storeEditor" class="store-editor" hidden>
            <div class="store-editor-heading">
              <strong id="storeEditorTitle">Nova loja</strong>
              <button id="storeEditorCloseBtn" class="secondary-link" type="button">Fechar</button>
            </div>
            <input id="storeEditId" type="hidden" />
            <div class="store-editor-grid">
              <label>Loja<input id="storeEditLoja" type="text" autocomplete="off" /></label>
              <label>Responsavel<input id="storeEditResponsavel" type="text" list="storeOwnerOptions" autocomplete="off" /></label>
              <label>Status<input id="storeEditStatus" type="text" list="storeStatusOptions" autocomplete="off" /></label>
              <label>Marketplace / Loja<input id="storeEditMarketplace" type="text" list="storeMarketplaceOptions" autocomplete="off" /></label>
              <label>Envios<input id="storeEditEnvios" type="text" autocomplete="off" placeholder="Coleta, Full, Correios..." /></label>
              <label class="wide">CNPJ principal<input id="storeEditCnpj" type="text" autocomplete="off" /></label>
              <label class="wide">Observacoes<textarea id="storeEditObservacoes"></textarea></label>
            </div>
            <div class="actions">
              <button id="storeEditorSaveBtn" type="button">Salvar loja</button>
              <button id="storeEditorCancelBtn" class="secondary-link" type="button">Cancelar</button>
            </div>
            <div class="status" id="storeStatusBox"></div>
          </div>
          <?php endif; ?>

          <datalist id="storeOwnerOptions">
            <option value="Francini Moraes">
            <option value="Gleidson Santos">
            <option value="Julia Bastos">
            <option value="Matheus Pereira">
          </datalist>
          <datalist id="storeStatusOptions">
            <option value="Ativo">
            <option value="Suspensa">
            <option value="Restricao">
            <option value="Restricao, Ativo">
            <option value="Em analise">
          </datalist>
          <datalist id="storeMarketplaceOptions">
            <option value="Mercado Livre">
            <option value="Shopee">
            <option value="Magalu">
            <option value="Amazon">
            <option value="Temu">
            <option value="tiktok">
            <option value="Site (Nuvem Shope)">
          </datalist>

          <div class="store-dashboard-grid">
            <div id="storeTableBody" class="store-card-list">
              <?php foreach ($storeRows as $store): ?>
                <?php
                  $storeId = (int)($store['id'] ?? 0);
                  $statusText = trim((string)$store['status']);
                  $ownerText = trim((string)$store['responsavel']);
                  $rowSearch = strtolower(implode(' ', $store));
                  $isInactiveStore = stripos($statusText, 'Suspensa') !== false || stripos($statusText, 'Desativada') !== false || stripos($statusText, 'Inativa') !== false;
                  $statusClass = $isInactiveStore ? 'off' : (stripos($statusText, 'Restricao') !== false ? 'warn' : ($statusText === '' ? 'empty' : 'ok'));
                  $noteText = trim((string)($store['observacoes'] ?? ''));
                  $marketText = trim((string)$store['marketplace']);
                  $marketLower = strtolower($marketText);
                  if (strpos($marketLower, 'mercado') !== false) {
                    $marketClass = 'ml';
                    $marketIcon = 'ML';
                  } elseif (strpos($marketLower, 'shopee') !== false) {
                    $marketClass = 'shopee';
                    $marketIcon = 'S';
                  } elseif (strpos($marketLower, 'magalu') !== false) {
                    $marketClass = 'magalu';
                    $marketIcon = 'M';
                  } elseif (strpos($marketLower, 'amazon') !== false) {
                    $marketClass = 'amazon';
                    $marketIcon = 'A';
                  } elseif (strpos($marketLower, 'temu') !== false) {
                    $marketClass = 'temu';
                    $marketIcon = 'T';
                  } elseif (strpos($marketLower, 'tiktok') !== false) {
                    $marketClass = 'tiktok';
                    $marketIcon = 'TT';
                  } elseif (strpos($marketLower, 'site') !== false || strpos($marketLower, 'nuvem') !== false) {
                    $marketClass = 'site';
                    $marketIcon = 'W';
                  } else {
                    $marketClass = 'other';
                    $marketIcon = '#';
                  }
                ?>
                <article class="store-account-card store-card-<?php echo $statusClass; ?>" data-store-row
                  data-store-id="<?php echo $storeId; ?>"
                  data-search="<?php echo htmlspecialchars($rowSearch, ENT_QUOTES, 'UTF-8'); ?>"
                  data-status="<?php echo htmlspecialchars(strtolower($statusText ?: 'sem-status'), ENT_QUOTES, 'UTF-8'); ?>"
                  data-marketplace="<?php echo htmlspecialchars(strtolower($marketText), ENT_QUOTES, 'UTF-8'); ?>"
                  data-owner="<?php echo htmlspecialchars(strtolower($ownerText ?: 'sem-responsavel'), ENT_QUOTES, 'UTF-8'); ?>"
                  data-loja="<?php echo htmlspecialchars((string)$store['loja'], ENT_QUOTES, 'UTF-8'); ?>"
                  data-responsavel="<?php echo htmlspecialchars((string)$store['responsavel'], ENT_QUOTES, 'UTF-8'); ?>"
                  data-status-text="<?php echo htmlspecialchars($statusText, ENT_QUOTES, 'UTF-8'); ?>"
                  data-marketplace-text="<?php echo htmlspecialchars($marketText, ENT_QUOTES, 'UTF-8'); ?>"
                  data-envios="<?php echo htmlspecialchars((string)$store['envios'], ENT_QUOTES, 'UTF-8'); ?>"
                  data-cnpj="<?php echo htmlspecialchars((string)$store['cnpj'], ENT_QUOTES, 'UTF-8'); ?>"
                  data-observacoes="<?php echo htmlspecialchars((string)($store['observacoes'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>">
                  <div class="store-card-main">
                    <div class="store-card-title">
                      <span>Loja</span>
                      <strong><?php echo htmlspecialchars((string)$store['loja'], ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div class="store-card-badges">
                      <span class="store-owner-pill <?php echo $ownerText === '' ? 'empty' : ''; ?>"><?php echo htmlspecialchars($ownerText ?: 'Sem responsavel', ENT_QUOTES, 'UTF-8'); ?></span>
                      <span class="store-status-pill <?php echo $statusClass; ?>"><?php echo htmlspecialchars($statusText ?: 'Sem status', ENT_QUOTES, 'UTF-8'); ?></span>
                      <span class="store-market-pill store-market-<?php echo $marketClass; ?>"><span class="store-market-icon"><?php echo htmlspecialchars($marketIcon, ENT_QUOTES, 'UTF-8'); ?></span><?php echo htmlspecialchars($marketText ?: '-', ENT_QUOTES, 'UTF-8'); ?></span>
                    </div>
                    <?php if ($isAdmin): ?>
                      <div class="actions inline-actions store-row-actions">
                        <button type="button" data-store-edit>Editar</button>
                        <button class="danger" type="button" data-store-delete <?php echo $storeId <= 0 ? 'disabled' : ''; ?>>Excluir</button>
                      </div>
                    <?php endif; ?>
                  </div>
                  <div class="store-card-details">
                    <div>
                      <span>Responsavel</span>
                      <strong><?php echo htmlspecialchars($ownerText ?: 'Sem responsavel', ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div>
                      <span>Status</span>
                      <strong><?php echo htmlspecialchars($statusText ?: 'Sem status', ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div>
                      <span>Marketplace / Loja</span>
                      <strong><?php echo htmlspecialchars($marketText ?: '-', ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div>
                      <span>Envios</span>
                      <strong><?php echo htmlspecialchars((string)($store['envios'] ?: '-'), ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div class="store-card-cnpj">
                      <span>CNPJ principal</span>
                      <strong><?php echo htmlspecialchars((string)($store['cnpj'] ?: '-'), ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                    <div class="store-card-note">
                      <span>Observacao</span>
                      <strong><?php echo htmlspecialchars($noteText ?: '-', ENT_QUOTES, 'UTF-8'); ?></strong>
                    </div>
                  </div>
                </article>
              <?php endforeach; ?>
            </div>
          </div>
        </section>
      </div>
    </section>

    <?php if ($isAdmin): ?>
    <section id="tabProducts" class="tab-panel">
      <div class="grid">
        <section class="card full">
          <div class="section-heading">
            <div>
              <h2>Produtos</h2>
              <p>Importe sua base para preencher SKU, nome e custo automaticamente nas entradas.</p>
            </div>
          </div>

          <form id="catalogImportForm" class="catalog-import-form" enctype="multipart/form-data">
            <div class="row">
              <label for="catalogFile">Arquivo XLS ou CSV</label>
              <input id="catalogFile" name="products_file" type="file" accept=".csv,.xls,.xlsx" required />
            </div>
            <div class="small">Colunas obrigatorias: sku, nome do produto e valor.</div>
            <div class="actions">
              <a class="secondary-link" href="product-catalog-actions.php?template=csv">Baixar modelo CSV</a>
              <button id="catalogAddBtn" type="button">Adicionar produto</button>
              <button id="catalogImportBtn" type="submit">Importar produtos</button>
              <button id="catalogDeleteSelectedBtn" class="danger" type="button" disabled>Excluir selecionados</button>
            </div>
          </form>

          <div class="status" id="catalogStatus"></div>
          <div id="catalogEditor" class="catalog-editor" hidden>
            <div class="catalog-editor-heading">
              <strong id="catalogEditorTitle">Adicionar produto</strong>
              <button id="catalogEditorCloseBtn" class="secondary-link" type="button">Fechar</button>
            </div>
            <input id="catalogOriginalSku" type="hidden" />
            <div class="catalog-editor-grid">
              <div class="row">
                <label for="catalogEditSku">SKU</label>
                <input id="catalogEditSku" type="text" autocomplete="off" />
              </div>
              <div class="row">
                <label for="catalogEditName">Nome do produto</label>
                <input id="catalogEditName" type="text" autocomplete="off" />
              </div>
              <div class="row">
                <label for="catalogEditValue">Valor</label>
                <div class="input-shell">
                  <span>R$</span>
                  <input id="catalogEditValue" type="text" autocomplete="off" />
                </div>
              </div>
            </div>
            <div class="actions">
              <button id="catalogEditorSaveBtn" type="button">Salvar produto</button>
              <button id="catalogEditorCancelBtn" class="secondary-link" type="button">Cancelar</button>
            </div>
          </div>
          <div class="catalog-pagination">
            <div class="catalog-search-bar">
              <label for="catalogSearchInput">Pesquisar produto</label>
              <input id="catalogSearchInput" type="search" placeholder="Buscar por SKU ou nome do produto" autocomplete="off" />
            </div>
            <button id="catalogPrevPageBtn" class="secondary-link" type="button">Anterior</button>
            <span id="catalogPageInfo">Página 1 de 1 | 0 produtos</span>
            <button id="catalogNextPageBtn" class="secondary-link" type="button">Próxima</button>
          </div>
          <div class="table-wrap catalog-table-wrap">
            <table>
              <thead>
                <tr><th class="select-col"><input id="catalogSelectAll" type="checkbox" aria-label="Selecionar produtos importados"></th><th>SKU</th><th>Nome do produto</th><th>Valor</th><th>Ações</th></tr>
              </thead>
              <tbody id="catalogProductsBody"></tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
    <?php endif; ?>

  </div>

  <script src="marketplace-identity.js?v=20261204-4"></script>
  <script src="app-copy-price.js?v=20261204-identidade"></script>
  <script>window.addEventListener('load', function () { if (window.lucide) window.lucide.createIcons(); });</script>
</body>
</html>




