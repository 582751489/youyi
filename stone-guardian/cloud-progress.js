// 保存不可变快照，云档读入前产生的对局增量单独累加；局内不触发写入。
export function createCloudProgress(snapshot, restore, onStatus) {
  let loaded = false, loading = false, saving = false, dirty = false;
  let timer = null, nextRead = 0, nextWrite = 0, retryDelay = 3000, savedText = null, warned = false;
  let status = 'loading';
  function setStatus(value) { status = value; onStatus?.(); }
  function schedule() {
    if (!loaded || !dirty || saving || timer !== null) return;
    timer = setTimeout(save, Math.max(0, nextWrite - performance.now()));
  }
  async function save() {
    timer = null; saving = true; setStatus('saving');
    try {
      const value = JSON.stringify(snapshot());
      if (value !== savedText) {
        const result = await dy.saveArchive(value);
        if (!result.ok) throw new Error(result.message);
        savedText = value; nextWrite = performance.now() + 3000;
      }
      dirty = JSON.stringify(snapshot()) !== savedText;
      retryDelay = 3000; setStatus(dirty ? 'saving' : 'saved');
    } catch (_) {
      nextWrite = performance.now() + retryDelay;
      retryDelay = Math.min(60000, retryDelay * 2); setStatus('offline');
    } finally { saving = false; schedule(); }
  }
  async function start() {
    if (loaded || loading || performance.now() < nextRead) return;
    loading = true;
    try {
      const result = await dy.loadArchive();
      if (!result.ok) throw new Error(result.message);
      if (result.exist) { restore(JSON.parse(result.archive)); savedText = result.archive; }
      loaded = true;
      setStatus(dirty ? 'saving' : 'saved'); schedule();
    } catch (err) {
      if (!warned) { console.warn('[云存档] 当前不可用，进度留在本次会话', err); warned = true; }
      setStatus('offline');
    } finally { loading = false; nextRead = performance.now() + 3000; }
  }
  function changed() { dirty = true; if (loaded) schedule(); else void start(); }
  return { start, changed, get status() { return status; } };
}
export function createRunProgress(onRestore) {
  const values = { best: 0, bestWave: 0, coins: 0, wins: 0, runs: 0, unlocked: 0 };
  const pending = { coins: 0, wins: 0, runs: 0 };
  const medals = [0, 0, 0];
  let restored = false;
  const cloud = createCloudProgress(
    () => ({ version: 3, ...values, medals: medals.slice() }),
    record => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('无效云档');
      const clean = {};
      for (const key of Object.keys(values)) {
        const v = record[key] === undefined && ['wins', 'runs', 'unlocked'].includes(key) ? 0 : record[key];
        if (!Number.isSafeInteger(v) || v < 0) throw new Error('无效字段 ' + key);
        clean[key] = v;
      }
      if (clean.bestWave > 10 || clean.unlocked > 2 || clean.wins > clean.runs) throw new Error('无效进度范围');
      const archivedMedals = record.medals === undefined ? [0, 0, 0] : record.medals;
      if (!Array.isArray(archivedMedals) || archivedMedals.length !== 3 ||
          !archivedMedals.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 3)) throw new Error('无效勋章');
      values.best = Math.max(values.best, clean.best);
      values.bestWave = Math.max(values.bestWave, clean.bestWave);
      values.unlocked = Math.max(values.unlocked, clean.unlocked);
      for (const key of ['coins', 'wins', 'runs']) values[key] = clean[key] + pending[key];
      archivedMedals.forEach((v, i) => { medals[i] = Math.max(medals[i], v); });
      restored = true; onRestore?.();
    }, onRestore
  );
  return {
    get best() { return values.best; }, get bestWave() { return values.bestWave; },
    get coins() { return values.coins; }, get wins() { return values.wins; },
    get runs() { return values.runs; }, get unlocked() { return values.unlocked; },
    get medals() { return medals.slice(); },
    get syncStatus() { return cloud.status; }, start: cloud.start,
    recordRun(score, wave, runCoins, won = false, difficulty = 0, medal = 0) {
      if (![score, wave, runCoins, difficulty, medal].every(v => Number.isSafeInteger(v) && v >= 0) ||
          wave > 10 || difficulty > 2 || medal > 3 || typeof won !== 'boolean') return;
      values.best = Math.max(values.best, score); values.bestWave = Math.max(values.bestWave, wave);
      const delta = { coins: runCoins, wins: won ? 1 : 0, runs: 1 };
      for (const key of Object.keys(delta)) {
        values[key] += delta[key];
        if (!restored) pending[key] += delta[key];
      }
      if (won) values.unlocked = Math.max(values.unlocked, Math.min(2, difficulty + 1));
      if (won) medals[difficulty] = Math.max(medals[difficulty], medal);
      onRestore?.(); cloud.changed();
    },
  };
}
