// The menu: one big picture card per game, always in the same place.
import { W } from '../core/stage.js';
import { GAME_INFO } from '../data/gameinfo.js';

const COLS = 4, CARD_W = 240, CARD_H = 300, GAP = 40, SLOTS = 8;
const LEFT = (W - (COLS * CARD_W + (COLS - 1) * GAP)) / 2, TOP = 70;
// With more than eight games the menu has pages; one big arrow button at the bottom middle turns the page.
const ARROW = { x: W / 2, y: 766, w: 190, h: 84 };
const INFO = { dx: CARD_W - 34, dy: CARD_H - 34, r: 24 };       // the small "i" button, bottom right of each tile (for grown-ups)
let page = 0;                     // remembered while the app is open, so coming home returns to the same page

export function createHub(games) {
  return {
    id: 'hub',

    async mount(root, ctx) {
      this.ctx = ctx;
      this.busy = false;
      const el = document.createElement('div');
      el.className = 'hub';
      this.cards = [];
      const totalPages = Math.max(1, Math.ceil(games.length / SLOTS));
      const visiblePages = [];
      for (let p = 0; p < totalPages; p++) {
        const slice = games.slice(p * SLOTS, (p + 1) * SLOTS);
        if (slice.some((g) => !ctx.settings.hidden.includes(g.id))) visiblePages.push(p);
      }
      if (!visiblePages.length) visiblePages.push(0);
      if (!visiblePages.includes(page)) page = visiblePages[0];
      const pagePos = visiblePages.indexOf(page);
      for (let i = 0; i < SLOTS; i++) {
        const game = games[page * SLOTS + i];
        const x = LEFT + (i % COLS) * (CARD_W + GAP), y = TOP + Math.floor(i / COLS) * (CARD_H + GAP);
        const card = document.createElement('div');
        card.style.cssText = `left:${x}px;top:${y}px;width:${CARD_W}px;height:${CARD_H}px;animation-delay:${-i * 0.37}s`;
        if (game && !ctx.settings.hidden.includes(game.id)) {
          card.className = 'card';
          card.style.background = game.card.color;
          const info = GAME_INFO[game.id];
          card.innerHTML = game.card.html + (info ? `<div class="hub-age">${info.ages}</div><div class="hub-i">i</div>` : '');
          this.cards.push({ game, el: card, x, y, info });
        } else card.className = 'card empty';
        el.appendChild(card);
      }
      if (visiblePages.length > 1) {
        const arrow = document.createElement('div');
        arrow.className = 'hub-arrow';
        arrow.style.cssText = `left:${ARROW.x - ARROW.w / 2}px;top:${ARROW.y - ARROW.h / 2}px;width:${ARROW.w}px;height:${ARROW.h}px`;
        const last = pagePos === visiblePages.length - 1;
        arrow.innerHTML = `<svg viewBox="0 0 190 84"><rect x="4" y="4" width="182" height="76" rx="38" fill="#fff" stroke="#3b2a20" stroke-width="7"/>
          <path d="${last ? 'M120 42 H62 M84 22 L62 42 L84 62' : 'M70 42 H128 M106 22 L128 42 L106 62'}" fill="none" stroke="#ff7a3d" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        el.appendChild(arrow);
        this.arrow = { visiblePages, pagePos };
      } else this.arrow = null;
      root.appendChild(el);
      this.el = el;
      ctx.voice.preload(this.cards.map((c) => c.game.nameLine).filter(Boolean));

      this.off = ctx.pointers.on('down', (p) => {
        if (this.sheet) { this.sheet.remove(); this.sheet = null; ctx.sfx.tick(); return; }      // any touch closes the skills list
        if (this.busy) return;
        const asked = this.cards.find((k) => k.info && Math.hypot(p.x - (k.x + INFO.dx), p.y - (k.y + INFO.dy)) <= INFO.r + 8);
        if (asked) { this.showInfo(asked); return; }
        if (this.arrow && Math.abs(p.x - ARROW.x) <= ARROW.w / 2 + 15 && Math.abs(p.y - ARROW.y) <= ARROW.h / 2 + 15) {
          page = this.arrow.visiblePages[(this.arrow.pagePos + 1) % this.arrow.visiblePages.length];
          ctx.sfx.whoosh();
          this.busy = true;
          // Rebuild after this touch is over: adding a touch handler while one is running would loop.
          setTimeout(() => { if (this.el?.isConnected) { this.unmount(); this.mount(root, ctx); } }, 0);
          return;
        }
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

    /** The list of skills a game practises, for grown-ups. Any touch closes it. */
    showInfo(c) {
      const { ctx } = this;
      const he = ctx.settings.lang === 'he';
      const t = c.info[he ? 'he' : 'en'];
      const sheet = document.createElement('div');
      sheet.className = 'hub-sheet';
      sheet.dir = he ? 'rtl' : 'ltr';
      sheet.innerHTML = `<div class="hub-note"><div class="hub-note-pic" style="background:${c.game.card.color}">${c.game.card.html}</div>
        <h2></h2><div class="hub-note-age"></div><ul></ul></div>`;
      sheet.querySelector('h2').textContent = t.title;
      sheet.querySelector('.hub-note-age').textContent = he ? `מתאים מגיל ${c.info.ages.replace('+', '')}` : `Ages ${c.info.ages}`;
      const ul = sheet.querySelector('ul');
      ul.insertAdjacentHTML('beforebegin', `<div class="hub-note-sub">${he ? 'מה מתרגלים:' : 'What it practises:'}</div>`);
      for (const skill of t.skills) { const li = document.createElement('li'); li.textContent = skill; ul.appendChild(li); }
      this.el.appendChild(sheet);
      this.sheet = sheet;
      ctx.sfx.tick();
    },

    unmount() {
      this.sheet = null;
      this.off?.();
      this.el?.remove();
    },

    debugInfo: () => 'hub',
  };
}
