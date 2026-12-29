import ExcelJS from 'exceljs';
export const normalizeHeader = (v: string) => v.replace(/^\uFEFF/, '').trim().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function parseMoney(value: unknown): number {
  let raw = String(value ?? '').trim().replace(/[^\d,.\-]/g, '');
  if (!raw) return 0;
  if (raw.includes(',')) raw = raw.replace(/\./g, '').replace(',', '.');
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}
export function parseCsv(content: string): string[][] {
  const text = content.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] ?? '';
  const delimiter = [[';', first.split(';').length], [',', first.split(',').length], ['\t', first.split('\t').length]]
    .sort((a, b) => (b[1] as number) - (a[1] as number))[0][0] as string;
  const rows: string[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells: string[] = []; let cur = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
      else if (c === delimiter && !quoted) { cells.push(cur); cur = ''; }
      else cur += c;
    }
    cells.push(cur); rows.push(cells);
  }
  return rows;
}
export async function rowsFromFile(buffer: Buffer, filename: string): Promise<string[][]> {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'xlsx' || ext === 'xls') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const sheet = wb.worksheets[0];
    const rows: string[][] = [];
    sheet?.eachRow(row => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, col) => { cells[col - 1] = String(cell.value ?? ''); });
      rows.push(cells);
    });
    return rows;
  }
  return parseCsv(buffer.toString('utf8'));
}
export function importItems(rows: string[][]) {
  if (rows.length < 2) return { ok: false as const, message: 'O arquivo precisa ter cabecalho e pelo menos um produto.' };
  const map: Record<string, number> = {};
  rows[0].forEach((h, i) => {
    const key = normalizeHeader(String(h ?? ''));
    if (key === 'sku') map.sku = i;
    if (['nome do produto', 'nome produto', 'produto', 'nome'].includes(key)) map.nome = i;
    if (['valor', 'custo', 'custo do produto'].includes(key)) map.valor = i;
  });
  if (!('sku' in map && 'nome' in map && 'valor' in map))
    return { ok: false as const, message: 'O arquivo precisa conter as colunas sku, nome do produto e valor.' };
  const items = new Map<string, { sku: string; nome: string; valor: number }>();
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const sku = String(row[map.sku] ?? '').trim();
    const nome = String(row[map.nome] ?? '').trim();
    const valor = parseMoney(row[map.valor]);
    if (!sku || !nome || valor < 0) { skipped++; continue; }
    items.set(sku, { sku, nome, valor });
  }
  return { ok: true as const, items: [...items.values()], skipped };
}
