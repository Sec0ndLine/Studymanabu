// A ball to play with on a board. You throw it with the mouse, the Mini runs after it and kicks it back.
// It is only a toy: nothing about it is saved and it lies beside your cards, not between them.
import { h } from './ui.js';
import { toScreen, toWorld } from './camera.js';

const R = 15, LIFE = 45000, toys = new WeakMap();
/** The ball that lies on this board right now, or null. */
export const toyOn = (root) => toys.get(root) || null;
const BALL = '<svg viewBox="0 0 10 10" width="30" height="30" shape-rendering="crispEdges" aria-hidden="true"><path fill="#3a2028" d="M3 0h4v1h1v1h1v1h1v4H9v1H8v1H7v1H3V9H2V8H1V7H0V3h1V2h1V1h1z"/><path fill="#e8596f" d="M3 1h4v1h1v1h1v4H8v1H7v1H3V8H2V7H1V3h1V2h1z"/><path fill="#fff6dd" d="M1 4h2v1h2v1h2V5h2v1.400H7v1H5v-1H3v-1H1z"/><path fill="#ff9aa8" d="M3 2h2v1H3z"/></svg>';

/** view(): { cam, W, H }. at: screen point where it starts. */
export function throwBall(root, view, at) {
  toyOn(root)?.end();
  const el = h('div', { class: 'miniBall', html: BALL }); root.append(el);
  let [x, y] = toWorld(view().cam, ...at), vx = (Math.random() - .5) * 500, vy = -260, high = 30, up = 180, turn = 0, hold = null, dead = false, seen = performance.now(), kicks = 0;
  const here = (e) => { const b = root.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const down = (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); hold = { id: e.pointerId, trail: [[...here(e), performance.now()]] }; vx = vy = 0; seen = performance.now(); el.classList.add('held'); };
  const move = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const p = here(e); [x, y] = toWorld(view().cam, ...p);
    hold.trail.push([...p, performance.now()]); while (hold.trail.length > 2 && hold.trail.at(-1)[2] - hold.trail[0][2] > 90) hold.trail.shift();
  };
  const end = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const a = hold.trail[0], b = hold.trail.at(-1), dt = Math.max(16, performance.now() - a[2]) / 1000, z = view().cam.z; hold = null; el.classList.remove('held');
    const lim = (v) => Math.max(-1500, Math.min(1500, v)) / z;
    vx = lim((b[0] - a[0]) / dt); vy = lim((b[1] - a[1]) / dt); up = Math.min(300, Math.hypot(vx, vy) * z * .35); seen = performance.now();
  };
  el.addEventListener('pointerdown', down); addEventListener('pointermove', move, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
  let raf = 0, then = performance.now();
  const loop = (now) => { if (dead) return; if (!root.isConnected) return api.end(); raf = requestAnimationFrame(loop); api.tick(now, Math.min(.05, (now - then) / 1000)); then = now; };
  const api = {
    get pos() { return { x, y }; }, get held() { return !!hold; }, get dead() { return dead; }, get low() { return high < 26; }, get kicks() { return kicks; },
    /** The Mini kicks it, towards the middle of what you see. */
    kick() {
      const v = view(), [mx, my] = toWorld(v.cam, v.W * (.25 + Math.random() * .5), v.H * (.3 + Math.random() * .4)), d = Math.hypot(mx - x, my - y) || 1, s = (340 + Math.random() * 260) / v.cam.z;
      vx = (mx - x) / d * s; vy = (my - y) / d * s; up = 190; kicks++;
    },
    tick(now, dt) {
      if (dead) return;
      const v = view(), slow = Math.exp(-dt * 1.7);
      if (!hold) {
        x += vx * dt; y += vy * dt; vx *= slow; vy *= slow; up -= 620 * dt; high += up * dt;
        if (high < 0) { high = 0; up = up < -70 ? -up * .55 : 0; }
        // It stays in sight: the edge of the view throws it back.
        const [sx, sy] = toScreen(v.cam, x, y), cx = Math.max(R + 6, Math.min(v.W - R - 6, sx)), cy = Math.max(R + 60, Math.min(v.H - 96, sy));
        if (cx !== sx) vx = -vx * .7; if (cy !== sy) vy = -vy * .7;
        if (cx !== sx || cy !== sy) [x, y] = toWorld(v.cam, cx, cy);
      } else high = 16;
      const [sx, sy] = toScreen(v.cam, x, y);
      turn += vx * v.cam.z * dt * 3.4;
      el.style.transform = `translate(${Math.round(sx - R)}px,${Math.round(sy - R * 2)}px)`;
      el.firstChild.style.transform = `translateY(${Math.round(-high)}px) rotate(${Math.round(turn)}deg)`;
      if (now - seen > LIFE) api.end();
    },
    end() { if (dead) return; dead = true; toys.delete(root); cancelAnimationFrame(raf); el.remove(); removeEventListener('pointermove', move, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); },
  };
  toys.set(root, api); raf = requestAnimationFrame(loop);
  return api;
}

/**
 * Where a Mini has to go to play: { goal, kick } or null. me: its place on the board, z: zoom, own: { at, back } of this Mini.
 * It runs up beside the ball, waits a moment and kicks. While you hold the ball it only comes close and watches.
 */
export function chase(toy, me, z, now, own) {
  if (!toy || toy.dead) return null;
  const b = toy.pos, side = me.x < b.x ? -1 : 1, d = Math.hypot(b.x - me.x, b.y - me.y) * z, away = toy.held ? 105 : 36, goal = { x: b.x + side * away / z, y: b.y + 2 / z };
  if (toy.held || d > 58 || !toy.low) { own.at = 0; return { goal, kick: false }; }
  own.at ||= now + 260 + Math.random() * 300;
  if (now < own.at) return { goal, kick: false };
  own.at = 0; return { goal, kick: true };
}
