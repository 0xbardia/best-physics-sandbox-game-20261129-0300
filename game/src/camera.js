// Maps world units to screen pixels: the level view is fitted between the HUD and the toolbar.
export const HUD_TOP = 72, TOOLBAR_H = 128;

export function createCamera() {
  const cam = { scale: 1, ox: 0, oy: 0, view: null, w: 1280, h: 720, shakeX: 0, shakeY: 0 };
  cam.fit = (w, h, view) => {
    cam.w = w; cam.h = h; cam.view = view;
    const vw = view.x1 - view.x0, vh = view.y1 - view.y0, availH = Math.max(200, h - HUD_TOP - TOOLBAR_H);
    cam.scale = Math.min(w / vw, availH / vh);
    cam.ox = (w - vw * cam.scale) / 2 - view.x0 * cam.scale;
    cam.oy = HUD_TOP + (availH - vh * cam.scale) / 2 - view.y0 * cam.scale;
  };
  cam.toWorld = (sx, sy) => [(sx - cam.ox) / cam.scale, (sy - cam.oy) / cam.scale];
  cam.toScreen = (wx, wy) => [wx * cam.scale + cam.ox, wy * cam.scale + cam.oy];
  cam.apply = (ctx) => ctx.setTransform(cam.scale * cam.dpr, 0, 0, cam.scale * cam.dpr, (cam.ox + cam.shakeX) * cam.dpr, (cam.oy + cam.shakeY) * cam.dpr);
  cam.dpr = 1;
  return cam;
}
