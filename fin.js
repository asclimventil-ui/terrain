/* Fin de chantier : en un appui, le dossier du client déjà rempli
   (rapport de fin de chantier avec mise en service et photos, PV de réception, contrat d'entretien, CERFA 15497),
   dans la trame des devis AS ClimVentil, puis envoi par mail et WhatsApp. Gérant et administratrice seulement. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fs = () => firebase.firestore();
  const toast = (m) => { if (typeof window.toast === 'function') return window.toast(m); const t = document.createElement('div'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#222;color:#fff;padding:12px 16px;border-radius:12px;z-index:100000;font-size:15px;max-width:90vw'; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); };
  const FIN_URL = 'https://asclimventil-ui.github.io/terrain/fin.html?t=';
  const TARIF0 = { mono: 150, multiG: 150, multiUI: 50, vrvG: 300, vrvUI: 40 };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtD = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s || ''); };
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const num = (v) => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : 0; };
  const eur = (v) => { const [a, b] = (Math.round(v * 100) / 100).toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + b + ' €'; };
  const tok = () => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(20)); r.forEach((x) => { s += a[x % a.length]; }); return s; };
  const TYPES_INST = ['Mono-split', 'Multi-split', 'VRV / DRV'];
  const CHECK0 = ['Liaisons frigorifiques brasées sous azote', 'Épreuve à l\'azote réalisée et tenue OK', 'Tirage au vide réalisé', 'Ouverture des vannes et mise en service', 'Essais en froid et en chaud OK', 'Évacuation des condensats contrôlée', 'Raccordements électriques et protections contrôlés', 'Télécommandes réglées et fonctionnement expliqué au client', 'Chantier nettoyé, emballages et déchets évacués'];

  let cfg = null;
  const getCfg = async (fresh) => { if (cfg && !fresh) return cfg; try { const d = await fs().doc('config/fin').get(); cfg = { ...TARIF0, ...(d.exists ? d.data() : {}) }; } catch (e) { cfg = { ...TARIF0 }; } return cfg; };
  const getAvis = async () => { try { const a = await fs().doc('config/avis').get(); if (a.exists && a.data().url) return a.data().url; const b = await fs().doc('config/app').get(); return (b.exists && b.data().avis) || ''; } catch (e) { return ''; } };
  const getTampon = async () => { try { const d = await fs().doc('config/tampon').get(); return (d.exists && d.data().img) || ''; } catch (e) { return ''; } };

  // ---------- prix du contrat d'entretien ----------
  function tarif(type, ui, g, T) {
    ui = Math.max(0, Math.round(num(ui))); g = Math.max(0, Math.round(num(g)));
    let L = [];
    if (type === 'Mono-split') { const n = Math.max(1, ui, g); L = [{ d: 'Entretien annuel climatisation mono-split (1 unité intérieure + 1 groupe extérieur)', q: n, u: 'u', pu: num(T.mono) }]; }
    else if (type === 'Multi-split') { const G = Math.max(1, g), x = Math.max(0, ui - G); L = [{ d: 'Entretien annuel multi-split : groupe extérieur et 1re unité intérieure', q: G, u: 'u', pu: num(T.multiG) }]; if (x) L.push({ d: 'Entretien unité intérieure supplémentaire', q: x, u: 'u', pu: num(T.multiUI) }); }
    else { const G = Math.max(1, g); L = [{ d: 'Entretien annuel VRV / DRV : groupe extérieur', q: G, u: 'u', pu: num(T.vrvG) }]; if (ui) L.push({ d: 'Entretien unité intérieure VRV / DRV', q: ui, u: 'u', pu: num(T.vrvUI) }); }
    return { L, ht: L.reduce((s, l) => s + l.q * l.pu, 0) };
  }
  const instTxt = (D) => `${D.type.toLowerCase()} : ${D.g || 0} groupe${num(D.g) > 1 ? 's' : ''} extérieur${num(D.g) > 1 ? 's' : ''}, ${D.ui || 0} unité${num(D.ui) > 1 ? 's' : ''} intérieure${num(D.ui) > 1 ? 's' : ''}`;

  // ---------- bibliothèques ----------
  const script = (srcs) => new Promise((ok, ko) => { const go = (i) => { if (i >= srcs.length) return ko(new Error('Module indisponible : vérifie la connexion')); const s = document.createElement('script'); s.src = srcs[i]; s.onload = () => ok(); s.onerror = () => { s.remove(); go(i + 1); }; document.head.appendChild(s); }; go(0); });
  let libP = null;
  const FONT = 'https://cdn.jsdelivr.net/gh/googlefonts/opensans@main/fonts/ttf/';
  const libs = () => libP || (libP = (async () => {
    if (!window.PDFLib) await script(['vendor/pdf-lib.min.js', 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js']);
    if (!window.fontkit) await script(['vendor/fontkit.umd.min.js', 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js']);
    const bin = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error('Fichier introuvable : ' + u.split('/').pop()); return r.arrayBuffer(); });
    const [R, B, lg] = await Promise.all([FONT + 'OpenSans-Regular.ttf', FONT + 'OpenSans-Bold.ttf', 'logo.png'].map(bin));
    return { L: window.PDFLib, fk: window.fontkit, R, B, lg, soc: dataBytes(SOC) };
  })().catch((e) => { libP = null; throw e; }));
  const SOC = 'data:image/jpeg;base64,' +
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCABhAGoDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD2SiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK5vXrnVNStII9AljaC5JSS4T5inY9xjjPOeCAO9AGhe+I9Ns5PK87z5iHIih+YkoMsPQHp+dY8fj61meFo7C5MD4LzAbhGMsDnGeflGPXNX7LwnYQwRC6RJpUbzDsXy08zbtZgo6BsAkcjNbUUMUK7Yo0QYxhVAoA5SHxvO6R3EmlmOAxB5VZmWSNjJsxtK8+vXpWrYeKNOvXEUjG0lYBkjnKgupXcGGCRjbz7VsFVbqAfqKxNQ8IaPexYjtIraUEMkkaAbWBznHQ8gZHccUAbnbOaK57w5ba1Y3M9nqdw1xHHucXDLnzyzEjB/hCgAbff0roaACiiigAooooAKKKKAOZ8X6k6JFpds/wC8ugyOqJuc5B2qORjJ6nOQOfetLw9olvoemJbwx7ZHAaZs5Lv3JPc9s96yNMSS68ZXcoiVbYqJhMlwZFuP4F+XGF27T/ia39Vv10zTbi9fkQoWx6nsPzppNuyFKSim2ZviLxVa6Cgjx510wysQPQepPauEvPGWuXjki7NuvZIRtA/HrWPdXUt5dSXNw5aSRizE11Og+BJdQtku9Qme3ikGUjQfOR6nPSvbjRoYaHNU1Z83PEYnF1HGlov63Mm38V67byB11GV8' +
    'fwyYYH867Lw743h1OVbS/Rbe4bhWB+Rz/Q1m6t8PooLR57C8bdGCxScjBH17V55cXLBjGmVIOCe+aHDD4iDcVZhGeLwtRKbuj1rX/F0dgxtrHbLcA/Mx5VP8TW1pOox6rp0d1HxuGGX+63cV4/YXBuLYFvvLwxrtfAl6UurixJO2RfMUe44Nc9fCQhRvHdF4TMas8XyVNnp6HcUUdqK8s+iCiiigApGOFPGeKWigDlPBUkE7XbrI7SRhYwjxSIYk5IUbicjJPSpvH7MPDEm3oZUB+mapeF7iGw8RXmkSFPtA3F2SBI1b5sryOWOD3x7V0Ov6cdV0W6tFxvdPkz/eHIrSlJRqRb7mOIi50pRXY8hsUjk1C2SY4jaVQx9s817aAAgAHAHFeGsjRyMjqUdDgg9QRXf6B47tWto7fVnMUyDb52Mq/ucdDXrZhRnUSlHU8LLK8KTlCelyt4xvdTN2bWdDFaZ/dheRJ7k/0rzzUwBfPjvjNep6/wCLtBlsJIExfsw+VFBAB9c9vwryq7ik81pSdwY5z6VeG5vZWcbWMcTGKxDkp81/wLmjE7ZR2yK7DwcSPEcWO6Pn8q5bTITDbbjwXOfwrs/A1qZNUmuv4YY9v4n/APVWmIdqErnHhlz42PL3/I72ijtRXzx9qFFFFABRRRQBy3iawnS+h1KB7xtvzCKFS6CVeULKOSD93gj3rpYWkkt43lj8uRlBZM52nHIqSsiDxZ4eutT/ALMg1mzkvN23yVlBYnuB6mgDH8U+DBqcjX2nlUuT99Dwsnv7GuBu9NvrCQx3drLCR/eXj869Vj8XeHptWOkxaxaPehtvkiQZLenoT7daXU/E/h/SrtbPUtWs7ed8YilkGeemR2/Gu6hjp0lyvVHmYjLadaXMnZnksFrcXLhLeCSVj0CKTXYeHfAkzypdawgSMcrb9S3+96D2rprvxX4b0zUE0+61eyt7l8YjLgEZ6Z9M+9F54z8M6ddyWl5rllBPGcPG8oBXjP8AWqq4+pNWirEUMrp05c03cwtf8HyRMbnS4y6H70A6r9Pb2rpPD+lDSdLSBsGVvnkP+0e34VXuPGnhizuPs9zrllFLhTsaUA4IBH5gg1NqHirQNKuktb/V7S2ncAiOSUA4PT6fjXNPEVJwUJPQ6aWCo0qrqwWrNaikBDKCDkHkEUtYHaFFFFABRVH+0ZP+gdef98r/AI0f2jJ/0Drz/vlf8adhcyLcv+rbCFztPyg9favJtB0bXrLW4LPSdJ1GwsWkk+0LqEcLpArA5Mco+YnJr07+0ZP+gbd/98r/AI0f2jL/ANA27/75X/GiwcyPKo/DmtTeHrHwkPCrW17bXiyPq/y+XgOSZA33iSO1bVvZ6h4d8Tay134Tm1waldCaC8iVGwvHytu+7iu7/tGX/oG3f/fK/wCNH9oy/wDQMu/++V/xosLmR5leaLq9jD4j0h/CkmqzazcPLbagNhVA/TeTypWtq58K3UWu+DFkslu1sYXj' +
    'vpxGGXPlgAse/I4zXZ/2jL/0DLv8l/xo/tGb/oGXn5L/APFUWDmR5rqGl6vY/EbVNRTR9UnspZIDGLS3ieOVVUAg7+g7cVetbTUPD/iXWXu/CMutjU7oTwXcao21D/A277u2u7/tGb/oGXn5L/8AFUf2lN/0C7z8l/8AiqLBzIvKSVBIxkdPSlqh/aU3/QLvPyX/AOKo/tKb/oF3n5L/APFUWDmRfoqh/aU3/QLvPyT/AOKo/tKb/oF3n5J/8VRYOZF+iiikMKO9FFAxO9LRRQAUUUUgCiiimAGiiihgFFFFCA//2Q==';
  let qrP = null;
  const qrPng = async (text) => {
    if (!window.qrcode) await (qrP || (qrP = script(['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js']).catch((e) => { qrP = null; throw e; })));
    const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), s = 8, m = 2, c = document.createElement('canvas'); c.width = c.height = (n + 2 * m) * s; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + m) * s, (r + m) * s, s, s);
    return c.toDataURL('image/png');
  };
  const dataBytes = (u) => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };

  // ---------- la trame des devis AS ClimVentil ----------
  const PW = 595.28, PH = 841.89, X0 = 15.7, X1 = 578.7;
  async function trame(A, meta) {
    const { L } = A, doc = await L.PDFDocument.create(); doc.registerFontkit(A.fk);
    const R = await doc.embedFont(A.R, { subset: true }), B = await doc.embedFont(A.B, { subset: true }), H = await doc.embedFont(L.StandardFonts.Helvetica), HB = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const lg = await doc.embedPng(A.lg), soc = await doc.embedJpg(A.soc);
    const C = { blue: L.rgb(74 / 255, 144 / 255, 226 / 255), dark: L.rgb(11 / 255, 79 / 255, 138 / 255), ink: L.rgb(0, 0, 0), grey: L.rgb(.36, .36, .36), light: L.rgb(200 / 255, 221 / 255, 246 / 255), sep: L.rgb(.91, .91, .91), white: L.rgb(1, 1, 1) };
    const clean = (s) => String(s ?? '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\t/g, ' ').replace(/[^\n\x20-\x7E\xA0-\u017f–—‘’“”•…€°·«»]/g, '');
    const pages = []; let pg = null;
    const T = (s, x, top, sz, f = R, c = C.ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? x - w : al === 'c' ? x - w / 2 : x, y: PH - top - sz * .95, size: sz, font: f, color: c }); return w; };
    const W = (s, f, sz, w) => { const out = []; clean(s).split('\n').forEach((par) => { let cur = ''; par.split(/\s+/).filter(Boolean).forEach((wd) => { const t = cur ? cur + ' ' + wd : wd; if (f.widthOfTextAtSize(t, sz) <= w) cur = t; else { if (cur) out.push(cur); cur = wd; } }); out.push(cur); }); return out; };
    const rr = (x, top, w, h, r, o) => { const p = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - (o.sq ? 0 : r)} ${o.sq ? `H 0` : `A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r}`} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`; pg.drawSvgPath(p, { x, y: PH - top, color: o.fill, borderColor: o.border, borderWidth: o.bw || 0, opacity: o.op ?? 1, borderOpacity: 1 }); };
    const page = () => { pg = doc.addPage([PW, PH]); pages.push(pg); pg.drawImage(lg, { x: 159.1, y: PH - 637.1, width: 280.3, height: 282.2, opacity: .17 }); return pg; };
    const header = (m) => {
      pg.drawImage(lg, { x: 31, y: PH - 30 - 86, width: 86, height: 86 });
      T('AS ClimVentil', 143.2, 50.5, 11, B, C.blue); ['3 Rue du Mont Cassin', '94480 Ablon-sur-Seine', 'asclimventil@yahoo.com', '06 99 09 58 97'].forEach((l, k) => T(l, 143.2, 65 + k * 10.5, 10.5));
      const rx = Math.min(468.4, 579 - Math.max(B.widthOfTextAtSize(clean(m.no), 10.5), ...(m.dates || []).map((l) => R.widthOfTextAtSize(clean(l), 8.2))));
      T(m.no, rx, 22.4, 10.5, B, C.blue); (m.dates || []).forEach((l, k) => T(l, rx, 42.7 + k * 11.2, 8.2));
      const cl = [...W(m.adr || '', R, 9.5, 220)].slice(0, 3), bh = Math.max(57, 26 + cl.length * 10.5 + 8);
      rr(293, 140.4, 244, bh, 4, { border: C.blue, bw: .8 }); T(m.client || '', 303, 148.7, 9.5, B); cl.forEach((l, k) => T(l, 303, 165.2 + k * 10.5, 9.5));
      if (m.ref) T(m.ref, X0, 214.3, 10.5, B, C.blue);
      T(m.titre, PW / 2, 246.9, 16.5, B, C.dark, 'c'); if (m.sous) W(m.sous, B, 12, 520).slice(0, 2).forEach((l, k) => T(l, PW / 2, 276.4 + k * 16, 12, B, C.ink, 'c'));
      T('AS CLIMVENTIL · Climatisation · Ventilation · Froid · Île-de-France', PW / 2, m.sous && W(m.sous, B, 12, 520).length > 1 ? 315 : 299.8, 9.8, R, C.grey, 'c');
      return m.sous && W(m.sous, B, 12, 520).length > 1 ? 345 : 329.7;
    };
    const h2 = (s, t) => { T(s, X0, t, 12, B, C.dark); return t + 23.4; };
    const para = (s, t, lim = 610) => { W(s, R, 9.8, X1 - X0).forEach((l) => { if (t < lim) { T(l, X0, t, 9.8); t += 14.2; } }); return t + 6.8; };
    const bullets = (L, t, lim = 610) => { L.forEach((s) => { const ls = W(s, R, 9.8, X1 - 45.7); if (t + ls.length * 14.2 > lim) return; pg.drawCircle({ x: 34.5, y: PH - t - 6.6, size: 1.9, color: C.ink }); ls.forEach((l, k) => T(l, 45.7, t + k * 14.2, 9.8)); t += ls.length * 14.2 + 1; }); return t + 10; };
    const interloc = () => {
      pg.drawLine({ start: { x: 15.8, y: PH - 623.6 }, end: { x: X1, y: PH - 623.6 }, thickness: 1.6, color: C.dark });
      const a = 'Votre interlocuteur : André Filipe GOUVEIA DA SILVA', b = ' – Président', wa = B.widthOfTextAtSize(a, 9.8), wb = R.widthOfTextAtSize(b, 9.8), x = PW / 2 - (wa + wb) / 2;
      T(a, x, 633.6, 9.8, B); T(b, x + wa, 633.6, 9.8); T('06 99 09 58 97 · asclimventil@yahoo.com', PW / 2, 649.3, 9.8, R, C.ink, 'c'); T('Attestation de capacité fluides n° ACO / SQ025651-001 (SOCOTEC, cat. I)', PW / 2, 665.2, 8.2, R, C.grey, 'c');
    };
    const adresse = (t = 32.2) => { const a = 'Adresse des travaux : '; const w = T(a, X0, t, 8.2, B); T(meta.adr || '', X0 + w, t, 8.2); return 54.7; };
    // tableau façon « Désignation » : cols = [{l, x, al, w}]
    const table = (cols, rows, t, opt = {}) => {
      const head = () => { rr(15.8, t, 563, 24.5, 6, { fill: C.blue, sq: 1 }); cols.forEach((c) => T(c.l, c.al === 'r' ? c.x : c.al === 'c' ? c.x : c.x, t + 6.7, 9, B, C.white, c.al)); t += 29.2; };
      head();
      rows.forEach((r) => {
        const ls = W(r[0], r.b ? B : R, 9, cols[0].w || 330); const h = ls.length * 11.2 + 6.8;
        if (t + h > (opt.lim || 770)) { page(); t = 32; head(); }
        ls.forEach((l, k) => T(l, 28.5, t + k * 11.2, 9, r.b ? B : R));
        cols.slice(1).forEach((c, k) => { const v = r[k + 1]; if (v != null && v !== '') T(v, c.x, t, 9, R, c.color && c.color(v) || C.ink, c.al); });
        t += h; pg.drawLine({ start: { x: 15.8, y: PH - t + 2 }, end: { x: X1, y: PH - t + 2 }, thickness: .7, color: C.sep }); t += 5.4;
      });
      return t + 8;
    };
    const box = (title, lines, top, w = 327, x = 15.8) => { // encadré « Coordonnées bancaires »
      const h = 23 + 10 + lines.length * 11.3 + 6; rr(x, top, w, h, 6, { border: C.light, bw: 1 }); rr(x + .5, top + .5, w - 1, 22.5, 6, { fill: C.light, sq: 1 });
      T(title, x + 9.7, top + 5.4, 8.2, B); lines.forEach((l, k) => { if (Array.isArray(l)) { const wb = T(l[0], x + 9.7, top + 27.3 + k * 11.3, 8.2, B); T(l[1], x + 9.7 + wb, top + 27.3 + k * 11.3, 8.2); } else T(l, x + 9.7, top + 27.3 + k * 11.3, 8.2); }); return top + h;
    };
    const sigBox = async (title, sub, top, x, w, img, name) => {
      rr(x, top, w, 105, 7, { border: C.ink, bw: .8 }); T(title, x + 8.2, top + 8.1, 8.2, B); if (sub) T(sub, x + 8.2, top + 19.3, 8.2);
      if (img) { try { const im = await doc.embedPng(typeof img === 'string' ? dataBytes(img) : img); const hh = 66, ww = Math.min(w - 20, hh * im.width / im.height); pg.drawImage(im, { x: x + (w - ww) / 2, y: PH - top - 100 + (name ? 12 : 4), width: ww, height: hh }); } catch (e) {} }
      if (name) T(name, x + 8.2, top + 92, 8.2, R, C.grey);
    };
    // CGV des devis : même mise en page (en-tête « AS ClimVentil », articles en bleu soulignés, texte justifié)
    const cgv = (txt) => {
      const cb = L.rgb(46 / 255, 116 / 255, 181 / 255), SZ = 8.4, LH = 12.3, XL = 68, XR = 542, top0 = 58, bot = 770;
      let t = 0;
      const np = () => { page(); pg.__cgv = 1; const wa = B.widthOfTextAtSize('AS ', 17.5); T('AS', 8, 13, 17.5, B, C.blue); T('ClimVentil', 8 + wa, 16.6, 14, B, C.blue); t = top0; };
      const words = (s) => { const out = []; let bold = false; s.split(/(\*\*)/).forEach((part) => { if (part === '**') { bold = !bold; return; } part.split(/\s+/).filter(Boolean).forEach((w) => out.push({ w: clean(w), f: bold ? B : R })); }); return out; };
      const flow = (s, x, w) => {
        const ws = words(s), sp = R.widthOfTextAtSize(' ', SZ); let line = [], lw = 0;
        const draw = (last) => { if (t + LH > bot) np(); const nat = line.reduce((a, o) => a + o.f.widthOfTextAtSize(o.w, SZ), 0); const gap = !last && line.length > 1 ? (w - nat) / (line.length - 1) : sp; let xx = x; line.forEach((o) => { pg.drawText(o.w, { x: xx, y: PH - t - SZ * .95, size: SZ, font: o.f, color: C.ink }); xx += o.f.widthOfTextAtSize(o.w, SZ) + gap; }); t += LH; };
        ws.forEach((o) => { const ow = o.f.widthOfTextAtSize(o.w, SZ); if (line.length && lw + sp + ow > w) { draw(false); line = []; lw = 0; } lw += (line.length ? sp : 0) + ow; line.push(o); });
        if (line.length) draw(true);
      };
      np();
      const ti = 'CONDITIONS GENERALES DE VENTE :', tw = B.widthOfTextAtSize(ti, 9.6);
      pg.drawText(ti, { x: PW / 2 - tw / 2, y: PH - t - 9.1, size: 9.6, font: B, color: C.ink, ySkew: L.degrees(10) }); pg.drawLine({ start: { x: PW / 2 - tw / 2, y: PH - t - 11 }, end: { x: PW / 2 + tw / 2 + 1, y: PH - t - 11 }, thickness: .6, color: C.ink }); t += 28;
      txt.split('\n').forEach((ln) => {
        if (ln.startsWith('# ')) { if (t + 50 > bot) np(); else if (t > top0 + 5) t += 12; T(ln.slice(2), XL, t, 10, R, cb); pg.drawLine({ start: { x: XL, y: PH - t - 13.2 }, end: { x: XL + R.widthOfTextAtSize(clean(ln.slice(2)), 10), y: PH - t - 13.2 }, thickness: .5, color: cb }); t += 22; }
        else if (ln.startsWith('- ')) { if (t + LH > bot) np(); pg.drawCircle({ x: XL + 9, y: PH - t - 5.2, size: 1.6, color: C.ink }); flow(ln.slice(2), XL + 21, XR - XL - 21); t += 1.5; }
        else { flow(ln, XL, XR - XL); t += 5; }
      });
    };
    const footer = () => pages.forEach((p, k) => { pg = p;
      if (p.__cgv) { [['AS ClimVentil', 790.5], ['3 rue du Mont Cassin - 94480 Ablon sur Seine - Tél : 06.99.09.58.97 - @ : asclimventil@yahoo.com', 798.5], ['SASU au Capital de 30 000 € - SIRET : 89511600200018 – APE 4322B – N° TVA Intraco : FR18895116002', 806.5]].forEach(([l, y]) => T(l, PW / 2, y, 6.6, R, C.ink, 'c')); const s = (k + 1) + ' / ' + pages.length; T(s, 563, 820, 6, R, C.ink, 'r'); return; }
      p.drawLine({ start: { x: 15, y: PH - 780.6 }, end: { x: 580.3, y: PH - 780.6 }, thickness: .7, color: C.blue });
      p.drawImage(soc, { x: 20, y: PH - 826, width: 26, height: 23.7 });
      const w = HB.widthOfTextAtSize('AS ClimVentil', 6); p.drawText('AS ClimVentil', { x: 66.7, y: PH - 811.3, size: 6, font: HB, color: C.ink }); p.drawText(' SASU au capital de 30 000€ - SIRET 89511600200018 - N° de TVA : FR18895116002', { x: 66.7 + w, y: PH - 811.3, size: 6, font: H, color: C.ink });
      p.drawText('3 Rue du Mont Cassin 94480 Ablon-sur-Seine - asclimventil@yahoo.com', { x: 66.7, y: PH - 818.1, size: 6, font: H, color: C.ink });
      const s = (k + 1) + ' / ' + pages.length; p.drawText(s, { x: 580.3 - H.widthOfTextAtSize(s, 6.5), y: PH - 827.5, size: 6.5, font: H, color: C.ink });
    });
    return { L, doc, C, R, B, H, T, W, rr, page, header, cgv, h2, para, bullets, interloc, adresse, table, box, sigBox, footer, pages, get pg() { return pg; }, set pg(v) { pg = v; } };
  }

  const CGV = [
    "# Article 1 – Objet",
    "Les présentes conditions générales de vente (CGV) s'appliquent à toutes les prestations réalisées par AS CLIMVENTIL : fourniture et pose de climatisation, ventilation et pompes à chaleur air/air, dépannage, mise en service, entretien et travaux associés. Elles s'appliquent aux clients professionnels comme aux particuliers. La signature du devis vaut acceptation des présentes CGV.",
    "# Article 2 – Devis et commande",
    "- Chaque intervention fait l'objet d'un devis détaillé, gratuit sauf mention contraire.",
    "- Le devis est valable pendant la durée indiquée sur celui-ci (30 jours par défaut).",
    "- La commande est ferme à la réception du devis daté et signé avec la mention « Bon pour accord » et au versement de l'acompte.",
    "- Le devis est établi d'après les informations données par le client et la visite du chantier. Toute modification demandée en cours de chantier, ou tout imprévu (contrainte technique non visible, accès difficile, longueur de liaison plus importante…), fera l'objet d'un avenant ou d'un devis complémentaire signé avant exécution.",
    "# Article 3 – Prix",
    "- Les prix sont indiqués en euros, hors taxes (HT), avec le taux de TVA applicable au moment de la facturation.",
    "- Pour les travaux réalisés en sous-traitance pour une entreprise du bâtiment, la TVA est autoliquidée par le donneur d'ordre (article 283-2 nonies du Code général des impôts).",
    "- Le taux de TVA réduit ne s'applique que si le client remplit les conditions prévues par la loi et remet l'attestation correspondante. À défaut, la TVA au taux normal sera appliquée.",
    "- Les prix du matériel dépendent des tarifs fournisseurs. En cas de hausse importante du matériel ou du fluide frigorigène après la date de validité du devis, AS CLIMVENTIL pourra proposer un devis réactualisé.",
    "# Article 4 – Conditions de paiement",
    "- **Acompte de 40 %** du montant TTC à la signature du devis.",
    "- **Solde** à la fin des travaux, à la mise en service de l'installation.",
    "- Paiement par virement bancaire (en indiquant la référence du devis ou de la facture) ou par chèque. Aucun escompte n'est accordé pour paiement anticipé.",
    "- **Retard de paiement – clients professionnels :** pénalités de retard égales au taux de la BCE majoré de 10 points, et indemnité forfaitaire de 40 € pour frais de recouvrement (articles L441-10 et D441-5 du Code de commerce).",
    "- **Retard de paiement – particuliers :** intérêts de retard au taux légal, après mise en demeure.",
    "- En cas de non-paiement, AS CLIMVENTIL peut suspendre les travaux ou la mise en service jusqu'au règlement.",
    "# Article 5 – Délais d'intervention",
    "Les délais indiqués sur le devis sont donnés à titre indicatif. Ils dépendent notamment de la disponibilité du matériel chez les fournisseurs, de l'accès au chantier et des conditions météo. Un retard ne peut pas entraîner l'annulation de la commande ni le versement d'indemnités, sauf faute grave d'AS CLIMVENTIL. Le client est prévenu dès que possible de tout décalage.",
    "# Article 6 – Obligations du client",
    "Le client s'engage à :",
    "- Donner libre accès au chantier aux dates prévues, avec des locaux dégagés (meubles déplacés, objets fragiles protégés).",
    "- Obtenir les autorisations nécessaires avant les travaux : accord de la copropriété ou du bailleur, déclaration préalable en mairie si besoin, en particulier pour les groupes extérieurs en façade.",
    "- Mettre à disposition l'eau et l'électricité nécessaires au chantier.",
    "- Disposer d'une installation électrique conforme, sauf si l'alimentation et les protections sont prévues au devis.",
    "- Signaler toute particularité du bâtiment : présence d'amiante, réseaux encastrés (eau, gaz, électricité), murs fragiles.",
    "Si le chantier ne peut pas être réalisé à la date prévue à cause du client, le déplacement et le temps perdu pourront être facturés.",
    "# Article 7 – Travaux non compris",
    "Sauf mention contraire sur le devis, ne sont pas compris : les travaux de maçonnerie, de peinture et de plâtrerie (hors rebouchage des carottages), l'alimentation électrique depuis le tableau et les protections, les démarches administratives, les plans de récolement, l'équilibrage des réseaux de ventilation, et tout travail non mentionné dans le devis.",
    "# Article 8 – Fin des travaux et réception",
    "- À la fin des travaux, AS CLIMVENTIL réalise les essais et la mise en service de l'installation et remet un PV d'essais et de mise en service.",
    "- La réception est faite en présence du client. Les éventuelles réserves doivent être notées par écrit sur le PV de réception. Elles sont levées dans un délai convenu entre les deux parties.",
    "- La mise en service de l'installation par le client, ou le paiement du solde sans réserve écrite, vaut réception des travaux sans réserve.",
    "- Le client reçoit une explication du fonctionnement de l'installation et les notices du fabricant.",
    "# Article 9 – Réserve de propriété",
    "Le matériel fourni reste la propriété d'AS CLIMVENTIL jusqu'au paiement complet du prix. Jusqu'à ce paiement, le client en a la garde et la responsabilité. En cas de non-paiement, AS CLIMVENTIL peut reprendre le matériel installé.",
    "# Article 10 – Garanties",
    "- **Matériel :** garantie du fabricant, selon les conditions et la durée fixées par chaque marque (Mitsubishi Electric, Daikin…). Les pièces sont garanties, la main d'œuvre de remplacement est facturée sauf mention contraire.",
    "- **Garanties légales de construction :** garantie de parfait achèvement (1 an), garantie de bon fonctionnement des équipements (2 ans), et garantie décennale lorsqu'elle s'applique.",
    "- **Particuliers :** garantie légale de conformité et garantie des vices cachés prévues par la loi.",
    "- **Exclusions :** les garanties ne s'appliquent pas en cas de défaut d'entretien, de mauvaise utilisation, de modification ou de réparation par une autre entreprise, de problème d'alimentation électrique, de dégâts causés par l'environnement (choc, gel, inondation, foudre) ou d'usure normale.",
    "# Article 11 – Entretien et fluides frigorigènes",
    "- Un entretien annuel est recommandé pour garder la garantie du fabricant, le bon fonctionnement et une consommation normale de l'installation. Il peut faire l'objet d'un contrat d'entretien sur devis séparé.",
    "- Lorsque la réglementation l'impose (selon la quantité de fluide), le contrôle d'étanchéité périodique est à la charge du détenteur de l'installation.",
    "- Toute manipulation de fluide frigorigène est réalisée par AS CLIMVENTIL, titulaire de l'attestation de capacité. Le fluide récupéré est repris et traité dans une filière agréée, avec la fiche d'intervention CERFA 15497.",
    "# Article 12 – Droit de rétractation (particuliers)",
    "Lorsque le contrat est signé à distance ou au domicile du client (hors des locaux de l'entreprise), le particulier dispose d'un délai de 14 jours pour se rétracter, sans avoir à se justifier, à l'aide du formulaire de rétractation joint au devis. Si le client demande expressément que les travaux commencent avant la fin de ce délai, il devra payer les travaux déjà réalisés en cas de rétractation.",
    "# Article 13 – Force majeure",
    "AS CLIMVENTIL n'est pas responsable d'un retard ou d'une impossibilité d'exécuter les travaux dus à un cas de force majeure : intempéries, rupture d'approvisionnement des fournisseurs, grève, épidémie, catastrophe naturelle, ou tout événement imprévisible et indépendant de sa volonté.",
    "# Article 14 – Assurances",
    "AS CLIMVENTIL est assurée en responsabilité civile professionnelle et en garantie décennale auprès de : GROUPAMA. L'attestation d'assurance est fournie sur simple demande.",
    "# Article 15 – Données personnelles",
    "Les informations du client (nom, adresse, téléphone, e-mail) servent uniquement à la gestion des devis, des travaux, des factures et des entretiens. Elles ne sont jamais vendues ni transmises à des tiers, sauf obligation légale. Le client peut demander à tout moment l'accès, la modification ou la suppression de ses données par e-mail à asclimventil@yahoo.com",
    "# Article 16 – Médiation et litiges",
    "- En cas de désaccord, le client et AS CLIMVENTIL recherchent d'abord une solution à l'amiable.",
    "- **Particuliers :** le client peut recourir gratuitement au médiateur de la consommation",
    "- Les présentes CGV sont soumises au droit français. Pour les clients professionnels, tout litige relève du tribunal compétent du ressort du siège social d'AS CLIMVENTIL (Créteil). Pour les particuliers, le tribunal compétent est désigné selon les règles légales."
  ].join('\n');

  // ---------- 1. rapport de fin de chantier ----------
  async function pdfRapport(A, D) {
    const P = await trame(A, { adr: D.adresse });
    P.page(); let t = P.header({ no: 'Rapport N°/ ' + D.num, dates: ['Date de fin de chantier : ' + fmtD(D.date), 'Technicien : ' + (D.tech || 'AS CLIMVENTIL')], client: D.client, adr: D.adresse, ref: D.chantier, titre: 'RAPPORT DE FIN DE CHANTIER', sous: D.objet || D.chantier });
    if (D.travaux) { t = P.h2('Objet de l\'intervention', t); t = P.para(D.travaux, t, 470); }
    t = P.h2('Installation réalisée', t);
    t = P.bullets([`Installation ${instTxt(D)}.`, D.marque ? 'Matériel : ' + D.marque + '.' : '', D.fluide ? `Fluide frigorigène : ${D.fluide}${D.charge ? ' – charge usine ' + D.charge + ' kg' : ''}${num(D.charge_aj) ? ' – complément de charge ' + D.charge_aj + ' kg' : ''}.` : '', D.liaisons ? 'Longueur des liaisons frigorifiques : ' + D.liaisons + ' m.' : '', 'Mise en service réalisée et essais concluants le ' + fmtD(D.date) + '.'].filter(Boolean), t, 560);
    t = P.h2('Documents remis', t);
    P.bullets(['Rapport de mise en service et rapport photo (ce document).', 'Procès-verbal de réception des travaux.', D.cerfa ? 'Fiche d\'intervention CERFA 15497 (fluides frigorigènes).' : '', D.contrat ? 'Proposition de contrat d\'entretien annuel.' : ''].filter(Boolean), t, 612);
    P.interloc();
    // page 2 : mise en service
    P.page(); t = P.adresse();
    t = P.table([{ l: 'Contrôles et opérations de mise en service', x: 24.7, w: 440 }, { l: 'Résultat', x: 570.7, al: 'r', color: (v) => v === 'Fait' ? P.L.rgb(.1, .5, .28) : null }], D.checks.map((c) => [c, 'Fait']), t);
    const ms = [['Épreuve à l\'azote', D.azote ? D.azote + ' bar' + (D.azoteT ? ' pendant ' + D.azoteT : '') : ''], ['Tirage au vide', D.vide], ['Complément de charge', num(D.charge_aj) ? D.charge_aj + ' kg de ' + (D.fluide || 'fluide') : ''], ['Température de soufflage (froid)', D.tsouf ? D.tsouf + ' °C' : ''], ['Température de reprise', D.trep ? D.trep + ' °C' : ''], ['Mesures complémentaires', D.mesures]].filter((r) => r[1]);
    if (ms.length) t = P.table([{ l: 'Mesures relevées', x: 24.7, w: 300 }, { l: 'Valeur', x: 570.7, al: 'r' }], ms, t + 6);
    if (D.reserves) { if (t > 700) { P.page(); t = 32; } t = P.h2('Observations et réserves', t + 6); t = P.para(D.reserves, t, 770); }
    // photos
    const ph = (D.ph && D.ph.length) ? D.ph : (D.photos || []).map((img) => ({ img, l: '', s: 't' }));
    if (ph.length) {
      const SEC = [['a', 'Rapport photo – préparation et état avant travaux'], ['c', 'Constats sur l\'installation existante (ce qui ne va pas)'], ['t', 'Rapport photo – travaux réalisés']], cw = (563 - 14) / 2, RED = P.L.rgb(.72, .13, .13);
      for (const [sk, sl] of SEC) {
        const G = ph.filter((p) => (p.s || 't') === sk); if (!G.length) continue;
        if (t > 520) { P.page(); t = 32; }
        P.rr(15.8, t, 563, 24.5, 6, { fill: sk === 'c' ? RED : P.C.blue, sq: 1 }); P.T(sl, 24.7, t + 6.7, 9, P.B, P.C.white); t += 34;
        let col = 0, rowH = 0;
        for (const p of G) {
          let im; try { const src = String(p.img).length > 300000 ? await shrUrl(p.img) : p.img; im = String(src).startsWith('data:image/png') ? await P.doc.embedPng(dataBytes(src)) : await P.doc.embedJpg(dataBytes(src)); } catch (e) { continue; }
          const ls = p.l ? P.W(p.l, P.R, 8.6, cw - 4).slice(0, 7) : [];
          const h = Math.min(cw * im.height / im.width, 240), w = h * im.width / im.height, hh = h + (ls.length ? 6 + ls.length * 10.6 : 0);
          if (col === 0 && t + hh > 780) { P.page(); t = 32; }
          const x = 15.8 + col * (cw + 14); P.pg.drawImage(im, { x: x + (cw - w) / 2, y: PH - t - h, width: w, height: h });
          ls.forEach((l, k) => P.T(l, x + 2, t + h + 6 + k * 10.6, 8.6, P.R, sk === 'c' ? RED : P.C.ink));
          rowH = Math.max(rowH, hh); if (col === 1) { t += rowH + 14; col = 0; rowH = 0; } else col = 1;
        }
        if (col === 1) t += rowH + 14;
      }
    }
    // avis + signatures
    if (t > 560) { P.page(); t = 32; }
    t += 6; const top = t;
    if (D.avis) { const q = await P.doc.embedPng(dataBytes(await qrPng(D.avis))); P.box('Votre avis compte', ['Vous êtes satisfait de notre travail ?', 'Scannez ce QR code ou cliquez sur le lien', 'reçu par mail / WhatsApp pour laisser un avis Google.', 'Merci pour votre confiance !'], top, 563); P.pg.drawImage(q, { x: 578.7 - 66, y: PH - top - 26 - 56, width: 56, height: 56 }); t = top + 92; }
    await P.sigBox('Date et signature du client', 'Le ' + fmtD(D.date), t + 4, 15.8, 210, D.signature, D.signataire);
    await P.sigBox('Pour AS CLIMVENTIL', D.tech || '', t + 4, 368.7, 210, D.tampon, '');
    P.footer(); return P.doc.save();
  }

  // ---------- 2. PV de réception ----------
  async function pdfPV(A, D) {
    const P = await trame(A, { adr: D.adresse });
    P.page(); let t = P.header({ no: 'PV N°/ ' + D.num, dates: ['Date de réception : ' + fmtD(D.date)], client: D.client, adr: D.adresse, ref: D.chantier, titre: 'PROCÈS-VERBAL DE RÉCEPTION DES TRAVAUX', sous: D.objet || D.chantier });
    t = P.h2('Objet', t); t = P.para(`Travaux réalisés par AS CLIMVENTIL : installation ${instTxt(D)}${D.marque ? ' (' + D.marque + ')' : ''}, mise en service et essais.`, t, 470);
    t = P.h2('Réception', t);
    t = P.para(`Le client soussigné, après avoir visité les travaux en présence de l'entreprise, déclare prononcer la réception des travaux ${D.reserves ? 'AVEC les réserves ci-dessous' : 'SANS RÉSERVE'}, avec effet au ${fmtD(D.date)}.`, t, 520);
    if (D.reserves) { t = P.h2('Réserves', t); t = P.bullets(D.reserves.split('\n').map((s) => s.trim()).filter(Boolean), t, 540); t = P.para('Les réserves seront levées par AS CLIMVENTIL dans les meilleurs délais ; leur levée fera l\'objet d\'un PV de levée de réserves.', t - 4, 560); }
    else { t = P.h2('Garanties', t); t = P.bullets(['La date de réception est le point de départ des garanties : parfait achèvement (1 an), bon fonctionnement (2 ans) et décennale (10 ans).', 'Garantie constructeur du matériel selon les conditions du fabricant, sous réserve d\'un entretien annuel.'], t, 560); }
    const top = Math.max(t + 4, 500);
    await P.sigBox('Date et signature du client', 'précédées de la mention « Bon pour accord »', top, 15.8, 270, D.signature, (D.signataire ? D.signataire + ' – ' : '') + 'le ' + fmtD(D.date));
    await P.sigBox('Pour AS CLIMVENTIL', D.tech || 'André Filipe GOUVEIA DA SILVA', top, 308.7, 270, D.tampon, '');
    if (top + 105 < 618) P.interloc();
    P.footer(); return P.doc.save();
  }

  // ---------- 3. contrat d'entretien (2 pages dans la trame + CGV des devis) ----------
  async function pdfContrat(A, D) {
    const P = await trame(A, { adr: D.adresse });
    const ce = 'CE' + D.num.replace(/^\D+/, ''), K = D.prix, tva = D.tva, autoliq = tva === 'auto', taux = autoliq ? 0 : num(tva), mtva = K.ht * taux / 100;
    P.page(); let t = P.header({ no: 'Contrat N°/ ' + ce, dates: ['Date d\'émission : ' + fmtD(D.date), 'Valide jusqu\'au : ' + fmtD(addD(D.date, 30))], client: D.client, adr: D.adresse, ref: D.chantier, titre: 'CONTRAT D\'ENTRETIEN ANNUEL', sous: 'Entretien de votre installation ' + instTxt(D) });
    t = P.h2('Objet du contrat', t);
    t = P.para(`AS CLIMVENTIL assure l'entretien annuel de l'installation de climatisation ${instTxt(D)}${D.marque ? ' (' + D.marque + ')' : ''} située à l'adresse des travaux, afin de garder la garantie du fabricant, un bon rendement et un air sain.`, t, 420);
    t = P.h2('Nos engagements', t);
    t = P.bullets(['Une visite d\'entretien par an, planifiée avec vous à l\'avance.', 'Nettoyage et désinfection des filtres, des échangeurs, des bacs et des évacuations des condensats.', 'Contrôle des pressions, des températures, des raccordements électriques et du bon fonctionnement.', 'Contrôle d\'étanchéité réglementaire avec fiche CERFA 15497 lorsque la charge de fluide l\'impose.', 'Rapport d\'entretien remis après chaque visite, et priorité d\'intervention en cas de panne.'], t, 520);
    t = P.h2('Conditions', t);
    P.bullets([autoliq ? 'Prix exprimés en euros hors taxes – TVA autoliquidée (article 283-2 nonies du CGI).' : `Prix exprimés en euros hors taxes – TVA ${taux} %.`, 'Durée d\'un an à compter de la signature, reconduit tacitement chaque année ; résiliable par écrit un mois avant l\'échéance.', 'Règlement annuel à la signature, puis à chaque date anniversaire. Pièces, fluide frigorigène et dépannages hors visite non compris (sur devis).'], t, 612);
    P.interloc();
    P.page(); t = P.adresse();
    t = P.table([{ l: 'Désignation', x: 24.7, w: 330 }, { l: 'Qté', x: 381, al: 'c' }, { l: 'Unité', x: 414.8, al: 'c' }, { l: 'Prix U.H.T', x: 486.7, al: 'r' }, { l: 'TVA', x: 522, al: 'r' }, { l: 'Total H.T', x: 570.7, al: 'r' }], K.L.map((l) => [l.d, String(l.q), l.u, eur(l.pu), taux + ' %', eur(l.q * l.pu)]), t);
    const top = Math.max(t + 30, 300);
    const iban = (cfg && cfg.iban) || '', bic = (cfg && cfg.bic) || '';
    let b = P.box('Coordonnées bancaires', ['Titulaire du compte : AS ClimVentil', ['IBAN : ', iban || '(à renseigner dans Réglages)'], ['BIC : ', bic || '(à renseigner dans Réglages)']], top + 3);
    b = P.box('Conditions de paiement', ['Merci d\'indiquer lors de votre virement la référence contrat : ' + ce], b + 15);
    await P.sigBox('Date et signature du client', 'précédées de la mention « Bon pour accord »', b + 15, 15.8, 210.2, D.contratSigne ? D.signature : '', D.contratSigne && D.signataire ? D.signataire + ' – le ' + fmtD(D.date) : '');
    if (autoliq) { const s = 'Autoliquidation de la TVA', w = P.R.widthOfTextAtSize(s, 8.2); P.pg.drawText(s, { x: 579 - w, y: PH - top - 9 - 7.8, size: 8.2, font: P.R, color: P.C.ink, ySkew: P.L.degrees(12) }); }
    const tx = 372.1, tw = 206.6, tt = top + 26; P.rr(tx, tt, tw, 78.4, 6, { border: P.C.blue, bw: 1 });
    P.T('Total net HT', 378.7, tt + 6, 9, P.B); P.T(eur(K.ht), 573, tt + 6, 9, P.B, P.C.ink, 'r');
    P.T('Total TVA', 378.7, tt + 23.3, 9); P.T(eur(mtva), 573, tt + 23.3, 9, P.R, P.C.ink, 'r');
    P.pg.drawRectangle({ x: tx + .5, y: PH - tt - 61.7, width: tw - 1, height: 23.5, color: P.C.blue });
    P.T('Total TTC', 378.7, tt + 42.2, 9.8, P.B, P.C.white); P.T(eur(K.ht + mtva), 573, tt + 42.2, 9.8, P.B, P.C.white, 'r');
    P.T('Règlement annuel TTC', 378.7, tt + 63.8, 9); P.T(eur(K.ht + mtva), 573, tt + 63.8, 9, P.R, P.C.ink, 'r');
    const vt = tt + 94.3; P.rr(tx, vt, tw, 35.2, 6, { border: P.C.blue, bw: 1 }); P.rr(tx + .5, vt + .5, tw - 1, 16.8, 6, { fill: P.C.blue, sq: 1 });
    P.T('Taux TVA', 378.7, vt + 3.2, 9, P.B, P.C.white); P.T('Base HT', 490.8, vt + 3.2, 9, P.B, P.C.white, 'r'); P.T('Montant TVA', 573, vt + 3.2, 9, P.B, P.C.white, 'r');
    P.T(taux + ' %', 378.7, vt + 20.5, 9); P.T(eur(K.ht), 490.8, vt + 20.5, 9, P.R, P.C.ink, 'r'); P.T(eur(mtva), 573, vt + 20.5, 9, P.R, P.C.ink, 'r');
    P.cgv(CGV);
    P.footer();
    return P.doc.save();
  }

  // ---------- 4. CERFA 15497 (formulaire officiel, rempli comme dans les fiches) ----------
  async function pdfCerfa(A, D, F0) {
    const fillCerfa = window.fillCerfa; if (typeof fillCerfa !== 'function') throw new Error('mets à jour l\'appli');
    const b = await fetch('cerfa-15497.pdf').then((r) => { if (!r.ok) throw new Error('CERFA introuvable'); return r.arrayBuffer(); });
    const dl = String(D.det || '').split('\n'), i = { client: D.det ? dl[0] : D.client, adresse: D.det ? dl.slice(1).join('\n') : D.adresse, signataire: D.signataire, signature: D.signature, date: D.date, travaux: D.travaux, obs: '' };
    const rec = F0 && F0.nature === 'Démantèlement';
    const f = F0 ? { equip: F0.equip || '', fluide: F0.fluide, charge: F0.charge, nature: F0.nature || 'Mise en service', charge_aj: F0.charge_aj, recup: F0.recup, fuite: '', loc: '', bout_rec: F0.bout_rec || '', bsff: F0.bsff || '' } : { equip: [D.marque, instTxt(D)].filter(Boolean).join(' – '), fluide: D.fluide, charge: D.charge, nature: 'Mise en service', charge_aj: D.charge_aj, recup: '', fuite: 'Non', loc: '' };
    const obsF = F0 ? (F0.obs || (rec ? 'Récupération totale du fluide avant dépose de l\'appareil. Fluide destiné au traitement.' : 'Mise en service après tirage au vide et essai d\'étanchéité concluant.' + (num(F0.charge_aj) ? ' Complément de charge : ' + F0.charge_aj + ' kg.' : ' Charge usine, pas de complément.'))) : ('Mise en service – ' + (D.travaux || '')).slice(0, 450);
    const g = window.__GWP || { R32: 675, R410A: 2088, R407C: 1774, R134a: 1430, R454B: 466 }, O = window.__OPS || {};
    return fillCerfa(A.L, b, i, f, { gwp: g, num, numero: D.num, op: 'AS CLIMVENTIL (SASU) - SIRET 895 116 002 00018\n3 rue du Mont Cassin, 94480 Ablon-sur-Seine\nTél. 06 99 09 58 97 - asclimventil@yahoo.com', att: O.att || 'ACO / SQ025651-001', det: O.det || 'BOSCH CS LD 1.0', detD: O.detD || '13/11/2026', dest: O.dest || (rec ? 'Rolesco Fresnes' : ''), obs: obsF, numero: D.num + (F0 && F0._n ? '-' + F0._n : ''), tech: D.tech || '', date: fmtD(D.date) });
  }

  // ---------- 5. Dossier complet : un seul PDF avec sommaire ----------
  async function pdfDossier(A, D, docs) {
    const L = A.L, parts = [];
    for (const d of docs) { const x = await L.PDFDocument.load(d.b); try { x.getForm().flatten(); } catch (e) {} parts.push({ nom: d.nom, x, n: x.getPageCount() }); }
    const P = await trame(A, { adr: D.adresse }); P.page();
    let t = P.header({ no: 'Dossier N°/ ' + D.num, dates: ['Date de fin de chantier : ' + fmtD(D.date), 'Technicien : ' + (D.tech || 'AS CLIMVENTIL')], client: D.client, adr: D.adresse, ref: D.chantier, titre: 'DOSSIER DE FIN DE CHANTIER', sous: D.objet || D.chantier });
    t = P.h2('Sommaire', t); let p = 2;
    parts.forEach((q) => { if (t > 600) return; P.T('• ' + q.nom, X0 + 10, t, 9.8); P.T('page ' + p, X1 - 8, t, 9.8, P.R, P.C.grey, 'r'); t += 15; p += q.n; });
    const FL = D.fluides || [], rec = FL.filter((f) => f.nature === 'Démantèlement'), kg = rec.reduce((a, f) => a + num(f.recup), 0);
    if (FL.length && t < 560) { t = P.h2('Fluides frigorigènes', t + 8); t = P.bullets([rec.length ? rec.length + ' appareil(s) déposé(s) : ' + String(Math.round(kg * 1000) / 1000).replace('.', ',') + ' kg de fluide récupéré et envoyé en traitement (filière agréée).' : '', FL.length - rec.length ? (FL.length - rec.length) + ' appareil(s) mis en service.' : ''].filter(Boolean), t, 610); }
    P.interloc(); P.footer();
    const out = P.doc;
    for (const q of parts) { const cp = await out.copyPages(q.x, q.x.getPageIndices()); cp.forEach((pg) => out.addPage(pg)); }
    return out.save();
  }

  // ---------- fenêtre « Fin de chantier » ----------
  let cur = null, sig = null, sigDirty = false, medias = [], priv = {}, legs = {}, fluides = [];
  const FLU = ['R32', 'R410A', 'R454B', 'R290', 'R407C', 'R134a', 'R404A', 'R22'];
  const phList = () => medias.map((m, k) => { const g = legs[m.id] || {}; return `<div class="fn-pi"><label style="position:relative;flex:none"><img src="${m.mini || m.img}" alt=""><input type="checkbox" data-fnph="${k}" ${g.off ? '' : 'checked'}></label><div style="flex:1;min-width:0"><select data-fnps="${k}">${[['a', 'Préparation / avant travaux'], ['c', '⚠️ Constat : ce qui ne va pas'], ['t', 'Travaux réalisés']].map(([v, l]) => `<option value="${v}" ${(g.s || 't') === v ? 'selected' : ''}>${l}</option>`).join('')}</select><textarea data-fnpl="${k}" placeholder="Légende de la photo">${esc(g.l || '')}</textarea></div></div>`; }).join('');
  const flList = () => fluides.map((f, k) => `<div class="card" data-fnfl="${k}"><div class="g2"><select data-k="nature"><option value="Mise en service">Mise en service</option><option value="Démantèlement" ${f.nature === 'Démantèlement' ? 'selected' : ''}>Récupération (dépose)</option></select><select data-k="fluide">${FLU.map((x) => `<option ${x === f.fluide ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="f"><textarea data-k="equip" style="min-height:56px" placeholder="Appareil : marque, modèle, n° de série, emplacement">${esc(f.equip || '')}</textarea></div><div class="g3"><div class="f"><label class="l">Charge (kg)</label><input data-k="charge" inputmode="decimal" value="${esc(f.charge || '')}"></div><div class="f"><label class="l">Récupéré (kg)</label><input data-k="recup" inputmode="decimal" value="${esc(f.recup || '')}"></div><div class="f"><label class="l">Chargé (kg)</label><input data-k="charge_aj" inputmode="decimal" value="${esc(f.charge_aj || '')}"></div></div><div class="g2"><div class="f"><label class="l">N° bouteille</label><input data-k="bout_rec" value="${esc(f.bout_rec || '')}"></div><div class="f"><label class="l">N° BSFF</label><input data-k="bsff" value="${esc(f.bsff || '')}"></div></div><button class="btn" type="button" data-fnfldel="${k}">🗑 Retirer cet appareil</button></div>`).join('');
  const flRead = () => { document.querySelectorAll('#fn-ov [data-fnfl]').forEach((cd) => { const f = fluides[+cd.dataset.fnfl]; if (f) cd.querySelectorAll('[data-k]').forEach((el) => { f[el.dataset.k] = el.value.trim(); }); }); return fluides; };
  const shrUrl = async (src) => { const im = new Image(); im.src = src; await im.decode(); const s = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.78); };
  const small = async (src) => { const im = new Image(); im.src = src; await im.decode(); const s = Math.min(1, 1100 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return { type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.8).split(',')[1] }; };
  async function aiLeg() {
    const st = $('#fn-aist'), all = medias.map((m, k) => ({ m, k })).filter(({ k }) => { const b = document.querySelector('[data-fnph="' + k + '"]'); return b && b.checked; });
    if (!all.length) return toast('Coche des photos');
    let sel = all.filter(({ k }) => { const l = document.querySelector('[data-fnpl="' + k + '"]'); return l && !l.value.trim(); }); if (!sel.length) sel = all;
    const ctx = 'Chantier : ' + ((cur && cur.nom) || '') + '. Travaux : ' + ($('#fn-tr') ? $('#fn-tr').value : '');
    for (let i = 0; i < sel.length; i += 4) {
      const G = sel.slice(i, i + 4); st.textContent = '✨ L\'IA écrit les légendes ' + (i + 1) + ' à ' + (i + G.length) + ' sur ' + sel.length + '…';
      const images = await Promise.all(G.map(({ m }) => small(m.img)));
      const q = ctx + '\n\nTu rédiges les légendes d\'un reportage photo de fin de chantier (climatisation) destiné au client. Pour chacune des ' + G.length + ' photos jointes, dans l\'ordre, écris une légende courte (1 ou 2 phrases, factuelle, en français, sans inventer ce qui ne se voit pas) et classe-la : "a" = préparation ou état avant travaux, "c" = défaut ou non-conformité constaté sur l\'installation existante (dis précisément ce qui ne va pas), "t" = travaux réalisés ou matériel neuf. Si une plaque signalétique est lisible, recopie marque, modèle, n° de série, fluide et charge. Ne fais aucune recherche. Réponds uniquement avec ce JSON : [{"s":"a|c|t","l":"légende"}]';
      try {
        const r = await firebase.app().functions('europe-west1').httpsCallable('assistant', { timeout: 300000 })({ messages: [{ role: 'user', text: q, images }] });
        const tx = String((r.data && r.data.text) || ''), js = JSON.parse(tx.slice(tx.indexOf('['), tx.lastIndexOf(']') + 1));
        G.forEach(({ k }, j) => { const o = js[j]; if (!o) return; const s = document.querySelector('[data-fnps="' + k + '"]'), l = document.querySelector('[data-fnpl="' + k + '"]'); if (s && /^[act]$/.test(o.s)) s.value = o.s; if (l && o.l) l.value = String(o.l); });
      } catch (e) { st.textContent = '❌ IA : ' + ((e && e.message) || 'réponse illisible, réessaie'); return; }
    }
    st.textContent = '✅ Légendes écrites : relis-les et corrige si besoin.';
  }
  const css = `#fn-ov{position:fixed;inset:0;z-index:9000;background:var(--bg,#0f1115);color:var(--ink,#fff);overflow:auto;-webkit-overflow-scrolling:touch}
    #fn-ov .fn-w{max-width:720px;margin:0 auto;padding:14px 14px 120px}#fn-ov h2{font-size:22px;margin:6px 0 12px}#fn-ov h3{font-size:18px;margin:18px 0 8px}
    #fn-ov .f{margin-bottom:10px}#fn-ov label.l{display:block;font-size:14px;opacity:.8;margin-bottom:4px}#fn-ov input,#fn-ov select,#fn-ov textarea{width:100%;min-height:46px;font-size:16px;box-sizing:border-box}
    #fn-ov textarea{min-height:80px}#fn-ov .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}#fn-ov .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
    #fn-ov .ck{display:flex;gap:10px;align-items:center;padding:8px 0;font-size:16px}#fn-ov .ck input{width:24px;min-height:24px;height:24px;flex:none}
    #fn-ov .ph{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}#fn-ov .ph label{position:relative}#fn-ov .ph img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block}#fn-ov .ph input{position:absolute;top:4px;left:4px;width:22px;height:22px;min-height:22px}
    #fn-ov canvas{width:100%;height:170px;background:#fff;border-radius:10px;touch-action:none;display:block}#fn-ov .px{font-size:20px;font-weight:800}
    #fn-ov .bar{position:fixed;left:0;right:0;bottom:0;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:var(--bg,#0f1115);border-top:1px solid rgba(127,127,127,.3);display:flex;gap:8px;z-index:9001}#fn-ov .bar .btn{flex:1;min-height:52px;font-size:17px}
    #fn-ov .fn-pi{display:flex;gap:8px;margin-bottom:10px;align-items:flex-start}#fn-ov .fn-pi img{width:96px;height:96px;object-fit:cover;border-radius:8px;display:block}#fn-ov .fn-pi input[type=checkbox]{position:absolute;top:4px;left:4px;width:22px;height:22px;min-height:22px}#fn-ov .fn-pi select{min-height:40px;margin-bottom:4px}#fn-ov .fn-pi textarea{min-height:58px;font-size:15px}
    #fn-ov .card{padding:12px;border-radius:12px;background:rgba(127,127,127,.1);margin-bottom:10px}#fn-ov .mute{opacity:.75;font-size:14px}`;
  function close() { const o = $('#fn-ov'); if (o) o.remove(); document.body.style.overflow = ''; }
  async function open(c) {
    cur = c; close(); await getCfg(true);
    if (!$('#fn-css')) { const s = document.createElement('style'); s.id = 'fn-css'; s.textContent = css; document.head.appendChild(s); }
    const o = document.createElement('div'); o.id = 'fn-ov'; document.body.appendChild(o); document.body.style.overflow = 'hidden';
    let cl = null; try { const q = await fs().collection('clients').get(); cl = q.docs.map((d) => d.data()).find((x) => String(x.nom || '').trim().toLowerCase() === String(c.client || '').trim().toLowerCase()); } catch (e) {}
    try { medias = (await fs().collection('chantiers/' + c.id + '/medias').get()).docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => m.type === 'photo' && m.img).sort((a, b) => (a.t || 0) - (b.t || 0)); } catch (e) { medias = []; }
    priv = {}; try { const pd = await fs().doc('chantiersPriv/' + c.id).get(); priv = (pd.exists && pd.data()) || {}; } catch (e) {}
    legs = Object.assign({}, priv.leg || {}); (priv.legendes || []).forEach((s) => (s.p || []).forEach((x) => { if (x.id && !legs[x.id]) legs[x.id] = { s: /constat|existant/i.test(s.t) ? 'c' : /travaux|réalis/i.test(s.t) ? 't' : 'a', l: x.c || '' }; }));
    fluides = Array.isArray(priv.fluides) ? priv.fluides.map((f) => Object.assign({}, f)) : [];
    const mail = c.email || (cl && cl.mail) || '', tel = c.tel || (cl && cl.tel) || '';
    o.innerHTML = `<div class="fn-w"><div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-fnx>‹ Retour</button><h2 style="flex:1;margin:0">🏁 Fin de chantier</h2></div>
      <p class="mute">Tout est déjà rempli avec le chantier : vérifie, fais signer le client, puis appuie sur « Créer le dossier ».</p>
      <div class="card"><b>${esc(c.nom || '')}</b><div class="mute">${esc(c.adresse || '')}</div></div>
      <h3>👤 Client</h3>
      <div class="f"><label class="l">Client</label><input id="fn-cl" value="${esc(c.client || '')}"></div>
      <div class="f"><label class="l">Adresse des travaux</label><input id="fn-ad" value="${esc(c.adresse || (cl && cl.adresse) || '')}"></div>
      <div class="g2"><div class="f"><label class="l">Téléphone (WhatsApp)</label><input id="fn-tel" type="tel" value="${esc(tel)}"></div><div class="f"><label class="l">E-mail</label><input id="fn-mail" type="email" value="${esc(mail)}" placeholder="client@…"></div></div>
      <div class="g2"><div class="f"><label class="l">Date de fin</label><input id="fn-d" type="date" value="${today()}"></div><div class="f"><label class="l">Technicien</label><input id="fn-tech" value="André Filipe GOUVEIA DA SILVA"></div></div>
      <div class="f"><label class="l">Travaux réalisés</label><textarea id="fn-tr">${esc(c.travaux || '')}</textarea></div>
      <h3>❄ Installation</h3>
      <div class="f"><label class="l">Type d'installation</label><select id="fn-ty">${TYPES_INST.map((x) => `<option>${x}</option>`).join('')}</select></div>
      <div class="g2"><div class="f"><label class="l">Unités intérieures</label><input id="fn-ui" inputmode="numeric" value="1"></div><div class="f"><label class="l">Groupes extérieurs</label><input id="fn-g" inputmode="numeric" value="1"></div></div>
      <div class="f"><label class="l">Marque et modèles (facultatif)</label><input id="fn-mq" placeholder="Ex. Daikin Perfera FTXM25 + RXM25"></div>
      <div class="g3"><div class="f"><label class="l">Fluide</label><select id="fn-fl">${['R32', 'R410A', 'R454B', 'R290', 'R407C', 'R134a'].map((x) => `<option>${x}</option>`).join('')}</select></div><div class="f"><label class="l">Charge usine (kg)</label><input id="fn-ch" inputmode="decimal"></div><div class="f"><label class="l">Complément (kg)</label><input id="fn-cha" inputmode="decimal"></div></div>
      <div class="f"><label class="l">Longueur des liaisons (m)</label><input id="fn-li" inputmode="decimal"></div>
      <h3>✅ Mise en service</h3>
      ${CHECK0.map((x, k) => `<label class="ck"><input type="checkbox" data-fnck="${k}" checked> ${esc(x)}</label>`).join('')}
      <div class="g2"><div class="f"><label class="l">Épreuve azote (bar)</label><input id="fn-az" inputmode="decimal"></div><div class="f"><label class="l">Durée de l'épreuve</label><input id="fn-azt" placeholder="Ex. 1 h"></div></div>
      <div class="g3"><div class="f"><label class="l">Vide atteint</label><input id="fn-vi" placeholder="Ex. 2 mbar"></div><div class="f"><label class="l">Soufflage (°C)</label><input id="fn-ts" inputmode="decimal"></div><div class="f"><label class="l">Reprise (°C)</label><input id="fn-tp" inputmode="decimal"></div></div>
      <div class="f"><label class="l">Réserves (une par ligne, vide = sans réserve)</label><textarea id="fn-res" placeholder="Laisse vide si tout est bon"></textarea></div>
      <h3>📷 Photos du chantier (${medias.length})</h3>
      ${medias.length ? `<button class="btn p" type="button" data-fnai style="width:100%;min-height:50px;margin-bottom:6px">✨ Légendes par l'IA</button><p class="mute" id="fn-aist">Décoche les photos à ne pas mettre. L'IA écrit une légende et classe chaque photo (avant, constat, travaux) ; tu peux corriger.</p><div id="fn-phl">${phList()}</div>` : '<p class="mute">Aucune photo dans le dossier du chantier : ajoute-les avec 📁 Dossier si tu veux un rapport photo.</p>'}
      <h3>🧪 Fluides – CERFA 15497</h3><p class="mute">Une fiche par appareil : récupération (appareil déposé) ou mise en service. Sans ligne, un CERFA de mise en service est fait avec l'installation ci-dessus.</p>
      <div class="f"><label class="l">Détenteur des appareils (sur les CERFA)</label><textarea id="fn-det" style="min-height:56px" placeholder="Vide = le client et l'adresse des travaux">${esc(priv.detenteur ? [priv.detenteur.client, priv.detenteur.adresse].filter(Boolean).join('\n') : '')}</textarea></div>
      <div id="fn-fls">${flList()}</div><button class="btn" type="button" data-fnfladd style="width:100%;margin-bottom:6px">➕ Ajouter un appareil</button>
      <h3>📄 Documents</h3>
      <label class="ck"><input type="checkbox" id="fn-cf" checked> CERFA 15497 (fluides)</label>
      <label class="ck"><input type="checkbox" id="fn-co" checked> Contrat d'entretien annuel</label>
      <div id="fn-cbox" class="card"><div class="g2"><div class="f"><label class="l">TVA du contrat</label><select id="fn-tva"><option value="20">TVA 20 %</option><option value="10">TVA 10 %</option><option value="auto">Autoliquidée (sous-traitance)</option></select></div><div class="f"><label class="l">Prix annuel HT</label><div class="px" id="fn-px">–</div></div></div><div class="mute" id="fn-pxd"></div>
      <label class="ck"><input type="checkbox" id="fn-cs"> Le client signe aussi le contrat aujourd'hui</label></div>
      <h3>✍ Signature du client</h3>
      <div class="f"><label class="l">Nom du signataire</label><input id="fn-sn" value="${esc(c.contact || c.client || '')}"></div>
      <canvas id="fn-sig"></canvas><div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span class="mute">Le client signe avec le doigt</span><button class="btn" type="button" data-fnsigx>Effacer</button></div>
      <p class="mute" id="fn-st" style="margin-top:14px"></p></div>
      <div class="bar"><button class="btn" type="button" data-fnx>Annuler</button><button class="btn p" type="button" data-fngo>📄 Créer le dossier</button></div>`;
    sigInit(); pxShow();
  }
  function sigInit() {
    const c = $('#fn-sig'); if (!c) return; const r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1; c.width = r.width * k; c.height = r.height * k; const g = c.getContext('2d'); g.scale(k, k); g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#123'; sig = c; sigDirty = false;
    let on = false; const p = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener('pointerdown', (e) => { on = true; c.setPointerCapture(e.pointerId); const [x, y] = p(e); g.beginPath(); g.moveTo(x, y); });
    c.addEventListener('pointermove', (e) => { if (!on) return; const [x, y] = p(e); g.lineTo(x, y); g.stroke(); sigDirty = true; });
    ['pointerup', 'pointercancel'].forEach((ev) => c.addEventListener(ev, () => { on = false; }));
  }
  const sigData = () => { if (!sig || !sigDirty) return ''; const c = document.createElement('canvas'), s = Math.min(1, 600 / sig.width); c.width = sig.width * s; c.height = sig.height * s; c.getContext('2d').drawImage(sig, 0, 0, c.width, c.height); return c.toDataURL('image/png'); };
  function read() {
    const v = (id) => ($('#' + id) ? $('#' + id).value.trim() : '');
    return { client: v('fn-cl'), adresse: v('fn-ad'), tel: v('fn-tel'), mail: v('fn-mail'), date: v('fn-d') || today(), tech: v('fn-tech'), travaux: v('fn-tr'), type: v('fn-ty'), ui: v('fn-ui'), g: v('fn-g'), marque: v('fn-mq'), fluide: v('fn-fl'), charge: v('fn-ch'), charge_aj: v('fn-cha'), liaisons: v('fn-li'),
      checks: CHECK0.filter((x, k) => { const b = document.querySelector('[data-fnck="' + k + '"]'); return b && b.checked; }), azote: v('fn-az'), azoteT: v('fn-azt'), vide: v('fn-vi'), tsouf: v('fn-ts'), trep: v('fn-tp'), reserves: v('fn-res'),
      photos: medias.filter((m, k) => { const b = document.querySelector('[data-fnph="' + k + '"]'); return b && b.checked; }).map((m) => m.img),
      ph: medias.map((m, k) => ({ m, k })).filter(({ k }) => { const b = document.querySelector('[data-fnph="' + k + '"]'); return b && b.checked; }).map(({ m, k }) => ({ img: m.img, s: (document.querySelector('[data-fnps="' + k + '"]') || {}).value || 't', l: ((document.querySelector('[data-fnpl="' + k + '"]') || {}).value || '').trim() })),
      leg: medias.reduce((o, m, k) => { const b = document.querySelector('[data-fnph="' + k + '"]'); if (!b) return o; o[m.id] = { s: (document.querySelector('[data-fnps="' + k + '"]') || {}).value || 't', l: ((document.querySelector('[data-fnpl="' + k + '"]') || {}).value || '').trim(), ...(b.checked ? {} : { off: true }) }; return o; }, {}),
      fluides: flRead().filter((f) => f.equip || num(f.recup) || num(f.charge) || num(f.charge_aj)).map((f) => Object.assign({}, f)), det: v('fn-det'), cerfa: $('#fn-cf') && $('#fn-cf').checked, contrat: $('#fn-co') && $('#fn-co').checked, contratSigne: $('#fn-cs') && $('#fn-cs').checked, tva: v('fn-tva') || '20', signataire: v('fn-sn'), chantier: cur ? cur.nom : '' };
  }
  function pxShow() { const D = read(), K = tarif(D.type, D.ui, D.g, cfg || TARIF0); const e = $('#fn-px'); if (e) e.textContent = eur(K.ht); const d = $('#fn-pxd'); if (d) d.textContent = K.L.map((l) => l.q + ' × ' + eur(l.pu) + ' – ' + l.d).join(' · '); const b = $('#fn-cbox'); if (b) b.hidden = !D.contrat; }

  async function create() {
    const st = $('#fn-st'), btn = document.querySelector('[data-fngo]'); const D = read();
    if (!D.client) return toast('Indique le nom du client');
    if (!sigDirty && !confirm('Le client n\'a pas signé. Créer quand même le dossier sans signature ?')) return;
    btn.disabled = true; const say = (m) => { st.textContent = m; btn.textContent = '⏳ ' + m; };
    try {
      say('Préparation…');
      D.signature = sigData(); D.objet = D.chantier; D.tampon = await getTampon(); D.avis = await getAvis(); D.prix = tarif(D.type, D.ui, D.g, cfg || TARIF0);
      const n = await fs().runTransaction(async (tx) => { const r = fs().doc('config/fin'), s = await tx.get(r), k = ((s.exists && s.data().n) || 0) + 1; tx.set(r, { n: k }, { merge: true }); return k; });
      D.num = 'FC' + String(n).padStart(4, '0');
      const A = await libs(); const docs = [];
      say('Rapport de fin de chantier…'); docs.push({ nom: 'Rapport de fin de chantier', f: 'Rapport fin de chantier ' + D.num, b: await pdfRapport(A, D) });
      say('PV de réception…'); docs.push({ nom: 'PV de réception des travaux', f: 'PV de reception ' + D.num, b: await pdfPV(A, D) });
      if (D.cerfa) { const FLs = (D.fluides && D.fluides.length) ? D.fluides.slice().sort((x, y) => (x.nature === 'Démantèlement' ? 0 : 1) - (y.nature === 'Démantèlement' ? 0 : 1)) : [null]; let kk = 0; for (const f of FLs) { kk++; if (f && FLs.length > 1) f._n = kk; say('CERFA 15497 (' + kk + '/' + FLs.length + ')…'); try { const b = await pdfCerfa(A, D, f); if (b) docs.push({ nom: f ? 'CERFA 15497 – ' + (f.nature === 'Démantèlement' ? 'récupération' : 'mise en service') + ' – ' + String(f.equip || '').split('\n')[0].slice(0, 60) : 'CERFA 15497 – fiche d\'intervention fluides', f: 'CERFA 15497 ' + D.num + (FLs.length > 1 ? '-' + kk : ''), b }); } catch (e) { toast('CERFA non créé : ' + (e.message || e)); } } }
      if (D.contrat) { say('Contrat d\'entretien…'); docs.push({ nom: 'Contrat d\'entretien annuel', f: 'Contrat entretien CE' + D.num.slice(2), b: await pdfContrat(A, D) }); }
      say('Dossier complet…'); try { docs.unshift({ nom: 'Dossier complet de fin de chantier', f: 'Dossier complet ' + D.num, b: await pdfDossier(A, D, docs) }); } catch (e) { toast('Dossier complet non créé : ' + ((e && e.message) || e)); }
      const t = tok(), S = firebase.storage(), out = [];
      for (const d of docs) { say('Envoi : ' + d.nom + '…'); const name = (d.f + ' ' + D.client).replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) + '.pdf'; const ref = S.ref('fins/' + t + '/' + name); await ref.put(new Blob([d.b], { type: 'application/pdf' }), { contentType: 'application/pdf' }); out.push({ nom: d.nom, url: await ref.getDownloadURL(), fichier: name, taille: d.b.length }); d.name = name; }
      say('Enregistrement…');
      await fs().doc('fins/' + t).set({ actif: true, num: D.num, client: D.client, chantier: D.chantier, adresse: D.adresse, date: D.date, docs: out, avis: D.avis || '', cree: Date.now() });
      let k = ''; try { if (window.__espaceFor) k = await window.__espaceFor(cur, { fin: t, date: D.date, contrat: D.contrat && D.contratSigne, tel: D.tel, mail: D.mail, client: D.client, contact: D.signataire, adresse: D.adresse }); } catch (e) {}
      await fs().doc('chantiersPriv/' + cur.id).set({ fin: t, email: D.mail, fluides: (D.fluides || []).map((f) => { const o = Object.assign({}, f); delete o._n; return o; }), leg: D.leg || {}, ...(D.det ? { detenteur: { client: D.det.split('\n')[0], adresse: D.det.split('\n').slice(1).join('\n') } } : {}), ...(D.tel ? { tel: D.tel } : {}) }, { merge: true });
      await fs().doc('chantiers/' + cur.id).update({ statut: 'Terminé', fin: D.date, maj: Date.now() }).catch(() => {});
      if (D.contrat && D.contratSigne) await fs().collection('contrats').add({ client: D.client, adresse: D.adresse, tel: D.tel, equip: 'Installation ' + instTxt(D) + (D.marque ? ' – ' + D.marque : ''), freq: '12 mois', derniere: D.date, montant: Math.round(D.prix.ht * 100) / 100, debut: D.date, fin: t, num: 'CE' + D.num.slice(2), cree: Date.now() }).catch(() => {});
      window.__finFiles = docs.map((d) => new File([d.b], d.name, { type: 'application/pdf' }));
      sendPanel({ t, k, client: D.client, contact: D.signataire, tel: D.tel, mail: D.mail, avis: D.avis, docs: out, contrat: D.contrat });
    } catch (e) { st.textContent = 'Impossible : ' + ((e && e.message) || e); btn.disabled = false; btn.textContent = '📄 Créer le dossier'; }
  }

  // ---------- envoi par mail et WhatsApp ----------
  const waNum = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (/^0[1-9]\d{8}$/.test(d)) d = '33' + d.slice(1); return d; };
  const msgOf = (X) => `Bonjour${X.contact ? ' ' + X.contact : ''},\n\nMerci pour votre confiance. Voici le dossier de fin de chantier : ${X.docs.map((d) => d.nom.split(' – ')[0]).join(', ')}.\n\n${X.k && window.__espaceUrl ? '📲 Votre espace AS CLIMVENTIL (documents, entretien, devis, dépannage) : ' + window.__espaceUrl(X.k) : '📂 Vos documents : ' + FIN_URL + X.t}\n${X.avis ? '\n⭐ Votre avis nous aide beaucoup, il prend 1 minute : ' + X.avis + '\n' : ''}\nAndré – AS CLIMVENTIL\n06 99 09 58 97`;
  let waPending = null;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && waPending) { const u = waPending; waPending = null; setTimeout(() => { location.href = u; }, 600); } });
  function sendPanel(X) {
    const o = $('#fn-ov'); if (!o) return; const msg = msgOf(X), wa = waNum(X.tel);
    o.innerHTML = `<div class="fn-w"><div style="display:flex;gap:8px;align-items:center"><button class="btn" type="button" data-fnx>‹ Fermer</button><h2 style="flex:1;margin:0">✅ Dossier créé</h2></div>
      <div class="card">${X.docs.map((d) => `<div style="padding:6px 0">📄 <a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.nom)}</a></div>`).join('')}<div style="padding:6px 0">🌐 <a href="${FIN_URL + X.t}" target="_blank" rel="noopener">Page du client</a></div></div>
      <div class="f"><label class="l">Message</label><textarea id="fn-msg" style="min-height:200px">${esc(msg)}</textarea></div>
      <div class="g2"><div class="f"><label class="l">E-mail</label><input id="fn-smail" type="email" value="${esc(X.mail || '')}"></div><div class="f"><label class="l">WhatsApp</label><input id="fn-stel" type="tel" value="${esc(X.tel || '')}"></div></div>
      <button class="btn p w" type="button" data-fnboth style="width:100%;min-height:56px;font-size:18px;margin:6px 0">📤 Envoyer par mail + WhatsApp</button>
      <div class="g2"><button class="btn" type="button" data-fnmail>✉ Mail seul</button><button class="btn" type="button" data-fnwa>🟢 WhatsApp seul</button></div>
      <button class="btn" type="button" data-fnshare style="width:100%;margin-top:8px">📎 Partager les PDF (pièces jointes)</button>
      <p class="mute" style="margin-top:12px">« Mail + WhatsApp » ouvre ton mail déjà rempli ; quand tu reviens dans l'appli après l'envoi, WhatsApp s'ouvre tout seul sur la conversation du client.</p></div>`;
    o.dataset.t = X.t; o._X = X;
  }
  const mailUrl = (to, m, X) => 'mailto:' + encodeURIComponent(to || '') + '?subject=' + encodeURIComponent('Dossier de fin de chantier – AS CLIMVENTIL' + (X && X.client ? ' – ' + X.client : '')) + '&body=' + encodeURIComponent(m);
  const waUrl = (tel, m) => 'https://wa.me/' + waNum(tel) + '?text=' + encodeURIComponent(m);

  // ---------- réglages : prix des contrats et coordonnées bancaires ----------
  window.__finCfg = async (box) => {
    if (!box) return; const c = await getCfg(true);
    box.innerHTML = `<div class="card"><h3 style="font-size:20px;margin:0 0 6px">Contrats d'entretien et fin de chantier</h3>
      <p class="mute" style="margin:0 0 10px">Prix annuels HT utilisés pour le contrat d'entretien du dossier de fin de chantier.</p>
      <form id="fnc-f"><div class="f"><label>Mono-split (1 intérieure + 1 groupe), par ensemble</label><input id="fnc-mono" inputmode="decimal" value="${esc(c.mono)}"></div>
      <div class="f"><label>Multi-split : groupe + 1re unité intérieure</label><input id="fnc-mg" inputmode="decimal" value="${esc(c.multiG)}"></div>
      <div class="f"><label>Multi-split : par unité intérieure en plus</label><input id="fnc-mu" inputmode="decimal" value="${esc(c.multiUI)}"></div>
      <div class="f"><label>VRV / DRV : par groupe extérieur</label><input id="fnc-vg" inputmode="decimal" value="${esc(c.vrvG)}"></div>
      <div class="f"><label>VRV / DRV : par unité intérieure</label><input id="fnc-vu" inputmode="decimal" value="${esc(c.vrvUI)}"></div>
      <div class="f"><label>IBAN (mis sur les contrats)</label><input id="fnc-iban" value="${esc(c.iban || '')}" autocomplete="off"></div>
      <div class="f"><label>BIC</label><input id="fnc-bic" value="${esc(c.bic || '')}" autocomplete="off"></div>
      <button class="btn p w" type="submit">Enregistrer</button></form></div>`;
  };
  document.addEventListener('submit', async (e) => {
    if (!e.target || e.target.id !== 'fnc-f') return; e.preventDefault(); const v = (id) => $('#' + id).value.trim();
    const d = { mono: num(v('fnc-mono')), multiG: num(v('fnc-mg')), multiUI: num(v('fnc-mu')), vrvG: num(v('fnc-vg')), vrvUI: num(v('fnc-vu')), iban: v('fnc-iban').toUpperCase(), bic: v('fnc-bic').toUpperCase() };
    try { await fs().doc('config/fin').set(d, { merge: true }); cfg = null; toast('Enregistré'); } catch (er) { toast('Enregistrement impossible'); }
  });

  // ---------- clics ----------
  document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('#fn-ov') && ['fn-ty', 'fn-ui', 'fn-g'].includes(e.target.id)) pxShow(); });
  document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('#fn-ov') && ['fn-ty', 'fn-co'].includes(e.target.id)) pxShow(); });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-fnai],[data-fnfladd],[data-fnfldel],[data-fnx],[data-fngo],[data-fnsigx],[data-fnboth],[data-fnmail],[data-fnwa],[data-fnshare]'); if (!t) return;
    if (t.dataset.fnai !== undefined) { t.disabled = true; try { await aiLeg(); } finally { t.disabled = false; } return; }
    if (t.dataset.fnfladd !== undefined) { flRead(); fluides.push({ nature: 'Mise en service', fluide: ($('#fn-fl') || {}).value || 'R32', equip: '', charge: '', recup: '', charge_aj: '', bout_rec: '', bsff: '' }); $('#fn-fls').innerHTML = flList(); return; }
    if (t.dataset.fnfldel !== undefined) { flRead(); fluides.splice(+t.dataset.fnfldel, 1); $('#fn-fls').innerHTML = flList(); return; }
    if (t.dataset.fnx !== undefined) return close();
    if (t.dataset.fngo !== undefined) return create();
    if (t.dataset.fnsigx !== undefined) { if (sig) { sig.getContext('2d').clearRect(0, 0, sig.width, sig.height); sigDirty = false; } return; }
    const o = $('#fn-ov'), X = o && o._X; if (!X) return; const m = $('#fn-msg').value, to = $('#fn-smail').value.trim(), tel = $('#fn-stel').value.trim();
    if (t.dataset.fnmail !== undefined) { if (!to) return toast('Indique l\'e-mail du client'); location.href = mailUrl(to, m, X); return; }
    if (t.dataset.fnwa !== undefined) { if (!waNum(tel)) return toast('Indique le numéro du client'); location.href = waUrl(tel, m); return; }
    if (t.dataset.fnboth !== undefined) {
      if (!to && !waNum(tel)) return toast('Indique l\'e-mail ou le numéro du client');
      if (to && waNum(tel)) { waPending = waUrl(tel, m); location.href = mailUrl(to, m, X); setTimeout(() => { if (waPending && document.visibilityState === 'visible') { const u = waPending; waPending = null; location.href = u; } }, 8000); }
      else location.href = to ? mailUrl(to, m, X) : waUrl(tel, m);
      return;
    }
    if (t.dataset.fnshare !== undefined) { const F = window.__finFiles || []; try { if (F.length && navigator.canShare && navigator.canShare({ files: F })) { await navigator.share({ files: F, title: 'Dossier de fin de chantier', text: m }); return; } } catch (er) { if (er && er.name === 'AbortError') return; } toast('Partage de fichiers impossible ici : envoie le lien par mail ou WhatsApp'); }
  });
  window.__finOpen = (c) => open(c);
  window.__finSend = async (t) => { try { const d = await fs().doc('fins/' + t).get(); if (!d.exists) return toast('Dossier introuvable'); const X = d.data(); if (!$('#fn-css')) { const s = document.createElement('style'); s.id = 'fn-css'; s.textContent = css; document.head.appendChild(s); } close(); const o = document.createElement('div'); o.id = 'fn-ov'; document.body.appendChild(o); window.__finFiles = []; const c = (window.__chList && window.__chList().find((x) => x.fin === t)) || {}; sendPanel({ t, k: c.espace || '', client: X.client, contact: c.contact || '', tel: c.tel || '', mail: c.email || '', avis: X.avis, docs: X.docs || [] }); } catch (e) { toast('Impossible'); } };
  window.__finTest = { tarif, pdfRapport, pdfPV, pdfContrat, pdfCerfa, pdfDossier, libs, getCfg, read };
})();

/* ---------- Objectif annuel : tableau de bord sur l'accueil (gérant seulement) ---------- */
(() => {
  const eur = (v) => Math.round(v).toLocaleString('fr-FR') + ' €';
  let busy = false;
  async function draw() {
    const home = document.getElementById('v-accueil'); if (!home || home.hidden || busy || document.getElementById('obj27')) return;
    const u = window.firebase && firebase.auth && firebase.auth().currentUser; if (!u || u.email !== 'asclimventil@gmail.com') return;
    busy = true;
    try {
      const d = await firebase.firestore().doc('chantiersPriv/_objectif2027').get(); if (!d.exists || document.getElementById('obj27')) return;
      const o = d.data(), by = o.signeParMois || {}, an = String(o.annee || 2027), cible = o.cible || 1200000;
      const now = new Date(), ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      const sum = (y) => Object.entries(by).filter(([k]) => k.startsWith(y)).reduce((a, [, v]) => a + v, 0);
      const tot = sum(an), prev = sum(String(+an - 1)), mois = by[ym] || 0, att = o.enAttente || [], attT = att.reduce((a, x) => a + (x.ht || 0), 0);
      const pc = Math.min(100, tot / cible * 100), pm = Math.min(100, mois / (cible / 12) * 100);
      const bar = (p, c) => '<div style="height:10px;border-radius:6px;background:rgba(127,127,127,.25);overflow:hidden;margin:4px 0 10px"><div style="height:100%;width:' + p.toFixed(1) + '%;background:' + c + '"></div></div>';
      const box = document.createElement('div'); box.id = 'obj27'; box.className = 'card'; box.style.cssText = 'margin:10px 0;padding:14px;border-radius:14px';
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:18px">🎯 Objectif ' + an + '</b><span style="opacity:.7;font-size:13px">' + eur(cible) + ' HT</span></div>'
        + '<div style="margin-top:8px;font-size:15px">Signé en ' + an + ' : <b>' + eur(tot) + '</b> (' + pc.toFixed(0) + ' %)</div>' + bar(pc, '#2e7d32')
        + '<div style="font-size:15px">Ce mois-ci : <b>' + eur(mois) + '</b> / ' + eur(cible / 12) + '</div>' + bar(pm, '#1565c0')
        + '<div style="font-size:15px">Devis en attente de réponse : <b>' + eur(attT) + '</b> (' + att.length + ')</div>'
        + '<details style="margin-top:6px"><summary style="cursor:pointer;opacity:.8">Voir les devis en attente</summary>' + att.slice().sort((a, b) => b.ht - a.ht).map((x) => '<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;font-size:14px"><span>' + String(x.ref + ' · ' + x.nom).replace(/[<>&]/g, '') + '</span><b>' + eur(x.ht) + '</b></div>').join('') + '</details>'
        + '<div style="opacity:.6;font-size:12px;margin-top:6px">' + (+an - 1) + ' : ' + eur(prev) + ' signés · mis à jour le ' + new Date(o.maj || Date.now()).toLocaleDateString('fr-FR') + '</div>';
      home.insertBefore(box, home.children[1] || null);
    } catch (e) {} finally { busy = false; }
  }
  setInterval(draw, 2000);
})();

/* Fermeture de fin d'année : message programmé aux salariés + appli bloquée pendant la fermeture (fx) */
(function fx() {
  const P = (s) => Date.parse(s);
  const DEB = P('2026-12-23T18:00:00+01:00'), FIN = P('2027-01-04T00:00:00+01:00');
  const TA = 'Bonjour à tous 👋\n\nPetit rappel : AS CLIMVENTIL est fermée pour les fêtes, du mercredi 23 décembre au soir jusqu\'au dimanche 3 janvier inclus.\n\nReprise le lundi 4 janvier (au CFA ou en entreprise, selon votre calendrier d\'apprentissage).\n\nPensez à bien pointer votre départ aujourd\'hui. Pendant la fermeture, l\'application sera fermée : elle rouvrira à la reprise.\n\n⚠️ À partir de janvier 2027 : pointage obligatoire.\n\nChaque arrivée et chaque départ doit être pointé dans l’application. Une heure non pointée ne sera pas prise en compte dans le relevé envoyé au comptable tant qu’elle n’est pas justifiée et validée par André. Un oubli de pointage répété est un manquement aux consignes et pourra faire l’objet d’une sanction (avertissement).\n\nMerci pour votre travail cette année, et bonnes fêtes à vous et à vos familles ! 🎄\n\nAndré';
  const TB = 'Bonjour à tous 👋\n\nPetit rappel : AS CLIMVENTIL est fermée pour les fêtes, du mercredi 23 décembre au soir jusqu\'au dimanche 3 janvier inclus.\n\nReprise le lundi 4 janvier à 8h.\n\nPensez à bien pointer votre départ ce soir. Pendant la fermeture, l\'application sera fermée : elle rouvrira à la reprise.\n\n⚠️ À partir de janvier 2027 : pointage obligatoire.\n\nChaque arrivée et chaque départ doit être pointé dans l’application. Une heure non pointée ne sera pas prise en compte dans le relevé envoyé au comptable tant qu’elle n’est pas justifiée et validée par André. Un oubli de pointage répété est un manquement aux consignes et pourra faire l’objet d’une sanction (avertissement).\n\nMerci pour votre travail cette année, et bonnes fêtes à vous et à vos familles ! 🎄\n\nAndré';
  const MSG = [
    { k: 'fx26a', at: P('2026-12-23T12:00:00+01:00'), uids: ['Yrox6cbnIjcXEWa5RAw7UhsD1Gp2', 'jy0UkeJLLXRyhqMceXVsAftCpxA2'], txt: TA },
    { k: 'fx26b', at: P('2026-12-23T16:00:00+01:00'), uids: ['lGxU6lBLzsV21t2TR9OakYvwIJS2', 'AGx2ULmXEGTJLvOtQZo5KrLwLM13', 'YhjGxKgp9Af6XQecAyDYO2Rqxvc2'], txt: TB }
  ];
  const LOCK = '🎄 AS CLIMVENTIL est fermée pour les fêtes\n\ndu 23 décembre au soir au 3 janvier inclus.\n\nL\'application rouvrira le lundi 4 janvier.\n\nBonnes fêtes à tous !\nAndré';
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const br = (t) => esc(t).replace(/\n/g, '<br>');
  const user = () => { try { return window.firebase && firebase.apps.length ? firebase.auth().currentUser : null; } catch (e) { return null; } };
  const isAdm = (u) => { const e = String((u && u.email) || '').toLowerCase(); return ((window.APP_CONFIG || {}).admins || []).some((a) => String(a).toLowerCase() === e); };
  const seen = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
  const see = (k) => { try { localStorage.setItem(k, '1'); } catch (e) {} };
  function lockOn(test) {
    if (document.getElementById('fx-lock')) return;
    const d = document.createElement('div'); d.id = 'fx-lock';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(160deg,#0b3d63,#0e6aa8);color:#fff;display:flex;align-items:center;justify-content:center;padding:28px;text-align:center;font:600 19px/1.5 system-ui,sans-serif;touch-action:none');
    d.innerHTML = '<div style="max-width:420px"><div style="font-size:64px;margin-bottom:12px">🎄</div><div>' + br(LOCK) + '</div>' + (test ? '<button id="fx-x" style="margin-top:22px;padding:10px 18px;border:0;border-radius:10px;font:600 15px system-ui">Fermer l\'aperçu</button>' : '') + '</div>';
    ['click', 'touchstart', 'keydown', 'contextmenu'].forEach((ev) => d.addEventListener(ev, (e) => { if (test && e.target.id === 'fx-x') { d.remove(); return; } e.stopPropagation(); }, true));
    document.body.appendChild(d);
  }
  const lockOff = () => { const d = document.getElementById('fx-lock'); if (d) d.remove(); };
  function popup(m, test) {
    if (document.getElementById('fx-pop')) return;
    const d = document.createElement('div'); d.id = 'fx-pop';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:18px');
    d.innerHTML = '<div style="background:#fff;color:#111;border-radius:16px;max-width:440px;width:100%;padding:22px;font:15px/1.5 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="font:700 18px system-ui;margin-bottom:10px;color:#0b3d63">📢 Message d\'André</div><div>' + br(m.txt) + '</div><button id="fx-ok" style="margin-top:18px;width:100%;padding:12px;border:0;border-radius:10px;background:#0e6aa8;color:#fff;font:700 16px system-ui">J\'ai compris 👍</button></div>';
    d.querySelector('#fx-ok').onclick = () => { if (!test) see(m.k); d.remove(); };
    document.body.appendChild(d);
  }
  function tick() {
    const u = user(); if (!u) { lockOff(); return; }
    const now = Date.now();
    if (!isAdm(u) && now >= DEB && now < FIN) lockOn(); else if (!window.__fxTestOn) lockOff();
    if (now < FIN) MSG.forEach((m) => { if (now >= m.at && m.uids.includes(u.uid) && !seen(m.k) && !(now >= DEB && !isAdm(u))) popup(m); });
  }
  window.__fxTest = (w) => { window.__fxTestOn = w === 'lock'; if (w === 'lock') lockOn(true); else popup(MSG[w === 'a' ? 0 : 1], true); };
  setTimeout(tick, 2500); setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();

/* Module Formation climatisation (fo) */
(function fo() {
  const C = [
    { k: 'secu', t: '🦺 Consignes de sécurité', svg: '<svg viewBox="0 0 320 90" xmlns="http://www.w3.org/2000/svg"><g font-family="sans-serif" font-size="10" text-anchor="middle"><circle cx="35" cy="35" r="24" fill="#1565c0"/><text x="35" y="40" fill="#fff" font-size="18">👓</text><text x="35" y="78">Lunettes</text><circle cx="95" cy="35" r="24" fill="#1565c0"/><text x="95" y="40" fill="#fff" font-size="18">🧤</text><text x="95" y="78">Gants</text><circle cx="155" cy="35" r="24" fill="#1565c0"/><text x="155" y="40" fill="#fff" font-size="18">🥾</text><text x="155" y="78">Chaussures</text><circle cx="215" cy="35" r="24" fill="#1565c0"/><text x="215" y="40" fill="#fff" font-size="18">⛑️</text><text x="215" y="78">Casque/harnais</text><circle cx="280" cy="35" r="24" fill="#c62828"/><text x="280" y="40" fill="#fff" font-size="18">🧯</text><text x="280" y="78">Extincteur</text></g></svg>',
      p: [
        ['EPI obligatoires', 'Lunettes de protection et gants à chaque manipulation de fluide (risque de gelure : le fluide liquide est à -40 °C à la détente). Chaussures de sécurité toujours. Harnais en hauteur, gants anti-chaleur pour la brasure.'],
        ['Électricité : consigner AVANT de toucher', '1. Couper (disjoncteur + coupure de proximité). 2. Cadenasser / afficher « Travaux en cours ». 3. VÉRIFIER l\'absence de tension avec un VAT, sur toutes les bornes. 4. Attention : les cartes inverter gardent une tension dangereuse quelques minutes après la coupure (condensateurs) — attendre 5 à 10 min et vérifier.'],
        ['Travail en hauteur', 'Nacelle : uniquement avec CACES/autorisation, harnais attaché dans le panier. Toiture : ne jamais marcher sur les translucides (skydômes, plaques éclairantes), rester à distance des bords sans garde-corps. Échelle = accès seulement, pas poste de travail.'],
        ['Fluides frigorigènes', 'Ne jamais chauffer une bouteille, ne jamais la remplir à plus de 80 %. Bouteilles debout, attachées dans le camion. Le R32 est légèrement inflammable (A2L) : aérer, pas de flamme ni d\'étincelle pendant qu\'il y a du fluide dans le circuit. Toujours récupérer le fluide (le dégazage est interdit).'],
        ['Azote et bouteilles', 'Azote : TOUJOURS avec un détendeur. Jamais d\'oxygène ni d\'air comprimé dans un circuit frigorifique (risque d\'explosion avec l\'huile). Bouteilles fermées et attachées quand on ne s\'en sert pas.'],
        ['Brasure = risque incendie', 'Extincteur à portée de main, écran thermique sur les murs et les isolants, éloigner les produits inflammables. Après la brasure, surveiller la zone 30 min (feu couvant). Sur site client : permis de feu si demandé.']
      ] },
    { k: 'elec', t: '⚡ Branchement électrique', svg: '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" font-size="10"><text x="5" y="14" font-weight="bold">Code couleur (NF C 15-100)</text><rect x="5" y="22" width="60" height="12" fill="#6d3b1e"/><text x="72" y="32">Phase (L / L1) : marron</text><rect x="5" y="40" width="60" height="12" fill="#111"/><text x="72" y="50">Phase L2 : noir</text><rect x="5" y="58" width="60" height="12" fill="#888"/><text x="72" y="68">Phase L3 : gris</text><rect x="5" y="76" width="60" height="12" fill="#4fa3e0"/><text x="72" y="86">Neutre (N) : bleu clair</text><rect x="5" y="94" width="60" height="12" fill="#2e7d32"/><rect x="5" y="94" width="60" height="4" fill="#fdd835"/><rect x="5" y="102" width="60" height="4" fill="#fdd835"/><text x="72" y="104">Terre : vert/jaune (jamais autre chose)</text><text x="5" y="130" font-weight="bold">Mono-split : UE ⇄ UI = câble 4G1,5</text><text x="5" y="145">bornes 1 ⇄ 1, 2 ⇄ 2, 3 ⇄ 3 + terre (ne jamais croiser)</text></svg>',
      p: [
        ['Code couleur', 'Phase : marron (en tri : L1 marron, L2 noir, L3 gris). Neutre : bleu clair. Terre : vert/jaune, réservé uniquement à la terre. Le bleu ne sert JAMAIS de phase et le vert/jaune n\'est jamais un conducteur actif.'],
        ['Protection et coupure', 'Chaque groupe a sa ligne depuis le tableau : disjoncteur dédié (calibre et courbe indiqués dans la notice du fabricant), différentiel 30 mA, et une coupure de proximité à côté du groupe extérieur (obligatoire, cadenassable). Section du câble selon l\'intensité et la longueur (voir notice). Câble extérieur : résistant aux UV ou sous goulotte/capot.'],
        ['Mono-split', 'Alimentation 230 V en général sur le groupe extérieur (L, N, terre) — vérifier dans la notice : certaines marques alimentent par l\'unité intérieure. Liaison UE ⇄ UI : câble 4G1,5 mm² (3 conducteurs + terre) : borne 1 vers 1, 2 vers 2, 3 (signal) vers 3, terre vers terre. Chez Mitsubishi les bornes s\'appellent S1, S2, S3. Inverser deux fils = défaut de communication ou carte grillée.'],
        ['Multi-split', 'Un seul groupe extérieur, une seule alimentation. Chaque unité intérieure a SON câble 4G1,5 vers SON bornier sur le groupe (A, B, C, D…), et les liaisons frigo de la même unité doivent arriver sur la MÊME lettre. Erreur classique : câble de la chambre sur B et tuyaux de la chambre sur A → la mauvaise pièce chauffe/refroidit.'],
        ['VRV / DRV', 'Le groupe extérieur a sa propre alimentation (souvent tri 400 V : L1, L2, L3, N, terre). Les unités intérieures sont alimentées à part en 230 V (3G1,5, on peut repiquer d\'une unité à l\'autre selon la notice). La communication passe par un bus 2 fils (Daikin : F1/F2), câble 2 x 0,75 à 1,25 mm², non polarisé, de préférence blindé, en série d\'unité en unité (pas en étoile, pas de boucle). Télécommandes sur P1/P2. JAMAIS de 230 V sur F1/F2 ou P1/P2 : ça détruit les cartes.'],
        ['Avant de mettre sous tension', 'Serrer toutes les bornes, vérifier qu\'aucun brin ne dépasse, contrôler la tension au tableau (230 V / 400 V), contrôler le serrage de la terre. Sur VRV : ne mettre sous tension qu\'une fois tout le bus raccordé, puis laisser le groupe faire sa détection automatique des unités.']
      ] },
    { k: 'braz', t: '🔥 Brasure et réglage du chalumeau', svg: '<svg viewBox="0 0 320 130" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" font-size="10"><text x="5" y="12" font-weight="bold">Flamme NEUTRE (la bonne)</text><rect x="5" y="20" width="40" height="14" fill="#555"/><ellipse cx="70" cy="27" rx="22" ry="6" fill="#1e88e5"/><ellipse cx="140" cy="27" rx="60" ry="9" fill="#90caf9" opacity=".7"/><text x="210" y="31">dard bleu net, bien dessiné</text><text x="5" y="62" font-weight="bold">Flamme CARBURANTE (trop d\'acétylène)</text><rect x="5" y="70" width="40" height="14" fill="#555"/><ellipse cx="70" cy="77" rx="22" ry="6" fill="#1e88e5"/><ellipse cx="100" cy="77" rx="36" ry="8" fill="#fff59d"/><ellipse cx="160" cy="77" rx="55" ry="9" fill="#ffcc80" opacity=".7"/><text x="225" y="81">panache blanc autour du dard</text><text x="5" y="112" font-weight="bold">Flamme OXYDANTE (trop d\'oxygène) :</text><text x="5" y="126">dard court et pointu, sifflante → abîme le cuivre</text></svg>',
      p: [
        ['Préparer les tubes', 'Couper au coupe-tube (jamais à la scie), ébavurer, calibrer, nettoyer l\'extérieur à l\'abrasif. Emboîtement correct (le tube rentre jusqu\'au fond de l\'emboîture). Tube toujours bouché quand on ne travaille pas dessus.'],
        ['Balayage à l\'azote : obligatoire', 'Faire circuler de l\'azote à faible débit dans le tube PENDANT la brasure (et jusqu\'au refroidissement) : sinon l\'intérieur s\'oxyde (calamine) et ces paillettes bouchent le détendeur et abîment le compresseur. Débit faible : on doit juste sentir le gaz sortir à l\'autre bout.'],
        ['Réglage des détendeurs (oxyacétylénique)', 'Valeurs habituelles : oxygène ≈ 2 bar, acétylène ≈ 0,5 bar (jamais plus de 1,5 bar). Vérifier les clapets anti-retour / dispositifs anti-retour de flamme et l\'état des tuyaux.'],
        ['Allumer et éteindre', 'Allumage : ouvrir un peu l\'ACÉTYLÈNE, allumer avec l\'allume-chalumeau (pas de briquet), puis ouvrir l\'OXYGÈNE jusqu\'à la flamme neutre (dard bleu net, sans panache blanc). Extinction : fermer l\'ACÉTYLÈNE d\'abord, puis l\'oxygène. Fin de journée : fermer les bouteilles et purger les tuyaux.'],
        ['Faire la brasure', 'Cuivre/cuivre : baguette cuivre-phosphore (2 à 5 % d\'argent), sans décapant. Cuivre/laiton ou acier : baguette argent (≈ 40 %) + décapant. Chauffer tout le tour du raccord, d\'abord le tube puis l\'emboîture, jusqu\'au rouge sombre / rouge cerise ; poser la baguette À L\'OPPOSÉ de la flamme : le métal doit fondre et être aspiré par la chaleur (capillarité). Ne pas faire fondre la baguette dans la flamme.'],
        ['Après', 'Laisser refroidir sous azote, sans tremper dans l\'eau. Nettoyer le décapant (il est corrosif). Contrôle visuel : congé de brasure régulier sur tout le tour, pas de trou ni de goutte.']
      ] },
    { k: 'azote', t: '🧪 Épreuve à l\'azote (étanchéité)', svg: '', p: [
        ['Principe', 'Avant le tirage au vide, on met le circuit sous pression d\'azote sec pour trouver les fuites. Les vannes du groupe extérieur restent FERMÉES (le groupe est déjà chargé en usine).'],
        ['Pression', 'Monter par paliers jusqu\'à la pression d\'épreuve donnée par le fabricant dans la notice (souvent autour de 40 bar en R410A / R32). Ne jamais dépasser la pression maximale (PS) indiquée sur la plaque de l\'unité intérieure et des composants.'],
        ['Durée et contrôle', 'Noter la pression et la température, attendre (au minimum 30 min, idéalement plusieurs heures ou une nuit sur les gros réseaux). La pression ne doit pas baisser (attention : elle varie un peu avec la température). Rechercher les fuites à l\'eau savonneuse / bombe de détection sur tous les raccords et brasures.'],
        ['Après', 'Vider l\'azote dehors, puis passer au tirage au vide. Noter le résultat sur la fiche d\'intervention.']
      ] },
    { k: 'vide', t: '🌀 Tirage au vide : les bonnes valeurs', svg: '<svg viewBox="0 0 320 120" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" font-size="10"><rect x="5" y="40" width="70" height="40" rx="6" fill="#455a64"/><text x="40" y="64" fill="#fff" text-anchor="middle">Pompe</text><text x="40" y="95" text-anchor="middle">2 étages</text><line x1="75" y1="60" x2="120" y2="60" stroke="#ffb300" stroke-width="4"/><rect x="120" y="35" width="80" height="50" rx="6" fill="#1565c0"/><text x="160" y="57" fill="#fff" text-anchor="middle">Vacuomètre</text><text x="160" y="73" fill="#fff" text-anchor="middle" font-weight="bold">≤ 500 µm</text><line x1="200" y1="60" x2="245" y2="60" stroke="#ffb300" stroke-width="4"/><rect x="245" y="30" width="70" height="60" rx="6" fill="#90a4ae"/><text x="280" y="57" text-anchor="middle">Groupe</text><text x="280" y="72" text-anchor="middle">(vannes</text><text x="280" y="85" text-anchor="middle">fermées)</text><text x="5" y="115">Flexibles courts et gros diamètre = vide plus rapide</text></svg>',
      p: [
        ['Pourquoi', 'Le vide retire l\'air et surtout l\'HUMIDITÉ du circuit. L\'humidité + l\'huile POE des R410A / R32 = acide, bouchons de glace au détendeur, compresseur détruit. On ne fait JAMAIS le vide avec le compresseur du groupe.'],
        ['Matériel', 'Pompe à vide 2 étages avec huile propre (vidanger souvent), vacuomètre électronique (le manomètre du manifold n\'est pas assez précis), flexibles courts. Idéal : retirer les obus des vannes pour aller plus vite.'],
        ['Valeurs à atteindre', 'Descendre à 500 microns (µm) ou moins = 0,67 mbar = 67 Pa. Temps minimum : 30 minutes même si la valeur est atteinte avant (plus long pour les grandes longueurs et les VRV).'],
        ['Test de remontée (obligatoire)', 'Isoler la pompe (fermer la vanne), attendre 10 à 15 minutes en surveillant le vacuomètre. Ça reste sous ≈ 1 000 µm et ça se stabilise : c\'est bon. Ça remonte vite et sans s\'arrêter : FUITE → retour à l\'épreuve azote. Ça remonte puis se stabilise plus haut : il reste de l\'humidité → continuer le vide.'],
        ['Fin', 'Fermer le manifold, arrêter la pompe, puis ouvrir les vannes du groupe (voir mise en service). Noter la valeur de vide obtenue sur la fiche.']
      ] },
    { k: 'mes', t: '✅ Mise en service', svg: '', p: [
        ['Avant d\'ouvrir les vannes', 'Épreuve azote OK, vide OK (≤ 500 µm, remontée OK). Évacuation des condensats testée à l\'eau (pente, pompe de relevage qui démarre et qui pompe). Alimentation et câbles vérifiés et serrés.'],
        ['Charge complémentaire', 'Le groupe est préchargé pour une longueur donnée (voir étiquette / notice). Au-delà : ajouter la charge indiquée par la notice, en grammes par mètre de ligne liquide, PESÉE à la balance. R410A : toujours en phase LIQUIDE (bouteille retournée ou à plongeur). Noter la quantité ajoutée sur l\'étiquette du groupe et sur le CERFA.'],
        ['Ouvrir les vannes', 'Ouvrir complètement la vanne liquide puis la vanne gaz à la clé 6 pans, remettre et serrer les bouchons (ce sont eux qui font l\'étanchéité). Contrôler les raccords flare au détecteur de fuite.'],
        ['Mise en route et contrôles', 'Mettre en froid à fond pendant 15 à 20 min. Contrôler : écart de température entre la reprise et le soufflage d\'environ 8 à 12 °C en froid ; intensité absorbée inférieure à celle de la plaque ; pas de bruit ni de vibration anormale ; évacuation des condensats qui coule. Tester aussi en chaud. Sur VRV : laisser le groupe faire son test et sa détection d\'unités, vérifier les codes erreur.'],
        ['Papiers', 'Fiche d\'intervention / PV de mise en service, CERFA 15497 si du fluide a été ajouté, photos dans l\'appli, explication du fonctionnement et de la télécommande au client.']
      ] },
    { k: 'ent', t: '🧽 Entretien unités intérieures et extérieures', svg: '', p: [
        ['Avant de commencer', 'Couper l\'alimentation (consignation), protéger le sol et le mobilier, prévoir une housse de nettoyage pour les murales.'],
        ['Unité intérieure', 'Filtres : dépoussiérer à l\'aspirateur, laver à l\'eau tiède, bien sécher avant de remettre. Batterie : nettoyant spécial (mousse non acide), rincer, sans tordre les ailettes. Turbine et volets : nettoyer (la crasse sur la turbine fait du bruit et souffle mal). Bac et évacuation des condensats : nettoyer, verser de l\'eau pour vérifier que ça s\'écoule (ou que la pompe de relevage démarre), pastille ou traitement anti-bactérien. Désinfecter (spray désinfectant pour clim). Vérifier la télécommande et les piles.'],
        ['Unité extérieure', 'Enlever feuilles et déchets autour et dans la batterie. Nettoyer la batterie de l\'INTÉRIEUR vers l\'extérieur, à basse pression (pas de nettoyeur haute pression sur les ailettes). Vérifier fixations, supports, plots anti-vibratiles, état de l\'isolant des liaisons (UV), câbles et coupure de proximité, évacuation des condensats en mode chaud.'],
        ['Contrôles de fonctionnement', 'Remettre en route : écart de température reprise/soufflage, intensité, bruits, codes erreur. Noter tout sur la fiche d\'entretien avec photos avant/après.'],
        ['Contrôle d\'étanchéité réglementaire', 'Obligatoire dès 5 tonnes équivalent CO2 de fluide dans l\'appareil : environ 2,4 kg de R410A ou 7,4 kg de R32. Au moins une fois par an (sans détecteur de fuite permanent), par une entreprise avec l\'attestation de capacité, avec détecteur contrôlé, et remplir le CERFA 15497.']
      ] },
    { k: 'regl', t: '📋 Fluides et papiers', svg: '', p: [
        ['CERFA 15497', 'À remplir à CHAQUE manipulation de fluide : mise en service avec charge, récupération, contrôle d\'étanchéité, démantèlement. Un exemplaire pour le client, un pour nous.'],
        ['Récupération', 'Le fluide récupéré va dans une bouteille de récupération identifiée (un seul type de fluide par bouteille), ramenée chez Rolesco. Le bordereau BSFF est fait sur Trackdéchets.'],
        ['Attestation de capacité', 'AS CLIMVENTIL a l\'attestation de capacité (catégorie I). Seule une personne qui a l\'attestation d\'aptitude (fluides) peut manipuler le fluide. Les apprentis travaillent toujours avec un technicien qualifié.']
      ] }
  ];
  const css = '#fo-btn{display:flex;align-items:center;gap:10px;width:100%;margin:10px 0;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#0b3d63,#1976d2);color:#fff;font:700 16px system-ui;text-align:left;box-shadow:0 3px 10px rgba(0,0,0,.15)}#fo-btn small{display:block;font-weight:400;opacity:.85;font-size:12px}#fo-ov{position:fixed;inset:0;z-index:99990;background:#f4f6f9;overflow:auto;font:15px/1.5 system-ui,sans-serif;color:#1b1b1b}#fo-ov header{position:sticky;top:0;background:#0b3d63;color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px;z-index:2}#fo-ov header b{flex:1;font-size:17px}#fo-ov header button{background:rgba(255,255,255,.18);border:0;color:#fff;border-radius:10px;padding:8px 12px;font:600 14px system-ui}.fo-ch{background:#fff;margin:10px;border-radius:14px;box-shadow:0 1px 4px rgba(0,0,0,.08);overflow:hidden}.fo-ch>summary{padding:14px;font-weight:700;font-size:16px;cursor:pointer;list-style:none}.fo-ch[open]>summary{border-bottom:1px solid #e3e7ee}.fo-in{padding:6px 14px 14px}.fo-in svg{width:100%;height:auto;margin:8px 0;background:#f8fafc;border-radius:10px}.fo-p{margin:10px 0}.fo-p b{display:block;color:#0b3d63;margin-bottom:2px}.fo-ok{display:flex;align-items:center;gap:8px;margin-top:12px;padding:10px;border-radius:10px;background:#e8f5e9;font-weight:600}';
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lu = () => { try { return JSON.parse(localStorage.getItem('foLu') || '{}'); } catch (e) { return {}; } };
  function open() {
    if (document.getElementById('fo-ov')) return;
    const L = lu();
    const d = document.createElement('div'); d.id = 'fo-ov';
    d.innerHTML = '<header><b>🎓 Formation climatisation</b><button id="fo-x">Fermer</button></header><div style="padding:10px 14px 0;font-size:13px;color:#555">Les bases à connaître sur chantier. En cas de doute : la notice du fabricant et André ont toujours raison.</div>' + C.map((c) => '<details class="fo-ch" data-k="' + c.k + '"><summary>' + (L[c.k] ? '✅ ' : '') + esc(c.t) + '</summary><div class="fo-in">' + (c.svg || '') + c.p.map((x) => '<div class="fo-p"><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</div>').join('') + '<label class="fo-ok"><input type="checkbox" data-lu="' + c.k + '"' + (L[c.k] ? ' checked' : '') + '> J\'ai lu et compris ce chapitre</label></div></details>').join('') + '<div style="height:30px"></div>';
    d.addEventListener('click', (e) => { if (e.target.id === 'fo-x') d.remove(); });
    d.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.lu; if (!k) return; const M = lu(); if (e.target.checked) M[k] = Date.now(); else delete M[k]; try { localStorage.setItem('foLu', JSON.stringify(M)); } catch (er) {} });
    document.body.appendChild(d);
  }
  window.__foOpen = open;
  function place() {
    const home = document.getElementById('v-accueil'); if (!home || document.getElementById('fo-btn')) return;
    if (!document.getElementById('fo-css')) { const s = document.createElement('style'); s.id = 'fo-css'; s.textContent = css; document.head.appendChild(s); }
    const b = document.createElement('button'); b.id = 'fo-btn'; b.type = 'button';
    b.innerHTML = '<span style="font-size:26px">🎓</span><span>Formation climatisation<small>Sécurité, électricité, brasure, azote, vide, mise en service, entretien</small></span>';
    b.onclick = open;
    home.appendChild(b);
  }
  setInterval(place, 2000); setTimeout(place, 1500);
})();
