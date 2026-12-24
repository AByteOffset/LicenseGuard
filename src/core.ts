/** Pure processing core. No network, workbook, clock or mail side effects. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface Obj { [key: string]: Json }
export interface License { skuId: string; disabledPlans: string[] | null }
export interface Evidence {
  id: string; correlationId: string; time: string; operation: string;
  actor: string; target: string; before: License[] | null; after: License[] | null;
  detailBefore?: License[] | null; detailAfter?: License[] | null; recordIds?: string[];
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
  if (o.schema === 'licenseguard/mail-v1') {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(textId(o.actor))) throw new Error('Email actor must be an Entra object ID');
    if (!/^[^\s<>\[\]@]+@[^\s<>\[\]@]+\.[^\s<>\[\]@]+$/.test(textId(o.target))) throw new Error('Email target must be an unambiguous UPN');
  }
  return { id, time: timestamp(o.time === undefined ? o.StartTimeUtc : o.time),
    actor: textId(o.actor), target: textId(o.target), correlationId: textId(o.correlationId),
    eventIds: array(o.eventIds).map(v => textId(v)) };
}
function snapshotProperty(properties: Json | undefined, side: string, detail: boolean = false): License[] | null {
  const matches = array(properties).map(p => obj(p)).filter(p =>
    (detail ? ['licenseassignmentdetail'] : ['assignedlicense', 'assignedlicenses']).indexOf(str(p.Name === undefined ? p.displayName : p.Name).toLowerCase()) >= 0);
  if (matches.length > 1) throw new Error('Duplicate license properties');
  if (!matches.length) return null;
  const p = matches[0];
  return canonicalLicenses(side === 'before' ? (p.OldValue === undefined ? p.oldValue : p.OldValue) : (p.NewValue === undefined ? p.newValue : p.NewValue));
}
function unwrapRecord(value: Json): Obj {
  let o = obj(value);
  if (o.AuditData !== undefined) o = obj(typeof o.AuditData === 'string' ? parseJson(o.AuditData) : o.AuditData);
  // Opt-in raw wrapper contract; no recursive guessing through arbitrary event properties.
  if (o.rawEventData !== undefined) o = obj(typeof o.rawEventData === 'string' ? parseJson(o.rawEventData) : o.rawEventData);
  return o;
}
export function normalizeRecord(value: Json, propertiesOverride?: Json): Evidence {
  const o = unwrapRecord(value);
  const graph = o.activityDateTime !== undefined;
  const normalized = o.schema === 'licenseguard/v1';
  const status = str(normalized ? o.result : (graph ? o.result : o.ResultStatus)).toLowerCase();
  if (['success', 'succeeded'].indexOf(status) < 0) throw new Error('Result is missing, unsupported, or not successful');
  const targets = array(o.targetResources);
  if (graph && targets.length !== 1) throw new Error('Graph record must have one target');
  const target = obj(targets[0]); const initiator = obj(o.initiatedBy);
  const user = obj(initiator.user); const app = obj(initiator.app);
  const properties = propertiesOverride === undefined ? (graph ? target.modifiedProperties : o.ModifiedProperties) : propertiesOverride;
  const actor = normalized ? textId(o.actor) : graph ? textId(user.id) || textId(app.servicePrincipalId) || textId(app.appId) : textId(o.UserId);
  const e: Evidence = {
    id: textId(normalized || graph ? o.id : o.Id),
    correlationId: textId(normalized || graph ? o.correlationId : o.InterSystemsId),
    time: timestamp(normalized ? o.time : graph ? o.activityDateTime : o.CreationTime),
    operation: str(normalized ? o.operation : graph ? o.activityDisplayName : o.Operation).replace(/\.$/, '').toLowerCase(),
    actor, target: normalized ? textId(o.target) : graph ? textId(target.userPrincipalName) || textId(target.id) : textId(o.ObjectId),
    before: normalized ? canonicalLicenses(o.before) : snapshotProperty(properties, 'before'),
    after: normalized ? canonicalLicenses(o.after) : snapshotProperty(properties, 'after'),
    detailBefore: normalized ? null : snapshotProperty(properties, 'before', true),
    detailAfter: normalized ? null : snapshotProperty(properties, 'after', true)
  };
  if (!e.id || !e.target) throw new Error('Record ID and target are required');
  if (['change user license', 'update user', 'set license properties'].indexOf(e.operation) < 0) throw new Error('Unsupported operation');
  return e;
}
interface Fragment { id: string; seq: number; count: number; body: string }
function fragments(o: Obj): Fragment[] {
  let details = o.additionalDetails;
  const extended = array(o.ExtendedProperties).map(p => obj(p)).filter(p => str(p.Name).toLowerCase() === 'additionaldetails');
  if (details !== undefined && extended.length) throw new Error('Conflicting additionalDetails containers');
  if (extended.length > 1) throw new Error('Duplicate additionalDetails containers');
  if (extended.length) details = extended[0].Value;
  if (typeof details === 'string') details = parseJson(details);
  const items = array(details).map(v => obj(v));
  let packets: Obj[] = [];
  if (items.some(p => ['id', 'seq', 'b', 'c'].indexOf(str(p.key)) >= 0)) {
    const packet: Obj = {};
    for (const p of items) {
      const key = str(p.key);
      if (['id', 'seq', 'b', 'c'].indexOf(key) < 0) continue;
      if (packet[key] !== undefined) throw new Error('Duplicate sequence metadata key');
      packet[key] = p.value;
    }
    // An unrelated additionalDetails id alone is not a license sequence.
    if (packet.seq !== undefined || packet.b !== undefined || packet.c !== undefined) packets = [packet];
  } else packets = items.filter(p => p.seq !== undefined || p.b !== undefined || p.c !== undefined);
  return packets.map(p => {
    const id = textId(p.id); const seq = Number(p.seq); const count = Number(p.c);
    if (!id || !/^[1-9][0-9]*$/.test(String(p.seq)) || !/^[1-9][0-9]*$/.test(String(p.c)) || count > LIMITS.records || seq > count || typeof p.b !== 'string') throw new Error('Invalid sequence id/seq/c/b metadata (requires 1-based complete sequence)');
    return { id, seq, count, body: p.b };
  });
}
export function prepareRecords(values: Json[]): { records: Evidence[]; issues: string[] } {
  const records: Evidence[] = []; const issues: string[] = [];
  const groups: { key: string; parts: { fragment: Fragment; evidence: Evidence; raw: Json }[] }[] = [];
  values.forEach((raw, i) => {
    try {
      const evidence = normalizeRecord(raw); const parts = fragments(unwrapRecord(raw));
      if (!parts.length) { records.push(evidence); return; }
      if (!evidence.actor) throw new Error('Sequence actor is required');
      for (const fragment of parts) {
        const key = JSON.stringify([fragment.id, evidence.correlationId, evidence.actor, evidence.target, evidence.operation]);
        let group = groups.find(g => g.key === key);
        if (!group) { group = { key, parts: [] }; groups.push(group); }
        group.parts.push({ fragment, evidence, raw });
      }
    } catch (err) { issues.push('Record ' + i + ': ' + (err as Error).message); }
  });
  for (const group of groups) {
    try {
      const parts = group.parts; const count = parts[0].fragment.count;
      if (parts.some(p => p.fragment.count !== count)) throw new Error('Conflicting sequence counts');
      const times = parts.map(p => Date.parse(p.evidence.time));
      if (Math.max(...times) - Math.min(...times) > LIMITS.windowMinutes * 60000) throw new Error('Sequence times exceed correlation window');
      const ordered: typeof parts = [];
      for (let seq = 1; seq <= count; seq++) {
        const candidates = parts.filter(p => p.fragment.seq === seq);
        if (!candidates.length) throw new Error('Missing sequence part ' + seq + ' of ' + count);
        if (candidates.some(p => p.fragment.body !== candidates[0].fragment.body)) throw new Error('Conflicting duplicate sequence part ' + seq);
        ordered.push(candidates[0]);
      }
      const combined = ordered.map(p => p.fragment.body).join('');
      const payload = obj(parseJson(combined));
      let properties = payload.targetUpdatedProperties;
      if (typeof properties === 'string') properties = parseJson(properties);
      if (!Array.isArray(properties)) throw new Error('Sequence payload requires targetUpdatedProperties array');
      const evidence = normalizeRecord(ordered[0].raw, properties);
      evidence.correlationId = evidence.correlationId || 'sequence:' + ordered[0].fragment.id;
      evidence.recordIds = parts.map(p => p.evidence.id).filter((id, i, ids) => ids.indexOf(id) === i).sort();
      records.push(evidence);
    } catch (err) { issues.push('Sequence: ' + (err as Error).message); }
  }
  return { records, issues };
}
function resolvedSnapshots(records: Evidence[]): { before: License[]; after: License[]; detailOnly: boolean } {
  const resolve = (side: string): License[] | null => {
    const snapshots = records.map(r => side === 'before' ? r.before : r.after).filter(s => s !== null);
    if (snapshots.some(s => JSON.stringify(s) !== JSON.stringify(snapshots[0]))) throw new Error('Conflicting fragments or multiple transitions');
    const details: License[] = [];
    records.forEach(r => {
      const values = side === 'before' ? r.detailBefore : r.detailAfter;
      if (values) for (const value of values) {
        const previous = details.find(d => d.skuId === value.skuId);
        if (previous && JSON.stringify(previous) !== JSON.stringify(value)) throw new Error('Conflicting LicenseAssignmentDetail');
        if (!previous) details.push(value);
      }
    });
    if (!snapshots.length) return null;
    return (snapshots[0] as License[]).map(s => {
      const detail = details.find(d => d.skuId === s.skuId);
      if (detail && detail.disabledPlans !== null && s.disabledPlans !== null && JSON.stringify(detail.disabledPlans) !== JSON.stringify(s.disabledPlans)) throw new Error('AssignedLicense and LicenseAssignmentDetail disagree');
      return { skuId: s.skuId, disabledPlans: s.disabledPlans === null && detail ? detail.disabledPlans : s.disabledPlans };
    });
  };
  const before = resolve('before'); const after = resolve('after');
  if (before !== null && after !== null) return { before, after, detailOnly: false };
  // Details may describe only a subset or assignment paths; never infer SKU removal from absence.
  const oldDetails: License[] = []; const newDetails: License[] = [];
  records.forEach(r => { if (r.detailBefore) oldDetails.push(...r.detailBefore); if (r.detailAfter) newDetails.push(...r.detailAfter); });
  if (!oldDetails.length || !newDetails.length) throw new Error('Incomplete old/new snapshots');
  const unique = (values: License[]): License[] => values.filter((s, i, list) => list.findIndex(v => v.skuId === s.skuId) === i).sort((a, b) => a.skuId.localeCompare(b.skuId));
  const common = unique(oldDetails).filter(s => newDetails.some(n => n.skuId === s.skuId));
  if (!common.length) throw new Error('LicenseAssignmentDetail cannot establish complete SKU membership');
  return { before: common, after: unique(newDetails).filter(s => common.some(o => o.skuId === s.skuId)), detailOnly: true };
}
function render(n: Notice): string {
  const row = (label: string, value: string): string => '<tr><th style="text-align:left;padding:8px;border-bottom:1px solid #dde3ed">' + label + '</th><td style="padding:8px;border-bottom:1px solid #dde3ed">' + escapeHtml(value) + '</td></tr>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>LicenseGuard</title></head><body style="font-family:Arial,sans-serif;color:#17243b;background:#f3f5f9;padding:24px"><main style="max-width:760px;margin:auto;background:white;padding:28px;border-top:5px solid #2359a8"><p style="color:#2359a8;font-weight:bold">LICENSEGUARD · SECURITY OPERATIONS</p><h1 style="font-size:24px">' + escapeHtml(n.kind) + '</h1><p>Review the evidence and confirm whether this change was authorized.</p><table style="border-collapse:collapse;width:100%">' + row('Alert / message reference', n.alertId) + row('Target', n.target || 'Unresolved') + row('Recorded actor', n.actor || 'Unknown — do not infer an administrator') + row('Event time (UTC)', n.time) + row('Correlation', n.confidence) + row('Audit record IDs', n.recordIds.join(', ') || 'None') + '</table><ul>' + n.details.map(d => '<li>' + escapeHtml(d) + '</li>').join('') + '</ul><h2 style="font-size:18px">Analyst actions</h2><ol><li>Find the native alert in the automation mailbox using the message reference above, or locate a supplied Defender alert ID in the portal. Open the Defender portal independently to verify the source activity.</li><li>Compare the audit actor, target, UTC time and entitlement delta with the approved change record.</li><li>Investigate unexpected privilege or service loss using your incident procedure. Verify application or delegated activity before attributing it to a person.</li></ol><p style="font-size:12px;color:#526079">Detective control only. No license was assigned or revoked by LicenseGuard. Evidence may be incomplete; duplicate mail delivery is possible.</p></main></body></html>';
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
  const prepared = prepareRecords(values); const issues = prepared.issues; const normalized = prepared.records;
  if (coverage !== 'complete' && coverage !== 'bounded') issues.push('Source coverage is limited or unknown; review retrieval limits and missing pages.');
  const linked = (e: Evidence): boolean => (e.recordIds || [e.id]).some(id => alert.eventIds.indexOf(id) >= 0) || (!!alert.correlationId && e.correlationId === alert.correlationId);
  const candidates = normalized.filter(e => {
    if (alert.target && e.target !== alert.target) return false;
    if (linked(e)) return true;
    return !!alert.actor && !!alert.target && e.actor === alert.actor && e.target === alert.target &&
      Math.abs(Date.parse(e.time) - Date.parse(alert.time)) <= LIMITS.windowMinutes * 60000;
  });
  // Exact IDs and explicit correlation beat heuristic candidates; never pick the first record.
  const strong = candidates.filter(e => linked(e));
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
    let snapshots: { before: License[]; after: License[]; detailOnly: boolean };
    try { snapshots = resolvedSnapshots(records); } catch (err) { issues.push((err as Error).message + ' for ' + e.id); retry = true; continue; }
    const oldLicenses = snapshots.before; const newLicenses = snapshots.after;
    if (snapshots.detailOnly) issues.push('LicenseAssignmentDetail only: SKU membership coverage unresolved for ' + e.id);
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
    const key = JSON.stringify(['delta', e.correlationId || e.id, e.actor, e.target, JSON.stringify(oldLicenses), JSON.stringify(newLicenses)]);
    const confidence = strong.length ? 'Explicit audit link' : 'Heuristic actor + target + time; verify';
    const ids: string[] = [];
    records.forEach(r => (r.recordIds || [r.id]).forEach(id => { if (ids.indexOf(id) < 0) ids.push(id); }));
    notices.push(notice(alert, key, kind, confidence, e, ids.sort(), details));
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
