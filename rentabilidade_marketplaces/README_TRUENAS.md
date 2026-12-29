# Publicar Rentabilidade no TrueNAS

## 1. Copiar os arquivos

Crie uma pasta no TrueNAS, por exemplo:

```text
/mnt/DATA/rentabilidade/app
```

Copie todo o conteudo desta pasta para esse caminho.

## 2. Instalar pelo TrueNAS

No TrueNAS:

1. Abra `Apps`.
2. Clique em `Discover Apps`.
3. Escolha `Install via YAML`.
4. Nome: `rentabilidade`.
5. Cole o conteudo do arquivo `compose.truenas.yaml`.
6. Clique em `Save`.

## 3. Acessar

Depois que o app ficar `Running`, acesse:

```text
http://truenas:8081
```

ou:

```text
http://192.168.0.79:8081
```

## Observacoes

- A porta usada e `8081` para nao conflitar com o precificador na porta `8080`.
- O processamento dos XLSX continua acontecendo no navegador.
- Se o TrueNAS estiver usando outro pool que nao seja `DATA`, ajuste o caminho `context` no YAML.
