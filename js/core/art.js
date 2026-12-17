// Games ask for pictures by catalog id. An AI image (item.img) wins over the SVG
// when present, so art can be upgraded without touching game code.
import { CATALOG } from '../data/catalog.js';

export function createArt() {
  return {
    src(id) {
      const item = CATALOG[id];
      if (!item) throw new Error(`Unknown art id: ${id}`);
      return item.img || item.svg;
    },
    /** An <img> sized to a square box, subject centered. */
    img(id, size) {
      const el = new Image();
      el.src = this.src(id);
      el.draggable = false;
      el.alt = '';
      if (size) { el.style.width = el.style.height = size + 'px'; }
      return el;
    },
    preload(ids) {
      return Promise.all(ids.map((id) => new Promise((ok) => {
        const i = new Image();
        i.onload = i.onerror = ok;
        i.src = this.src(id);
      })));
    },
  };
}
