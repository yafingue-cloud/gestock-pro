/**
 * GeStock Pro — Export CSV compatible Excel (UTF-8 BOM + séparateur point-virgule FR)
 */
(function (global) {
  'use strict';

  function escapeCsvCell(val) {
    if (val == null) return '';
    const str = String(val).replace(/\r?\n/g, ' ');
    if (/[;"\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function downloadCSV(filename, headers, rows) {
    const lines = [
      headers.map(escapeCsvCell).join(';'),
      ...rows.map((r) => r.map(escapeCsvCell).join(';'))
    ];
    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.csv') ? filename : filename + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.CsvExport = { downloadCSV };
})(window);
