// A spreadsheet runs a cell that starts with = + - @ as a formula. Such text gets a leading apostrophe.
export function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (typeof value !== 'number' && (/^\s*[=+\-@＝＋－＠]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export const toCsv = (rows) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n');

export function downloadCsv(filename, rows) {
  // The byte-order mark lets Excel read non-English names correctly.
  const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv(rows)}`], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
