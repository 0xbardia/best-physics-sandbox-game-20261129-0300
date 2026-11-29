// Every buildable part and tool: sizes, cost, material, how it links to its neighbours and how strong those links are.
// link: 'weld' joins what it overlaps, 'axle' hinges on whatever its hub sits in, 'none' is a loose load.
export const GRID = 20;

export const PARTS = {
  wood:    { id: 'wood', name: 'Wood Plank', key: '1', cost: 15, shape: 'box', w: 120, h: 20, density: 0.55, material: 'wood', friction: 0.75, restitution: 0.1, tough: 560, hp: 100, link: 'weld', join: true, sF: 20000, sT: 400000, blurb: 'Cheap, light, snaps under load' },
  short:   { id: 'short', name: 'Short Plank', key: '2', cost: 8, shape: 'box', w: 60, h: 20, density: 0.55, material: 'wood', friction: 0.75, restitution: 0.1, tough: 560, hp: 100, link: 'weld', join: true, sF: 20000, sT: 400000, blurb: 'Bracing and struts' },
  steel:   { id: 'steel', name: 'Steel Beam', key: '3', cost: 40, shape: 'box', w: 120, h: 20, density: 1.4, material: 'steel', friction: 0.55, restitution: 0.08, tough: 2600, hp: 400, link: 'weld', join: true, sF: 120000, sT: 1800000, blurb: 'Heavy, strong welds' },
  crate:   { id: 'crate', name: 'Crate', key: '4', cost: 12, shape: 'box', w: 40, h: 40, density: 0.5, material: 'crate', friction: 0.7, restitution: 0.12, tough: 620, hp: 100, link: 'none', join: true, sF: 18000, sT: 110000, blurb: 'Loose load or a body for rockets' },
  ball:    { id: 'ball', name: 'Rubber Ball', key: '5', cost: 10, shape: 'circle', r: 18, density: 1.1, material: 'rubber', friction: 0.5, restitution: 0.6, tough: 1e9, hp: 100, link: 'none', join: false, blurb: 'Bouncy wrecker' },
  wheel:   { id: 'wheel', name: 'Wheel', key: '6', cost: 20, shape: 'circle', r: 24, density: 0.6, material: 'tire', friction: 1.2, restitution: 0.15, tough: 1e9, hp: 100, link: 'axle', join: false, sF: 60000, sT: 1e9, blurb: 'Free-spinning axle wheel' },
  motor:   { id: 'motor', name: 'Motor Wheel', key: '7', cost: 45, shape: 'circle', r: 24, density: 0.7, material: 'tire', friction: 1.3, restitution: 0.15, tough: 1e9, hp: 100, link: 'axle', join: false, sF: 60000, sT: 1e9, motor: 15, motorTorque: 34000, blurb: 'Driven with A / D' },
  bomb:    { id: 'bomb', name: 'TNT', key: '8', cost: 30, shape: 'circle', r: 16, density: 1.0, material: 'tnt', friction: 0.6, restitution: 0.2, tough: 760, hp: 100, link: 'none', join: false, bomb: true, blurb: 'E or click to light' },
  balloon: { id: 'balloon', name: 'Balloon', key: '9', cost: 15, shape: 'circle', r: 24, density: 0.18, material: 'balloon', friction: 0.3, restitution: 0.5, tough: 320, hp: 40, link: 'weld', join: false, lift: 640, linDamp: 0.9, sF: 3500, sT: 1e9, blurb: 'Floats up, pops easily' },
  rocket:  { id: 'rocket', name: 'Rocket', key: '0', cost: 50, shape: 'box', w: 52, h: 20, density: 1.0, material: 'rocket', friction: 0.5, restitution: 0.1, tough: 900, hp: 120, link: 'weld', join: false, thrust: 3400, sF: 28000, sT: 160000, blurb: 'Hold W to burn' },
  anchor:  { id: 'anchor', name: 'Anchor Block', key: '-', cost: 25, shape: 'box', w: 40, h: 40, density: 1, fixed: true, material: 'anchor', friction: 0.7, restitution: 0.05, tough: 1e9, hp: 1e9, link: 'weld', join: true, sF: 80000, sT: 500000, blurb: 'Pinned to the world' },
};
// Level-only pieces: never in the toolbar.
Object.assign(PARTS, {
  terrain: { id: 'terrain', name: 'Rock', shape: 'box', w: 100, h: 100, density: 1, fixed: true, material: 'rock', friction: 0.85, restitution: 0.05, tough: 1e9, hp: 1e9, link: 'weld', join: true, sF: 1e9, sT: 1e9, cost: 0 },
  weight: { id: 'weight', name: 'Heavy Weight', shape: 'box', w: 56, h: 56, density: 1.6, material: 'weight', friction: 0.8, restitution: 0.05, tough: 1e9, hp: 1e9, link: 'none', join: true, sF: 1e9, sT: 1e9, cost: 0 },
  idol: { id: 'idol', name: 'Golden Idol', shape: 'circle', r: 20, density: 0.9, material: 'gold', friction: 0.5, restitution: 0.3, tough: 1e9, hp: 1e9, link: 'none', join: false, cost: 0 },
  cargo: { id: 'cargo', name: 'Cargo', shape: 'box', w: 44, h: 44, density: 0.6, material: 'crate', friction: 0.8, restitution: 0.1, tough: 1e9, hp: 1e9, link: 'none', join: true, sF: 16000, sT: 200000, cost: 0 },
  boulder: { id: 'boulder', name: 'Boulder', shape: 'circle', r: 30, density: 1.0, material: 'rock', friction: 0.8, restitution: 0.12, tough: 1e9, hp: 1e9, link: 'none', join: false, cost: 0 },
  trap: { id: 'trap', name: 'Trapdoor', shape: 'box', w: 100, h: 14, density: 1, fixed: true, material: 'anchor', friction: 0.6, restitution: 0.05, tough: 1e9, hp: 1e9, link: 'none', join: false, cost: 0 },
});
export const PART_ORDER = ['wood', 'short', 'steel', 'crate', 'ball', 'wheel', 'motor', 'bomb', 'balloon', 'rocket', 'anchor'];

export const TOOLS = [
  { id: 'grab', name: 'Move / Grab', key: 'Q', blurb: 'Drag parts to rearrange; grab bodies while running' },
  { id: 'delete', name: 'Delete', key: 'X', blurb: 'Remove a part or link (full refund)' },
  { id: 'hinge', name: 'Hinge Pin', key: 'H', cost: 5, blurb: 'Click a weld to turn it into a free hinge' },
  { id: 'rope', name: 'Rope', key: 'J', cost: 5, blurb: 'Click two points: a taut rope' },
  { id: 'spring', name: 'Spring', key: 'K', cost: 10, blurb: 'Click two points: a bouncy spring' },
];

export const MATERIALS = {
  wood: { spark: '#ffcf80', dust: '#b98a56', debris: ['#a8743c', '#c99358', '#7d5228'] },
  steel: { spark: '#fff2b0', dust: '#9aa4b2', debris: ['#8c97a6', '#bcc6d3', '#5f6a78'] },
  crate: { spark: '#ffd9a0', dust: '#c09a60', debris: ['#c8924a', '#e0b070', '#8a6030'] },
  rubber: { spark: '#ffffff', dust: '#cc5577', debris: ['#e04a6b'] },
  tire: { spark: '#ffffff', dust: '#333333', debris: ['#2c2f36'] },
  tnt: { spark: '#ffb040', dust: '#aa3322', debris: ['#d8342b', '#8e1d18'] },
  balloon: { spark: '#ffffff', dust: '#ffffff', debris: ['#ff5a8a', '#ff9ac0'] },
  rocket: { spark: '#ffe0a0', dust: '#cccccc', debris: ['#dddddd', '#d83b2f'] },
  anchor: { spark: '#fff2b0', dust: '#888888', debris: ['#555d6b'] },
  rock: { spark: '#ffe9b0', dust: '#8a7a68', debris: ['#6a5c50', '#8a7a68'] },
  gold: { spark: '#fff0a0', dust: '#e0b040', debris: ['#f0c040'] },
  weight: { spark: '#fff2b0', dust: '#777', debris: ['#555', '#777'] },
};

export function partDef(part) {
  return PARTS[part.type] || PARTS.crate;
}
