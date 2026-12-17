// One shared canvas for confetti, droplets and sparkles.
import { W, H } from './stage.js';

const MAX = 400;

export function createParticles(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const list = [];

  function add(p) {
    if (list.length >= MAX) list.shift();
    list.push(p);
  }

  /** kind: 'confetti' | 'drops' | 'sparkle' */
  function burst(x, y, { kind = 'confetti', count = 14, colors = ['#fff'], speed = 320, size = 12 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      add({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'sparkle' ? 0 : 120),
        g: kind === 'sparkle' ? 0 : 900, drag: kind === 'sparkle' ? 3 : 1.2,
        life: 0, ttl: 0.5 + Math.random() * 0.5, size: size * (0.6 + Math.random() * 0.8),
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
        color: colors[(Math.random() * colors.length) | 0],
      });
    }
  }

  /** Confetti falling from the top across the whole stage. */
  function shower(colors, count = 160) {
    for (let i = 0; i < count; i++) {
      add({
        kind: 'confetti', x: Math.random() * W, y: -20 - Math.random() * 300,
        vx: (Math.random() - 0.5) * 120, vy: 150 + Math.random() * 250, g: 250, drag: 0.6,
        life: 0, ttl: 2.2 + Math.random() * 1.2, size: 10 + Math.random() * 12,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        color: colors[(Math.random() * colors.length) | 0],
      });
    }
  }

  function update(dt) {
    g.clearRect(0, 0, W, H);
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.ttl) { list.splice(i, 1); continue; }
      p.vx -= p.vx * p.drag * dt;
      p.vy += (p.g - p.vy * p.drag) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const k = 1 - p.life / p.ttl;
      g.globalAlpha = Math.min(1, k * 2);
      g.fillStyle = p.color;
      if (p.kind === 'confetti') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        g.restore();
      } else if (p.kind === 'drops') {
        g.beginPath(); g.arc(p.x, p.y, p.size * 0.4 * (0.5 + k * 0.5), 0, 6.28); g.fill();
      } else {
        const s = p.size * k;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.beginPath();
        for (let j = 0; j < 4; j++) { g.rotate(Math.PI / 2); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.15, s * 0.15, s, 0); g.quadraticCurveTo(s * 0.15, -s * 0.15, 0, 0); }
        g.fill(); g.restore();
      }
    }
    g.globalAlpha = 1;
  }

  return { burst, shower, update, count: () => list.length, clear: () => { list.length = 0; } };
}
