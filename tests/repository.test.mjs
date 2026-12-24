import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (['.git', 'node_modules', 'work'].includes(entry.name)) return [];
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
test('local documentation links resolve after removing the obsolete architecture', () => {
  for (const file of walk(root).filter(p => p.endsWith('.md'))) {
    const content = fs.readFileSync(file, 'utf8');
    for (const match of content.matchAll(/\]\(([^)]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (!target || /^[a-z]+:/i.test(target)) continue;
      assert.ok(fs.existsSync(path.resolve(path.dirname(file), target)), `${path.relative(root, file)}: ${target}`);
    }
  }
});
test('catalog matches the original Compose object contract and npm publication stays disabled', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog/sku-catalog.json')));
  assert.ok(!Array.isArray(catalog));
  for (const [id, name] of Object.entries(catalog)) {
    assert.match(id, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    assert.ok(typeof name === 'string' && name.length > 0 && name.length <= 256);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
  assert.equal(pkg.private, true); assert.equal(pkg.license, 'MIT');
  assert.match(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8'), /^MIT License\n/);
});
