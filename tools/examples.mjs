import fs from 'node:fs';
import path from 'node:path';
import { analyze } from '../src/core.ts';
const root = path.resolve(import.meta.dirname, '..');
const write = (name, value) => { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'); };
const sku = '6fd2c87f-b296-42f0-b197-1e91e994b900';
const other = '06ebc4ee-1bb5-47dd-8120-11324bc54e06';
const license = (skuId = sku, disabledPlans = []) => ({ skuId, disabledPlans });
const alert = { id: 'synthetic-alert-001', time: '2026-12-01T12:00:00.000Z', actor: 'admin@example.com', target: 'person@example.com', correlationId: 'synthetic-transaction-001', eventIds: [] };
const record = { schema: 'licenseguard/v1', id: 'synthetic-audit-001', correlationId: alert.correlationId, time: alert.time, actor: alert.actor, target: alert.target, operation: 'Change user license.', result: 'success', before: [], after: [license()] };
const examples = {
 'assignment': [record],
 'removal': [{ ...record, before: [license()], after: [] }],
 'replacement': [{ ...record, before: [license()], after: [license(other)] }],
 'service-plan': [{ ...record, before: [license()], after: [license(sku, ['11111111-2222-4333-8444-555555555555'])] }],
 'fragmented': [{ ...record, before: null }, { ...record, id: 'synthetic-audit-002', after: null }],
 'missing': [],
 'malformed': [{ ...record, before: '[invalid' }],
 'ambiguous': [{ ...record, correlationId: 'transaction-a' }, { ...record, id: 'synthetic-audit-002', correlationId: 'transaction-b', after: [license(other)] }],
 'multiple': [record, { ...record, id: 'synthetic-audit-002', correlationId: 'transaction-b', after: [license(other)] }],
 'html-injection': [{ ...record, actor: '<img src=x onerror="alert(1)">' }]
};
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog/sku-catalog.json')));
for (const [name, records] of Object.entries(examples)) {
 const a = name === 'ambiguous' ? { ...alert, correlationId: '' } : name === 'multiple' ? { ...alert, eventIds: records.map(r => r.id) } : alert;
 const result = analyze(a, records, catalog, true, 'complete');
 write('samples/' + name + '.json', { synthetic: true, alert: a, records, coverage: 'complete', expectedKinds: result.notices.map(n => n.kind) });
 if (['assignment','removal','replacement','service-plan','missing'].includes(name)) write('templates/' + name + '.html', result.notices[0].html);
}
const ual = { Id: record.id, CreationTime: alert.time, InterSystemsId: alert.correlationId, UserId: alert.actor, ObjectId: alert.target, Operation: 'Update user.', ResultStatus: 'Success', ModifiedProperties: [{ Name: 'AssignedLicense', OldValue: '[]', NewValue: JSON.stringify([{ SkuId: sku, DisabledPlans: [] }]) }] };
write('samples/ual-wrapper.json', { synthetic: true, alert, records: [{ AuditData: JSON.stringify(ual) }], coverage: 'complete', expectedKinds: ['License assignment'] });
write('samples/graph.json', { synthetic: true, alert, records: [{ id: record.id, activityDateTime: alert.time, correlationId: alert.correlationId, activityDisplayName: 'Change user license', result: 'success', initiatedBy: { user: { id: alert.actor } }, targetResources: [{ id: alert.target, modifiedProperties: [{ displayName: 'AssignedLicenses', oldValue: '[]', newValue: JSON.stringify([license()]) }] }] }], coverage: 'complete', expectedKinds: ['License assignment'] });
write('samples/defender-alert.json', { ProviderAlertId: alert.id, ProviderPolicyId: 'synthetic-policy-001', StartTimeUtc: alert.time, TimeGenerated: alert.time, CompromisedEntity: 'person@example.com', CorrelationKey: 'synthetic-alert-group-not-an-audit-transaction', Entities: [] });
write('catalog/sku-catalog.csv', 'SkuId,ProductName,PartNumber,Source,VerifiedUtc\n' + catalog.map(c => [c.skuId, c.name, c.partNumber, 'https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference', '2026-12-24'].join(',')).join('\n') + '\n');
console.log('Generated synthetic samples, catalog CSV and HTML examples');
