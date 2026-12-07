// Export (JSON, SVG, PNG), Import, Dialoge, Druck.
import { esc } from './render.js';

const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
const $ = (s) => document.querySelector(s);

export function dialog(title, bodyHtml, buttons = [{ label: 'Schließen', value: 'close' }]) {
  const dlg = $('#dlg');
  $('#dlg-title').textContent = title;
  $('#dlg-body').innerHTML = bodyHtml;
  const bb = $('#dlg-btns');
  bb.innerHTML = '';
  return new Promise((resolve) => {
    for (const b of buttons) {
      const el = document.createElement('button');
      el.type = b.keepOpen ? 'button' : 'submit';
      el.value = b.value; el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      if (b.onClick) el.addEventListener('click', b.onClick);
      bb.appendChild(el);
    }
    dlg.onclose = () => resolve(dlg.returnValue);
    dlg.returnValue = '';
    dlg.showModal();
  });
}

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400);
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('In die Zwischenablage kopiert'); }
  catch { toast('Kopieren nicht möglich, bitte markieren und kopieren'); }
}

function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Text-Datei: lokal Download, in eingebetteter Ansicht Dialog zum Kopieren.
export function offerText(name, text, mime, title) {
  if (!framed) { download(name, new Blob([text], { type: mime })); toast(`${name} gespeichert`); return; }
  dialog(title, `<p>In dieser eingebetteten Ansicht sind Downloads gesperrt. Inhalt kopieren und als <b>${esc(name)}</b> speichern.</p><textarea readonly id="dlg-text"></textarea>`,
    [{ label: 'Kopieren', value: 'copy', keepOpen: true, cls: 'primary', onClick: () => copy(text) }, { label: 'Schließen', value: 'close' }]);
  $('#dlg-text').value = text;
}

export function svgString(svg, viewBox) {
  const c = svg.cloneNode(true);
  c.querySelector('#lay-sel')?.remove();
  const vb = (viewBox || svg.getAttribute('viewBox')).split(/[ ,]+/).map(Number);
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  c.setAttribute('viewBox', vb.join(' '));
  const r = svg.getBoundingClientRect();
  c.setAttribute('width', Math.round(r.width));
  c.setAttribute('height', Math.round(r.height));
  c.removeAttribute('class');
  c.setAttribute('class', svg.getAttribute('class') || '');
  c.style.background = '#fff';
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(c);
}

export function exportSvg(svg) {
  offerText(`wohnung-tuer18-${today()}.svg`, svgString(svg), 'image/svg+xml', 'SVG exportieren');
}

export async function exportPng(svg) {
  const r = svg.getBoundingClientRect();
  const scale = 2;
  const text = svgString(svg);
  const img = new Image();
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try {
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = Math.round(r.width * scale); cv.height = Math.round(r.height * scale);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    const name = `wohnung-tuer18-${today()}.png`;
    if (!framed) {
      cv.toBlob((b) => { download(name, b); toast(`${name} gespeichert`); }, 'image/png');
    } else {
      dialog('PNG exportieren', `<p>Downloads sind hier gesperrt. Bild gedrückt halten oder mit Rechtsklick sichern.</p><img alt="Grundriss als PNG" src="${cv.toDataURL('image/png')}">`);
    }
  } catch (e) {
    toast('PNG-Export fehlgeschlagen');
    console.error(e);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function pickFile(input) {
  return new Promise((resolve) => {
    input.value = '';
    input.onchange = () => {
      const f = input.files[0];
      if (!f) return resolve(null);
      const rd = new FileReader();
      rd.onload = () => resolve(String(rd.result));
      rd.onerror = () => resolve(null);
      rd.readAsText(f);
    };
    input.click();
  });
}

export { framed };
