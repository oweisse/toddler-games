// Every animal, vehicle and thing in the games. To upgrade an item to an
// AI-generated picture later, set `img` to the image path.
const animal = (id, group, extra = {}) => ({
  kind: 'animal', group, svg: `assets/svg/animals/${id}.svg`, img: null,
  hit: { w: 220, h: 200 }, fx: `fx.${id}`, name: `name.${id}`, says: `says.${id}`, ...extra,
});
const food = (id, extra = {}) => ({
  kind: 'food', group: 'food', svg: `assets/svg/food/${id}.svg`, img: null,
  hit: { w: 190, h: 190 }, name: `name.${id}`, ...extra,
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
  horse: animal('horse', 'farm'),
  rooster: animal('rooster', 'farm'),

  lion: animal('lion', 'zoo'),
  elephant: animal('elephant', 'zoo'),
  monkey: animal('monkey', 'zoo'),
  snake: animal('snake', 'zoo'),
  frog: animal('frog', 'zoo'),
  owl: animal('owl', 'zoo'),
  parrot: animal('parrot', 'zoo'),

  car: vehicle('car'),
  train: vehicle('train'),
  firetruck: vehicle('firetruck'),
  airplane: vehicle('airplane'),
  digger: vehicle('digger'),
  tractor: vehicle('tractor'),

  apple: food('apple'),
  banana: food('banana'),
  strawberry: food('strawberry'),
  orange: food('orange'),
  grapes: food('grapes'),
  watermelon: food('watermelon'),
  carrot: food('carrot'),
  cucumber: food('cucumber'),
  tomato: food('tomato'),
  corn: food('corn'),
  bread: food('bread'),
  cheese: food('cheese'),
  egg: food('egg'),
  cookie: food('cookie'),
  icecream: food('icecream'),
  sock: food('sock', { kind: 'silly', name: null }),
  shoe: food('shoe', { kind: 'silly', name: null }),
  toycar: food('toycar', { kind: 'silly', name: null }),
};

export const idsOfKind = (...kinds) => Object.keys(CATALOG).filter((id) => kinds.includes(CATALOG[id].kind));
