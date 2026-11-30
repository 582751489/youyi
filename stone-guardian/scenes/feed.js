// Feed 只用点按。游戏内决策按下即响应，开局按钮抬手校验避免翻页误触。
import { session, draw, tick, layout, resetLayout, primaryRect, inside, startRun, returnToCamp, handleAction } from '../defense.js';
const PANEL = ['ready', 'over', 'win', 'feedend'];
const TAP_SLOP = 22, TAP_TIME = 750;
export function createScene() {
  let app = null, press = null;
  return {
    mount(host) { app = host; press = null; session.help = false; if (app.box) layout(app.box); },
    unmount() { app = null; press = null; },
    onLayout() { press = null; if (app?.box) layout(app.box); else resetLayout(); },
    update(dt) { return session.wave > 3 ? false : tick(dt, app.store, 'feed'); },
    onPointer(type, p, e) {
      if (!app?.box) return;
      if (session.wave > 3) return;
      if (type === 'pointerdown') {
        if (press && e.timeStamp - press.time > TAP_TIME) press = null;
        if (handleAction(p, app, 'feed')) { app.vibrate(); app.invalidate(); return; }
        if (!session.help && !session.paused && PANEL.includes(session.state) && inside(p, primaryRect(app.box))) {
          press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false };
          app.invalidate();
        }
        return;
      }
      if (!press || press.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.moved = true;
      if (type === 'pointerup' && !press.moved && e.timeStamp - press.time <= TAP_TIME &&
          !session.help && PANEL.includes(session.state) && inside(p, primaryRect(app.box))) {
        if (session.state === 'win' || session.state === 'over') returnToCamp(app.store);
        else startRun(app.store);
        app.vibrate(); app.invalidate();
      }
      if (type === 'pointerup' || type === 'pointercancel') { press = null; app.invalidate(); }
    },
    render(ctx) { if (app) draw(ctx, app, 'feed', Boolean(press && !press.moved)); },
  };
}
