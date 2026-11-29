// Seeded random numbers (mulberry32) so staged screenshot scenes are identical every run.
export function createRng(seed = 1) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  next.sign = () => (next() < 0.5 ? -1 : 1);
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  return next;
}
