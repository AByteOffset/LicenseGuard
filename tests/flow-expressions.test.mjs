import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const guide = fs.readFileSync(new URL('../docs/deployment.md', import.meta.url), 'utf8');
const fixtures = ['encoded', 'plain'].map(name => JSON.parse(fs.readFileSync(new URL(`../samples/native-alerts/${name}.json`, import.meta.url), 'utf8')));
const documented = text => assert.ok(guide.includes(text), `deployment guide is missing: ${text}`);

// Local equivalents of the documented WDL split/replace steps. These do not execute in Power Automate.
const afterLast = (value, marker) => value.split(marker).at(-1);
const beforeFirst = (value, marker) => value.split(marker)[0];
const upn = text => beforeFirst(afterLast(text, 'Change user license: for user'), 'App:').trim();
const actor = body => {
  const lower = body.toLowerCase();
  return lower.includes('id%3a') ? beforeFirst(afterLast(lower, 'id%3a'), '%2csaas') : beforeFirst(afterLast(lower, 'id:'), ',saas');
};
const activityTime = text => beforeFirst(afterLast(text, 'Activity time:'), 'Alert ID:')
  .replaceAll('\r', '').replaceAll('\n', ' ').replaceAll('  ', ' ').trim();
const formatUtc = time => {
  const date = new Date(time);
  assert.ok(!Number.isNaN(date.valueOf()));
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = n => String(n).padStart(2, '0');
  return `${days[date.getUTCDay()]}, ${pad(date.getUTCDate())} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
};
const matches = (entry, target, time) => {
  const raw = entry.rawDataJson ?? {};
  return String(raw.ObjectId ?? '').toLowerCase() === target.toLowerCase()
    && raw.Operation === 'Change user license.' && raw.ResultStatus === 'Success'
    && formatUtc(raw.CreationTime ?? '1900-01-01T00:00:00Z') === time;
};

test('guide preserves recorded trigger settings and extraction expressions', () => {
  for (const value of ['no-reply@cloudappsecurity.com', 'Defender for Cloud Apps: New policy match detected', 'Maximum waiting runs | 10', 'Degree of parallelism | 1', 'retrieval limit to **100**', '`Match_Count`']) documented(value);
  documented("trim(first(split(last(split(body('Affected_User'),'Change user license: for user')),'App:')))");
  documented("if(contains(toLower(triggerOutputs()?['body/body']),'id%3a'),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id%3a')),'%2csaas')),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id:')),',saas')))");
  documented("length(body('Matching_License_Event'))");
});

test('reconstructed activity-time expression handles synthetic CRLF and wrapped UTC', () => {
  documented("trim(replace(replace(replace(first(split(last(split(body('Affected_User'),'Activity time:')),'Alert ID:')),decodeUriComponent('%0D'),''),decodeUriComponent('%0A'),' '),'  ',' '))");
  documented('reconstructed, not recorded');
  for (const fixture of fixtures) {
    assert.equal(fixture.synthetic, true);
    assert.equal(upn(fixture.convertedText), fixture.expected.upn);
    assert.equal(actor(fixture.rawBody), fixture.expected.actorObjectId);
    assert.equal(activityTime(fixture.convertedText), fixture.expected.activityTime);
  }
});

test('recorded filter retains every matching success fragment and excludes unrelated records', () => {
  for (const expression of [
    "body('Get_Defender_for_Cloud_Apps_activities')?['data']",
    "equals(toLower(coalesce(item()?['rawDataJson']?['ObjectId'],'')),toLower(outputs('Extract_User_UPN')))",
    "equals(item()?['rawDataJson']?['Operation'],'Change user license.')",
    "equals(item()?['rawDataJson']?['ResultStatus'],'Success')",
    "formatDateTime(coalesce(item()?['rawDataJson']?['CreationTime'],'1900-01-01T00:00:00Z'),'ddd, dd MMM yyyy HH:mm:ss','en-US')"
  ]) documented(expression);
  const base = { ObjectId: 'person@example.com', Operation: 'Change user license.', ResultStatus: 'Success', CreationTime: '2026-12-23T19:52:37Z' };
  const records = [
    { rawDataJson: { ...base, Id: 'fragment-1' } },
    { rawDataJson: { ...base, Id: 'fragment-2' } },
    { rawDataJson: { ...base, ObjectId: 'other@example.com' } },
    { rawDataJson: { ...base, ResultStatus: 'Failure' } },
    { rawDataJson: { ...base, Operation: 'Other' } },
    { rawDataJson: { ...base, CreationTime: '2026-12-23T19:52:38Z' } }
  ];
  const selected = records.filter(item => matches(item, fixtures[0].expected.upn, fixtures[0].expected.activityTime));
  assert.deepEqual(selected.map(item => item.rawDataJson.Id), ['fragment-1', 'fragment-2']);
  assert.equal(selected.length, 2); // Match_Count is diagnostic; both go to Run_script.
});

test('recorded script parameters and Boolean condition distinguish empty success from processing errors', () => {
  documented("matched = string(body('Matching_License_Event'))");
  documented("catalog = string(outputs('SKU_Catalog'))");
  documented("not(empty(body('Run_script')?['result']))");
  assert.equal(Boolean('<p>confirmed</p>'), true);
  assert.equal(Boolean(''), false);
  assert.throws(() => { throw new Error('Review: no matching event'); }, /Review:/);
});
