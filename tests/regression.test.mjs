import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, normalizeAlert, timestamp, enqueue } from '../src/core.ts';
const dir = new URL('../samples/', import.meta.url);
for (const file of fs.readdirSync(dir).filter(n => n.endsWith('.json') && n !== 'defender-alert.json')) {
 test('fixture: ' + file, () => {
  const s = JSON.parse(fs.readFileSync(new URL(file, dir)));
  const r = analyze(normalizeAlert(s.alert), s.records, [], true, s.coverage);
  assert.deepEqual(r.notices.map(n => n.kind), s.expectedKinds);
 });
}
test('invalid real calendar dates are rejected', () => assert.throws(() => timestamp('2026-02-30T12:00:00Z'), /calendar/));
test('aggregate workbook budget is enforced before writing', () => {
 const row = { key: 'x', status: 'sent', created: '2026-12-01T00:00:00Z', updated: '2026-12-01T00:00:00Z', payload: 'x'.repeat(749999) };
 assert.throws(() => enqueue([row], [], row.created), /budget/);
});
