import assert from 'node:assert/strict';
import { createRunProgress } from '../stone-guardian/cloud-progress.js';
const deferred = () => {
  let resolve; const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, timeout = 5500) {
  const begin = performance.now();
  while (!fn()) { if (performance.now() - begin > timeout) throw new Error('wait timeout'); await wait(10); }
}
const load = deferred(), firstSave = deferred(), writes = [];
globalThis.dy = {
  loadArchive: () => load.promise,
  saveArchive: value => { writes.push(JSON.parse(value)); return writes.length === 1 ? firstSave.promise : Promise.resolve({ ok: true }); },
};
const p = createRunProgress(() => {});
const started = p.start();
p.recordRun(100, 3, 20, false, 0);
load.resolve({ ok: true, exist: true, archive: JSON.stringify({ best: 200, bestWave: 6, coins: 500, wins: 2, runs: 4, unlocked: 1 }) });
await started;
assert.equal(p.coins, 520, '读档前对局金币与已有金币相加');
assert.equal(p.runs, 5);
assert.equal(p.wins, 2);
assert.equal(p.best, 200);
assert.equal(p.bestWave, 6);
await until(() => writes.length === 1);
assert.equal(writes[0].coins, 520);
p.recordRun(500, 10, 30, true, 1, 3);
assert.equal(p.coins, 550); assert.equal(p.wins, 3); assert.equal(p.unlocked, 2);
firstSave.resolve({ ok: true });
await until(() => writes.length === 2);
assert.equal(writes[1].coins, 550, '保存请求在途时的新对局不丢失');
assert.equal(writes[1].runs, 6); assert.equal(writes[1].unlocked, 2);
assert.deepEqual(writes[1].medals, [0, 3, 0]);
assert.deepEqual(p.medals, [0, 3, 0]);
await until(() => p.syncStatus === 'saved');
await p.start(); assert.equal(writes.length, 2, '已读档不重复合并');
console.log('PASS 读档前对局增量、异步保存竞态、难度解锁与读取幂等');

globalThis.dy = {
  loadArchive: async () => ({ ok: true, exist: true, archive: JSON.stringify({ best: 12, bestWave: 3, coins: 40 }) }),
  saveArchive: async () => ({ ok: true }),
};
const legacy = createRunProgress(() => {});
await legacy.start(); assert.equal(legacy.coins, 40); assert.equal(legacy.wins, 0); assert.equal(legacy.unlocked, 0);
assert.deepEqual(legacy.medals, [0, 0, 0]);
console.log('PASS 兼容旧版三字段云档');

const bad = { best: 1, bestWave: 11, coins: 50, wins: 0, runs: 0, unlocked: 0 };
globalThis.dy.loadArchive = async () => ({ ok: true, exist: true, archive: JSON.stringify(bad) });
const invalid = createRunProgress(() => {});
await invalid.start(); assert.equal(invalid.coins, 0); assert.equal(invalid.syncStatus, 'offline');
console.log('PASS 非法云档不污染本地进度');

globalThis.dy.loadArchive = async () => ({ ok: true, exist: false });
const fresh = createRunProgress(() => {});
await fresh.start(); fresh.recordRun(80, 2, 15, false, 0);
await until(() => fresh.syncStatus === 'saved');
assert.equal(fresh.coins, 15); assert.equal(fresh.runs, 1);
console.log('ALL CLOUD CHECKS PASS');
