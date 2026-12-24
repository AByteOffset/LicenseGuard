// Paste into Excel for the web > Automate > New Script. Use a dedicated blank workbook.
// matched = string(body('Matching_License_Event')); catalog = string(outputs('SKU_Catalog'))
// Returns an HTML email body or an empty string for duplicates/no change.
// Run serially. A Review error should be investigated, not treated as a no-change result.
interface Prop { Name: string; OldValue: unknown; NewValue: unknown }
interface Raw {
    ObjectId: string; UserId: string; Operation: string; ResultStatus: string; CreationTime: string;
    Id: string; InterSystemsId: string; ModifiedProperties: Prop[]; ExtendedProperties: { Name: string; Value: string }[]
}
interface Part { id: string; seq: string; c: string; b: string }
interface Entry { SkuId: string; DisabledPlans: string[]; Error?: number; ReferenceObjectId?: string }
interface Licenses { [key: string]: string }
function safeText(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function licenseSet(input: unknown, target: string): Licenses {
    const values: unknown = typeof input === 'string' ? JSON.parse(input) : input;
    if (!Array.isArray(values)) throw Error('Review: missing license array');
    const out: Licenses = {};
    for (const value of values as (string | Entry)[]) {
        let id: string; let plans: string[];
        if (typeof value === 'string') {
            const sku = value.match(/SkuId\s*=\s*([a-f0-9-]{36})/i);
            const disabled = value.match(/DisabledPlans\s*=\s*\[([^\]]*)\]/i);
            if (!sku || !disabled) throw Error('Review: unknown assignment format');
            id = sku[1]; plans = disabled[1].trim() ? disabled[1].split(/[,;]/) : [];
        } else {
            if (value.Error || (target && value.ReferenceObjectId && value.ReferenceObjectId.toLowerCase() !== target))
                throw Error('Review: indirect or failed assignment detail');
            id = value.SkuId; plans = value.DisabledPlans;
        }
        if (!/^[a-f0-9-]{36}$/i.test(id) || !Array.isArray(plans)) throw Error('Review: invalid license');
        id = id.toLowerCase();
        const key = plans.map(p => p.trim().toLowerCase()).sort().join(',');
        if (out[id] !== undefined && out[id] !== key) throw Error('Review: conflicting plans');
        out[id] = key;
    }
    return out;
}
function main(workbook: ExcelScript.Workbook, matched: string, catalog: string): string {
    const events = JSON.parse(matched) as { rawDataJson: Raw }[];
    if (!events.length) throw Error('Review: no matching event. Refresh Defender results and retry.');
    const names = JSON.parse(catalog) as Licenses;
    const rows = events.map(e => e.rawDataJson);
    const r = rows[0];
    if (!r.ObjectId || !r.UserId || !r.CreationTime || !r.Id || rows.some(x => x.ObjectId !== r.ObjectId ||
        x.UserId !== r.UserId || x.CreationTime !== r.CreationTime || x.Operation !== 'Change user license.' ||
        x.ResultStatus !== 'Success' || x.InterSystemsId !== r.InterSystemsId)) throw Error('Review: ambiguous activity');
    let props = r.ModifiedProperties;
    let key = r.Id;
    if (!props || !props.length) {
        const parts: Part[] = [];
        for (const row of rows) {
            if (row.ModifiedProperties && row.ModifiedProperties.length) throw Error('Review: mixed records');
            const detail = row.ExtendedProperties.find(p => p.Name === 'additionalDetails');
            if (!detail) throw Error('Review: missing fragment');
            const part = JSON.parse(detail.Value) as Part;
            if (!part.id || typeof part.b !== 'string' || !Number.isInteger(Number(part.seq))) throw Error('Review: unknown fragment');
            const existing = parts.find(p => Number(p.seq) === Number(part.seq));
            if (existing && (existing.b !== part.b || existing.id !== part.id || existing.c !== part.c)) throw Error('Review: conflicting fragments');
            if (!existing) parts.push(part);
        }
        parts.sort((a, b) => Number(a.seq) - Number(b.seq));
        if (parts.some((p, i) => p.id !== parts[0].id || Number(p.c) !== parts.length || Number(p.seq) !== i + 1))
            throw Error('Review: incomplete or mixed group. Refresh Defender results and retry.');
        key = parts[0].id;
        const whole = JSON.parse(parts.map(p => p.b).join('')) as { targetUpdatedProperties: string };
        props = JSON.parse(whole.targetUpdatedProperties) as Prop[];
    } else if (rows.some(x => x.Id !== r.Id)) throw Error('Review: multiple independent records');
    const p = props.find(x => x.Name === 'AssignedLicense') || props.find(x => x.Name === 'LicenseAssignmentDetail');
    if (!p) throw Error('Review: no license property');
    const targetRow = r as Raw & { Target?: { Type: number; ID: string }[] };
    const user = (targetRow.Target || []).find(t => t.Type === 2 && /^User_/i.test(t.ID));
    const target = user ? user.ID.slice(5).toLowerCase() : '';
    const oldSet = licenseSet(p.OldValue, target);
    const newSet = licenseSet(p.NewValue, target);
    const ids = Object.keys(oldSet).concat(Object.keys(newSet).filter(k => oldSet[k] === undefined)).sort();
    const changes: string[] = []; const signature: string[] = [];
    for (const id of ids) {
        const a = oldSet[id], b = newSet[id];
        if (a === b) continue;
        signature.push(JSON.stringify([id, a, b]));
        const label = safeText(names[id] || id);
        if (a === undefined) changes.push('<b>Assigned</b> ' + label);
        else if (b === undefined) changes.push('<b>Removed</b> ' + label);
        else changes.push('<b>Modified</b> ' + label + '<br>Disabled plan IDs before: ' + safeText(a || 'None') + '<br>After: ' + safeText(b || 'None'));
    }
    if (!changes.length) return '';
    const time = Date.parse(r.CreationTime);
    if (!Number.isFinite(time)) throw Error('Review: invalid time');
    const identity = 'user:' + r.ObjectId.toLowerCase() + '|' + r.UserId.toLowerCase();
    const eventKey = 'event:' + key;
    const delta = 'change:' + signature.join('|');
    let sheet = workbook.getWorksheet('RecentAlerts');
    if (!sheet) sheet = workbook.addWorksheet('RecentAlerts');
    const used = sheet.getUsedRange(true);
    const log = used ? used.getValues() : [];
    // Same event, or the same change in two different representations within 60 seconds.
    for (const entry of log) {
        if (entry[1] !== identity) continue;
        if (entry[0] === eventKey) return '';
        if (entry[3] !== p.Name && entry[4] === delta && Math.abs(Number(entry[2]) - time) <= 60000) {
            const intervening = log.some(z => z[1] === identity && Number(z[2]) > Math.min(Number(entry[2]), time) && Number(z[2]) < Math.max(Number(entry[2]), time) && z[4] !== delta);
            if (!intervening) return '';
        }
    }
    // Bounded duplicate history. Reserved before mail dispatch. If sending fails, retry the email
    // from this run's result, or remove the matching log row before resubmitting.
    const n = log.length;
    if (n >= 500) sheet.getRange('A1:E1').delete(ExcelScript.DeleteShiftDirection.up);
    sheet.getRangeByIndexes(Math.min(n, 499), 0, 1, 5).setValues([[eventKey, identity, time, p.Name, delta]]);
    return '<b>' + safeText(r.ObjectId) + '</b><br>' + changes.join('<br>') + '<br>Changed by: ' + safeText(r.UserId) + '<br>UTC: ' + safeText(r.CreationTime);
}
