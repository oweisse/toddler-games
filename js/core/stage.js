// The fixed 1180 x 820 stage, scaled to fit the window.
export const W = 1180, H = 820, MARGIN = 30;
let el = null, scale = 1;

export function initStage(stageEl) {
  el = stageEl;
  const fit = () => {
    scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    el.style.transform = `translate(-50%, -50%) scale(${scale})`;
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
}

/** Convert a browser (client) position into stage units. */
export function toStage(clientX, clientY) {
  const r = el.getBoundingClientRect();
  return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
}
export const getScale = () => scale;
