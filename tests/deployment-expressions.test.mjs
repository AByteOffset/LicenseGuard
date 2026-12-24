import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Small evaluator for the documented subset only. This is not the Power Automate engine.
const doc = readFileSync(new URL('../docs/deployment.md', import.meta.url), 'utf8');
const expressions = [...doc.matchAll(/```text\r?\n([\s\S]*?)\r?\n```/g)].map(m => m[1]);
function evaluate(source, context = {}) {
  let pos = source.startsWith('@') ? 1 : 0;
  const functions = {
    body: name => context[name], outputs: name => context[name], item: () => context.item,
    split: (s, delimiter) => s.split(delimiter), length: x => x.length,
    equals: (a, b) => a === b, toLower: s => s.toLowerCase(), trim: s => s.trim(),
    first: a => a[0], last: a => a.at(-1), decodeUriComponent: decodeURIComponent,
    empty: x => x == null || x.length === 0, not: x => !x,
    contains: (a, b) => a.includes(b), createArray: (...a) => a,
    coalesce: (...a) => a.find(x => x != null), json: JSON.parse,
    greaterOrEquals: (a, b) => a >= b, lessOrEquals: (a, b) => a <= b,
    ticks: x => { const ms = Date.parse(x); if (!Number.isFinite(ms)) throw Error('Invalid date'); return ms; },
    addMinutes: (x, minutes) => new Date(Date.parse(x) + minutes * 60000).toISOString()
  };
  function parse() {
    while (/\s/.test(source[pos] || '') && pos < source.length) pos++;
    let node;
    if (source[pos] === "'") {
      pos++; let value = '';
      while (pos < source.length) {
        const ch = source[pos++];
        if (ch === "'") { if (source[pos] === "'") { value += "'"; pos++; } else { node = () => value; break; } }
        else value += ch;
      }
      assert.ok(node, 'Unclosed string');
    } else {
      const token = source.slice(pos).match(/^-?\d+|^[a-zA-Z_][a-zA-Z_0-9]*/)?.[0];
      assert.ok(token, `Expected expression at ${pos}`); pos += token.length;
      if (source[pos] === '(') {
        pos++; const args = [];
        if (source[pos] !== ')') { args.push(parse()); while (source[pos] === ',') { pos++; args.push(parse()); } }
        assert.equal(source[pos++], ')', `Unclosed call ${token}`);
        if (token === 'if') { assert.equal(args.length, 3); node = () => args[0]() ? args[1]() : args[2](); }
        else if (token === 'and') node = () => args.every(a => a());
        else if (token === 'or') node = () => args.some(a => a());
        else { assert.ok(functions[token], `Unsupported function ${token}`); node = () => functions[token](...args.map(a => a())); }
      } else { assert.match(token, /^(true|false|-?\d+)$/); const value = token === 'true' ? true : token === 'false' ? false : Number(token); node = () => value; }
    }
    while (source.slice(pos, pos + 2) === '?[') {
      pos += 2; const key = parse(); assert.equal(source[pos++], ']'); const parent = node;
      node = () => parent()?.[key()];
    }
    return node;
  }
  const parsed = parse(); assert.equal(source.slice(pos).trim(), '', 'Trailing expression tokens');
  return parsed();
}
const fixture = JSON.parse(readFileSync(new URL('../samples/mailbox-assignment.json', import.meta.url), 'utf8'));
const text = readFileSync(new URL('../samples/native-alert-email.txt', import.meta.url), 'utf8');
const fields = fixture.alert;
test('documented email selectors extract the synthetic fixture exactly', () => {
  for (const [i, key] of ['target', 'actor', 'time'].entries()) assert.equal(evaluate(expressions[i], { Alert_text: text }), fields[key]);
});
test('documented selectors reject missing or duplicate markers', () => {
  for (const expression of expressions.slice(0, 3)) {
    assert.equal(evaluate(expression, { Alert_text: '' }), '');
    assert.equal(evaluate(expression, { Alert_text: text + text }), '');
  }
});
test('documented required-fields guard detects missing fields', () => {
  assert.equal(evaluate(expressions[3], { Alert_fields: fields }), true);
  assert.equal(evaluate(expressions[3], { Alert_fields: { ...fields, actor: '' } }), false);
});
test('documented filter matches the supported wrapper and rejects unrelated records', () => {
  const record = fixture.records[0];
  const run = item => evaluate(expressions[5], { Alert_fields: fields, item });
  assert.equal(run(record), true);
  for (const delta of [{ result: 'failure' }, { activityDisplayName: 'Delete user' }, { activityDateTime: '2026-12-01T12:11:00Z' }, { initiatedBy: { user: { id: 'different' } } }, { targetResources: [] }, { targetResources: [{ userPrincipalName: 'other@example.com' }] }]) {
    assert.equal(run({ rawEventData: { ...record.rawEventData, ...delta } }), false);
  }
  const sequence = JSON.parse(readFileSync(new URL('../samples/additional-details-sequence.json', import.meta.url), 'utf8'));
  for (const part of sequence.records) assert.equal(run(part), true, 'Filter must preserve sequence records');
});
test('documented coverage expression flags retrieval saturation before filtering', () => {
  assert.deepEqual(evaluate(expressions[4], { Get_activities: {} }), []);
  for (const [response, expected] of [[{ data: [] }, 'bounded'], [{ data: Array(100) }, 'limited'], [{ data: [], hasNext: true }, 'limited']]) {
    assert.equal(evaluate(expressions[6], { Get_activities: response }), expected);
  }
});
