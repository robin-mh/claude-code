// Abnahmetests: Kontrollsummen, Raumflächen, Lage an der Fassade, Türen und Fenster in Wänden.
import { area, spanAt, pointInPoly, distSeg, fmt } from './geom.js';

export function runTests(apt, geo) {
  const res = [];
  const room = (id) => apt.raeume.find((r) => r.id === id);
  const ok = (name, pass, detail) => res.push({ gruppe: name.split(':')[0], test: name, ok: !!pass, detail });

  // 1. Kontrollsummen
  for (const k of apt.massketten) {
    const sum = k.teile.reduce((s, t) => s + t.laenge, 0);
    ok(`Kontrollsumme: ${k.name}`, Math.abs(sum - k.summePlan) < 0.01, `${fmt(sum)} = ${fmt(k.summePlan)}`);
    let pos = k.start;
    for (const t of k.teile) {
      if (t.raum) {
        const sp = spanAt(room(t.raum).kontur, k.achse, t.linie ?? k.linie);
        const tol = t.toleranz ?? 0.5;
        const pass = sp && Math.abs(sp[0] - pos) <= tol && Math.abs(sp[1] - sp[0] - t.laenge) <= tol;
        ok(`Kontrollsumme: ${k.name} · ${room(t.raum).name}`, pass,
          sp ? `${fmt(sp[0])}–${fmt(sp[1])} (${fmt(sp[1] - sp[0])}), Plan ${fmt(pos)}–${fmt(pos + t.laenge)}` : 'keine Schnittlinie');
      }
      pos += t.laenge;
    }
    if (k.weiter) {
      const sp = spanAt(room(k.weiter.raum).kontur, k.achse, k.linie);
      const pass = sp && Math.abs(sp[0] - pos) <= 0.5 && Math.abs(sp[1] - sp[0] - k.weiter.laenge) <= k.weiter.toleranz;
      ok(`Kontrollsumme: ${k.name} · weiter ${room(k.weiter.raum).name}`, pass, sp ? `${fmt(sp[1] - sp[0])} (Plan ${fmt(k.weiter.laenge)})` : '–');
    }
  }

  // 2. Raumflächen höchstens 3 % Abweichung
  for (const r of apt.raeume) {
    const m2 = area(r.kontur) / 10000;
    const dev = ((m2 - r.flaechePlan) / r.flaechePlan) * 100;
    ok(`Fläche: ${r.name}`, Math.abs(dev) <= 3, `${fmt(m2, 2)} m² · Plan ${fmt(r.flaechePlan, 2)} m² · ${dev >= 0 ? '+' : ''}${fmt(dev, 1)} %`);
  }

  // 3. Räume an der Ostfassade liegen auf der Fassadenlinie
  const A = apt.fassadeOst.von, B = apt.fassadeOst.bis;
  for (const r of apt.raeume) {
    const pts = r.kontur.filter((p) => p[0] > 1150 && p[1] >= 0);
    if (!pts.length) continue;
    const dmax = Math.max(...pts.map((p) => distSeg(p, A, B)));
    ok(`Fassade: ${r.name} an der Ostfassade`, dmax < 0.5, `max. ${fmt(dmax, 2)} cm neben der Linie`);
  }

  // 4. Türen und Fenster sitzen in einer Wand
  const walls = apt.waende.map((w) => w.kontur);
  for (const d of geo.doors) {
    const [x1, y1, x2, y2] = d.g.opening, c = [(x1 + x2) / 2, (y1 + y2) / 2];
    ok(`Tür: ${d.t.name}`, walls.some((w) => pointInPoly(c, w)), `Öffnung ${fmt(x1)}/${fmt(y1)}–${fmt(x2)}/${fmt(y2)}`);
  }
  for (const f of apt.fenster) {
    let c;
    if (f.wand === 'nord') c = [(f.von + f.bis) / 2, -25];
    else { const y = (f.von + f.bis) / 2; c = [geo.fac.xAt(y) + geo.fac.n[0] * 25, y + geo.fac.n[1] * 25]; }
    ok(`Fenster: ${f.id}`, walls.some((w) => pointInPoly(c, w)), `${f.wand}, ${fmt(f.von)}–${fmt(f.bis)}`);
  }
  return res;
}

export function logTests(res) {
  const failed = res.filter((r) => !r.ok);
  const head = `Wohnung Tür 18 · Abnahmetests: ${res.length - failed.length}/${res.length} bestanden`;
  if (console.groupCollapsed) console.groupCollapsed(head); else console.log(head);
  console.table(res.map((r) => ({ Test: r.test, OK: r.ok ? '✓' : '✗', Detail: r.detail })));
  if (console.groupEnd) console.groupEnd();
  if (failed.length) console.warn('Fehlgeschlagen:', failed.map((f) => f.test + ' – ' + f.detail));
  return failed.length === 0;
}
