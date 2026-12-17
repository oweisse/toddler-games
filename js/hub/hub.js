// The menu: one big picture card per game, always in the same place.
import { W } from '../core/stage.js';

const COLS = 4, CARD_W = 240, CARD_H = 300, GAP = 40, SLOTS = 8;
const LEFT = (W - (COLS * CARD_W + (COLS - 1) * GAP)) / 2, TOP = 90;

export function createHub(games) {
  return {
    id: 'hub',

    async mount(root, ctx) {
      this.ctx = ctx;
      this.busy = false;
      const el = document.createElement('div');
      el.className = 'hub';
      this.cards = [];
      for (let i = 0; i < SLOTS; i++) {
        const game = games[i];
        const x = LEFT + (i % COLS) * (CARD_W + GAP), y = TOP + Math.floor(i / COLS) * (CARD_H + GAP);
        const card = document.createElement('div');
        card.style.cssText = `left:${x}px;top:${y}px;width:${CARD_W}px;height:${CARD_H}px;animation-delay:${-i * 0.37}s`;
        if (game && !ctx.settings.hidden.includes(game.id)) {
          card.className = 'card';
          card.style.background = game.card.color;
          card.innerHTML = game.card.html;
          this.cards.push({ game, el: card, x, y });
        } else card.className = 'card empty';
        el.appendChild(card);
      }
      root.appendChild(el);
      this.el = el;
      ctx.voice.preload(this.cards.map((c) => c.game.nameLine).filter(Boolean));

      this.off = ctx.pointers.on('down', (p) => {
        if (this.busy) return;
        const c = this.cards.find((k) => p.x >= k.x - 15 && p.x <= k.x + CARD_W + 15 && p.y >= k.y - 15 && p.y <= k.y + CARD_H + 15);
        if (!c) {
          ctx.sfx.tick();
          ctx.particles.burst(p.x, p.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffd23f'], speed: 160, size: 16 });
          return;
        }
        this.busy = true;
        ctx.sfx.boing();
        if (c.game.nameLine) ctx.voice.say(c.game.nameLine);
        ctx.particles.burst(p.x, p.y, { kind: 'confetti', count: 18, colors: ['#fff', '#ffd23f', '#ff7fb0', '#4a9df0'], speed: 420 });
        c.el.style.zIndex = 5;
        c.el.style.animation = 'none';
        const k = 4.2, cx = W / 2 - (c.x + CARD_W / 2), cy = 410 - (c.y + CARD_H / 2);
        c.el.animate(
          [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${cx}px, ${cy}px) scale(${k})`, opacity: 0.2 }],
          { duration: 400, easing: 'ease-in', fill: 'forwards' },
        ).onfinish = () => ctx.go(c.game.id);
      });
    },

    unmount() {
      this.off?.();
      this.el?.remove();
    },

    debugInfo: () => 'hub',
  };
}
