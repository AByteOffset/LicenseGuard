import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
const source = fs.readFileSync(new URL('../office-scripts/LicenseGuard.ts', import.meta.url), 'utf8');
function fixture() {
  const tables = {};
  const table = (headers, rows) => ({ rows, getRowCount: () => rows.length,
    getHeaderRowRange: () => ({ getTexts: () => [headers] }),
    getRangeBetweenHeaderAndTotal: () => ({ getTexts: () => rows.map(r => [...r]), getCell: (i, j) => ({ setValue: v => { rows[i][j] = v; } }) }),
    addRows: (_, added) => rows.push(...added), deleteRowsAt: (i, count) => rows.splice(i, count) });
  tables.History = table(['Key', 'Status', 'CreatedUtc', 'UpdatedUtc', 'Payload'], [['', '', '', '', '']]);
  tables.Catalog = table(['SkuId', 'ProductName'], []);
  const context = vm.createContext({}); vm.runInContext(stripTypeScriptTypes(source), context);
  return { tables, run: (...args) => JSON.parse(context.main({ getTable: n => tables[n] }, ...args)) };
}
const time = '2026-12-01T12:00:00Z';
const a = JSON.stringify({ id: 'alert-1', time });
test('adapter persists before return, drain replays, ack suppresses', () => {
  const { tables, run } = fixture();
  const r = run('process', a, '[]', true, 'unknown', '[]', time);
  assert.equal(r.notifications.length, 1); assert.equal(tables.History.rows[0][1], 'pending');
  assert.equal(run('drain', '{}', '[]', false, 'unknown', '[]', time).notifications.length, 1);
  run('ack', '{}', '[]', false, 'unknown', JSON.stringify([r.notifications[0].key]), time);
  assert.equal(run('drain', '{}', '[]', false, 'unknown', '[]', time).notifications.length, 0);
  assert.equal(run('process', a, '[]', true, 'unknown', '[]', time).notifications.length, 0);
});
test('ack unknown keys fails; repeat ack is safe', () => {
  const { run } = fixture(); assert.throws(() => run('ack', '{}', '[]', false, '', '["missing"]', time), /Unknown/);
  const r = run('process', a, '[]', true, 'unknown', '[]', time);
  const args = ['ack', '{}', '[]', false, '', JSON.stringify([r.notifications[0].key]), time]; run(...args); run(...args);
});
test('corrupt history stops processing and remains intact', () => {
  const { run, tables } = fixture(); tables.History.rows.push(['x', 'bad', time, time, '{}']);
  assert.throws(() => run('drain', '{}', '[]', false, '', '[]', time), /status/); assert.equal(tables.History.rows.length, 2);
});
test('expired sent rows removed; pending remains', () => {
  const { run, tables } = fixture(); const r = run('process', a, '[]', true, '', '[]', time);
  run('ack', '{}', '[]', false, '', JSON.stringify([r.notifications[0].key]), time);
  run('drain', '{}', '[]', false, '', '[]', '2026-12-10T00:00:00Z'); assert.equal(tables.History.rows.length, 0);
});
test('malformed JSON fails without workbook mutation', () => {
  const { run, tables } = fixture(); assert.throws(() => run('process', a, '{bad', true, '', '[]', time)); assert.equal(tables.History.rows.length, 1);
});
test('failed append does not return unsaved notifications', () => {
  const { run, tables } = fixture(); tables.History.addRows = () => { throw new Error('Workbook unavailable'); };
  assert.throws(() => run('process', a, '[]', true, '', '[]', time), /unavailable/);
});
test('batched expiry preserves interleaved pending records', () => {
  const { run, tables } = fixture();
  const first = run('process', a, '[]', true, '', '[]', time).notifications[0];
  const original = tables.History.rows[0];
  tables.History.rows.length = 0;
  for (let i = 0; i < 20; i++) {
    const key = JSON.stringify(['review', 'alert-' + i]);
    const payload = JSON.stringify({ ...first, key });
    tables.History.rows.push([key, i % 5 === 0 ? 'pending' : 'sent', original[2], original[3], payload]);
  }
  const r = run('drain', '{}', '[]', false, '', '[]', '2026-12-10T00:00:00Z');
  assert.equal(r.pending, 4); assert.equal(tables.History.rows.length, 4); assert.ok(tables.History.rows.every(row => row[1] === 'pending'));
});
