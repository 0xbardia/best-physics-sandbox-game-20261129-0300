// Screenshot scenes behind ?shot=build|motion|collapse|stress. Each plays the real game with a
// reference build (solutions.js) for a fixed number of steps, so a frame is what play looks like.
export const SHOTS = {
  build: { level: 'crossing', ghost: { type: 'short', x: 540, y: 430, rot: -Math.PI / 4 }, steps: 0 },
  motion: { level: 'leap', steps: 44 },
  // An overloaded all-wood deck: the cart snaps the welds, the stress glow is still red.
  collapse: { level: 'crossing', build: [360, 480, 600, 720, 840].map((x) => ['wood', x, 370]), untilBreak: true, extra: 16 },
  result: { level: 'tower', untilResult: true, extra: 4 },
};

export function shotFor(name) { return SHOTS[name] || SHOTS.build; }
