<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$user = app_require_json_internal_user($pdo);

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT dados FROM produtos WHERE usuario_id = ? ORDER BY updated_at DESC');
    $stmt->execute([$user['id']]);
    $items = [];
    while ($row = $stmt->fetch()) {
        $item = json_decode($row['dados'], true);
        if (is_array($item)) $items[] = $item;
    }
    echo json_encode(['ok' => true, 'products' => $items], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($method === 'POST') {
    $payload = json_decode(file_get_contents('php://input'), true);
    $products = is_array($payload['products'] ?? null) ? $payload['products'] : [];
    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM produtos WHERE usuario_id = ?')->execute([$user['id']]);
        $stmt = $pdo->prepare('INSERT INTO produtos (usuario_id, client_id, dados) VALUES (?, ?, ?)');
        foreach ($products as $product) {
            if (!is_array($product)) continue;
            $clientId = (string)($product['id'] ?? '');
            if ($clientId === '') continue;
            $stmt->execute([$user['id'], $clientId, json_encode($product, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['ok' => false, 'message' => 'Nao foi possivel salvar os produtos.']);
        exit;
    }

    echo json_encode(['ok' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'message' => 'Metodo nao permitido.']);
