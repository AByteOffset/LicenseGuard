import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const root = path.resolve(import.meta.dirname, '..');
function walk(dir) {
 return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => ['.git', 'node_modules'].includes(d.name) ? [] : d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
}
test('repository Markdown links point to committed artifacts', () => {
 for (const file of walk(root).filter(f => f.endsWith('.md'))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
   const target = match[1].split('#')[0];
   if (!target || /^[a-z]+:/i.test(target)) continue;
   assert.ok(fs.existsSync(path.resolve(path.dirname(file), target)), `${path.relative(root, file)} -> ${target}`);
  }
 }
});
test('generated Office Script contains no network or code-evaluation capability', () => {
 const script = fs.readFileSync(path.join(root, 'office-scripts/LicenseGuard.ts'), 'utf8');
 assert.doesNotMatch(script, /\b(?:fetch|eval|require|XMLHttpRequest)\s*\(/);
 assert.doesNotMatch(script, /^\s*(?:import|export)\s/m);
 assert.doesNotMatch(script, /:\s*any\b/);
});
test('package remains private and unlicensed', () => {
 const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
 assert.equal(pkg.private, true); assert.equal(pkg.license, 'UNLICENSED');
 assert.ok(!fs.existsSync(path.join(root, 'LICENSE')));
});
test('catalog identifiers are unique GUIDs and labels are bounded text', () => {
 const rows = JSON.parse(fs.readFileSync(path.join(root, 'catalog/sku-catalog.json')));
 assert.equal(new Set(rows.map(r => r.skuId)).size, rows.length);
 for (const r of rows) { assert.match(r.skuId, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/); assert.ok(r.name.length > 0 && r.name.length <= 256); }
});
