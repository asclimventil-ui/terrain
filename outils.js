/* Outils terrain AS CLIMVENTIL :
   1. Calcul de la charge additionnelle (marque + longueur de ligne liquide)
   2. Dossier du chantier (plans du gérant, photos et vidéos des salariés)
   3. QR code « Avis Google » après la signature d'une fiche
   4. Tonnes éq. CO2 et prochain contrôle d'étanchéité par équipement */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const fr = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('fr-FR', { maximumFractionDigits: d });
  const toast = (m) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3000); };
  const when = (t) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  let fs = null, owner = false, uid = null, nom = '', avis = '', CH = null;

  const css = document.createElement('style');
  css.textContent = `
  .ot-ov{position:fixed;inset:0;z-index:55;background:var(--bg,#f4f6f8);overflow:auto;padding:14px 14px 90px}.ot-ov[hidden]{display:none}
  .ot-hd{display:flex;align-items:center;gap:10px;margin-bottom:12px}.ot-hd h2{flex:1;font:700 24px/1.1 "Barlow Condensed",sans-serif;margin:0}
  .ot-bt{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px}
  .ot-bt label,.ot-bt button{min-height:52px;font-size:16px;display:flex;align-items:center;justify-content:center;gap:6px;position:relative;overflow:hidden}
  .ot-bt input[type=file]{position:absolute;inset:0;opacity:0}
  .ot-sec{font:700 19px "Barlow Condensed",sans-serif;margin:14px 0 8px}
  .ot-gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
  .ot-th{position:relative;background:var(--card,#fff);border:1px solid var(--line,#dde3e8);border-radius:10px;overflow:hidden;cursor:pointer}
  .ot-th img{width:100%;height:100px;object-fit:cover;display:block}.ot-th .vi{height:100px;display:grid;place-items:center;font-size:34px;background:#1d2a33;color:#fff}
  .ot-th small{display:block;padding:4px 6px;font-size:11px;color:var(--mute,#667);line-height:1.25}
  .ot-th button{position:absolute;top:4px;right:4px;width:28px;height:28px;min-height:0;padding:0;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff}
  #ot-view{position:fixed;inset:0;z-index:70;background:#000;display:flex;flex-direction:column}#ot-view[hidden]{display:none}
  #ot-view .sc{flex:1;overflow:auto;display:block;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}
  #ot-view img{max-width:100%;transition:none}#ot-view img.z2{max-width:none;width:220%}#ot-view img.z3{max-width:none;width:400%}
  #ot-view video{display:block;max-width:100%;max-height:85vh;margin:auto}
  #ot-view .bar{display:flex;gap:8px;padding:10px;background:#111;justify-content:center}
  .ot-res{background:var(--soft,#eef3f7);border-radius:12px;padding:14px;margin:10px 0;font-size:16px}.ot-res b{font-size:30px;display:block}
  .ot-ln{display:grid;grid-template-columns:1fr 1fr 1fr 40px;gap:6px;margin-bottom:6px;align-items:center}.ot-ln output{font-weight:700;text-align:right;white-space:nowrap}.ot-lh{display:grid;grid-template-columns:1fr 1fr 1fr 40px;gap:6px;font-size:12px;color:var(--mute,#667);margin-bottom:4px}.ot-tt{width:100%;border-collapse:collapse;font-size:15px;margin-top:8px}.ot-tt td{padding:3px 0}.ot-tt td:last-child{text-align:right;font-weight:700}.ot-tt tr.t td{border-top:2px solid currentColor;padding-top:6px;font-size:17px}
  .ot-tbl{width:100%;border-collapse:collapse;font-size:14px}.ot-tbl td,.ot-tbl th{border-bottom:1px solid var(--line,#dde3e8);padding:5px 4px;text-align:left}.ot-tbl input{min-height:36px;padding:4px 6px;width:100%}
  #ot-qr,#ot-qr2{position:fixed;inset:0;z-index:75;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:18px}#ot-qr[hidden]{display:none}
  #ot-qr .card,#ot-qr2 .card{max-width:360px;text-align:center}#ot-qr svg,#ot-qr2 svg{width:100%;height:auto;background:#fff;border-radius:10px}

  .ai-l{display:flex;flex-direction:column;gap:10px;margin-bottom:150px}
  .ai-m{max-width:88%;padding:10px 13px;border-radius:14px;font-size:16px;line-height:1.4;white-space:normal;word-wrap:break-word}
  .ai-m.u{align-self:flex-end;background:var(--bp,#2f6fd0);color:#fff;border-bottom-right-radius:4px}
  .ai-m.a{align-self:flex-start;background:var(--card,#fff);border:1px solid var(--line,#dde3e8);border-bottom-left-radius:4px}
  .ai-m img{max-width:160px;border-radius:8px;display:block;margin-bottom:6px}
  .ai-in{position:fixed;left:0;right:0;bottom:0;z-index:56;background:var(--bg,#f4f6f8);border-top:1px solid var(--line,#dde3e8);padding:8px 10px calc(8px + env(safe-area-inset-bottom))}
  .ai-in textarea{width:100%;min-height:52px;max-height:140px;font-size:16px}
  .ai-in .row{display:flex;gap:6px;margin-top:6px}.ai-in .row>*{min-height:46px}
  .ai-pv{display:flex;gap:6px;margin-bottom:6px}.ai-pv img{height:54px;border-radius:6px}
  `;
  document.head.appendChild(css);

  const ov = document.createElement('div'); ov.className = 'ot-ov'; ov.hidden = true; document.body.appendChild(ov);
  const vw = document.createElement('div'); vw.id = 'ot-view'; vw.hidden = true; document.body.appendChild(vw);
  const closeOv = () => { ov.hidden = true; ov.innerHTML = ''; if (unsubM) { unsubM(); unsubM = null; } };

  /* =========================================================
     1. Charge additionnelle
     ========================================================= */
  // Valeurs par défaut (g par mètre de ligne liquide, longueur déjà préchargée en m).
  // Le gérant peut les corriger dans l'appli (« Modifier les valeurs »), elles sont alors partagées avec l'équipe.
  const DEF = {
    split: [
      { m: 'Daikin', g: 20, pre: 10 },
      { m: 'Mitsubishi Electric', g: 20, pre: 7 },
      { m: 'Toshiba', g: 20, pre: 15 },
      { m: 'Atlantic / Fujitsu', g: 20, pre: 15 },
      { m: 'Panasonic', g: 15, pre: 7.5 },
      { m: 'LG', g: 20, pre: 7.5 },
      { m: 'Samsung', g: 15, pre: 5 },
      { m: 'Autre (saisir)', g: 20, pre: 10 },
    ],
    vrv: [
      { m: 'Daikin VRV', d: { '1/4': 22, '3/8': 59, '1/2': 120, '5/8': 180, '3/4': 260, '7/8': 370 } },
      { m: 'Mitsubishi City Multi', d: { '1/4': 24, '3/8': 60, '1/2': 120, '5/8': 200, '3/4': 290, '7/8': 400 } },
      { m: 'Toshiba VRF', d: { '1/4': 25, '3/8': 55, '1/2': 105, '5/8': 160, '3/4': 230, '7/8': 340 } },
      { m: 'Autre (saisir)', d: { '1/4': 22, '3/8': 59, '1/2': 120, '5/8': 180, '3/4': 260, '7/8': 370 } },
    ],
  };
  const DIAM = ['1/4', '3/8', '1/2', '5/8', '3/4', '7/8'];
  const tab = () => CH || DEF;
  let cMode = 'split', cLines = [{ d: '3/8', l: '' }], cEdit = false, cBrand = { split: 0, vrv: 0 };

  function calcHtml() {
    const T = tab();
    if (cEdit && owner) return calcEditHtml(T);
    const brands = T[cMode];
    return `<div class="row" style="margin-bottom:10px"><button class="btn ${cMode === 'split' ? 'p' : ''}" type="button" data-cmode="split" style="flex:1">Split / multi-split</button><button class="btn ${cMode === 'vrv' ? 'p' : ''}" type="button" data-cmode="vrv" style="flex:1">VRV / DRV</button></div>
    <form class="card" id="ot-cf" onsubmit="return false">
      <div class="f"><label for="ot-m">Marque</label><select id="ot-m">${brands.map((b, i) => `<option value="${i}"${i === cBrand[cMode] ? ' selected' : ''}>${esc(b.m)}</option>`).join('')}</select></div>
      ${cMode === 'split' ? `
      <div class="f"><label for="ot-l">Longueur de la ligne liquide (m)</label><input id="ot-l" inputmode="decimal" placeholder="Ex. 18"></div>
      <div class="g2"><div class="f"><label for="ot-g">g par mètre</label><input id="ot-g" inputmode="decimal"></div><div class="f"><label for="ot-p">Déjà préchargé (m)</label><input id="ot-p" inputmode="decimal"></div></div>`
      : `<p class="mute" style="margin:0 0 6px">Une ligne par diamètre de ligne liquide (ajoute autant de diamètres que nécessaire) :</p><div class="ot-lh"><span>Diamètre</span><span>Mètres</span><span style="text-align:right">Gaz</span><span></span></div><div id="ot-lines">${cLines.map((x, i) => `<div class="ot-ln"><select data-cd="${i}">${DIAM.map((d) => `<option value="${d}"${d === x.d ? ' selected' : ''}>${d}"</option>`).join('')}</select><input data-cl="${i}" inputmode="decimal" placeholder="mètres" value="${esc(x.l)}"><output data-co="${i}">–</output><button class="btn" type="button" data-crm="${i}" aria-label="Retirer">✕</button></div>`).join('')}</div>
      <button class="btn w p" type="button" data-cadd>+ Ajouter un diamètre</button>`}
      <div class="ot-res" id="ot-r">Choisis la marque et indique la longueur.</div>
      <p class="mute" style="font-size:13px">Valeurs indicatives : vérifie toujours la notice ou l'étiquette du groupe extérieur avant de charger.${cMode === 'vrv' ? ' Pour un VRV, ajoute aussi la charge propre aux unités si la notice le demande.' : ''}</p>
    </form>
    ${owner ? '<button class="btn w" type="button" data-cedit>Modifier les valeurs (gérant)</button>' : ''}`;
  }
  function calcEditHtml(T) {
    return `<form class="card" id="ot-ce" onsubmit="return false"><h3 style="margin-top:0">Split : g/m et longueur préchargée</h3>
      <table class="ot-tbl"><tr><th>Marque</th><th>g/m</th><th>Préchargé (m)</th></tr>${T.split.map((b, i) => `<tr><td><input data-sm="${i}" value="${esc(b.m)}"></td><td><input data-sg="${i}" inputmode="decimal" value="${esc(b.g)}"></td><td><input data-sp="${i}" inputmode="decimal" value="${esc(b.pre)}"></td></tr>`).join('')}</table>
      <h3>VRV / DRV : g par mètre selon le diamètre liquide</h3>
      <div style="overflow:auto"><table class="ot-tbl"><tr><th>Marque</th>${DIAM.map((d) => `<th>${d}"</th>`).join('')}</tr>${T.vrv.map((b, i) => `<tr><td><input data-vm="${i}" value="${esc(b.m)}" style="min-width:120px"></td>${DIAM.map((d) => `<td><input data-vd="${i}|${d}" inputmode="decimal" value="${esc(b.d[d] ?? '')}" style="min-width:52px"></td>`).join('')}</tr>`).join('')}</table></div>
      <div class="row" style="margin-top:10px"><button class="btn p" type="button" data-csave style="flex:1">Enregistrer pour toute l'équipe</button><button class="btn" type="button" data-ccancel>Annuler</button></div>
      <button class="btn w" type="button" data-creset style="margin-top:8px">Remettre les valeurs par défaut</button></form>`;
  }
  function calcRun() {
    const r = $('#ot-r'); if (!r) return;
    const T = tab(), b = T[cMode][+($('#ot-m') || {}).value || 0];
    if (cMode === 'split') {
      const L = num($('#ot-l').value), g = num($('#ot-g').value), p = num($('#ot-p').value);
      if (!L) { r.innerHTML = 'Indique la longueur de la ligne liquide.'; return; }
      const add = Math.max(0, L - p) * g;
      r.innerHTML = add > 0 ? `<b>${fr(add, 0)} g</b>soit ${fr(add / 1000, 3)} kg à ajouter<br><small>(${fr(L, 1)} m − ${fr(p, 1)} m préchargés) × ${fr(g, 1)} g/m</small>` : `<b>0 g</b>Rien à ajouter : la longueur est couverte par la précharge (${fr(p, 1)} m).`;
    } else {
      let tot = 0; const rows = [];
      cLines.forEach((x, i) => { const L = num(x.l), g = num(b.d[x.d]), kg = L * g / 1000, o = $(`[data-co="${i}"]`); if (o) o.textContent = L ? `${fr(kg, 2)} kg` : '–'; if (L) { tot += kg; rows.push(`<tr><td>${x.d}" : ${fr(L, 1)} m × ${fr(g, 0)} g/m</td><td>${fr(kg, 2)} kg</td></tr>`); } });
      r.innerHTML = tot ? `<b>${fr(tot, 2)} kg</b>charge additionnelle totale pour les liaisons<table class="ot-tt">${rows.join('')}<tr class="t"><td>TOTAL (${rows.length} diamètre${rows.length > 1 ? 's' : ''})</td><td>${fr(tot, 2)} kg</td></tr></table>` : 'Indique les longueurs par diamètre.';
    }
  }
  function calcFill() {
    if (cMode !== 'split') return calcRun();
    const b = tab().split[+($('#ot-m') || {}).value || 0]; if (!b) return;
    $('#ot-g').value = String(b.g).replace('.', ','); $('#ot-p').value = String(b.pre).replace('.', ','); calcRun();
  }
  function openCalc() {
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>Charge additionnelle</h2></div><div id="ot-cb">${calcHtml()}</div>`;
    ov.hidden = false; calcFill();
  }
  const calcRedraw = () => { $('#ot-cb').innerHTML = calcHtml(); calcFill(); };

  /* =========================================================
     2. Dossier du chantier
     ========================================================= */
  let unsubM = null, curCh = null, medias = [];
  const storage = () => { try { return window.firebase && firebase.storage ? firebase.storage() : null; } catch (e) { return null; } };
  const jpeg = (src, max, lim) => new Promise((ok, ko) => { const im = new Image(); im.onload = () => { let s = Math.min(1, max / Math.max(im.width, im.height)), q = .82, out; for (let n = 0; n < 7; n++) { const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); if (out.length < lim) break; if (q > .55) q -= .1; else s *= .82; } ok(out); }; im.onerror = ko; im.src = src; });
  const fileURL = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
  // photo du téléphone -> JPEG lisible (gère les très grosses photos et le format HEIC des téléphones)
  let heicP = null; const loadHeic = () => heicP || (heicP = new Promise((ok, ko) => { if (window.heic2any) return ok(window.heic2any); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/heic2any/0.0.4/heic2any.min.js'; s.onload = () => ok(window.heic2any); s.onerror = () => { heicP = null; ko(new Error('HEIC')); }; document.head.appendChild(s); }));
  async function photoURL(f, max) {
    const viaBitmap = async (b) => { const bm = await createImageBitmap(b); const s = Math.min(1, max / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close(); return c.toDataURL('image/jpeg', .88); };
    try { if (window.createImageBitmap) return await viaBitmap(f); } catch (e) {}
    try { const src = await fileURL(f); await imgOf(src); return src; } catch (e) {}
    if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '') || !f.type) { const h = await loadHeic(); let b = await h({ blob: f, toType: 'image/jpeg', quality: .85 }); if (Array.isArray(b)) b = b[0]; try { return await viaBitmap(b); } catch (e) { return await fileURL(b); } }
    throw new Error('photo illisible (' + (f.type || f.name || 'format inconnu') + ')');
  }
  const thumb = (src) => jpeg(src, 320, 40000);
  // filigrane « CHANTIER AS CLIMVENTIL » sur les photos, et bloc AS CLIMVENTIL qui remplace le cartouche des plans
  let logoIm = null; const logoImg = () => logoIm || (logoIm = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'logo.png'; }));
  const imgOf = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  async function wmPhoto(src) {
    const im = await imgOf(src), lg = await logoImg(), W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.drawImage(im, 0, 0); const T = 'CHANTIER AS CLIMVENTIL';
    // une bande au milieu de la photo : logo + « CHANTIER AS CLIMVENTIL »
    const bh = Math.round(Math.max(36, Math.min(W, H) * .11)), by = Math.round(H / 2 - bh / 2);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, by, W, bh);
    const ls = lg ? bh * .78 : 0; let fs = Math.round(bh * .5); g.font = '800 ' + fs + 'px Arial, sans-serif';
    while (fs > 10 && g.measureText(T).width + ls * 1.3 > W * .92) { fs--; g.font = '800 ' + fs + 'px Arial, sans-serif'; }
    const tw = g.measureText(T).width, x0 = (W - tw - (ls ? ls * 1.3 : 0)) / 2;
    if (lg) g.drawImage(lg, x0, by + (bh - ls) / 2, ls, ls);
    g.fillStyle = 'rgba(255,255,255,.92)'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(T, x0 + (ls ? ls * 1.3 : 0), by + bh / 2);
    return c.toDataURL('image/jpeg', .9);
  }
  // bloc AS CLIMVENTIL dessiné dans un rectangle
  function cartDraw(g, x, y, w, h, lg, frame) {
    g.fillStyle = '#fff'; g.fillRect(x, y, w, h); if (frame) { g.strokeStyle = '#1f63c9'; g.lineWidth = Math.max(1, Math.min(w, h) / 60); g.strokeRect(x, y, w, h); }
    const pad = Math.min(w, h) * .08, lgS = lg ? Math.min(h - 2 * pad, w * .3) : 0; if (lg) g.drawImage(lg, x + pad, y + (h - lgS) / 2, lgS, lgS);
    const tx = x + pad + (lgS ? lgS + pad : 0), tw = w - (tx - x) - pad;
    const lines = [['AS CLIMVENTIL', 800, '#1f63c9', 1.5], ['Climatisation · VMC', 600, '#333', 1], ['8 av. de la Carelle, 94290 Villeneuve-le-Roi', 400, '#333', 1], ['06 99 09 58 97 · asclimventil@yahoo.com', 400, '#333', 1]];
    let fs = (h - 2 * pad) / (lines.reduce((a, l) => a + l[3], 0) * 1.25); g.textBaseline = 'top'; g.textAlign = 'left';
    const fitW = (f) => Math.max(...lines.map((l) => { g.font = l[1] + ' ' + f * l[3] + 'px Arial, sans-serif'; return g.measureText(l[0]).width; }));
    while (fs > 4 && fitW(fs) > tw) fs *= .92;
    let ty = y + (h - lines.reduce((a, l) => a + l[3] * fs * 1.25, 0)) / 2;
    lines.forEach((l) => { g.font = l[1] + ' ' + fs * l[3] + 'px Arial, sans-serif'; g.fillStyle = l[2]; g.fillText(l[0], tx, ty); ty += l[3] * fs * 1.25; });
  }
  // trouve le cadre (case du cartouche) autour d'un point, en pixels ; null si pas de cadre net
  function cellAt(D, W, H, x, y) {
    x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return null;
    const dk = (a, b) => { const i = (b * W + a) * 4; return D[i] + D[i + 1] + D[i + 2] < 480; };
    const hl = (b) => { let n = 0; for (let a = x - 30; a <= x + 30; a++) if (a >= 0 && a < W && dk(a, b)) n++; return n >= 55; };
    const vl = (a) => { let n = 0; for (let b = y - 12; b <= y + 12; b++) if (b >= 0 && b < H && dk(a, b)) n++; return n >= 23; };
    let t = -1, bo = -1, l = -1, r = -1;
    for (let b = y - 1; b > Math.max(0, y - H * .3); b--) if (hl(b)) { t = b; break; }
    for (let b = y + 1; b < Math.min(H, y + H * .3); b++) if (hl(b)) { bo = b; break; }
    if (t < 0 || bo < 0 || bo - t < 20) return null;
    const vfull = (a) => { let n = 0; for (let b = t + 2; b <= bo - 2; b++) if (dk(a, b) || dk(Math.max(0, a - 1), b) || dk(Math.min(W - 1, a + 1), b)) n++; if (n / Math.max(1, bo - t - 3) < .9) return false; let m = 0; for (let b = t + 2; b <= bo - 2; b++) if (!dk(Math.max(0, a - 4), b) && !dk(Math.min(W - 1, a + 4), b)) m++; return m / Math.max(1, bo - t - 3) >= .6; };
    for (let a = x - 1; a > Math.max(0, x - W * .6); a--) if (vl(a) && vfull(a)) { l = a; break; }
    for (let a = x + 1; a < Math.min(W, x + W * .6); a++) if (vl(a) && vfull(a)) { r = a; break; }
    if (l < 0 || r < 0 || r - l < 40) return null;
    const run = (b) => { let n = 0; for (let a = l; a <= r; a++) if (dk(a, b) || dk(a, Math.max(0, b - 1)) || dk(a, Math.min(H - 1, b + 1))) n++; return n / (r - l + 1); };
    if (run(t) < .8 || run(bo) < .8) return null;
    return { x: l + 2, y: t + 2, w: r - l - 3, h: bo - t - 3 };
  }
  // cache automatiquement le cartouche du client sur un plan PDF (lu grâce au texte du PDF)
  async function autoCart(c, items) {
    const g = c.getContext('2d'), W = c.width, H = c.height, D = g.getImageData(0, 0, W, H).data, lg = await logoImg();
    const CO = /(?:\+33\s?|\b0)[1-9](?:[\s.\-]?\d{2}){4}\b|@[\w-]+\.|www\.|https?:|\bsiret\b|\bsiren\b|\br\.?c\.?s\.?\b/i, MO = /ma[iî]tre\s*d.\s*ouvrage|\bclient\b|propri[ée]taire/i;
    const zones = [], ins = (z, it) => it.x + it.w / 2 > z.x && it.x + it.w / 2 < z.x + z.w && it.y + it.h / 2 > z.y && it.y + it.h / 2 < z.y + z.h;
    const add = (it, k) => {
      if (zones.some((z) => z.cell && ins(z, it))) { const z = zones.find((q) => q.cell && ins(q, it)); if (k === 'co') z.k = 'co', z.tel = z.tel || /\d{2}[\s.]?\d{2}[\s.]?\d{2}/.test(it.s); return; }
      const cell = cellAt(D, W, H, it.x + it.w / 2, it.y + it.h / 2);
      if (cell && cell.w * cell.h < W * H * .08) zones.push({ ...cell, cell: true, k, tel: k === 'co' && /\d{2}[\s.]?\d{2}[\s.]?\d{2}/.test(it.s) });
      else zones.push({ x: it.x - 3, y: it.y - 3, w: it.w + 6, h: it.h + 6, k: 'txt' });
    };
    items.forEach((it) => { if (CO.test(it.s)) add(it, 'co'); else if (MO.test(it.s)) add(it, 'mo'); });
    if (!zones.length) return 0;
    const cos = zones.filter((z) => z.cell && z.k === 'co').sort((a, b) => (b.tel - a.tel) || (b.w * b.h - a.w * a.h)), main = cos[0];
    if (main) { // nom de la société du client, pour l'effacer ailleurs (ex. case « Dessiné »)
      const big = items.filter((it) => ins(main, it)).sort((a, b) => b.h - a.h)[0];
      const STOP = /^(soci[ée]t[ée]|entreprise|sarl|sas|sasu|eurl|groupe|cabinet|bureau|ets|the)$/i;
      const w = big && (big.s.match(/[A-Za-zÀ-ÿ]{3,}/g) || []).find((x) => !STOP.test(x));
      if (w) { const re = new RegExp('(^|[^A-Za-zÀ-ÿ])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-zÀ-ÿ])', 'i'); items.forEach((it) => { if (re.test(it.s) && !ins(main, it) && !zones.some((z) => ins(z, it))) zones.push({ x: it.x - 3, y: it.y - 3, w: it.w + 6, h: it.h + 6, k: 'txt' }); }); }
    }
    zones.forEach((z) => { if (z !== main) { g.fillStyle = '#fff'; g.fillRect(z.x, z.y, z.w, z.h); } });
    if (main) cartDraw(g, main.x, main.y, main.w, main.h, lg, false);
    return zones.length;
  }
  async function cartBake(src, R) {
    const im = await imgOf(src), lg = await logoImg(), W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0);
    const x = Math.min(R.x1, R.x2) * W, y = Math.min(R.y1, R.y2) * H, w = Math.abs(R.x2 - R.x1) * W, h = Math.abs(R.y2 - R.y1) * H;
    if (R.blank) { g.fillStyle = '#fff'; g.fillRect(x, y, w, h); } else cartDraw(g, x, y, w, h, lg, !R.cell);
    return c.toDataURL('image/jpeg', .92);
  }
  let pdfP = null;
  const loadPdf = () => pdfP || (pdfP = new Promise((ok, ko) => { if (window.pdfjsLib) return ok(window.pdfjsLib); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'; ok(window.pdfjsLib); }; s.onerror = () => { pdfP = null; ko(new Error('pdf')); }; document.head.appendChild(s); }));

  async function addMedia(type, files, st) {
    if (!curCh) return;
    const coll = fs.collection('chantiers/' + curCh.id + '/medias');
    const base = { type, auteur: uid, nomAuteur: nom || (owner ? 'Le gérant' : ''), t: Date.now() };
    let n = 0;
    for (const f of files) {
      try {
        if (type === 'video') {
          const S = storage(); if (!S) { toast('Vidéos pas encore activées : il faut activer le stockage Firebase.'); return; }
          if (f.size > 300 * 1024 * 1024) { toast('Vidéo trop longue (300 Mo max) : fais plusieurs vidéos plus courtes.'); continue; }
          const path = 'chantiers/' + curCh.id + '/' + uid + '/' + Date.now() + '.' + ((f.type.split('/')[1] || 'mp4').replace(/[^a-z0-9]/g, '') || 'mp4');
          const task = S.ref(path).put(f, { contentType: f.type || 'video/mp4' });
          await new Promise((ok, ko) => task.on('state_changed', (s) => { st.textContent = 'Envoi de la vidéo… ' + Math.round(100 * s.bytesTransferred / Math.max(1, s.totalBytes)) + ' %'; }, ko, ok));
          const url = await task.snapshot.ref.getDownloadURL();
          await coll.add({ ...base, url, path, taille: f.size });
        } else if (type === 'plan' && f.type === 'application/pdf') {
          st.textContent = 'Lecture du PDF…';
          const lib = await loadPdf(); const pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
          for (let p = 1; p <= Math.min(pdf.numPages, 30); p++) {
            st.textContent = 'Plan : page ' + p + ' / ' + pdf.numPages + '…';
            const pg = await pdf.getPage(p), vp0 = pg.getViewport({ scale: 1 }), sc = Math.min(3, 2400 / Math.max(vp0.width, vp0.height)), vp = pg.getViewport({ scale: sc });
            const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
            await pg.render({ canvasContext: g, viewport: vp }).promise;
            const raw = owner ? await jpeg(c.toDataURL('image/png'), 2400, 900000) : null; let masq = 0;
            try { const tc0 = await pg.getTextContent(); const its = tc0.items.filter((x) => x.str && x.str.trim()).map((x) => { const t = lib.Util.transform(vp.transform, x.transform), h = Math.hypot(t[2], t[3]) || 10; return { s: x.str, x: t[4], y: t[5] - h, w: (x.width || 0) * sc, h: h * 1.15 }; }); st.textContent = 'Plan : on cache le cartouche du client…'; masq = await autoCart(c, its); } catch (e) {}
            const img = await jpeg(c.toDataURL('image/png'), 2400, 900000);
            const iw = await new Promise((ok) => { const im = new Image(); im.onload = () => ok(im.naturalWidth || 0); im.onerror = () => ok(0); im.src = img; });
            const pts = iw ? vp0.width / iw : 0; let ech = 0;
            try { const tc = await pg.getTextContent(); const tx = tc.items.map((x) => x.str).join(' '); const mm = tx.match(/(?:[ée]ch(?:elle)?\.?\s*[:\-]?\s*)1\s*[\/:]\s*(\d{1,4})\b/i) || tx.match(/\b1\s*[\/:]\s*(20|25|50|75|100|125|150|200|250|500)\b/); if (mm) ech = +mm[1]; } catch (e) {}
            const ex = pts && ech ? { pts, ech, mpp: ech * 0.0254 / 72 * pts } : pts ? { pts } : {};
            const nomP = (f.name || 'Plan').replace(/\.pdf$/i, '') + (pdf.numPages > 1 ? ' — p. ' + p : '');
            const rf = await coll.add({ ...base, img, mini: await thumb(img), nom: nomP, t: Date.now() + p, ...ex, ...(masq ? { orig: !!raw, masq: 1 } : {}) });
            if (masq && raw) await fs.doc('plansOrig/' + rf.id).set({ img: raw, chantier: curCh.id, nom: nomP, t: Date.now() }).catch(() => {});
          }
        } else {
          st.textContent = (type === 'plan' ? 'Ajout du plan' : 'Ajout de la photo') + (files.length > 1 ? ' ' + (n + 1) + ' / ' + files.length : '') + '…';
          const src = await photoURL(f, type === 'plan' ? 2400 : 1600); let img = await jpeg(src, type === 'plan' ? 2400 : 1600, type === 'plan' ? 900000 : 600000);
          if (type === 'photo') img = await jpeg(await wmPhoto(img), 1600, 600000);
          await coll.add({ ...base, img, mini: await thumb(img), nom: type === 'plan' ? (f.name || 'Plan').replace(/\.[a-z0-9]+$/i, '') : '', ...(type === 'photo' ? { wm: true } : {}) });
        }
        n++;
      } catch (e) { toast(type === 'video' ? 'Envoi de la vidéo impossible : vérifie la connexion.' : 'Photo « ' + (f.name || '') + ' » non ajoutée : ' + (e && e.message ? e.message : 'réessaie')); }
    }
    st.textContent = '';
    if (n && window.__nfPush) {
      const lbl = type === 'video' ? (n > 1 ? n + ' vidéos' : 'une vidéo') : type === 'plan' ? (n > 1 ? n + ' plans' : 'un plan') : (n > 1 ? n + ' photos' : 'une photo');
      if (owner) window.__nfPush('all', `📐 Nouveau ${type === 'plan' ? 'plan' : 'document'} sur le chantier ${curCh.nom} (${lbl})`, '#plus/chantiers');
      else window.__nfPush('owner', `📷 ${nom || 'Un salarié'} a ajouté ${lbl} — chantier ${curCh.nom}`, '#plus/chantiers');
    }
    if (n) toast('Ajouté au dossier du chantier');
  }
  function renderDos() {
    const box = $('#ot-dl'); if (!box) return;
    const P = medias.filter((m) => m.type === 'plan').sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr', { numeric: true }));
    const F = medias.filter((m) => m.type === 'photo').sort((a, b) => b.t - a.t), V = medias.filter((m) => m.type === 'video').sort((a, b) => b.t - a.t);
    const th = (m) => `<div class="ot-th" data-otv="${esc(m.id)}">${m.type === 'video' ? '<div class="vi">▶</div>' : `<img src="${esc(m.mini || m.img)}" alt="">`}<small>${m.type === 'plan' ? esc(m.nom || 'Plan') + '<br>' : ''}${esc(m.nomAuteur || '')}${m.nomAuteur ? ' · ' : ''}${esc(when(m.t))}</small>${owner ? `<button type="button" data-otdel="${esc(m.id)}" aria-label="Supprimer">✕</button>` : ''}</div>`;
    const ow = $('[data-otwm]'); if (ow) { const n = F.filter((m) => !m.wm).length; ow.hidden = !n; ow.textContent = '🛡️ Marquer les ' + n + ' anciennes photos'; }
    box.innerHTML = `<div class="ot-sec">📐 Plans du client (${P.length})</div>${P.length ? `<div class="ot-gr">${P.map(th).join('')}</div>` : '<p class="mute">Aucun plan pour l\'instant.</p>'}
      <div class="ot-sec">📷 Photos (${F.length})</div>${F.length ? `<div class="ot-gr">${F.map(th).join('')}</div>` : '<p class="mute">Aucune photo pour l\'instant.</p>'}
      <div class="ot-sec">🎥 Vidéos (${V.length})</div>${V.length ? `<div class="ot-gr">${V.map(th).join('')}</div>` : '<p class="mute">Aucune vidéo pour l\'instant.</p>'}`;
  }
  function openDos(c) {
    curCh = c; medias = [];
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>📁 ${esc(c.nom || 'Chantier')}</h2></div>
      ${c.adresse ? `<p class="mute" style="margin-top:-6px">📍 ${esc(c.adresse)}</p>` : ''}
      <div class="ot-bt"><label class="btn p">📷 Prendre une photo<input type="file" accept="image/*" capture="environment" data-otin="photo"></label>
      <label class="btn p">🎥 Filmer une vidéo<input type="file" accept="video/*" capture="environment" data-otin="video"></label>
      <label class="btn">🖼️ Ajouter depuis le téléphone<input type="file" accept="image/*,video/*" multiple data-otin="galerie"></label>
      ${owner ? '<label class="btn">📐 Ajouter un plan (photo ou PDF)<input type="file" accept="image/*,application/pdf" multiple data-otin="plan"></label><button class="btn" type="button" data-otwm hidden>🛡️ Marquer les anciennes photos</button>' : ''}</div>
      <div class="mute" id="ot-st" style="min-height:20px;font-weight:600"></div><div id="ot-dl"><p class="mute">Chargement…</p></div>`;
    ov.hidden = false;
    unsubM = fs.collection('chantiers/' + c.id + '/medias').onSnapshot((s) => { medias = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderDos(); }, () => { $('#ot-dl').innerHTML = '<p class="mute">Dossier indisponible (règles en cours de mise à jour).</p>'; });
  }
  // zoom au doigt (pincer) et boutons + / −, pour les plans et les photos
  function zoomable(sc, w, st) {
    const set = (z, cx, cy) => {
      z = Math.max(1, Math.min(6, z)); const r = sc.getBoundingClientRect(), k = z / st.z;
      const px = (cx ?? r.width / 2) + sc.scrollLeft, py = (cy ?? r.height / 2) + sc.scrollTop;
      st.z = z; w.style.width = (100 * z) + '%';
      sc.scrollLeft = px * k - (cx ?? r.width / 2); sc.scrollTop = py * k - (cy ?? r.height / 2);
    };
    let d0 = 0, z0 = 1;
    const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    sc.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { d0 = dist(e); z0 = st.z; } }, { passive: true });
    sc.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && d0) { e.preventDefault(); const r = sc.getBoundingClientRect(); set(z0 * dist(e) / d0, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top); } }, { passive: false });
    sc.addEventListener('touchend', (e) => { if (e.touches.length < 2) d0 = 0; });
    sc.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); const r = sc.getBoundingClientRect(); set(st.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); } }, { passive: false });
    st.set = set;
  }
  const WM_CSS = "position:absolute;inset:0 0 48px 0;pointer-events:none;display:flex;align-items:center", WM_BAND = '<div style="width:100%;background:rgba(0,0,0,.45);color:rgba(255,255,255,.92);font:800 clamp(14px,5vw,34px) Arial,sans-serif;text-align:center;padding:.35em 0;letter-spacing:.03em">CHANTIER AS CLIMVENTIL</div>';
  function view(m) {
    if (m.type === 'plan') return planView(m);
    if (m.type === 'video') vw.innerHTML = `<div class="sc" style="align-items:center"><div style="position:relative;display:inline-block;max-width:100%"><video src="${esc(m.url)}" controls playsinline autoplay controlsList="nodownload noremoteplayback" disablePictureInPicture oncontextmenu="return false" style="display:block;max-width:100%"></video><div style="${WM_CSS}">${WM_BAND}</div></div></div><div class="bar"><button class="btn" type="button" data-otvx>Fermer</button></div>`;
    else { vw.innerHTML = `<div class="sc" id="ph-sc"><div id="ph-w" style="display:inline-block;width:100%"><img src="${esc(m.img)}" alt="" oncontextmenu="return false" draggable="false" style="width:100%;max-width:none;display:block"></div></div><div class="bar"><button class="btn" type="button" data-zm="-1" aria-label="Dézoomer">➖</button><button class="btn" type="button" data-zm="1" aria-label="Zoomer">➕</button><button class="btn" type="button" data-otvx>Fermer</button></div>`; vw._zs = { z: 1 }; zoomable($('#ph-sc'), $('#ph-w'), vw._zs); }
    vw.hidden = false;
  }

  /* =========================================================
     3. QR code « Avis Google »
     ========================================================= */
  let qrP = null;
  const loadQr = () => qrP || (qrP = new Promise((ok, ko) => { if (window.qrcode) return ok(window.qrcode); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = () => ok(window.qrcode); s.onerror = () => { qrP = null; ko(new Error('qr')); }; document.head.appendChild(s); }));
  window.__showAvisQR = async () => {
    if (!avis) return;
    try {
      const Q = await loadQr(), q = Q(0, 'M'); q.addData(avis); q.make();
      let d = $('#ot-qr'); if (!d) { d = document.createElement('div'); d.id = 'ot-qr'; document.body.appendChild(d); }
      d.innerHTML = `<div class="card"><h3 style="margin-top:0">Merci pour votre confiance !</h3><p>Scannez ce code avec l'appareil photo de votre téléphone pour laisser un avis sur AS CLIMVENTIL.</p>${q.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}<button class="btn p w" type="button" data-qrx style="margin-top:12px">Fermer</button></div>`;
      d.hidden = false;
    } catch (e) {}
  };

  /* =========================================================
     4. Tonnes éq. CO2 et contrôle d'étanchéité
     ========================================================= */
  const GWP = { R32: 675, R410A: 2088, R407C: 1774, R404A: 3922, R134a: 1430, R22: 1810, R290: 3, R454B: 466, R513A: 631, R448A: 1387, R449A: 1397, R452A: 2140, R1234yf: 4, 'R744 (CO2)': 1, R600a: 3, R417A: 2346, R422D: 2729, R507A: 3985, R507: 3985 };
  window.__teq = (fluide, kg) => { const g = GWP[fluide] ?? GWP[String(fluide || '').toUpperCase()]; return g == null ? null : num(kg) * g / 1000; };
  window.__ctrlMois = (teq) => teq == null ? null : teq >= 500 ? 3 : teq >= 50 ? 6 : teq >= 5 ? 12 : 0;

  /* =========================================================
     5. Dictée vocale (travaux réalisés, observations)
     ========================================================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const KB = 'Astuce : appuie sur le micro 🎤 du clavier pour dicter.';
  function addMics() {
    ['f-trav', 'f-obs'].forEach((id) => {
      const ta = document.getElementById(id); if (!ta || ta.dataset.mic) return; ta.dataset.mic = '1';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.style.cssText = 'margin-top:6px;min-height:44px'; b.textContent = '🎤 Dicter';
      const h = document.createElement('small'); h.className = 'mute'; h.style.cssText = 'display:block;margin-top:4px';
      if (!SR) { h.textContent = KB; ta.after(h); return; }
      ta.after(b); b.after(h);
      let rec = null;
      b.addEventListener('click', () => {
        if (rec) { rec.stop(); return; }
        rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = false; rec.continuous = true;
        rec.onresult = (ev) => { let txt = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) txt += ev.results[i][0].transcript; if (txt) { ta.value = (ta.value ? ta.value.replace(/\s*$/, '') + ' ' : '') + txt.trim(); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true })); } };
        rec.onerror = () => { h.textContent = 'Dictée indisponible ici. ' + KB; };
        rec.onend = () => { rec = null; b.textContent = '🎤 Dicter'; b.classList.remove('r'); };
        try { rec.start(); b.textContent = '⏹ Arrêter la dictée'; b.classList.add('r'); h.textContent = 'Parle, le texte s\'écrit…'; } catch (er) { rec = null; h.textContent = KB; }
      });
    });
  }
  addMics(); setTimeout(addMics, 1500);

  /* =========================================================
     6. Rappel la veille à 19 h (Android : notification même appli fermée)
     ========================================================= */
  async function rappels() {
    const Cap = window.Capacitor, L = Cap && Cap.Plugins && Cap.Plugins.LocalNotifications;
    if (!L || !(Cap.isNativePlatform && Cap.isNativePlatform()) || owner) return;
    try { const p = await L.checkPermissions(); if (p.display !== 'granted') await L.requestPermissions(); } catch (e) {}
    const today = new Date(); const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    fs.collection('rdv').where('tech', '==', uid).onSnapshot(async (s) => {
      const by = {};
      s.docs.map((d) => d.data()).filter((r) => r.date > iso(today) && r.statut !== 'fait').forEach((r) => { (by[r.date] = by[r.date] || []).push(r); });
      try { const pend = await L.getPending(); const old = (pend.notifications || []).filter((n) => n.id >= 900000 && n.id < 999999); if (old.length) await L.cancel({ notifications: old.map((n) => ({ id: n.id })) }); } catch (e) {}
      const list = [];
      Object.keys(by).sort().slice(0, 30).forEach((day) => {
        const at = new Date(day + 'T19:00:00'); at.setDate(at.getDate() - 1); if (at <= new Date()) return;
        const R = by[day].sort((a, b) => String(a.heure || '').localeCompare(String(b.heure || '')));
        list.push({ id: 900000 + Number(day.replace(/-/g, '').slice(2)) % 99999, channelId: 'equipe', title: '📅 Demain : ' + R.length + ' rendez-vous', body: R.map((r) => (r.heure ? r.heure + ' — ' : '') + (r.client || '') + (r.adresse ? ', ' + r.adresse : '')).join('\n').slice(0, 400), schedule: { at, allowWhileIdle: true }, extra: { lien: '#planning' } });
      });
      if (list.length) { try { await L.schedule({ notifications: list }); } catch (e) {} }
    }, () => {});
  }

  /* =========================================================
     7. Trackdéchets : BSFF en brouillon depuis une fiche (gérant)
     ========================================================= */
  let tdCfg = null;
  function addBsffBtn() {
    if (!owner) return; const del = $('#ed-del'); if (!del || $('#ot-bsff')) return;
    const b = document.createElement('button'); b.id = 'ot-bsff'; b.type = 'button'; b.className = 'btn w'; b.style.marginBottom = '10px'; b.textContent = '♻️ Créer le BSFF sur Trackdéchets';
    del.parentNode.insertBefore(b, del);
  }
  let bsD = null;
  function openBsff() {
    const C = (typeof cur !== 'undefined') ? cur : null;
    if (!C || C.isNew) return toast('Enregistre d\'abord la fiche');
    const rec = (C.fluides || []).filter((x) => num(x.recup) > 0);
    if (!rec.length) return toast('Aucun fluide récupéré sur cette fiche');
    if (C.bsff && C.bsff.id && !confirm('Un BSFF existe déjà pour cette fiche (' + C.bsff.id + '). En créer un autre ?')) return;
    const B = (typeof bout !== 'undefined' ? bout : []), bt = rec.map((x) => (B.find((y) => y.id === x.bout_rec) || {}).numero).filter(Boolean)[0] || '';
    const ad = String(C.adresse || ''), m = ad.match(/^(.*?)[,\s]*(\d{5})\s*(.*)$/);
    bsD = {
      kg: rec.reduce((a, x) => a + num(x.recup), 0), fl: [...new Set(rec.map((x) => x.fluide).filter(Boolean))].join(', '),
      det: { type: 'societe', nom: C.client || '', prenom: '', siret: '', adresse: m ? m[1].trim() : ad, cp: m ? m[2] : '', ville: m ? m[3].trim() : '', tel: C.tel || '', mail: C.mail || '', contact: C.contact || '' },
      bt: { numero: bt, volume: '', fabricant: '' },
      dest: { siret: (tdCfg && tdCfg.destSiret) || '', nom: (tdCfg && tdCfg.destNom) || 'ROLESCO', adresse: (tdCfg && tdCfg.destAdresse) || 'Fresnes (94)' },
    };
    bsForm(C);
  }
  function bsForm(C) {
    const D = bsD, d = D.det, so = d.type === 'societe', I = (id, lab, val, x = '') => `<div class="f"><label for="${id}">${lab}</label><input id="${id}" value="${esc(val)}" ${x}></div>`;
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>BSFF Trackdéchets</h2></div>
      <form class="card" id="ot-bf" onsubmit="return false">
      <p>Fiche <b>${esc(C.client || '')}</b> — ${esc(D.fl || '?')} récupéré, total <b>${fr(D.kg, 3)} kg</b>.</p>
      <h3 style="margin-top:4px">1. Bouteille de récupération</h3>
      <label class="btn p w file" style="margin-bottom:8px">📷 Photographier la plaque de la bouteille<input type="file" accept="image/*" capture="environment" data-bsph></label>
      <p class="mute" id="ot-bph" style="margin:0 0 8px;font-size:13px">Le n° et le volume se remplissent seuls. Vérifie-les.</p>
      <div class="g2">${I('ot-bb', 'N° de la bouteille', D.bt.numero)}${I('ot-bv', 'Volume (litres)', D.bt.volume, 'inputmode="decimal"')}</div>
      <h3>2. Client détenteur</h3>
      <div class="row" style="margin-bottom:8px"><button class="btn ${so ? 'p' : ''}" type="button" data-bstype="societe" style="flex:1">Société</button><button class="btn ${so ? '' : 'p'}" type="button" data-bstype="particulier" style="flex:1">Particulier</button></div>
      ${so ? I('ot-dn2', 'Raison sociale', d.nom) + I('ot-dsi', 'SIRET (14 chiffres)', d.siret, 'inputmode="numeric"') + I('ot-dct', 'Nom du contact', d.contact)
        : `<div class="g2">${I('ot-dn2', 'Nom', d.nom)}${I('ot-dpr', 'Prénom', d.prenom)}</div>`}
      ${I('ot-dad', 'Adresse (n° et rue)', d.adresse)}
      <div class="g2">${I('ot-dcp', 'Code postal', d.cp, 'inputmode="numeric"')}${I('ot-dvi', 'Ville', d.ville)}</div>
      <div class="g2">${I('ot-dte', 'Téléphone', d.tel, 'inputmode="tel"')}${I('ot-dml', 'E-mail', d.mail, 'inputmode="email"')}</div>
      <details><summary class="mute">3. Installation de destination (${esc(D.dest.nom)})</summary>
      ${I('ot-ds', 'SIRET', D.dest.siret, 'inputmode="numeric"')}${I('ot-dn', 'Nom', D.dest.nom)}${I('ot-da', 'Adresse', D.dest.adresse)}</details>
      <button class="btn p w" type="button" data-bscheck style="margin-top:10px">Vérifier avant l'envoi</button></form>`;
    ov.hidden = false;
  }
  function bsRead() {
    const v = (id) => { const e = $('#' + id); return e ? e.value.trim() : ''; }, d = bsD.det;
    bsD.bt.numero = v('ot-bb'); bsD.bt.volume = v('ot-bv');
    d.nom = v('ot-dn2'); d.adresse = v('ot-dad'); d.cp = v('ot-dcp'); d.ville = v('ot-dvi'); d.tel = v('ot-dte'); d.mail = v('ot-dml');
    if (d.type === 'societe') { d.siret = v('ot-dsi').replace(/\s/g, ''); d.contact = v('ot-dct'); } else d.prenom = v('ot-dpr');
    if ($('#ot-ds')) bsD.dest = { siret: v('ot-ds').replace(/\s/g, ''), nom: v('ot-dn'), adresse: v('ot-da') };
  }
  function bsCheck() {
    bsRead(); const D = bsD, d = D.det, so = d.type === 'societe';
    const err = !D.bt.numero ? 'Indique le n° de la bouteille' : !d.nom ? 'Indique le nom du client' : (so && !/^\d{14}$/.test(d.siret)) ? 'SIRET du client : 14 chiffres' : !/^\d{5}$/.test(d.cp) ? 'Code postal du client : 5 chiffres' : !/^\d{14}$/.test(D.dest.siret) ? 'SIRET de destination : ouvre la partie 3 et mets 14 chiffres' : '';
    if (err) return toast(err);
    const L = (k, v) => v ? `<tr><td class="mute">${k}</td><td><b>${esc(v)}</b></td></tr>` : '';
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-bsback>‹ Modifier</button><h2>Vérifie le BSFF</h2></div>
      <div class="card"><table class="ot-tt">
      ${L('Déchet', '14 06 01* — ' + (D.fl || 'fluide frigorigène'))}${L('Quantité', fr(D.kg, 3) + ' kg')}
      ${L('Bouteille', D.bt.numero + (D.bt.volume ? ' (' + D.bt.volume + ' L)' : ''))}
      ${L('Détenteur', so ? d.nom : (d.nom + ' ' + d.prenom).trim() + ' (particulier)')}${L('SIRET', so ? d.siret : '')}${L('Contact', d.contact)}
      ${L('Adresse', d.adresse + ', ' + d.cp + ' ' + d.ville)}${L('Téléphone', d.tel)}${L('E-mail', d.mail)}
      ${L('Opérateur', 'AS CLIMVENTIL')}${L('Destination', D.dest.nom + ' — ' + D.dest.siret)}${L('Opération prévue', 'R2')}</table>
      <button class="btn p w" type="button" data-bsffgo style="margin-top:12px">✅ Confirmer et envoyer à Trackdéchets</button>
      <p class="mute" id="ot-bst" style="margin-top:8px">Rien n'est envoyé tant que tu n'as pas confirmé. Le BSFF arrive en <b>brouillon</b> dans ton compte Trackdéchets, où tu le signes.</p></div>`;
  }
  async function bsPhoto(f) {
    const st = $('#ot-bph'); if (!f) return; st.textContent = 'Lecture de la plaque de la bouteille…';
    try {
      const smp = await window.claude.use('sample'); if (!smp) throw new Error('x');
      const r = await smp.json('Voici la photo de la plaque ou de l\'étiquette d\'une bouteille de récupération de fluide frigorigène. Réponds uniquement avec un objet JSON : {"numero":"","volume_l":null,"fabricant":"","tare_kg":null,"lisible":true}. numero = le numéro d\'identification ou de série de la bouteille ; volume_l = la capacité en litres ; tare_kg = la tare en kg. Laisse "" ou null si illisible : n\'invente rien.', { images: [f] });
      if (!r || r.lisible === false && !r.numero) throw new Error('x');
      bsRead(); if (r.numero) bsD.bt.numero = String(r.numero); if (r.volume_l) bsD.bt.volume = String(r.volume_l).replace('.', ',');
      bsForm(cur); $('#ot-bph').textContent = '✅ Plaque lue' + (r.tare_kg ? ' (tare ' + String(r.tare_kg).replace('.', ',') + ' kg)' : '') + ' : vérifie le n° et le volume.';
    } catch (e) { st.textContent = 'Lecture impossible : reprends la photo de plus près, ou tape le n° à la main.'; }
  }
  async function goBsff(btn) {
    const C = cur, D = bsD, st = $('#ot-bst');
    btn.disabled = true; st.textContent = 'Envoi à Trackdéchets…';
    try {
      await fs.doc('config/trackdechets').set({ destSiret: D.dest.siret, destNom: D.dest.nom, destAdresse: D.dest.adresse }, { merge: true });
      tdCfg = Object.assign(tdCfg || {}, { destSiret: D.dest.siret, destNom: D.dest.nom, destAdresse: D.dest.adresse });
      const r = await firebase.app().functions('europe-west1').httpsCallable('bsff', { timeout: 60000 })({ ficheId: C.id, det: D.det, bouteille: D.bt.numero, volume: num(D.bt.volume) || null });
      C.bsff = { id: r.data.id, t: Date.now(), kg: r.data.kg };
      st.innerHTML = `✅ BSFF <b>${esc(r.data.id)}</b> envoyé en brouillon (${fr(r.data.kg, 3)} kg). Ouvre Trackdéchets pour le signer.`;
      btn.hidden = true;
    } catch (er) { st.textContent = '❌ ' + ((er && er.message) || 'Envoi impossible'); btn.disabled = false; }
  }
  setInterval(addBsffBtn, 2000);

  /* =========================================================
     8. Assistant Claude (dépannage, liaisons, réglementation…)
     ========================================================= */
  let aiMsgs = [], aiImgs = [], aiBusy = false;
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/(^|[^\d\/=])((?:\+33\s?|0)\s?[1-9](?:[\s.-]?\d){8})(?!\d)/g, (x, p0, m) => `${p0}<a class="btn" style="display:inline-block;margin:2px 0;padding:2px 10px;min-height:0" href="tel:${m.replace(/[^\d+]/g, '')}">📞 ${m}</a>`).replace(/\n/g, '<br>');
  const isBoss = () => { try { return ((firebase.auth().currentUser || {}).email || '').toLowerCase() === 'asclimventil@gmail.com'; } catch (e) { return false; } };
  let AI_NOM = 'Tiago ton technicien dépanneur';
  let aiPhoto = null; // photo choisie par le patron (config/assistant)
  const aiAv = (sz) => aiPhoto ? `<img src="${esc(aiPhoto)}" alt="" style="width:${sz}px;height:${sz}px;border-radius:50%;object-fit:cover;vertical-align:middle;flex:none">` : `<span style="display:inline-flex;align-items:center;justify-content:center;width:${sz}px;height:${sz}px;border-radius:50%;background:#1565c0;color:#fff;font-size:${Math.round(sz * .55)}px;vertical-align:middle;flex:none">🧑‍🔧</span>`;
  function aiLoadPhoto() { if (aiPhoto !== null || !fs || !isBoss()) return; aiPhoto = ''; fs.doc('config/assistant').get().then((d) => { aiPhoto = (d.exists && d.data().photo) || ''; if (d.exists && d.data().nom) AI_NOM = d.data().nom; const b = $('[data-otai]'); if (b) b.innerHTML = aiAv(30) + ' <span>' + esc(AI_NOM) + '</span>'; if ($('#ai-l')) { const h = $('#ai-hd'); if (h) h.innerHTML = aiAv(34) + ' ' + esc(AI_NOM); aiRender(); } }).catch(() => {}); }
  const AI_Q = {
    mes: "Je dois faire une mise en service d'un système VRV/DRV/VRF. Guide-moi étape par étape, de la vérification avant mise sous tension jusqu'au test run et aux relevés pour le PV. Demande-moi d'abord ce qu'il te manque (marque, modèle du groupe, nombre et modèles des unités intérieures, longueurs et diamètres des liaisons).",
    hot: "Prépare-moi la fiche d'appel pour la hotline à partir de ce qu'on vient de voir : marque et modèles, code erreur, ce qui a été vérifié avec les mesures, et les questions précises à poser. Donne-moi le numéro de la hotline de la marque.",
    dep: "J'ai une panne. Pose-moi les bonnes questions une par une pour trouver la cause (marque, modèle, code erreur, symptômes), puis guide-moi dans les mesures à faire.",
  };
  function aiRender() {
    const L = $('#ai-l'); if (!L) return;
    L.innerHTML = (aiMsgs.length ? '' : `<div class="ai-m a">Salut André ! C'est <b>${esc(AI_NOM)}</b>, ton assistant technique. Code erreur, panne, mise en service VRV/DRV/VRF, liaisons, charge… Envoie aussi des <b>photos</b> (plaque, afficheur, carte, manifold). Je cherche dans les notices constructeur si besoin, et je te prépare l'appel à la hotline.<br><br><small>Je peux me tromper : vérifie toujours sur la notice du modèle. Visible par toi seul.</small></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" type="button" data-aiq="dep">🔧 Dépannage guidé</button><button class="btn" type="button" data-aiq="mes">🏗️ Mise en service VRV/DRV</button></div>`)
      + aiMsgs.map((m) => (m.role === 'assistant' ? `<div style="display:flex;gap:6px;align-items:flex-start">${aiAv(28)}` : '') + `<div class="ai-m ${m.role === 'assistant' ? 'a' : 'u'}">${(m.images || []).map((im) => `<img src="data:${esc(im.type)};base64,${esc(im.data)}" alt="">`).join('')}${m.role === 'assistant' ? md(m.text) : esc(m.text).replace(/\n/g, '<br>')}</div>` + (m.role === 'assistant' ? '</div>' : '')).join('')
      + (aiBusy ? `<div style="display:flex;gap:6px">${aiAv(28)}<div class="ai-m a">${esc(AI_NOM)} réfléchit…</div></div>` : '');
    const pv = $('#ai-pv'); if (pv) pv.innerHTML = aiImgs.map((im, i) => `<span style="position:relative"><img src="data:${esc(im.type)};base64,${esc(im.data)}" alt=""><button type="button" data-aiimx="${i}" style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;min-height:0;padding:0;border-radius:50%">✕</button></span>`).join('');
    ov.scrollTop = ov.scrollHeight;
  }
  function openAI() {
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2 id="ai-hd" style="display:flex;align-items:center;gap:8px;flex:1;font-size:19px">${aiAv(34)} ${esc(AI_NOM)}</h2><label class="btn" title="Changer la photo" style="position:relative;overflow:hidden">🖼️<input type="file" accept="image/*" data-aiav style="position:absolute;inset:0;opacity:0"></label><button class="btn" type="button" data-ainew>Nouvelle</button></div><div class="ai-l" id="ai-l"></div>
      <div class="ai-in"><div class="ai-pv" id="ai-pv"></div><textarea id="ai-t" placeholder="Ex. : Daikin RXM35R code U4, ou longueur maxi de liaison Mitsubishi MUZ-LN35…"></textarea>
      <div class="row"><label class="btn" style="position:relative;overflow:hidden;display:flex;align-items:center">📷<input type="file" accept="image/*" capture="environment" data-aiph style="position:absolute;inset:0;opacity:0"></label><button class="btn" type="button" data-aiq="hot" title="Préparer l'appel hotline">📞 Hotline</button><button class="btn p" type="button" data-aisend style="flex:1">Envoyer</button></div></div>`;
    ov.hidden = false; aiRender(); aiLoadPhoto();
  }
  async function aiSend(q) {
    if (!isBoss()) return;
    const ta = $('#ai-t'); if (q) ta.value = q; const text = ta.value.trim();
    if (aiBusy || (!text && !aiImgs.length)) return;
    aiMsgs.push({ role: 'user', text: text || 'Que vois-tu sur cette photo ?', images: aiImgs }); aiImgs = []; ta.value = ''; aiBusy = true; aiRender();
    try {
      const r = await firebase.app().functions('europe-west1').httpsCallable('assistant', { timeout: 300000 })({ messages: aiMsgs.map((m, i) => ({ role: m.role, text: m.text, images: i === aiMsgs.length - 1 ? m.images : [] })) });
      aiMsgs.push({ role: 'assistant', text: (r.data && r.data.text) || '…' });
    } catch (er) {
      const m = String(er && er.message || ''), c = String(er && er.code || '');
      aiMsgs.push({ role: 'assistant', text: /exhausted/.test(c) ? 'Limite de questions du jour atteinte. Réessaie demain.' : /deadline/.test(c) ? 'La recherche a pris trop de temps : renvoie ta question.' : /not-found|internal|unavailable/.test(c) && !m.includes('Claude') ? "L'assistant n'est pas encore activé sur le serveur. Réessaie plus tard." : 'Je n\'ai pas pu répondre : ' + (m || 'vérifie ta connexion internet.') });
    }
    aiBusy = false; aiRender();
  }
  function addAIBtn() {
    const r = document.getElementById('v-hotlines'); if (!r || !isBoss() || r.querySelector('[data-otai]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn p w'; b.dataset.otai = '1'; b.style.cssText = 'margin-bottom:12px;min-height:56px;font-size:17px'; b.style.cssText += ';display:flex;align-items:center;gap:10px;justify-content:center'; b.innerHTML = aiAv(30) + ' <span>' + esc(AI_NOM) + '</span>'; aiLoadPhoto();
    r.insertBefore(b, r.firstChild);
  }
  setInterval(addAIBtn, 2000); // Tiago ton technicien dépanneur : visible uniquement pour le patron (asclimventil@gmail.com)

  /* =========================================================
     9. Cotes sur les plans : étalonnage, mesures automatiques, repères
     ========================================================= */
  let pv = null; // { m, an:[], mpp, mode, p1, W, H, z }
  const pfr = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pdist = (a, b) => Math.hypot((b.x - a.x) * pv.W, (b.y - a.y) * pv.H);
  function planView(m) {
    pv = { m, an: JSON.parse(JSON.stringify(m.annots || [])), mpp: m.mpp || 0, ech: m.ech || 0, fmt: m.fmt || '', mode: '', p1: null, W: 1, H: 1, z: 1 };
    vw.innerHTML = `<div class="sc" id="pl-sc"><div id="pl-w" style="position:relative;display:inline-block;width:100%"><img id="pl-i" src="${esc(m.img)}" alt="" oncontextmenu="return false" draggable="false" style="width:100%;max-width:none;display:block"><svg id="pl-s" style="position:absolute;inset:0;width:100%;height:100%"></svg></div></div>
      <div class="mute" id="plv-h" style="background:#111;color:#ddd;padding:6px 10px;font-size:14px;min-height:20px"></div>
      <div class="bar" style="flex-wrap:wrap"><button class="btn" type="button" data-zm="-1" aria-label="Dézoomer">➖</button><button class="btn" type="button" data-zm="1" aria-label="Zoomer">➕</button><button class="btn" type="button" data-plech>📏 Échelle</button><button class="btn" type="button" data-plm="cote">📐 Cote</button><button class="btn" type="button" data-plm="pin">📍 Repère</button>${owner ? '<button class="btn" type="button" data-plm="cart">🏷️ Cartouche</button>' : ''}<button class="btn" type="button" data-plu>↩</button>${owner ? '<button class="btn p" type="button" data-pls>💾 Enregistrer</button>' : ''}<button class="btn" type="button" data-otvx>Fermer</button></div>`;
    vw.hidden = false;
    pv.zs = { z: 1 }; zoomable($('#pl-sc'), $('#pl-w'), pv.zs);
    const im = $('#pl-i'); const go = () => { pv.W = im.naturalWidth || 1; pv.H = im.naturalHeight || 1; planDraw(); planHint(); }; if (im.complete) go(); else im.onload = go;
  }
  function planHint(msg) {
    const h = $('#plv-h'); if (!h) return;
    h.textContent = msg || (pv.mode === 'cal' ? (pv.p1 ? 'Touche le 2e point de cette longueur connue.' : "Touche le 1er point d'une longueur que tu connais (une cote écrite sur le plan, une porte de 0,90 m…).")
      : pv.mode === 'cote' ? (pv.p1 ? 'Touche le 2e point.' : 'Cote : touche le 1er point (ex. le mur).' + (pv.mpp ? '' : " Sans échelle, tu taperas la valeur toi-même."))
      : pv.mode === 'pin' ? 'Repère : touche l\'endroit (cassette, passage de liaison, groupe…).'
      : pv.mode === 'cart' ? (pv.p1 ? 'Touche le coin opposé de la zone à cacher.' : 'Cartouche : touche le cadre du client (son nom, son logo). Puis le cadre « maître d\'ouvrage » si besoin.')
      : (pv.mpp ? '✅ Échelle ' + (pv.ech ? '1/' + pv.ech + (pv.fmt ? ' · ' + pv.fmt : '') : 'réglée sur une longueur connue') + ' : appuie sur 📐 Cote, puis sur 2 points, la vraie mesure s\'affiche.' : '⚠️ Règle d\'abord l\'échelle (📏) pour avoir les vraies cotes.'));
  }
  function planDraw() {
    const sv = $('#pl-s'); if (!sv) return; const W = pv.W, H = pv.H, fs = Math.max(14, W / 55), sw = Math.max(2, W / 600);
    sv.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const lab = (x, y, t, col) => `<text x="${x}" y="${y}" font-size="${fs}" font-family="Barlow,sans-serif" font-weight="700" text-anchor="middle" fill="${col}" stroke="#fff" stroke-width="${fs / 5}" paint-order="stroke">${esc(t)}</text>`;
    let h = '';
    pv.an.forEach((a) => {
      if (a.t === 'pin') { const x = a.x * W, y = a.y * H; h += `<circle cx="${x}" cy="${y}" r="${fs / 2.2}" fill="#d63a2f" stroke="#fff" stroke-width="${sw}"/>` + lab(x, y - fs * .8, a.txt, '#d63a2f'); }
      else { const x1 = a.x1 * W, y1 = a.y1 * H, x2 = a.x2 * W, y2 = a.y2 * H, col = a.t === 'cal' ? '#1b8a3a' : '#1f5fbf', ang = Math.atan2(y2 - y1, x2 - x1), k = fs / 2;
        const tick = (x, y) => `<line x1="${x - k * Math.sin(ang)}" y1="${y + k * Math.cos(ang)}" x2="${x + k * Math.sin(ang)}" y2="${y - k * Math.cos(ang)}" stroke="${col}" stroke-width="${sw}"/>`;
        h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${a.t === 'cal' ? sw * 4 : 0}"/>` + tick(x1, y1) + tick(x2, y2) + lab((x1 + x2) / 2, (y1 + y2) / 2 - fs * .4, (a.t === 'cal' ? 'Échelle ' : '') + a.txt, col); }
    });
    if (pv.p1) h += `<circle cx="${pv.p1.x * W}" cy="${pv.p1.y * H}" r="${fs / 3}" fill="#f0a020"/>`;
    sv.innerHTML = h;
  }
  function planTap(e) {
    if (!pv || !pv.mode) return; const r = $('#pl-s').getBoundingClientRect(); const pt = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    if (pv.mode === 'pin') { const t = prompt('Nom du repère (ex. Cassette 1, Passage liaison, Groupe ext.)'); if (t) pv.an.push({ t: 'pin', x: pt.x, y: pt.y, txt: t.slice(0, 40) }); pv.mode = ''; planDraw(); return planHint(); }
    if (pv.mode === 'cart' && !pv.p1) { planCellTap(pt); return; }
    if (!pv.p1) { pv.p1 = pt; planDraw(); return planHint(); }
    const a = pv.p1, b = pt, px = pdist(a, b); pv.p1 = null;
    if (pv.mode === 'cart') { pv.mode = ''; planDraw(); planCart({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }); return; }
    if (pv.mode === 'cal') {
      const v = num(prompt('Longueur réelle entre ces 2 points, en mètres (lis la cote écrite sur le plan) :')); if (v > 0 && px > 0) { pv.mpp = v / px; pv.an = pv.an.filter((x) => x.t !== 'cal'); pv.ech = 0; pv.fmt = ''; pv.an.push({ t: 'cal', x1: a.x, y1: a.y, x2: b.x, y2: b.y, txt: pfr(v) + ' m' }); pv.an.forEach((x) => { if (x.t === 'cote' && x.auto) x.txt = pfr(Math.hypot((x.x2 - x.x1) * pv.W, (x.y2 - x.y1) * pv.H) * pv.mpp) + ' m'; }); }
    } else {
      let txt = '', auto = false;
      if (pv.mpp) { txt = pfr(px * pv.mpp) + ' m'; auto = true; const lb = prompt('Cote mesurée : ' + txt + '\nAjoute un nom si tu veux (ex. « axe cassette / mur »), ou laisse vide :', ''); if (lb === null) { planDraw(); return planHint(); } if (lb.trim()) txt = lb.trim().slice(0, 40) + ' : ' + txt; }
      else { const v = prompt('Valeur de la cote (ex. 2,40 m)'); if (!v) { planDraw(); return planHint(); } txt = v.slice(0, 40); }
      pv.an.push({ t: 'cote', x1: a.x, y1: a.y, x2: b.x, y2: b.y, txt, auto });
    }
    pv.mode = ''; planDraw(); planHint();
  }
  vw.addEventListener('click', (e) => { if (e.target.closest('#pl-s')) planTap(e); });
  async function planCellTap(pt) {
    try {
      const im = await imgOf(pv.m.img), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const z = cellAt(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, pt.x * c.width, pt.y * c.height);
      if (!z || z.w * z.h > c.width * c.height * .08) { pv.p1 = pt; planDraw(); return planHint('Pas de cadre trouvé ici : touche le coin opposé de la zone à cacher.'); }
      if (!confirm('Cacher ce cadre du cartouche ?\nLe plan d\'origine est gardé de côté, visible par toi seulement.')) { pv.mode = ''; planDraw(); return planHint(); }
      const logo = confirm('Mettre le bloc AS CLIMVENTIL (logo et coordonnées) dans ce cadre ?\n\nOK = AS CLIMVENTIL\nAnnuler = le cadre reste blanc (ex. maître d\'ouvrage)');
      pv.mode = ''; planDraw();
      planCart({ x1: z.x / c.width, y1: z.y / c.height, x2: (z.x + z.w) / c.width, y2: (z.y + z.h) / c.height, cell: true, blank: !logo }, true);
    } catch (e) { planHint('Impossible : réessaie.'); }
  }
  async function planCart(R, ok) {
    if (!owner || Math.abs(R.x2 - R.x1) < .01 || Math.abs(R.y2 - R.y1) < .01) return planHint('Zone trop petite, recommence.');
    if (!ok && !confirm('Remplacer cette zone par le bloc AS CLIMVENTIL (logo et coordonnées) ?\nLe plan d\'origine est gardé de côté, visible par toi seulement.')) return planHint();
    planHint('Remplacement en cours…');
    try {
      const m = pv.m, ref = fs.doc('chantiers/' + curCh.id + '/medias/' + m.id);
      if (!m.orig) { await fs.doc('plansOrig/' + m.id).set({ img: m.img, chantier: curCh.id, nom: m.nom || '', t: Date.now() }); }
      const img = await jpeg(await cartBake(m.img, R), 2400, 900000), mini = await thumb(img);
      await ref.update({ img, mini, orig: true, masq: (m.masq || 0) + 1 }); Object.assign(m, { img, mini, orig: true, masq: (m.masq || 0) + 1 });
      try { const tok = window.__chPartage && window.__chPartage(curCh.id); if (tok) await fs.doc('partages/' + tok + '/medias/' + m.id).update({ img, mini }); } catch (e) {}
      $('#pl-i').src = img; planHint('✅ Cartouche remplacé par AS CLIMVENTIL.'); toast('Cartouche remplacé');
    } catch (er) { planHint('Impossible : ' + ((er && er.message) || 'réessaie')); }
  }
  const PL_FMT = { A4: 297, A3: 420, A2: 594, A1: 841, A0: 1189 };
  function planRecalc() { pv.an.forEach((x) => { if (x.t === 'cote' && x.auto) { const v = pfr(Math.hypot((x.x2 - x.x1) * pv.W, (x.y2 - x.y1) * pv.H) * pv.mpp) + ' m'; x.txt = x.txt.includes(' : ') ? x.txt.split(' : ')[0] + ' : ' + v : v; } }); }
  function planEch() {
    let p = $('#pl-ech'); if (p) { p.remove(); return; }
    p = document.createElement('div'); p.id = 'pl-ech'; p.style.cssText = 'background:#1b1f24;color:#eee;padding:10px 12px;font-size:15px';
    const known = !!pv.m.pts;
    p.innerHTML = `<b>1. L'échelle écrite sur le plan</b> <span style="color:#aaa">(dans le cartouche, ex. « Éch. 1/50 »)</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${[20, 25, 50, 75, 100, 125, 200].map((n) => `<button class="btn" type="button" data-pln="${n}"${pv.ech === n ? ' style="outline:3px solid #4caf50"' : ''}>1/${n}</button>`).join('')}<input id="plv-n" inputmode="numeric" placeholder="autre : 75" style="width:110px;min-height:44px"></div>
      ${known ? '<div style="color:#8fd18f;margin-bottom:6px">Plan PDF : la taille du papier est connue, il suffit de l\'échelle.</div>' : `<b>2. Le format du papier du plan</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${Object.keys(PL_FMT).map((f) => `<button class="btn" type="button" data-plf="${f}"${(pv.fmt || 'A3') === f ? ' style="outline:3px solid #4caf50"' : ''}>${f}</button>`).join('')}</div>`}
      <button class="btn p" type="button" data-plok>✅ Valider l'échelle</button>
      <div style="margin-top:10px;color:#aaa">Plan en photo, ou tu n'es pas sûr ? <button class="btn" type="button" data-plm="cal">📏 Mesurer sur une longueur connue</button></div>`;
    $('#plv-h').after(p); pv.fmtSel = pv.fmt || 'A3'; pv.nSel = pv.ech || 0;
  }
  vw.addEventListener('click', (e) => {
    const t = e.target.closest('[data-plech],[data-pln],[data-plf],[data-plok]'); if (!t || !pv) return;
    if (t.dataset.plech !== undefined) { pv.mode = ''; pv.p1 = null; planEch(); return; }
    const box = $('#pl-ech'); if (!box) return;
    if (t.dataset.pln) { pv.nSel = +t.dataset.pln; $('#plv-n').value = ''; box.querySelectorAll('[data-pln]').forEach((b) => { b.style.outline = b === t ? '3px solid #4caf50' : ''; }); return; }
    if (t.dataset.plf) { pv.fmtSel = t.dataset.plf; box.querySelectorAll('[data-plf]').forEach((b) => { b.style.outline = b === t ? '3px solid #4caf50' : ''; }); return; }
    const n = num($('#plv-n').value) || pv.nSel; if (!(n > 0)) { toast('Choisis l\'échelle du plan (1/50, 1/100…)'); return; }
    if (pv.m.pts) { pv.mpp = n * 0.0254 / 72 * pv.m.pts; pv.fmt = ''; }
    else { pv.mpp = n * (PL_FMT[pv.fmtSel] / 1000) / Math.max(pv.W, pv.H); pv.fmt = pv.fmtSel; }
    pv.ech = n; pv.an = pv.an.filter((x) => x.t !== 'cal'); planRecalc(); box.remove(); planDraw(); planHint();
    toast('Échelle 1/' + n + ' réglée : les cotes sont maintenant réelles');
  });

  /* =========================================================
     10. Fiche de chaque machine + étiquette QR + scan
     ========================================================= */
  const eqKey = (client, equip) => { const s0 = (String(client || '') + '|' + String(equip || '')).toLowerCase().normalize('NFD').replace(/[^a-z0-9|]/g, ''); let h = 5381; for (let i = 0; i < s0.length; i++) h = ((h * 33) ^ s0.charCodeAt(i)) >>> 0; return 'eq' + h.toString(36) + s0.length.toString(36); };
  const EQURL = 'https://asclimventil-ui.github.io/terrain/#eq/';
  window.__eqUpdate = (f) => {
    if (!fs || !f || !f.client) return;
    (f.fluides || []).filter((x) => x.equip).forEach((x) => {
      const id = eqKey(f.client, x.equip);
      fs.doc('equipements/' + id).set({ equip: x.equip, client: f.client, adresse: f.adresse || '', fluide: x.fluide || '', charge: x.charge || '', maj: Date.now(),
        hist: firebase.firestore.FieldValue.arrayUnion({ fiche: f.id, date: f.date || '', type: f.type || '', tech: f.technicien || '', aj: x.charge_aj || '', rec: x.recup || '', fuite: x.fuite || '' }) }, { merge: true }).catch(() => {});
    });
  };
  async function showEq(id) {
    let d = null; try { const s0 = await fs.doc('equipements/' + id).get(); d = s0.exists ? s0.data() : null; } catch (e) {}
    if (!d) { toast('Machine inconnue : elle apparaîtra après sa première fiche.'); return; }
    const H = {}; (d.hist || []).forEach((h) => { H[h.fiche || h.date] = h; }); const L = Object.values(H).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const tq = window.__teq(d.fluide, d.charge), mo = window.__ctrlMois(tq); let nx = '';
    if (mo && L[0] && L[0].date) { const x = new Date(L[0].date + 'T12:00'); x.setMonth(x.getMonth() + mo); nx = x.toLocaleDateString('fr-FR'); }
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>🏷️ ${esc(d.equip)}</h2></div>
      <div class="card"><b>${esc(d.client)}</b>${d.adresse ? `<div class="mute">📍 ${esc(d.adresse)}</div>` : ''}<div style="margin-top:6px">${esc(d.fluide || '?')}${d.charge ? ' · ' + esc(d.charge) + ' kg' : ''}${tq != null && num(d.charge) ? ' · ' + fr(tq, 2) + ' t éq. CO₂' : ''}</div>${nx ? `<div style="margin-top:4px">Prochain contrôle d'étanchéité : <b>${esc(nx)}</b></div>` : mo === 0 ? '<div class="mute">Pas de contrôle périodique obligatoire (moins de 5 t éq. CO₂)</div>' : ''}</div>
      <button class="btn p w" type="button" data-eqnew="${esc(id)}" style="margin:10px 0">+ Nouvelle fiche pour cette machine</button>
      ${owner ? `<button class="btn w" type="button" data-eqqr="${esc(id)}" style="margin-bottom:10px">🖨️ Étiquette QR à coller sur la machine</button>` : ''}
      <div class="ot-sec">Historique (${L.length})</div>${L.map((h) => `<div class="px-it"><b>${esc(h.date ? h.date.split('-').reverse().join('/') : '')} — ${esc(h.type || '')}</b><small>${esc(h.tech || '')}${h.aj ? ' · chargé ' + esc(h.aj) + ' kg' : ''}${h.rec ? ' · récupéré ' + esc(h.rec) + ' kg' : ''}${h.fuite && h.fuite !== 'Non' ? ' · fuite : ' + esc(h.fuite) : ''}</small></div>`).join('') || '<p class="mute">Aucune intervention.</p>'}`;
    ov.hidden = false; ov._eq = { id, ...d };
  }
  let jsqrP = null; const loadJsQR = () => jsqrP || (jsqrP = new Promise((ok, ko) => { if (window.jsQR) return ok(window.jsQR); const s0 = document.createElement('script'); s0.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s0.onload = () => ok(window.jsQR); s0.onerror = () => { jsqrP = null; ko(new Error('qr')); }; document.head.appendChild(s0); }));
  async function decodeQR(file) {
    const src = await fileURL(file); const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
    if ('BarcodeDetector' in window) { try { const r = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(im); if (r[0]) return r[0].rawValue; } catch (e) {} }
    const J = await loadJsQR(); const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const r = J(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height); return r ? r.data : '';
  }
  function openScan() {
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>🏷️ Scanner une machine</h2></div>
      <p>Prends en photo l'étiquette QR collée sur le groupe ou l'unité : tu verras tout l'historique de la machine.</p>
      <label class="btn p w" style="position:relative;overflow:hidden;min-height:60px;display:flex;align-items:center;justify-content:center;font-size:18px">📷 Photographier l'étiquette<input type="file" accept="image/*" capture="environment" data-scanin style="position:absolute;inset:0;opacity:0"></label>
      <p class="mute" id="sc-m" style="margin-top:10px"></p>`;
    ov.hidden = false;
  }
  async function eqLabel(d) {
    const Q = await loadQr(), q = Q(0, 'M'); q.addData(EQURL + d.id); q.make();
    const box = document.createElement('div'); box.id = 'ot-qr2'; document.body.appendChild(box);
    box.innerHTML = `<div class="card" style="max-width:360px;text-align:center"><b style="font:700 22px 'Barlow Condensed',sans-serif">AS CLIMVENTIL</b>${q.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}<div style="font-weight:700">${esc(d.equip)}</div><div class="mute" style="font-size:13px">${esc(d.client)} — Scannez pour l'historique · 06 99 09 58 97</div><div class="f" style="margin-top:10px;text-align:left"><label for="eq-pos">Planche Avery L7992 (10 étiquettes) : position</label><select id="eq-pos">${[1,2,3,4,5,6,7,8,9,10].map((n) => `<option value="${n}">${n} — ligne ${Math.ceil(n / 2)}, ${n % 2 ? 'gauche' : 'droite'}</option>`).join('')}<option value="all">Toute la planche (10 fois)</option></select></div>
      <button class="btn p w" type="button" data-eqpdf>🖨️ PDF planche Avery L7992 (99,1 × 57 mm)</button>
      <button class="btn w" type="button" data-eqpng style="margin-top:6px">🏷️ Image 40 × 30 mm (étiqueteuse SUPVAN)</button>
      <button class="btn w" type="button" data-qrrm style="margin-top:6px">Fermer</button></div>`;
    box._q = q; box._d = d;
  }
  async function eqPdf(box) {
    const q = box._q, d = box._d, pos = ($('#eq-pos', box) || {}).value || '1'; let L = window.PDFLib;
    if (!L) await new Promise((ok) => { const s0 = document.createElement('script'); s0.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'; s0.onload = ok; s0.onerror = () => { const s1 = document.createElement('script'); s1.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'; s1.onload = ok; s1.onerror = ok; document.head.appendChild(s1); }; document.head.appendChild(s0); });
    L = window.PDFLib; if (!L) return toast('PDF impossible');
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const mm = 72 / 25.4, PW = 210 * mm, PH = 297 * mm, LW = 99.1 * mm, LH = 57 * mm, pg = doc.addPage([PW, PH]), n = q.getModuleCount();
    const clean = (s0) => String(s0 ?? '').replace(/[^\x20-\x7E\xA0-\xFF€]/g, ''), blue = L.rgb(.29, .56, .89);
    const one = (k) => {
      const col = (k - 1) % 2, row = Math.floor((k - 1) / 2), ox = (4.65 + col * 101.6) * mm, top = (6 + row * 57) * mm, oy = PH - top - LH;
      const qs = LH - 8 * mm, cs = qs / n, qx = ox + 4 * mm, qy = oy + 4 * mm;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) pg.drawRectangle({ x: qx + c * cs, y: qy + (n - 1 - r) * cs, width: cs + .05, height: cs + .05, color: L.rgb(0, 0, 0) });
      const tx = qx + qs + 4 * mm, tw = ox + LW - 3 * mm - tx; let ty = oy + LH - 8 * mm;
      pg.drawText('AS CLIMVENTIL', { x: tx, y: ty, size: 12, font: B, color: blue }); ty -= 15;
      const lines = []; let c0 = ''; clean(d.equip).split(/\s+/).forEach((w) => { const t = c0 ? c0 + ' ' + w : w; if (B.widthOfTextAtSize(t, 9) < tw) c0 = t; else { lines.push(c0); c0 = w; } }); lines.push(c0);
      lines.slice(0, 4).forEach((l) => { pg.drawText(l, { x: tx, y: ty, size: 9, font: B }); ty -= 11; });
      pg.drawText(clean(d.client).slice(0, 26), { x: tx, y: ty - 2, size: 8, font: F }); ty -= 14;
      pg.drawText('Fluide : ' + clean(d.fluide || '?') + (d.charge ? '  ' + clean(d.charge) + ' kg' : ''), { x: tx, y: ty, size: 8, font: F });
      pg.drawText("Scannez pour l'historique", { x: tx, y: oy + 13 * mm, size: 8, font: F });
      pg.drawText('06 99 09 58 97', { x: tx, y: oy + 8 * mm, size: 9, font: B });
    };
    if (pos === 'all') for (let k = 1; k <= 10; k++) one(k); else one(+pos);
    const out = await doc.save(); const dl = await window.claude.use('downloads');
    await dl.save({ filename: 'Etiquette Avery ' + clean(d.equip).replace(/[^\w .-]/g, '').slice(0, 50) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  async function eqPng(box) {
    const q = box._q, d = box._d, n = q.getModuleCount(), W = 320, H = 240, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const qs = 208, cs = qs / n, qx = 12, qy = 16; g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(Math.floor(qx + k * cs), Math.floor(qy + r * cs), Math.ceil(cs), Math.ceil(cs));
    g.textBaseline = 'top'; g.font = 'bold 17px Arial'; ['AS', 'CLIM', 'VENTIL'].forEach((t, i) => g.fillText(t, 228, 18 + i * 20));
    g.font = '13px Arial'; ['Scan :', 'historique'].forEach((t, i) => g.fillText(t, 228, 92 + i * 16));
    g.font = 'bold 12px Arial'; const eq = String(d.equip || '').slice(0, 12); g.fillText(eq, 228, 140);
    g.font = '12px Arial'; g.fillText(String(d.fluide || ''), 228, 158);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); const dl = await window.claude.use('downloads');
    await dl.save({ filename: 'Etiquette 40x30 ' + String(d.equip || '').replace(/[^\w .-]/g, '').slice(0, 40) + '.png', data: blob });
  }
  window.__eqLabelFor = async (client, equip) => { const id = eqKey(client, equip); let d = null; try { const s0 = await fs.doc('equipements/' + id).get(); d = s0.exists ? s0.data() : null; } catch (e) {} eqLabel({ id, ...(d || { equip, client }) }); };
  const eqStart = location.hash;
  const hashEq = () => { const m = (location.hash.startsWith('#eq/') ? location.hash : eqStart).match(/^#eq\/([a-z0-9]+)/); if (m && fs && !hashEq.done) { hashEq.done = location.hash.startsWith('#eq/') ? 0 : 1; showEq(m[1]); if (location.hash.startsWith('#eq/')) history.replaceState(null, '', '#accueil'); } };
  window.addEventListener('hashchange', hashEq);

  /* =========================================================
     11. Hors connexion
     ========================================================= */
  const off = document.createElement('div'); off.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:80;background:#b3261e;color:#fff;text-align:center;font:600 14px Barlow,sans-serif;padding:6px 10px;padding-top:calc(6px + env(safe-area-inset-top))'; off.textContent = '📴 Hors réseau : tout ce que tu remplis est gardé et partira dès que le réseau revient.'; off.hidden = true; document.body.appendChild(off);
  const net = () => { off.hidden = navigator.onLine; }; window.addEventListener('online', () => { net(); if (navigator.onLine) toast('Réseau revenu : envoi en cours…'); }); window.addEventListener('offline', net); net();

  /* ---------- clics ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button,a,[data-otv]'); if (!t) return;
    if (t.matches('[data-otcalc]')) { e.preventDefault(); return openCalc(); }
    if (t.matches('[data-otdos]')) {
      e.preventDefault(); const id = t.dataset.otdos;
      try { const d = await fs.doc('chantiers/' + id).get(); if (d.exists) openDos({ id, ...d.data() }); } catch (er) { toast('Chantier introuvable'); }
      return;
    }
    if (t.matches('[data-otclose]')) return closeOv();
    if (t.matches('[data-otscan]')) { e.preventDefault(); return openScan(); }
    if (t.matches('[data-otgaz]')) { e.preventDefault(); return openGaz(); }
    if (t.matches('[data-pushx]')) { try { localStorage.setItem('pushBanX', Date.now()); } catch (er) {} const b = $('#push-ban'); if (b) b.remove(); return; }
    if (t.matches('[data-pushok]')) { const b = $('#push-ban'); if (b) b.remove(); Notification.requestPermission().then((r) => { if (r === 'granted') { webPush(); toast('Notifications activées'); } }); return; }
    if (t.matches('[data-ottk]')) { e.preventDefault(); return openTaches(); }
    if (t.matches('[data-otvi]')) { e.preventDefault(); return openVisites(); }
    if (t.matches('[data-tktype]')) { const ty = t.dataset.tktype; $('#tk-ty').value = ty; document.querySelectorAll('[data-tktype]').forEach((b) => b.classList.toggle('p', b === t)); $('#tk-ew').hidden = ty !== 'tache'; return; }
    if (t.matches('[data-tksend]')) return tkSend(t);
    if (t.matches('[data-tkpdf]')) { toast('Préparation du PDF…'); return tkPdf(t.dataset.tkpdf).catch(() => toast('PDF non créé, réessaie')); }
    if (t.matches('[data-tkmail]')) return tkMail();
    if (t.matches('[data-tkfait]')) return tkFait(t.dataset.tkfait);
    if (t.matches('[data-tkarch]')) { const x = tkList.find((y) => y.id === t.dataset.tkarch); if (x) fs.doc('taches/' + x.id).update({ archive: !x.archive }).catch(() => toast('Impossible')); return; }
    if (t.matches('[data-tkdel]')) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; } fs.doc('taches/' + t.dataset.tkdel).delete().catch(() => toast('Impossible')); return; }
    if (t.matches('[data-vinew]')) { viNewPh = []; return viForm(null); }
    if (t.matches('[data-vihome]')) { viNewPh = []; return viHome(); }
    if (t.matches('[data-viopen]')) return viShow(t.dataset.viopen);
    if (t.matches('[data-vitype]')) { viRead(); viCur.type = t.dataset.vitype; return viForm(viCur); }
    if (t.matches('[data-visave]')) return viSave(t);
    if (t.matches('[data-viedit]')) { viNewPh = []; return viForm(Object.assign({}, viCur, { devis: viCur.statut === 'Devis à faire' })); }
    if (t.matches('[data-vinphx]')) { viRead(); viNewPh.splice(+t.dataset.vinphx, 1); return viForm(viCur); }
    if (t.matches('[data-viphz]')) return viZoom(t.src);
    if (t.matches('[data-vist]')) { fs.doc('visites/' + viCur.id).update({ statut: t.dataset.vist, maj: Date.now() }).then(() => { viCur.statut = t.dataset.vist; toast('Statut : ' + t.dataset.vist); viShow(viCur.id); }).catch(() => toast('Impossible')); return; }
    if (t.matches('[data-viclient]')) { const v = viCur; fs.collection('clients').add({ nom: v.client, tel: v.tel || '', mail: v.mail || '', adresse: [v.adresse, v.cp, v.ville].filter(Boolean).join(' '), note: [v.contact ? 'Contact : ' + v.contact : '', v.acces ? 'Accès : ' + v.acces : ''].filter(Boolean).join(' — '), cree: Date.now() }).then(() => toast('Client ajouté dans Clients')).catch(() => toast('Impossible')); return; }
    if (t.matches('[data-videvis]')) { const v = viCur; try { sessionStorage.setItem('dvPrefill', JSON.stringify({ client: v.client, adresse: [v.adresse, v.cp, v.ville].filter(Boolean).join(' '), note: v.notes || '' })); } catch (er) {} closeOv(); location.hash = 'plus/devis'; setTimeout(() => { const b = document.querySelector('[data-dvnew]'); if (b) b.click(); }, 500); return; }
    if (t.matches('[data-videl]')) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore pour supprimer'; return; } fs.doc('visites/' + viCur.id).delete().then(() => { toast('Visite supprimée'); viHome(); }).catch(() => toast('Impossible')); return; }
    if (t.matches('[data-gzhome]')) return gzHome();
    if (t.matches('[data-gzgo]')) { gzD = null; return gzForm(t.dataset.gzgo); }
    if (t.matches('[data-gzret]')) { const m = gzList.find((x) => x.id === t.dataset.gzret); gzD = null; return gzForm('retour', m); }
    if (t.matches('[data-gzsave]')) return gzSave(t);
    if (t.matches('[data-gzph]')) { const w = window.open(); if (w) w.document.write('<img src="' + t.src + '" style="max-width:100%">'); return; }
    if (t.matches('[data-eqnew]')) { const d = ov._eq; closeOv(); if (typeof openEd === 'function') openEd(null, { client: d.client, adresse: d.adresse, fluides: [{ equip: d.equip, fluide: d.fluide, charge: d.charge, nature: 'Maintenance', charge_aj: '', recup: '', fuite: 'Non', loc: '' }] }); location.hash = '#interventions'; return; }
    if (t.matches('[data-eqqr]')) return eqLabel(ov._eq);
    if (t.matches('[data-eqqrc]')) { const [c, q2] = t.dataset.eqqrc.split('|'); return window.__eqLabelFor(c, q2); }
    if (t.matches('[data-eqpdf]')) return eqPdf(t.closest('#ot-qr2')).catch(() => toast('PDF impossible'));
    if (t.matches('[data-eqpng]')) return eqPng(t.closest('#ot-qr2')).catch(() => toast('Image impossible'));
    if (t.matches('[data-qrrm]')) { t.closest('#ot-qr2').remove(); return; }
    if (t.matches('[data-zm]')) { const st = $('#pl-sc') && pv && pv.zs ? pv.zs : vw._zs; if (st && st.set) st.set(st.z * (+t.dataset.zm > 0 ? 1.5 : 1 / 1.5)); return; }
    if (t.matches('[data-plz]')) { const w = $('#pl-w'); pv.z = pv.z >= 4 ? 1 : pv.z * 2; w.style.width = (100 * pv.z) + '%'; return; }
    if (t.matches('[data-plm]') && t.dataset.plm === 'cote' && !pv.mpp) { toast('Règle d\'abord l\'échelle du plan'); if (!$('#pl-ech')) planEch(); return; }
    if (t.matches('[data-plm]')) { $('#pl-ech') && $('#pl-ech').remove(); pv.mode = pv.mode === t.dataset.plm ? '' : t.dataset.plm; pv.p1 = null; planDraw(); return planHint(); }
    if (t.matches('[data-plu]')) { pv.an.pop(); if (!pv.ech && !pv.an.some((x) => x.t === 'cal')) pv.mpp = 0; planDraw(); return planHint(); }
    if (t.matches('[data-pls]')) { try { await fs.doc('chantiers/' + curCh.id + '/medias/' + pv.m.id).update({ annots: pv.an, mpp: pv.mpp || 0, ech: pv.ech || 0, fmt: pv.fmt || '' }); pv.m.annots = pv.an; pv.m.mpp = pv.mpp; pv.m.ech = pv.ech; pv.m.fmt = pv.fmt; toast('Cotes enregistrées : toute l\'équipe les voit'); } catch (er) { toast('Enregistrement impossible'); } return; }
    if (t.matches('[data-otai]')) { e.preventDefault(); if (isBoss()) openAI(); return; }
    if (t.matches('[data-aiq]')) { e.preventDefault(); return aiSend(AI_Q[t.dataset.aiq]); }
    if (t.matches('[data-aisend]')) return aiSend();
    if (t.matches('[data-ainew]')) { aiMsgs = []; aiImgs = []; return aiRender(); }
    if (t.matches('[data-aiimx]')) { aiImgs.splice(+t.dataset.aiimx, 1); return aiRender(); }
    if (t.matches('#ot-bsff')) return openBsff();
    if (t.matches('[data-bsffgo]')) return goBsff(t);
    if (t.matches('[data-bscheck]')) return bsCheck();
    if (t.matches('[data-bsback]')) return bsForm(cur);
    if (t.matches('[data-bstype]')) { bsRead(); bsD.det.type = t.dataset.bstype; return bsForm(cur); }
    if (t.matches('[data-otvx]')) { vw.hidden = true; vw.innerHTML = ''; return; }
    if (t.matches('[data-otz]')) { const im = $('img', vw); im.className = im.className === '' ? 'z2' : im.className === 'z2' ? 'z3' : ''; return; }
    if (t.matches('[data-qrx]')) { $('#ot-qr').hidden = true; return; }
    if (t.matches('[data-otdel]')) {
      e.stopPropagation(); const m = medias.find((x) => x.id === t.dataset.otdel); if (!m || !confirm('Supprimer cet élément du dossier ?')) return;
      try { if (m.path && storage()) await storage().ref(m.path).delete().catch(() => {}); await fs.doc('chantiers/' + curCh.id + '/medias/' + m.id).delete(); } catch (er) { toast('Suppression impossible'); }
      return;
    }
    if (t.matches('[data-otwm]')) {
      if (!owner || !curCh) return; const L = medias.filter((m) => m.type === 'photo' && !m.wm); if (!L.length) return; t.disabled = true; let n = 0;
      for (const m of L) { n++; t.textContent = '🛡️ Photo ' + n + ' / ' + L.length + '…'; try { const img = await jpeg(await wmPhoto(m.img), 1600, 600000); await fs.doc('chantiers/' + curCh.id + '/medias/' + m.id).update({ img, mini: await thumb(img), wm: true }); } catch (er) {} }
      t.disabled = false; toast('Photos marquées CHANTIER AS CLIMVENTIL'); return;
    }
    if (t.matches('[data-otv]')) { const m = medias.find((x) => x.id === t.dataset.otv); if (m) view(m); return; }
    if (t.matches('[data-cmode]')) { cMode = t.dataset.cmode; return calcRedraw(); }
    if (t.matches('[data-cadd]')) { const used = cLines.map((x) => x.d); cLines.push({ d: DIAM.find((d) => !used.includes(d)) || '1/2', l: '' }); return calcRedraw(); }
    if (t.matches('[data-crm]')) { cLines.splice(+t.dataset.crm, 1); if (!cLines.length) cLines.push({ d: '3/8', l: '' }); return calcRedraw(); }
    if (t.matches('[data-cedit]')) { cEdit = true; return calcRedraw(); }
    if (t.matches('[data-ccancel]')) { cEdit = false; return calcRedraw(); }
    if (t.matches('[data-creset]')) { if (!confirm('Remettre les valeurs par défaut ?')) return; try { await fs.doc('config/charges').delete(); CH = null; } catch (er) {} cEdit = false; return calcRedraw(); }
    if (t.matches('[data-csave]')) {
      const f = $('#ot-ce'), T = JSON.parse(JSON.stringify(tab()));
      T.split.forEach((b, i) => { b.m = $(`[data-sm="${i}"]`, f).value.trim() || b.m; b.g = num($(`[data-sg="${i}"]`, f).value); b.pre = num($(`[data-sp="${i}"]`, f).value); });
      T.vrv.forEach((b, i) => { b.m = $(`[data-vm="${i}"]`, f).value.trim() || b.m; DIAM.forEach((d) => { b.d[d] = num($(`[data-vd="${i}|${d}"]`, f).value); }); });
      try { await fs.doc('config/charges').set({ split: T.split, vrv: T.vrv, maj: Date.now() }); CH = T; cEdit = false; calcRedraw(); toast('Valeurs enregistrées pour toute l\'équipe'); } catch (er) { toast('Enregistrement impossible'); }
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-aiav]')) { const f = t.files[0]; t.value = ''; if (!f || !isBoss()) return; fileURL(f).then((u) => jpeg(u, 240, 60000)).then(async (d) => { aiPhoto = d; try { await fs.doc('config/assistant').set({ photo: d, maj: Date.now() }, { merge: true }); toast('Photo enregistrée'); } catch (er) { toast('Photo non enregistrée'); } const h = $('#ai-hd'); if (h) h.innerHTML = aiAv(34) + ' ' + esc(AI_NOM); const b = $('[data-otai]'); if (b) b.innerHTML = aiAv(30) + ' <span>' + esc(AI_NOM) + '</span>'; aiRender(); }).catch(() => toast('Photo illisible')); return; }
    if (t.matches('[data-aiph]')) { const f = t.files[0]; t.value = ''; if (!f) return; fileURL(f).then((u) => jpeg(u, 1400, 700000)).then((d) => { if (aiImgs.length < 3) aiImgs.push({ type: 'image/jpeg', data: d.split(',')[1] }); aiRender(); }).catch(() => toast('Photo illisible')); return; }
    if (t.matches('[data-scanin]')) { const f = t.files[0]; t.value = ''; if (!f) return; const m0 = $('#sc-m'); m0.textContent = 'Lecture du QR code…'; decodeQR(f).then((v) => { const m = String(v || '').match(/#eq\/([a-z0-9]+)/); if (m) showEq(m[1]); else m0.textContent = 'QR code non reconnu : reprends la photo de plus près, bien nette.'; }).catch(() => { m0.textContent = 'Lecture impossible : vérifie la connexion internet.'; }); return; }
    if (t.matches('[data-otin]')) { const fl = [...t.files]; t.value = ''; if (!fl.length) return; if (t.dataset.otin === 'galerie') { (async () => { const isV = (f) => /^video\//.test(f.type) || /\.(mp4|mov|3gp|webm|mkv|m4v)$/i.test(f.name || ''); const im = fl.filter((f) => !isV(f)), vi = fl.filter(isV); if (im.length) await addMedia('photo', im, $('#ot-st')); if (vi.length) await addMedia('video', vi, $('#ot-st')); })(); } else addMedia(t.dataset.otin, fl, $('#ot-st')); return; }
    if (t.matches('[data-viph]')) { const fl = [...t.files]; t.value = ''; if (fl.length) viAddPh(fl); return; }
    if (t.matches('[data-tkph]')) { const f = t.files[0]; t.value = ''; if (!f) return; fileURL(f).then((u) => jpeg(u, 1200, 300000)).then((d) => { tkPhoto = d; $('#tk-phs').textContent = '✅ Photo jointe'; }).catch(() => toast('Photo illisible')); return; }
    if (t.matches('[data-gzph-in]')) { const f = t.files[0]; t.value = ''; return gzPhoto(f); }
    if (t.matches('#gz-fl')) return gzCalc();
    if (t.matches('[data-bsph]')) { const f = t.files[0]; t.value = ''; return bsPhoto(f); }
    if (t.id === 'ot-m') { cBrand[cMode] = +t.value || 0; return calcFill(); }
    if (t.matches('[data-cd]')) { cLines[+t.dataset.cd].d = t.value.replace('"', ''); return calcRun(); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-cl]')) { cLines[+t.dataset.cl].l = t.value; return calcRun(); }
    if (t.closest && t.closest('#ot-cf')) calcRun();
    if (t.closest && t.closest('#gz-f')) gzCalc();
  });


  /* =========================================================
     9. Bouteilles de gaz : sortie / retour au dépôt (pesée + photo)
     ========================================================= */
  let gzList = [], gzUnsub = null, gzD = null;
  const FLS = ['R32', 'R410A', 'R407C', 'R134a', 'R454B', 'R513A', 'R404A', 'R290', 'Azote', 'Autre'];
  const gzDate = (m) => { const t = m.t && m.t.toDate ? m.t.toDate() : new Date(m.ms || 0); return t.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' + t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  const gzMs = (m) => (m.t && m.t.toMillis ? m.t.toMillis() : m.ms || 0);
  function gzOut() { // bouteilles sorties et pas encore revenues
    const last = {}; [...gzList].sort((a, b) => gzMs(a) - gzMs(b)).forEach((m) => { last[m.numero] = m; });
    return Object.values(last).filter((m) => m.sens === 'sortie');
  }
  function gzFiches(numero, from, to) { // kg chargés sur les fiches avec cette bouteille entre la sortie et le retour
    try { return (typeof inter !== 'undefined' ? inter : []).reduce((a, i) => { const d = i.date ? new Date(i.date + 'T12:00').getTime() : 0; if (d < from - 864e5 || d > to + 864e5) return a; return a + (i.fluides || []).filter((f) => f.bout_ch === numero).reduce((x, f) => x + num(f.charge_aj), 0); }, 0); } catch (e) { return 0; }
  }
  function gzPair(m) { // pour un retour : la sortie correspondante
    return [...gzList].filter((x) => x.numero === m.numero && x.sens === 'sortie' && gzMs(x) < gzMs(m)).sort((a, b) => gzMs(b) - gzMs(a))[0];
  }
  function openGaz() {
    if (!gzUnsub && fs) gzUnsub = fs.collection('gazmouv').orderBy('t', 'desc').limit(300).onSnapshot((q) => { gzList = q.docs.map((d) => ({ id: d.id, ...d.data() })); if (!ov.hidden && $('#gz-home')) gzHome(); }, () => {});
    gzHome();
  }
  function gzHome() {
    const out = gzOut();
    const hist = gzList.slice(0, owner ? 80 : 20).map((m) => {
      let extra = '';
      if (m.sens === 'retour') { const s = gzPair(m); if (s) { const used = num(s.net) - num(m.net), fi = gzFiches(m.numero, gzMs(s), gzMs(m)), ec = used - fi; extra = `<br><small>Consommé : <b>${fr(used, 2)} kg</b>${owner ? ` · noté sur les fiches : ${fr(fi, 2)} kg · <b style="color:${Math.abs(ec) > 0.3 ? 'var(--hp,#c62828)' : 'inherit'}">écart ${ec > 0 ? '+' : ''}${fr(ec, 2)} kg</b>` : ''}</small>`; } }
      return `<div class="card" style="padding:10px 12px;margin-bottom:8px"><b>${m.sens === 'sortie' ? '📤 Sortie' : '📥 Retour'} · ${esc(m.numero)}</b> · ${esc(m.fluide || '')}<br><small class="mute">${esc(gzDate(m))} · ${esc(m.nom || '')}${m.chantier ? ' · ' + esc(m.chantier) : ''}</small><br><small>Pesée ${fr(num(m.poids), 2)} kg − tare ${fr(num(m.tare), 2)} kg = <b>${fr(num(m.net), 2)} kg de gaz</b></small>${extra}${m.photo ? `<br><img src="${esc(m.photo)}" alt="" style="max-width:120px;border-radius:8px;margin-top:6px" data-gzph>` : ''}</div>`;
    }).join('');
    ov.innerHTML = `<div class="ot-hd" id="gz-home"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>🧪 Bouteilles de gaz</h2></div>
      <div class="row" style="gap:8px;margin-bottom:12px"><button class="btn p" type="button" data-gzgo="sortie" style="flex:1;min-height:64px;font-size:17px">📤 Sortie du dépôt</button><button class="btn p" type="button" data-gzgo="retour" style="flex:1;min-height:64px;font-size:17px">📥 Retour au dépôt</button></div>
      <h3>Bouteilles sorties (${out.length})</h3>
      ${out.length ? out.map((m) => `<div class="card" style="padding:10px 12px;margin-bottom:8px"><b>${esc(m.numero)}</b> · ${esc(m.fluide || '')} · ${fr(num(m.net), 2)} kg à la sortie<br><small class="mute">${esc(gzDate(m))} · ${esc(m.nom || '')}${m.chantier ? ' · ' + esc(m.chantier) : ''}</small><br><button class="btn" type="button" data-gzret="${esc(m.id)}" style="margin-top:6px">📥 Rentrer cette bouteille</button></div>`).join('') : '<p class="mute">Aucune bouteille sortie.</p>'}
      <h3>Historique${owner ? ' (toute l\'équipe)' : ''}</h3>${hist || '<p class="mute">Aucun mouvement pour l\'instant.</p>'}`;
    ov.hidden = false;
  }
  function gzForm(sens, from) {
    gzD = gzD && gzD.sens === sens && !from ? gzD : { sens, numero: from ? from.numero : '', fluide: from ? from.fluide : 'R32', tare: from ? String(from.tare || '') : '', poids: '', chantier: from ? from.chantier || '' : '', photo: '' };
    const D = gzD, sor = sens === 'sortie';
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-gzhome>‹ Retour</button><h2>${sor ? '📤 Sortie du dépôt' : '📥 Retour au dépôt'}</h2></div>
      <form class="card" id="gz-f" onsubmit="return false">
      <p style="margin-top:0"><b>1.</b> Photo de la plaque de la bouteille <b>(obligatoire)</b></p>
      <label class="btn ${D.photo ? '' : 'p'} w file" style="min-height:56px">📷 ${D.photo ? 'Reprendre la photo' : 'Photographier la plaque'}<input type="file" accept="image/*" capture="environment" data-gzph-in></label>
      ${D.photo ? `<img src="${esc(D.photo)}" alt="" style="max-width:160px;border-radius:8px;margin-top:8px">` : ''}
      <p class="mute" id="gz-st" style="font-size:13px">${D.photo ? '' : 'Le n°, le fluide et la tare se remplissent seuls. Vérifie-les.'}</p>
      <div class="g2"><div class="f"><label for="gz-n">N° de la bouteille</label><input id="gz-n" value="${esc(D.numero)}"></div>
      <div class="f"><label for="gz-fl">Fluide</label><select id="gz-fl">${FLS.map((f) => `<option${f === D.fluide ? ' selected' : ''}>${f}</option>`).join('')}</select></div></div>
      <p><b>2.</b> Pose la bouteille sur la balance</p>
      <div class="g2"><div class="f"><label for="gz-p">Poids sur la balance (kg)</label><input id="gz-p" inputmode="decimal" value="${esc(D.poids)}" placeholder="Ex. 14,6"></div>
      <div class="f"><label for="gz-t">Tare de la bouteille (kg)</label><input id="gz-t" inputmode="decimal" value="${esc(D.tare)}" placeholder="Sur la plaque (TW)"></div></div>
      <div class="ot-res" id="gz-r">–</div>
      <div class="f"><label for="gz-c">Chantier / client</label><input id="gz-c" value="${esc(D.chantier)}" placeholder="Ex. Hôtel Demeure de Varennes"></div>
      <button class="btn p w" type="button" data-gzsave style="min-height:56px">Enregistrer la ${sor ? 'sortie' : 'rentrée'}</button>
      <p class="mute" style="font-size:13px">Une fois enregistré, le mouvement ne peut plus être modifié : seul le gérant peut le corriger.</p></form>`;
    ov.hidden = false; gzCalc();
  }
  function gzRead() { const v = (id) => ($('#' + id) || {}).value || ''; Object.assign(gzD, { numero: v('gz-n').trim(), fluide: v('gz-fl'), poids: v('gz-p').trim(), tare: v('gz-t').trim(), chantier: v('gz-c').trim() }); }
  function gzCalc() {
    const r = $('#gz-r'); if (!r) return; gzRead(); const net = num(gzD.poids) - num(gzD.tare);
    if (!num(gzD.poids)) { r.textContent = 'Indique le poids lu sur la balance.'; return; }
    let t = `<b>${fr(net, 2)} kg</b>de gaz dans la bouteille`;
    if (gzD.sens === 'retour') { const s = gzOut().find((m) => m.numero === gzD.numero); if (s) t += `<br><small>Sortie le ${esc(gzDate(s))} avec ${fr(num(s.net), 2)} kg : consommé <b>${fr(num(s.net) - net, 2)} kg</b></small>`; }
    r.innerHTML = net < 0 ? 'Le poids est plus petit que la tare : vérifie les deux valeurs.' : t;
  }
  async function gzPhoto(f) {
    if (!f) return; gzRead(); const st = $('#gz-st'); st.textContent = 'Lecture de la plaque…';
    try { const src = await fileURL(f); gzD.photo = await jpeg(src, 900, 160000); } catch (e) { st.textContent = 'Photo illisible, reprends-la.'; return; }
    let r = null;
    try {
      const smp = await window.claude.use('sample');
      if (smp) r = await smp.json('Voici la photo de la plaque ou de l\'étiquette d\'une bouteille de fluide frigorigène. Réponds uniquement avec un objet JSON : {"numero":"","fluide":"","tare_kg":null,"lisible":true}. numero = le numéro d\'identification ou de série de la bouteille ; fluide = le nom du fluide sans espace (ex. R32, R410A) ; tare_kg = la tare (TW, poids à vide) en kg. Laisse "" ou null si illisible : n\'invente rien.', { images: [f] });
    } catch (e) { r = null; }
    if (r && r.numero && !gzD.numero) gzD.numero = String(r.numero);
    if (r && r.fluide) { const m = FLS.find((x) => x.toUpperCase() === String(r.fluide).toUpperCase().replace(/\s/g, '')); if (m) gzD.fluide = m; }
    if (r && r.tare_kg && !gzD.tare) gzD.tare = String(r.tare_kg).replace('.', ',');
    gzForm(gzD.sens); $('#gz-st').textContent = r && (r.numero || r.tare_kg) ? '✅ Plaque lue : vérifie le n°, le fluide et la tare.' : 'Photo enregistrée. Lecture automatique impossible : remplis le n° et la tare à la main.';
  }
  async function gzSave(btn) {
    gzRead(); const D = gzD, net = num(D.poids) - num(D.tare);
    const err = !D.photo ? 'Prends d\'abord la photo de la plaque' : !D.numero ? 'Indique le n° de la bouteille' : !num(D.poids) ? 'Indique le poids sur la balance' : !D.tare ? 'Indique la tare de la bouteille' : net < 0 ? 'Poids plus petit que la tare : vérifie' : '';
    if (err) return toast(err);
    if (D.sens === 'sortie' && gzOut().some((m) => m.numero === D.numero) && !confirm('Cette bouteille est déjà notée comme sortie. Enregistrer quand même une nouvelle sortie ?')) return;
    btn.disabled = true;
    try {
      await fs.collection('gazmouv').add({ sens: D.sens, numero: D.numero.slice(0, 40), fluide: D.fluide, poids: num(D.poids), tare: num(D.tare), net: Math.round(net * 1000) / 1000, chantier: D.chantier.slice(0, 120), photo: D.photo, uid, nom: owner ? 'Gérant' : (nom || ''), ms: Date.now(), t: firebase.firestore.FieldValue.serverTimestamp() });
      if (!owner && window.__nfPush) try { window.__nfPush('owner', (D.sens === 'sortie' ? '📤 Sortie ' : '📥 Retour ') + D.numero + ' : ' + fr(net, 2) + ' kg', ''); } catch (e) {}
      toast(D.sens === 'sortie' ? 'Sortie enregistrée' : 'Rentrée enregistrée'); gzD = null; gzHome();
    } catch (er) { btn.disabled = false; toast('Enregistrement impossible : vérifie la connexion'); }
  }


  /* =========================================================
     10. Messages et tâches pour l'équipe (avec « Vu » et « Fait »)
     ========================================================= */
  let tkList = [], tkUnsub = null, tkMembres = [], tkOpen = false;
  const tkT = (ms) => { if (!ms) return ''; const d = new Date(ms); return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  const tkMine = (x) => owner || x.pour === 'all' || x.pour === uid;
  function tkWatch() {
    if (tkUnsub || !fs) return;
    const q = owner ? fs.collection('taches').orderBy('cree', 'desc').limit(150) : fs.collection('taches').where('pour', 'in', ['all', uid]).limit(150);
    tkUnsub = q.onSnapshot((s) => {
      tkList = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.cree || 0) - (a.cree || 0));
      if (!owner) tkBanner();
      if (tkOpen && !ov.hidden && $('#tk-home')) tkHome();
    }, () => {});
    if (owner) fs.collection('membres').onSnapshot((s) => { tkMembres = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => m.actif); }, () => {});
  }
  function tkBanner() { // bandeau chez le salarié tant qu'il n'a pas ouvert ses nouveaux messages
    const n = tkList.filter((x) => !x.archive && !(x.vus || {})[uid]).length;
    let b = $('#tk-ban');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.id = 'tk-ban'; b.type = 'button'; b.setAttribute('data-ottk', ''); b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:84px;z-index:50;background:#e65100;color:#fff;border:0;border-radius:14px;padding:14px;font:700 17px system-ui;box-shadow:0 6px 18px rgba(0,0,0,.3)'; document.body.appendChild(b); }
    b.textContent = '📋 ' + n + (n > 1 ? ' nouveaux messages / tâches du gérant' : ' nouveau message / tâche du gérant') + ' — appuie pour lire';
  }
  function openTaches(id) {
    tkOpen = true; tkWatch(); tkHome();
    if (id) { let n = 0; const go = () => { const el = document.getElementById('tk-' + id); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.style.boxShadow = '0 0 0 4px #e65100'; setTimeout(() => { el.style.boxShadow = ''; }, 4000); } else if (n++ < 20) setTimeout(go, 300); }; setTimeout(go, 200); }
  }
  function tkStatus(x) { // qui a vu / fait (vue gérant)
    const dest = x.pour === 'all' ? tkMembres : tkMembres.filter((m) => m.id === x.pour);
    const L = dest.length ? dest : Object.keys(x.noms || {}).map((id) => ({ id, nom: (x.noms || {})[id] }));
    if (!L.length) return '<small class="mute">Personne n\'a encore ouvert l\'appli depuis.</small>';
    return L.map((m) => { const v = (x.vus || {})[m.id], f = (x.faits || {})[m.id], nm = esc(m.nom || (x.noms || {})[m.id] || m.email || 'Salarié'); return `<div style="font-size:14px">${f ? '✅' : v ? '👁️' : '⏳'} <b>${nm}</b> ${f ? 'fait le ' + tkT(f) : v ? 'vu le ' + tkT(v) : '<span class="mute">pas encore vu</span>'}</div>`; }).join('');
  }
  function tkHome() {
    const act = tkList.filter((x) => !x.archive), arc = tkList.filter((x) => x.archive);
    const card = (x) => {
      const vu = (x.vus || {})[uid], fait = (x.faits || {})[uid], ret = x.echeance && x.echeance < new Date().toISOString().slice(0, 10) && !fait;
      return `<div class="card" id="tk-${esc(x.id)}" style="padding:12px;margin-bottom:10px;transition:box-shadow .4s${!owner && !vu ? ';border:2px solid #e65100' : ''}">
        <b>${x.type === 'tache' ? '📋 Tâche' : '📣 Message'}${x.titre ? ' — ' + esc(x.titre) : ''}</b>
        <div style="white-space:pre-wrap;margin:6px 0">${esc(x.texte || '')}</div>
        ${x.photo ? `<img src="${esc(x.photo)}" alt="" style="max-width:100%;border-radius:10px;margin-bottom:6px">` : ''}
        <small class="mute">${owner ? 'Pour ' + esc(x.pour === 'all' ? 'toute l\'équipe' : (x.pourNom || 'un salarié')) + ' · ' : ''}${tkT(x.cree)}${x.echeance ? ' · <b style="color:' + (ret ? 'var(--hp,#c62828)' : 'inherit') + '">à faire pour le ' + esc(fmtJ(x.echeance)) + '</b>' : ''}</small>
        ${owner ? `<div style="margin-top:8px">${tkStatus(x)}</div><div class="row" style="margin-top:8px"><button class="btn" type="button" data-tkarch="${esc(x.id)}">${x.archive ? 'Remettre' : 'Archiver'}</button><button class="btn" type="button" data-tkdel="${esc(x.id)}">Supprimer</button><button class="btn" type="button" data-tkpdf="${esc(x.id)}">📄 PDF</button></div>`
          : x.type === 'tache' ? (fait ? `<div style="margin-top:8px">✅ Fait le ${tkT(fait)}</div>` : `<button class="btn p w" type="button" data-tkfait="${esc(x.id)}" style="margin-top:8px;min-height:50px">✅ C'est fait</button>`) : `<div style="margin-top:8px" class="mute">👁️ Lu</div>`}
      </div>`;
    };
    ov.innerHTML = `<div class="ot-hd" id="tk-home"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>📋 Messages et tâches</h2></div>
      ${owner ? `<form class="card" id="tk-f" onsubmit="return false">
        <div class="row" style="margin-bottom:8px"><button class="btn p" type="button" data-tktype="tache" style="flex:1">📋 Tâche à faire</button><button class="btn" type="button" data-tktype="message" style="flex:1">📣 Message</button></div>
        <input type="hidden" id="tk-ty" value="tache">
        <div class="f"><label for="tk-p">Pour</label><select id="tk-p"><option value="all">Toute l'équipe</option>${tkMembres.map((m) => `<option value="${esc(m.id)}">${esc(m.nom || m.email || 'Salarié')}</option>`).join('')}</select></div>
        <div class="f"><label for="tk-ti">Titre</label><input id="tk-ti" placeholder="Ex. Récupérer le matériel chez Rolesco"></div>
        <div class="f"><label for="tk-tx">Détail</label><textarea id="tk-tx" rows="3" placeholder="Ce qu'il faut faire, adresse, horaires…"></textarea></div>
        <div class="f" id="tk-ew"><label for="tk-e">À faire pour le (facultatif)</label><input id="tk-e" type="date"></div>
        <label class="btn w file" style="margin-bottom:8px">📷 Joindre une photo (facultatif)<input type="file" accept="image/*" data-tkph></label><p class="mute" id="tk-phs" style="font-size:13px;margin:0 0 8px"></p>
        <button class="btn p w" type="button" data-tksend style="min-height:54px">Envoyer à l'équipe 🔔</button>
        <p class="mute" style="font-size:13px">Chaque salarié reçoit une notification sur son téléphone. Tu vois ici qui l'a vu (👁️) et qui l'a fait (✅).</p></form>` : ''}
      ${owner && act.length ? `<div class="row" style="gap:8px;margin:12px 0"><button class="btn p" type="button" data-tkpdf="all" style="flex:1;min-height:50px">📄 Toutes les tâches en PDF</button><button class="btn" type="button" data-tkmail="all" style="flex:1;min-height:50px">✉️ Par e-mail</button></div><p class="mute" style="font-size:13px;margin-top:-4px">Le PDF s'ouvre avec le menu Partager : e-mail, WhatsApp, imprimer ou enregistrer.</p>` : ''}
      <h3>${owner ? 'Envoyés' : 'Pour toi'}</h3>${act.length ? act.map(card).join('') : '<p class="mute">Rien pour l\'instant.</p>'}
      ${arc.length ? `<details><summary class="mute">Archivés (${arc.length})</summary>${arc.slice(0, 30).map(card).join('')}</details>` : ''}`;
    ov.hidden = false;
    if (!owner) tkMarkSeen();
  }
  let tkPhoto = '';
  async function tkMarkSeen() {
    const L = tkList.filter((x) => !x.archive && !(x.vus || {})[uid]);
    for (const x of L) {
      try {
        await fs.doc('taches/' + x.id).update({ ['vus.' + uid]: Date.now(), ['noms.' + uid]: nom || 'Salarié' });
        if (window.__nfPush) window.__nfPush('owner', '👁️ ' + (nom || 'Un salarié') + ' a vu : ' + (x.titre || String(x.texte || '').slice(0, 60)), '#tache/' + x.id);
      } catch (e) {}
    }
  }
  async function tkSend(btn) {
    const v = (id) => ($('#' + id) || {}).value || '';
    const titre = v('tk-ti').trim(), texte = v('tk-tx').trim(), pour = v('tk-p'), type = v('tk-ty');
    if (!titre && !texte) return toast('Écris le titre ou le détail');
    const m = tkMembres.find((x) => x.id === pour);
    btn.disabled = true;
    try {
      const ref = await fs.collection('taches').add({ type, titre: titre.slice(0, 120), texte: texte.slice(0, 2000), pour, pourNom: pour === 'all' ? 'Toute l\'équipe' : ((m && (m.nom || m.email)) || ''), echeance: type === 'tache' ? v('tk-e') : '', photo: tkPhoto, auteur: uid, cree: Date.now(), vus: {}, faits: {}, noms: {}, archive: false });
      if (window.__nfPush) window.__nfPush(pour, (type === 'tache' ? '📋 Nouvelle tâche : ' : '📣 Message du gérant : ') + (titre || texte.slice(0, 80)), '#tache/' + ref.id);
      tkPhoto = ''; toast('Envoyé : l\'équipe reçoit la notification'); tkHome();
    } catch (er) { btn.disabled = false; toast('Envoi impossible : vérifie la connexion'); }
  }
  const tkSel = (id) => id === 'all' ? tkList.filter((x) => !x.archive) : tkList.filter((x) => x.id === id);
  const tkWho = (x) => { const dest = x.pour === 'all' ? tkMembres : tkMembres.filter((m) => m.id === x.pour); const L = dest.length ? dest : Object.keys(x.noms || {}).map((id) => ({ id, nom: (x.noms || {})[id] }));
    return L.map((m) => { const v = (x.vus || {})[m.id], f = (x.faits || {})[m.id]; return (m.nom || (x.noms || {})[m.id] || m.email || 'Salarié') + ' : ' + (f ? 'fait le ' + tkT(f) : v ? 'vu le ' + tkT(v) : 'pas encore vu'); }); };
  function tkMail() {
    const L = tkSel('all'); if (!L.length) return toast('Aucune tâche');
    const body = 'Tâches et messages AS CLIMVENTIL au ' + new Date().toLocaleDateString('fr-FR') + '\n\n' + L.map((x, i) => (i + 1) + '. ' + (x.type === 'tache' ? 'Tâche' : 'Message') + (x.titre ? ' — ' + x.titre : '') + '\n' + (x.texte ? x.texte + '\n' : '') + 'Pour : ' + (x.pour === 'all' ? 'toute l\'équipe' : (x.pourNom || 'un salarié')) + (x.echeance ? ' · à faire pour le ' + fmtJ(x.echeance) : '') + '\n' + tkWho(x).map((w) => '  - ' + w).join('\n')).join('\n\n');
    location.href = 'mailto:?subject=' + encodeURIComponent('Tâches AS CLIMVENTIL') + '&body=' + encodeURIComponent(body.slice(0, 1800));
  }
  async function tkPdf(id) {
    const items = tkSel(id); if (!items.length) return toast('Aucune tâche');
    if (!window.PDFLib) await new Promise((ok, ko) => { const s0 = document.createElement('script'); s0.src = 'vendor/pdf-lib.min.js'; s0.onload = ok; s0.onerror = () => { const s1 = document.createElement('script'); s1.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'; s1.onload = ok; s1.onerror = ko; document.head.appendChild(s1); }; document.head.appendChild(s0); });
    const L = window.PDFLib, doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const clean = (s0) => String(s0 ?? '').replace(/[–—]/g, '-').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[^\x20-\x7E\xA0-\xFF€\n]/g, '');
    const grey = L.rgb(.45, .45, .45), blue = L.rgb(.08, .4, .75), red = L.rgb(.78, .16, .16);
    let pg, y;
    const page = () => { pg = doc.addPage([595, 842]); y = 800; pg.drawText('AS CLIMVENTIL', { x: 40, y, size: 16, font: B, color: blue }); const t = 'Taches et messages - ' + new Date().toLocaleDateString('fr-FR'); pg.drawText(t, { x: 555 - B.widthOfTextAtSize(t, 11), y: y + 2, size: 11, font: B }); y -= 30; };
    const need = (h) => { if (y - h < 50) page(); };
    const wrap = (txt, f, sz, w) => { const out = []; clean(txt).split('\n').forEach((para) => { let c = ''; para.split(/\s+/).forEach((wd) => { const t = c ? c + ' ' + wd : wd; if (f.widthOfTextAtSize(t, sz) <= w) c = t; else { if (c) out.push(c); c = wd; } }); out.push(c); }); return out; };
    const T = (s0, x, sz, f, c) => { pg.drawText(clean(s0), { x, y, size: sz, font: f, color: c }); };
    page();
    for (const x of items) {
      need(60);
      const late = x.echeance && x.echeance < new Date().toISOString().slice(0, 10);
      wrap((x.type === 'tache' ? 'TACHE' : 'MESSAGE') + (x.titre ? ' - ' + x.titre : ''), B, 12, 515).forEach((l) => { need(16); T(l, 40, 12, B); y -= 16; });
      T('Pour : ' + (x.pour === 'all' ? "toute l'equipe" : (x.pourNom || 'un salarie')) + ' - envoye le ' + tkT(x.cree) + (x.echeance ? ' - a faire pour le ' + fmtJ(x.echeance) : ''), 40, 9, F, late ? red : grey); y -= 15;
      wrap(x.texte || '', F, 10, 515).forEach((l) => { need(14); T(l, 40, 10, F); y -= 13; });
      if (x.photo && /^data:image\/(jpe?g|png)/.test(x.photo)) { try { const im = /png/.test(x.photo.slice(0, 20)) ? await doc.embedPng(x.photo) : await doc.embedJpg(x.photo); const k = Math.min(1, 260 / im.width, 200 / im.height); need(im.height * k + 10); y -= im.height * k; pg.drawImage(im, { x: 40, y, width: im.width * k, height: im.height * k }); y -= 8; } catch (e) {} }
      tkWho(x).forEach((w) => { need(13); T((/fait le/.test(w) ? '[x] ' : '[ ] ') + w, 50, 9, F, /fait le/.test(w) ? L.rgb(.18, .49, .2) : grey); y -= 12; });
      y -= 6; need(12); pg.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: .5, color: grey }); y -= 16;
    }
    const out = await doc.save(), dl = await window.claude.use('downloads');
    const name = (id === 'all' ? 'Taches AS CLIMVENTIL ' + new Date().toLocaleDateString('fr-FR').replace(/\//g, '-') : 'Tache ' + (items[0].titre || '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 40)) + '.pdf';
    await dl.save({ filename: name.replace(/\s+/g, ' '), data: new Blob([out], { type: 'application/pdf' }), text: id === 'all' ? 'Liste des tâches et messages AS CLIMVENTIL' : 'Tâche AS CLIMVENTIL : ' + (items[0].titre || '') });
  }
  async function tkFait(id) {
    const x = tkList.find((y) => y.id === id); if (!x) return;
    try {
      await fs.doc('taches/' + id).update({ ['faits.' + uid]: Date.now(), ['vus.' + uid]: (x.vus || {})[uid] || Date.now(), ['noms.' + uid]: nom || 'Salarié' });
      if (window.__nfPush) window.__nfPush('owner', '✅ ' + (nom || 'Un salarié') + ' a terminé : ' + (x.titre || String(x.texte || '').slice(0, 60)), '#tache/' + id);
      toast('Bravo, le gérant est prévenu');
    } catch (e) { toast('Impossible : vérifie la connexion'); }
  }
  const fmtJ = (d) => { const p = String(d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d; };

  /* =========================================================
     11. Visite de chantier : photos, coordonnées du client, rappel de devis
     ========================================================= */
  let viList = [], viUnsub = null, viCur = null, viPh = [], viPhUnsub = null, viNewPh = [];
  const VST = ['Devis à faire', 'Devis envoyé', 'Sans suite'];
  function viWatch() {
    if (viUnsub || !fs) return;
    const q = owner ? fs.collection('visites').orderBy('cree', 'desc').limit(200) : fs.collection('visites').where('auteur', '==', uid).limit(100);
    viUnsub = q.onSnapshot((s) => { viList = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.cree || 0) - (a.cree || 0)); if (!ov.hidden && $('#vi-home')) viHome(); }, () => {});
  }
  function openVisites() { viWatch(); viHome(); }
  function viHome() {
    const auj = new Date().toISOString().slice(0, 10);
    const af = viList.filter((v) => v.statut === VST[0]).sort((a, b) => String(a.rappel || '9').localeCompare(String(b.rappel || '9'))), aut = viList.filter((v) => v.statut !== VST[0]);
    const it = (v) => `<button class="card" type="button" data-viopen="${esc(v.id)}" style="display:block;width:100%;text-align:left;padding:12px;margin-bottom:8px">
      <b>${esc(v.client || 'Client')}</b>${v.ville ? ' · ' + esc(v.ville) : ''}<br>
      <small class="mute">Visite du ${esc(fmtJ(v.date))}${owner && v.nom ? ' · ' + esc(v.nom) : ''} · ${v.nbPhotos || 0} photo(s)</small><br>
      <small>${v.statut === VST[0] ? `<b style="color:${v.rappel && v.rappel <= auj ? 'var(--hp,#c62828)' : 'inherit'}">🔔 Devis à faire${v.rappel ? ' — rappel le ' + esc(fmtJ(v.rappel)) : ''}</b>` : esc(v.statut || '')}</small></button>`;
    ov.innerHTML = `<div class="ot-hd" id="vi-home"><button class="btn" type="button" data-otclose>‹ Retour</button><h2>🔎 Visites de chantier</h2></div>
      <button class="btn p w" type="button" data-vinew style="min-height:60px;font-size:18px;margin-bottom:12px">+ Nouvelle visite</button>
      <h3>Devis à faire (${af.length})</h3>${af.length ? af.map(it).join('') : '<p class="mute">Aucun devis en attente.</p>'}
      ${aut.length ? `<h3>Autres visites</h3>${aut.slice(0, 60).map(it).join('')}` : ''}`;
    ov.hidden = false;
  }
  function viForm(v) {
    v = v || { type: 'particulier', date: new Date().toISOString().slice(0, 10), devis: true, rappel: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10) };
    viCur = v; const so = v.type === 'societe', I = (id, lab, val, x = '') => `<div class="f"><label for="${id}">${lab}</label><input id="${id}" value="${esc(val || '')}" ${x}></div>`;
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-vihome>‹ Retour</button><h2>${v.id ? 'Modifier la visite' : 'Nouvelle visite'}</h2></div>
      <form class="card" id="vi-f" onsubmit="return false">
      <h3 style="margin-top:0">📷 Photos</h3>
      <div class="row" style="gap:8px"><label class="btn p file" style="flex:1;min-height:56px;display:flex;align-items:center;justify-content:center">📷 Photo<input type="file" accept="image/*" capture="environment" data-viph></label><label class="btn file" style="flex:1;min-height:56px;display:flex;align-items:center;justify-content:center">🖼️ Galerie<input type="file" accept="image/*" multiple data-viph></label></div>
      <div id="vi-phl" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0">${viNewPh.map((p, i) => `<img src="${esc(p)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px" data-vinphx="${i}">`).join('')}</div>
      <h3>👤 Client</h3>
      <div class="row" style="margin-bottom:8px"><button class="btn ${so ? '' : 'p'}" type="button" data-vitype="particulier" style="flex:1">Particulier</button><button class="btn ${so ? 'p' : ''}" type="button" data-vitype="societe" style="flex:1">Société</button></div>
      ${so ? I('vi-c', 'Société', v.client) + I('vi-ct', 'Nom et prénom du contact', v.contact) : I('vi-c', 'Nom et prénom', v.client)}
      <div class="g2">${I('vi-t', 'Téléphone', v.tel, 'inputmode="tel"')}${I('vi-m', 'E-mail', v.mail, 'inputmode="email"')}</div>
      ${I('vi-a', 'Adresse du chantier', v.adresse)}
      <div class="g2">${I('vi-cp', 'Code postal', v.cp, 'inputmode="numeric"')}${I('vi-v', 'Ville', v.ville)}</div>
      ${I('vi-ac', 'Accès (code, étage, interphone…)', v.acces)}
      <h3>📝 Ce qu'il faut faire</h3>
      <div class="f"><label for="vi-n">Besoin du client, pièces, mesures, matériel…</label><textarea id="vi-n" rows="4">${esc(v.notes || '')}</textarea></div>
      <h3>🔔 Rappel</h3>
      <label style="display:flex;gap:10px;align-items:center;font-size:17px;margin-bottom:8px"><input type="checkbox" id="vi-d" ${v.statut ? (v.statut === VST[0] ? 'checked' : '') : (v.devis ? 'checked' : '')} style="width:24px;height:24px"> Devis à faire</label>
      <div class="f"><label for="vi-r">Me le rappeler le</label><input id="vi-r" type="date" value="${esc(v.rappel || '')}"></div>
      <button class="btn p w" type="button" data-visave style="min-height:56px">Enregistrer la visite</button>
      <p class="mute" id="vi-st" style="font-size:13px"></p></form>`;
    ov.hidden = false;
  }
  function viRead() {
    const v = (id) => ($('#' + id) || {}).value || '', c = viCur;
    Object.assign(c, { client: v('vi-c').trim(), contact: c.type === 'societe' ? v('vi-ct').trim() : '', tel: v('vi-t').trim(), mail: v('vi-m').trim(), adresse: v('vi-a').trim(), cp: v('vi-cp').trim(), ville: v('vi-v').trim(), acces: v('vi-ac').trim(), notes: v('vi-n').trim(), rappel: v('vi-r') });
    const d = $('#vi-d'); if (d) c.devis = d.checked;
  }
  async function viAddPh(files) {
    viRead(); const st = $('#vi-st') || {};
    for (const f of files) { try { const src = await fileURL(f); viNewPh.push(await jpeg(src, 1400, 380000)); } catch (e) {} }
    viForm(viCur);
  }
  async function viSave(btn) {
    viRead(); const c = viCur;
    if (!c.client) return toast('Indique le nom du client');
    btn.disabled = true; const st = $('#vi-st'); st.textContent = 'Enregistrement…';
    const data = { type: c.type, client: c.client.slice(0, 120), contact: c.contact.slice(0, 120), tel: c.tel.slice(0, 40), mail: c.mail.slice(0, 120), adresse: c.adresse.slice(0, 200), cp: c.cp.slice(0, 10), ville: c.ville.slice(0, 80), acces: c.acces.slice(0, 200), notes: c.notes.slice(0, 3000), rappel: c.devis ? c.rappel : '', statut: c.devis ? (c.statut && c.statut !== VST[0] ? c.statut : VST[0]) : (c.statut === VST[0] || !c.statut ? 'Sans devis' : c.statut), maj: Date.now() };
    if (!c.devis && c.statut === VST[0]) data.statut = 'Sans devis';
    try {
      let ref;
      if (c.id) { ref = fs.doc('visites/' + c.id); await ref.update(data); }
      else { ref = await fs.collection('visites').add(Object.assign(data, { date: c.date, auteur: uid, nom: owner ? 'Gérant' : (nom || ''), cree: Date.now(), nbPhotos: 0 })); c.id = ref.id; }
      let n = 0;
      for (const p of viNewPh) { st.textContent = 'Envoi des photos… ' + (++n) + '/' + viNewPh.length; await ref.collection('photos').add({ data: p, auteur: uid, cree: Date.now() }); }
      if (viNewPh.length) await ref.update({ nbPhotos: firebase.firestore.FieldValue.increment(viNewPh.length) });
      const nb = viNewPh.length; viNewPh = [];
      if (!owner && window.__nfPush && !c._notif) { c._notif = 1; window.__nfPush('owner', '🔎 ' + (nom || 'Un salarié') + ' a fait une visite : ' + c.client + (c.ville ? ' (' + c.ville + ')' : '') + (data.statut === VST[0] ? ' — devis à faire' : ''), '#visite/' + c.id); }
      if (owner && data.rappel) viLocalRappel(c.id, data);
      toast('Visite enregistrée' + (nb ? ' avec ' + nb + ' photo(s)' : '')); viShow(c.id);
    } catch (er) { btn.disabled = false; st.textContent = 'Enregistrement impossible : vérifie la connexion'; }
  }
  function viLocalRappel(id, d) { // en plus du rappel serveur : rappel sur ce téléphone (Android)
    try {
      const L = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications; if (!L) return;
      const at = new Date(d.rappel + 'T08:00:00'); if (at < new Date()) return;
      const nid = 700000 + (Math.abs([...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % 99999);
      L.schedule({ notifications: [{ id: nid, title: '🔔 Devis à faire', body: d.client + (d.ville ? ' (' + d.ville + ')' : ''), schedule: { at }, channelId: 'equipe', extra: { lien: '#visite/' + id } }] }).catch(() => {});
    } catch (e) {}
  }
  function viShow(id) {
    viWatch(); const v = viList.find((x) => x.id === id) || (viCur && viCur.id === id ? viCur : null);
    if (!v) { fs.doc('visites/' + id).get().then((d) => { if (d.exists) { viList.push({ id: d.id, ...d.data() }); viShow(id); } else toast('Visite introuvable'); }).catch(() => toast('Visite introuvable')); return; }
    viCur = v;
    const tel = String(v.tel || '').replace(/[^\d+]/g, ''), adr = [v.adresse, v.cp, v.ville].filter(Boolean).join(' ');
    ov.innerHTML = `<div class="ot-hd"><button class="btn" type="button" data-vihome>‹ Retour</button><h2>🔎 ${esc(v.client || 'Visite')}</h2></div>
      <div class="card">
      <p style="margin-top:0">${v.type === 'societe' ? '🏢 Société' + (v.contact ? ' — contact : <b>' + esc(v.contact) + '</b>' : '') : '👤 Particulier'}<br><small class="mute">Visite du ${esc(fmtJ(v.date))}${v.nom ? ' par ' + esc(v.nom) : ''}</small></p>
      <div class="row" style="gap:6px;flex-wrap:wrap">${tel ? `<a class="btn p" href="tel:${esc(tel)}">📞 Appeler</a>` : ''}${v.mail ? `<a class="btn" href="mailto:${esc(v.mail)}">✉️ E-mail</a>` : ''}${adr ? `<a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adr)}" target="_blank" rel="noopener">📍 Itinéraire</a>` : ''}</div>
      <p>${esc(adr)}${v.acces ? '<br><small>Accès : ' + esc(v.acces) + '</small>' : ''}${v.tel ? '<br>📞 ' + esc(v.tel) : ''}${v.mail ? '<br>✉️ ' + esc(v.mail) : ''}</p>
      ${v.notes ? `<p style="white-space:pre-wrap;background:var(--soft,#eef3f7);padding:10px;border-radius:10px">${esc(v.notes)}</p>` : ''}
      <p><b>${v.statut === VST[0] ? '🔔 Devis à faire' + (v.rappel ? ' — rappel le ' + esc(fmtJ(v.rappel)) : '') : esc(v.statut || '')}</b></p>
      <div id="vi-ph" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px"><small class="mute">Chargement des photos…</small></div>
      ${owner ? `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn p" type="button" data-videvis>💶 Créer le devis</button><button class="btn" type="button" data-vist="${VST[1]}">✅ Devis envoyé</button><button class="btn" type="button" data-vist="${VST[2]}">Sans suite</button><button class="btn" type="button" data-viclient>👤 Ajouter à mes clients</button></div>` : ''}
      <button class="btn w" type="button" data-viedit style="margin-top:8px">✏️ Modifier / ajouter des photos</button>
      ${owner ? '<button class="btn w" type="button" data-videl style="margin-top:8px">Supprimer la visite</button>' : ''}</div>`;
    ov.hidden = false;
    if (viPhUnsub) viPhUnsub();
    viPhUnsub = fs.collection('visites/' + id + '/photos').orderBy('cree').onSnapshot((s) => { viPh = s.docs.map((d) => ({ id: d.id, ...d.data() })); const el = $('#vi-ph'); if (el) el.innerHTML = viPh.length ? viPh.map((p) => `<img src="${esc(p.data)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px" data-viphz="${esc(p.id)}">`).join('') : '<small class="mute">Pas de photo.</small>'; }, () => {});
  }
  function viZoom(src) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000;display:flex;align-items:center;justify-content:center'; d.innerHTML = `<img src="${esc(src)}" alt="" style="max-width:100%;max-height:100%">`; d.onclick = () => d.remove(); document.body.appendChild(d); }


  /* =========================================================
     12. Notifications sur le téléphone, même appli fermée
     ========================================================= */
  const VAPID = 'BDVe1JVeSc2aVJaWl-jbdo9BHiGwh2LgNGaL1Eb3Rsl4IYLyt2uq8R-NVeL9QFM7KRl_JKKQccSykoTgnljItsM';
  const sendTok = async (t) => { try { await firebase.app().functions('europe-west1').httpsCallable('pushToken')({ token: t }); try { localStorage.setItem('pushTok', t); } catch (e) {} } catch (e) { toast('Notifications : inscription impossible (' + String(e && (e.code || e.message)).slice(0, 80) + ')'); throw e; } };
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  async function pushInit() {
    const Cap = window.Capacitor, PN = Cap && Cap.Plugins && Cap.Plugins.PushNotifications;
    if (PN && Cap.isNativePlatform && Cap.isNativePlatform()) {
      try {
        let p = await PN.checkPermissions(); if (p.receive !== 'granted') p = await PN.requestPermissions(); if (p.receive !== 'granted') return;
        PN.addListener('registration', (t) => { window.__pushOn = true; sendTok(t.value).then(() => { try { if (localStorage.getItem('pushOk') !== t.value) { localStorage.setItem('pushOk', t.value); toast('🔔 Notifications activées sur ce téléphone'); } } catch (e) {} }); });
        PN.addListener('registrationError', (er) => { toast('Notifications : erreur ' + String((er && (er.error || er.message)) || er).slice(0, 120)); });
        PN.addListener('pushNotificationActionPerformed', (a) => { const l = a && a.notification && a.notification.data && a.notification.data.lien; if (l) location.hash = l; });
        await PN.register();
      } catch (e) { toast('Notifications : ' + String((e && e.message) || e).slice(0, 120)); }
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) { if (isIOS && !standalone) pushBan('ios'); return; }
    if (Notification.permission === 'granted') return webPush();
    if (Notification.permission === 'default') pushBan('ask');
  }
  function pushBan(kind) {
    try { if (localStorage.getItem('pushBanX') > Date.now() - 3 * 864e5) return; } catch (e) {}
    const b = document.createElement('div'); b.id = 'push-ban';
    b.style.cssText = 'position:fixed;left:10px;right:10px;top:10px;z-index:60;background:#0d47a1;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 18px rgba(0,0,0,.3);font:15px system-ui';
    b.innerHTML = kind === 'ios' ? '🔔 Pour recevoir les messages comme sur WhatsApp : appuie sur <b>Partager</b> ⬆️ puis <b>« Sur l\'écran d\'accueil »</b>, et ouvre l\'appli depuis l\'icône.<div style="text-align:right;margin-top:6px"><button type="button" data-pushx class="btn">OK</button></div>'
      : '🔔 Recevoir les tâches et messages sur ce téléphone, même appli fermée ?<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" data-pushx class="btn">Plus tard</button><button type="button" data-pushok class="btn p">Activer</button></div>';
    document.body.appendChild(b);
  }
  async function webPush() {
    try {
      if (!firebase.messaging) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
      const reg = await navigator.serviceWorker.register('firebase-messaging-sw.js');
      const t = await firebase.messaging().getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg });
      if (t) { window.__pushOn = true; sendTok(t); }
    } catch (e) {}
  }
  function hashOpen() {
    const m = location.hash.match(/^#(tache|visite)\/([A-Za-z0-9]+)/); if (m) { hashOpen.p = [m[1], m[2]]; history.replaceState(null, '', '#accueil'); }
    const p = hashOpen.p; if (!p) return;
    if (!fs || !uid) { hashOpen.n = (hashOpen.n || 0) + 1; if (hashOpen.n < 40) setTimeout(hashOpen, 500); return; }
    hashOpen.p = null;
    if (p[0] === 'tache') openTaches(p[1]); else viShow(p[1]);
  }
  window.addEventListener('hashchange', hashOpen);

  /* ---------- démarrage ---------- */
  (async () => {
    try {
      const u = await window.claude.use('user'); owner = await u.isOwner(); uid = await u.id();
      fs = firebase.firestore();
    } catch (e) { return; }
    if (!uid) return;
    if (!owner) fs.doc('membres/' + uid).get().then((d) => { nom = (d.exists && d.data().nom) || ''; }).catch(() => {});
    fs.doc('config/avis').onSnapshot((d) => { avis = (d.exists && d.data().url) || ''; }, () => {});
    rappels();
    if (owner) fs.doc('config/trackdechets').onSnapshot((d) => { tdCfg = d.exists ? d.data() : null; }, () => {});
    hashEq();
    tkWatch(); if (owner) viWatch(); hashOpen(); setTimeout(pushInit, 2500);
    fs.doc('config/charges').onSnapshot((d) => { CH = d.exists && d.data().split ? d.data() : null; }, () => {});
  })();
})();
