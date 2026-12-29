<?php
require_once __DIR__ . '/config.php';

$user = app_require_internal_user($pdo);
if (!app_is_admin($user)) {
    http_response_code(403);
    exit('Acesso restrito a administradores.');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    http_response_code(405);
    exit('Metodo nao permitido.');
}
if (!class_exists('ZipArchive')) {
    http_response_code(503);
    exit('Exportacao Excel indisponivel.');
}

try {
    $rows = $pdo->query('SELECT loja, responsavel, status, marketplace, envios, cnpj, observacoes FROM store_accounts ORDER BY loja ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
    $file = tempnam(sys_get_temp_dir(), 'lojas_');
    if ($file === false) throw new RuntimeException('Arquivo temporario indisponivel.');
    $zip = new ZipArchive();
    if ($zip->open($file, ZipArchive::OVERWRITE) !== true) throw new RuntimeException('Nao foi possivel criar a planilha.');
    $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Lojas" sheetId="1" r:id="rId1"/></sheets></workbook>');
    $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    $zip->addFromString('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4830B9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>');
    $headers = ['Loja', 'Responsável', 'Status', 'Marketplace / Loja', 'Envios', 'CNPJ principal', 'Observação'];
    $keys = ['loja', 'responsavel', 'status', 'marketplace', 'envios', 'cnpj', 'observacoes'];
    $data = [$headers];
    foreach ($rows as $row) $data[] = array_map(static fn($key) => (string)($row[$key] ?? ''), $keys);
    $sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="5" width="23" customWidth="1"/><col min="6" max="7" width="60" customWidth="1"/></cols><sheetData>';
    foreach ($data as $index => $values) {
        $rowNumber = $index + 1;
        $sheet .= '<row r="' . $rowNumber . '">';
        foreach ($values as $column => $value) {
            $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $value);
            $escaped = htmlspecialchars($value, ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $sheet .= '<c r="' . chr(65 + $column) . $rowNumber . '" t="inlineStr"' . ($index === 0 ? ' s="1"' : '') . '><is><t xml:space="preserve">' . $escaped . '</t></is></c>';
        }
        $sheet .= '</row>';
    }
    $sheet .= '</sheetData><autoFilter ref="A1:G' . count($data) . '"/></worksheet>';
    if (!$zip->addFromString('xl/worksheets/sheet1.xml', $sheet) || !$zip->close()) throw new RuntimeException('Nao foi possivel finalizar a planilha.');
    header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    header('Content-Disposition: attachment; filename="lojas-' . date('Y-m-d') . '.xlsx"');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . filesize($file));
    readfile($file);
} catch (Throwable $e) {
    http_response_code(500);
    echo 'Nao foi possivel gerar o relatorio de lojas.';
} finally {
    if (isset($file) && is_file($file)) unlink($file);
}
