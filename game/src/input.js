// Raw mouse and keyboard events -> a small interface the main loop reads. Nothing here knows the rules.
export function createInput(canvas, handlers) {
  const held = new Set();
  const state = { x: 0, y: 0, down: false };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); state.x = e.clientX - r.left; state.y = e.clientY - r.top; };

  canvas.addEventListener('mousemove', (e) => { pos(e); handlers.move(state.x, state.y); });
  canvas.addEventListener('mousedown', (e) => {
    pos(e); e.preventDefault();
    if (e.button === 0) { state.down = true; handlers.down(state.x, state.y); }
    else if (e.button === 2) handlers.rightClick(state.x, state.y);
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0 && state.down) { state.down = false; handlers.up(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); handlers.wheel(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Tab'].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) { held.add(e.code); handlers.key(e.code, e); } else if (e.code === 'KeyR') handlers.key(e.code, e);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => { held.clear(); if (state.down) { state.down = false; handlers.up(); } });
  return { state, isDown: (code) => held.has(code), held };
}
