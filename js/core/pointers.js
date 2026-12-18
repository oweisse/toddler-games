// Multi-touch tracking in stage units. Every finger is its own pointer.
// A pointer that sits still for a while is marked "resting" (a palm or a
// holding thumb) and games ignore it until it lifts.
import { toStage } from './stage.js';

const REST_MOVE = 12;     // stage units of movement that still count as "still"
const REST_TIME = 1500;   // ms

export function createPointers(target, { debug = false, debugLayer = null } = {}) {
  const active = new Map();
  const handlers = {
    down: new Set(), move: new Set(), up: new Set(), cancel: new Set(),
    uidown: new Set(), uimove: new Set(), uiup: new Set(), uicancel: new Set(),
  };
  // Pointers claimed by app controls (the home button) go to the ui* handlers
  // and are hidden from games.
  const emit = (type, p) => handlers[(p.ui ? 'ui' : '') + type].forEach((fn) => fn(p));
  let fakeId = -1;
  let guard = null;

  function down(id, x, y, fake = false) {
    const p = { id, x, y, startX: x, startY: y, prevX: x, prevY: y, downAt: performance.now(), resting: false, fake, data: {} };
    p.ui = (!fake && guard?.(p)) || null;
    active.set(id, p);
    emit('down', p);
    return p;
  }
  function move(id, x, y) {
    const p = active.get(id);
    if (!p) return;
    p.prevX = p.x; p.prevY = p.y; p.x = x; p.y = y;
    if (Math.hypot(x - p.startX, y - p.startY) > REST_MOVE && !p.resting) p.downAt = Infinity; // it moved: never resting
    emit('move', p);
  }
  function up(id) {
    const p = active.get(id);
    if (!p) return;
    active.delete(id);
    emit('up', p);
  }
  function cancel(id) {
    const p = active.get(id);
    if (!p) return;
    active.delete(id);
    emit('cancel', p);
  }

  target.addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.parent, .lv')) return;   // the grown-ups' screen and the options sheet use normal buttons
    const { x, y } = toStage(e.clientX, e.clientY);
    if (debug && e.shiftKey) return toggleFake(x, y);
    try { target.setPointerCapture(e.pointerId); } catch {}
    down(e.pointerId, x, y);
  });
  target.addEventListener('pointermove', (e) => {
    if (!active.has(e.pointerId)) return;
    const { x, y } = toStage(e.clientX, e.clientY);
    move(e.pointerId, x, y);
  });
  target.addEventListener('pointerup', (e) => up(e.pointerId));
  target.addEventListener('pointercancel', (e) => cancel(e.pointerId));

  // Debug only: shift-click pins a fake finger (a resting palm) on the stage.
  function toggleFake(x, y) {
    for (const p of active.values()) {
      if (p.fake && Math.hypot(p.x - x, p.y - y) < 40) {
        p.el?.remove();
        return up(p.id);
      }
    }
    const p = down(fakeId--, x, y, true);
    if (debugLayer) {
      p.el = document.createElement('div');
      p.el.className = 'fake';
      p.el.style.left = x + 'px';
      p.el.style.top = y + 'px';
      debugLayer.appendChild(p.el);
    }
  }

  return {
    active,
    on: (type, fn) => { handlers[type].add(fn); return () => handlers[type].delete(fn); },
    /** Call once per frame. */
    update(now = performance.now()) {
      for (const p of active.values()) {
        if (!p.resting && now - p.downAt > REST_TIME) {
          p.resting = true;
          if (!p.ui) emit('cancel', p);
        }
      }
    },
    /** Pointers that games should react to. */
    live: () => [...active.values()].filter((p) => !p.resting && !p.ui),
    /** fn(pointer) returns a name to claim a new touch for an app control. */
    setGuard: (fn) => { guard = fn; },
  };
}
