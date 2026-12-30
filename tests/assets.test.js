import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WORLD_IDS } from '../src/session.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (
  d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]
));
const code = [...walk('src'), 'styles.css', 'styles-m2.css', 'index.html'].map(read).join('\n');
const referenced = [...new Set(code.match(/assets\/[\w./-]+\.\w+/g))];
const sw = read('sw.js');

test('every asset path referenced in code exists and is precached', () => {
  assert.ok(referenced.length >= 10);
  referenced.forEach((f) => {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is missing`);
    assert.ok(sw.includes(`'${f}'`), `${f} not precached`);
  });
});

test('every character, world and voice file is precached', () => {
  ['character', 'worlds', 'voice'].flatMap((d) => walk(`assets/${d}`)).filter((f) => !f.endsWith('.md'))
    .forEach((f) => assert.ok(sw.includes(`'${f}'`), `${f} not precached`));
});

test('the world manifest matches the four worlds and the images the CSS shows', () => {
  const worlds = JSON.parse(read('assets/worlds/world-manifest.json'));
  assert.deepEqual(Object.keys(worlds), WORLD_IDS);
  const css = read('styles-m2.css');
  WORLD_IDS.forEach((id) => {
    assert.ok(css.includes(`[data-world="${id}"],.world-${id} { --world-image:url("assets/worlds/${worlds[id]}"); }`), id);
  });
});

test('recorded voice lines have a file, pending ones do not claim one', () => {
  const { lines } = JSON.parse(read('assets/voice/voice-manifest.json'));
  assert.deepEqual(lines.filter((l) => l.status === 'recorded').map((l) => l.id), ['greeting']);
  lines.forEach((l) => {
    if (l.status === 'recorded') assert.ok(fs.existsSync(path.join(ROOT, 'assets/voice', l.file)));
    else {
      assert.equal(l.status, 'pending');
      assert.equal(l.file, undefined);
    }
  });
});
