<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Método não permitido.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

app_require_json_internal_user($pdo);

define('APP_INTERNAL', true);
require_once __DIR__ . '/../includes/PricingCalculator.php';

$payload = json_decode(file_get_contents('php://input'), true);
if (!is_array($payload)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Dados inválidos.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$action = (string)($payload['action'] ?? 'calculate');
$data = is_array($payload['data'] ?? null) ? $payload['data'] : [];
$channelConfig = is_array($payload['channelConfig'] ?? null) ? $payload['channelConfig'] : PricingCalculator::DEFAULT_CHANNEL_CONFIG;

if ($action !== 'calculate') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Ação inválida.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

echo json_encode(PricingCalculator::calculate($data, $channelConfig), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
