<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$user = app_require_json_internal_user($pdo);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->prepare('SELECT general_config, channel_config FROM user_settings WHERE usuario_id = ?');
    $stmt->execute([$user['id']]);
    $row = $stmt->fetch();

    echo json_encode([
        'ok' => true,
        'generalConfig' => $row && $row['general_config'] ? json_decode($row['general_config'], true) : null,
        'channelConfig' => $row && $row['channel_config'] ? json_decode($row['channel_config'], true) : null,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $payload = json_decode(file_get_contents('php://input'), true) ?: [];
    $generalConfig = is_array($payload['generalConfig'] ?? null) ? $payload['generalConfig'] : null;
    $channelConfig = is_array($payload['channelConfig'] ?? null) ? $payload['channelConfig'] : null;

    $stmt = $pdo->prepare("INSERT INTO user_settings (usuario_id, general_config, channel_config)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE general_config = VALUES(general_config), channel_config = VALUES(channel_config)");
    $stmt->execute([
        $user['id'],
        $generalConfig ? json_encode($generalConfig, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
        $channelConfig ? json_encode($channelConfig, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
    ]);

    echo json_encode(['ok' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'message' => 'Metodo nao permitido.']);
