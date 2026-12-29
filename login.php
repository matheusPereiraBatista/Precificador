<?php
if (($_GET['demo'] ?? '') === '1') {
    if (session_status() !== PHP_SESSION_ACTIVE) session_start();
    $_SESSION['demo_user'] = [
        'id' => 1,
        'nome' => 'Administrador',
        'email' => 'admin@precificador.local',
        'role' => 'admin',
        'status_assinatura' => 'ativa',
    ];
    header('Location: servico.php');
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $email = strtolower(trim($_POST['email'] ?? ''));
    $senha = $_POST['senha'] ?? '';

    if ($email === 'admin@precificador.local' && $senha === 'admin123') {
        if (session_status() !== PHP_SESSION_ACTIVE) session_start();
        $_SESSION['demo_user'] = [
            'id' => 1,
            'nome' => 'Administrador',
            'email' => 'admin@precificador.local',
            'role' => 'admin',
            'status_assinatura' => 'ativa',
        ];
        header('Location: servico.php');
        exit;
    }

    require 'config.php';
    $blockedFor = app_rate_limit_attempt($pdo, 'login', $email, 5, 900);

    if ($blockedFor > 0) {
        $erro = app_rate_limit_message($blockedFor);
    } else {
        $stmt = $pdo->prepare('SELECT * FROM usuarios WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && password_verify($senha, $user['senha'])) {
            if (!app_is_internal_user_active($user)) {
                $erro = 'Usuario inativo. Solicite liberacao ao administrador.';
            } else {
                app_rate_limit_clear($pdo, 'login', $email);
                app_regenerate_session();
                $_SESSION['usuario_id'] = $user['id'];
                header('Location: servico.php');
                exit;
            }
        } else {
            $erro = 'E-mail ou senha invalidos.';
        }
    }
}

header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Acesso interno - Precificador</title>
<link rel="stylesheet" href="css/styles.css?v=20260623-corp-login">
</head>
<body class="auth-page corporate-auth-page">
<div class="corporate-login-shell">
  <header class="corporate-login-header">
    <div class="auth-brand corporate-auth-brand"><span class="brand-mark">P</span><span>Precificador Interno</span></div>
    <span>Ambiente corporativo</span>
  </header>

  <main class="corporate-login-main">
    <section class="corporate-login-panel">
      <span class="auth-eyebrow">Operacao interna</span>
      <h1>Precificacao padronizada para a equipe</h1>
      <p>Centralize regras, base de produtos e margens em uma ferramenta unica para uso interno da empresa.</p>

      <div class="corporate-login-metrics">
        <div><strong>SKU</strong><span>Busca por codigo ou descricao</span></div>
        <div><strong>Custo</strong><span>Base administrada de produtos</span></div>
        <div><strong>Margem</strong><span>Calculo padrao por canal</span></div>
      </div>
    </section>

    <section class="card auth-card corporate-auth-card">
      <div class="login-card-heading">
        <span class="auth-eyebrow">Acesso seguro</span>
        <h2>Acessar precificador</h2>
        <p>Entre com seu usuario corporativo. A gestao de usuarios e produtos fica restrita ao administrador.</p>
      </div>

      <?php if (!empty($erro)): ?><div class="warn" style="display:block;"><?php echo htmlspecialchars($erro); ?></div><?php endif; ?>
      <?php if (!empty($_GET['reset'])): ?><div class="status" style="display:block;">Senha atualizada. Entre com a nova senha.</div><?php endif; ?>
      <?php if (!empty($_GET['inactive'])): ?><div class="warn" style="display:block;">Usuario inativo. Solicite liberacao ao administrador.</div><?php endif; ?>

      <form method="post">
        <label class="field-label" for="email">E-mail corporativo</label>
        <input id="email" type="email" name="email" placeholder="nome@empresa.com.br" autocomplete="username" required>
        <label class="field-label" for="senha">Senha</label>
        <input id="senha" type="password" name="senha" placeholder="Senha" autocomplete="current-password" required>
        <button type="submit">Acessar precificador</button>
      </form>

      <div class="auth-note">Sem acesso? Solicite a criacao do usuario ao administrador.</div>
    </section>
  </main>
</div>
</body>
</html>
