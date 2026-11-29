// Small math helpers shared by the physics and the renderer.
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const dot = (ax, ay, bx, by) => ax * bx + ay * by;
export const cross = (ax, ay, bx, by) => ax * by - ay * bx;
export const rotX = (x, y, c, s) => x * c - y * s;
export const rotY = (x, y, c, s) => x * s + y * c;
export const snap = (v, g) => Math.round(v / g) * g;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

/** Stress ramp: calm green, amber, hot red. t in 0..1. */
export function stressColor(t) {
  t = clamp(t, 0, 1);
  const stops = [[70, 220, 120], [240, 220, 70], [255, 130, 50], [255, 40, 50]];
  const f = t * 3, i = Math.min(2, Math.floor(f)), u = f - i;
  const a = stops[i], b = stops[i + 1];
  return `rgb(${Math.round(lerp(a[0], b[0], u))},${Math.round(lerp(a[1], b[1], u))},${Math.round(lerp(a[2], b[2], u))})`;
}

/** World point -> a body-like thing's local frame ({x, y, ang}). */
export function worldToLocalPoint(o, wx, wy) {
  const c = Math.cos(o.ang || 0), s = Math.sin(o.ang || 0), dx = wx - o.x, dy = wy - o.y;
  return [dx * c + dy * s, -dx * s + dy * c];
}
