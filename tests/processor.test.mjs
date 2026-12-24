import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../office-scripts/LicenseGuard.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2019 } }).outputText;
const main = vm.runInNewContext(js + '\nmain', { ExcelScript: { DeleteShiftDirection: { up: 'up' } } });
const business = 'cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46';
const teams = '6432c818-bcef-43b6-9290-aec052964950';
const plan = '11111111-2222-4333-8444-555555555555';
const time = '2026-12-01T12:00:00Z';
const license = (SkuId = business, DisabledPlans = []) => ({ SkuId, DisabledPlans });
const property = (Name, OldValue, NewValue) => ({ Name, OldValue: JSON.stringify(OldValue), NewValue: JSON.stringify(NewValue) });
const catalog = { [business]: 'Microsoft 365 Business Premium', [teams]: 'Microsoft Teams Premium' };

class FakeWorksheet {
  constructor() { this.rows = []; }
  getUsedRange() { return this.rows.length ? { getValues: () => this.rows.map(r => [...r]) } : undefined; }
  getRange(address) {
    assert.equal(address, 'A1:E1');
    return { delete: direction => { assert.equal(direction, 'up'); this.rows.shift(); } };
  }
  getRangeByIndexes(index, column, count, width) {
    assert.equal(column, 0); assert.equal(count, 1); assert.equal(width, 5);
    return { setValues: values => { assert.equal(values.length, 1); this.rows[index] = [...values[0]]; } };
  }
}
class FakeWorkbook {
  constructor() { this.sheets = new Map([['Sheet1', new FakeWorksheet()]]); }
  getWorksheet(name) { return this.sheets.get(name); }
  addWorksheet(name) { const sheet = new FakeWorksheet(); this.sheets.set(name, sheet); return sheet; }
}
function row(props, overrides = {}) {
  return { ObjectId: 'person@example.com', UserId: 'admin@example.com', Operation: 'Change user license.',
    ResultStatus: 'Success', CreationTime: time, Id: 'synthetic-audit-001', InterSystemsId: 'synthetic-correlation-001',
    ModifiedProperties: props, ExtendedProperties: [], ...overrides };
}
const invoke = (book, rows, names = catalog) => main(book, JSON.stringify(rows.map(rawDataJson => ({ rawDataJson }))), JSON.stringify(names));
const history = book => book.getWorksheet('RecentAlerts')?.rows ?? [];

test('paste-ready source remains byte-for-byte equivalent to the supplied implementation after line-ending normalization', () => {
  assert.equal(createHash('sha256').update(source).digest('hex'), '32ce8a24f2394d91eecf390ae0b90f79baff9e717af4ab288e2b5d3787c990fe');
  assert.match(source, /function main\(workbook: ExcelScript\.Workbook, matched: string, catalog: string\): string/);
});
test('assignment creates RecentAlerts and emits HTML', () => {
  const book = new FakeWorkbook(); const html = invoke(book, [row([property('AssignedLicense', [], [license()])])]);
  assert.match(html, /<b>Assigned<\/b> Microsoft 365 Business Premium/);
  assert.match(html, /Changed by: admin@example.com/);
  assert.equal(history(book).length, 1);
});
test('removal emits a removal and reserves one history row', () => {
  const book = new FakeWorkbook(); const html = invoke(book, [row([property('AssignedLicense', [license()], [])])]);
  assert.match(html, /<b>Removed<\/b> Microsoft 365 Business Premium/); assert.equal(history(book).length, 1);
});
test('replacement includes both license products', () => {
  const html = invoke(new FakeWorkbook(), [row([property('AssignedLicense', [license()], [license(teams)])])]);
  assert.match(html, /<b>Removed<\/b> Microsoft 365 Business Premium/); assert.match(html, /<b>Assigned<\/b> Microsoft Teams Premium/);
});
test('disabled-plan change emits modification without changing assignment', () => {
  const html = invoke(new FakeWorkbook(), [row([property('AssignedLicense', [license()], [license(business, [plan])])])]);
  assert.match(html, /<b>Modified<\/b> Microsoft 365 Business Premium/); assert.match(html, new RegExp(plan));
});
test('LicenseAssignmentDetail supports object arrays and serialized string entries', () => {
  const detail = property('LicenseAssignmentDetail', [`SkuId = ${business}, DisabledPlans = []`], [license(business, [plan])]);
  assert.match(invoke(new FakeWorkbook(), [row([detail])]), /<b>Modified<\/b>/);
});
test('unknown SKU remains visible and dynamic text is HTML escaped', () => {
  const hostile = '<img src=x onerror=alert(1)>&';
  const html = invoke(new FakeWorkbook(), [row([property('AssignedLicense', [], [license()])], { ObjectId: hostile })], { [business]: hostile });
  assert.doesNotMatch(html, /<img/); assert.match(html, /&lt;img/); assert.match(html, /&amp;/);
  const fallback = invoke(new FakeWorkbook(), [row([property('AssignedLicense', [], [license(teams)])])], {});
  assert.match(fallback, new RegExp(teams));
});
test('unchanged entitlement returns empty string without creating history', () => {
  const book = new FakeWorkbook(); assert.equal(invoke(book, [row([property('AssignedLicense', [license()], [license()])])]), '');
  assert.equal(book.getWorksheet('RecentAlerts'), undefined);
});
test('same audit event is suppressed; later independent event is retained', () => {
  const book = new FakeWorkbook(); const first = row([property('AssignedLicense', [], [license()])]);
  assert.notEqual(invoke(book, [first]), ''); assert.equal(invoke(book, [first]), '');
  assert.notEqual(invoke(book, [{ ...first, Id: 'synthetic-audit-002', CreationTime: '2026-12-01T12:02:00Z' }]), '');
  assert.equal(history(book).length, 2);
});
test('same delta in alternate property representation within 60 seconds is suppressed', () => {
  const book = new FakeWorkbook(); invoke(book, [row([property('AssignedLicense', [], [license()])])]);
  const alt = row([property('LicenseAssignmentDetail', [], [license()])], { Id: 'synthetic-audit-002', CreationTime: '2026-12-01T12:00:30Z' });
  assert.equal(invoke(book, [alt]), ''); assert.equal(history(book).length, 1);
});
test('history reservation precedes email delivery and caps at 500 rows', () => {
  const book = new FakeWorkbook(); const sheet = book.addWorksheet('RecentAlerts');
  sheet.rows = Array.from({ length: 500 }, (_, i) => [`event:old-${i}`, 'other', 0, 'AssignedLicense', 'old']);
  const html = invoke(book, [row([property('AssignedLicense', [], [license()])])]);
  assert.notEqual(html, ''); assert.equal(sheet.rows.length, 500); assert.equal(sheet.rows[0][0], 'event:old-1');
  assert.equal(sheet.rows[499][0], 'event:synthetic-audit-001');
  assert.equal(invoke(book, [row([property('AssignedLicense', [], [license()])])]), '');
});
test('fragmented additionalDetails reconstructs shuffled parts', () => {
  const payload = JSON.stringify({ targetUpdatedProperties: JSON.stringify([property('AssignedLicense', [], [license()])]) });
  const size = Math.ceil(payload.length / 3);
  const parts = Array.from({ length: 3 }, (_, i) => row([], { Id: `part-${i + 1}`, ExtendedProperties: [{ Name: 'additionalDetails', Value: JSON.stringify({ id: 'synthetic-sequence-001', seq: String(i + 1), c: '3', b: payload.slice(i * size, (i + 1) * size) }) }] }));
  const book = new FakeWorkbook(); assert.match(invoke(book, [parts[2], parts[0], parts[1]]), /Assigned/);
  assert.equal(history(book)[0][0], 'event:synthetic-sequence-001');
  assert.throws(() => invoke(new FakeWorkbook(), [parts[0], parts[2]]), /Review: incomplete or mixed group/);
});
test('conflicting fragments and ambiguous audit rows require review', () => {
  const base = row([property('AssignedLicense', [], [license()])]);
  assert.throws(() => invoke(new FakeWorkbook(), [base, { ...base, Id: 'other' }]), /Review: multiple independent records/);
  assert.throws(() => invoke(new FakeWorkbook(), [{ ...base, ResultStatus: 'Failure' }]), /Review: ambiguous activity/);
  assert.throws(() => invoke(new FakeWorkbook(), []), /Review: no matching event/);
});
test('indirect or malformed assignment evidence is rejected', () => {
  const target = [{ Type: 2, ID: 'User_aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' }];
  const bad = license(); bad.ReferenceObjectId = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
  assert.throws(() => invoke(new FakeWorkbook(), [row([property('LicenseAssignmentDetail', [], [bad])], { Target: target })]), /Review: indirect or failed assignment detail/);
  assert.throws(() => invoke(new FakeWorkbook(), [row([property('AssignedLicense', 'not an array', [])])]), /Review: missing license array/);
});
test('committed synthetic examples match the original three-parameter contract', () => {
  const directory = new URL('../samples/', import.meta.url);
  for (const file of fs.readdirSync(directory).filter(name => name.endsWith('.json'))) {
    const sample = JSON.parse(fs.readFileSync(new URL(file, directory), 'utf8'));
    assert.equal(sample.synthetic, true); assert.ok(Array.isArray(sample.matched));
    const book = new FakeWorkbook();
    if (file === 'incomplete.json') assert.throws(() => main(book, JSON.stringify(sample.matched), JSON.stringify(sample.catalog)), /Review: incomplete or mixed group/);
    else {
      const html = main(book, JSON.stringify(sample.matched), JSON.stringify(sample.catalog));
      if (file === 'unchanged.json') assert.equal(html, '');
      else {
        assert.match(html, /<b>(Assigned|Removed|Modified)<\/b>/);
        assert.equal(html + '\n', fs.readFileSync(new URL('../templates/' + file.replace('.json', '.html'), import.meta.url), 'utf8'));
      }
    }
  }
});
