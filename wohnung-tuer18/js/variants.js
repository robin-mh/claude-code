// Möbel normalisieren und Varianten auf das Default-Layout anwenden.

const r1 = (v) => Math.round(v * 100) / 100;

export function presetOf(cat, type, presetId) {
  const t = cat.typen[type];
  if (!t) return null;
  return t.presets.find((p) => p.id === presetId) || null;
}

// Rohwerte aus JSON (deutsche Schlüssel) in interne Werte übersetzen.
// cur = bisheriger Zustand (für "aendern").
export function applyRaw(cur, raw, cat) {
  const it = { ...cur };
  if (raw.id !== undefined) it.id = raw.id;
  if (raw.typ !== undefined) it.type = raw.typ;
  if (raw.preset !== undefined) it.preset = raw.preset;
  if (raw.name !== undefined) it.label = raw.name;
  if (raw.annahme !== undefined) it.annahme = raw.annahme;
  if (raw.details !== undefined) it.details = raw.details;
  if (raw.drehung !== undefined) it.rot = norm360(raw.drehung);
  if (raw.rect) {
    const [x1, y1, x2, y2] = raw.rect;
    const ex = Math.abs(x2 - x1), ey = Math.abs(y2 - y1);
    it.x = (x1 + x2) / 2; it.y = (y1 + y2) / 2;
    const q = Math.round((it.rot || 0) / 90) % 2;
    if (q === 1) { it.w = ey; it.d = ex; } else { it.w = ex; it.d = ey; }
  }
  if (raw.x !== undefined) it.x = raw.x;
  if (raw.y !== undefined) it.y = raw.y;
  if (raw.breite !== undefined) it.w = raw.breite;
  if (raw.tiefe !== undefined) it.d = raw.tiefe;
  if (it.w === undefined || it.d === undefined) {
    const p = presetOf(cat, it.type, it.preset) || cat.typen[it.type]?.presets[0];
    if (p) { if (it.w === undefined) it.w = p.breite; if (it.d === undefined) it.d = p.tiefe; }
  }
  return finish(it, cat);
}

export function finish(it, cat) {
  const p = presetOf(cat, it.type, it.preset);
  it.form = p?.form || null;
  it.sitztiefe = p?.sitztiefe;
  it.rot = norm360(it.rot || 0);
  return it;
}

export function norm360(a) {
  a = Number(a) || 0;
  a = ((a % 360) + 360) % 360;
  return Math.round(a * 100) / 100;
}

export function normalize(raw, cat) {
  return applyRaw({ rot: 0 }, raw, cat);
}

// Zurück in das Dateiformat (achsparallel als rect, sonst Mittelpunkt).
export function serialize(it) {
  const o = { id: it.id, typ: it.type };
  if (it.preset) o.preset = it.preset;
  if (it.label) o.name = it.label;
  const q = it.rot / 90;
  if (Math.abs(q - Math.round(q)) < 1e-6) {
    const swap = Math.round(q) % 2 === 1;
    const ex = swap ? it.d : it.w, ey = swap ? it.w : it.d;
    o.rect = [r1(it.x - ex / 2), r1(it.y - ey / 2), r1(it.x + ex / 2), r1(it.y + ey / 2)];
    o.drehung = it.rot;
  } else {
    Object.assign(o, { x: r1(it.x), y: r1(it.y), breite: r1(it.w), tiefe: r1(it.d), drehung: it.rot });
  }
  if (it.annahme) o.annahme = it.annahme;
  if (it.details) o.details = it.details;
  return o;
}

export function defaultSelection(variants) {
  const s = {};
  for (const g of variants.gruppen) s[g.id] = g.optionen[0].id;
  return s;
}

export function optionOf(group, id) {
  return group.optionen.find((o) => o.id === id) || group.optionen[0];
}

// Alle Möbel-IDs, die eine Gruppe in irgendeiner Option berührt.
export function groupIds(group) {
  const ids = new Set();
  for (const o of group.optionen) for (const a of o.aenderungen) ids.add(a.id || a.moebel?.id);
  return ids;
}

// Schlüssel, die eine Option für ein Möbel setzt (intern).
export function keysSetBy(option, id) {
  const keys = new Set();
  for (const a of option.aenderungen) {
    if (a.aktion === 'aendern' && a.id === id) {
      const w = a.werte;
      if (w.rect || w.x !== undefined || w.y !== undefined) { keys.add('x'); keys.add('y'); }
      if (w.rect || w.breite !== undefined) keys.add('w');
      if (w.rect || w.tiefe !== undefined) keys.add('d');
      if (w.drehung !== undefined) keys.add('rot');
      if (w.typ !== undefined) keys.add('type');
      if (w.preset !== undefined) keys.add('preset');
    }
    if (a.aktion === 'hinzufuegen' && a.moebel.id === id) ['x', 'y', 'w', 'd', 'rot', 'type', 'preset'].forEach((k) => keys.add(k));
  }
  return keys;
}

export function materialize(ctx, st) {
  const cat = ctx.catalog;
  const map = new Map();
  for (const raw of st.baseItems || ctx.layout.moebel) {
    const it = normalize(raw, cat);
    map.set(it.id, it);
  }
  for (const g of ctx.variants.gruppen) {
    const opt = optionOf(g, st.sel[g.id]);
    for (const a of opt.aenderungen) {
      if (a.aktion === 'ausblenden') map.delete(a.id);
      else if (a.aktion === 'hinzufuegen') map.set(a.moebel.id, normalize(a.moebel, cat));
      else if (a.aktion === 'aendern' && map.has(a.id)) map.set(a.id, applyRaw(map.get(a.id), a.werte, cat));
    }
  }
  for (const id of st.deleted) map.delete(id);
  for (const [id, ov] of Object.entries(st.overrides)) {
    if (map.has(id)) map.set(id, finish({ ...map.get(id), ...ov }, cat));
  }
  for (const a of st.added) map.set(a.id, finish({ ...a }, cat));
  return [...map.values()];
}
