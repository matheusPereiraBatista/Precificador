# Precificador no TrueNAS

Destino dos arquivos:

`/mnt/DATA/precificador/app`

Destino persistente do banco:

`/mnt/DATA/precificador/mysql`

## Preparacao

1. Crie o dataset `DATA/precificador`.
2. Dentro dele, crie os datasets `app` e `mysql`.
3. Extraia o pacote do Precificador dentro do dataset `app`.
4. Renomeie `.env.truenas.example` para `.env` e troque todas as senhas indicadas.
5. Conceda ao usuario de aplicativos acesso de leitura ao dataset `app` e acesso total ao dataset `mysql`.

## Instalacao pelo painel

1. Acesse `Aplicativos` e selecione o pool `DATA`, caso seja solicitado.
2. Abra `Descobrir aplicativos`.
3. No menu de tres pontos, escolha `Instalar via YAML`.
4. Use o nome `precificador`.
5. Cole todo o conteudo de `compose.truenas.yaml` no campo YAML.
6. Salve e aguarde os servicos `app` e `db` ficarem ativos.

Depois, abra `http://192.168.0.79:8080/login.php`.

O banco e suas informacoes ficam em `/mnt/DATA/precificador/mysql`, mesmo quando os containers forem recriados.
