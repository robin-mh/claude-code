// Prüfungen: Kollisionen, Türschwenkbereiche, Haustechnik, Abstände, Laufwege.
import {
  rectFrom, worldShapes, bboxOf, shapesPenetration, penetration, pointInPoly, distToEdges,
  samplePoly, polySegDist, sector, fmt,
} from './geom.js';

// ---------- Geometrie der Wohnung, einmal berechnet ----------

export function facade(apt) {
  const [x0, y0] = apt.fassadeOst.von, [x1, y1] = apt.fassadeOst.bis;
  const L = Math.hypot(x1 - x0, y1 - y0);
  const dir = [(x1 - x0) / L, (y1 - y0) / L];
  const n = [dir[1], -dir[0]]; // zeigt nach außen (Osten)
  const xAt = (y) => x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
  return { dir, n, xAt, angle: (Math.atan2(dir[1], dir[0]) * 180) / Math.PI };
}

export function doorGeom(t) {
  const r = t.bis - t.von;
  let hinge, latch, open, opening;
  if (t.lage === 'horizontal') {
    const face = t.oeffnetNach === 'nord' ? t.wand[0] : t.wand[1];
    const dy = t.oeffnetNach === 'nord' ? -1 : 1;
    const hx = t.band === 'ost' ? t.bis : t.von, lx = t.band === 'ost' ? t.von : t.bis;
    hinge = [hx, face]; latch = [lx, face]; open = [hx, face + dy * r];
    opening = [t.von, t.wand[0], t.bis, t.wand[1]];
  } else {
    const face = t.oeffnetNach === 'ost' ? t.wand[1] : t.wand[0];
    const dx = t.oeffnetNach === 'ost' ? 1 : -1;
    const hy = t.band === 'sued' ? t.bis : t.von, ly = t.band === 'sued' ? t.von : t.bis;
    hinge = [face, hy]; latch = [face, ly]; open = [face + dx * r, hy];
    opening = [t.wand[0], t.von, t.wand[1], t.bis];
  }
  if (t.art === 'vorhang') return { r, opening, vorhang: true };
  const a0 = Math.atan2(latch[1] - hinge[1], latch[0] - hinge[0]);
  let a1 = Math.atan2(open[1] - hinge[1], open[0] - hinge[0]);
  if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
  if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
  const dirOpen = [(open[0] - hinge[0]) / r, (open[1] - hinge[1]) / r];
  return { r, hinge, latch, open, opening, a0, a1, dirOpen, sector: sector(hinge, a0, a1, r) };
}

export function buildGeometry(apt) {
  const fac = facade(apt);
  const floors = apt.raeume.map((r) => ({ id: r.id, poly: r.kontur, aussen: !!r.aussen }));
  const obstacles = [];
  for (const f of apt.ausstattung) obstacles.push({ id: f.id, name: f.name, poly: rectFrom(f.rect) });
  for (const h of apt.haustechnik) if (h.hindernis) obstacles.push({ id: h.id, name: h.name, poly: rectFrom(h.rect) });
  const keepouts = [];
  for (const h of apt.haustechnik) if (h.sperrzone) {
    const z = h.sperrzone;
    keepouts.push({ id: h.id, name: h.name, poly: z.kontur || rectFrom(z.rect), stufe: z.stufe, text: z.text });
  }
  const doors = apt.tueren.map((t) => ({ t, g: doorGeom(t) }));
  const ext = apt.aussenwandInnen.map((s) => ({ name: s.name, a: s.von, b: s.bis }));
  return { fac, floors, obstacles, keepouts, doors, ext };
}

// ---------- Prüfungen ----------

const LEVEL = { fehler: 3, warnung: 2, hinweis: 1 };

export function runChecks(ctx, items) {
  const geo = ctx.geo, cat = ctx.catalog;
  const list = [], byId = new Map(), hits = new Map(), measures = [];
  const name = (it) => it.label || cat.typen[it.type]?.name || it.id;
  const add = (level, msg, ids = [], targets = []) => {
    list.push({ level, msg, ids, targets });
    for (const id of ids) {
      const cur = byId.get(id);
      if (!cur || LEVEL[level] > LEVEL[cur]) byId.set(id, level);
    }
    for (const t of targets) if (!hits.has(t) || LEVEL[level] > LEVEL[hits.get(t)]) hits.set(t, level);
  };

  const info = items.map((it) => {
    const T = cat.typen[it.type] || {};
    const shapes = worldShapes(it);
    return {
      it, T, shapes, bb: bboxOf(shapes),
      flat: !!T.flach, over: !!T.ueberKopf, zone: T.zone || null,
      solid: !T.flach && !T.ueberKopf && !T.zone,
    };
  });

  const inFloor = (pt) => geo.floors.some((f) => pointInPoly(pt, f.poly) || distToEdges(pt, f.poly) < 0.6);
  const bbOverlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const TOL = 0.5;

  // 1. Überlappung Möbel untereinander
  for (let i = 0; i < info.length; i++) {
    const A = info[i];
    if (!A.solid) continue;
    for (let j = i + 1; j < info.length; j++) {
      const B = info[j];
      if (!B.solid || !bbOverlap(A.bb, B.bb)) continue;
      if ((A.T.unterschiebbar && B.T.tisch) || (B.T.unterschiebbar && A.T.tisch)) continue;
      const p = shapesPenetration(A.shapes, B.shapes);
      if (p > TOL) add('fehler', `${name(A.it)} überlappt ${name(B.it)} (${fmt(p)} cm)`, [A.it.id, B.it.id]);
    }
  }

  for (const A of info) {
    if (A.zone) continue;
    // 2. Ragt in eine Wand
    let out = false;
    for (const s of A.shapes) { for (const pt of samplePoly(s, 8)) { if (!inFloor(pt)) { out = true; break; } } if (out) break; }
    if (out) add('fehler', `${name(A.it)} ragt in eine Wand oder steht außerhalb`, [A.it.id]);
    if (!A.solid) continue;
    // 3. Feste Ausstattung
    for (const o of geo.obstacles) {
      if (shapesPenetration(A.shapes, [o.poly]) > TOL) add('fehler', `${name(A.it)} kollidiert mit ${o.name}`, [A.it.id]);
    }
    // 4. Türschwenkbereiche
    for (const { t, g } of geo.doors) {
      if (g.vorhang) continue;
      if (shapesPenetration(A.shapes, [g.sector]) > TOL) add('fehler', `${name(A.it)} steht im Schwenkbereich der Tür ${t.name}`, [A.it.id], ['door:' + t.id]);
    }
    // 5. Haustechnik-Sperrzonen
    for (const k of geo.keepouts) {
      if (shapesPenetration(A.shapes, [k.poly]) > TOL) add(k.stufe, `${name(A.it)}: ${k.text} (${k.name})`, [A.it.id], ['keep:' + k.id]);
    }
    // 6. Schrank/Regal an Außenwand
    if (A.T.wandabstand) {
      for (const e of geo.ext) {
        let m = Infinity;
        for (const s of A.shapes) m = Math.min(m, polySegDist(s, e.a, e.b));
        if (m < 9.5) add('warnung', `${name(A.it)} an der ${e.name}: ${fmt(m)} cm Abstand, mind. 10 cm (Schimmelgefahr)`, [A.it.id]);
      }
    }
  }

  // 7. Zonen: Laufwege und Freiräume
  for (const Z of info) {
    if (!Z.zone || Z.zone === 'bereich') continue;
    if (Z.zone === 'laufweg') {
      const b = Math.min(Z.it.w, Z.it.d);
      if (b < 79.95) add('fehler', `${name(Z.it)}: nur ${fmt(b)} cm breit, mind. 80 cm`, [Z.it.id]);
    }
    for (const A of info) {
      if (!A.solid || !bbOverlap(A.bb, Z.bb)) continue;
      if (shapesPenetration(A.shapes, Z.shapes) > TOL) {
        add('fehler', `${name(A.it)} steht in „${name(Z.it)}“`, [A.it.id, Z.it.id]);
      }
    }
    for (const o of geo.obstacles) {
      if (shapesPenetration(Z.shapes, [o.poly]) > TOL) add('fehler', `${o.name} liegt in „${name(Z.it)}“`, [Z.it.id]);
    }
  }

  // 8. Durchgang nördlich vom Werktisch (mind. 100 cm)
  const wt = info.find((x) => x.it.id === 'werktisch');
  if (wt) {
    const [x1, y1, x2] = wt.bb, cx = (x1 + x2) / 2;
    let top = y1;
    while (top > y1 - 600 && inFloor([cx, top - 1])) top -= 1;
    let edge = top, by = null;
    for (const A of info) {
      if (A === wt || !A.solid) continue;
      if (A.bb[0] < x2 - 1 && A.bb[2] > x1 + 1 && A.bb[3] <= y1 + 0.5 && A.bb[3] > edge) { edge = A.bb[3]; by = A; }
    }
    for (const o of geo.obstacles) {
      const b = bboxOf([o.poly]);
      if (b[0] < x2 - 1 && b[2] > x1 + 1 && b[3] <= y1 + 0.5 && b[3] > edge) { edge = b[3]; by = { it: { label: o.name } }; }
    }
    const gap = y1 - edge;
    const ok = gap >= 99.95;
    measures.push({ kind: 'durchgang', from: [cx, y1], to: [cx, edge], value: gap, ok, label: `Durchgang ${fmt(gap)} cm` });
    if (!ok) add('fehler', `Durchgang nördlich vom Werktisch nur ${fmt(gap)} cm, mind. 100 cm${by ? ' (bis ' + name(by.it) + ')' : ''}`, [wt.it.id, ...(by?.it?.id ? [by.it.id] : [])]);
  }

  // 9. Türen untereinander und Restbreite bei offener Tür
  const sw = geo.doors.filter((d) => !d.g.vorhang);
  for (let i = 0; i < sw.length; i++) for (let j = i + 1; j < sw.length; j++) {
    if (penetration(sw[i].g.sector, sw[j].g.sector) > 1) {
      add('hinweis', `Türen ${sw[i].t.name} und ${sw[j].t.name} schwenken in denselben Bereich`, [], ['door:' + sw[i].t.id, 'door:' + sw[j].t.id]);
    }
  }
  for (const { t, g } of sw) {
    if (!t.restbreitePruefen) continue;
    const mid = [(g.latch[0] + g.hinge[0]) / 2, (g.latch[1] + g.hinge[1]) / 2];
    let p = [mid[0] + g.dirOpen[0] * g.r, mid[1] + g.dirOpen[1] * g.r];
    const start = p.slice();
    const blocked = (q) => !geo.floors.some((f) => pointInPoly(q, f.poly)) || info.some((A) => A.solid && A.shapes.some((s) => pointInPoly(q, s)));
    let n = 0;
    while (n < 400 && !blocked([p[0] + g.dirOpen[0] * 0.5, p[1] + g.dirOpen[1] * 0.5])) {
      p = [p[0] + g.dirOpen[0] * 0.5, p[1] + g.dirOpen[1] * 0.5]; n++;
    }
    const rest = n * 0.5;
    measures.push({ kind: 'rest', from: start, to: p, value: rest, ok: rest >= 80, label: `Rest ${fmt(rest)} cm` });
    add(rest < 80 ? 'warnung' : 'hinweis', `Tür ${t.name} offen: Restbreite davor ${fmt(rest)} cm`, [], ['door:' + t.id]);
  }

  list.sort((a, b) => LEVEL[b.level] - LEVEL[a.level]);
  return { list, byId, hits, measures };
}
