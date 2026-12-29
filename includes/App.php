<?php

function app_bootstrap(PDO $pdo): void
{
    app_ensure_schema($pdo);
    app_ensure_default_admin($pdo);
}

function app_csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

function app_csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(app_csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
}

function app_verify_csrf(): void
{
    $posted = (string)($_POST['csrf_token'] ?? '');
    $stored = (string)($_SESSION['csrf_token'] ?? '');

    if ($posted === '' || $stored === '' || !hash_equals($stored, $posted)) {
        http_response_code(419);
        exit('SessÃ£o expirada. Volte e tente novamente.');
    }
}

function app_regenerate_session(): void
{
    session_regenerate_id(true);
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

function app_client_ip(): string
{
    return (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

function app_rate_limit_attempt(PDO $pdo, string $bucket, string $identifier, int $maxAttempts, int $windowSeconds): int
{
    $now = new DateTimeImmutable();
    $key = hash('sha256', $bucket . '|' . strtolower(trim($identifier)) . '|' . app_client_ip());
    $stmt = $pdo->prepare('SELECT attempts, first_attempt_at, blocked_until FROM rate_limits WHERE rate_key = ? LIMIT 1');
    $stmt->execute([$key]);
    $row = $stmt->fetch();

    if ($row && !empty($row['blocked_until'])) {
        $blockedUntil = new DateTimeImmutable($row['blocked_until']);
        if ($blockedUntil > $now) {
            return max(1, $blockedUntil->getTimestamp() - $now->getTimestamp());
        }
    }

    $firstAttemptAt = $row && !empty($row['first_attempt_at']) ? new DateTimeImmutable($row['first_attempt_at']) : null;
    $attempts = $row && $firstAttemptAt && ($now->getTimestamp() - $firstAttemptAt->getTimestamp()) < $windowSeconds
        ? (int)$row['attempts'] + 1
        : 1;
    $firstAttemptAt = $attempts === 1 ? $now : $firstAttemptAt;
    $blockedUntil = null;

    if ($attempts > $maxAttempts) {
        $blockedUntil = $now->modify('+' . $windowSeconds . ' seconds');
    }

    $sql = "INSERT INTO rate_limits (rate_key, bucket, identifier_hash, attempts, first_attempt_at, last_attempt_at, blocked_until)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), first_attempt_at = VALUES(first_attempt_at), last_attempt_at = VALUES(last_attempt_at), blocked_until = VALUES(blocked_until)";
    $pdo->prepare($sql)->execute([
        $key,
        $bucket,
        hash('sha256', strtolower(trim($identifier))),
        $attempts,
        $firstAttemptAt->format('Y-m-d H:i:s'),
        $now->format('Y-m-d H:i:s'),
        $blockedUntil ? $blockedUntil->format('Y-m-d H:i:s') : null,
    ]);

    return $blockedUntil ? $windowSeconds : 0;
}

function app_rate_limit_clear(PDO $pdo, string $bucket, string $identifier): void
{
    $key = hash('sha256', $bucket . '|' . strtolower(trim($identifier)) . '|' . app_client_ip());
    $pdo->prepare('DELETE FROM rate_limits WHERE rate_key = ?')->execute([$key]);
}

function app_rate_limit_message(int $seconds): string
{
    $minutes = max(1, (int)ceil($seconds / 60));
    return "Muitas tentativas. Aguarde {$minutes} minuto" . ($minutes === 1 ? '' : 's') . ' e tente novamente.';
}

function app_ensure_schema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $pdo->exec("CREATE TABLE IF NOT EXISTS usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        senha VARCHAR(255) NOT NULL,
        status_assinatura VARCHAR(20) NOT NULL DEFAULT 'inativa',
        role VARCHAR(20) NOT NULL DEFAULT 'user',
        created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
        email_verified_at DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    app_add_column($pdo, 'usuarios', 'status_assinatura', "ALTER TABLE usuarios ADD COLUMN status_assinatura VARCHAR(20) NOT NULL DEFAULT 'inativa'");
    app_add_column($pdo, 'usuarios', 'role', "ALTER TABLE usuarios ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'");
    app_add_column($pdo, 'usuarios', 'created_at', "ALTER TABLE usuarios ADD COLUMN created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP");
    app_add_column($pdo, 'usuarios', 'email_verified_at', "ALTER TABLE usuarios ADD COLUMN email_verified_at DATETIME NULL");

    $pdo->exec("CREATE TABLE IF NOT EXISTS produtos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id INT NOT NULL,
        client_id VARCHAR(80) NOT NULL,
        dados LONGTEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_usuario_client (usuario_id, client_id),
        INDEX idx_usuario_id (usuario_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $pdo->exec("CREATE TABLE IF NOT EXISTS product_catalog (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id INT NOT NULL,
        sku VARCHAR(120) NOT NULL,
        nome VARCHAR(255) NOT NULL,
        valor DECIMAL(10,2) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_catalog_usuario_sku (usuario_id, sku),
        INDEX idx_catalog_usuario_nome (usuario_id, nome),
        INDEX idx_catalog_usuario_sku (usuario_id, sku)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $pdo->exec("CREATE TABLE IF NOT EXISTS user_settings (
        usuario_id INT NOT NULL PRIMARY KEY,
        general_config LONGTEXT NULL,
        channel_config LONGTEXT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $pdo->exec("CREATE TABLE IF NOT EXISTS rate_limits (
        rate_key CHAR(64) NOT NULL PRIMARY KEY,
        bucket VARCHAR(80) NOT NULL,
        identifier_hash CHAR(64) NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        first_attempt_at DATETIME NOT NULL,
        last_attempt_at DATETIME NOT NULL,
        blocked_until DATETIME NULL,
        INDEX idx_bucket_identifier (bucket, identifier_hash),
        INDEX idx_blocked_until (blocked_until)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

function app_add_column(PDO $pdo, string $table, string $column, string $sql): void
{
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?");
    $stmt->execute([$table, $column]);
    if ((int)$stmt->fetchColumn() === 0) $pdo->exec($sql);
}

function app_current_user(PDO $pdo): ?array
{
    if (!isset($_SESSION['usuario_id'])) return null;
    $stmt = $pdo->prepare('SELECT * FROM usuarios WHERE id = ?');
    $stmt->execute([$_SESSION['usuario_id']]);
    $user = $stmt->fetch();
    return $user ?: null;
}

function app_require_login(PDO $pdo): array
{
    $user = app_current_user($pdo);
    if (!$user) {
        header('Location: login.php');
        exit;
    }
    return $user;
}

function app_is_admin(?array $user): bool
{
    return ($user['role'] ?? '') === 'admin';
}

function app_is_internal_user_active(?array $user): bool
{
    return $user !== null && (($user['status_assinatura'] ?? 'ativa') !== 'inativa');
}

function app_require_internal_user(PDO $pdo): array
{
    $user = app_require_login($pdo);
    if (!app_is_internal_user_active($user)) {
        session_destroy();
        header('Location: login.php?inactive=1');
        exit;
    }

    return $user;
}

function app_require_admin(PDO $pdo): array
{
    $user = app_require_internal_user($pdo);
    if (!app_is_admin($user)) {
        http_response_code(403);
        exit('Acesso negado.');
    }

    return $user;
}

function app_require_json_user(PDO $pdo): array
{
    $user = app_current_user($pdo);
    if (!$user) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'message' => 'Acesso nÃ£o autorizado.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    return $user;
}

function app_require_json_internal_user(PDO $pdo): array
{
    $user = app_require_json_user($pdo);
    if (!app_is_internal_user_active($user)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'message' => 'Usuario inativo. Solicite liberacao ao administrador.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    return $user;
}

function app_require_json_admin(PDO $pdo): array
{
    $user = app_require_json_internal_user($pdo);
    if (!app_is_admin($user)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'message' => 'Acesso restrito ao administrador.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    return $user;
}

function app_catalog_owner_id(PDO $pdo): int
{
    $stmt = $pdo->query("SELECT id FROM usuarios WHERE role = 'admin' ORDER BY id ASC LIMIT 1");
    $adminId = (int)($stmt->fetchColumn() ?: 0);
    if ($adminId > 0) return $adminId;

    return (int)($_SESSION['usuario_id'] ?? 0);
}

function app_ensure_default_admin(PDO $pdo): void
{
    $count = (int)$pdo->query("SELECT COUNT(*) FROM usuarios WHERE role = 'admin'")->fetchColumn();
    if ($count > 0) return;

    $email = strtolower(trim((string)(getenv('ADMIN_EMAIL') ?: '')));
    $password = (string)(getenv('ADMIN_PASSWORD') ?: '');
    $name = trim((string)(getenv('ADMIN_NAME') ?: 'Administrador'));

    if ($email === '' || $password === '') return;

    $stmt = $pdo->prepare("INSERT INTO usuarios (nome, email, senha, role, status_assinatura, email_verified_at, created_at)
        VALUES (?, ?, ?, 'admin', 'ativa', NOW(), NOW())
        ON DUPLICATE KEY UPDATE role = 'admin', status_assinatura = 'ativa', email_verified_at = COALESCE(email_verified_at, NOW())");
    $stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
}

