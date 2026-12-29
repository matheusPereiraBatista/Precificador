<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/store-accounts-lib.php';

header('Cache-Control: no-store');

function store_json(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function store_payload_value(array $payload, string $key): string
{
    return trim((string)($payload[$key] ?? ''));
}

function store_normalize(array $store): array
{
    return [
        'loja' => store_payload_value($store, 'loja'),
        'responsavel' => store_payload_value($store, 'responsavel'),
        'status' => store_payload_value($store, 'status'),
        'marketplace' => store_payload_value($store, 'marketplace'),
        'envios' => store_payload_value($store, 'envios'),
        'erp' => store_payload_value($store, 'erp'),
        'cnpj' => store_payload_value($store, 'cnpj'),
        'observacoes' => store_payload_value($store, 'observacoes'),
    ];
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    app_require_json_admin($pdo);
    store_json(['ok' => true, 'stores' => store_account_rows($pdo)]);
}

if ($method !== 'POST') {
    store_json(['ok' => false, 'message' => 'Metodo nao permitido.'], 405);
}

app_require_json_admin($pdo);
$payload = json_decode(file_get_contents('php://input'), true) ?: [];
$action = (string)($payload['action'] ?? '');
$id = (int)($payload['id'] ?? 0);

try {
    if ($action === 'delete') {
        store_ensure_schema($pdo);
        if ($id <= 0) store_json(['ok' => false, 'message' => 'Loja invalida.'], 422);
        $stmt = $pdo->prepare('DELETE FROM store_accounts WHERE id = ?');
        $stmt->execute([$id]);
        $deleted = $stmt->rowCount();
        if ($deleted <= 0) {
            store_json(['ok' => false, 'message' => 'Loja nao encontrada ou ja excluida. Atualize a pagina.'], 404);
        }
        store_json(['ok' => true, 'deleted' => $deleted]);
    }

    if ($action === 'create' || $action === 'update') {
        store_ensure_schema($pdo);
        $store = store_normalize(is_array($payload['store'] ?? null) ? $payload['store'] : []);
        if ($store['loja'] === '') {
            store_json(['ok' => false, 'message' => 'Informe o nome da loja.'], 422);
        }

        if ($action === 'create') {
            $stmt = $pdo->prepare('INSERT INTO store_accounts (loja, responsavel, status, marketplace, envios, erp, cnpj, observacoes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([$store['loja'], $store['responsavel'], $store['status'], $store['marketplace'], $store['envios'], $store['erp'], $store['cnpj'], $store['observacoes']]);
            store_json(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }

        if ($id <= 0) store_json(['ok' => false, 'message' => 'Loja invalida.'], 422);
        $stmt = $pdo->prepare('UPDATE store_accounts SET loja = ?, responsavel = ?, status = ?, marketplace = ?, envios = ?, erp = ?, cnpj = ?, observacoes = ? WHERE id = ?');
        $stmt->execute([$store['loja'], $store['responsavel'], $store['status'], $store['marketplace'], $store['envios'], $store['erp'], $store['cnpj'], $store['observacoes'], $id]);
        store_json(['ok' => true, 'updated' => $stmt->rowCount()]);
    }
} catch (Throwable $e) {
    store_json(['ok' => false, 'message' => 'Nao foi possivel salvar a loja.'], 500);
}

store_json(['ok' => false, 'message' => 'Acao invalida.'], 400);
