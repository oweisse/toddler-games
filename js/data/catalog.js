// Every animal, vehicle and thing in the games. To upgrade an item to an
// AI-generated picture later, set `img` to the image path.
const animal = (id, group, extra = {}) => ({
  kind: 'animal', group, svg: `assets/svg/animals/${id}.svg`, img: null,
  hit: { w: 220, h: 200 }, fx: `fx.${id}`, name: `name.${id}`, says: `says.${id}`, ...extra,
});
const vehicle = (id, extra = {}) => ({
  kind: 'vehicle', group: 'vehicles', svg: `assets/svg/vehicles/${id}.svg`, img: null,
  hit: { w: 240, h: 200 }, fx: `fx.${id}`, name: `name.${id}`, says: `says.${id}`, ...extra,
});

export const CATALOG = {
  momo: { kind: 'character', svg: 'assets/svg/ui/momo.svg', img: null, hit: { w: 300, h: 300 } },
  parachute: { kind: 'ui', svg: 'assets/svg/ui/parachute.svg', img: null },

  cow: animal('cow', 'farm'),
  pig: animal('pig', 'farm'),
  sheep: animal('sheep', 'farm'),
  duck: animal('duck', 'farm'),
  dog: animal('dog', 'farm'),
  cat: animal('cat', 'farm'),

  car: vehicle('car'),
  train: vehicle('train'),
  firetruck: vehicle('firetruck'),
  airplane: vehicle('airplane'),
};

export const idsOfKind = (...kinds) => Object.keys(CATALOG).filter((id) => kinds.includes(CATALOG[id].kind));
