<?php
if (session_status() !== PHP_SESSION_ACTIVE) session_start();

if (!empty($_SESSION['demo_user']) && is_array($_SESSION['demo_user'])) {
    header('Content-Type: text/html; charset=utf-8');
    $usuariosDemo = [
        ['id' => 1, 'nome' => 'Administrador', 'email' => 'admin@precificador.local', 'role' => 'admin', 'status' => 'Ativo'],
        ['id' => 2, 'nome' => 'Usuario de exemplo', 'email' => 'usuario@empresa.local', 'role' => 'user', 'status' => 'Ativo'],
    ];
    $totalUsuariosDemo = count($usuariosDemo);
    $totalAdminsDemo = count(array_filter($usuariosDemo, static fn($u) => $u['role'] === 'admin'));
    $totalAtivosDemo = count(array_filter($usuariosDemo, static fn($u) => strtolower($u['status']) === 'ativo'));
    ?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Administrador - Precificador Interno</title>
<link rel="stylesheet" href="styles-copy-price.css?v=20260805-admin-modern">
</head>
<body>
<div class="container admin-page">
  <div class="page-heading">
    <div>
      <h1>Painel administrativo</h1>
      <p>Ambiente local de demonstracao para gestao de usuarios internos.</p>
    </div>
    <div class="header-actions">
      <a class="secondary-link" href="servico.php">Abrir precificador</a>
      <a class="primary-link" href="logout.php">Sair</a>
    </div>
  </div>

  <div class="admin-overview">
    <div class="admin-overview-card">
      <span>Usuarios ativos</span>
      <strong><?php echo (int)$totalAtivosDemo; ?></strong>
    </div>
    <div class="admin-overview-card">
      <span>Administradores</span>
      <strong><?php echo (int)$totalAdminsDemo; ?></strong>
    </div>
    <div class="admin-overview-card">
      <span>Total cadastrado</span>
      <strong><?php echo (int)$totalUsuariosDemo; ?></strong>
    </div>
  </div>

  <div class="status" style="display:block;">Modo local ativo. Ao conectar o banco, os usuarios criados serao gravados no painel real.</div>

  <section class="card admin-card admin-create-card">
    <div class="section-heading">
      <div>
        <h2>Novo usuario</h2>
        <p>Modelo visual do cadastro corporativo.</p>
      </div>
    </div>
    <form class="admin-plan-form admin-create-form" onsubmit="event.preventDefault(); alert('Modo local: conecte o banco para salvar usuarios reais.');">
      <label>Nome<input type="text" name="nome" required></label>
      <label>E-mail<input type="email" name="email" required></label>
      <label>Senha inicial<input type="password" name="senha" minlength="6" required></label>
      <label>
        Perfil
        <select name="role">
          <option value="user">Usuario</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <button type="submit">Criar usuario</button>
    </form>
  </section>

  <section class="card admin-card admin-users-card">
    <div class="section-heading">
      <div>
        <h2>Usuarios internos</h2>
        <p>O administrador gerencia quem acessa o precificador e a base de produtos.</p>
      </div>
    </div>

    <div class="admin-user-list">
      <?php foreach ($usuariosDemo as $u): ?>
        <article class="admin-user-card">
          <div class="admin-user-main">
            <div class="admin-avatar"><?php echo htmlspecialchars(substr($u['nome'], 0, 1)); ?></div>
            <div>
              <h3><?php echo htmlspecialchars($u['nome']); ?></h3>
              <p><?php echo htmlspecialchars($u['email']); ?></p>
              <div class="admin-meta">
                <span>Perfil: <?php echo $u['role'] === 'admin' ? 'Administrador' : 'Usuario'; ?></span>
                <span>ID: <?php echo (int)$u['id']; ?></span>
              </div>
            </div>
          </div>
          <div class="admin-card-column">
            <span class="small">Status</span>
            <span class="status-pill ok"><?php echo htmlspecialchars($u['status']); ?></span>
          </div>
          <div class="admin-actions">
            <button type="button">Salvar perfil</button>
            <button class="danger" type="button">Bloquear</button>
            <button type="button">Alterar senha</button>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </section>
</div>
</body>
</html>
<?php
    exit;
}

require 'config.php';

$user = app_require_admin($pdo);

if (($_GET['export'] ?? '') === 'usuarios_xls') {
    $rows = $pdo->query("SELECT id, nome, email, role, status_assinatura, created_at FROM usuarios ORDER BY id DESC")->fetchAll();
    $filename = 'usuarios-internos-' . date('Y-m-d') . '.xls';
    header('Content-Type: application/vnd.ms-excel; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    echo "\xEF\xBB\xBF";
    echo '<table border="1">';
    echo '<thead><tr><th>ID</th><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Criado em</th></tr></thead><tbody>';
    foreach ($rows as $row) {
        echo '<tr>';
        echo '<td>' . (int)$row['id'] . '</td>';
        echo '<td>' . htmlspecialchars((string)$row['nome'], ENT_QUOTES, 'UTF-8') . '</td>';
        echo '<td>' . htmlspecialchars((string)$row['email'], ENT_QUOTES, 'UTF-8') . '</td>';
        echo '<td>' . htmlspecialchars((string)$row['role'], ENT_QUOTES, 'UTF-8') . '</td>';
        echo '<td>' . htmlspecialchars((string)$row['status_assinatura'], ENT_QUOTES, 'UTF-8') . '</td>';
        echo '<td>' . htmlspecialchars((string)$row['created_at'], ENT_QUOTES, 'UTF-8') . '</td>';
        echo '</tr>';
    }
    echo '</tbody></table>';
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    app_verify_csrf();
    $acao = (string)($_POST['acao'] ?? '');
    $usuarioId = (int)($_POST['usuario_id'] ?? 0);

    if ($acao === 'criar_usuario') {
        $nome = trim((string)($_POST['nome'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $senha = (string)($_POST['senha'] ?? '');
        $role = (string)($_POST['role'] ?? 'user');
        $role = $role === 'admin' ? 'admin' : 'user';

        if ($nome === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($senha) < 6) {
            $erro = 'Informe nome, e-mail valido e senha com pelo menos 6 caracteres.';
        } else {
            try {
                $stmt = $pdo->prepare("INSERT INTO usuarios (nome, email, senha, role, status_assinatura, email_verified_at, created_at)
                    VALUES (?, ?, ?, ?, 'ativa', NOW(), NOW())");
                $stmt->execute([$nome, $email, password_hash($senha, PASSWORD_DEFAULT), $role]);
                $mensagem = 'Usuario criado e liberado para acesso.';
            } catch (Throwable $e) {
                $erro = 'Nao foi possivel criar o usuario. Verifique se o e-mail ja existe.';
            }
        }
    } elseif ($usuarioId && $acao === 'ativar_usuario') {
        $pdo->prepare("UPDATE usuarios SET status_assinatura = 'ativa' WHERE id = ?")->execute([$usuarioId]);
        $mensagem = 'Acesso liberado.';
    } elseif ($usuarioId && $acao === 'desativar_usuario') {
        if ($usuarioId === (int)$user['id']) {
            $erro = 'Voce nao pode desativar sua propria conta administrativa.';
        } else {
            $pdo->prepare("UPDATE usuarios SET status_assinatura = 'inativa' WHERE id = ?")->execute([$usuarioId]);
            $mensagem = 'Acesso bloqueado.';
        }
    } elseif ($usuarioId && $acao === 'alterar_perfil') {
        $role = (string)($_POST['role'] ?? 'user');
        $role = $role === 'admin' ? 'admin' : 'user';
        if ($usuarioId === (int)$user['id'] && $role !== 'admin') {
            $erro = 'Voce nao pode remover seu proprio perfil de administrador.';
        } else {
            $pdo->prepare('UPDATE usuarios SET role = ? WHERE id = ?')->execute([$role, $usuarioId]);
            $mensagem = 'Perfil atualizado.';
        }
    } elseif ($usuarioId && $acao === 'trocar_senha') {
        $novaSenha = (string)($_POST['nova_senha'] ?? '');
        if (strlen($novaSenha) < 6) {
            $erro = 'A nova senha deve ter pelo menos 6 caracteres.';
        } else {
            $pdo->prepare('UPDATE usuarios SET senha = ? WHERE id = ?')->execute([password_hash($novaSenha, PASSWORD_DEFAULT), $usuarioId]);
            $mensagem = 'Senha alterada.';
        }
    } elseif ($usuarioId && $acao === 'excluir_usuario') {
        $senhaAdmin = (string)($_POST['senha_admin'] ?? '');
        if ($usuarioId === (int)$user['id']) {
            $erro = 'Voce nao pode excluir sua propria conta administrativa.';
        } elseif (!password_verify($senhaAdmin, $user['senha'])) {
            $erro = 'Senha do administrador invalida. Usuario nao excluido.';
        } else {
            $pdo->beginTransaction();
            try {
                $pdo->prepare('DELETE FROM produtos WHERE usuario_id = ?')->execute([$usuarioId]);
                $pdo->prepare('DELETE FROM user_settings WHERE usuario_id = ?')->execute([$usuarioId]);
                $pdo->prepare('DELETE FROM usuarios WHERE id = ?')->execute([$usuarioId]);
                $pdo->commit();
                $mensagem = 'Usuario excluido.';
            } catch (Throwable $e) {
                $pdo->rollBack();
                $erro = 'Nao foi possivel excluir o usuario.';
            }
        }
    }
}

$usuarios = $pdo->query("SELECT u.id, u.nome, u.email, u.status_assinatura, u.role, u.created_at, COUNT(p.id) AS total_produtos
    FROM usuarios u
    LEFT JOIN produtos p ON p.usuario_id = u.id
    GROUP BY u.id
    ORDER BY u.id DESC")->fetchAll();
$totalUsuarios = count($usuarios);
$totalAtivos = 0;
$totalAdmins = 0;
$totalProdutos = 0;
foreach ($usuarios as $u) {
    if ((string)$u['status_assinatura'] === 'ativa') $totalAtivos++;
    if ((string)$u['role'] === 'admin') $totalAdmins++;
    $totalProdutos += (int)$u['total_produtos'];
}

header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Administrador - Precificador Interno</title>
<link rel="stylesheet" href="styles-copy-price.css?v=20260805-admin-modern">
</head>
<body>
<div class="container admin-page">
  <div class="page-heading">
    <div>
      <h1>Painel administrativo</h1>
      <p>Gerencie usuarios internos e acesso ao precificador corporativo.</p>
    </div>
    <div class="header-actions">
      <a class="secondary-link" href="admin.php?export=usuarios_xls">Exportar usuarios</a>
      <a class="secondary-link" href="servico.php">Abrir precificador</a>
      <a class="primary-link" href="logout.php">Sair</a>
    </div>
  </div>

  <div class="admin-overview">
    <div class="admin-overview-card">
      <span>Usuarios ativos</span>
      <strong><?php echo (int)$totalAtivos; ?></strong>
    </div>
    <div class="admin-overview-card">
      <span>Administradores</span>
      <strong><?php echo (int)$totalAdmins; ?></strong>
    </div>
    <div class="admin-overview-card">
      <span>Produtos precificados</span>
      <strong><?php echo (int)$totalProdutos; ?></strong>
    </div>
    <div class="admin-overview-card">
      <span>Total cadastrado</span>
      <strong><?php echo (int)$totalUsuarios; ?></strong>
    </div>
  </div>

  <?php if (!empty($mensagem)): ?><div class="status" style="display:block;"><?php echo htmlspecialchars($mensagem); ?></div><?php endif; ?>
  <?php if (!empty($erro)): ?><div class="warn" style="display:block;"><?php echo htmlspecialchars($erro); ?></div><?php endif; ?>

  <section class="card admin-card admin-create-card">
    <div class="section-heading">
      <div>
        <h2>Novo usuario</h2>
        <p>Crie o acesso corporativo. Administradores tambem podem gerenciar produtos.</p>
      </div>
    </div>
    <form method="post" class="admin-plan-form admin-create-form">
      <?php echo app_csrf_field(); ?>
      <label>Nome<input type="text" name="nome" required></label>
      <label>E-mail<input type="email" name="email" required></label>
      <label>Senha inicial<input type="password" name="senha" minlength="6" required></label>
      <label>
        Perfil
        <select name="role">
          <option value="user">Usuario</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <button type="submit" name="acao" value="criar_usuario">Criar usuario</button>
    </form>
  </section>

  <section class="card admin-card admin-users-card">
    <div class="section-heading">
      <div>
        <h2>Usuarios internos</h2>
        <p>Controle quem acessa o precificador e quem administra a base de produtos.</p>
      </div>
    </div>

    <div class="admin-filter-bar">
      <input id="adminUserSearch" type="search" placeholder="Buscar por nome ou e-mail">
      <select id="adminStatusFilter" aria-label="Filtrar por status">
        <option value="">Todos os status</option>
        <option value="ativa">Ativo</option>
        <option value="inativa">Inativo</option>
      </select>
      <button id="adminClearFilters" class="secondary-link" type="button">Limpar filtros</button>
    </div>

    <div class="admin-user-list" id="adminUserList">
      <?php foreach ($usuarios as $u): ?>
        <?php
          $initials = strtoupper(substr((string)$u['nome'], 0, 1));
          $status = (string)($u['status_assinatura'] ?: 'inativa');
          $role = (string)($u['role'] ?: 'user');
        ?>
        <article class="admin-user-card"
          data-admin-user-card
          data-name="<?php echo htmlspecialchars(strtolower((string)$u['nome'] . ' ' . (string)$u['email'])); ?>"
          data-status="<?php echo htmlspecialchars(strtolower($status)); ?>">
          <div class="admin-user-main">
            <div class="admin-avatar"><?php echo htmlspecialchars($initials ?: 'U'); ?></div>
            <div>
              <h3><?php echo htmlspecialchars($u['nome']); ?></h3>
              <p><?php echo htmlspecialchars($u['email']); ?></p>
              <div class="admin-meta">
                <span>Perfil: <?php echo $role === 'admin' ? 'Administrador' : 'Usuario'; ?></span>
                <span>Precificados: <?php echo (int)$u['total_produtos']; ?></span>
                <span>ID: <?php echo (int)$u['id']; ?></span>
              </div>
            </div>
          </div>

          <div class="admin-card-column">
            <span class="small">Status</span>
            <span class="status-pill <?php echo $status === 'ativa' ? 'ok' : 'off'; ?>"><?php echo $status === 'ativa' ? 'Ativo' : 'Inativo'; ?></span>
          </div>

          <div class="admin-actions">
            <form method="post">
              <?php echo app_csrf_field(); ?>
              <input type="hidden" name="usuario_id" value="<?php echo (int)$u['id']; ?>">
              <select name="role">
                <option value="user" <?php echo $role === 'user' ? 'selected' : ''; ?>>Usuario</option>
                <option value="admin" <?php echo $role === 'admin' ? 'selected' : ''; ?>>Administrador</option>
              </select>
              <button type="submit" name="acao" value="alterar_perfil">Salvar perfil</button>
            </form>

            <form method="post">
              <?php echo app_csrf_field(); ?>
              <input type="hidden" name="usuario_id" value="<?php echo (int)$u['id']; ?>">
              <?php if ($status === 'ativa'): ?>
                <button class="danger" type="submit" name="acao" value="desativar_usuario">Bloquear</button>
              <?php else: ?>
                <button type="submit" name="acao" value="ativar_usuario">Liberar</button>
              <?php endif; ?>
            </form>

            <form method="post">
              <?php echo app_csrf_field(); ?>
              <input type="hidden" name="usuario_id" value="<?php echo (int)$u['id']; ?>">
              <input type="password" name="nova_senha" minlength="6" placeholder="Nova senha">
              <button type="submit" name="acao" value="trocar_senha">Alterar senha</button>
            </form>

            <form method="post" onsubmit="return confirm('Excluir este usuario?');">
              <?php echo app_csrf_field(); ?>
              <input type="hidden" name="usuario_id" value="<?php echo (int)$u['id']; ?>">
              <input type="password" name="senha_admin" placeholder="Sua senha admin">
              <button class="danger" type="submit" name="acao" value="excluir_usuario">Excluir</button>
            </form>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </section>
</div>
<script src="javascript/admin.js?v=20260623-interno"></script>
</body>
</html>
