// SVG-Zeichnung. Koordinaten in cm; Textgröße über --u (cm pro Bildschirmpixel) konstant in px.
import { doorGeom } from './checks.js';
import { worldShapes, bboxOf, toWorld, fmt, area } from './geom.js';

const NS = 'http://www.w3.org/2000/svg';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = (pts) => pts.map((p) => `${+p[0].toFixed(2)},${+p[1].toFixed(2)}`).join(' ');
const n2 = (v) => +(+v).toFixed(2);

function svgStyle(cat) {
  let s = `
  svg{background:#fff}
  .t{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:calc(var(--u)*11.5px);fill:#1d232a;paint-order:stroke;stroke:#fff;stroke-width:calc(var(--u)*3px);stroke-linejoin:round}
  .t.b{font-weight:650;font-size:calc(var(--u)*13px)}
  .t.s{font-size:calc(var(--u)*11px);fill:#4b5560}
  .t.dim{font-size:calc(var(--u)*11px);fill:#2c3440}
  .tf{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;fill:#1d232a}
  .nss{vector-effect:non-scaling-stroke}
  .wall-in{fill:#4a4d52}
  .wall-party{fill:#5c6066}
  .wall-ext{fill:url(#hatch);stroke:#2d3136;stroke-width:1.2px;vector-effect:non-scaling-stroke}
  .opening{fill:#fff}
  .win{fill:none;stroke:#2f86d1;stroke-width:1.1px;vector-effect:non-scaling-stroke}
  .win-glass{fill:none;stroke:#2f86d1;stroke-width:2.2px;vector-effect:non-scaling-stroke}
  .leaf{stroke:#2d3136;stroke-width:1.6px;vector-effect:non-scaling-stroke;fill:none}
  .arc{fill:rgba(60,70,80,.04);stroke:#59626c;stroke-width:1px;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}
  .arc.hit-fehler{fill:rgba(214,40,40,.10);stroke:#d62828}
  .arc.hit-warnung{fill:rgba(224,161,0,.12);stroke:#c78f00}
  .arc.hit-hinweis{fill:rgba(60,109,163,.08);stroke:#3c6da3}
  .curtain{fill:none;stroke:#7d6aa8;stroke-width:1.4px;vector-effect:non-scaling-stroke}
  .floor{fill:#fff;stroke:none}
  .room-hit{fill:transparent}
  .balk{fill:url(#plates);stroke:#7b828a;stroke-width:1px;vector-effect:non-scaling-stroke}
  .rail{fill:none;stroke:#2d3136;stroke-width:1.8px;vector-effect:non-scaling-stroke}
  .fix{fill:#eceef0;stroke:#7a838c;stroke-width:1px;vector-effect:non-scaling-stroke}
  .fix-l{fill:none;stroke:#7a838c;stroke-width:.9px;vector-effect:non-scaling-stroke}
  .fix-dark{fill:#4a4d52}
  .fix-plant{fill:#e1f4c8;stroke:#5fa035;stroke-width:1px;vector-effect:non-scaling-stroke}
  .tech{fill:#fff;stroke:#a0521b;stroke-width:1.2px;vector-effect:non-scaling-stroke}
  .tech-f{fill:#a0521b}
  .tech-t{font-family:system-ui,sans-serif;font-size:calc(var(--u)*9.5px);fill:#a0521b;font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:calc(var(--u)*2.5px)}
  .keep{fill:url(#keephatch);stroke:#c0702e;stroke-width:1px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
  .keep.hit-fehler{fill:rgba(214,40,40,.16);stroke:#d62828}
  .keep.hit-warnung{fill:rgba(224,161,0,.18);stroke:#c78f00}
  .shaft{fill:#c9cdd2;stroke:#4a4d52;stroke-width:1px;vector-effect:non-scaling-stroke}
  .dimln{stroke:#2c3440;stroke-width:.9px;vector-effect:non-scaling-stroke;fill:none}
  .it{cursor:grab}
  .it .b{stroke-width:1.3px;vector-effect:non-scaling-stroke}
  .it .dl{fill:none;stroke-width:.8px;vector-effect:non-scaling-stroke}
  .it .b2{stroke:none}
  .it.flat .b{stroke-dasharray:6 3}
  .it.over .b{fill:none!important;stroke-dasharray:4 4}
  .it.zone .b{fill-opacity:.07;stroke-dasharray:8 5;stroke-width:1.4px}
  .it.warn .b{stroke:#e0a100!important;stroke-width:2.6px}
  .it.err .b{stroke:#d62828!important;stroke-width:2.8px}
  .it.sel .b{stroke:#1f5fbf!important;stroke-width:3px}
  .il{pointer-events:none}
  .zl{font-size:calc(var(--u)*10.5px);font-style:italic}
  .sel-box{fill:none;stroke:#1f5fbf;stroke-width:1px;stroke-dasharray:4 3;vector-effect:non-scaling-stroke;pointer-events:none}
  .clear-box{fill:rgba(31,95,191,.06);stroke:#1f5fbf;stroke-width:1px;stroke-dasharray:2 3;vector-effect:non-scaling-stroke;pointer-events:none}
  .meas{stroke:#1f5fbf;stroke-width:1.6px;vector-effect:non-scaling-stroke;fill:none}
  .meas-p{fill:#1f5fbf}
  .chk{stroke-width:1.6px;vector-effect:non-scaling-stroke;fill:none}
  .chk.ok{stroke:#2e8b57}.chk.bad{stroke:#d62828}
  .t.ok{fill:#22744a}.t.bad{fill:#c01f1f}
  .room-lbl{cursor:zoom-in}
  .far .room-lbl .s,.far .tech-t,.far .zl,.far #lay-checks text{display:none}
  .hide-moebel #lay-items,.hide-moebel #lay-itemlabels,.hide-moebel #lay-sel{display:none}
  .hide-swing #lay-swing{display:none}
  .hide-swing .closed-leaf{display:inline}
  .closed-leaf{display:none}
  .hide-technik #lay-tech,.hide-technik #lay-techzones{display:none}
  .hide-masse #lay-dims{display:none}
  .hide-laufwege .it.zone,.hide-laufwege #lay-checks,.hide-laufwege .zl{display:none}
  .hide-namen #lay-rooms{display:none}
  `;
  for (const [k, c] of Object.entries(cat.kategorien)) {
    s += `.c-${k} .b{fill:${c.fuellung};stroke:${c.linie}} .c-${k} .dl{stroke:${c.linie}} .c-${k} .b2{fill:${c.linie};fill-opacity:.28}\n`;
  }
  return s;
}

function defs() {
  return `<defs>
  <pattern id="hatch" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)">
    <rect width="9" height="9" fill="#e4e5e7"/><line x1="0" y1="0" x2="0" y2="9" stroke="#585d63" stroke-width="1.3"/></pattern>
  <pattern id="keephatch" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(-45)">
    <rect width="8" height="8" fill="rgba(240,150,70,.08)"/><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(192,112,46,.45)" stroke-width="1"/></pattern>
  <pattern id="plates" patternUnits="userSpaceOnUse" width="50" height="50" x="572" y="-227">
    <rect width="50" height="50" fill="#f2f2f0"/><path d="M50 0V50H0" fill="none" stroke="#d3d4d2" stroke-width="1"/></pattern>
  <marker id="tick" viewBox="-5 -5 10 10" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M-4 4L4 -4" stroke="#2c3440" stroke-width="1.2"/></marker>
  </defs>`;
}

// ---------- Statische Teile ----------

export function renderStatic(svg, ctx) {
  const { apt, catalog: cat, geo } = ctx;
  const fac = geo.fac;
  let floor = '', walls = '', open = '', swing = '', fix = '', techz = '', tech = '', rooms = '', annot = '';

  // Balkon
  const balk = apt.raeume.find((r) => r.aussen);
  if (balk) {
    const [x1, y1, x2, y2] = bboxOf([balk.kontur]);
    floor += `<polygon class="balk" points="${P(balk.kontur)}"/>`;
    floor += `<polyline class="rail" points="${P([[x1, y2], [x1, y1], [x2, y1], [x2, y2]])}"/>`;
  }
  for (const r of apt.raeume) if (!r.aussen) floor += `<polygon class="floor" points="${P(r.kontur)}"/>`;

  // Wände: Trennwände, Innenwände, Außenwand
  for (const w of apt.waende.filter((w) => w.art === 'trennwand')) walls += `<polygon class="wall-party" points="${P(w.kontur)}"><title>Wohnungstrennwand (Annahme ca. 25 cm)</title></polygon>`;
  for (const w of apt.waende.filter((w) => w.art === 'innen')) walls += `<polygon class="wall-in" points="${P(w.kontur)}"><title>Innenwand ${fmt(w.dicke || 10)} cm</title></polygon>`;
  for (const w of apt.waende.filter((w) => w.art === 'aussen')) walls += `<polygon class="wall-ext" points="${P(w.kontur)}"><title>Außenwand ca. 50 cm inkl. Dämmung</title></polygon>`;
  const shaft = apt.haustechnik.find((h) => h.typ === 'schacht');
  if (shaft) {
    const [a, b, c, d] = shaft.rect;
    walls += `<rect class="shaft" x="${a}" y="${b}" width="${c - a}" height="${d - b}"><title>${esc(shaft.name)}</title></rect><path class="fix-l" d="M${a} ${b}L${c} ${d}M${c} ${b}L${a} ${d}"/>`;
  }

  // Türen
  for (const { t, g } of geo.doors) {
    const [x1, y1, x2, y2] = g.opening;
    open += `<rect class="opening" x="${x1}" y="${y1 - 0.3}" width="${x2 - x1}" height="${y2 - y1 + 0.6}"/>`;
    if (g.vorhang) {
      const ym = (y1 + y2) / 2; let d = `M${x1} ${ym}`;
      for (let x = x1; x < x2; x += 10) d += ` q2.5 -4 5 0 q2.5 4 5 0`;
      open += `<path class="curtain" d="${d}"><title>${esc(t.name)}: ${esc(t.hinweis || 'Vorhang')}</title></path>`;
      continue;
    }
    open += `<line class="leaf closed-leaf" x1="${g.hinge[0]}" y1="${g.hinge[1]}" x2="${g.latch[0]}" y2="${g.latch[1]}"/>`;
    const sweep = g.a1 > g.a0 ? 1 : 0;
    swing += `<g><path class="arc" data-key="door:${t.id}" d="M${g.hinge[0]} ${g.hinge[1]}L${g.latch[0]} ${g.latch[1]}A${g.r} ${g.r} 0 0 ${sweep} ${g.open[0]} ${g.open[1]}Z"><title>Tür ${esc(t.name)}, ${fmt(g.r)} cm, ${esc(t.quelle || '')}</title></path>`;
    swing += `<line class="leaf" x1="${g.hinge[0]}" y1="${g.hinge[1]}" x2="${g.open[0]}" y2="${g.open[1]}"/></g>`;
  }

  // Fenster
  const T = apt.aussenwandDicke;
  for (const f of apt.fenster) {
    let quad, mid1, mid2;
    if (f.wand === 'nord') {
      quad = [[f.von, -T], [f.bis, -T], [f.bis, 0], [f.von, 0]];
    } else {
      const a = [fac.xAt(f.von), f.von], b = [fac.xAt(f.bis), f.bis];
      const o = (p) => [p[0] + fac.n[0] * T, p[1] + fac.n[1] * T];
      quad = [a, b, o(b), o(a)];
    }
    const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    mid1 = m(quad[0], quad[3]); mid2 = m(quad[1], quad[2]);
    const tip = `Fenster ${f.von}–${f.bis}${f.bodentief ? ', bodentief' : `, ${fmt(f.breitePlan)} × ${fmt(f.hoehe)}, FPH ${fmt(f.fph)}`}`;
    open += `<polygon class="opening" points="${P(quad)}"/><polygon class="win" points="${P(quad)}"><title>${esc(tip)}</title></polygon>`;
    open += `<line class="win-glass" x1="${mid1[0]}" y1="${mid1[1]}" x2="${mid2[0]}" y2="${mid2[1]}"/>`;
  }
  // Balkontür: Glaslinie in der Öffnung
  const bt = geo.doors.find((d) => d.t.id === 't-balkon');
  if (bt) open += `<line class="win" x1="${bt.t.von}" y1="${-T / 2}" x2="${bt.t.bis}" y2="${-T / 2}"/>`;

  // Feste Ausstattung
  for (const f of apt.ausstattung) {
    const [a, b, c, d] = f.rect, w = c - a, h = d - b, cx = (a + c) / 2, cy = (b + d) / 2;
    const tt = `<title>${esc(f.name)} (fest)</title>`;
    if (f.typ === 'wand') fix += `<rect class="fix-dark" x="${a}" y="${b}" width="${w}" height="${h}">${tt}</rect>`;
    else if (f.typ === 'waschmaschine') fix += `<g><rect class="fix" x="${a + 2}" y="${b + 2}" width="${w - 4}" height="${h - 4}" rx="3">${tt}</rect><circle class="fix-l" cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.32}"/><text class="t s il" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central">WM</text></g>`;
    else if (f.typ === 'wanne') fix += `<g><rect class="fix" x="${a}" y="${b}" width="${w}" height="${h}" rx="4">${tt}</rect><rect class="fix-l" x="${a + 7}" y="${b + 7}" width="${w - 14}" height="${h - 14}" rx="18"/><circle class="fix-l" cx="${c - 22}" cy="${cy}" r="3"/></g>`;
    else if (f.typ === 'waschtisch') fix += `<g><rect class="fix" x="${a}" y="${b}" width="${w}" height="${h}" rx="3">${tt}</rect><ellipse class="fix-l" cx="${cx - 3}" cy="${cy}" rx="${w * 0.3}" ry="${h * 0.32}"/></g>`;
    else if (f.typ === 'vorwand') fix += `<rect class="fix" x="${a}" y="${b}" width="${w}" height="${h}" style="fill:url(#hatch)">${tt}</rect>`;
    else if (f.typ === 'wc') fix += `<g><rect class="fix" x="${a + 4}" y="${d - 14}" width="${w - 8}" height="14" rx="2">${tt}</rect><ellipse class="fix" cx="${cx}" cy="${b + (h - 14) / 2 + 2}" rx="${w / 2}" ry="${(h - 14) / 2 + 2}">${tt}</ellipse></g>`;
    else if (f.typ === 'pflanztrog') fix += `<g><rect class="fix-plant" x="${a}" y="${b}" width="${w}" height="${h}" rx="3">${tt}</rect><rect class="fix-l" x="${a + 6}" y="${b + 6}" width="${w - 12}" height="${h - 12}" style="stroke:#5fa035"/></g>`;
    else fix += `<rect class="fix" x="${a}" y="${b}" width="${w}" height="${h}">${tt}</rect>`;
  }

  // Haustechnik
  for (const h of apt.haustechnik) {
    const tt = `<title>${esc(h.name)}${h.quelle ? ' · ' + esc(h.quelle) : ''}</title>`;
    if (h.sperrzone) {
      const z = h.sperrzone;
      const pts = z.kontur || [[z.rect[0], z.rect[1]], [z.rect[2], z.rect[1]], [z.rect[2], z.rect[3]], [z.rect[0], z.rect[3]]];
      techz += `<polygon class="keep" data-key="keep:${h.id}" points="${P(pts)}"><title>${esc(z.text)}</title></polygon>`;
    }
    if (h.typ === 'schacht') { tech += `<text class="tech-t" x="${(h.rect[0] + h.rect[2]) / 2}" y="${(h.rect[1] + h.rect[3]) / 2}" text-anchor="middle" dominant-baseline="central">Schacht${tt}</text>`; continue; }
    if (h.rect) {
      const [a, b, c, d] = h.rect;
      if (h.typ === 'heizkoerper') {
        let ribs = '';
        const horiz = c - a > d - b;
        if (horiz) for (let x = a + 6; x < c; x += 6) ribs += `M${x} ${b}V${d}`;
        tech += `<g><rect class="tech" x="${a}" y="${b}" width="${c - a}" height="${d - b}">${tt}</rect><path class="fix-l" style="stroke:#a0521b" d="${ribs}"/></g>`;
        tech += `<text class="tech-t" x="${(a + c) / 2}" y="${d + 2}" text-anchor="middle" dominant-baseline="hanging">HK</text>`;
      } else if (h.typ === 'verteiler') {
        tech += `<rect class="tech-f" x="${a}" y="${b}" width="${c - a}" height="${d - b}">${tt}</rect><text class="tech-t" x="${a - 3}" y="${(b + d) / 2}" text-anchor="end" dominant-baseline="central">Verteiler</text>`;
      }
      continue;
    }
    const [x, y] = h.punkt, r = 7;
    const lbl = { wl: 'WL', wasser: 'W', steckdose: '', ablauf: '', herd: '400 V' }[h.typ] ?? '';
    if (h.typ === 'steckdose') tech += `<g>${tt}<circle class="tech" cx="${x}" cy="${y}" r="${r}"/><path class="fix-l" style="stroke:#a0521b" d="M${x - 3} ${y - 3}v6M${x + 3} ${y - 3}v6"/></g>`;
    else if (h.typ === 'ablauf') tech += `<g>${tt}<circle class="tech" cx="${x}" cy="${y}" r="${r}"/><path class="fix-l" style="stroke:#a0521b" d="M${x - 5} ${y}h10M${x} ${y - 5}v10"/></g>`;
    else if (h.typ === 'herd') tech += `<g>${tt}<rect class="tech" x="${x}" y="${y - 7}" width="14" height="14"/><text class="tech-t" x="${x + 18}" y="${y}" dominant-baseline="central">400 V</text></g>`;
    else tech += `<g>${tt}<circle class="tech" cx="${x}" cy="${y}" r="${r}"/><text class="tech-t" x="${x}" y="${y + 10}" text-anchor="middle" dominant-baseline="hanging">${lbl}</text></g>`;
  }

  // Raumbeschriftungen
  for (const r of apt.raeume) {
    const [x, y] = r.label;
    const m2 = fmt(r.flaechePlan, 2) + ' m²';
    rooms += `<g class="room-lbl" data-room="${r.id}"><text class="t" x="${x}" y="${y}" text-anchor="middle">
      <tspan class="t b" x="${x}" dy="-1.1em">${esc(r.name)}</tspan>${r.nutzung ? `<tspan class="t s" x="${x}" dy="1.25em">${esc(r.nutzung)}</tspan>` : ''}<tspan class="t s" x="${x}" dy="1.25em">${m2}</tspan></text>
      <title>${esc(r.name)}: Plan ${m2}, gezeichnet ${fmt(area(r.kontur) / 10000, 2)} m² · ${esc(r.quelle)}${r.hinweis ? ' · ' + esc(r.hinweis) : ''}</title></g>`;
  }

  // Titel, Nordpfeil, Maßstabsbalken, Legende (feste Größe in cm)
  const [vx, vy] = apt.meta.ansicht;
  annot += `<text class="tf" x="${vx + 10}" y="${vy + 32}" style="font-size:30px;font-weight:650">${esc(apt.meta.titel)}</text>`;
  annot += `<text class="tf" x="${vx + 10}" y="${vy + 56}" style="font-size:17px;fill:#4b5560">${esc(apt.meta.adresse)} · ${esc(apt.meta.lage)} · Raumhöhe ${apt.meta.raumhoehe} cm</text>`;
  annot += `<g transform="translate(-140 -175)"><circle r="34" fill="#fff" stroke="#2d3136" stroke-width="1.4"/><path d="M0 -30L11 18L0 9L-11 18Z" fill="#2d3136"/><text class="tf" y="-40" text-anchor="middle" style="font-size:22px;font-weight:700">N</text></g>`;
  let sb = '';
  for (let i = 0; i < 4; i++) sb += `<rect x="${i * 50}" y="0" width="50" height="10" fill="${i % 2 ? '#fff' : '#2d3136'}" stroke="#2d3136" stroke-width="1"/>`;
  annot += `<g transform="translate(0 950)">${sb}<text class="tf" x="0" y="30" style="font-size:16px">0</text><text class="tf" x="100" y="30" text-anchor="middle" style="font-size:16px">1 m</text><text class="tf" x="200" y="30" text-anchor="middle" style="font-size:16px">2 m</text><text class="tf" x="230" y="11" style="font-size:16px;fill:#4b5560">Maße in cm, Rohbau-Innenmaße</text></g>`;
  annot += legendSvg(ctx, 1290, 600);

  svg.innerHTML = `<style>${svgStyle(cat)}</style>${defs()}
    <g id="lay-floor">${floor}</g>
    <g id="lay-walls">${walls}</g>
    <g id="lay-open">${open}</g>
    <g id="lay-swing">${swing}</g>
    <g id="lay-fix">${fix}</g>
    <g id="lay-techzones">${techz}</g>
    <g id="lay-items"></g>
    <g id="lay-tech">${tech}</g>
    <g id="lay-checks"></g>
    <g id="lay-itemlabels"></g>
    <g id="lay-rooms">${rooms}</g>
    <g id="lay-dims"></g>
    <g id="lay-annot">${annot}</g>
    <g id="lay-sel"></g>
    <g id="lay-measure"></g>`;
}

function legendSvg(ctx, x, y) {
  const cat = ctx.catalog;
  let s = `<g transform="translate(${x} ${y})"><text class="tf" y="0" style="font-size:17px;font-weight:650">Legende</text>`;
  let yy = 18;
  for (const [k, c] of Object.entries(cat.kategorien)) {
    if (k === 'zonen') continue;
    s += `<rect x="0" y="${yy}" width="22" height="14" fill="${c.fuellung}" stroke="${c.linie}" stroke-width="1.5"/><text class="tf" x="30" y="${yy + 12}" style="font-size:14px">${esc(c.name)}</text>`;
    yy += 21;
  }
  const row = (sym, txt) => { s += `<g transform="translate(0 ${yy})">${sym}</g><text class="tf" x="30" y="${yy + 12}" style="font-size:14px">${txt}</text>`; yy += 21; };
  row(`<rect width="22" height="14" fill="url(#hatch)" stroke="#2d3136"/>`, 'Außenwand');
  row(`<line x1="0" y1="7" x2="22" y2="7" stroke="#2f86d1" stroke-width="3"/>`, 'Fenster');
  row(`<path d="M0 14L0 0A14 14 0 0 1 14 14" fill="none" stroke="#59626c" stroke-dasharray="3 2"/>`, 'Türschwenkbereich');
  row(`<rect width="22" height="14" fill="url(#keephatch)" stroke="#c0702e" stroke-dasharray="3 2"/>`, 'Haustechnik frei halten');
  row(`<rect width="22" height="14" fill="none" stroke="#4a78a8" stroke-dasharray="5 3"/>`, 'Laufweg, Zone');
  s += `<text class="tf" x="0" y="${yy + 14}" style="font-size:13px;fill:#4b5560">* Maß angenommen (Preset)</text>`;
  s += `<text class="tf" x="0" y="${yy + 32}" style="font-size:13px;fill:#4b5560">WL Wandluftdurchlass</text>`;
  s += `<text class="tf" x="0" y="${yy + 50}" style="font-size:13px;fill:#4b5560">HK Heizkörper</text>`;
  s += `<text class="tf" x="0" y="${yy + 68}" style="font-size:13px;fill:#4b5560">Keller ${fmt(ctx.apt.keller.flaechePlan, 2)} m²: nicht dargestellt</text>`;
  return s + '</g>';
}

// ---------- Maßketten (abhängig vom Zoom) ----------

export function renderDims(svg, ctx, u, tests) {
  const g = svg.querySelector('#lay-dims');
  let s = '';
  for (const k of ctx.apt.massketten) {
    if (k.zeichnen === false) continue;
    const st = [k.start];
    for (const t of k.teile) st.push(st[st.length - 1] + t.laenge);
    const at = k.zeichnenBei, horiz = k.achse === 'x';
    const outward = at < 0 ? -1 : 1; // Richtung weg vom Gebäude
    const pass = tests ? tests.filter((r) => r.test.startsWith(`Kontrollsumme: ${k.name}`)).every((r) => r.ok) : true;
    const line = (a, b, off) => horiz
      ? `<line class="dimln" x1="${a}" y1="${at + off}" x2="${b}" y2="${at + off}" marker-start="url(#tick)" marker-end="url(#tick)"/>`
      : `<line class="dimln" x1="${at + off}" y1="${a}" x2="${at + off}" y2="${b}" marker-start="url(#tick)" marker-end="url(#tick)"/>`;
    const ext = (v, off) => horiz
      ? `<line class="dimln" x1="${v}" y1="${at - outward * 10}" x2="${v}" y2="${at + off + outward * 8}"/>`
      : `<line class="dimln" x1="${at - outward * 10}" y1="${v}" x2="${at + off + outward * 8}" y2="${v}"/>`;
    const txt = (v, off, label, cls = '') => {
      const o = at + off - 5 * u; // Text 5 px über/links der Linie
      return horiz
        ? `<text class="t dim ${cls}" x="${v}" y="${o}" text-anchor="middle">${label}</text>`
        : `<text class="t dim ${cls}" x="${o}" y="${v}" text-anchor="middle" transform="rotate(-90 ${o} ${v})">${label}</text>`;
    };
    const totalOff = outward * Math.max(46, 34 * u);
    for (let i = 0; i < st.length; i++) s += ext(st[i], (i === 0 || i === st.length - 1) ? totalOff : 0);
    for (let i = 0; i < k.teile.length; i++) {
      const a = st[i], b = st[i + 1], lab = fmt(k.teile[i].laenge);
      s += line(a, b, 0);
      const fits = (b - a) / u > lab.length * 6.5 + 6;
      s += fits ? txt((a + b) / 2, 0, lab) : txt((a + b) / 2, outward * 15 * u, lab, 's');
    }
    s += line(st[0], st[st.length - 1], totalOff);
    s += txt((st[0] + st[st.length - 1]) / 2, totalOff, `${k.name} ${fmt(st[st.length - 1] - st[0])} ${pass ? '✓' : '✗'}`, pass ? 'ok' : 'bad');
  }
  g.innerHTML = s;
}

// ---------- Möbel ----------

function rr(x, y, w, h, cls = 'b2', extra = '') {
  return `<rect class="${cls}" x="${n2(x)}" y="${n2(y)}" width="${n2(Math.max(0, w))}" height="${n2(Math.max(0, h))}" ${extra}/>`;
}
function ln(x1, y1, x2, y2, extra = '') {
  return `<line class="dl" x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" ${extra}/>`;
}

function itemBody(it, T) {
  const w = it.w, d = it.d, hw = w / 2, hd = d / 2;
  let body;
  if (it.form === 'kreis') body = `<ellipse class="b" rx="${n2(hw)}" ry="${n2(hd)}"/>`;
  else if (it.form === 'L') {
    const s = Math.min(it.sitztiefe || 90, d, w);
    body = `<path class="b" d="M${-hw} ${hd - s}H${hw - s}V${-hd}H${hw}V${hd}H${-hw}Z"/>`;
  } else {
    const rad = ['sofa', 'sessel', 'teppich'].includes(T.darstellung) ? 4 : 1.5;
    body = `<rect class="b" x="${n2(-hw)}" y="${n2(-hd)}" width="${n2(w)}" height="${n2(d)}" rx="${rad}"/>`;
  }
  let x = '';
  switch (T.darstellung) {
    case 'sofa':
      if (it.form === 'L') {
        const s = Math.min(it.sitztiefe || 90, d, w);
        x += rr(-hw, hd - 20, w, 20) + rr(-hw, hd - s, 18, s - 20) + rr(hw - 18, -hd, 18, d - 20);
        x += ln(hw - s, hd - s, hw - s, hd - 20) + ln(hw - s, -hd + 8, hw - 18, -hd + 8);
      } else {
        x += rr(-hw, hd - 20, w, 20) + rr(-hw, -hd, 18, d - 20) + rr(hw - 18, -hd, 18, d - 20);
        const n = w > 200 ? 3 : 2, inner = w - 36;
        for (let i = 1; i < n; i++) x += ln(-hw + 18 + (inner * i) / n, -hd + 4, -hw + 18 + (inner * i) / n, hd - 20);
      }
      break;
    case 'sessel':
      x += rr(-hw, hd - 18, w, 18) + rr(-hw, -hd, 14, d - 18) + rr(hw - 14, -hd, 14, d - 18);
      break;
    case 'bett':
    case 'etagenbett': {
      const pw = w >= 140 ? (w - 30) / 2 : w - 20;
      x += rr(-hw + 10, hd - 46, pw, 34, 'b2', 'rx="5"');
      if (w >= 140) x += rr(5, hd - 46, pw, 34, 'b2', 'rx="5"');
      x += ln(-hw, hd - 62, hw, hd - 62) + ln(-hw, hd - 62, -hw + 22, hd - 84);
      if (T.darstellung === 'etagenbett') x += ln(-hw, -hd, hw, hd, 'stroke-dasharray="6 4"') + ln(hw, -hd, -hw, hd, 'stroke-dasharray="6 4"') + rr(hw - 8, -hd + 20, 8, 50);
      break;
    }
    case 'daybed':
      x += rr(-hw, hd - 14, w, 14);
      if (d > 120) x += ln(-hw, hd - 95, hw, hd - 95, 'stroke-dasharray="6 4"');
      break;
    case 'stuhl':
      x += rr(-hw + 2, hd - 8, w - 4, 8);
      break;
    case 'buerostuhl':
      x += `<path class="b2" d="M${-hw * 0.8} ${hd * 0.45}A${hw} ${hd} 0 0 0 ${hw * 0.8} ${hd * 0.45}L${hw * 0.6} ${hd * 0.25}A${hw * 0.7} ${hd * 0.7} 0 0 1 ${-hw * 0.6} ${hd * 0.25}Z"/>`;
      break;
    case 'kreis':
      x += `<ellipse class="dl" rx="${n2(hw * 0.55)}" ry="${n2(hd * 0.55)}"/>`;
      break;
    case 'bank':
      x += ln(-hw + 3, -hd + 4, hw - 3, -hd + 4);
      break;
    case 'tisch':
      if (it.form !== 'kreis' && T.tisch) x += rr(-hw + 4, -hd + 4, w - 8, d - 8, 'dl');
      break;
    case 'kueche': {
      x += ln(-hw, -hd + 4, hw, -hd + 4);
      for (let p = -hw + 60; p < hw - 1; p += 60) x += ln(p, -hd + 4, p, hd, 'stroke-opacity=".45"');
      if (it.details === 'spuele-ende') {
        x += rr(-hw, -hd, 60, d, 'b2') + ln(-hw, -hd, -hw + 60, hd) + ln(-hw + 60, -hd, -hw, hd);
        x += `<rect class="dl" x="${hw - 125}" y="${-hd + 10}" width="50" height="40" rx="5"/><circle class="dl" cx="${hw - 100}" cy="${-hd + 30}" r="2.5"/>`;
        x += rr(hw - 60, -hd + 6, 56, d - 10, 'dl', 'stroke-dasharray="3 3"');
        for (const [cx, cy] of [[-30, -12], [-5, -12], [-30, 14], [-5, 14]]) x += `<circle class="dl" cx="${cx}" cy="${cy}" r="9"/>`;
      }
      break;
    }
    case 'regal':
      for (let k = 1; k <= 2; k++) x += ln(-hw + 2, -hd + (d * k) / 3, hw - 2, -hd + (d * k) / 3, 'stroke-opacity=".6"');
      break;
    case 'schrank':
      x += ln(-hw, -hd + 3, hw, -hd + 3) + ln(-hw + 4, 0, hw - 4, 0, 'stroke-dasharray="5 3" stroke-opacity=".6"');
      break;
    case 'kasten':
      if (d > 12) x += ln(-hw + 2, -hd + 3, hw - 2, -hd + 3);
      break;
    case 'teppich':
      x += rr(-hw + 6, -hd + 6, w - 12, d - 12, 'dl', 'stroke-dasharray="2 4" rx="3"');
      break;
    case 'pflanzen': {
      const n = Math.max(1, Math.round(w / Math.max(28, d)));
      const r = Math.min(d, w / n) * 0.42;
      for (let i = 0; i < n; i++) {
        const cx = -hw + (w / n) * (i + 0.5), cy = (i % 2 ? 1 : -1) * Math.max(0, hd - r - 3) * 0.4;
        x += `<circle class="b2" cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}"/><circle class="dl" cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.5)}"/>`;
      }
      break;
    }
  }
  return body + x;
}

export function renderItems(svg, ctx, items, checks, selId, u) {
  const cat = ctx.catalog;
  const order = (it) => {
    const T = cat.typen[it.type] || {};
    return T.zone ? 0 : T.flach ? 1 : T.ueberKopf ? 3 : 2;
  };
  const sorted = items.slice().sort((a, b) => order(a) - order(b));
  let s = '', labels = '';
  for (const it of sorted) {
    const T = cat.typen[it.type] || { name: it.type, kategorie: 'geraete_sanitaer', presets: [] };
    const lvl = checks.byId.get(it.id);
    const cls = ['it', 'c-' + T.kategorie, T.flach ? 'flat' : '', T.ueberKopf ? 'over' : '', T.zone || T.darstellung === 'zone' ? 'zone' : '',
      lvl === 'fehler' ? 'err' : lvl === 'warnung' ? 'warn' : '', it.id === selId ? 'sel' : ''].filter(Boolean).join(' ');
    const name = (it.label || T.name) + (T.annahme || it.annahme ? '*' : '');
    s += `<g class="${cls}" data-id="${esc(it.id)}" transform="translate(${n2(it.x)} ${n2(it.y)}) rotate(${n2(it.rot)})"><title>${esc(name)} · ${fmt(it.w)} × ${fmt(it.d)} cm${it.annahme ? ' · ' + esc(it.annahme) : ''}</title>${itemBody(it, T)}</g>`;

    // Beschriftung, nur wenn sie hineinpasst
    const bb = bboxOf(worldShapes(it));
    const wpx = (bb[2] - bb[0]) / u, hpx = (bb[3] - bb[1]) / u;
    if (T.zone || T.darstellung === 'zone') {
      const ly = T.zone === 'laufweg' ? bb[3] - 5 * u : bb[1] + 13 * u;
      if (wpx > 60 && hpx > 16) labels += `<text class="t zl il" x="${n2(bb[0] + 4 * u)}" y="${n2(ly)}" style="fill:${cat.kategorien[T.kategorie]?.linie || '#4a78a8'}">${esc(name)}</text>`;
      continue;
    }
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    const cand = [name, T.name + (T.annahme || it.annahme ? '*' : '')];
    const pick = cand.find((c) => c.length * 6.3 + 6 < wpx) ;
    if (pick && hpx >= 15) {
      const size = `${fmt(it.w)} × ${fmt(it.d)}`;
      const two = hpx >= 34 && size.length * 6 + 6 < wpx;
      labels += `<text class="t il" x="${n2(cx)}" y="${n2(cy)}" text-anchor="middle" dominant-baseline="central"${two ? ` dy="-0.55em"` : ''}>${esc(pick)}</text>`;
      if (two) labels += `<text class="t s il" x="${n2(cx)}" y="${n2(cy)}" text-anchor="middle" dominant-baseline="central" dy="0.75em">${size}</text>`;
    }
  }
  svg.querySelector('#lay-items').innerHTML = s;
  svg.querySelector('#lay-itemlabels').innerHTML = labels;

  // Treffer der Prüfungen an Türen und Sperrzonen
  for (const el of svg.querySelectorAll('[data-key]')) {
    const lv = checks.hits.get(el.dataset.key);
    for (const l of ['fehler', 'warnung', 'hinweis']) el.classList.toggle('hit-' + l, lv === l);
  }

  // Messungen aus den Prüfungen (Durchgang Werktisch, Restbreite)
  let c = '';
  for (const m of checks.measures) {
    const cls = m.ok ? 'ok' : 'bad';
    c += `<line class="chk ${cls}" x1="${n2(m.from[0])}" y1="${n2(m.from[1])}" x2="${n2(m.to[0])}" y2="${n2(m.to[1])}" marker-start="url(#tick)" marker-end="url(#tick)"/>`;
    const mx = (m.from[0] + m.to[0]) / 2, my = (m.from[1] + m.to[1]) / 2;
    c += `<text class="t ${cls}" x="${n2(mx + 5 * u)}" y="${n2(my)}" dominant-baseline="central">${esc(m.label)}</text>`;
  }
  svg.querySelector('#lay-checks').innerHTML = c;

  // Auswahl mit Freiraum davor
  let sel = '';
  const it = items.find((i) => i.id === selId);
  if (it) {
    const T = cat.typen[it.type] || {};
    const bb = bboxOf(worldShapes(it)), pad = 4 * u;
    sel += `<rect class="sel-box" x="${n2(bb[0] - pad)}" y="${n2(bb[1] - pad)}" width="${n2(bb[2] - bb[0] + 2 * pad)}" height="${n2(bb[3] - bb[1] + 2 * pad)}"/>`;
    if (T.freiraum) {
      const f = T.freiraum, hw = it.w / 2, hd = it.d / 2;
      const pts = [[-hw, -hd], [hw, -hd], [hw, -hd - f], [-hw, -hd - f]].map(([a, b]) => toWorld(it, a, b));
      sel += `<polygon class="clear-box" points="${P(pts)}"><title>Freiraum davor ${f} cm</title></polygon>`;
    }
    // Pfeil zur Vorderseite
    const a = toWorld(it, 0, -it.d / 2), b = toWorld(it, 0, -it.d / 2 - 14 * u);
    sel += `<line class="sel-box" style="stroke-dasharray:none" x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}"/>`;
  }
  svg.querySelector('#lay-sel').innerHTML = sel;
}

export function renderMeasure(svg, m, u) {
  const g = svg.querySelector('#lay-measure');
  if (!m || !m.a) { g.innerHTML = ''; return; }
  const b = m.b || m.hover || m.a;
  const d = Math.hypot(b[0] - m.a[0], b[1] - m.a[1]);
  const r = 3.5 * u;
  g.innerHTML = `<line class="meas" x1="${n2(m.a[0])}" y1="${n2(m.a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}"/>
    <circle class="meas-p" cx="${n2(m.a[0])}" cy="${n2(m.a[1])}" r="${n2(r)}"/><circle class="meas-p" cx="${n2(b[0])}" cy="${n2(b[1])}" r="${n2(r)}"/>
    <text class="t" style="fill:#1f5fbf;font-weight:650" x="${n2((m.a[0] + b[0]) / 2 + 6 * u)}" y="${n2((m.a[1] + b[1]) / 2 - 6 * u)}">${fmt(d)} cm</text>`;
}

export { NS };
