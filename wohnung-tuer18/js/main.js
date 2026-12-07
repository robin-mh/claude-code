// Laden der Daten, Zustand, Verlauf, Seitenpanel.
import { buildGeometry, runChecks } from './checks.js';
import { runTests, logTests } from './tests.js';
import { renderStatic, renderDims, renderItems, renderMeasure, esc } from './render.js';
import { createInteraction } from './interact.js';
import {
  materialize, defaultSelection, optionOf, groupIds, keysSetBy, presetOf, serialize, normalize, norm360,
} from './variants.js';
import { worldShapes, bboxOf, rotate, fmt } from './geom.js';
import { dialog, toast, offerText, exportSvg, exportPng, pickFile, today, framed, svgString } from './io.js';

const $ = (s) => document.querySelector(s);
const STORE = 'wohnung-tuer18:v1';
const STORE_VIEW = 'wohnung-tuer18:ansicht';
const LAYERS = [
  ['moebel', 'Möbel'], ['swing', 'Türschwenkbereiche'], ['technik', 'Haustechnik'],
  ['masse', 'Maßketten'], ['laufwege', 'Laufwege, Zonen'], ['namen', 'Raumnamen'],
];
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };

let ctx, st, items = [], checks = { list: [], byId: new Map(), hits: new Map(), measures: [] };
let selId = null, preview = null, view, tests = [];
const hist = { past: [], future: [] };
const meas = { on: false, a: null, b: null, hover: null };
let layers = Object.fromEntries(LAYERS.map(([k]) => [k, true]));
const svg = $('#plan');

// ---------- Laden ----------

async function load() {
  const names = ['apartment', 'furniture-catalog', 'layout-default', 'variants'];
  try {
    const data = await Promise.all(names.map((n) => fetch(`data/${n}.json`, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`data/${n}.json: HTTP ${r.status}`);
      return r.json();
    })));
    const [apt, catalog, layout, variants] = data;
    ctx = { apt, catalog, layout, variants };
  } catch (e) {
    const l = $('#loading');
    l.classList.add('err');
    l.innerHTML = `<div><b>Die Daten konnten nicht geladen werden.</b><br>Bitte über einen lokalen Server öffnen: <code>python3 -m http.server</code> im Ordner <code>wohnung-tuer18</code>, dann <code>http://localhost:8000</code>.<br><small>${esc(e.message)}</small></div>`;
    return;
  }
  ctx.geo = buildGeometry(ctx.apt);
  tests = runTests(ctx.apt, ctx.geo);
  logTests(tests);

  st = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && saved.v === 1) st = sanitize(saved.st);
    const sv = JSON.parse(localStorage.getItem(STORE_VIEW) || 'null');
    if (sv?.layers) layers = { ...layers, ...sv.layers };
  } catch { /* kein Speicher verfügbar */ }

  renderStatic(svg, ctx);
  view = createInteraction(svg, app);
  buildStaticUi();
  $('#loading').remove();
  app.fit();
  refresh();
}

function fresh() {
  return { sel: defaultSelection(ctx.variants), overrides: {}, added: [], deleted: [], baseItems: null };
}

function sanitize(s) {
  const f = fresh();
  if (!s || typeof s !== 'object') return f;
  const out = {
    sel: { ...f.sel, ...(s.sel || {}) },
    overrides: s.overrides && typeof s.overrides === 'object' ? s.overrides : {},
    added: Array.isArray(s.added) ? s.added.filter((a) => a && a.id && a.type) : [],
    deleted: Array.isArray(s.deleted) ? s.deleted.filter((x) => typeof x === 'string') : [],
    baseItems: Array.isArray(s.baseItems) ? s.baseItems : null,
  };
  for (const g of ctx.variants.gruppen) if (!g.optionen.some((o) => o.id === out.sel[g.id])) out.sel[g.id] = g.optionen[0].id;
  return out;
}

function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ v: 1, st })); } catch { /* ohne Speicher weiter */ }
}
function saveView() {
  try { localStorage.setItem(STORE_VIEW, JSON.stringify({ layers })); } catch { /* egal */ }
}

// ---------- Zustand und Verlauf ----------

function commit(fn) {
  hist.past.push(JSON.stringify(st));
  if (hist.past.length > 100) hist.past.shift();
  hist.future = [];
  fn();
  preview = null;
  save();
  refresh();
}

function setProps(id, props) {
  const a = st.added.find((x) => x.id === id);
  if (a) Object.assign(a, props);
  else st.overrides[id] = { ...(st.overrides[id] || {}), ...props };
}

function refresh() {
  items = materialize(ctx, st);
  if (preview) {
    const it = items.find((i) => i.id === preview.id);
    if (it) { it.x = preview.x; it.y = preview.y; }
  }
  if (selId && !items.some((i) => i.id === selId)) selId = null;
  checks = runChecks(ctx, items);
  draw();
  if (!preview) { renderPanel(); renderVariants(); renderChecks(); }
  else renderPanelLive();
  $('#b-undo').disabled = !hist.past.length;
  $('#b-redo').disabled = !hist.future.length;
}

function draw() {
  if (!view) return;
  renderItems(svg, ctx, items, checks, selId, view.u);
  renderMeasure(svg, meas, view.u);
}

// ---------- App-Schnittstelle für interact.js ----------

const app = {
  onView(u) {
    if (!ctx) return;
    if (printing) return;
    svg.classList.toggle('far', u > 2.2);
    renderDims(svg, ctx, u, tests);
    draw();
    $('#hud-scale').textContent = `Bildschirm ≈ 1:${Math.round(u * 37.8)}`;
  },
  onCursor([x, y]) { $('#hud-pos').textContent = `x ${fmt(Math.round(x))} · y ${fmt(Math.round(y))} cm`; },
  layerOn: (k) => layers[k],
  item: (id) => items.find((i) => i.id === id),
  selected: () => selId,
  select(id) {
    if (selId === id) return;
    selId = id;
    draw(); renderPanel();
  },
  previewMove(id, x, y) { preview = { id, x, y }; refresh(); },
  cancelPreview() { preview = null; refresh(); },
  commitPreview() {
    if (!preview) return;
    const { id, x, y } = preview;
    commit(() => setProps(id, { x, y }));
  },
  nudge(id, dx, dy) { const it = app.item(id); if (it) commit(() => setProps(id, { x: it.x + dx, y: it.y + dy })); },
  rotateBy(id, deg) { const it = app.item(id); if (it) commit(() => setProps(id, { rot: norm360(it.rot + deg) })); },
  remove(id) {
    commit(() => {
      const i = st.added.findIndex((a) => a.id === id);
      if (i >= 0) st.added.splice(i, 1);
      else { st.deleted.push(id); delete st.overrides[id]; }
    });
    selId = null; renderPanel();
    toast('Gelöscht (Rückgängig mit Strg+Z)');
  },
  duplicate(id) {
    const it = app.item(id);
    if (!it) return;
    const nid = uid(it.type);
    commit(() => st.added.push({ ...it, id: nid, x: it.x + 20, y: it.y + 20 }));
    selId = nid; refresh();
  },
  undo() {
    if (!hist.past.length) return;
    hist.future.push(JSON.stringify(st));
    st = JSON.parse(hist.past.pop());
    preview = null; save(); refresh();
  },
  redo() {
    if (!hist.future.length) return;
    hist.past.push(JSON.stringify(st));
    st = JSON.parse(hist.future.pop());
    preview = null; save(); refresh();
  },
  fit() { view.fitBox(ctx.apt.meta.ansicht, 0.01); },
  zoomToRoom(id) {
    const r = ctx.apt.raeume.find((x) => x.id === id);
    if (!r) return;
    const [x1, y1, x2, y2] = bboxOf([r.kontur]);
    view.fitBox([x1 - 40, y1 - 40, x2 - x1 + 80, y2 - y1 + 80]);
  },
  measuring: () => meas.on,
  toggleMeasure() {
    meas.on = !meas.on;
    if (!meas.on) { meas.a = meas.b = meas.hover = null; }
    $('#b-measure').setAttribute('aria-pressed', String(meas.on));
    svg.style.cursor = meas.on ? 'crosshair' : '';
    $('#hud-meas').hidden = !meas.on;
    $('#hud-meas').textContent = 'Maßband: ersten Punkt anklicken';
    renderMeasure(svg, meas, view.u);
  },
  measureClick(pt) {
    pt = [Math.round(pt[0]), Math.round(pt[1])];
    if (!meas.a || meas.b) { meas.a = pt; meas.b = null; $('#hud-meas').textContent = 'Maßband: zweiten Punkt anklicken'; }
    else {
      meas.b = pt;
      $('#hud-meas').textContent = `Maßband: ${fmt(Math.hypot(pt[0] - meas.a[0], pt[1] - meas.a[1]))} cm`;
    }
    renderMeasure(svg, meas, view.u);
  },
  measureHover(pt) {
    if (meas.a && !meas.b) {
      meas.hover = [Math.round(pt[0]), Math.round(pt[1])];
      renderMeasure(svg, meas, view.u);
    }
  },
  measureCancel() { if (meas.on) app.toggleMeasure(); },
};

function uid(type) {
  let i = 1;
  const ids = new Set(items.map((x) => x.id).concat(st.added.map((a) => a.id)));
  while (ids.has(`${type}-${i}`)) i++;
  return `${type}-${i}`;
}

// ---------- Seitenpanel: Auswahl ----------

function issuesFor(id) {
  return checks.list.filter((c) => c.ids.includes(id));
}

function renderPanel() {
  const it = items.find((i) => i.id === selId);
  $('#sel-empty').hidden = !!it;
  $('#sel-form').hidden = !it;
  if (!it) return;
  const T = ctx.catalog.typen[it.type] || { name: it.type, presets: [] };
  $('#s-name').value = it.label || '';
  $('#s-name').placeholder = T.name;
  $('#s-type').textContent = `${T.name} · ${ctx.catalog.kategorien[T.kategorie]?.name || ''}`;
  const ps = $('#s-preset');
  ps.innerHTML = T.presets.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${T.laengeFrei ? '' : ` (${fmt(p.breite)} × ${fmt(p.tiefe)})`}</option>`).join('')
    + (presetOf(ctx.catalog, it.type, it.preset) ? '' : '<option value="">eigene Größe</option>');
  ps.value = presetOf(ctx.catalog, it.type, it.preset) ? it.preset : '';
  renderPanelLive();
  const notes = [];
  if (T.annahme) notes.push('Annahme: Maße noch nicht bekannt, Preset.');
  if (it.annahme) notes.push(it.annahme);
  if (T.laengeFrei) notes.push('Länge frei wählbar, Preset legt die Tiefe fest.');
  if (T.ueberKopf) notes.push('Hängt oben (Decke/Wand), wird bei Kollisionen nicht geprüft.');
  $('#s-note').hidden = !notes.length;
  $('#s-note').textContent = notes.join(' ');
  const iss = issuesFor(it.id);
  $('#s-issues').innerHTML = iss.map((c) => `<li class="${c.level}">${esc(c.msg)}</li>`).join('');
}

function renderPanelLive() {
  const it = items.find((i) => i.id === selId);
  if (!it || $('#sel-form').hidden) return;
  const set = (id, v) => { const el = $(id); if (document.activeElement !== el) el.value = fmt(v, 2).replace(/\s/g, ''); };
  set('#s-w', it.w); set('#s-d', it.d); set('#s-x', it.x); set('#s-y', it.y); set('#s-rot', it.rot);
  const bb = bboxOf(worldShapes(it));
  $('#s-bb').textContent = `x ${fmt(bb[0])}–${fmt(bb[2])}, y ${fmt(bb[1])}–${fmt(bb[3])}`;
}

// Preset wechseln: Rückseite bleibt an ihrem Platz.
function applyPreset(id, presetId) {
  const it = app.item(id);
  const T = ctx.catalog.typen[it?.type];
  const p = T?.presets.find((x) => x.id === presetId);
  if (!it || !p) return;
  const w = T.laengeFrei ? it.w : p.breite, d = p.tiefe;
  const [bx, by] = rotate(0, it.d / 2, it.rot);
  const [nx, ny] = rotate(0, d / 2, it.rot);
  commit(() => setProps(id, { preset: p.id, w, d, x: it.x + bx - nx, y: it.y + by - ny }));
}

function bindPanel() {
  const field = (sel, key, conv = (v) => v) => $(sel).addEventListener('change', (e) => {
    const it = app.item(selId); if (!it) return;
    const n = num(e.target.value);
    if (n === null) { renderPanelLive(); return; }
    const v = conv(n, it);
    if (v === null) { renderPanelLive(); return; }
    commit(() => setProps(selId, typeof v === 'object' ? v : { [key]: v }));
  });
  field('#s-w', 'w', (n) => (n >= 1 ? { w: n, preset: keepPreset('w', n) } : null));
  field('#s-d', 'd', (n) => (n >= 1 ? { d: n, preset: keepPreset('d', n) } : null));
  field('#s-x', 'x');
  field('#s-y', 'y');
  field('#s-rot', 'rot', (n) => norm360(n));
  $('#s-name').addEventListener('change', (e) => commit(() => setProps(selId, { label: e.target.value.trim() || undefined })));
  $('#s-preset').addEventListener('change', (e) => { if (e.target.value) applyPreset(selId, e.target.value); });
  $('#s-rr').addEventListener('click', () => selId && app.rotateBy(selId, 90));
  $('#s-rl').addEventListener('click', () => selId && app.rotateBy(selId, -90));
  $('#s-dup').addEventListener('click', () => selId && app.duplicate(selId));
  $('#s-del').addEventListener('click', () => selId && app.remove(selId));
  $('#sel-form').addEventListener('submit', (e) => e.preventDefault());
}

// Eigene Breite/Tiefe: Preset nur behalten, wenn es noch passt.
function keepPreset(key, n) {
  const it = app.item(selId);
  const T = ctx.catalog.typen[it.type];
  const p = presetOf(ctx.catalog, it.type, it.preset);
  if (!p) return it.preset;
  if (key === 'w' && T.laengeFrei) return it.preset;
  const w = key === 'w' ? n : it.w, d = key === 'd' ? n : it.d;
  return p.breite === w && p.tiefe === d ? it.preset : '';
}

// ---------- Varianten ----------

function switchVariant(g, optId) {
  if (st.sel[g.id] === optId) return;
  const next = optionOf(g, optId);
  commit(() => {
    st.sel[g.id] = optId;
    for (const id of groupIds(g)) {
      st.deleted = st.deleted.filter((x) => x !== id);
      const ov = st.overrides[id];
      if (!ov) continue;
      const drop = new Set(['x', 'y', 'rot', ...keysSetBy(next, id)]);
      for (const k of drop) delete ov[k];
      if (!Object.keys(ov).length) delete st.overrides[id];
    }
  });
}

function renderVariants() {
  const box = $('#variants');
  let h = '';
  for (const g of ctx.variants.gruppen) {
    const cur = optionOf(g, st.sel[g.id]);
    h += `<div class="vgroup"><h3>${esc(g.name)}</h3><div class="seg" role="group" aria-label="${esc(g.name)}">`;
    for (const o of g.optionen) h += `<button type="button" data-g="${esc(g.id)}" data-o="${esc(o.id)}" aria-pressed="${o.id === cur.id}">${esc(o.name)}</button>`;
    h += `</div><p class="vdesc">${esc(cur.beschreibung)}</p>`;
    if (g.id === 'sitzgruppe') h += quickPresets();
    h += '</div>';
  }
  box.innerHTML = h;
}

function quickPresets() {
  const rows = [['sofa', 'Sofa'], ['sessel-1', 'Sessel 1'], ['sessel-2', 'Sessel 2'], ['sofatisch', 'Sofatisch']];
  let h = '<div class="quick">';
  for (const [id, lab] of rows) {
    const it = items.find((i) => i.id === id);
    if (!it) continue;
    const T = ctx.catalog.typen[it.type];
    h += `<div class="row"><label for="q-${id}">${lab}</label><select id="q-${id}" data-q="${id}">`
      + T.presets.map((p) => `<option value="${esc(p.id)}"${p.id === it.preset ? ' selected' : ''}>${esc(p.name)} (${fmt(p.breite)} × ${fmt(p.tiefe)})</option>`).join('')
      + (presetOf(ctx.catalog, it.type, it.preset) ? '' : '<option value="" selected>eigene Größe</option>')
      + '</select></div>';
  }
  return h + '</div>';
}

// ---------- Prüfungen ----------

function renderChecks() {
  const L = checks.list;
  const nErr = L.filter((c) => c.level === 'fehler').length, nWarn = L.filter((c) => c.level === 'warnung').length;
  const pill = $('#chk-sum');
  pill.className = 'pill ' + (nErr ? 'bad' : nWarn ? 'warn' : 'ok');
  pill.textContent = nErr ? `${nErr} Fehler` + (nWarn ? `, ${nWarn} Warnungen` : '') : nWarn ? `${nWarn} Warnungen` : 'alles frei';
  $('#checks').innerHTML = L.length
    ? L.map((c, i) => `<li class="${c.level}" data-i="${i}" tabindex="0">${esc(c.msg)}</li>`).join('')
    : '<li class="ok">Keine Kollisionen, alle Abstände eingehalten.</li>';
}

// ---------- Statische Teile der Oberfläche ----------

function buildStaticUi() {
  // Ebenen
  $('#layers').innerHTML = LAYERS.map(([k, l]) => `<label><input type="checkbox" data-layer="${k}"${layers[k] ? ' checked' : ''}> ${l}</label>`).join('');
  const applyLayers = () => { for (const [k] of LAYERS) svg.classList.toggle('hide-' + k, !layers[k]); };
  applyLayers();
  $('#layers').addEventListener('change', (e) => {
    const k = e.target.dataset.layer; if (!k) return;
    layers[k] = e.target.checked; applyLayers(); saveView();
    if (k === 'moebel' && !layers[k]) app.select(null);
  });
  // Räume
  $('#rooms').innerHTML = '<button type="button" data-room="">Ganze Wohnung</button>'
    + ctx.apt.raeume.map((r) => `<button type="button" data-room="${esc(r.id)}">${esc(r.name)}</button>`).join('');
  $('#rooms').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    b.dataset.room ? app.zoomToRoom(b.dataset.room) : app.fit();
  });
  // Varianten
  $('#variants').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-g]'); if (!b) return;
    switchVariant(ctx.variants.gruppen.find((g) => g.id === b.dataset.g), b.dataset.o);
  });
  $('#variants').addEventListener('change', (e) => {
    const id = e.target.dataset.q; if (id && e.target.value) applyPreset(id, e.target.value);
  });
  // Prüfungen
  const pick = (e) => {
    const li = e.target.closest('li[data-i]'); if (!li) return;
    const c = checks.list[+li.dataset.i];
    if (c?.ids[0]) {
      const it = app.item(c.ids[0]);
      if (it && !layers.moebel) { layers.moebel = true; svg.classList.remove('hide-moebel'); $('[data-layer=moebel]').checked = true; }
      app.select(c.ids[0]);
      if (it) { const bb = bboxOf(worldShapes(it)); const pad = 120; view.fitBox([bb[0] - pad, bb[1] - pad, bb[2] - bb[0] + 2 * pad, bb[3] - bb[1] + 2 * pad]); }
    }
  };
  $('#checks').addEventListener('click', pick);
  $('#checks').addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(e); });
  // Katalog
  const types = Object.entries(ctx.catalog.typen).filter(([, t]) => !t.zone);
  const byCat = {};
  for (const [id, t] of types) (byCat[t.kategorie] ||= []).push([id, t]);
  $('#a-type').innerHTML = Object.entries(byCat).map(([k, arr]) => `<optgroup label="${esc(ctx.catalog.kategorien[k]?.name || k)}">`
    + arr.map(([id, t]) => `<option value="${esc(id)}">${esc(t.name)}</option>`).join('') + '</optgroup>').join('')
    + `<optgroup label="Zonen">${Object.entries(ctx.catalog.typen).filter(([, t]) => t.zone).map(([id, t]) => `<option value="${esc(id)}">${esc(t.name)}</option>`).join('')}</optgroup>`;
  const fillPresets = () => {
    const T = ctx.catalog.typen[$('#a-type').value];
    $('#a-preset').innerHTML = T.presets.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${fmt(p.breite)} × ${fmt(p.tiefe)})</option>`).join('');
  };
  $('#a-type').value = 'sessel';
  fillPresets();
  $('#a-type').addEventListener('change', fillPresets);
  $('#a-add').addEventListener('click', () => {
    const type = $('#a-type').value, T = ctx.catalog.typen[type];
    const p = T.presets.find((x) => x.id === $('#a-preset').value) || T.presets[0];
    const b = view.box();
    const id = uid(type);
    const raw = { id, typ: type, preset: p.id, x: Math.round((b[0] + b[2] / 2) / 5) * 5, y: Math.round((b[1] + b[3] / 2) / 5) * 5, drehung: 0 };
    const it = normalize(raw, ctx.catalog);
    commit(() => st.added.push({ id, type, preset: p.id, x: it.x, y: it.y, w: it.w, d: it.d, rot: 0 }));
    selId = id; refresh();
    toast(`${T.name} hinzugefügt`);
  });
  bindPanel();

  // Werkzeugleiste
  $('#b-undo').onclick = app.undo;
  $('#b-redo').onclick = app.redo;
  $('#b-zin').onclick = () => view.zoomAt(1 / 1.3);
  $('#b-zout').onclick = () => view.zoomAt(1.3);
  $('#b-fit').onclick = app.fit;
  $('#b-measure').onclick = app.toggleMeasure;
  $('#b-reset').onclick = async () => {
    const r = await dialog('Zurücksetzen?', '<p>Alle Änderungen, Varianten und importierten Layouts werden auf das Default-Layout zurückgesetzt. Rückgängig ist danach noch möglich.</p>',
      [{ label: 'Abbrechen', value: 'no' }, { label: 'Zurücksetzen', value: 'yes', cls: 'primary' }]);
    if (r === 'yes') { commit(() => { st = fresh(); }); selId = null; refresh(); toast('Auf Default-Layout zurückgesetzt'); }
  };
  $('#b-export').onclick = () => {
    dialog('Exportieren', `<div class="choice">
      <button type="submit" value="json"><b>Layout als JSON</b><br><small>Zum Sichern oder als neue <code>data/layout-default.json</code></small></button>
      <button type="submit" value="svg"><b>Aktuelle Ansicht als SVG</b><br><small>Vektorgrafik, skalierbar</small></button>
      <button type="submit" value="png"><b>Aktuelle Ansicht als PNG</b><br><small>Bild in doppelter Auflösung</small></button></div>`,
      [{ label: 'Abbrechen', value: 'close' }]).then((v) => {
      if (v === 'json') exportJson();
      else if (v === 'svg') exportSvg(svg);
      else if (v === 'png') exportPng(svg);
    });
  };
  $('#b-import').onclick = importJson;
  $('#b-print').onclick = printPlan;

  // Prüfbericht
  const failed = tests.filter((t) => !t.ok);
  $('#report-sum').textContent = `Abnahmetests: ${tests.length - failed.length} von ${tests.length} bestanden`;
  $('#report-list').innerHTML = tests.map((t) => `<li class="${t.ok ? '' : 'bad'}"><span>${t.ok ? '✓' : '✗'}</span><span>${esc(t.test)}</span><span class="d">${esc(t.detail)}</span></li>`).join('');
  if (failed.length) $('#report').open = true;
}

// ---------- Export / Import / Druck ----------

function exportJson() {
  const isDefault = ctx.variants.gruppen.every((g) => st.sel[g.id] === g.optionen[0].id);
  const out = {
    format: 'wohnung-tuer18-layout', version: 1,
    hinweis: ctx.layout.hinweis,
    exportiert: today(),
    varianten: st.sel,
    moebel: items.map(serialize),
    zustand: st,
  };
  offerText(`layout-${today()}.json`, JSON.stringify(out, null, 2), 'application/json',
    'Layout exportieren' + (isDefault ? '' : ' (mit Varianten)'));
  if (!isDefault) toast('Hinweis: Varianten sind eingerechnet. Für eine neue layout-default.json alle Varianten auf Standard stellen.');
}

async function importJson() {
  const text = await pickFile($('#f-import'));
  if (text === null) return;
  let data;
  try { data = JSON.parse(text); } catch { toast('Keine gültige JSON-Datei'); return; }
  if (data.zustand && typeof data.zustand === 'object') {
    commit(() => { st = sanitize(data.zustand); });
  } else if (Array.isArray(data.moebel)) {
    const bad = data.moebel.filter((m) => !m.id || !m.typ);
    if (bad.length) { toast('Möbel ohne id oder typ in der Datei'); return; }
    commit(() => { st = fresh(); st.baseItems = data.moebel; });
  } else { toast('Datei enthält kein Layout (moebel fehlt)'); return; }
  selId = null; refresh();
  toast('Layout importiert');
}

let printing = null;

async function printPlan() {
  const v = await dialog('Drucken, A3 quer', `<div class="choice">
    <button type="submit" value="150"><b>Maßstab 1:50</b><br><small>Ganzer Plan auf A3 quer. Im Druckdialog Skalierung 100 % wählen.</small></button>
    <button type="submit" value="fit"><b>Auf Seite einpassen</b><br><small>Füllt die Seite, Maßstab ungefähr</small></button></div>
    ${framed ? '<p class="muted">In dieser eingebetteten Ansicht ist Drucken gesperrt. Lokal öffnen (siehe README) oder als SVG oder PNG exportieren.</p>' : ''}`,
  [{ label: 'Abbrechen', value: 'close' }]);
  if (v !== '150' && v !== 'fit') return;
  preparePrint(v);
  setTimeout(() => { try { window.print(); } catch { /* gesperrt */ } if (framed) setTimeout(endPrint, 300); }, 60);
}

// Druckansicht: ganzer Plan, feste Größe. Auch bei Strg+P (dann eingepasst).
function preparePrint(mode) {
  if (printing || !ctx) return;
  printing = { mode, sel: selId };
  const [x, y, w, h] = ctx.apt.meta.ansicht;
  selId = null;
  svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  svg.classList.remove('far');
  let u;
  if (mode === '150') {
    svg.style.width = `${w / 5}mm`; svg.style.height = `${h / 5}mm`;
    u = 50 * 0.02646; // 1 CSS-Pixel = 0,2646 mm Papier = 1,32 cm in der Wohnung
  } else {
    u = Math.max(w / (400 / 0.2646), h / (277 / 0.2646));
  }
  svg.style.setProperty('--u', u);
  renderDims(svg, ctx, u, tests);
  renderItems(svg, ctx, items, checks, null, u);
}

function endPrint() {
  if (!printing) return;
  svg.style.width = svg.style.height = '';
  selId = printing.sel;
  printing = null;
  view.apply();
}
window.addEventListener('beforeprint', () => preparePrint('fit'));
window.addEventListener('afterprint', endPrint);

// Für die Konsole: Zugriff zum Ausprobieren
window.wohnung = { get state() { return st; }, get items() { return items; }, get checks() { return checks; }, tests: () => tests, svgString: () => svgString(svg) };

load();
