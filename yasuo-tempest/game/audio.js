export function createAudio() {
  let ctx, noise, last = 0;
  function unlock() {
    try {
      if (!ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .2), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') void ctx.resume();
    } catch (e) { console.warn('[audio]', e); }
  }
  function play(kind) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (kind === 'slash' && now - last < .09) return;
    last = now;
    const big = ['ult', 'impact', 'bosskill', 'evolve'].includes(kind);
    const duration = big ? .32 : kind === 'level' || kind === 'select' ? .17 : .1;
    try {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = kind === 'hurt' ? 'sawtooth' : 'triangle';
      const pitch = kind === 'level' || kind === 'select' ? 740 : big ? 100 : kind === 'wind' ? 280 : 180;
      osc.frequency.setValueAtTime(pitch, now); osc.frequency.exponentialRampToValueAtTime(pitch * .28, now + duration);
      gain.gain.setValueAtTime(big ? .2 : .065, now); gain.gain.exponentialRampToValueAtTime(.001, now + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + duration);
      const source = ctx.createBufferSource(), ng = ctx.createGain();
      source.buffer = noise; ng.gain.setValueAtTime(big ? .16 : .05, now);
      ng.gain.exponentialRampToValueAtTime(.001, now + duration);
      source.connect(ng); ng.connect(ctx.destination); source.start(now); source.stop(now + duration);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      source.onended = () => { source.disconnect(); ng.disconnect(); };
    } catch (e) { console.warn('[audio] 音效暂不可用', e); }
  }
  return { unlock, play, pause() { if (ctx?.state === 'running') void ctx.suspend(); } };
}
