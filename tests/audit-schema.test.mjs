import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, normalizeAlert, enqueue } from '../src/core.ts';
const sku = '6fd2c87f-b296-42f0-b197-1e91e994b900';
const sku2 = '06ebc4ee-1bb5-47dd-8120-11324bc54e06';
const plan = '11111111-2222-4333-8444-555555555555';
const actor = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const time = '2026-12-01T12:00:00.000Z';
const alert = { id: 'native-email-alert-1', time, actor, target: 'person@example.com', correlationId: '', eventIds: [] };
const license = (id = sku, disabledPlans = []) => ({ SkuId: id, DisabledPlans: disabledPlans });
const prop = (name, before, after) => ({ Name: name, OldValue: JSON.stringify(before), NewValue: JSON.stringify(after) });
const assigned = prop('AssignedLicense', [], [license()]);
function graph(props = [assigned], extra = {}) {
 return { id: 'audit-1', activityDateTime: time, activityDisplayName: 'Change user license.', result: 'success', correlationId: 'transaction-1', initiatedBy: { user: { id: actor } }, targetResources: [{ id: 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff', userPrincipalName: alert.target, modifiedProperties: props }], ...extra };
}
function sequence(props = [assigned], count = 3) {
 const text = JSON.stringify({ targetUpdatedProperties: JSON.stringify(props) });
 const size = Math.ceil(text.length / count);
 return Array.from({ length: count }, (_, i) => graph([], {
   id: 'fragment-' + (i + 1), additionalDetails: [
    { key: 'id', value: 'sequence-1' }, { key: 'seq', value: String(i + 1) },
    { key: 'c', value: String(count) }, { key: 'b', value: text.slice(i * size, (i + 1) * size) }
   ]
 }));
}
const run = records => analyze(alert, records, [{ skuId: sku, name: 'Office 365 E3' }], true, 'bounded');
const change = result => result.notices.filter(n => n.kind !== 'Manual review required');
test('mailbox identity pair matches Graph actor object ID and target UPN', () => {
 const r = run([{ rawEventData: graph() }]);
 assert.equal(change(r).length, 1); assert.equal(r.notices[0].target, alert.target); assert.equal(r.notices[0].actor, actor);
});
test('AssignedLicense GUID-only snapshot supplemented by LicenseAssignmentDetail plans', () => {
 const a = prop('AssignedLicense', [{ SkuId: sku }], [{ SkuId: sku }]);
 const d = prop('LicenseAssignmentDetail', [license()], [license(sku, [plan])]);
 const r = run([graph([a, d])]);
 assert.equal(r.notices.length, 1); assert.equal(r.notices[0].kind, 'Service-plan modification'); assert.match(r.notices[0].details[0], /disabled plans 11111111/);
});
test('LicenseAssignmentDetail alone never infers membership removal', () => {
 const r = run([graph([prop('LicenseAssignmentDetail', [license(), license(sku2)], [license()])])]);
 assert.equal(change(r).length, 0); assert.match(r.issues.join(' '), /membership coverage/);
});
test('detail-only known plan delta is reported with unresolved membership review', () => {
 const r = run([graph([prop('LicenseAssignmentDetail', [license()], [license(sku, [plan])])])]);
 assert.deepEqual(r.notices.map(n => n.kind), ['Service-plan modification', 'Manual review required']);
});
test('contradictory AssignedLicense and detail snapshots cannot produce a confirmed change', () => {
 const a = prop('AssignedLicense', [license()], [license(sku, [plan])]);
 const d = prop('LicenseAssignmentDetail', [license()], [license()]);
 const r = run([graph([a, d])]); assert.equal(change(r).length, 0); assert.match(r.issues.join(' '), /disagree/);
});
test('unsupported nested LicenseAssignmentDetail shape requires review', () => {
 const r = run([graph([prop('LicenseAssignmentDetail', { assignments: [license()] }, [])])]);
 assert.equal(change(r).length, 0); assert.equal(r.notices[0].kind, 'Manual review required');
});
test('additionalDetails sequences reconstruct shuffled escaped JSON once', () => {
 const parts = sequence(); const r = run([parts[2], parts[0], parts[1]]);
 assert.equal(r.notices.length, 1); assert.equal(r.notices[0].kind, 'License assignment');
 assert.deepEqual(r.notices[0].recordIds, ['fragment-1', 'fragment-2', 'fragment-3']);
});
test('missing fragment never becomes empty old state', () => {
 const parts = sequence(); const r = run([parts[0], parts[2]]);
 assert.equal(change(r).length, 0); assert.match(r.issues.join(' '), /Missing sequence part 2/);
});
test('identical duplicate sequence parts are tolerated and replay key stable', () => {
 const parts = sequence(); const first = run(parts).notices[0]; const replay = run([...parts.reverse(), parts[0]]).notices[0];
 assert.equal(first.key, replay.key); assert.equal(enqueue(enqueue([], [first], time), [replay], time).length, 1);
});
test('conflicting duplicate bytes and counts reject sequence', () => {
 for (const field of ['b', 'c']) {
  const parts = sequence(); const conflict = structuredClone(parts[0]);
  conflict.additionalDetails.find(d => d.key === field).value = field === 'b' ? 'corrupt' : '4';
  const r = run([...parts, conflict]); assert.equal(change(r).length, 0); assert.match(r.issues.join(' '), /Conflicting/);
 }
});
test('fragment actor, target, operation, transaction and group ID isolation', () => {
 for (const mutate of [
  p => p.initiatedBy.user.id = 'other-actor',
  p => p.targetResources[0].userPrincipalName = 'other@example.com',
  p => p.activityDisplayName = 'Update user',
  p => p.correlationId = 'other-transaction',
  p => p.additionalDetails.find(d => d.key === 'id').value = 'other-group'
 ]) { const parts = sequence(); mutate(parts[1]); assert.equal(change(run(parts)).length, 0); }
});
test('zero-based, noninteger and over-limit sequence metadata rejected', () => {
 for (const [key, value] of [['seq', '0'], ['seq', '1.5'], ['c', '101'], ['c', '0']]) {
  const parts = sequence(); parts[0].additionalDetails.find(d => d.key === key).value = value;
  assert.equal(change(run(parts)).length, 0);
 }
});
test('failed fragment cannot complete otherwise valid sequence', () => {
 const parts = sequence(); parts[1].result = 'failure'; assert.equal(change(run(parts)).length, 0);
});
test('late complete sequence resolves prior review without suppressing the delta', () => {
 const parts = sequence(); const prior = enqueue([], run(parts.slice(0, 1)).notices, time);
 const complete = run(parts); assert.equal(change(complete).length, 1); assert.equal(enqueue(prior, complete.notices, time).length, 2);
});
test('different later transaction with identical fragments is not suppressed', () => {
 const first = run(sequence()).notices[0];
 const later = sequence().map(p => ({ ...p, correlationId: 'transaction-2' }));
 assert.notEqual(first.key, run(later).notices[0].key);
});
test('UAL ExtendedProperties additionalDetails JSON packets supported', () => {
 const parts = sequence().map(p => ({ Id: p.id, CreationTime: time, UserId: actor, ObjectId: alert.target, InterSystemsId: p.correlationId, Operation: 'Change user license.', ResultStatus: 'Success', ExtendedProperties: [{ Name: 'additionalDetails', Value: JSON.stringify([Object.fromEntries(p.additionalDetails.map(d => [d.key, d.value]))]) }] }));
 assert.equal(run(parts).notices[0].kind, 'License assignment');
});
test('sequence and merged detail events with different correlation IDs remain ambiguous', () => {
 const merged = graph([prop('LicenseAssignmentDetail', [], [license()])], { id: 'merged', correlationId: 'merged-correlation' });
 const r = run([...sequence(), merged]); assert.equal(change(r).length, 0); assert.match(r.issues.join(' '), /Ambiguous/);
});
test('explicit fragment audit ID links to reconstructed transaction', () => {
 const r = analyze({ ...alert, actor: '', target: '', eventIds: ['fragment-3'] }, sequence(), [], true, 'bounded');
 assert.equal(change(r).length, 1); assert.match(r.notices[0].confidence, /Explicit/);
});
test('sequence payload corruption and missing targetUpdatedProperties produce review', () => {
 for (const body of ['{broken', JSON.stringify({ unrelated: [] })]) {
  const parts = sequence([], 1); parts[0].additionalDetails.find(d => d.key === 'b').value = body;
  assert.equal(change(run(parts)).length, 0);
 }
});
test('bounded is a query scope declaration, overflow still requires review', () => {
 assert.equal(run([graph()]).notices.length, 1);
 assert.equal(analyze(alert, [graph()], [], true, 'limited').notices.length, 2);
});
test('mail extraction contract rejects UPN-as-actor, malformed GUID and display-name target', () => {
 for (const bad of [{ actor: 'admin@example.com' }, { actor: 'zzzzzzzz-bbbb-4ccc-8ddd-eeeeeeeeeeee' }, { target: 'Person Display Name' }, { target: 'person@example.com[mailto:person@example.com]' }]) {
  assert.throws(() => normalizeAlert({ ...alert, schema: 'licenseguard/mail-v1', ...bad }), /Email/);
 }
 assert.equal(normalizeAlert({ ...alert, schema: 'licenseguard/mail-v1' }).actor, actor);
});
test('mail extraction contract does not use receipt time when activity time is missing', () => {
 assert.throws(() => normalizeAlert({ ...alert, schema: 'licenseguard/mail-v1', time: '', receivedDateTime: time }), /timestamp/);
});
