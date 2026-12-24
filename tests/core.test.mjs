import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, normalizeAlert, normalizeRecord, canonicalLicenses, enqueue, retain, escapeHtml, parseJson, timestamp } from '../src/core.ts';
const A = '6fd2c87f-b296-42f0-b197-1e91e994b900';
const B = '06ebc4ee-1bb5-47dd-8120-11324bc54e06';
const P = '11111111-2222-4333-8444-555555555555';
const time = '2026-12-01T12:00:00.000Z';
const alert = { id: 'alert-1', time, actor: 'admin@example.com', target: 'person@example.com', correlationId: 'transaction-1', eventIds: [] };
const license = (skuId = A, disabledPlans = []) => ({ skuId, disabledPlans });
const event = (extra = {}) => ({ schema: 'licenseguard/v1', id: 'audit-1', correlationId: 'transaction-1', time, actor: alert.actor, target: alert.target, operation: 'Change user license.', result: 'success', before: [], after: [license()], ...extra });
const run = (records, options = {}) => analyze(options.alert || alert, records, [{ skuId: A, name: 'Office 365 E3' }], options.final ?? true, options.coverage || 'complete');
test('assignment resolves product and retains audit identity', () => {
  const n = run([event()]).notices[0];
  assert.equal(n.kind, 'License assignment'); assert.match(n.html, /Office 365 E3/); assert.deepEqual(n.recordIds, ['audit-1']);
});
test('removal and replacement are distinct', () => {
  assert.equal(run([event({ before: [license()], after: [] })]).notices[0].kind, 'License removal');
  assert.equal(run([event({ before: [license()], after: [license(B)] })]).notices[0].kind, 'License replacement');
});
test('service-plan direction is correct', () => {
  const n = run([event({ before: [license(A, [P])], after: [license()] })]).notices[0];
  assert.equal(n.kind, 'Service-plan modification'); assert.match(n.details[0], new RegExp('enabled plans ' + P));
  const d = run([event({ before: [license()], after: [license(A, [P])] })]).notices[0];
  assert.match(d.details[0], new RegExp('disabled plans ' + P));
});
test('explicit empty differs from missing and null snapshots', () => {
  for (const before of [undefined, null]) { const r = run([event({ before })]); assert.equal(r.notices[0].kind, 'Manual review required'); }
  assert.equal(canonicalLicenses('[]').length, 0);
});
test('fragments combine only within one transaction', () => {
  const r = run([event({ before: null }), event({ id: 'audit-2', after: null })]);
  assert.equal(r.notices.length, 1); assert.deepEqual(r.notices[0].recordIds, ['audit-1', 'audit-2']);
});
test('cross transaction and cross target fragments never merge', () => {
  for (const extra of [{ correlationId: 'other' }, { target: 'other@example.com' }, { actor: 'other@example.com' }]) {
    const r = run([event({ before: null }), event({ id: 'audit-2', after: null, ...extra })]);
    assert.ok(r.notices.every(n => n.kind === 'Manual review required'));
  }
});
test('conflicting fragments are reviewable, not guessed', () => {
  const r = run([event(), event({ id: 'audit-2', after: [license(B)] })]);
  assert.equal(r.notices.length, 1); assert.match(r.issues.join(' '), /Conflicting/);
});
test('multiple explicit linked transactions are all processed', () => {
  const r = run([event(), event({ id: 'audit-2', correlationId: 'transaction-2', after: [license(B)] })], { alert: { ...alert, eventIds: ['audit-1', 'audit-2'] } });
  assert.equal(r.notices.length, 2);
});
test('time-only identity-free records are never attributed', () => {
  const r = run([event()], { alert: { ...alert, actor: '', target: '', correlationId: '' } });
  assert.equal(r.matched, 0); assert.equal(r.notices[0].kind, 'Manual review required');
});
test('heuristic matches are labeled; ambiguous transactions are blocked', () => {
  const a = { ...alert, correlationId: '' };
  assert.match(run([event()], { alert: a }).notices[0].confidence, /Heuristic/);
  assert.match(run([event(), event({ id: 'two', correlationId: 'two' })], { alert: a }).issues.join(' '), /Ambiguous/);
});
test('explicit links take precedence over nearby unrelated events', () => {
  const r = run([event(), event({ id: 'two', correlationId: 'two' })]); assert.equal(r.matched, 1);
});
test('ten minute window boundary and out-of-window rejection', () => {
  const a = { ...alert, correlationId: '' };
  assert.equal(run([event({ time: '2026-12-01T12:10:00Z' })], { alert: a }).matched, 1);
  assert.equal(run([event({ time: '2026-12-01T12:10:01Z' })], { alert: a }).matched, 0);
});
test('delayed evidence retries before final review', () => {
  const early = run([], { final: false }); assert.equal(early.retry, true); assert.equal(early.notices.length, 0);
  assert.equal(run([]).notices[0].kind, 'Manual review required'); assert.equal(run([event()]).notices[0].kind, 'License assignment');
});
test('failed, malformed and unsupported records do not abort valid siblings', () => {
  const r = run([event({ result: 'failure' }), event({ id: 'bad', before: '[broken' }), event({ id: 'good' })]);
  assert.equal(r.notices[0].kind, 'License assignment'); assert.equal(r.notices[1].kind, 'Manual review required'); assert.equal(r.issues.length, 2);
});
test('missing plan lists report unknown, never fabricate enablement', () => {
  const r = run([event({ before: [{ skuId: A }], after: [license(A, [P])] })]);
  assert.ok(r.notices.every(n => n.kind === 'Manual review required')); assert.match(r.issues.join(' '), /Service-plan coverage/);
});
test('unknown SKU retained, catalog HTML escaped', () => {
  assert.match(run([event({ after: [license(B)] })]).notices[0].html, /Unknown SKU/);
  const n = analyze(alert, [event()], [{ skuId: A, name: '<img src=x onerror="x">' }], true, 'complete').notices[0];
  assert.ok(!n.html.includes('<img')); assert.match(n.html, /&lt;img/);
});
test('HTML fields and all five special characters are escaped', () => {
  assert.equal(escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
  const n = run([event({ actor: '<script>alert(1)</script>' })]).notices[0]; assert.ok(!n.html.includes('<script>'));
});
test('source limits produce a separate review notification', () => {
  const r = run([event()], { coverage: 'limited' }); assert.equal(r.notices.length, 2); assert.match(r.issues[0], /coverage/);
});
test('duplicate events and reordered snapshots have stable keys', () => {
  const r = run([event(), event()]); assert.equal(r.notices.length, 1);
  const one = run([event({ after: [license(A), license(B)] })]).notices[0];
  const two = run([event({ after: [license(B), license(A)] })]).notices[0]; assert.equal(one.key, two.key);
});
test('replays suppress duplicates, later same entitlement changes survive', () => {
  const first = run([event()]).notices;
  const rows = enqueue([], first, time);
  assert.equal(enqueue(rows, first, time).length, 1);
  const later = run([event({ id: 'audit-later', correlationId: 'transaction-later' })], { alert: { ...alert, correlationId: 'transaction-later' } }).notices;
  assert.equal(enqueue(rows, later, time).length, 2);
});
test('review does not suppress subsequent enrichment', () => {
  const rows = enqueue([], run([]).notices, time);
  assert.equal(enqueue(rows, run([event()]).notices, time).length, 2);
});
test('pending is never age-evicted, sent rows expire', () => {
  const rows = enqueue([], run([event()]).notices, time);
  assert.equal(retain(rows, '2026-12-20T00:00:00Z').length, 1);
  rows[0].status = 'sent'; assert.equal(retain(rows, '2026-12-20T00:00:00Z').length, 0);
});
test('pending and total caps fail loudly', () => {
  const n = run([event()]).notices[0];
  assert.throws(() => enqueue([], Array.from({ length: 101 }, (_, i) => ({ ...n, key: 'key-' + i })), time), /capacity/);
  const rows = Array.from({ length: 1000 }, (_, i) => ({ key: 'k' + i, status: 'sent', created: time, updated: time, payload: '{}' }));
  assert.throws(() => enqueue(rows, [n], time), /capacity/);
});
test('payload and record bounds enforced', () => {
  assert.throws(() => parseJson(' '.repeat(250001)), /exceeds/);
  assert.throws(() => run(Array.from({ length: 101 }, () => event())), /100 records/);
  assert.throws(() => normalizeRecord(event({ id: 'x'.repeat(257) })), /Identifier/);
});
test('duplicate SKUs, malformed plans and ambiguous timestamp rejected', () => {
  assert.throws(() => canonicalLicenses([license(), license()]), /Duplicate/);
  assert.throws(() => canonicalLicenses([license(A, ['not-a-guid'])]), /plan/);
  assert.throws(() => timestamp('2026-12-01 12:00:00'), /UTC/);
});
test('UAL JSON wrapper uses audit actor and modified property snapshots', () => {
  const ual = { Id: 'ual-1', InterSystemsId: 'transaction-1', CreationTime: time, UserId: alert.actor, ObjectId: alert.target, Operation: 'Update user.', ResultStatus: 'Success', ModifiedProperties: [{ Name: 'AssignedLicense', OldValue: '[]', NewValue: JSON.stringify([{ SkuId: A, DisabledPlans: [] }]) }] };
  assert.equal(run([{ AuditData: JSON.stringify(ual) }]).notices[0].kind, 'License assignment');
  assert.equal(normalizeRecord({ rawEventData: ual }).id, 'ual-1');
});
test('Graph adapter preserves app identity and requires a single target', () => {
  const g = { id: 'graph-1', correlationId: alert.correlationId, activityDateTime: time, activityDisplayName: 'Change user license', result: 'success', initiatedBy: { app: { servicePrincipalId: 'synthetic-service-principal' } }, targetResources: [{ id: alert.target, modifiedProperties: [{ displayName: 'AssignedLicenses', oldValue: '[]', newValue: JSON.stringify([license()]) }] }] };
  assert.equal(normalizeRecord(g).actor, 'synthetic-service-principal'); assert.equal(run([g]).notices[0].actor, 'synthetic-service-principal');
  assert.throws(() => normalizeRecord({ ...g, targetResources: [] }), /one target/);
});
test('raw Defender alert normalization does not misuse CorrelationKey or CompromisedEntity', () => {
  const a = normalizeAlert({ ProviderAlertId: 'Alert-2', StartTimeUtc: time, CorrelationKey: 'do-not-use', CompromisedEntity: 'NotTheActor' });
  assert.equal(a.id, 'alert-2'); assert.equal(a.actor, ''); assert.equal(a.correlationId, '');
});
test('Microsoft seven-digit fractional seconds normalize to milliseconds', () => {
  assert.equal(timestamp('2026-12-01T12:00:00.1234567Z'), '2026-12-01T12:00:00.123Z');
});
test('record IDs distinguish subsequent same-delta events when no transaction ID exists', () => {
  const a = { ...alert, correlationId: '' };
  const n1 = run([event({ correlationId: '' })], { alert: a }).notices[0];
  const n2 = run([event({ id: 'later-event', correlationId: '' })], { alert: a }).notices[0];
  assert.notEqual(n1.key, n2.key);
});
test('catalog changes do not alter duplicate identity', () => {
  const n1 = run([event()]).notices[0];
  const n2 = analyze(alert, [event()], [{ skuId: A, name: 'Renamed product' }], true, 'complete').notices[0];
  assert.equal(n1.key, n2.key);
});
test('returned pending state does not mutate caller state', () => {
  const rows = enqueue([], run([event()]).notices, time);
  const copy = JSON.stringify(rows); enqueue(rows, run([]).notices, time);
  assert.equal(JSON.stringify(rows), copy);
});
