/** Workbook adapter. Bundled after core.ts; never run concurrently against one workbook. */
function main(workbook: ExcelScript.Workbook, command: string, alertJson: string = '{}', recordsJson: string = '[]', finalAttempt: boolean = false, coverage: string = 'unknown', ackJson: string = '[]', nowIso: string = ''): string {
  const now = timestamp(nowIso || new Date().toISOString());
  const history = workbook.getTable('History'); const catalogTable = workbook.getTable('Catalog');
  if (!history || !catalogTable) throw new Error('Use the LicenseGuard workbook template');
  const headers = history.getHeaderRowRange().getTexts()[0];
  if (headers.join('|') !== 'Key|Status|CreatedUtc|UpdatedUtc|Payload') throw new Error('History schema changed');
  if (history.getRowCount() > LIMITS.history + 1) throw new Error('History capacity exceeded');
  const data = history.getRowCount() ? history.getRangeBetweenHeaderAndTotal().getTexts() : [];
  const rows: HistoryRow[] = [];
  data.forEach(r => {
    if (!r[0]) { if (r.some(c => c !== '')) throw new Error('Malformed blank history row'); return; }
    if (r[1] !== 'pending' && r[1] !== 'sent') throw new Error('Invalid history status');
    timestamp(r[2]); timestamp(r[3]);
    const parsed = obj(parseJson(r[4]));
    if (str(parsed.key) !== r[0] || typeof parsed.html !== 'string') throw new Error('Corrupt history payload');
    if (rows.some(x => x.key === r[0])) throw new Error('Duplicate history key; restore/reconcile workbook');
    rows.push({ key: r[0], status: r[1], created: r[2], updated: r[3], payload: r[4] });
  });
  if (rows.length > LIMITS.history) throw new Error('History capacity exceeded');
  if (command === 'ack') {
    const ids = parseJson(ackJson);
    if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string')) throw new Error('ackJson must be an array of keys');
    if (ids.some(k => !rows.some(r => r.key === k))) throw new Error('Unknown acknowledgement key');
    data.forEach((r, i) => { if (ids.indexOf(r[0]) >= 0 && r[1] !== 'sent') {
      history.getRangeBetweenHeaderAndTotal().getCell(i, 1).setValue('sent');
      history.getRangeBetweenHeaderAndTotal().getCell(i, 3).setValue(now);
    } });
    return JSON.stringify({ acknowledged: ids.length });
  }
  if (command !== 'process' && command !== 'drain') throw new Error('Use process, drain or ack');
  let result: Analysis = { notices: [], issues: [], retry: false, matched: 0 };
  if (command === 'process') {
    const parsed = parseJson(recordsJson);
    if (!Array.isArray(parsed)) throw new Error('recordsJson must be an array');
    if (catalogTable.getHeaderRowRange().getTexts()[0].slice(0, 2).join('|') !== 'SkuId|ProductName') throw new Error('Catalog schema changed');
    const catalog: CatalogItem[] = catalogTable.getRowCount() ? catalogTable.getRangeBetweenHeaderAndTotal().getTexts().filter(r => !!r[0]).map(r => ({ skuId: r[0], name: r[1] })) : [];
    result = analyze(normalizeAlert(parseJson(alertJson)), parsed, catalog, finalAttempt, coverage);
  }
  const next = enqueue(rows, result.notices, now);
  // Delete contiguous expired/blank spans bottom-up, in batches of at most 500.
  // This avoids one workbook call per expired row. Pending rows are never evicted.
  let end = data.length - 1;
  while (end >= 0) {
    if (data[end][0] && next.some(r => r.key === data[end][0])) { end--; continue; }
    let start = end;
    while (start > 0 && (!data[start - 1][0] || !next.some(r => r.key === data[start - 1][0])) && end - start < 499) start--;
    history.deleteRowsAt(start, end - start + 1);
    end = start - 1;
  }
  const fresh = next.filter(r => !rows.some(old => old.key === r.key));
  if (fresh.length) history.addRows(-1, fresh.map(r => [r.key, r.status, r.created, r.updated, r.payload]));
  // Keys and payloads begin with JSON delimiters; no untrusted text is written as a formula.
  const notifications = next.filter(r => r.status === 'pending').slice(0, 20).map(r => JSON.parse(r.payload) as Notice);
  return JSON.stringify({ notifications, issues: result.issues, retry: result.retry, matched: result.matched, pending: next.filter(r => r.status === 'pending').length });
}
