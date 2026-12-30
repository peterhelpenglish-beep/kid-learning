import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SOURCE = fs.readFileSync(path.resolve(import.meta.dirname, '../apps-script/Code.gs'), 'utf8');

function makeEnv(existingRows = []) {
  const rows = [['at', 'type', 'json', 'id'], ...existingRows];
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: (r) => { rows.push(r); },
    getRange(row, col, numRows = 1, numCols = 1) {
      return {
        getValue: () => (rows[row - 1] || [])[col - 1],
        setValue: (v) => { rows[row - 1] = rows[row - 1] || []; rows[row - 1][col - 1] = v; },
        getValues: () => Array.from({ length: numRows }, (_, i) => (
          Array.from({ length: numCols }, (_, j) => (rows[row - 1 + i] || [])[col - 1 + j] ?? '')
        )),
        setValues: (vals) => {
          vals.forEach((v, i) => { rows[row - 1 + i] = v.slice(); });
        },
      };
    },
  };
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  });
  vm.runInContext(SOURCE, ctx);
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text);
  return { rows, post, ctx };
}

const ev = (n, extra = {}) => ({
  id: `id-${n}`, type: 'activity_done', at: '2026-12-30T10:00:00.000Z', data: { n }, ...extra,
});

test('a valid batch is stored and acknowledged with ok:true', () => {
  const { rows, post } = makeEnv();
  const res = post([ev(1), { ...ev(2), type: 'session_done' }]);
  assert.deepEqual(res, { ok: true, added: 2 });
  assert.equal(rows.length, 3);
  assert.equal(rows[1][3], 'id-1');
  assert.equal(rows[1][1], 'activity_done');
  assert.equal(JSON.parse(rows[1][2]).n, 1);
});

test('placement_done events are accepted', () => {
  const { rows, post } = makeEnv();
  assert.deepEqual(post([ev(1, { type: 'placement_done', data: { mode: 'child', count: 3, feed: 2 } })]), { ok: true, added: 1 });
  assert.equal(rows[1][1], 'placement_done');
});

test('unknown types and malformed timestamps are dropped', () => {
  const { rows, post } = makeEnv();
  const res = post([
    ev(1, { type: 'hack' }),
    ev(2, { at: 'yesterday' }),
    ev(3, { at: '=1+1' }),
    ev(4, { at: '2026-12-30T10:00:00+07:00' }),
    ev(5, { at: '2026-12-30T10:00:00Z' }),
    ev(6),
  ]);
  assert.deepEqual(res, { ok: true, added: 3 });
  assert.equal(rows.length, 4);
});

test('string cells that start with a formula character are prefixed with an apostrophe', () => {
  const { rows, post } = makeEnv();
  post([ev(1, { id: '=EVIL' }), ev(2, { id: '-x' }), ev(3, { id: '@y' }), ev(4, { id: '+z' })]);
  // ids that are not simple tokens are rejected; the formula guard is still applied to any cell
  assert.equal(rows.length, 1);
  const { rows: r2, post: p2, ctx } = makeEnv();
  assert.equal(ctx.safeCell_('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(ctx.safeCell_('+1'), "'+1");
  assert.equal(ctx.safeCell_('-1'), "'-1");
  assert.equal(ctx.safeCell_('@a'), "'@a");
  assert.equal(ctx.safeCell_('plain'), 'plain');
  p2([ev(9)]);
  assert.equal(r2.length, 2);
});

test('bodies over 50 KB, more than 50 events, bad JSON and non-arrays are rejected', () => {
  const { rows, post } = makeEnv();
  const big = JSON.stringify([ev(1, { data: { pad: 'x'.repeat(51 * 1024) } })]);
  assert.equal(post(big).ok, false);
  const many = Array.from({ length: 51 }, (_, i) => ev(i));
  assert.equal(post(many).ok, false);
  assert.equal(post('{nope').ok, false);
  assert.equal(post({ a: 1 }).ok, false);
  assert.equal(rows.length, 1);
  assert.deepEqual(post(Array.from({ length: 50 }, (_, i) => ev(i))), { ok: true, added: 50 });
});

test('a sheet with 20000 rows refuses new events', () => {
  const existing = Array.from({ length: 20000 }, (_, i) => ['t', 'activity_done', '{}', `old-${i}`]);
  const { rows, post } = makeEnv(existing);
  const res = post([ev(1)]);
  assert.equal(res.ok, false);
  assert.equal(rows.length, 20001);
});

test('events whose id is among the last 200 rows, or repeated in the request, are ignored', () => {
  const { rows, post } = makeEnv();
  post([ev(1), ev(2)]);
  const res = post([ev(1), ev(3), ev(3)]);
  assert.deepEqual(res, { ok: true, added: 1 });
  assert.equal(rows.length, 4);
});

test('an id older than the last 200 rows is no longer deduplicated', () => {
  const existing = [['t', 'activity_done', '{}', 'ancient']]
    .concat(Array.from({ length: 200 }, (_, i) => ['t', 'activity_done', '{}', `n-${i}`]));
  const { post } = makeEnv(existing);
  assert.deepEqual(post([ev(1, { id: 'ancient' })]), { ok: true, added: 1 });
  assert.deepEqual(post([ev(1, { id: 'n-199' })]), { ok: true, added: 0 });
});

test('legacy events without an id are still accepted', () => {
  const { post } = makeEnv();
  const e = ev(1);
  delete e.id;
  assert.deepEqual(post([e]), { ok: true, added: 1 });
});
