// Level data: terrain and pre-placed pieces (as blueprint parts), the build zone, budget,
// star thresholds (money spent) and one goal per level. Goals are judged by goals.js.
export const VIEW = { x0: 0, y0: 120, x1: 1400, y1: 640 };
const GROUND = 540;

/** A fixed rock block spanning the rectangle (x0,y0)-(x1,y1). */
const rock = (x0, y0, x1, y1) => ({ type: 'terrain', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, locked: true });

/** A slope whose walkable surface runs from (ax,ay) to (bx,by); the rock hangs below it. */
function slope(ax, ay, bx, by, thick) {
  const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L;
  return { type: 'terrain', x: (ax + bx) / 2 - dy * thick / 2, y: (ay + by) / 2 + dx * thick / 2, w: L, h: thick, ang: Math.atan2(dy, dx), locked: true };
}

/** A self-driving cargo cart standing on a flat top at (x, topY). */
function cart(x, topY, speed) {
  const cy = topY - 35;
  return [
    { type: 'cargo', x, y: cy, w: 90, h: 30, locked: true, tag: 'cargo' },
    { type: 'motor', x: x - 28, y: cy + 8, locked: true, auto: speed },
    { type: 'motor', x: x + 28, y: cy + 8, locked: true, auto: speed },
    { type: 'crate', x, y: cy - 35, free: true },
  ];
}

const ALL_PARTS = ['wood', 'short', 'steel', 'crate', 'ball', 'wheel', 'motor', 'bomb', 'balloon', 'rocket', 'anchor'];

export const LEVELS = [
  {
    id: 'crossing', name: 'First Crossing', short: 'Bridge the canyon',
    goalText: 'Build a bridge so the cargo cart reaches the far cliff.',
    hint: 'Planks weld where they overlap. Triangles are strong. Steel costs more but holds.',
    budget: 260, stars: [110, 170], zone: { x0: 280, y0: 200, x1: 920, y1: 640 }, view: { x0: 40, y0: 200, x1: 1180, y1: 640 },
    allow: ['wood', 'short', 'steel', 'crate', 'anchor'], waterY: 610,
    parts: [rock(0, 360, 320, 760), rock(800, 360, 1400, 760), ...cart(110, 360, 7)],
    goal: { type: 'deliver', x: 1000, limit: 30, label: 'Cargo to the flag' },
  },
  {
    id: 'hills', name: 'Hill Hopper', short: 'Build a car for the hills',
    goalText: 'Build a vehicle and drive it over the hills to the flag. A / D drives motors.',
    hint: 'Wheels hinge on any plank you drop them on. Motor wheels drive with A and D.',
    budget: 320, stars: [150, 220], zone: { x0: 20, y0: 260, x1: 380, y1: 540 },
    allow: ['wood', 'short', 'steel', 'crate', 'wheel', 'motor', 'balloon', 'rocket'],
    parts: [rock(0, GROUND, 1400, 760), slope(400, GROUND, 640, 440, 220), rock(640, 440, 780, GROUND), slope(780, 440, 960, GROUND, 220),
      slope(1000, GROUND, 1060, 520, 120), slope(1140, GROUND, 1280, 490, 200), rock(1280, 490, 1400, GROUND)],
    goal: { type: 'reach', x: 1320, limit: 45, label: 'Reach the flag' },
  },
  {
    id: 'tower', name: 'Tower Down', short: 'Topple with a budget',
    goalText: 'Knock the crate tower down until nothing stands taller than two crates.',
    hint: 'Light TNT with E or click it. Balls and rockets work too. Position beats power.',
    budget: 160, stars: [120, 150], zone: { x0: 20, y0: 160, x1: 830, y1: 540 },
    allow: ['wood', 'short', 'steel', 'crate', 'ball', 'wheel', 'bomb', 'rocket', 'anchor'],
    parts: [rock(0, GROUND, 1400, 760), rock(840, 440, 1100, GROUND),
      ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3, 4, 5].map((r) => ({ type: 'crate', x: 900 + c * 40, y: 420 - r * 40, free: true, tag: 'tower' })))],
    goal: { type: 'topple', downY: 365, x0: 830, x1: 1110, limit: 25, label: 'Topple the tower' },
  },
  {
    id: 'idol', name: 'Idol Launch', short: 'Fling the idol to the ledge',
    goalText: 'Get the golden idol onto the high ledge on the right.',
    hint: 'TNT shoves things away from itself, hard when close. Ramps aim the blast.',
    budget: 150, stars: [60, 100], zone: { x0: 20, y0: 130, x1: 700, y1: 540 },
    allow: ['wood', 'short', 'steel', 'crate', 'ball', 'bomb', 'rocket', 'balloon', 'anchor'],
    parts: [rock(0, GROUND, 1400, 760), rock(150, 460, 190, GROUND), rock(660, 420, 1400, GROUND), rock(1360, 300, 1400, 420), { type: 'idol', x: 170, y: 440, free: true, tag: 'idol' }],
    goal: { type: 'launch', x0: 680, y0: 320, x1: 1390, y1: 420, failY: 700, limit: 20, label: 'Idol on the ledge' },
  },
  {
    id: 'shelter', name: 'Hard Hat', short: 'Survive the rockfall',
    goalText: 'Boulders are coming. Shelter the fragile idol for 10 seconds.',
    hint: 'A roof needs strong walls. Anchor blocks pin parts to the ground.',
    budget: 220, stars: [150, 190], zone: { x0: 440, y0: 240, x1: 960, y1: 540 }, view: { x0: 300, y0: 150, x1: 1100, y1: 640 },
    allow: ['wood', 'short', 'steel', 'crate', 'anchor', 'balloon'],
    parts: [rock(0, GROUND, 1400, 760), { type: 'idol', x: 700, y: 520, free: true, tag: 'idol', hp: 60, tough: 700 }],
    spawns: [
      { t: 1.0, type: 'boulder', x: 700, y: 40, vx: 0, vy: 100 }, { t: 2.6, type: 'boulder', x: 650, y: 40, vx: 40, vy: 100 },
      { t: 4.2, type: 'boulder', x: 750, y: 40, vx: -40, vy: 100 }, { t: 5.8, type: 'boulder', x: 700, y: 40, vx: 0, vy: 100 },
      { t: 7.4, type: 'boulder', x: 720, y: 40, vx: -20, vy: 100 },
    ],    goal: { type: 'survive', time: 10, failY: 700, label: 'Keep the idol safe' },
  },
  {
    id: 'leap', name: 'Rocket Leap', short: 'Cross the gap with thrust',
    goalText: 'Get anything of yours across the gap. Hold W to fire rockets.',
    hint: 'Rockets push where they point. Angle them with R. TNT gives a kick too.',
    budget: 250, stars: [110, 170], zone: { x0: 20, y0: 160, x1: 350, y1: 440 }, view: { x0: 0, y0: 140, x1: 1150, y1: 640 },
    allow: ['wood', 'short', 'steel', 'crate', 'wheel', 'motor', 'bomb', 'balloon', 'rocket', 'anchor'], waterY: 610,
    parts: [rock(0, 440, 360, 760), rock(1000, 440, 1400, 760)],
    goal: { type: 'reach', x: 1060, limit: 30, label: 'Land across the gap' },
  },
];

export const SANDBOX = {
  id: 'sandbox', name: 'Sandbox', short: 'Build anything', sandbox: true,
  goalText: 'Free build. Large budget, no goal. Break things, rebuild, repeat.',
  hint: 'Space runs the simulation. Drag bodies with the mouse while it runs.',
  budget: 6000, stars: [0, 0], zone: { x0: 20, y0: 130, x1: 1380, y1: 540 }, allow: ALL_PARTS,
  parts: [rock(0, GROUND, 1400, 760), slope(900, GROUND, 1100, 460, 220), rock(1100, 460, 1400, GROUND)],
  goal: { type: 'none', label: 'Free play' },
};

export function getLevel(id) { return id === 'sandbox' ? SANDBOX : LEVELS.find((l) => l.id === id) || LEVELS[0]; }
export function nextLevelId(id) { const i = LEVELS.findIndex((l) => l.id === id); return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1].id : null; }

/** Height of the highest axis-aligned rock top at x (where a flag can stand). */
export function surfaceY(level, x) {
  let y = 9999;
  for (const p of level.parts) if (p.type === 'terrain' && !p.ang && x >= p.x - p.w / 2 && x <= p.x + p.w / 2) y = Math.min(y, p.y - p.h / 2);
  return y === 9999 ? 540 : y;
}
