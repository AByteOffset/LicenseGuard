/** Pure processing core. No network, workbook, clock or mail side effects. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface Obj { [key: string]: Json }
export interface License { skuId: string; disabledPlans: string[] | null }
export interface Evidence {
  id: string; correlationId: string; time: string; operation: string;
  actor: string; target: string; before: License[] | null; after: License[] | null;
}
export interface Alert {
  id: string; time: string; actor: string; target: string; correlationId: string; eventIds: string[];
}
export interface Notice {
  key: string; alertId: string; kind: string; confidence: string; actor: string;
  target: string; time: string; recordIds: string[]; details: string[]; subject: string; html: string;
}
export interface Analysis { notices: Notice[]; issues: string[]; retry: boolean; matched: number }
export interface CatalogItem { skuId: string; name: string }
export interface HistoryRow { key: string; status: string; created: string; updated: string; payload: string }
export const LIMITS = { inputChars: 250000, records: 100, history: 1000, historyChars: 750000, pending: 100, days: 7, windowMinutes: 10 };

export function obj(value: Json | undefined): Obj {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
export function str(value: Json | undefined): string { return typeof value === 'string' ? value.trim() : ''; }
export function array(value: Json | undefined): Json[] { return Array.isArray(value) ? value : []; }
export function textId(value: Json | undefined): string {
  const s = str(value);
  if (s.length > 256 || /[\x00-\x1f]/.test(s)) throw new Error('Identifier exceeds limits or contains controls');
  return s.toLowerCase();
}
export function parseJson(text: string): Json {
  if (text.length > LIMITS.inputChars) throw new Error('Input exceeds 250000 characters');
  return JSON.parse(text) as Json;
}
export function timestamp(value: Json | undefined): string {
  const s = str(value);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?Z$/.test(s) || !Number.isFinite(Date.parse(s))) {
    throw new Error('Expected UTC ISO timestamp');
  }
  const iso = new Date(s).toISOString();
  if (iso.slice(0, 19) !== s.slice(0, 19)) throw new Error('Invalid calendar date');
  return iso;
}
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export function canonicalLicenses(value: Json | undefined): License[] | null {
  // Absent/null is unknown; only an explicit [] means no licenses.
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') value = parseJson(value);
  if (!Array.isArray(value) || value.length > 100) throw new Error('License snapshot must be an array, at most 100 SKUs');
  const result: License[] = [];
  for (const entry of value) {
    const o = obj(entry); const skuId = textId(o.skuId === undefined ? o.SkuId : o.skuId);
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(skuId)) throw new Error('Invalid SKU identifier');
    const plans = o.disabledPlans === undefined ? o.DisabledPlans : o.disabledPlans;
    let disabledPlans: string[] | null = null;
    if (plans !== undefined && plans !== null) {
      if (!Array.isArray(plans) || plans.length > 100) throw new Error('Invalid disabled plan list');
      disabledPlans = plans.map(p => textId(p));
      if (disabledPlans.some(p => !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(p))) throw new Error('Invalid plan identifier');
      disabledPlans = disabledPlans.filter((p, i, a) => a.indexOf(p) === i).sort();
    }
    if (result.some(p => p.skuId === skuId)) throw new Error('Duplicate SKU in snapshot');
    result.push({ skuId, disabledPlans });
  }
  return result.sort((a, b) => a.skuId.localeCompare(b.skuId));
}
export function normalizeAlert(value: Json): Alert {
  const o = obj(value);
  const id = textId(o.id === undefined ? o.ProviderAlertId : o.id);
  if (!id) throw new Error('Alert ID is required');
  return { id, time: timestamp(o.time === undefined ? o.StartTimeUtc : o.time),
    actor: textId(o.actor), target: textId(o.target), correlationId: textId(o.correlationId),
    eventIds: array(o.eventIds).map(v => textId(v)) };
}
function snapshotProperty(properties: Json | undefined, side: string): License[] | null {
  const matches = array(properties).map(p => obj(p)).filter(p =>
    ['assignedlicense', 'assignedlicenses'].indexOf(str(p.Name === undefined ? p.displayName : p.Name).toLowerCase()) >= 0);
  if (matches.length > 1) throw new Error('Duplicate license properties');
  if (!matches.length) return null;
  const p = matches[0];
  return canonicalLicenses(side === 'before' ? (p.OldValue === undefined ? p.oldValue : p.OldValue) : (p.NewValue === undefined ? p.newValue : p.NewValue));
}
export function normalizeRecord(value: Json): Evidence {
  let o = obj(value);
  if (o.AuditData !== undefined) o = obj(typeof o.AuditData === 'string' ? parseJson(o.AuditData) : o.AuditData);
  // Opt-in raw wrapper contract; no recursive guessing through arbitrary event properties.
  if (o.rawEventData !== undefined) o = obj(typeof o.rawEventData === 'string' ? parseJson(o.rawEventData) : o.rawEventData);
  const graph = o.activityDateTime !== undefined;
  const normalized = o.schema === 'licenseguard/v1';
  const status = str(normalized ? o.result : (graph ? o.result : o.ResultStatus)).toLowerCase();
  if (['success', 'succeeded'].indexOf(status) < 0) throw new Error('Result is missing, unsupported, or not successful');
  const targets = array(o.targetResources);
  if (graph && targets.length !== 1) throw new Error('Graph record must have one target');
  const target = obj(targets[0]); const initiator = obj(o.initiatedBy);
  const user = obj(initiator.user); const app = obj(initiator.app);
  const actor = normalized ? textId(o.actor) : graph ? textId(user.id) || textId(app.servicePrincipalId) || textId(app.appId) : textId(o.UserId);
  const e: Evidence = {
    id: textId(normalized || graph ? o.id : o.Id),
    correlationId: textId(normalized || graph ? o.correlationId : o.InterSystemsId),
    time: timestamp(normalized ? o.time : graph ? o.activityDateTime : o.CreationTime),
    operation: str(normalized ? o.operation : graph ? o.activityDisplayName : o.Operation).replace(/\.$/, '').toLowerCase(),
    actor, target: normalized ? textId(o.target) : graph ? textId(target.id) : textId(o.ObjectId),
    before: normalized ? canonicalLicenses(o.before) : snapshotProperty(graph ? target.modifiedProperties : o.ModifiedProperties, 'before'),
    after: normalized ? canonicalLicenses(o.after) : snapshotProperty(graph ? target.modifiedProperties : o.ModifiedProperties, 'after')
  };
  if (!e.id || !e.target) throw new Error('Record ID and target are required');
  if (['change user license', 'update user', 'set license properties'].indexOf(e.operation) < 0) throw new Error('Unsupported operation');
  return e;
}
function render(n: Notice): string {
  const row = (label: string, value: string): string => '<tr><th style="text-align:left;padding:8px;border-bottom:1px solid #dde3ed">' + label + '</th><td style="padding:8px;border-bottom:1px solid #dde3ed">' + escapeHtml(value) + '</td></tr>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>LicenseGuard</title></head><body style="font-family:Arial,sans-serif;color:#17243b;background:#f3f5f9;padding:24px"><main style="max-width:760px;margin:auto;background:white;padding:28px;border-top:5px solid #2359a8"><p style="color:#2359a8;font-weight:bold">LICENSEGUARD · SECURITY OPERATIONS</p><h1 style="font-size:24px">' + escapeHtml(n.kind) + '</h1><p>Review the evidence and confirm whether this change was authorized.</p><table style="border-collapse:collapse;width:100%">' + row('Alert', n.alertId) + row('Target', n.target || 'Unresolved') + row('Recorded actor', n.actor || 'Unknown — do not infer an administrator') + row('Event time (UTC)', n.time) + row('Correlation', n.confidence) + row('Audit record IDs', n.recordIds.join(', ') || 'None') + '</table><ul>' + n.details.map(d => '<li>' + escapeHtml(d) + '</li>').join('') + '</ul><h2 style="font-size:18px">Analyst actions</h2><ol><li>Open the Microsoft Defender portal independently and find the alert ID above.</li><li>Compare the audit actor, target, UTC time and entitlement delta with the approved change record.</li><li>Investigate unexpected privilege or service loss using your incident procedure. Verify application or delegated activity before attributing it to a person.</li></ol><p style="font-size:12px;color:#526079">Detective control only. No license was assigned or revoked by LicenseGuard. Evidence may be incomplete; duplicate mail delivery is possible.</p></main></body></html>';
}
function notice(alert: Alert, key: string, kind: string, confidence: string, e: Evidence | null, ids: string[], details: string[]): Notice {
  const n: Notice = { key, alertId: alert.id, kind, confidence, actor: e ? e.actor : alert.actor,
    target: e ? e.target : alert.target, time: e ? e.time : alert.time, recordIds: ids, details,
    subject: '[LicenseGuard] ' + kind, html: '' };
  n.html = render(n);
  if (JSON.stringify(n).length > 28000 || key.length > 20000) throw new Error('Notification exceeds cell budget; split input');
  return n;
}
export function analyze(alert: Alert, values: Json[], catalog: CatalogItem[], finalAttempt: boolean, coverage: string): Analysis {
  if (values.length > LIMITS.records) throw new Error('More than 100 records; split and reconcile the source');
  const issues: string[] = []; const normalized: Evidence[] = [];
  values.forEach((v, i) => { try { normalized.push(normalizeRecord(v)); } catch (err) { issues.push('Record ' + i + ': ' + (err as Error).message); } });
  if (coverage !== 'complete') issues.push('Source coverage is limited or unknown; review retrieval limits and missing pages.');
  const candidates = normalized.filter(e => {
    if (alert.target && e.target !== alert.target) return false;
    if (alert.eventIds.indexOf(e.id) >= 0) return true;
    if (alert.correlationId && e.correlationId === alert.correlationId) return true;
    return !!alert.actor && !!alert.target && e.actor === alert.actor && e.target === alert.target &&
      Math.abs(Date.parse(e.time) - Date.parse(alert.time)) <= LIMITS.windowMinutes * 60000;
  });
  // Exact IDs and explicit correlation beat heuristic candidates; never pick the first record.
  const strong = candidates.filter(e => alert.eventIds.indexOf(e.id) >= 0 || (!!alert.correlationId && e.correlationId === alert.correlationId));
  const selected = strong.length ? strong : candidates;
  const groups: { key: string; records: Evidence[] }[] = [];
  for (const e of selected) {
    const key = JSON.stringify([e.correlationId || e.id, e.actor, e.target]);
    let group = groups.find(g => g.key === key);
    if (!group) { group = { key, records: [] }; groups.push(group); }
    if (!group.records.some(x => JSON.stringify(x) === JSON.stringify(e))) group.records.push(e);
  }
  const notices: Notice[] = [];
  let retry = false;
  if (!strong.length && groups.length > 1) { issues.push('Ambiguous time-window match: multiple transactions.'); retry = true; }
  else for (const group of groups) {
    const records = group.records.sort((a, b) => a.id.localeCompare(b.id)); const e = records[0];
    const before = records.filter(r => r.before !== null).map(r => JSON.stringify(r.before));
    const after = records.filter(r => r.after !== null).map(r => JSON.stringify(r.after));
    if (!before.length || !after.length) { issues.push('Incomplete old/new snapshots for ' + e.id); retry = true; continue; }
    if (before.some(v => v !== before[0]) || after.some(v => v !== after[0])) {
      issues.push('Conflicting fragments or multiple transitions in transaction ' + e.id); retry = true; continue;
    }
    const oldLicenses = JSON.parse(before[0]) as License[]; const newLicenses = JSON.parse(after[0]) as License[];
    const label = (id: string): string => { const found = catalog.filter(c => c.skuId.toLowerCase() === id); return (found.length === 1 ? found[0].name : 'Unknown SKU') + ' (' + id + ')'; };
    const added = newLicenses.filter(n => !oldLicenses.some(o => o.skuId === n.skuId));
    const removed = oldLicenses.filter(o => !newLicenses.some(n => n.skuId === o.skuId));
    const details = added.map(l => 'Assigned: ' + label(l.skuId)).concat(removed.map(l => 'Removed: ' + label(l.skuId)));
    let plansChanged = false; let unknownPlans = false;
    for (const old of oldLicenses) {
      const next = newLicenses.find(n => n.skuId === old.skuId);
      if (!next) continue;
      if (old.disabledPlans === null || next.disabledPlans === null) { unknownPlans = true; continue; }
      const enabled = old.disabledPlans.filter(p => next.disabledPlans !== null && next.disabledPlans.indexOf(p) < 0);
      const disabled = next.disabledPlans.filter(p => old.disabledPlans !== null && old.disabledPlans.indexOf(p) < 0);
      if (enabled.length || disabled.length) { plansChanged = true; details.push(label(old.skuId) + ': enabled plans ' + (enabled.join(', ') || 'none') + '; disabled plans ' + (disabled.join(', ') || 'none')); }
    }
    if (unknownPlans) { issues.push('Service-plan coverage incomplete for ' + e.id); retry = true; }
    if (!e.actor) issues.push('Recorded actor unavailable for ' + e.id);
    if (!details.length) { if (!unknownPlans) issues.push('No entitlement delta in supplied snapshots for ' + e.id); continue; }
    const kind = added.length && removed.length ? 'License replacement' : added.length ? 'License assignment' : removed.length ? 'License removal' : 'Service-plan modification';
    if (plansChanged && (added.length || removed.length)) details.push('This transaction also modifies service plans.');
    // Stable event identity + canonical delta. Same state at a later event is a new notification.
    const key = JSON.stringify(['delta', e.correlationId || e.id, e.actor, e.target, before[0], after[0]]);
    const confidence = strong.length ? 'Explicit audit link' : 'Heuristic actor + target + time; verify';
    notices.push(notice(alert, key, kind, confidence, e, records.map(r => r.id), details));
  }
  if (!selected.length) { issues.push('No correlated audit records available.'); retry = true; }
  if (issues.length && finalAttempt) notices.push(notice(alert, JSON.stringify(['review', alert.id]), 'Manual review required', 'Incomplete or uncertain evidence', null, [], issues));
  return { notices, issues, retry: retry || issues.length > 0, matched: selected.length };
}
export function retain(rows: HistoryRow[], now: string): HistoryRow[] {
  const cutoff = Date.parse(timestamp(now)) - LIMITS.days * 86400000;
  return rows.filter(r => r.status === 'pending' || Date.parse(r.updated) >= cutoff);
}
export function enqueue(rows: HistoryRow[], notices: Notice[], now: string): HistoryRow[] {
  const kept = retain(rows, now).map(r => ({ ...r }));
  for (const n of notices) if (!kept.some(r => r.key === n.key)) kept.push({ key: n.key, status: 'pending', created: now, updated: now, payload: JSON.stringify(n) });
  if (kept.filter(r => r.status === 'pending').length > LIMITS.pending || kept.length > LIMITS.history) throw new Error('History capacity reached; drain pending and reconcile before retention changes');
  if (JSON.stringify(kept).length > LIMITS.historyChars) throw new Error('History payload budget exceeded; archive sent records under the recovery procedure');
  return kept;
}
