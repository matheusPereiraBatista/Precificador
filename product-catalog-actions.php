<?php
require_once __DIR__ . '/config.php';

header('Cache-Control: no-store');

$user = app_require_json_internal_user($pdo);
$catalogOwnerId = app_catalog_owner_id($pdo);
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET' && ($_GET['template'] ?? '') === 'csv') {
    app_require_json_admin($pdo);
    $filename = 'modelo_upload_produtos.csv';
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    echo "\xEF\xBB\xBF";
    echo "sku;nome do produto;valor\r\n";
    echo "SKU-001;Produto exemplo A;36,95\r\n";
    echo "SKU-002;Produto exemplo B;52,50\r\n";
    echo "SKU-003;Produto exemplo C;19,90\r\n";
    exit;
}

function catalog_json(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function catalog_normalize_header(string $value): string
{
    $value = preg_replace('/^\xEF\xBB\xBF/', '', $value);
    $value = trim(strtolower($value));
    $value = str_replace(['ç', 'ã', 'á', 'à', 'â', 'é', 'ê', 'í', 'ó', 'ô', 'õ', 'ú'], ['c', 'a', 'a', 'a', 'a', 'e', 'e', 'i', 'o', 'o', 'o', 'u'], $value);
    $value = preg_replace('/[^a-z0-9]+/', ' ', $value);
    return trim((string)$value);
}

function catalog_parse_money($value): float
{
    $raw = trim((string)$value);
    if ($raw === '') return 0.0;
    $raw = preg_replace('/[^\d,.\-]/', '', $raw);
    if (strpos($raw, ',') !== false) {
        $raw = str_replace('.', '', $raw);
        $raw = str_replace(',', '.', $raw);
    }
    return is_numeric($raw) ? (float)$raw : 0.0;
}

function catalog_column_map(array $headers): array
{
    $map = [];
    foreach ($headers as $idx => $header) {
        $key = catalog_normalize_header((string)$header);
        if ($key === 'sku') $map['sku'] = $idx;
        if (in_array($key, ['nome do produto', 'nome produto', 'produto', 'nome'], true)) $map['nome'] = $idx;
        if (in_array($key, ['valor', 'custo', 'custo do produto'], true)) $map['valor'] = $idx;
    }
    return $map;
}

function catalog_rows_from_csv(string $path): array
{
    $content = file_get_contents($path);
    if ($content === false) return [];
    $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
    $firstLine = strtok($content, "\r\n") ?: '';
    $delimiters = [";" => substr_count($firstLine, ';'), "," => substr_count($firstLine, ','), "\t" => substr_count($firstLine, "\t")];
    arsort($delimiters);
    reset($delimiters);
    $delimiter = (string)key($delimiters);
    $handle = fopen($path, 'rb');
    if (!$handle) return [];
    $rows = [];
    while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
        $rows[] = $row;
    }
    fclose($handle);
    return $rows;
}

function catalog_xlsx_cell_ref(string $cellRef): array
{
    preg_match('/^([A-Z]+)(\d+)$/', $cellRef, $matches);
    $letters = $matches[1] ?? 'A';
    $row = (int)($matches[2] ?? 1);
    $col = 0;
    for ($i = 0; $i < strlen($letters); $i++) {
        $col = $col * 26 + (ord($letters[$i]) - 64);
    }
    return [$row - 1, $col - 1];
}

function catalog_rows_from_xlsx(string $path): array
{
    if (!class_exists('ZipArchive')) return [];
    if (!function_exists('simplexml_load_string')) return [];
    $zip = new ZipArchive();
    if ($zip->open($path) !== true) return [];

    $shared = [];
    $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
    if ($sharedXml !== false) {
        $xml = simplexml_load_string($sharedXml);
        if ($xml) {
            foreach ($xml->si as $si) {
                $parts = [];
                if (isset($si->t)) {
                    $parts[] = (string)$si->t;
                } elseif (isset($si->r)) {
                    foreach ($si->r as $run) $parts[] = (string)$run->t;
                }
                $shared[] = implode('', $parts);
            }
        }
    }

    $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
    $zip->close();
    if ($sheetXml === false) return [];

    $xml = simplexml_load_string($sheetXml);
    if (!$xml) return [];

    $rows = [];
    foreach ($xml->sheetData->row as $rowNode) {
        $row = [];
        foreach ($rowNode->c as $cell) {
            $attrs = $cell->attributes();
            $position = catalog_xlsx_cell_ref((string)$attrs['r']);
            $colIndex = $position[1];
            $type = (string)($attrs['t'] ?? '');
            $value = (string)($cell->v ?? '');
            if ($type === 's') {
                $value = $shared[(int)$value] ?? '';
            } elseif ($type === 'inlineStr') {
                $value = (string)($cell->is->t ?? '');
            }
            $row[$colIndex] = $value;
        }
        if ($row) {
            ksort($row);
            $rows[] = $row;
        }
    }
    return $rows;
}

function catalog_rows_from_file(string $path, string $name): array
{
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if ($ext === 'xlsx') return catalog_rows_from_xlsx($path);
    return catalog_rows_from_csv($path);
}

function catalog_import_items(PDO $pdo, int $usuarioId, array $rows): array
{
    if (count($rows) < 2) {
        return ['ok' => false, 'message' => 'O arquivo precisa ter cabecalho e pelo menos um produto.'];
    }

    $headers = $rows[0];
    $map = catalog_column_map($headers);
    foreach (['sku', 'nome', 'valor'] as $required) {
        if (!array_key_exists($required, $map)) {
            return ['ok' => false, 'message' => 'O arquivo precisa conter as colunas sku, nome do produto e valor.'];
        }
    }

    $stmt = $pdo->prepare("INSERT INTO product_catalog (usuario_id, sku, nome, valor)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE nome = VALUES(nome), valor = VALUES(valor)");
    $items = [];
    $imported = 0;
    $skipped = 0;

    foreach (array_slice($rows, 1) as $row) {
        $sku = trim((string)($row[$map['sku']] ?? ''));
        $nome = trim((string)($row[$map['nome']] ?? ''));
        $valor = catalog_parse_money($row[$map['valor']] ?? '');

        if ($sku === '' || $nome === '' || $valor < 0) {
            $skipped++;
            continue;
        }

        $items[$sku] = ['sku' => $sku, 'nome' => $nome, 'valor' => $valor];
    }

    if (!$items) {
        return ['ok' => true, 'imported' => 0, 'skipped' => $skipped];
    }

    foreach ($items as $item) {
        $stmt->execute([$usuarioId, $item['sku'], $item['nome'], $item['valor']]);
        $imported++;
    }

    return ['ok' => true, 'imported' => $imported, 'skipped' => $skipped];
}

if ($method === 'GET') {
    $q = trim((string)($_GET['q'] ?? ''));
    $limit = min(50, max(1, (int)($_GET['limit'] ?? 10)));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $offset = ($page - 1) * $limit;

    if ($q === '') {
        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM product_catalog WHERE usuario_id = ?');
        $countStmt->execute([$catalogOwnerId]);
        $stmt = $pdo->prepare('SELECT sku, nome, valor FROM product_catalog WHERE usuario_id = ? ORDER BY updated_at DESC LIMIT ' . $limit . ' OFFSET ' . $offset);
        $stmt->execute([$catalogOwnerId]);
    } else {
        $like = '%' . $q . '%';
        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM product_catalog WHERE usuario_id = ? AND (sku LIKE ? OR nome LIKE ?)');
        $countStmt->execute([$catalogOwnerId, $like, $like]);
        $stmt = $pdo->prepare('SELECT sku, nome, valor FROM product_catalog WHERE usuario_id = ? AND (sku LIKE ? OR nome LIKE ?) ORDER BY CASE WHEN sku = ? THEN 0 WHEN nome = ? THEN 1 WHEN sku LIKE ? THEN 2 ELSE 3 END, nome ASC LIMIT ' . $limit . ' OFFSET ' . $offset);
        $stmt->execute([$catalogOwnerId, $like, $like, $q, $q, $q . '%']);
    }

    catalog_json(['ok' => true, 'products' => $stmt->fetchAll(), 'total' => (int)$countStmt->fetchColumn(), 'page' => $page, 'limit' => $limit]);
}

if ($method === 'POST') {
    app_require_json_admin($pdo);

    $contentType = (string)($_SERVER['CONTENT_TYPE'] ?? '');
    if (stripos($contentType, 'application/json') !== false) {
        $payload = json_decode(file_get_contents('php://input'), true) ?: [];
        if (($payload['action'] ?? '') === 'delete') {
            $skus = is_array($payload['skus'] ?? null) ? $payload['skus'] : [];
            $skus = array_values(array_unique(array_filter(array_map(static function ($sku) {
                return trim((string)$sku);
            }, $skus))));

            if (!$skus) {
                catalog_json(['ok' => false, 'message' => 'Selecione ao menos um SKU para excluir.'], 422);
            }

            $placeholders = implode(',', array_fill(0, count($skus), '?'));
            $params = array_merge([$catalogOwnerId], $skus);
            $stmt = $pdo->prepare("DELETE FROM product_catalog WHERE usuario_id = ? AND sku IN ({$placeholders})");
            $stmt->execute($params);
            catalog_json(['ok' => true, 'deleted' => $stmt->rowCount()]);
        }

        if (($payload['action'] ?? '') === 'update') {
            $originalSku = trim((string)($payload['originalSku'] ?? ''));
            $product = is_array($payload['product'] ?? null) ? $payload['product'] : [];
            $sku = trim((string)($product['sku'] ?? ''));
            $nome = trim((string)($product['nome'] ?? ''));
            $valor = catalog_parse_money($product['valor'] ?? '');

            if ($originalSku === '' || $sku === '' || $nome === '' || $valor < 0) {
                catalog_json(['ok' => false, 'message' => 'Informe SKU, nome do produto e valor validos.'], 422);
            }

            $stmt = $pdo->prepare('UPDATE product_catalog SET sku = ?, nome = ?, valor = ? WHERE usuario_id = ? AND sku = ?');
            $stmt->execute([$sku, $nome, $valor, $catalogOwnerId, $originalSku]);
            catalog_json(['ok' => true, 'updated' => $stmt->rowCount()]);
        }

        if (($payload['action'] ?? '') === 'create') {
            $product = is_array($payload['product'] ?? null) ? $payload['product'] : [];
            $sku = trim((string)($product['sku'] ?? ''));
            $nome = trim((string)($product['nome'] ?? ''));
            $valor = catalog_parse_money($product['valor'] ?? '');

            if ($sku === '' || $nome === '' || $valor < 0) {
                catalog_json(['ok' => false, 'message' => 'Informe SKU, nome do produto e valor validos.'], 422);
            }

            $stmt = $pdo->prepare("INSERT INTO product_catalog (usuario_id, sku, nome, valor)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE nome = VALUES(nome), valor = VALUES(valor)");
            $stmt->execute([$catalogOwnerId, $sku, $nome, $valor]);
            catalog_json(['ok' => true, 'created' => 1]);
        }

        catalog_json(['ok' => false, 'message' => 'Acao invalida.'], 400);
    }

    if (empty($_FILES['products_file']) || !is_uploaded_file($_FILES['products_file']['tmp_name'])) {
        catalog_json(['ok' => false, 'message' => 'Envie um arquivo CSV ou Excel.'], 422);
    }

    $name = (string)$_FILES['products_file']['name'];
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!in_array($ext, ['csv', 'xls', 'xlsx'], true)) {
        catalog_json(['ok' => false, 'message' => 'Formato invalido. Use CSV, XLS ou XLSX.'], 422);
    }

    $rows = catalog_rows_from_file($_FILES['products_file']['tmp_name'], $name);
    $result = catalog_import_items($pdo, $catalogOwnerId, $rows);
    catalog_json($result, $result['ok'] ? 200 : 422);
}

catalog_json(['ok' => false, 'message' => 'Metodo nao permitido.'], 405);
