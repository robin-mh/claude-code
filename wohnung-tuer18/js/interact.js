// Ansicht (Zoom, Verschieben), Auswahl, Ziehen, Drehen, Maßband, Tastatur.

export function createInteraction(svg, app) {
  const v = { cx: 600, cy: 300, u: 1 }; // Mitte in cm, u = cm pro Bildschirmpixel
  let W = 800, H = 600;

  function size() {
    const r = svg.getBoundingClientRect();
    W = Math.max(50, r.width); H = Math.max(50, r.height);
  }
  function box() { return [v.cx - (W * v.u) / 2, v.cy - (H * v.u) / 2, W * v.u, H * v.u]; }
  function apply() {
    const b = box();
    svg.setAttribute('viewBox', b.map((n) => +n.toFixed(2)).join(' '));
    svg.style.setProperty('--u', v.u.toFixed(4));
    app.onView(v.u);
  }
  function toWorld(clientX, clientY) {
    const r = svg.getBoundingClientRect(), b = box();
    return [b[0] + (clientX - r.left) * v.u, b[1] + (clientY - r.top) * v.u];
  }
  function fitBox([x, y, w, h], pad = 0.04) {
    size();
    v.u = Math.max(w / W, h / H) * (1 + pad);
    v.cx = x + w / 2; v.cy = y + h / 2;
    apply();
  }
  function zoomAt(f, clientX, clientY) {
    const before = clientX !== undefined ? toWorld(clientX, clientY) : [v.cx, v.cy];
    v.u = Math.min(12, Math.max(0.08, v.u * f));
    if (clientX !== undefined) {
      const after = toWorld(clientX, clientY);
      v.cx += before[0] - after[0]; v.cy += before[1] - after[1];
    }
    apply();
  }

  new ResizeObserver(() => { size(); apply(); }).observe(svg);

  // ---------- Zeiger ----------
  const ptrs = new Map();
  let act = null; // {mode, ...}
  const isInput = (el) => el && (el.closest('input,select,textarea,dialog[open]'));

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button > 1) return;
    svg.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      if (act?.mode === 'drag') app.cancelPreview();
      const [a, b] = [...ptrs.values()];
      act = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), m0: [(a.x + b.x) / 2, (a.y + b.y) / 2], u0: v.u, c0: [v.cx, v.cy] };
      act.w0 = toWorld(...act.m0);
      return;
    }
    if (ptrs.size > 2) return;
    const start = { x: e.clientX, y: e.clientY, moved: false, target: e.target };
    if (app.measuring()) { act = { mode: 'measure', ...start }; return; }
    const g = e.target.closest?.('.it');
    if (g && app.layerOn('moebel')) {
      const id = g.dataset.id;
      app.select(id);
      const it = app.item(id);
      if (it) { act = { mode: 'drag', id, w0: toWorld(e.clientX, e.clientY), ox: it.x, oy: it.y, ...start }; return; }
    }
    act = { mode: 'pan', c0: [v.cx, v.cy], ...start };
  });

  svg.addEventListener('pointermove', (e) => {
    const w = toWorld(e.clientX, e.clientY);
    app.onCursor(w);
    if (app.measuring()) app.measureHover(w);
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act) return;
    if (act.mode === 'pinch' && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      v.u = Math.min(12, Math.max(0.08, (act.u0 * act.d0) / d));
      const m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      v.cx = act.c0[0]; v.cy = act.c0[1];
      const now = toWorld(m[0], m[1]);
      v.cx += act.w0[0] - now[0]; v.cy += act.w0[1] - now[1];
      apply();
      return;
    }
    if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) > 3) act.moved = true;
    if (!act.moved) return;
    if (act.mode === 'pan') {
      v.cx = act.c0[0] - (e.clientX - act.x) * v.u;
      v.cy = act.c0[1] - (e.clientY - act.y) * v.u;
      apply();
    } else if (act.mode === 'drag') {
      const step = e.shiftKey ? 1 : 5;
      const dx = Math.round((w[0] - act.w0[0]) / step) * step;
      const dy = Math.round((w[1] - act.w0[1]) / step) * step;
      app.previewMove(act.id, act.ox + dx, act.oy + dy);
    }
  });

  const end = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (!act) return;
    if (act.mode === 'pinch') { if (ptrs.size === 0) act = null; return; }
    if (act.mode === 'drag') { if (act.moved) app.commitPreview(); }
    else if (act.mode === 'measure' && !act.moved) app.measureClick(toWorld(e.clientX, e.clientY), e.shiftKey);
    else if (act.mode === 'pan' && !act.moved) {
      const room = act.target.closest?.('.room-lbl');
      if (room) app.zoomToRoom(room.dataset.room);
      else app.select(null);
    }
    act = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', (e) => { if (act?.mode === 'drag') app.cancelPreview(); act = null; ptrs.delete(e.pointerId); });

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(Math.exp(dy * 0.0015), e.clientX, e.clientY);
  }, { passive: false });

  // ---------- Tastatur ----------
  window.addEventListener('keydown', (e) => {
    if (isInput(e.target) || document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? app.redo() : app.undo(); return; }
    if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); app.redo(); return; }
    if (mod) return;
    const sel = app.selected();
    if (k === 'Escape') { app.measureCancel(); app.select(null); return; }
    if (k === 'm' || k === 'M') { app.toggleMeasure(); return; }
    if (k === '+' || k === '=') { zoomAt(1 / 1.25); return; }
    if (k === '-') { zoomAt(1.25); return; }
    if (k === '0') { app.fit(); return; }
    if (!sel) return;
    if (k === 'r' || k === 'R') { e.preventDefault(); app.rotateBy(sel, e.shiftKey ? -90 : 90); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); app.remove(sel); }
    else if (k === 'd' || k === 'D') { e.preventDefault(); app.duplicate(sel); }
    else if (k.startsWith('Arrow')) {
      e.preventDefault();
      const s = e.shiftKey ? 1 : 5;
      const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k];
      app.nudge(sel, d[0], d[1]);
    }
  });

  return {
    fitBox,
    zoomAt,
    get u() { return v.u; },
    box,
    apply,
    toWorld,
  };
}
