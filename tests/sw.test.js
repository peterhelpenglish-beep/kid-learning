import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

function load(text = source, keys = []) {
  const handlers = {};
  const deleted = [];
  const added = [];
  const matchCalls = [];
  class Request {
    constructor(url, init) { this.url = url; this.init = init; this.method = 'GET'; }
  }
  const caches = {
    open: async () => ({ addAll: async (list) => { added.push(...list); } }),
    keys: async () => keys,
    delete: async (k) => { deleted.push(k); return true; },
    match: async (req, opts) => { matchCalls.push({ req, opts }); return undefined; },
  };
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting() {},
    clients: { claim: async () => {} },
  };
  const ctx = vm.createContext({ self, caches, Request, fetch: async () => 'net' });
  vm.runInContext(text, ctx);
  return { ctx, handlers, deleted, added, matchCalls };
}

test('every precached file exists on disk', () => {
  const { ctx } = load();
  const files = vm.runInContext('FILES', ctx);
  assert.ok(files.length > 10);
  files.forEach((f) => {
    const p = f === './' ? 'index.html' : f;
    assert.ok(fs.existsSync(path.join(ROOT, p)), `${f} is missing`);
  });
  assert.ok(files.includes('icons/icon.svg'), 'Dino SVG icon not precached');
});

test('every file under src and icons is precached', () => {
  const { ctx } = load();
  const files = vm.runInContext('FILES', ctx);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (
    d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]
  ));
  [...walk('src'), 'icons/icon.svg'].forEach((f) => assert.ok(files.includes(f), `${f} not precached`));
});

test('every precached asset is referenced by the app, and the unused frolic loop is not precached', () => {
  const { ctx } = load();
  const files = vm.runInContext('FILES', ctx);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (
    d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]
  ));
  const sources = [...walk('src'), 'index.html', 'styles.css', 'styles-m2.css', 'manifest.webmanifest', ...walk('assets').filter((f) => f.endsWith('.json'))]
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  files.filter((f) => f.startsWith('assets/') && !f.endsWith('.json')).forEach((f) => {
    assert.ok(sources.includes(f) || sources.includes(path.basename(f)), `${f} is precached but never referenced`);
  });
  assert.ok(!files.includes('assets/audio/forest-frolic-loop.ogg'));
});

test('the cache name defaults to dev and takes the stamped build id', () => {
  assert.equal(vm.runInContext('CACHE', load().ctx), 'dino-adventurer-dev');
  const stamped = source.replace('__BUILD__', 'abc1234');
  assert.equal(vm.runInContext('CACHE', load(stamped).ctx), 'dino-adventurer-abc1234');
});

test('the placeholder appears once so sed stamps only the constant', () => {
  assert.equal(source.split('__BUILD__').length - 1, 1);
});

test('precache requests bypass the HTTP cache', async () => {
  const env = load();
  let done;
  env.handlers.install({ waitUntil: (p) => { done = p; } });
  await done;
  assert.ok(env.added.length > 10);
  env.added.forEach((r) => assert.equal(r.init.cache, 'reload'));
});

test('activate deletes old Dino and legacy X Learning caches only', async () => {
  const env = load(source, ['dino-adventurer-dev', 'dino-adventurer-old', 'x-learning-dev', 'x-learning-old', 'other-app-cache', 'x-learning']);
  let done;
  env.handlers.activate({ waitUntil: (p) => { done = p; } });
  await done;
  assert.deepEqual(env.deleted, ['dino-adventurer-old', 'x-learning-dev', 'x-learning-old']);
});

test('navigations ignore the query string, other requests do not', () => {
  const env = load();
  const respond = (req) => { env.handlers.fetch({ request: req, respondWith: (p) => p }); };
  respond({ method: 'GET', mode: 'navigate', url: 'https://x/?a=1' });
  respond({ method: 'GET', mode: 'cors', url: 'https://x/src/main.js' });
  assert.equal(env.matchCalls[0].opts.ignoreSearch, true);
  assert.equal(env.matchCalls[1].opts, undefined);
});

test('cached audio answers Range requests with 206, which Safari needs to play it', async () => {
  const env = load();
  Object.assign(env.ctx, { Response });
  const cached = () => new Response('0123456789', { headers: { 'Content-Type': 'audio/mpeg' } });
  env.ctx.caches.match = async () => cached();
  const get = (range) => {
    let out;
    env.handlers.fetch({
      request: { method: 'GET', url: 'https://x/a.mp3', headers: new Headers(range ? { range } : {}) },
      respondWith: (p) => { out = p; },
    });
    return out;
  };
  const probe = await get('bytes=0-1');
  assert.equal(probe.status, 206);
  assert.equal(probe.headers.get('Content-Range'), 'bytes 0-1/10');
  assert.equal(probe.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal(await probe.text(), '01');
  assert.equal(await (await get('bytes=4-')).text(), '456789');
  assert.equal((await get('bytes=99-')).status, 416);
  assert.equal((await get()).status, 200);
});
