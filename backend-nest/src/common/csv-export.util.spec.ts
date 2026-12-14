import { buildCsv, escapeCsvCell } from './csv-export.util';

describe('CsvExportUtil', () => {
  it('neutralizes formula injection characters', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+123')).toBe("'+123");
    expect(escapeCsvCell('-123')).toBe("'-123");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
  });

  it('escapes quotes and commas per RFC 4180', () => {
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
  });

  it('prepends UTF-8 BOM and CRLF line endings', () => {
    const csv = buildCsv(['Col1', 'Col2'], [['a', 'b']]);
    expect(csv.startsWith('\uFEFFCol1,Col2\r\na,b\r\n')).toBe(true);
  });
});
