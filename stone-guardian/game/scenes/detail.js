// 详情分包：保留同一局，波间由玩家决定何时迎敌。所有决策 pointerdown 即提交。
import { session, draw, tick, layout, resetLayout, primaryRect, inside, startRun, returnToCamp, resumeFromFeed, handleAction } from '../defense.js';
const PANEL = ['ready', 'over', 'win', 'feedend'];
export function createScene() {
  let app = null;
  return {
    mount(host) { app = host; if (app.box) layout(app.box); resumeFromFeed(); },
    unmount() { app = null; },
    onLayout() { if (app?.box) layout(app.box); else resetLayout(); },
    update(dt) { return tick(dt, app.store, 'detail'); },
    onPointer(type, p) {
      if (!app?.box || type !== 'pointerdown') return;
      if (handleAction(p, app, 'detail')) { app.vibrate(); app.invalidate(); return; }
      if (!session.help && !session.paused && PANEL.includes(session.state) && inside(p, primaryRect(app.box))) {
        if (session.state === 'win' || session.state === 'over') returnToCamp(app.store);
        else startRun(app.store);
        app.vibrate(); app.invalidate();
      }
    },
    render(ctx) { if (app) draw(ctx, app, 'detail', false); },
  };
}
