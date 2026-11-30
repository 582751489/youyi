// 小型程序化音效；首次玩家输入后才创建音频上下文，默认关闭。
let context = null, lastShot = 0, active = 0;
const NOTES = {
  shot: [540, 380, .045, .012, 'triangle'], cannon: [125, 45, .12, .045, 'triangle'],
  fireball: [280, 90, .12, .018, 'sawtooth'], ice: [1120, 760, .10, .018, 'sine'],
  kill: [720, 460, .07, .016, 'sine'], hurt: [160, 65, .22, .075, 'sawtooth'],
  select: [440, 660, .07, .035, 'sine'], confirm: [640, 960, .13, .05, 'sine'],
  upgrade: [520, 1040, .23, .055, 'triangle'], skill: [180, 860, .4, .065, 'triangle'],
  chest: [680, 1360, .2, .06, 'sine'], clear: [440, 880, .22, .055, 'sine'],
  wave: [220, 440, .18, .04, 'triangle'], boss: [145, 75, .35, .06, 'triangle'],
  bosskill: [330, 1320, .35, .06, 'triangle'], win: [440, 1760, .6, .06, 'sine'],
  lose: [220, 55, .55, .05, 'triangle'], deny: [140, 125, .12, .035, 'sine'],
};
export function unlockAudio() {
  try {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!context && Audio) context = new Audio();
    if (context?.state === 'suspended') void context.resume().catch(() => {});
  } catch (_) { /* 部分容器无 Web Audio，画面与操作继续。 */ }
}
export function playSound(kind) {
  if (!context || context.state !== 'running' || active >= 8) return;
  const now = context.currentTime;
  const combat = ['shot', 'kill', 'fireball', 'ice', 'cannon'].includes(kind);
  if (combat && now - lastShot < .08) return;
  if (combat) lastShot = now;
  const n = NOTES[kind] || NOTES.select;
  try {
    const o = context.createOscillator(), g = context.createGain();
    o.type = n[4]; o.frequency.setValueAtTime(n[0], now);
    o.frequency.exponentialRampToValueAtTime(n[1], now + n[2]);
    g.gain.setValueAtTime(.001, now); g.gain.linearRampToValueAtTime(n[3], now + .008);
    g.gain.exponentialRampToValueAtTime(.001, now + n[2]);
    o.connect(g); g.connect(context.destination); active++;
    o.onended = () => { o.disconnect(); g.disconnect(); active--; };
    o.start(now); o.stop(now + n[2] + .015);
  } catch (_) {}
}
export function suspendAudio() { if (context?.state === 'running') void context.suspend().catch(() => {}); }
