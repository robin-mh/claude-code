// Geometrie-Hilfen. Alle Werte in cm, y nach Süden.

export const rad = (d) => (d * Math.PI) / 180;

export function rotate(px, py, deg) {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return [px * c - py * s, px * s + py * c];
}

export function toWorld(it, lx, ly) {
  const [a, b] = rotate(lx, ly, it.rot || 0);
  return [it.x + a, it.y + b];
}

export function toLocal(it, wx, wy) {
  return rotate(wx - it.x, wy - it.y, -(it.rot || 0));
}

export function rectFrom([x1, y1, x2, y2]) {
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
}

// Lokale Umrisse eines Möbels (Liste konvexer Polygone).
export function localShapes(it) {
  const w = it.w, d = it.d;
  if (it.form === 'kreis') {
    const n = 20, rx = w / 2, ry = d / 2, p = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      p.push([Math.cos(a) * rx, Math.sin(a) * ry]);
    }
    return [p];
  }
  if (it.form === 'L') {
    const s = Math.min(it.sitztiefe || 90, d, w);
    return [
      [[-w / 2, d / 2 - s], [w / 2, d / 2 - s], [w / 2, d / 2], [-w / 2, d / 2]],
      [[w / 2 - s, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 - s], [w / 2 - s, d / 2 - s]],
    ];
  }
  return [[[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]];
}

export function worldShapes(it) {
  return localShapes(it).map((p) => p.map(([x, y]) => toWorld(it, x, y)));
}

export function bboxOf(polys) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const p of polys) for (const [x, y] of p) {
    if (x < x1) x1 = x; if (y < y1) y1 = y; if (x > x2) x2 = x; if (y > y2) y2 = y;
  }
  return [x1, y1, x2, y2];
}

export function area(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export function centroid(p) {
  let x = 0, y = 0;
  for (const q of p) { x += q[0]; y += q[1]; }
  return [x / p.length, y / p.length];
}

export function pointInPoly([x, y], p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

export function distSeg([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distToEdges(pt, p) {
  let m = Infinity;
  for (let i = 0; i < p.length; i++) m = Math.min(m, distSeg(pt, p[i], p[(i + 1) % p.length]));
  return m;
}

// Eindringtiefe zweier konvexer Polygone (0 = berühren sich nicht).
export function penetration(A, B) {
  let min = Infinity;
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
      let nx = y1 - y2, ny = x2 - x1;
      const l = Math.hypot(nx, ny);
      if (!l) continue;
      nx /= l; ny /= l;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of A) { const v = x * nx + y * ny; if (v < a0) a0 = v; if (v > a1) a1 = v; }
      for (const [x, y] of B) { const v = x * nx + y * ny; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      const o = Math.min(a1, b1) - Math.max(a0, b0);
      if (o <= 0) return 0;
      if (o < min) min = o;
    }
  }
  return min === Infinity ? 0 : min;
}

export function shapesPenetration(As, Bs) {
  let m = 0;
  for (const a of As) for (const b of Bs) m = Math.max(m, penetration(a, b));
  return m;
}

// Kleinster Abstand zwischen konvexem Polygon und Strecke.
export function polySegDist(poly, a, b) {
  let m = Infinity;
  for (const p of poly) m = Math.min(m, distSeg(p, a, b));
  m = Math.min(m, distToEdges(a, poly), distToEdges(b, poly));
  return m;
}

// Punkte entlang der Kanten, um 1 cm nach innen gerückt.
export function samplePoly(p, step = 10) {
  const c = centroid(p), out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      let x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      const dx = c[0] - x, dy = c[1] - y, dl = Math.hypot(dx, dy) || 1;
      out.push([x + (dx / dl), y + (dy / dl)]);
    }
  }
  return out;
}

// Breite eines Polygons entlang einer Linie (achse 'x': waagrechte Linie y = v).
export function spanAt(poly, achse, v) {
  const hits = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const [ac, bc, ao, bo] = achse === 'x' ? [a[1], b[1], a[0], b[0]] : [a[0], b[0], a[1], b[1]];
    if ((ac <= v && bc > v) || (bc <= v && ac > v)) hits.push(ao + ((v - ac) / (bc - ac)) * (bo - ao));
  }
  if (hits.length < 2) return null;
  return [Math.min(...hits), Math.max(...hits)];
}

// Viertelkreis (Türschwenkbereich) als Polygon.
export function sector(h, a0, a1, r, n = 12) {
  const p = [h];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.push([h[0] + Math.cos(a) * r, h[1] + Math.sin(a) * r]);
  }
  return p;
}

export const fmt = (n, dec = 1) =>
  Number(n).toLocaleString('de-AT', { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: false });
