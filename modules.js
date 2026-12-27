/* Onglet « Plus » de l'appli AS CLIMVENTIL : clients, matériel, stock, frais, véhicules,
   contrats d'entretien, heures par chantier, documents, messages, congés, devis, statistiques, réglages. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => iso(new Date());
  const fmtD = (s) => { const p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s || ''); };
  const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const days = (d) => Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
  const addM = (d, m) => { const x = new Date(d + 'T12:00'); x.setMonth(x.getMonth() + (+m || 12)); return iso(x); };
  const toast = (m) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };
  const telHref = (t) => { let d = String(t || '').replace(/[^\d+]/g, ''); if (d.startsWith('0')) d = '+33' + d.slice(1); return /^\+?\d{6,15}$/.test(d) ? 'tel:' + d : ''; };
  const waNum = (t) => { let d = String(t || '').replace(/[^\d]/g, ''); if (d.startsWith('0')) d = '33' + d.slice(1); return d.length >= 9 ? d : ''; };
  let db = null, dl = null, owner = false, uid = null, email = '', cfg = {};
  const cache = {}, subs = {};
  const CAMIONS = ['Renault Master', 'Citroën Jumpy', 'Renault Kangoo'];

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .px-menu{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .px-tile{position:relative;display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 6px;min-height:96px;cursor:pointer;color:inherit;font:inherit;box-shadow:0 1px 2px rgba(0,0,0,.06)}
  .px-tile:active{transform:scale(.97)}
  .px-tile b{font:700 15px/1.15 Barlow,sans-serif;overflow-wrap:anywhere}.px-tile small{display:none}
  .px-tile .px-ic{font-size:28px;line-height:1}
  .px-tile .px-badge{position:absolute;top:6px;right:6px;background:var(--hp);color:#fff;border-radius:20px;padding:0 7px;font-size:12px;font-weight:700;line-height:20px;min-width:20px}
  .px-tile .px-badge:empty{display:none}
  .px-gh{display:flex;align-items:center;gap:8px;font:700 20px/1.1 "Barlow Condensed",sans-serif;margin:18px 0 8px}
  .px-n{font:600 13px/20px Barlow,sans-serif;color:var(--mute);background:var(--soft);border-radius:20px;padding:0 8px}
  .px-gr>summary{cursor:pointer;list-style:none}.px-gr>summary::-webkit-details-marker{display:none}.px-gr>summary::after{content:'▾';color:var(--mute);font-size:16px}
  .px-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:10px}
  .px-card>b{display:flex;align-items:center;gap:6px;font:700 19px/1.15 "Barlow Condensed",sans-serif;margin-bottom:4px}
  .px-line{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--line);color:inherit;text-decoration:none;font-size:15px}
  .px-line:first-of-type{border-top:0}.px-line span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.px-line i{font-style:normal;color:var(--mute);font-size:13px;white-space:nowrap}
  button.px-line{width:100%;background:none;border:0;border-top:1px solid var(--line);text-align:left;cursor:pointer;font:inherit;color:inherit;min-height:42px}
  .px-sub{font:700 12px/1 Barlow,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:12px 0 2px}
  .px-sub+.px-line{border-top:0}
  #px-top:empty,#px-home:empty{display:none}#px-home{margin-top:16px}
  @media(max-width:340px){.px-menu{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .px-it{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px}
  .px-it b{display:block;font-size:17px}.px-it small{display:block;color:var(--mute);font-size:14px}
  .px-it .row{margin-top:8px;gap:6px}.px-it .row .btn{min-height:40px;padding:0 12px;font-size:14px;text-decoration:none}
  .px-sum{background:var(--soft);border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:15px}
  .px-sum b{font-size:20px}
  .px-msg{background:light-dark(#fff6e0,#2c2410);border:1px solid light-dark(#f0d28a,#5a4a1c);border-radius:12px;padding:12px 14px;margin-bottom:10px}
  .px-msg small{display:block;color:var(--mute)}
  .px-ck{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}
  .px-ck input{width:24px;height:24px;min-height:0;flex:none;accent-color:var(--ok)}
  .px-ck.ok span{text-decoration:line-through;color:var(--mute)}
  .px-bar{height:10px;border-radius:6px;background:var(--bp);display:block;margin-top:3px}
  .px-l{display:grid;grid-template-columns:1fr 60px 80px 36px;gap:6px;margin-bottom:6px;align-items:center}
  .px-l input{min-height:42px;padding:8px}
  .px-q{display:flex;align-items:center;gap:8px}.px-q b{min-width:42px;text-align:center;font-size:20px}
  /* mode simple pour les salariés */
  body.emp #v-accueil .hero,body.emp #v-accueil .kpi,body.emp #l-recent,body.emp #v-accueil .sec:has(+#l-recent){display:none!important}
  body.emp nav.tabs a[data-t="fluides"],body.emp nav.tabs a[data-t="hotlines"]{display:none!important}
  body.emp nav.tabs{grid-template-columns:repeat(4,minmax(0,1fr))!important}body.emp nav.tabs a{font-size:14px!important}
  .sm-st{font:700 17px/1.3 Barlow,sans-serif;margin:6px 0 4px;color:var(--hp)}.sm-st.ok{color:var(--ok)}
  .sm-big{min-height:64px!important;font-size:19px!important;font-weight:700!important}
  .sm-go{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:4px 0 14px}
  .sm-t{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:92px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:inherit;font:inherit;cursor:pointer;padding:10px 6px;text-align:center}
  .sm-t span{font-size:30px;line-height:1}.sm-t b{font:700 17px/1.15 Barlow,sans-serif}.sm-t.a{background:var(--bp);border-color:var(--bp);color:#fff}
  .sm-t:active{transform:scale(.97)}.sm-t .px-badge{position:absolute;top:6px;right:8px}
  #px-view{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px}#px-view[hidden]{display:none}
  `;
  document.head.appendChild(css);

  /* ---------- onglet Plus (remplace Heures dans la barre, Heures reste dans Plus et via « Pointer ») ---------- */
  const nav = $('nav.tabs');
  if (nav) {
    const h = $('a[data-t="heures"]', nav); if (h) h.style.display = 'none';
    const a = document.createElement('a'); a.href = '#plus'; a.dataset.t = 'plus';
    a.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>Plus';
    nav.appendChild(a);
  }
  const sec = document.createElement('section'); sec.id = 'v-plus'; sec.hidden = true;
  const main = $('main.wrap') || $('main'); if (main) main.appendChild(sec);
  const view = document.createElement('div'); view.id = 'px-view'; view.hidden = true;
  view.innerHTML = '<img alt="Document" style="max-width:100%;max-height:80vh;border-radius:8px"><div class="row" style="margin-top:12px"><button class="btn" type="button" data-pxclose>Fermer</button></div>';
  document.body.appendChild(view);
  view.addEventListener('click', (e) => { if (e.target.closest('[data-pxclose]')) view.hidden = true; });
  const showImg = (src) => { $('img', view).src = src; view.hidden = false; };

  /* ---------- outils fichiers ---------- */
  const readURL = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
  const imgURL = (f, max = 1600, lim = 650000) => new Promise((ok, ko) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { let s = Math.min(1, max / Math.max(im.width, im.height)), q = .8, out; for (let n = 0; n < 6; n++) { const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); if (out.length < lim) break; q = Math.max(.45, q - .1); s *= .85; } URL.revokeObjectURL(u); ok(out); }; im.onerror = (e) => { URL.revokeObjectURL(u); ko(e); }; im.src = u; });
  const toFile = async (f) => { if (f.type === 'application/pdf') { if (f.size > 650000) throw new Error('PDF trop lourd (650 Ko max) : prends plutôt une photo'); return { data: await readURL(f), type: 'application/pdf', nom: f.name || 'document.pdf' }; } return { data: await imgURL(f), type: 'image/jpeg', nom: f.name || 'photo.jpg' }; };
  const blobOf = (u) => { const [h, b] = u.split(','); const bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.slice(5).split(';')[0] }); };
  const safeName = (s) => String(s).replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').slice(0, 70).trim();
  async function openFile(fi, nom) {
    if (!fi || !fi.data) return;
    if (fi.type === 'application/pdf') { if (!owner) return toast('PDF consultable par le gérant'); try { await dl.save({ filename: safeName(nom || fi.nom || 'document') + '.pdf', data: blobOf(fi.data) }); } catch (e) {} }
    else showImg(fi.data);
  }

  /* ---------- clients : suggestions + fiche du client sous chaque champ « client » (gérant) ---------- */
  const clNorm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const clFind = (v) => { const n = clNorm(v); return n ? (cache.clients || []).find((c) => clNorm(c.nom) === n) || null : null; };
  function clFill() {
    const dlc = document.getElementById('clients'); if (!dlc || !owner) return;
    const have = new Set([...dlc.options].map((o) => o.value));
    const add = [...new Set((cache.clients || []).map((c) => String(c.nom || '').trim()).filter((n) => n && !have.has(n)))].sort();
    if (add.length) dlc.insertAdjacentHTML('beforeend', add.map((n) => `<option value="${esc(n)}">`).join(''));
  }
  function clCard(inp, fill) {
    let box = inp.parentElement && inp.parentElement.querySelector('.cl-card'); const c = owner ? clFind(inp.value) : null;
    if (!c) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'cl-card'; box.style.cssText = 'margin-top:6px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-size:.92em;line-height:1.55'; inp.insertAdjacentElement('afterend', box); }
    const tel = String(c.tel || '').replace(/[^\d+]/g, '');
    box.innerHTML = `<b>👤 ${esc(c.nom)}</b>${c.tel ? `<br>📞 <a href="tel:${esc(tel)}">${esc(c.tel)}</a>` : ''}${c.mail ? `<br>✉️ <a href="mailto:${esc(c.mail)}">${esc(c.mail)}</a>` : ''}${c.adresse ? `<br>📍 <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.adresse)}" target="_blank" rel="noopener">${esc(c.adresse)}</a>` : ''}${c.note ? `<br><small class="mute">${esc(c.note)}</small>` : ''}`;
    if (!fill || inp.dataset.k === 'nom') return;
    const scope = inp.closest('form') || inp.closest('.card') || inp.closest('section') || document;
    if (scope.querySelector('[data-k="acces"]')) return; // chantier : l'adresse du chantier peut être différente de celle du client
    const put = (sel, val) => { const el = scope.querySelector(sel); if (el && !el.value && val) { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); } };
    put('[data-k="adresse"]', c.adresse); put('#f-adr', c.adresse); put('[data-k="tel"]', c.tel);
  }
  document.addEventListener('focusin', (e) => { const t = e.target; if (t && t.matches && t.matches('input[list="clients"]')) { clFill(); clCard(t, false); } });
  ['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target; if (t && t.matches && t.matches('input[list="clients"]')) clCard(t, true); }));
  // salariés : toujours proposer les noms de l'équipe (évite les doublons « Abdoul » / « Konan Abdoul »)
  document.addEventListener('focusin', (e) => { const t = e.target; if (!t || !t.matches || !t.matches('input[list="techs"]') || !owner) return; const dlt = document.getElementById('techs'); if (!dlt) return; const have = new Set([...dlt.options].map((o) => o.value)); (cache.rtmembres || []).map((x) => String(x.nom || '').trim()).filter((n) => n && !have.has(n)).forEach((n) => dlt.insertAdjacentHTML('beforeend', `<option value="${esc(n)}">`)); });

  /* ---------- données ---------- */
  function watch(coll, mine) {
    if (subs[coll] || !db) return;
    let q = db.collection(coll);
    if (mine && !owner) q = q.where('auteur', '==', uid);
    subs[coll] = q.limit(800).onSnapshot((s) => { cache[coll] = s.docs.map((d) => ({ id: d.id, ...d.data() })); refresh(); }, () => { cache[coll] = cache[coll] || []; });
  }
  // coordonnées des clients des chantiers : rangées à part (chantiersPriv), lisibles par le gérant seulement
  const CX_PRIV = ['client', 'contact', 'tel', 'partage', 'email', 'fin', 'espace'];
  const list = (c) => {
    const L = cache[c] || []; if (c !== 'chantiers' || !owner || !(cache.chantiersPriv || []).length) return L;
    const pv = {}; cache.chantiersPriv.forEach((x) => { pv[x.id] = x; });
    return L.map((x) => { const q = pv[x.id]; if (!q) return x; const o = { ...x }; CX_PRIV.forEach((k) => { if (q[k] !== undefined) o[k] = q[k]; }); return o; });
  };
  const save = async (coll, id, data) => {
    data.maj = Date.now(); const pv = {};
    if (coll === 'chantiers') CX_PRIV.forEach((k) => { if (k in data) { pv[k] = data[k]; if (id) data[k] = firebase.firestore.FieldValue.delete(); else delete data[k]; } });
    if (id) await db.doc(coll + '/' + id).set(data, { merge: true }); else { data.cree = Date.now(); if (!data.auteur) data.auteur = uid; const r = await db.collection(coll).add(data); id = r.id; }
    if (coll === 'chantiers' && owner && Object.keys(pv).length) await db.doc('chantiersPriv/' + id).set(pv, { merge: true });
    return id;
  };
  const del = (coll, id) => { if (coll === 'chantiers' && owner) db.doc('chantiersPriv/' + id).delete().catch(() => {}); return db.doc(coll + '/' + id).delete(); };

  /* ---------- formulaire générique ---------- */
  function fieldHtml(f, v) {
    const id = 'pxf-' + f.k, lab = `<label for="${id}">${esc(f.l)}</label>`;
    if (f.t === 'select') return `<div class="f">${lab}<select id="${id}" data-k="${f.k}">${f.o.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
    if (f.t === 'area') return `<div class="f">${lab}<textarea id="${id}" data-k="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v || '')}</textarea></div>`;
    if (f.t === 'sig') return `<div class="f">${lab}<canvas id="${id}" data-k="${f.k}" data-sig="${v && String(v).startsWith('data:image/') ? 'old' : ''}" width="600" height="200" style="width:100%;height:150px;background:#fff;border:1.5px solid var(--line);border-radius:10px;touch-action:none"></canvas>${v && String(v).startsWith('data:image/') ? `<small class="mute">Déjà signé : <img src="${esc(v)}" alt="" style="height:40px;vertical-align:middle;background:#fff"> — signe à nouveau pour remplacer.</small>` : ''}<button class="btn" type="button" data-sigx="${id}" style="margin-top:6px">Effacer la signature</button></div>`;
    if (f.t === 'file') return `<div class="f">${lab}<input id="${id}" data-k="${f.k}" type="file" accept="${f.pdf === false ? 'image/*' : 'image/*,application/pdf'}">${v && v.data ? `<small class="mute">Fichier joint : ${esc(v.nom || '')} — choisis-en un autre pour le remplacer</small>` : ''}</div>`;
    const type = { date: 'date', num: 'text', tel: 'tel', mail: 'email' }[f.t] || 'text';
    return `<div class="f">${lab}<input id="${id}" data-k="${f.k}" type="${type}"${f.t === 'num' ? ' inputmode="decimal"' : ''}${f.list ? ` list="${f.list}"` : ''} value="${esc(v ?? (f.def ? f.def() : ''))}" placeholder="${esc(f.ph || '')}"${f.req ? ' required' : ''}></div>`;
  }
  async function readForm(form, fields, old) {
    const d = {};
    for (const f of fields) {
      const el = $(`[data-k="${f.k}"]`, form); if (!el) continue;
      if (f.t === 'sig') { d[f.k] = el.dataset.drawn ? el.toDataURL('image/png') : (el.dataset.sig === 'old' && old ? old[f.k] || '' : ''); continue; }
      if (f.t === 'file') { if (el.files && el.files[0]) d[f.k] = await toFile(el.files[0]); else if (old && old[f.k]) d[f.k] = old[f.k]; }
      else d[f.k] = el.value.trim();
    }
    return d;
  }

  /* ---------- carnets ---------- */
  const P = {};
  const tag = (txt, cls = '') => `<span class="tg ${cls}">${esc(txt)}</span>`;
  const due = (d, label) => { if (!d) return ''; const n = days(d); return n < 0 ? tag(label + ' en retard de ' + -n + ' j', 't-dep') : n <= 30 ? tag(label + ' dans ' + n + ' j', 't-dep') : ''; };

  // 1. Clients
  P.clients = {
    t: 'Clients', ic: '👤', d: 'Coordonnées, historique, équipements installés', own: 1, coll: 'clients',
    fields: [{ k: 'nom', l: 'Nom du client ou de la société', req: 1, list: 'clients' }, { k: 'tel', l: 'Téléphone', t: 'tel' }, { k: 'mail', l: 'E-mail', t: 'mail' }, { k: 'adresse', l: 'Adresse' }, { k: 'note', l: 'Remarques (code, accès, interlocuteur…)', t: 'area' }],
    sort: (a, b) => String(a.nom).localeCompare(String(b.nom)),
    card: (c) => {
      const I = (cache.interventions || []).filter((i) => (i.client || '').toLowerCase() === String(c.nom).toLowerCase()).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const eq = []; I.forEach((i) => (i.fluides || []).forEach((f) => { if (f.equip && !eq.some((x) => x.equip === f.equip)) eq.push({ equip: f.equip, fluide: f.fluide, charge: f.charge, date: i.date }); }));
      return `<b>${esc(c.nom)}</b>${c.adresse ? `<small>${esc(c.adresse)}</small>` : ''}<small>${[c.tel, c.mail].filter(Boolean).map(esc).join(' · ')}</small>
      ${c.note ? `<small>${esc(c.note)}</small>` : ''}
      <details style="margin-top:6px"><summary class="mute" style="cursor:pointer">${I.length} intervention${I.length > 1 ? 's' : ''} · ${eq.length} équipement${eq.length > 1 ? 's' : ''}</summary>
      ${eq.map((e) => { const tq = window.__teq ? window.__teq(e.fluide, e.charge) : null, mo = window.__ctrlMois ? window.__ctrlMois(tq) : null, nx = mo && e.date ? addM(e.date, mo) : ''; return `<small>• ${esc(e.equip)} — ${esc(e.fluide || '')}${e.charge ? ' · ' + esc(e.charge) + ' kg' : ''}${tq != null && num(e.charge) ? ' · ' + esc((Math.round(tq * 100) / 100).toLocaleString('fr-FR')) + ' t éq. CO₂' : ''}${nx ? ' · contrôle d\'étanchéité ' + (days(nx) < 0 ? '<b style="display:inline;font-size:inherit;color:var(--hp)">en retard (' + esc(fmtD(nx)) + ')</b>' : 'avant le ' + esc(fmtD(nx))) : mo === 0 ? ' · pas de contrôle périodique (< 5 t éq. CO₂)' : ''} <button class="lk" type="button" data-eqqrc="${esc(c.nom)}|${esc(e.equip)}">🏷️ Étiquette QR</button></small>`; }).join('')}
      ${I.slice(0, 15).map((i) => `<button class="lk" type="button" data-open="${esc(i.id)}" style="display:block;margin-top:4px">${esc(fmtD(i.date))} — ${esc(i.type || '')}</button>`).join('')}</details>
      <div class="row">${c.adresse ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.adresse)}">Itinéraire</a>` : ''}${telHref(c.tel) ? `<a class="btn" href="${telHref(c.tel)}">Appeler</a>` : ''}<button class="btn" type="button" data-pxedit="${esc(c.id)}">Modifier</button></div>`;
    },
    tools: () => `<button class="btn w" type="button" data-pximport style="margin-bottom:10px">Importer les clients déjà présents dans les fiches</button>`,
  };

  // Chantiers en cours : adresses pour toute l'équipe
  P.chantiers = {
    t: 'Chantiers', ic: '🏗️', d: 'Adresse, accès, travaux à faire et liste de matériel', coll: 'chantiers', addOwnerOnly: 1,
    fields: [{ k: 'nom', l: 'Nom du chantier', req: 1, ph: 'Ex. : Immeuble Épicure, Caviste Chennevières…' }, { k: 'adresse', l: 'Adresse du chantier', req: 1 }, { k: 'acces', l: 'Accès (code, étage, parking, clés…)', t: 'area' }, { k: 'debut', l: 'Début', t: 'date' }, { k: 'fin', l: 'Fin prévue', t: 'date' }, { k: 'statut', l: 'Statut', t: 'select', o: ['À venir', 'En cours', 'En pause', 'Terminé'] }, { k: 'travaux', l: 'Travaux à faire (visible par l\'équipe, sans prix)', t: 'area' }, { k: 'plan', l: 'Plan ou photo de l\'accès (facultatif)', t: 'file', pdf: false }, { k: 'client', l: '🔒 Client (toi seulement)', list: 'clients' }, { k: 'contact', l: '🔒 Contact sur place (toi seulement)' }, { k: 'tel', l: '🔒 Téléphone du contact (toi seulement)', t: 'tel' }],
    sort: (a, b) => ['En cours', 'En pause', 'À venir', 'Terminé'].indexOf(a.statut || 'En cours') - ['En cours', 'En pause', 'À venir', 'Terminé'].indexOf(b.statut || 'En cours') || (b.cree || 0) - (a.cree || 0),
    group: (c) => ({ 'En cours': '▶️ En cours', 'En pause': '⏸️ En pause', 'À venir': '📅 À venir', 'Terminé': '✅ Terminés' })[c.statut || 'En cours'] || 'Autres', fold: ['✅ Terminés'],
    card: (c) => `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><b style="font-size:18px;line-height:1.2">${esc(c.nom)}</b>${tag(c.statut || 'En cours', c.statut === 'Terminé' ? '' : c.statut === 'En pause' ? 't-dep' : 't-ent')}</div>
      <small>📍 ${esc(c.adresse || '')}</small>${c.acces ? `<small>🔑 ${esc(c.acces)}</small>` : ''}${c.debut || c.fin ? `<small>📅 ${c.debut ? 'du ' + esc(fmtD(c.debut)) : ''}${c.fin ? ' au ' + esc(fmtD(c.fin)) : ''}</small>` : ''}${owner && (c.client || c.contact || c.tel) ? `<small>🔒 ${esc([c.client, c.contact, c.tel].filter(Boolean).join(' · '))}</small>` : ''}
      <div class="row">${c.adresse ? `<a class="btn p" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.adresse)}">🧭 Itinéraire</a><a class="btn" target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(c.adresse)}&navigate=yes">Waze</a>` : ''}<button class="btn" type="button" data-otdos="${esc(c.id)}">📁 Dossier</button>${c.plan ? `<button class="btn" type="button" data-pxfile="${esc(c.id)}" data-f="plan">Plan</button>` : ''}${owner && telHref(c.tel) ? `<a class="btn" href="${telHref(c.tel)}">📞 Appeler</a>` : ''}${owner ? `<button class="btn p" type="button" data-fingo="${esc(c.id)}">🏁 Fin de chantier</button><button class="btn" type="button" data-esgo="${esc(c.id)}">📲 Espace client</button>${c.fin ? `<button class="btn" type="button" data-finsend="${esc(c.fin)}">📤 Dossier client</button>` : ''}<button class="btn" type="button" data-pagive="${esc(c.id)}">🤝 Sous-traitant</button><button class="btn" type="button" data-sugo="${esc(c.id)}">📍 Suivi client</button><button class="btn" type="button" data-pxedit="${esc(c.id)}">✏️ Modifier</button>` : ''}</div>`,
  };


  /* ---------- chantiers : démarrer / pause / fini + liste de matériel à remplir ---------- */
  const CX_CU = ['1/4', '3/8', '1/2', '5/8', '3/4', '7/8', '1 1/8'];
  const CX_CAB = ['Câble bus 2 x 0,75 blindé', 'Câble bus 2 x 1,5', 'Câble 3G1,5', 'Câble 3G2,5', 'Câble 3G4', 'Câble 3G6', 'Câble 4G1,5', 'Câble 4G2,5', 'Câble 5G1,5', 'Câble 5G2,5', 'Câble 5G4', 'Câble 5G6', 'Câble 5G10'];
  const CX_CAT = [
    { g: '🟠 Cuivre frigorifique', it: [['1/4', '3/8'], ['1/4', '1/2'], ['3/8', '5/8'], ['1/2', '3/4']].map(([a, b]) => ({ k: 'cd' + (a + b).replace(/\W/g, ''), t: 'Couronne double isolée ' + a + '" - ' + b + '"', u: ['couronne 20 m', 'couronne 50 m'] })).concat(CX_CU.map((d) => ({ k: 'cu' + d.replace(/\W/g, ''), t: 'Cuivre ' + d + '"', u: d === '7/8' || d === '1 1/8' ? ['barre 5 m'] : ['couronne 20 m'] }))).concat(CX_CU.map((d) => ({ k: 'is' + d.replace(/\W/g, ''), t: 'Isolant ' + d + '" (Armaflex)', u: ['longueur 2 m'] }))) },
    { g: '⚡ Câbles bus et alimentation', it: CX_CAB.map((t) => ({ k: 'cb' + t.replace(/\W/g, ''), t, u: ['touret 50 m', 'touret 100 m'] })) },
    { g: '🔌 Protection électrique', it: [['cp20', 'Coupure de proximité 2P 20 A'], ['cp32', 'Coupure de proximité 2P 32 A'], ['cp4p25', 'Coupure de proximité 4P 25 A'], ['cp4p40', 'Coupure de proximité 4P 40 A'], ['dj16', 'Disjoncteur 16 A courbe D'], ['dj20', 'Disjoncteur 20 A courbe D'], ['dj25', 'Disjoncteur 25 A courbe D'], ['dj32', 'Disjoncteur 32 A courbe D'], ['dd25', 'Disjoncteur différentiel 25 A 30 mA'], ['boite', 'Boîte de dérivation étanche']].map(([k, t]) => ({ k, t, u: ['pièce'] })) },
    { g: '💧 Condensats', it: [['prangle', "Pompe de relevage d'angle (type Sauermann Si-30)"], ['prderr', 'Pompe de relevage derrière la clim (type Sauermann Si-10 / Mini)'], ['prbac', 'Pompe de relevage à bac (gainable / cassette)'], ['cristal6', 'Tube cristal 6 mm'], ['pvc16', 'Tube PVC 16 mm'], ['pvc20', 'Tube PVC 20 mm'], ['pvc32', 'Tube PVC 32 mm'], ['siphon', 'Siphon / clapet anti-odeur'], ['racpvc', 'Raccords PVC (coudes, manchons)']].map(([k, t]) => ({ k, t, u: [/Tube/.test(t) ? 'mètre' : 'pièce'] })) },
    { g: '🟦 PVC et accessoires', it: [['pvc40', 'Tube PVC 40 mm'], ['pvc50', 'Tube PVC 50 mm'], ['pvc100', 'Tube PVC 100 mm'], ['cdp16', 'Coude PVC Ø16/20'], ['cdp32', 'Coude PVC Ø32 (87°30)'], ['cdp32b', 'Coude PVC Ø32 (45°)'], ['cdp40', 'Coude PVC Ø40 (87°30)'], ['cdp40b', 'Coude PVC Ø40 (45°)'], ['cdp40c', 'Coude PVC Ø40 (30° / 15°)'], ['cdp50', 'Coude PVC Ø50'], ['cdp100', 'Coude PVC Ø100'], ['tep16', 'Té PVC Ø16/20'], ['tep32', 'Té PVC Ø32'], ['tep40', 'Té PVC Ø40'], ['tep50', 'Té PVC Ø50'], ['tep100', 'Té PVC Ø100'], ['culp40', 'Culotte PVC Ø40 (45°)'], ['culp100', 'Culotte PVC Ø100'], ['mnp16', 'Manchon PVC Ø16/20'], ['mnp32', 'Manchon PVC Ø32'], ['mnp40', 'Manchon PVC Ø40'], ['mnp50', 'Manchon PVC Ø50'], ['mnp100', 'Manchon PVC Ø100'], ['mncl40', 'Manchon coulissant / dilatation Ø40'], ['unp', 'Raccord union à visser PVC'], ['redp3220', 'Réduction PVC 32/20'], ['redp', 'Réduction PVC 40/32'], ['redp5040', 'Réduction PVC 50/40'], ['redp10050', 'Réduction PVC 100/50'], ['bchp16', 'Bouchon PVC Ø16/20'], ['bchp', 'Bouchon PVC Ø32/40'], ['bchp100', 'Bouchon PVC Ø100'], ['tamp', 'Tampon de visite Ø40 / Ø100'], ['clap', 'Clapet anti-retour PVC Ø32/40'], ['tevid', 'Té de vidange / piquage condensats'], ['clp16', 'Collier de fixation PVC Ø16/20'], ['clp32', 'Collier de fixation PVC Ø32'], ['clp40', 'Collier de fixation PVC Ø40'], ['clp50', 'Collier de fixation PVC Ø50 / Ø100'], ['embc', 'Embout / raccord tube cristal → PVC'], ['jtlv', 'Joint à lèvre / manchette caoutchouc'], ['sipsec', 'Siphon sec à membrane (type HL)'], ['colle', 'Colle PVC (pot)'], ['decap', 'Décapant PVC'], ['tefl', 'Téflon / pâte d\'étanchéité']].map(([k, t]) => ({ k, t, u: [/Tube/.test(t) ? 'mètre' : 'pièce'] })) },
    { g: '🔩 Supportage', it: [['mupro', 'Barre Müpro (rail) 2 m'], ['tige8', 'Tige filetée M8 (1 m)'], ['tige10', 'Tige filetée M10 (1 m)'], ['collier', 'Colliers isophoniques'], ['chaise', 'Chaise murale groupe extérieur'], ['rubber', 'Rubber foot / support au sol'], ['plots', 'Plots anti-vibratiles (jeu de 4)'], ['console', 'Console / équerre']].map(([k, t]) => ({ k, t, u: ['pièce'] })) },
    { g: '🪛 Fixations', it: [['molly', 'Chevilles placo (Molly)'], ['chev6', 'Chevilles béton 6 mm'], ['chev8', 'Chevilles béton 8 mm'], ['frapper', 'Chevilles à frapper'], ['vis', 'Vis (boîte)'], ['scell', 'Scellement chimique (cartouche)'], ['rilsan', 'Colliers Rilsan (sachet)']].map(([k, t]) => ({ k, t, u: [/boîte|sachet|cartouche/.test(t) ? 'unité' : 'boîte de 100'] })) },
    { g: '📦 Goulotte et finition', it: [['g6045', 'Goulotte 60 x 45 (2 m)'], ['g8060', 'Goulotte 80 x 60 (2 m)'], ['g11075', 'Goulotte 110 x 75 (2 m)'], ['gacc', 'Accessoires goulotte (angles, coudes, embouts)'], ['manch', 'Manchon / fourreau de traversée'], ['mousse', 'Mousse expansive'], ['mastic', 'Mastic / silicone'], ['scotch', 'Scotch PVC / adhésif isolant']].map(([k, t]) => ({ k, t, u: ['pièce'] })) },
    { g: '🧪 Fluide et consommables', it: [['r32', 'Bouteille R32'], ['r410', 'Bouteille R410A'], ['azote', 'Bouteille azote'], ['brasure', 'Baguettes de brasure'], ['dudgeon', 'Écrous flare (dudgeon)']].map(([k, t]) => ({ k, t, u: ['pièce'] })) },
  ];
  const cxUnits = (it) => it.u.map((u, i) => ({ u, key: it.k + (it.u.length > 1 ? '_' + i : '') }));
  const cxOpen = new Set();
  function cxCount(c) { const m = c.mat || {}; return Object.keys(m).filter((k) => num(m[k]) > 0).length + (c.matNote ? 1 : 0); }
  function cxText(c) {
    const m = c.mat || {}, L = [];
    CX_CAT.forEach((g) => g.it.forEach((it) => cxUnits(it).forEach(({ u, key }) => { if (num(m[key]) > 0) L.push('- ' + it.t + ' : ' + m[key] + ' × ' + u); })));
    return 'Matériel pour le chantier ' + c.nom + (c.adresse ? ' (' + c.adresse + ')' : '') + '\n\n' + (L.join('\n') || '(rien)') + (c.matNote ? '\n\nAutre : ' + c.matNote : '');
  }
  function cxExtra(c) {
    const st = c.statut || 'En cours', m = c.mat || {}, n = cxCount(c);
    const btn = (s, ic, lb, cls) => `<button class="btn${cls ? ' ' + cls : ''}" type="button" data-cxst="${esc(c.id)}" data-s="${s}"${st === s ? ' disabled' : ''}>${ic} ${lb}</button>`;
    const log = c.statutT ? `<small class="mute">${esc(st)} depuis le ${esc(new Date(c.statutT).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}${c.statutPar ? ' · ' + esc(c.statutPar) : ''}</small>` : '';
    return `${c.travaux ? `<details style="margin-top:6px"><summary style="cursor:pointer"><b>🛠️ Travaux à faire</b></summary><div style="white-space:pre-wrap;font-size:14px;margin-top:4px">${esc(c.travaux)}</div></details>` : ''}
      ${owner ? `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${btn('En cours', '▶️', st === 'En pause' ? 'Reprendre' : 'Démarrer', 'p')}${btn('En pause', '⏸️', 'Pause')}${btn('Terminé', '✅', 'Chantier fini')}</div>${log}` : ''}
      <details data-cxd="${esc(c.id)}"${cxOpen.has(c.id) ? ' open' : ''} style="margin-top:8px;border:1px solid var(--line);border-radius:10px;padding:6px 10px"><summary style="cursor:pointer"><b>🧾 Liste de matériel</b> ${n ? `<span class="px-badge" style="position:static">${n}</span>` : '<small class="mute">à remplir</small>'}</summary>
      <p class="mute" style="font-size:13px;margin:6px 0">Mets seulement les quantités. Elles s'enregistrent toutes seules.${c.matPar ? ' Dernière modif : ' + esc(c.matPar) + '.' : ''}</p>
      ${CX_CAT.map((g) => `<div style="margin:10px 0 4px;font-weight:700">${g.g}</div>` + g.it.map((it) => `<div style="display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--line)"><span style="flex:1;font-size:14px">${esc(it.t)}</span>${cxUnits(it).map(({ u, key }) => `<label style="display:flex;flex-direction:column;align-items:center;font-size:11px;color:var(--mute)"><input type="number" min="0" step="1" inputmode="numeric" data-cxq="${esc(c.id)}" data-k="${esc(key)}" value="${num(m[key]) > 0 ? esc(m[key]) : ''}" placeholder="0" style="width:58px;text-align:center;padding:6px 4px">${esc(u)}</label>`).join('')}</div>`).join('')).join('')}
      <div class="f" style="margin-top:10px"><label for="cx-o-${esc(c.id)}">Autre matériel (un par ligne)</label><textarea id="cx-o-${esc(c.id)}" data-cxo="${esc(c.id)}" rows="3" placeholder="Ex. 2 supports de groupe sur toiture…">${esc(c.matNote || '')}</textarea></div>
      ${owner ? `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn p" type="button" data-cxpdf="${esc(c.id)}">📄 PDF avec logo</button><button class="btn" type="button" data-cxsend="${esc(c.id)}">📤 Envoyer en texte</button><button class="btn" type="button" data-cxclear="${esc(c.id)}">Vider la liste</button></div>` : ''}
      </details>`;
  }
  { const base = P.chantiers.card; P.chantiers.card = (c) => base(c) + cxExtra(c); }
  // accueil : les chantiers à venir, pour que toute l'équipe sache ce qui arrive
  const cxSeen = () => { try { return JSON.parse(localStorage.getItem('cxSeen') || '[]'); } catch (e) { return []; } };
  function cxHome() {
    const all = list('chantiers'), ec = all.filter((c) => ['En cours', 'En pause'].includes(c.statut || 'En cours')), av = all.filter((c) => c.statut === 'À venir').sort((a, b) => (b.cree || 0) - (a.cree || 0));
    if (!ec.length && !av.length) return '';
    const vu = cxSeen(), nv = av.filter((c) => !vu.includes(c.id)).length;
    const ville = (a) => { const m = String(a || '').match(/\d{5}\s*(.+)$/); return m ? m[1] : ''; };
    const line = (c, ic) => `<button class="px-line" type="button" data-pxgo="chantiers" data-cxseen><span>${ic} ${esc(c.nom)}</span>${ville(c.adresse) && !String(c.nom).toLowerCase().includes(ville(c.adresse).toLowerCase()) ? `<i>${esc(ville(c.adresse))}</i>` : ''}</button>`;
    return `<div class="px-card"${nv ? ' style="border-color:#ff9800;border-width:2px"' : ''}><b>🏗️ Chantiers${nv ? ` <span class="px-badge" style="position:static;background:#ff9800;color:#fff;border-radius:20px;padding:0 8px;font:700 13px/22px Barlow,sans-serif">${nv} nouveau${nv > 1 ? 'x' : ''}</span>` : ''}</b>
      ${ec.length ? `<div class="px-sub">En cours</div>${ec.slice(0, 4).map((c) => line(c, c.statut === 'En pause' ? '⏸️' : '▶️')).join('')}` : ''}
      ${av.length ? `<div class="px-sub">À venir · ${av.length}</div>${av.slice(0, owner ? 5 : 3).map((c) => line(c, vu.includes(c.id) ? '📅' : '🆕')).join('')}${av.length > (owner ? 5 : 3) ? `<small class="mute">+ ${av.length - (owner ? 5 : 3)} autre${av.length - (owner ? 5 : 3) > 1 ? 's' : ''}</small>` : ''}` : ''}
      <button class="btn p w" type="button" data-pxgo="chantiers" data-cxseen style="margin-top:10px">Voir les chantiers</button></div>`;
  }

  document.addEventListener('click', (e) => { if (!e.target.closest('[data-cxseen]')) return; try { localStorage.setItem('cxSeen', JSON.stringify(list('chantiers').map((c) => c.id))); } catch (er) {} });
  document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.dataset && d.dataset.cxd) { if (d.open) cxOpen.add(d.dataset.cxd); else cxOpen.delete(d.dataset.cxd); } }, true);
  const cxMe = () => { try { const m = (cache.rtmembres || []).find((x) => x.uid === uid); return (m && m.nom) || (owner ? 'le patron' : email) || ''; } catch (e) { return ''; } };
  document.addEventListener('change', (e) => {
    const t = e.target, f = arFs(); if (!f) return;
    if (t.dataset && t.dataset.cxq) { const v = Math.max(0, Math.round(num(t.value))); f.doc('chantiers/' + t.dataset.cxq).update({ ['mat.' + t.dataset.k]: v, matMaj: Date.now(), matPar: cxMe() }).catch(() => toast('Quantité non enregistrée')); return; }
    if (t.dataset && t.dataset.cxo) { f.doc('chantiers/' + t.dataset.cxo).update({ matNote: t.value.trim().slice(0, 2000), matMaj: Date.now(), matPar: cxMe() }).then(() => toast('Enregistré')).catch(() => toast('Non enregistré')); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-cxst],[data-cxsend],[data-cxclear],[data-cxpdf]'); if (!t) return;
    const f = arFs(); if (!f) return;
    if (t.dataset.cxst) {
      const c = list('chantiers').find((x) => x.id === t.dataset.cxst); if (!c || !owner) return; const s = t.dataset.s;
      if (s === 'Terminé' && !t.dataset.arm) { t.dataset.arm = 1; t.textContent = '✅ Appuie encore pour confirmer'; return; }
      try {
        await f.doc('chantiers/' + c.id).update({ statut: s, statutT: Date.now(), statutPar: cxMe() });
        toast(s === 'En cours' ? 'Chantier démarré' : s === 'En pause' ? 'Chantier en pause' : 'Chantier terminé');
        if (s === 'Terminé' && owner && window.__finOpen) setTimeout(() => window.__finOpen(Object.assign({}, c, { statut: 'Terminé' })), 400);
        if (!owner && window.__nfPush) window.__nfPush('owner', (s === 'En cours' ? '▶️ ' : s === 'En pause' ? '⏸️ ' : '✅ ') + cxMe() + (s === 'En cours' ? ' a démarré' : s === 'En pause' ? ' a mis en pause' : ' a terminé') + ' le chantier ' + c.nom, '#plus/chantiers');
      } catch (er) { toast('Impossible de changer le statut'); }
      return;
    }
    const c = list('chantiers').find((x) => x.id === (t.dataset.cxsend || t.dataset.cxclear || t.dataset.cxpdf)); if (!c || !owner) return;
    if (t.dataset.cxpdf) { try { await cxPdf(c); } catch (er) { toast('PDF impossible : ' + ((er && er.message) || 'erreur')); } return; }
    if (t.dataset.cxclear) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; } await f.doc('chantiers/' + c.id).update({ mat: {}, matNote: '', matMaj: Date.now(), matPar: cxMe() }).catch(() => {}); toast('Liste vidée'); return; }
    const txt = cxText(c);
    try { if (navigator.share) { await navigator.share({ title: 'Matériel ' + c.nom, text: txt }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
    location.href = 'mailto:?subject=' + encodeURIComponent('Commande matériel – ' + c.nom) + '&body=' + encodeURIComponent(txt);
  });

  // 3. Matériel à charger
  P.materiel = {
    t: 'Matériel à charger', ic: '🧰', d: 'Liste à cocher avant de partir sur un chantier', coll: 'materiel',
    fields: [{ k: 'chantier', l: 'Chantier / client', req: 1, list: 'clients' }, { k: 'date', l: 'Date', t: 'date', def: today }, { k: 'liste', l: 'Matériel (un article par ligne)', t: 'area', ph: 'Liaison 1/4 - 3/8 x 15 m\nSupports muraux\nGoulotte 60x45\nR32 bouteille…' }],
    prep: (d, old) => { const prev = (old && old.items) || []; d.items = String(d.liste || '').split('\n').map((s) => s.trim()).filter(Boolean).map((t) => ({ t, ok: !!(prev.find((p) => p.t === t) || {}).ok })); return d; },
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    card: (m) => { const it = m.items || [], ok = it.filter((x) => x.ok).length; return `${tag(ok + ' / ' + it.length + ' chargé' + (ok > 1 ? 's' : ''), ok === it.length && it.length ? 't-ent' : '')}<b>${esc(m.chantier)}</b><small>${esc(fmtD(m.date))}</small>
      <div>${it.map((x, k) => `<label class="px-ck${x.ok ? ' ok' : ''}"><input type="checkbox" data-pxck="${esc(m.id)}" data-i="${k}"${x.ok ? ' checked' : ''}><span>${esc(x.t)}</span></label>`).join('')}</div>
      <div class="row">${owner ? `<button class="btn p" type="button" data-mlpdf="${esc(m.id)}">📄 PDF avec logo</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(m.id)}">Modifier</button></div>`; },
  };

  // 4. Stock camions
  P.stock = {
    t: 'Stock des camions', ic: '📦', d: 'Quantités par camion, alerte quand il faut racheter', coll: 'stock',
    fields: [{ k: 'article', l: 'Article', req: 1, ph: 'Ex. : Raccord 3/8, Liaison 1/4-3/8…' }, { k: 'camion', l: 'Camion / lieu', t: 'select', o: [...CAMIONS, 'Dépôt'] }, { k: 'qte', l: 'Quantité', t: 'num', def: () => '0' }, { k: 'mini', l: 'Seuil d\'alerte (racheter en dessous de)', t: 'num', def: () => '1' }, { k: 'unite', l: 'Unité', ph: 'pièces, m, kg…' }],
    sort: (a, b) => String(a.camion).localeCompare(String(b.camion)) || String(a.article).localeCompare(String(b.article)),
    card: (s) => { const low = num(s.qte) <= num(s.mini); return `${low ? tag('À racheter', 't-dep') : tag(s.camion || '')}<b>${esc(s.article)}</b><small>${esc(s.camion || '')}${s.unite ? ' · ' + esc(s.unite) : ''} · alerte sous ${esc(s.mini || 0)}</small>
      <div class="row px-q"><button class="btn" type="button" data-pxqty="${esc(s.id)}" data-d="-1">−</button><b>${esc(s.qte || 0)}</b><button class="btn" type="button" data-pxqty="${esc(s.id)}" data-d="1">+</button><button class="btn" type="button" data-pxedit="${esc(s.id)}" style="margin-left:auto">Modifier</button></div>`; },
    head: (L) => { const low = L.filter((s) => num(s.qte) <= num(s.mini)); return low.length ? `<div class="px-sum"><b>${low.length}</b> article${low.length > 1 ? 's' : ''} à racheter : ${low.map((s) => esc(s.article) + ' (' + esc(s.camion || '') + ')').join(', ')}<button class="btn w" type="button" data-pxcopylow style="margin-top:8px">Copier la liste de courses</button></div>` : ''; },
  };

  // 5. Notes de frais
  const FR = ['Parking', 'Péage', 'Carburant', 'Repas', 'Matériel', 'Autre'];
  P.frais = {
    t: 'Notes de frais', ic: '🧾', d: 'Photo du ticket, classée par chantier, récap du mois', coll: 'frais', mine: 1,
    fields: [{ k: 'date', l: 'Date', t: 'date', def: today }, { k: 'type', l: 'Type', t: 'select', o: FR }, { k: 'montant', l: 'Montant TTC (€)', t: 'num', req: 1 }, { k: 'chantier', l: 'Chantier / client', list: 'clients' }, { k: 'ticket', l: 'Photo du ticket', t: 'file' }, { k: 'note', l: 'Note' }],
    prep: (d) => { d.qui = email; return d; },
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    filter: 'month',
    card: (f) => `${tag(f.type || '')}<b>${eur(num(f.montant))} — ${esc(f.chantier || 'sans chantier')}</b><small>${esc(fmtD(f.date))}${owner && f.qui ? ' · ' + esc(f.qui) : ''}${f.note ? ' · ' + esc(f.note) : ''}</small>
      <div class="row">${f.ticket ? `<button class="btn" type="button" data-pxfile="${esc(f.id)}" data-f="ticket">Voir le ticket</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(f.id)}">Modifier</button></div>`,
    head: (L) => { const by = {}; L.forEach((f) => (by[f.type] = (by[f.type] || 0) + num(f.montant))); const tot = L.reduce((s, f) => s + num(f.montant), 0);
      return `<div class="px-sum">Total du mois : <b>${eur(tot)}</b><br>${Object.keys(by).map((k) => esc(k) + ' ' + eur(by[k])).join(' · ') || 'Aucune dépense'}${owner ? '<button class="btn w" type="button" data-pxcopyfrais style="margin-top:8px">Copier le récap pour le comptable</button>' : ''}</div>`; },
  };

  // 6. Véhicules
  P.vehicules = {
    t: 'Camions', ic: '🚐', d: 'Kilométrage, révision, contrôle technique, assurance', own: 1, coll: 'vehicules',
    fields: [{ k: 'nom', l: 'Camion', t: 'select', o: [...CAMIONS, 'Autre'] }, { k: 'immat', l: 'Immatriculation' }, { k: 'km', l: 'Kilométrage', t: 'num' }, { k: 'revision', l: 'Prochaine révision / entretien', t: 'date' }, { k: 'ct', l: 'Prochain contrôle technique', t: 'date' }, { k: 'assurance', l: 'Échéance assurance', t: 'date' }, { k: 'leasing', l: 'Fin du leasing', t: 'date' }, { k: 'carte', l: 'Carte grise / contrat (photo ou PDF)', t: 'file' }, { k: 'note', l: 'Remarques', t: 'area' }],
    sort: (a, b) => String(a.nom).localeCompare(String(b.nom)),
    card: (v) => `${due(v.revision, 'Révision')}${due(v.ct, 'CT')}${due(v.assurance, 'Assurance')}<b>${esc(v.nom)}${v.immat ? ' · ' + esc(v.immat) : ''}</b><small>${v.km ? esc(Number(num(v.km)).toLocaleString('fr-FR')) + ' km · ' : ''}révision ${esc(fmtD(v.revision) || '—')} · CT ${esc(fmtD(v.ct) || '—')} · assurance ${esc(fmtD(v.assurance) || '—')}${v.leasing ? ' · fin leasing ' + esc(fmtD(v.leasing)) : ''}</small>
      <div class="row">${v.carte ? `<button class="btn" type="button" data-pxfile="${esc(v.id)}" data-f="carte">Document</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(v.id)}">Modifier</button></div>`,
    alerts: (L) => L.flatMap((v) => [['revision', 'Révision'], ['ct', 'Contrôle technique'], ['assurance', 'Assurance']].filter(([k]) => v[k] && days(v[k]) <= 30).map(([k, l]) => ({ d: v[k], t: l + ' — ' + v.nom, p: 'vehicules' }))),
  };

  // 7. Contrats d'entretien
  P.contrats = {
    t: 'Contrats d\'entretien', ic: '📋', d: 'Visites à prévoir, planification en un appui', own: 1, coll: 'contrats',
    fields: [{ k: 'client', l: 'Client', req: 1, list: 'clients' }, { k: 'adresse', l: 'Adresse' }, { k: 'tel', l: 'Téléphone', t: 'tel' }, { k: 'equip', l: 'Équipements sous contrat', t: 'area' }, { k: 'freq', l: 'Fréquence des visites', t: 'select', o: ['12 mois', '6 mois', '3 mois'] }, { k: 'derniere', l: 'Dernière visite', t: 'date' }, { k: 'montant', l: 'Montant annuel HT (€)', t: 'num' }, { k: 'debut', l: 'Début du contrat', t: 'date' }, { k: 'statut', l: 'Statut du contrat', t: 'select', o: ['Signé', 'En attente de signature'] }],
    att: (c) => c.statut === 'En attente de signature',
    next: (c) => { const f = parseInt(c.freq) || 12; if (c.derniere) return addM(c.derniere, f); if (!c.debut) return ''; let d = addM(c.debut, f), g = 0; while (days(d) < -30 && g++ < 200) d = addM(d, f); return d; },
    sort: (a, b) => (P.contrats.att(a) - P.contrats.att(b)) || String(P.contrats.next(a) || '9').localeCompare(String(P.contrats.next(b) || '9')),
    card: (c) => { const n = P.contrats.next(c); return `${P.contrats.att(c) ? tag('En attente de signature', 't-ent') : n ? (days(n) <= 30 ? tag(days(n) < 0 ? 'Visite en retard' : 'Visite dans ' + days(n) + ' j', 't-dep') : tag('Prochaine visite ' + fmtD(n), 't-ent')) : tag('Date de dernière visite à saisir', 't-dep')}<b>${esc(c.client)}</b><small>${esc(c.adresse || '')}</small><small>${esc(c.freq || '')}${c.montant ? ' · ' + eur(num(c.montant)) + ' HT / an' : ''}</small>${c.equip ? `<small>${esc(c.equip)}</small>` : ''}
      <div class="row"><button class="btn p" type="button" data-pxplan="${esc(c.id)}">Planifier la visite</button><button class="btn" type="button" data-pxvisite="${esc(c.id)}">Visite faite aujourd'hui</button><button class="btn" type="button" data-pxedit="${esc(c.id)}">Modifier</button></div>`; },
    head: (L) => { const S = L.filter((c) => !P.contrats.att(c)), A = L.filter((c) => P.contrats.att(c)), tot = S.reduce((s, c) => s + num(c.montant), 0), ta = A.reduce((s, c) => s + num(c.montant), 0); return L.length ? `<div class="px-sum"><b>${S.length}</b> contrat${S.length > 1 ? 's' : ''} signé${S.length > 1 ? 's' : ''} · <b>${eur(tot)}</b> HT par an${A.length ? `<br><small>${A.length} en attente de signature · ${eur(ta)} HT par an</small>` : ''}</div>` : ''; },
    alerts: (L) => L.filter((c) => !P.contrats.att(c) && P.contrats.next(c) && days(P.contrats.next(c)) <= 30).map((c) => ({ d: P.contrats.next(c), t: 'Visite d\'entretien — ' + c.client, p: 'contrats' })),
  };

  // 9. Documents de l'entreprise
  P.documents = {
    t: 'Documents', ic: '📁', d: 'Attestations, habilitations, notices, schémas', coll: 'documents',
    fields: [{ k: 'titre', l: 'Titre', req: 1 }, { k: 'cat', l: 'Catégorie', t: 'select', o: ['Attestation / certificat', 'Habilitation / CACES', 'Notice', 'Schéma', 'Procédure', 'Autre'] }, { k: 'fichier', l: 'Fichier (photo ou PDF — les salariés ne voient que les photos)', t: 'file' }, { k: 'fin', l: 'Fin de validité (facultatif)', t: 'date' }],
    addOwnerOnly: 1,
    sort: (a, b) => String(a.cat).localeCompare(String(b.cat)) || String(a.titre).localeCompare(String(b.titre)),
    card: (d) => `${tag(d.cat || '')}${due(d.fin, 'Fin de validité')}<b>${esc(d.titre)}</b>${d.fin ? `<small>Valable jusqu'au ${esc(fmtD(d.fin))}</small>` : ''}<div class="row">${d.fichier ? `<button class="btn p" type="button" data-pxfile="${esc(d.id)}" data-f="fichier">Ouvrir</button>` : ''}${owner ? `<button class="btn" type="button" data-pxedit="${esc(d.id)}">Modifier</button>` : ''}</div>`,
    alerts: (L) => L.filter((d) => d.fin && days(d.fin) <= 30).map((d) => ({ d: d.fin, t: 'Fin de validité — ' + d.titre, p: 'documents' })),
  };

  // 10. Messages
  P.messages = {
    t: 'Messages à l\'équipe', ic: '📣', d: 'Consignes affichées à l\'ouverture de l\'appli', coll: 'messages', addOwnerOnly: 1,
    fields: [{ k: 'texte', l: 'Message', t: 'area', req: 1, ph: 'Ex. : demain RDV 7 h au dépôt, prévoir les EPI' }, { k: 'jusqua', l: 'Afficher jusqu\'au', t: 'date', def: () => iso(new Date(Date.now() + 7 * 864e5)) }],
    sort: (a, b) => (b.cree || 0) - (a.cree || 0),
    card: (m) => `${tag(m.jusqua && m.jusqua < today() ? 'Expiré' : 'Affiché jusqu\'au ' + fmtD(m.jusqua), m.jusqua && m.jusqua < today() ? '' : 't-ent')}<b style="font-weight:600">${esc(m.texte)}</b><small>${new Date(m.cree || Date.now()).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>${owner ? `<div class="row"><button class="btn" type="button" data-pxedit="${esc(m.id)}">Modifier</button></div>` : ''}`,
  };

  // 11. Congés
  P.conges = {
    t: 'Congés et absences', ic: '🌴', d: owner ? 'Demandes de tes salariés à valider' : 'Demander un congé au gérant', coll: 'conges', mine: 1,
    fields: [{ k: 'type', l: 'Type', t: 'select', o: ['Congés payés', 'RTT / récupération', 'Sans solde', 'Absence (rendez-vous, autre)'] }, { k: 'du', l: 'Du', t: 'date', req: 1 }, { k: 'au', l: 'Au (inclus)', t: 'date', req: 1 }, { k: 'motif', l: 'Commentaire', t: 'area' }],
    prep: (d, old) => { if (!old) { d.statut = 'Demandé'; d.qui = email; } return d; },
    sort: (a, b) => String(b.du).localeCompare(String(a.du)),
    card: (c) => `${tag(c.statut || 'Demandé', c.statut === 'Accepté' ? 't-ent' : c.statut === 'Refusé' ? 't-dep' : '')}<b>${esc(c.type)} — du ${esc(fmtD(c.du))} au ${esc(fmtD(c.au))}</b><small>${owner ? esc(c.qui || '') : ''}${c.motif ? ' · ' + esc(c.motif) : ''}</small>
      ${owner && c.statut === 'Demandé' ? `<div class="row"><button class="btn p" type="button" data-pxcg="${esc(c.id)}" data-s="Accepté">Accepter</button><button class="btn r" type="button" data-pxcg="${esc(c.id)}" data-s="Refusé">Refuser</button></div>` : ''}
      ${!owner && c.statut === 'Demandé' ? `<div class="row"><button class="btn r" type="button" data-pxdel="${esc(c.id)}">Annuler la demande</button></div>` : ''}`,
    alerts: (L) => owner ? L.filter((c) => c.statut === 'Demandé').map((c) => ({ d: c.du, t: 'Congé à valider — ' + (c.qui || ''), p: 'conges' })) : [],
    noEdit: 1,
  };

  // 12. Devis rapide
  P.devis = { t: 'Devis rapide', ic: '💶', d: 'Devis sur place dans ta trame, en PDF', own: 1, coll: 'devis', custom: 1 };
  // 8. Heures par chantier, 13. Statistiques, réglages, pointage
  P.heurech = { t: 'Rentabilité des chantiers', ic: '💰', d: 'Coût réel des heures, matériel acheté, prix vendu : bénéfice net', own: 1, custom: 1 };
  // PV d'essais : épreuve azote + tirage au vide, signé sur place
  const pvOk = ['Conforme', 'Non conforme'];
  P.pv = {
    t: "PV d'essais", ic: '🧪', d: 'Épreuve azote et tirage au vide, signés sur place', coll: 'pv', mine: 1,
    fields: [{ k: 'date', l: 'Date', t: 'date', def: today }, { k: 'client', l: 'Client', req: 1, list: 'clients' }, { k: 'adresse', l: 'Adresse du chantier' },
      { k: 'install', l: 'Installation (marque, modèles, n° de série)', t: 'area' }, { k: 'fluide', l: 'Fluide', t: 'select', o: ['R32', 'R410A', 'R454B', 'R407C', 'R134a', 'R290', 'Autre'] },
      { k: 'az_p', l: "Épreuve azote — pression d'épreuve (bar)", t: 'num' }, { k: 'az_d', l: 'Durée de maintien (h)', t: 'num' },
      { k: 'az_p1', l: 'Pression au début (bar)', t: 'num' }, { k: 'az_p2', l: 'Pression à la fin (bar)', t: 'num' },
      { k: 'az_t1', l: 'Température au début (°C)', t: 'num' }, { k: 'az_t2', l: 'Température à la fin (°C)', t: 'num' },
      { k: 'az_r', l: 'Résultat épreuve azote', t: 'select', o: pvOk },
      { k: 'v_d', l: 'Tirage au vide — durée (min)', t: 'num' }, { k: 'v_v', l: 'Vide atteint (microns)', t: 'num' },
      { k: 'v_m', l: 'Temps de maintien (min)', t: 'num' }, { k: 'v_r', l: 'Vide après maintien (microns)', t: 'num' },
      { k: 'v_res', l: 'Résultat tirage au vide', t: 'select', o: pvOk },
      { k: 'ch_u', l: 'Charge usine (kg)', t: 'num' }, { k: 'ch_a', l: 'Charge complémentaire ajoutée (kg)', t: 'num' },
      { k: 'obs', l: 'Observations', t: 'area' }, { k: 'tech', l: 'Technicien' }, { k: 'sig_t', l: 'Signature du technicien', t: 'sig' },
      { k: 'cl_nom', l: 'Nom du représentant du client' }, { k: 'sig_c', l: 'Signature du client', t: 'sig' }],
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    card: (x) => `${tag(x.az_r === 'Non conforme' || x.v_res === 'Non conforme' ? 'Non conforme' : 'Conforme', x.az_r === 'Non conforme' || x.v_res === 'Non conforme' ? 't-dep' : 't-ent')}<b>${esc(x.client)}</b><small>${esc(fmtD(x.date))}${x.adresse ? ' · ' + esc(x.adresse) : ''}</small><small>Azote ${esc(x.az_p || '?')} bar / ${esc(x.az_d || '?')} h · Vide ${esc(x.v_v || '?')} µ${x.tech ? ' · ' + esc(x.tech) : ''}${x.sig_c ? ' · signé ✔' : ''}</small>
      <div class="row">${owner ? `<button class="btn p" type="button" data-pvpdf="${esc(x.id)}">PDF</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(x.id)}">Modifier</button></div>`,
  };
  P.assistant = { t: 'Assistant Claude', ic: '🤖', d: 'Panne, code erreur, liaisons frigo, réglementation : pose ta question', ot: 'ai' };
  // Attachements : travaux supplémentaires signés par le donneur d'ordre
  P.attach = {
    t: 'Attachements', ic: '✍️', d: "Travaux en plus signés par le donneur d'ordre sur place", coll: 'attach', mine: 1, own: 1,
    fields: [{ k: 'date', l: 'Date', t: 'date', def: today }, { k: 'chantier', l: 'Chantier', req: 1, list: 'clients' }, { k: 'do', l: "Donneur d'ordre (société)" },
      { k: 'travaux', l: 'Travaux supplémentaires réalisés', t: 'area', req: 1 }, { k: 'heures', l: 'Heures passées', t: 'num' }, { k: 'nb', l: 'Nombre de techniciens', t: 'num' },
      { k: 'mat', l: 'Matériel fourni', t: 'area' }, { k: 'photo', l: 'Photo', t: 'file', pdf: false },
      { k: 'tech', l: 'Technicien' }, { k: 'sig_nom', l: "Nom et fonction du signataire (chef de chantier…)" }, { k: 'sig_c', l: "Signature du donneur d'ordre", t: 'sig' }],
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    card: (x) => `${tag(x.sig_c ? 'Signé' : 'Non signé', x.sig_c ? 't-ent' : 't-dep')}<b>${esc(x.chantier)}</b><small>${esc(fmtD(x.date))}${x.do ? ' · ' + esc(x.do) : ''}${x.heures ? ' · ' + esc(x.heures) + ' h' : ''}${x.nb ? ' × ' + esc(x.nb) + ' tech.' : ''}</small><small>${esc(String(x.travaux || '').slice(0, 140))}</small>
      <div class="row">${owner ? `<button class="btn p" type="button" data-fpdf="attach|${esc(x.id)}">PDF</button>` : ''}${x.photo ? `<button class="btn" type="button" data-pxfile="${esc(x.id)}" data-f="photo">Photo</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(x.id)}">Modifier</button></div>`,
  };
  // Réserves de fin de chantier et PV de levée
  P.reserves = {
    t: 'Réserves', ic: '📝', d: 'Réserves de fin de chantier et PV de levée signé', coll: 'reserves', mine: 1,
    fields: [{ k: 'date', l: 'Date', t: 'date', def: today }, { k: 'chantier', l: 'Chantier', req: 1, list: 'clients' }, { k: 'client', l: 'Client / maître d\'ouvrage' },
      { k: 'liste', l: 'Réserves (une par ligne)', t: 'area', ph: 'Goulotte salon à reprendre\nÉtiquetage des unités\n…' }, { k: 'faites', l: 'Réserves levées (une par ligne)', t: 'area' },
      { k: 'statut', l: 'Statut', t: 'select', o: ['Réserves en cours', 'Toutes les réserves levées'] }, { k: 'photo', l: 'Photo', t: 'file', pdf: false },
      { k: 'tech', l: 'Technicien' }, { k: 'cl_nom', l: 'Nom du client signataire' }, { k: 'sig_c', l: 'Signature du client', t: 'sig' }],
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    card: (x) => `${tag(x.statut || 'Réserves en cours', x.statut === 'Toutes les réserves levées' ? 't-ent' : 't-dep')}<b>${esc(x.chantier)}</b><small>${esc(fmtD(x.date))}${x.client ? ' · ' + esc(x.client) : ''} · ${String(x.liste || '').split('\n').filter((l) => l.trim()).length} réserve(s)${x.sig_c ? ' · signé ✔' : ''}</small>
      <div class="row">${owner ? `<button class="btn p" type="button" data-fpdf="reserves|${esc(x.id)}">PDF</button>` : ''}${x.photo ? `<button class="btn" type="button" data-pxfile="${esc(x.id)}" data-f="photo">Photo</button>` : ''}<button class="btn" type="button" data-pxedit="${esc(x.id)}">Modifier</button></div>`,
  };
  // Outillage : qui a quoi, et contrôles / étalonnages
  P.outillage = {
    t: 'Outillage', ic: '🔧', d: 'Qui a quel outil, dans quel camion, contrôles annuels', coll: 'outillage', addOwnerOnly: 1,
    fields: [{ k: 'nom', l: 'Outil', req: 1, ph: 'Détecteur de fuite Bosch, pompe à vide, balance…' }, { k: 'serie', l: 'N° de série' }, { k: 'lieu', l: 'Où ?', t: 'select', o: ['Dépôt', ...CAMIONS] },
      { k: 'qui', l: 'Technicien qui l\'a' }, { k: 'ctrl', l: 'Prochain contrôle / étalonnage', t: 'date' }, { k: 'note', l: 'Note' }],
    sort: (a, b) => String(a.nom).localeCompare(String(b.nom)),
    alerts: (L) => L.filter((o) => o.ctrl && days(o.ctrl) <= 30),
    card: (o) => `${due(o.ctrl, 'Contrôle')}<b>${esc(o.nom)}</b><small>${esc(o.lieu || 'Dépôt')}${o.qui ? ' · ' + esc(o.qui) : ''}${o.serie ? ' · n° ' + esc(o.serie) : ''}</small>${o.ctrl ? `<small>Prochain contrôle : ${esc(fmtD(o.ctrl))}</small>` : ''}${o.note ? `<small>${esc(o.note)}</small>` : ''}
      ${owner ? `<div class="row"><button class="btn" type="button" data-pxedit="${esc(o.id)}">Modifier</button></div>` : ''}`,
  };
  P.scan = { t: 'Scanner une machine', ic: '🏷️', d: "Photo de l'étiquette QR : historique de l'équipement", ot: 'scan' };
  P.taches = { t: 'Messages et tâches', ic: '📋', d: 'Envoie une tâche ou un message : notification et « Vu » / « Fait »', ot: 'tk' };
  P.visites = { t: 'Visite de chantier', ic: '🔎', d: 'Photos, coordonnées du client, rappel du devis à faire', ot: 'vi', own: 1 };
  P.gaz = { t: 'Bouteilles de gaz', ic: '🧪', d: 'Sortie et retour au dépôt : photo de la plaque et pesée', ot: 'gaz' };
  P.calculs = { t: 'Charge additionnelle', ic: '🧮', d: 'Fluide à ajouter selon la marque et la longueur de ligne liquide', ot: 1 };
  P.stats = { t: 'Statistiques', ic: '📊', d: 'Interventions, fluides et heures par mois', own: 1, custom: 1 };
  P.pointage = { t: 'Pointage', ic: '🕒', d: 'Heures d\'arrivée et de départ', link: 'heures' };
  P.suivi = { t: 'Suivi client', ic: '📍', d: 'Lien pour que le client voie arriver le technicien sur une carte', own: 1, custom: 1 };
  P.demandes = { t: 'Demandes des clients', ic: '📲', d: 'Devis, dépannages et entretiens envoyés depuis l\'appli client', own: 1, coll: 'demandesClients', custom: 1, alerts: (L) => L.filter((x) => x.statut === 'nouveau') };
  P.reglages = { t: 'Réglages', ic: '⚙️', d: 'Lien d\'avis Google', own: 1, custom: 1 };

  const ORDER = ['affect', 'epi', 'epiremise', 'offreent', 'demandes', 'chat', 'taches', 'docsal', 'visites', 'chantiers', 'gaz', 'scan', 'calculs', 'pv', 'attach', 'reserves', 'outillage', 'suivi', 'clients', 'contrats', 'materiel', 'stock', 'frais', 'vehicules', 'documents', 'messages', 'conges', 'pointage', 'releve', 'arrivees', 'retabs', 'apprentis', 'heurech', 'facpay', 'rappels', 'bilan', 'stats', 'reglages'];

  /* ---------- rendu ---------- */
  let cur = null, editId = null, month = today().slice(0, 7);
  const visible = (k) => !P[k].own || owner;
  function badge(k) {
    const p = P[k]; if (k === 'docsal') { const n = dsNew(); return n ? `<span class="px-badge">${n}</span>` : ''; }
    if (k === 'epiremise') { const n = erPending(); return n ? `<span class="px-badge">${n}</span>` : ''; }
    if (k === 'chat') { const n = chTotal(); return `<span class="px-badge" data-chbadge${n ? '' : ' style="display:none"'}>${n || ''}</span>`; }
    if (!p.coll || !p.alerts) { if (k === 'stock') { const n = list('stock').filter((s) => num(s.qte) <= num(s.mini)).length; return n ? `<span class="px-badge">${n}</span>` : ''; } return ''; }
    const n = p.alerts(list(p.coll)).length; return n ? `<span class="px-badge">${n}</span>` : '';
  }
  const MENU = [
    ['👥 Équipe', ['affect', 'epi', 'epiremise', 'chat', 'taches', 'messages', 'docsal', 'conges', 'pointage', 'releve', 'arrivees', 'retabs', 'apprentis']],
    ['🏗️ Chantiers', ['chantiers', 'suivi', 'visites', 'materiel', 'stock', 'reserves', 'attach', 'pv']],
    ['❄️ Fluides et technique', ['gaz', 'scan', 'calculs', 'bilan', 'outillage']],
    ['💼 Gestion', ['demandes', 'facpay', 'clients', 'contrats', 'offreent', 'rappels', 'frais', 'vehicules', 'documents', 'heurech', 'stats']],
  ];
  const MENU_SAL = [
    ['📅 Ma journée', ['epiremise', 'chat', 'taches', 'pointage', 'conges', 'docsal']],
    ['🏗️ Sur le chantier', ['chantiers', 'materiel', 'reserves', 'pv', 'frais']],
    ['🛠️ Technique', ['#fluides', '#hotlines', 'gaz', 'scan', 'calculs', 'stock', 'outillage', 'documents']],
  ];
  const SAL_T = { epiremise: 'Documents à signer', taches: 'Mes tâches', pointage: 'Mes heures', conges: 'Demander un congé', docsal: 'Mes papiers', documents: 'Notices et documents', calculs: 'Charge en fluide', stock: 'Stock du camion' };
  const SAL_H = { '#fluides': ['❄️', 'Registre fluides', 'fluides'], '#hotlines': ['🛠️', 'Aide au dépannage', 'hotlines'] };
  function renderMenu() {
    if (!owner) {
      const tl = (k) => { if (SAL_H[k]) { const [ic, t, go] = SAL_H[k]; return `<button class="px-tile" type="button" data-go="${go}" data-pxs="${esc(t.toLowerCase())}"><span class="px-ic">${ic}</span><b>${esc(t)}</b></button>`; }
        const p = P[k], t = SAL_T[k] || p.t; return `<button class="px-tile" type="button" data-pxs="${esc((t + ' ' + p.t + ' ' + (p.d || '')).toLowerCase())}" ${p.ot === 'ai' ? 'data-otai' : p.ot === 'scan' ? 'data-otscan' : p.ot === 'gaz' ? 'data-otgaz' : p.ot === 'tk' ? 'data-ottk' : p.ot === 'vi' ? 'data-otvi' : p.ot ? 'data-otcalc' : `data-pxgo="${k}"`}><span class="px-ic">${p.ic}</span><b>${esc(t)}</b>${badge(k)}</button>`; };
      const G = MENU_SAL.map(([g, ks]) => [g, ks.filter((k) => SAL_H[k] || (P[k] && visible(k)))]).filter((g) => g[1].length);
      sec.innerHTML = `<div class="sec" style="margin-top:0"><h2>Menu</h2></div><input type="search" data-pxfind placeholder="🔍 Rechercher" style="margin-bottom:6px">` +
        G.map(([g, ks]) => `<div class="px-grp"><div class="px-gh">${esc(g)}</div><div class="px-menu">${ks.map(tl).join('')}</div></div>`).join('');
      return;
    }
    const tile = (k) => `<button class="px-tile" type="button" title="${esc(P[k].d || '')}" data-pxs="${esc((P[k].t + ' ' + (P[k].d || '')).toLowerCase())}" ${P[k].ot === 'ai' ? 'data-otai' : P[k].ot === 'scan' ? 'data-otscan' : P[k].ot === 'gaz' ? 'data-otgaz' : P[k].ot === 'tk' ? 'data-ottk' : P[k].ot === 'vi' ? 'data-otvi' : P[k].ot ? 'data-otcalc' : `data-pxgo="${k}"`}><span class="px-ic">${P[k].ic}</span><b>${esc(P[k].t)}</b>${badge(k)}</button>`;
    const used = new Set(MENU.flatMap((g) => g[1])), rest = ORDER.filter((k) => !used.has(k) && k !== 'reglages');
    const G = [...MENU, ['📦 Autres', rest]].map(([g, ks]) => [g, ks.filter((k) => P[k] && ORDER.includes(k) && visible(k))]).filter((g) => g[1].length);
    sec.innerHTML = `<div class="sec" style="margin-top:0"><h2>Plus</h2>${visible('reglages') ? '<button class="btn" type="button" data-apsal>👀 Voir comme un salarié</button> <button class="btn" type="button" data-pxgo="reglages">⚙️ Réglages</button>' : ''}</div>
      <input type="search" data-pxfind placeholder="🔍 Rechercher (ex. : chantier, paie, gaz…)" style="margin-bottom:6px">` +
      G.map(([g, ks]) => `<div class="px-grp"><div class="px-gh">${esc(g)}</div><div class="px-menu">${ks.map(tile).join('')}</div></div>`).join('');
  }
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches || !t.matches('[data-pxfind]')) return; const q = t.value.trim().toLowerCase();
    sec.querySelectorAll('.px-tile').forEach((b) => { b.hidden = !!q && !b.dataset.pxs.includes(q); });
    sec.querySelectorAll('.px-grp').forEach((g) => { g.hidden = ![...g.querySelectorAll('.px-tile')].some((b) => !b.hidden); });
  });

  document.addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('[data-apsal]') || !owner) return; try { sessionStorage.setItem('apercuSal', '1'); } catch (er) {} location.hash = 'accueil'; location.reload(); });
  function pxGroups(p, L) {
    const G = []; L.forEach((x) => { const g = p.group(x); let e = G.find((y) => y.g === g); if (!e) G.push(e = { g, L: [] }); e.L.push(x); });
    return G.map((e) => { const body = e.L.map((x) => `<div class="px-it">${p.card(x)}</div>`).join(''), h = `${esc(e.g)} <span class="px-n">${e.L.length}</span>`;
      return (p.fold || []).includes(e.g) ? `<details class="px-gr"><summary class="px-gh">${h}</summary>${body}</details>` : `<div class="px-gh">${h}</div>${body}`; }).join('');
  }
  function pageHead(p) { return `<div class="sec" style="margin-top:0"><button class="btn" type="button" data-pxgo="">‹ ${owner ? 'Plus' : 'Menu'}</button><h2 style="flex:1;margin-left:10px">${esc(p.t)}</h2></div>`; }
  function renderPage(k) {
    const p = P[k]; if (!p || !visible(k)) return renderMenu();
    if (p.custom) return CUSTOM[k]();
    watch(p.coll, p.mine);
    let L = [...list(p.coll)].sort(p.sort || (() => 0));
    if (p.filter === 'month') L = L.filter((f) => String(f.date || '').startsWith(month));
    const canAdd = !p.addOwnerOnly || owner;
    const editing = editId !== null;
    const old = editId ? list(p.coll).find((x) => x.id === editId) : null;
    sec.innerHTML = pageHead(p)
      + (p.filter === 'month' ? `<div class="wk"><button class="btn" type="button" data-pxm="-1" aria-label="Mois précédent">‹</button><b>${esc(new Date(month + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</b><button class="btn" type="button" data-pxm="1" aria-label="Mois suivant">›</button></div>` : '')
      + (p.head ? p.head(L) : '')
      + (p.tools && owner ? p.tools() : '')
      + (canAdd && !editing ? `<button class="btn p w" type="button" data-pxnew style="margin-bottom:12px">+ Ajouter</button>` : '')
      + (editing ? `<form class="card" id="px-f"><h3 style="font-size:20px;margin-bottom:10px">${old ? 'Modifier' : 'Ajouter'}</h3>${p.fields.map((f) => fieldHtml(f, old ? (f.k === 'liste' ? (old.items || []).map((x) => x.t).join('\n') : old[f.k]) : undefined)).join('')}
          <div class="row"><button class="btn p" type="submit" style="flex:1">Enregistrer</button><button class="btn" type="button" data-pxcancel>Annuler</button>${old && (owner || old.auteur === uid) ? '<button class="btn r" type="button" data-pxdelform>Supprimer</button>' : ''}</div></form>` : '')
      + (L.length ? (p.group ? pxGroups(p, L) : L.map((x) => `<div class="px-it">${p.card(x)}</div>`).join('')) : `<div class="empty">Rien pour l'instant.</div>`);
  }
  function refresh() {
    renderHome();
    if (sec.hidden) return;
    const k = (location.hash.split('/')[1] || '');
    const ae = document.activeElement; if (ae && sec.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (!k) renderMenu(); else if (k === 'suivi' && $('#su-f')) suList(); else if (!$('#px-f') && !$('#dv-f')) renderPage(k);
  }

  /* ---------- pages sur mesure ---------- */
  const CUSTOM = {};
  /* ---------- dossier chantier pour un sous-traitant : lien WhatsApp, sans client ni coordonnées ---------- */
  const PA_URL = 'https://asclimventil-ui.github.io/terrain/dossier.html?t=';
  const paVille = (a) => { const m = String(a || '').match(/\d{5}\s*(.+)$/); return m ? m[1].trim() : ''; };
  function paPanel(c) {
    $('#pa-ov') && $('#pa-ov').remove();
    const tok = c.partage, d = document.createElement('div'); d.id = 'pa-ov';
    d.style.cssText = 'position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center';
    d.innerHTML = `<form class="card" id="pa-f" data-id="${esc(c.id)}" style="width:100%;max-width:560px;margin:0;border-radius:18px 18px 0 0;max-height:92vh;overflow:auto">
      <h3 style="font-size:22px;margin:0 0 6px">🤝 Dossier pour un sous-traitant</h3>
      <p class="mute" style="margin:0 0 10px">Il reçoit un lien sur WhatsApp. Il voit l'adresse, l'accès, les travaux, les plans, les photos et les vidéos. Jamais le nom du client, ses coordonnées ni les prix, et il n'a pas accès à l'appli.</p>
      <div class="f"><label for="pa-nom">Nom affiché (sans le nom du client)</label><input id="pa-nom" value="${esc('Chantier' + (paVille(c.adresse) ? ' – ' + paVille(c.adresse) : ''))}"></div>
      ${[['tr', 'Travaux à faire'], ['pl', 'Plans'], ['ph', 'Photos'], ['vi', 'Vidéos']].map(([k, l]) => `<label class="px-ck"><input type="checkbox" id="pa-${k}" checked><span>${l}</span></label>`).join('')}
      <div class="f" style="margin-top:10px"><label for="pa-j">Le lien marche pendant</label><select id="pa-j"><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">3 mois</option></select></div>
      <div class="mute" id="pa-st" style="min-height:20px;font-weight:600"></div>
      <button class="btn p w" type="submit">📤 Créer le lien et l'envoyer</button>
      ${tok ? `<button class="btn r w" type="button" data-paoff="${esc(c.id)}" style="margin-top:8px">Arrêter le lien déjà envoyé</button>` : ''}
      <button class="btn w" type="button" data-paclose style="margin-top:8px">Annuler</button></form>`;
    document.body.appendChild(d);
  }
  async function paClear(tok) {
    const s = await db.collection('partages/' + tok + '/medias').get().catch(() => null);
    if (s) for (const x of s.docs) await x.ref.delete().catch(() => {});
  }
  window.__chList = () => (owner ? list('chantiers') : []);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-fingo],[data-finsend]'); if (!t || !owner) return;
    if (!window.__finOpen) return toast('Module fin de chantier en cours de chargement, réessaie');
    if (t.dataset.fingo) { const c = list('chantiers').find((x) => x.id === t.dataset.fingo); if (c) window.__finOpen(c); }
    else window.__finSend(t.dataset.finsend);
  });
  window.__chPartage = (id) => { if (!owner) return ''; const c = list('chantiers').find((x) => x.id === id); return (c && c.partage) || ''; };
  async function paSend(f) {
    const c = list('chantiers').find((x) => x.id === f.dataset.id); if (!c || !owner) return;
    const st = $('#pa-st'), on = (k) => $('#pa-' + k).checked, b = f.querySelector('button[type=submit]'); b.disabled = true;
    try {
      const tok = c.partage || suTok(), nom = ($('#pa-nom').value || '').trim() || 'Chantier';
      st.textContent = 'Préparation du dossier…';
      await db.doc('partages/' + tok).set({ actif: false, maj: Date.now() }, { merge: true });
      await paClear(tok);
      const ms = (await db.collection('chantiers/' + c.id + '/medias').get()).docs.map((x) => ({ id: x.id, ...x.data() }));
      const keep = ms.filter((m) => (m.type === 'plan' && on('pl')) || (m.type === 'photo' && on('ph')) || (m.type === 'video' && on('vi')));
      if (on('pl') && c.plan && /^data:image/.test(c.plan.data || '')) keep.push({ id: 'acces', type: 'plan', img: c.plan.data, nom: 'Plan d\'accès', t: 0 });
      let n = 0;
      for (const m of keep) { n++; st.textContent = 'Ajout ' + n + ' / ' + keep.length + '…'; const o = { type: m.type, t: m.t || 0, nom: m.type === 'plan' ? (m.nom || 'Plan') : '' }; if (m.type === 'video') o.url = m.url; else { o.img = m.img; o.mini = m.mini || ''; } await db.doc('partages/' + tok + '/medias/' + m.id).set(o); }
      await db.doc('partages/' + tok).set({ actif: true, nom, adresse: c.adresse || '', acces: c.acces || '', travaux: on('tr') ? (c.travaux || '') : '', debut: c.debut || '', nb: keep.length, cree: Date.now(), exp: Date.now() + num($('#pa-j').value) * 864e5, chantier: c.id, par: uid });
      await db.doc('chantiersPriv/' + c.id).set({ partage: tok }, { merge: true });
      const txt = `Bonjour, voici le dossier du chantier « ${nom} » (adresse, plans, photos et vidéos) :\n${PA_URL + tok}\n\nAS CLIMVENTIL - 06 99 09 58 97`;
      $('#pa-ov') && $('#pa-ov').remove(); toast('Lien créé');
      try { if (navigator.share) { await navigator.share({ title: 'Dossier chantier AS CLIMVENTIL', text: txt }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
      location.href = 'https://wa.me/?text=' + encodeURIComponent(txt);
    } catch (er) { st.textContent = 'Impossible : ' + ((er && er.message) || 'réessaie'); b.disabled = false; }
  }
  document.addEventListener('submit', (e) => { if (e.target && e.target.id === 'pa-f') { e.preventDefault(); paSend(e.target); } });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-pagive],[data-paclose],[data-paoff]'); if (!t || !owner) return;
    if (t.dataset.pagive) { const c = list('chantiers').find((x) => x.id === t.dataset.pagive); if (c) paPanel(c); return; }
    if (t.dataset.paclose !== undefined) { $('#pa-ov') && $('#pa-ov').remove(); return; }
    const c = list('chantiers').find((x) => x.id === t.dataset.paoff); if (!c || !c.partage) return;
    if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore pour couper le lien'; return; }
    try { await db.doc('partages/' + c.partage).set({ actif: false, maj: Date.now() }, { merge: true }); await paClear(c.partage); toast('Lien coupé : le sous-traitant ne voit plus rien'); $('#pa-ov') && $('#pa-ov').remove(); } catch (er) { toast('Impossible'); }
  });

  /* ---------- suivi client : le client voit le technicien arriver (comme une livraison) ---------- */
  const SU_URL = 'https://asclimventil-ui.github.io/terrain/suivi.html?t=';
  let suPre = null;
  const suTok = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return [...a].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
  let suAdm = {};
  const suTechs = () => [{ uid, nom: 'Moi' }, ...Object.entries(suAdm).filter(([u]) => u !== uid && !(cache.rtmembres || []).some((m) => m.uid === u)).map(([u, n]) => ({ uid: u, nom: n })), ...(cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid).map((m) => ({ uid: m.uid, nom: m.nom || 'Salarié' }))];
  const suTxt = (d) => `Bonjour${d.client ? ' ' + d.client : ''},\n\nVotre technicien AS CLIMVENTIL${d.tech && d.tech !== 'Moi' ? ' (' + d.tech.split(' ')[0] + ')' : ''} est en route. Suivez son arrivée en direct ici :\n${SU_URL + d.id}\n\nAS CLIMVENTIL - 06 99 09 58 97`;
  CUSTOM.suivi = () => {
    if (!cache.suivi) watch('suivi');
    const p = suPre || {}; suPre = null;
    sec.innerHTML = pageHead(P.suivi) + `<form class="card" id="su-f">
      <p class="mute" style="margin:0 0 10px">Le client reçoit un lien. Il voit sur une carte le technicien qui arrive et l'heure d'arrivée estimée. Le partage s'arrête tout seul à l'arrivée, ou au bout de 4 heures.</p>
      <div class="f"><label for="su-adr">Adresse du client</label><input id="su-adr" required value="${esc(p.adresse || '')}" placeholder="Ex. : 12 rue de la Paix, 94290 Villeneuve-le-Roi"></div>
      <div class="g2"><div class="f"><label for="su-cl">Nom du client (facultatif)</label><input id="su-cl" value="${esc(p.client || '')}" placeholder="Ex. : M. Dupont"></div>
      <div class="f"><label for="su-tel">Portable du client (pour le SMS)</label><input id="su-tel" type="tel" value="${esc(p.tel || '')}" placeholder="06…"></div></div>
      <div class="f"><label for="su-tech">Qui part chez le client ?</label><select id="su-tech">${suTechs().map((m) => `<option value="${esc(m.uid)}">${esc(m.nom)}</option>`).join('')}</select><small class="mute">C'est son téléphone qui envoie la position : il doit garder l'appli ouverte pendant le trajet.</small></div>
      <input type="hidden" id="su-ch" value="${esc(p.chantier || '')}"><input type="hidden" id="su-nom" value="${esc(p.nom || '')}">
      <button class="btn p w" type="submit">📍 Créer le lien et l'envoyer au client</button></form>
      <div class="px-gh">En cours</div><div id="su-list"></div>`;
    suList();
  };
  function suList() {
    const el = $('#su-list'); if (!el) return;
    const now = Date.now(), L = (cache.suivi || []).filter((d) => d.statut === 'en route' && (d.exp || 0) > now).sort((a, b) => (b.cree || 0) - (a.cree || 0));
    el.innerHTML = L.length ? L.map((d) => `<div class="px-it"><b>${esc(d.client || d.nom || d.adresse)}</b><small>📍 ${esc(d.adresse || '')}</small><small>🚐 ${esc(d.tech || '')} · ${d.pos ? 'position reçue à ' + new Date(d.pos.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'en attente de la position'}</small>
      <div class="row"><button class="btn" type="button" data-sushare="${esc(d.id)}">📤 Renvoyer le lien</button><a class="btn" target="_blank" rel="noopener" href="${SU_URL + esc(d.id)}">👁️ Voir</a><button class="btn r" type="button" data-sustop="${esc(d.id)}">Arrêter</button></div></div>`).join('') : '<div class="empty">Aucun suivi en cours.</div>';
  }
  async function suShare(d, tel) {
    const txt = suTxt(d);
    try { if (navigator.share) { await navigator.share({ title: 'Suivi AS CLIMVENTIL', text: txt }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
    const n = String(tel || d.tel || '').replace(/[^\d+]/g, '');
    location.href = n ? 'sms:' + n + '?body=' + encodeURIComponent(txt) : 'mailto:?subject=' + encodeURIComponent('Votre technicien AS CLIMVENTIL arrive') + '&body=' + encodeURIComponent(txt);
  }
  async function suGeo(a) {
    try { const r = await fetch('https://api-adresse.data.gouv.fr/search/?limit=1&q=' + encodeURIComponent(a)); const j = await r.json(); const f = j.features && j.features[0]; if (f && f.properties.score > .35) return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }; } catch (e) {}
    return null;
  }
  document.addEventListener('submit', async (e) => {
    if (!e.target || e.target.id !== 'su-f') return; e.preventDefault(); if (!owner) return;
    const v = (id) => ($('#' + id).value || '').trim(), adr = v('su-adr'); if (!adr) return toast('Mets l\'adresse du client');
    const sel = $('#su-tech'), techUid = sel.value, tech = sel.options[sel.selectedIndex].text;
    const b = e.target.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Création du lien…';
    try {
      const dest = await suGeo(adr); if (!dest) toast('Adresse non trouvée sur la carte : le client verra quand même le technicien');
      const id = suTok(), d = { adresse: adr, client: v('su-cl'), uid: techUid, tech: tech === 'Moi' ? (suAdm[uid] || (owner && /^asclimventil@/i.test(email) ? 'André' : cxMe()) || 'Le technicien') : tech, statut: 'en route', dest: dest || null, cree: Date.now(), exp: Date.now() + 4 * 3600e3, par: uid, chantier: v('su-ch'), nom: v('su-nom') };
      await db.doc('suivi/' + id).set(d);
      toast('Lien créé'); await suShare({ id, ...d }, v('su-tel'));
      CUSTOM.suivi();
    } catch (er) { toast('Impossible de créer le lien'); b.disabled = false; b.textContent = '📍 Créer le lien et l\'envoyer au client'; }
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-mlpdf]'); if (!b || !owner) return;
    const ml = list('materiel').find((x) => x.id === b.dataset.mlpdf); if (!ml) return;
    try { await mlPdf(ml); } catch (er) { toast('PDF impossible : ' + ((er && er.message) || 'erreur')); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-sugo],[data-sushare],[data-sustop],[data-suarr],[data-suend]'); if (!t) return;
    if (t.dataset.sugo) { const c = list('chantiers').find((x) => x.id === t.dataset.sugo); if (c) suPre = { adresse: c.adresse, client: c.contact || c.client || '', tel: c.tel || '', chantier: c.id, nom: c.nom }; location.hash = '#plus/suivi'; return; }
    if (t.dataset.sushare) { const d = (cache.suivi || []).find((x) => x.id === t.dataset.sushare); if (d) suShare(d); return; }
    const id = t.dataset.sustop || t.dataset.suarr || t.dataset.suend; if (!id) return;
    const st = t.dataset.suarr ? 'arrive' : 'fini';
    try { await db.doc('suivi/' + id).update({ statut: st, maj: Date.now(), pos: firebase.firestore.FieldValue.delete(), ...(st === 'arrive' ? { arrive: Date.now() } : {}) }); toast(st === 'arrive' ? 'Le client voit que tu es arrivé' : 'Suivi arrêté'); } catch (er) { toast('Impossible'); }
  });
  // téléphone du technicien : envoie sa position tant qu'un suivi est actif
  let suMine = [], suGeoW = null, suLast = 0, suLastPos = null, suLock = null;
  const suDist = (a, b) => { const R = 6371e3, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  function suWatch() {
    if (!db || !uid) return;
    if (owner) { const me = /^asclimventil@/i.test(email) ? 'André' : /counininha/i.test(email) ? 'Céline' : (email || 'Gérant'); db.doc('config/admins').set({ [uid]: me }, { merge: true }).catch(() => {}); db.doc('config/admins').onSnapshot((d) => { suAdm = (d.exists && d.data()) || {}; }, () => {}); }
    db.collection('suivi').where('uid', '==', uid).where('statut', '==', 'en route').onSnapshot((s) => {
      const now = Date.now(); suMine = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => (d.exp || 0) > now);
      s.docs.filter((d) => (d.data().exp || 0) <= now).forEach((d) => d.ref.update({ statut: 'fini', maj: now, pos: firebase.firestore.FieldValue.delete() }).catch(() => {}));
      suRun();
    }, () => {});
  }
  function suRun() {
    let ban = document.getElementById('su-ban');
    if (!suMine.length) { if (ban) ban.remove(); if (suGeoW !== null) { navigator.geolocation.clearWatch(suGeoW); suGeoW = null; } if (suLock) { suLock.release().catch(() => {}); suLock = null; } return; }
    if (!ban) { ban = document.createElement('div'); ban.id = 'su-ban'; ban.style.cssText = 'position:sticky;top:0;z-index:40;background:#1f63c9;color:#fff;padding:10px 14px;font-weight:600'; const hd = document.querySelector('header.top'); if (hd) hd.after(ban); else document.body.prepend(ban); }
    ban.innerHTML = suMine.map((d) => `<div style="max-width:760px;margin:0 auto">📍 Le client ${esc(d.client || '')} voit ta position jusqu'à ton arrivée. <span style="font-weight:400">Garde l'appli ouverte.</span><div style="display:flex;gap:8px;margin-top:6px"><button class="btn" type="button" data-suarr="${esc(d.id)}" style="background:#fff;color:#1f63c9;border:0;min-height:38px">✅ Je suis arrivé</button><button class="btn" type="button" data-suend="${esc(d.id)}" style="background:transparent;color:#fff;border-color:#fff;min-height:38px">Arrêter</button></div></div>`).join('');
    if (suGeoW === null && navigator.geolocation) {
      suGeoW = navigator.geolocation.watchPosition((p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0), v: p.coords.speed || null, t: Date.now() }, now = Date.now();
        const moved = !suLastPos || suDist(suLastPos, pos) > 40;
        if (now - suLast < 15000 && !(moved && now - suLast > 5000)) return;
        suLast = now; suLastPos = pos;
        suMine.forEach((d) => { const arr = d.dest && suDist(pos, d.dest) < 120; db.doc('suivi/' + d.id).update(arr ? { pos: firebase.firestore.FieldValue.delete(), statut: 'arrive', arrive: now, maj: now } : { pos, maj: now }).catch(() => {}); if (arr) toast('Arrivé : le client est prévenu'); });
      }, (er) => { if (er && er.code === 1) toast('Autorise la position pour que le client te voie arriver'); }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
    }
    if (!suLock && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { suLock = l; l.addEventListener('release', () => { suLock = null; }); }).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && suMine.length) { suLast = 0; suRun(); } });
  CUSTOM.demandes = () => { sec.innerHTML = pageHead(P.demandes) + '<div id="dm-box"></div>'; if (window.__dmPage) window.__dmPage($('#dm-box')); else sec.innerHTML += '<div class="empty">Chargement…</div>'; };
  CUSTOM.reglages = () => {
    sec.innerHTML = pageHead(P.reglages) + `<form class="card" id="rg-f">
      <div class="f"><label for="rg-avis">Lien vers ta page d'avis Google</label><input id="rg-avis" value="${esc(cfg.avis || '')}" placeholder="https://g.page/r/…"></div>
      <p class="mute" style="margin:0 0 12px">Ce lien est ajouté au mail de la fiche d'intervention et affiché en QR code à la fin de la fiche, pour que le client laisse un avis.</p>
      <button class="btn p w" type="submit">Enregistrer les réglages</button></form>
      <div class="card"><h3 style="font-size:20px;margin:0 0 6px">Tampon et signature</h3>
      <p class="mute" style="margin:0 0 10px">Mis automatiquement en bas de chaque liste de matériel en PDF. Prends en photo ton tampon avec ta signature sur une feuille blanche : le blanc est enlevé tout seul. Visible par toi et Céline seulement.</p>
      <div id="tp-prev" style="min-height:60px;margin-bottom:10px"></div>
      <input type="file" id="tp-file" accept="image/*" hidden>
      <div class="row"><button class="btn p" type="button" data-tpadd>📷 Ajouter ou changer</button><button class="btn r" type="button" data-tpdel>Supprimer</button></div></div><div id="fin-cfg"></div>`;
    tpShow(); if (window.__finCfg) window.__finCfg($('#fin-cfg'));
  };
  let tpImg; // undefined = pas encore lu, '' = aucun
  async function tpGet() { if (tpImg === undefined) { try { const d = await db.doc('config/tampon').get(); tpImg = (d.exists && d.data().img) || ''; } catch (e) { tpImg = ''; } } return tpImg; }
  async function tpShow() { const el = $('#tp-prev'); if (!el) return; const im = await tpGet(); el.innerHTML = im ? `<img src="${im}" alt="Tampon et signature" style="max-width:240px;max-height:140px;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px;border:1px solid var(--line);border-radius:8px;padding:6px">` : '<div class="empty" style="padding:14px;background:none">Aucun tampon pour l\'instant.</div>'; }
  async function tpMake(file) {
    const url = URL.createObjectURL(file), img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 700 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
    const d = x.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < p.length; i += 4) { const m = Math.min(p[i], p[i + 1], p[i + 2]), a = m > 215 ? 0 : m > 170 ? Math.round(255 * (215 - m) / 45) : 255; p[i + 3] = a; if (a > 40) { const px = (i / 4) % w, py = Math.floor(i / 4 / w); if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } }
    x.putImageData(d, 0, 0);
    if (x1 <= x0 || y1 <= y0) throw new Error('Rien trouvé sur la photo');
    const pad = 6, cw = Math.min(w, x1 - x0 + 2 * pad), ch = Math.min(h, y1 - y0 + 2 * pad), o = document.createElement('canvas'); o.width = cw; o.height = ch;
    o.getContext('2d').drawImage(c, Math.max(0, x0 - pad), Math.max(0, y0 - pad), cw, ch, 0, 0, cw, ch);
    return o.toDataURL('image/png');
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-tpadd]')) { $('#tp-file').click(); return; }
    const del = e.target.closest('[data-tpdel]'); if (!del || !owner) return;
    if (!del.dataset.arm) { del.dataset.arm = 1; del.textContent = 'Appuie encore'; return; }
    db.doc('config/tampon').delete().then(() => { tpImg = ''; tpShow(); toast('Tampon supprimé'); delete del.dataset.arm; del.textContent = 'Supprimer'; }).catch(() => toast('Impossible'));
  });
  document.addEventListener('change', async (e) => {
    if (!e.target || e.target.id !== 'tp-file' || !owner) return; const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try { toast('Préparation du tampon…'); const im = await tpMake(f); if (im.length > 900000) throw new Error('Photo trop lourde'); await db.doc('config/tampon').set({ img: im, maj: Date.now() }); tpImg = im; tpShow(); toast('Tampon enregistré'); }
    catch (er) { toast((er && er.message) || 'Photo illisible'); }
  });
  /* ---------- arrivée / départ sur chantier, avec l'heure du serveur et la position au moment du pointage ---------- */
  let arNom = '', arDay = today(), arBusy = false;
  const arFs = () => (window.firebase && firebase.firestore) ? firebase.firestore() : null;
  const arTime = (x) => { const t = x && x.t && x.t.toDate ? x.t.toDate() : null; return t ? t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '…'; };
  const arDist = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const arGeo = {};
  const DEPOT = { nom: '🏭 Dépôt AS CLIMVENTIL', adresse: '8 avenue de la Carelle, 94290 Villeneuve-le-Roi' };
  async function arPlace(nomCh) {
    const c = nomCh === DEPOT.nom ? { id: '', adresse: DEPOT.adresse } : list('chantiers').find((x) => x.nom === nomCh); if (!c) return null;
    if (num(c.lat) && num(c.lng)) return { lat: num(c.lat), lng: num(c.lng) };
    if (!c.adresse) return null; if (arGeo[c.adresse] !== undefined) return arGeo[c.adresse];
    arGeo[c.adresse] = null;
    try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=' + encodeURIComponent(c.adresse))).json(); if (r && r[0]) { arGeo[c.adresse] = { lat: +r[0].lat, lng: +r[0].lon }; if (owner && c.id) db.doc('chantiers/' + c.id).update({ lat: +r[0].lat, lng: +r[0].lon }).catch(() => {}); } } catch (e) {}
    return arGeo[c.adresse];
  }
  /* ---------- EPI du matin + chantier envoyé par le patron ---------- */
  const EPI = [['chaussures', '👟 Chaussures de sécurité'], ['gants', '🧤 Gants'], ['lunettes', '🥽 Lunettes'], ['casque', '⛑️ Casque'], ['gilet', '🦺 Gilet haute visibilité'], ['harnais', '🪢 Harnais (travail en hauteur)']];
  const EPI_NA = ['lunettes', 'harnais'];
  const epiLbl = (k) => ((EPI.find((e) => e[0] === k) || [])[1] || k);
  function arHome() {
    const ch = list('chantiers').filter((c) => (c.statut || 'En cours') === 'En cours');
    const mine = (cache.armine || []).filter((x) => x.jour === today());
    const last = mine[mine.length - 1], first = mine.find((x) => x.type !== 'depart'), inn = !!last && last.type !== 'depart';
    const ep = cache.epime && cache.epime.jour === today() ? cache.epime : null;
    const af = cache.affme && cache.affme.jour === today() && cache.affme.chantier ? cache.affme : null;
    // 1. sécurité : tant que les EPI ne sont pas confirmés ce matin, pas de pointage
    if (!ep) return `<div class="px-msg" style="background:light-dark(#fff3e0,#2e1f0a);border:3px solid #ff9800">
      <b style="font-size:22px">🦺 SÉCURITÉ — avant de commencer</b>
      <small style="font-size:15px;margin:4px 0 8px">Confirme que tu as tous tes EPI avec toi. Sans EPI, pas de chantier.</small>
      <form id="epi-f">${EPI.map(([k, l]) => `<div style="border-top:1px solid var(--line);padding:8px 0"><b style="font-size:16px">${l}</b>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><label class="btn" style="flex:1;justify-content:center"><input type="radio" name="epi_${k}" value="1" style="width:20px;height:20px;min-height:0;margin-right:6px">✅ Je l'ai</label><label class="btn" style="flex:1;justify-content:center"><input type="radio" name="epi_${k}" value="0" style="width:20px;height:20px;min-height:0;margin-right:6px">❌ Je ne l'ai pas</label>${EPI_NA.includes(k) ? `<label class="btn" style="flex:1 1 100%;justify-content:center"><input type="radio" name="epi_${k}" value="na" style="width:20px;height:20px;min-height:0;margin-right:6px">➖ Pas besoin aujourd'hui</label>` : ''}</div>
        <input data-epiwhy="${k}" placeholder="Pourquoi tu ne l'as pas ? (obligatoire)" hidden style="margin-top:6px"></div>`).join('')}
      <button class="btn p w sm-big" type="submit" style="margin-top:10px">✅ Valider mes EPI</button></form></div>`;
    const manque = Object.keys(ep.ok || {}).filter((k) => !ep.ok[k]);
    const epiBox = manque.length ? `<div class="px-msg" style="border:2px solid #c62828"><b>🦺 EPI : il te manque ${manque.map(epiLbl).join(', ')}</b><small>Le patron est prévenu. Fais attention à toi aujourd'hui.</small></div>`
      : `<div class="px-msg" style="background:light-dark(#e8f5e9,#13301c);border-color:#66bb6a"><b>🦺 EPI confirmés ce matin ✅</b><small>Travaille en sécurité.</small></div>`;
    // 2. pointage
    const st = !mine.length ? '<div class="sm-st">⏳ Pas encore pointé aujourd\'hui</div>'
      : inn ? `<div class="sm-st ok">✅ Sur ${esc(last.chantier || 'le chantier')} depuis ${esc(arTime(mine.filter((x) => x.chantier === last.chantier && x.type !== 'depart')[0] || first || last))}</div>` : `<div class="sm-st ok">🏁 Départ pointé à ${esc(arTime(last))}</div>`;
    const afC = af ? (af.chantier === DEPOT.nom ? { adresse: DEPOT.adresse } : list('chantiers').find((c) => c.nom === af.chantier)) : null, afAdr = af ? (af.adresse || (afC && afC.adresse) || '') : '';
    const change = af && inn && last.chantier && last.chantier !== af.chantier;
    let chBox;
    if (af) chBox = `<div style="background:var(--soft);border-radius:12px;padding:10px 12px;margin-top:6px"><small style="margin:0">📍 Le patron t'envoie sur :</small><b style="font-size:19px">${esc(af.chantier)}</b>${afAdr ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(afAdr)}" target="_blank" rel="noopener" style="display:block;margin-top:4px">🧭 ${esc(afAdr)}</a>` : ''}<input type="hidden" data-arch value="${esc(af.chantier)}"></div>`;
    else chBox = `<div class="f" style="margin-top:6px"><label>Chantier</label><select data-arch>${ch.map((c) => `<option${last && last.chantier === c.nom ? ' selected' : ''}>${esc(c.nom)}</option>`).join('')}<option${last && last.chantier === DEPOT.nom ? ' selected' : ''}>${esc(DEPOT.nom)}</option><option value="Autre">Autre / dépannage</option></select></div>`;
    const btns = change
      ? `<div class="px-msg" style="border:2px solid #ff9800;margin:8px 0 0"><b>🔄 Changement de chantier</b><small>Tu es pointé sur ${esc(last.chantier)}. Le patron t'envoie sur ${esc(af.chantier)}.</small><button class="btn p w sm-big" type="button" data-arswitch style="margin-top:8px">🔄 Je pars de ${esc(last.chantier)} et j'arrive sur ${esc(af.chantier)}</button></div>`
      : `<div class="row"><button class="btn${inn ? '' : ' p'} sm-big" type="button" data-ar="arrivee" style="flex:1">✅ J'arrive</button><button class="btn${inn ? ' p' : ''} sm-big" type="button" data-ar="depart" style="flex:1">🏁 Je pars</button></div>`;
    return erBanner() + epiBox + `<div class="px-msg" style="background:var(--card);border-color:var(--line)"><b style="font-size:20px">📍 Pointage</b>${st}${chBox}${btns}
      ${mine.length ? mine.map((x) => `<small>${x.type === 'depart' ? '🏁 Départ' : '✅ Arrivée'} à ${esc(arTime(x))} — ${esc(x.chantier)}</small>`).join('') : ''}
      <small style="margin-top:6px">📍 Le téléphone donne ta position seulement quand tu appuies. La 1re fois, choisis « Autoriser lorsque l'appli est utilisée ».</small></div>`;
  }
  const smTiles = () => `<div class="sm-go">
      <button class="sm-t a" type="button" data-new="1"><span>📝</span><b>Nouvelle fiche</b></button>
      <button class="sm-t" type="button" data-scan="1"><span>📷</span><b>Plaque → CERFA</b></button>
      <button class="sm-t" type="button" data-go="heures"><span>🕒</span><b>Mes heures</b></button>
      <button class="sm-t" type="button" data-pxgo="chat"><span>💬</span><b>Messagerie</b>${badge('chat')}</button>
      <button class="sm-t" type="button" data-pxgo="conges"><span>🌴</span><b>Demander un congé</b></button>
      <button class="sm-t" type="button" data-pxgo="docsal"><span>📄</span><b>Mes papiers</b>${badge('docsal')}</button></div>`;
  async function arPoint(type, btn, chForce) {
    if (arBusy) return; const f = arFs(); if (!f) return toast('Connexion requise');
    arBusy = true; toast('Localisation…');
    let why = '';
    const pos = await new Promise((ok) => { if (!navigator.geolocation) { why = 'nogeo'; return ok(null); } navigator.geolocation.getCurrentPosition((p) => ok(p), (er) => { why = er && er.code === 1 ? 'refus' : 'signal'; ok(null); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }); });
    if (!pos) {
      arBusy = false;
      const box = btn && btn.closest('.px-msg'), msg = why === 'refus'
        ? '📍 La localisation est obligatoire pour pointer. Va dans les Réglages du téléphone › Applis › AS CLIMVENTIL › Localisation, et choisis « Autoriser lorsque l\'appli est utilisée » (sur iPhone : Réglages › Safari › Localisation › Autoriser). Le téléphone ne le redemandera plus.'
        : '📍 Position introuvable : active la localisation (GPS) du téléphone, attends quelques secondes et réessaie.';
      if (box) { let m = box.querySelector('[data-armsg]'); if (!m) { m = document.createElement('small'); m.setAttribute('data-armsg', ''); m.style.cssText = 'display:block;margin-top:8px;color:#c62828'; box.appendChild(m); } m.textContent = msg; }
      return toast('Pointage refusé : localisation obligatoire');
    }
    try {
      if (!arNom) { try { const m = await f.doc('membres/' + uid).get(); arNom = (m.exists && m.data().nom) || email || 'Salarié'; } catch (e) { arNom = email || 'Salarié'; } }
      const d = { uid, nom: arNom, chantier: chForce || ((btn && btn.closest('.px-msg') && btn.closest('.px-msg').querySelector('[data-arch]')) || {}).value || '', type, jour: today(), t: firebase.firestore.FieldValue.serverTimestamp() };
      d.lat = Math.round(pos.coords.latitude * 1e6) / 1e6; d.lng = Math.round(pos.coords.longitude * 1e6) / 1e6; d.acc = Math.round(pos.coords.accuracy || 0);
      await f.collection('arrivees').add(d);
      toast((type === 'depart' ? 'Départ' : 'Arrivée') + ' enregistrée');
    } catch (e) { toast('Pointage impossible : vérifie la connexion'); }
    arBusy = false;
  }
  function arWatch() {
    const f = arFs(); if (!f || arWatch.on) return; arWatch.on = 1;
    if (owner) f.collection('arrivees').orderBy('t', 'desc').limit(600).onSnapshot((s) => { cache.arall = s.docs.map((x) => ({ id: x.id, ...x.data() })); if (location.hash === '#plus/arrivees' && !sec.hidden) CUSTOM.arrivees(); }, () => {});
    if (!owner) { f.doc('epi/' + uid + '_' + today()).onSnapshot((d) => { cache.epime = d.exists ? d.data() : null; renderHome(); }, () => {}); f.doc('affect/' + uid + '_' + today()).onSnapshot((d) => { cache.affme = d.exists ? d.data() : null; renderHome(); }, () => {}); }
    if (!owner) f.collection('arrivees').where('uid', '==', uid).where('jour', '==', today()).onSnapshot((s) => { cache.armine = s.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => ((a.t && a.t.seconds) || 9e9) - ((b.t && b.t.seconds) || 9e9)); renderHome(); }, () => {});
  }
  let afDay = today();
  P.affect = { t: 'Où va chaque salarié', ic: '🧭', d: 'Envoie chaque salarié sur un chantier : il pointe directement dessus', own: 1, custom: 1 };
  CUSTOM.affect = () => {
    const f = arFs(); if (!f) return;
    if (!CUSTOM.affect.on || CUSTOM.affect.on !== afDay) { CUSTOM.affect.on = afDay; if (CUSTOM.affect.un) CUSTOM.affect.un(); CUSTOM.affect.un = f.collection('affect').where('jour', '==', afDay).onSnapshot((s) => { cache.affday = s.docs.map((d) => d.data()); if (location.hash === '#plus/affect' && !sec.hidden) CUSTOM.affect(); }, () => {}); }
    const M = (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid && !/c[ée]line/i.test(m.nom || ''));
    const CH = list('chantiers').filter((c) => ['En cours', 'À venir', 'En pause'].includes(c.statut || 'En cours'));
    const A = cache.affday || [], dm = new Date(today() + 'T12:00'); dm.setDate(dm.getDate() + 1); const demain = iso(dm);
    sec.innerHTML = pageHead(P.affect) + `<div class="row" style="margin-bottom:10px;gap:6px"><button class="btn${afDay === today() ? ' p' : ''}" type="button" data-afday="${today()}" style="flex:1">Aujourd'hui</button><button class="btn${afDay === demain ? ' p' : ''}" type="button" data-afday="${demain}" style="flex:1">Demain</button></div>
      <p class="mute" style="margin-top:0">Choisis le chantier : le salarié reçoit une notification et pointe directement dessus. Si tu le changes dans la journée, il devra pointer sur le nouveau chantier.</p>` +
      M.map((m) => { const a = A.find((x) => x.uid === m.uid) || {};
        return `<div class="px-it"><b>${esc(m.nom || m.email || 'Salarié')}</b><select data-afset="${esc(m.uid)}" data-nom="${esc(m.nom || '')}" style="margin-top:6px"><option value="">— Pas encore envoyé —</option><option${a.chantier === DEPOT.nom ? ' selected' : ''}>${esc(DEPOT.nom)}</option>${CH.map((c) => `<option${a.chantier === c.nom ? ' selected' : ''}>${esc(c.nom)}</option>`).join('')}${a.chantier && a.chantier !== DEPOT.nom && !CH.some((c) => c.nom === a.chantier) ? `<option selected>${esc(a.chantier)}</option>` : ''}</select>${a.chantier ? `<small>✅ Envoyé${a.t ? ' à ' + new Date(a.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}</small>` : ''}</div>`; }).join('');
  };
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-afday]'); if (!t) return; afDay = t.dataset.afday; CUSTOM.affect(); });
  document.addEventListener('change', async (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.afset || !owner) return; const f = arFs(), u = t.dataset.afset, v = t.value, id = 'affect/' + u + '_' + afDay;
    try {
      if (!v) { await f.doc(id).delete(); toast('Affectation retirée'); return; }
      const c = v === DEPOT.nom ? { adresse: DEPOT.adresse } : (list('chantiers').find((x) => x.nom === v) || {});
      await f.doc(id).set({ uid: u, nom: t.dataset.nom || '', chantier: v, adresse: c.adresse || '', jour: afDay, t: Date.now() });
      if (window.__nfPush) window.__nfPush(u, '📍 ' + (afDay === today() ? 'Aujourd\'hui' : 'Demain') + ' tu vas sur : ' + v + (c.adresse ? ' — ' + c.adresse : '') + (afDay === today() ? '. Pense à pointer en arrivant.' : ''), '#accueil');
      toast('Envoyé à ' + (t.dataset.nom || 'salarié'));
    } catch (er) { toast('Non enregistré'); }
  });
  /* ---------- factures fournisseurs payées (gérant) : liste par mois + relevé PDF ---------- */
  P.facpay = { t: 'Factures payées', ic: '💳', d: 'Factures fournisseurs réglées : relevé PDF du mois à envoyer', own: 1, custom: 1 };
  let fpMonth = today().slice(0, 7), fpEdit = null, fpData = null;
  const FP_SEED = [
    { id: 'fp20261216a', date: '2026-12-16', fournisseur: 'SCI LES ECRINS (Denis Le Priol)', facture: 'FAC26120028', dateFacture: '2026-12-01', montantFacture: '1477.34', paye: '1477.34', ref: 'FAC26120028 AS CLIMVENTIL', mode: 'Virement instantané', chantier: 'Loyer local + bureau Villeneuve-le-Roi (décembre)', note: '' },
    { id: 'fp20261216b', date: '2026-12-16', fournisseur: 'BETPLUX', facture: '2026-07-31-000382', dateFacture: '2026-07-31', montantFacture: '4320', paye: '4320', ref: 'FACTURE 2026-07-31-000382 / DOSSIER 200606763', mode: 'Virement instantané', chantier: 'Études CVC One School Lagny', note: 'Dossier de recouvrement 1640 finance réf. 200606763' },
    { id: 'fp20261216c', date: '2026-12-16', fournisseur: 'RULER', facture: 'FA260501588 + FA26061605', dateFacture: '2026-06-17', montantFacture: '30152.62', paye: '17741.98', ref: 'SMURFIT 260501588 26061605', mode: 'Virement', chantier: 'SMURFIT Saint-Mandé', note: 'Moins-values 6 815,64 € déduites. Facture ETIK FC0617 (5 595 €) retenue : solde de 5 595 € payé seulement après réception du paiement ETIK. Plus-values refusées.' },
  ];
  async function fpLoad() {
    if (fpData) return fpData;
    try { const d = await db.doc('config/facpay').get(); fpData = d.exists ? d.data() : { items: [] }; } catch (e) { fpData = { items: [] }; }
    if (!Array.isArray(fpData.items)) fpData.items = [];
    if (!fpData.seed20261216) { FP_SEED.forEach((x) => { if (!fpData.items.some((y) => y.id === x.id)) fpData.items.push(Object.assign({ cree: Date.now() }, x)); }); fpData.seed20261216 = true; await fpSave(); }
    return fpData;
  }
  async function fpSave() { fpData.maj = Date.now(); await db.doc('config/facpay').set(fpData); }
  const fpReste = (x) => Math.max(0, num(x.montantFacture) - num(x.paye));
  CUSTOM.facpay = async () => {
    if (!owner) return;
    sec.innerHTML = pageHead(P.facpay) + '<p class="mute">Chargement…</p>';
    const D = await fpLoad();
    if (fpEdit) return fpForm();
    const L = D.items.filter((x) => String(x.date || '').startsWith(fpMonth)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const tot = L.reduce((s, x) => s + num(x.paye), 0), att = D.items.filter((x) => fpReste(x) > 0.004);
    sec.innerHTML = pageHead(P.facpay)
      + `<div class="wk"><button class="btn" type="button" data-fpm="-1" aria-label="Mois précédent">‹</button><b>${esc(new Date(fpMonth + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</b><button class="btn" type="button" data-fpm="1" aria-label="Mois suivant">›</button></div>`
      + `<div class="px-sum">Payé ce mois : <b>${eur(tot)}</b> · ${L.length} facture${L.length > 1 ? 's' : ''}${att.length ? `<br>⏳ Reste à payer (paiements partiels) : <b>${eur(att.reduce((s, x) => s + fpReste(x), 0))}</b>` : ''}
        <button class="btn p w" type="button" data-fppdf style="margin-top:8px">📄 Relevé PDF du mois</button></div>`
      + `<button class="btn w" type="button" data-fpnew style="margin-bottom:10px">+ Ajouter une facture payée</button>`
      + (L.length ? L.map((x) => `<div class="px-it">${fpReste(x) > 0.004 ? tag('Partiel — reste ' + eur(fpReste(x)), 't-dep') : tag('Payée', 't-ent')}<b>${esc(x.fournisseur)} — ${eur(num(x.paye))}</b>
        <small>Facture ${esc(x.facture || '')}${x.dateFacture ? ' du ' + esc(fmtD(x.dateFacture)) : ''}${num(x.montantFacture) ? ' · montant ' + eur(num(x.montantFacture)) : ''}</small>
        <small>Payée le ${esc(fmtD(x.date))}${x.mode ? ' · ' + esc(x.mode) : ''}${x.ref ? ' · réf. ' + esc(x.ref) : ''}</small>${x.chantier ? `<small>🏗️ ${esc(x.chantier)}</small>` : ''}${x.note ? `<small>📝 ${esc(x.note)}</small>` : ''}
        <div class="row"><button class="btn" type="button" data-fpedit="${esc(x.id)}">Modifier</button></div></div>`).join('') : '<p class="mute">Aucune facture payée ce mois-ci.</p>');
  };
  function fpForm() {
    const x = fpEdit === 'new' ? { date: today(), mode: 'Virement' } : (fpData.items.find((y) => y.id === fpEdit) || {});
    const fi = (k, l, t = 'text', ex = '') => `<div class="f"><label for="fp-${k}">${l}</label><input id="fp-${k}" type="${t}" value="${esc(x[k] || '')}" ${ex}></div>`;
    sec.innerHTML = pageHead(P.facpay) + `<form class="card" id="fp-f">
      ${fi('fournisseur', 'Fournisseur *', 'text', 'required')}${fi('facture', 'N° de facture')}${fi('dateFacture', 'Date de la facture', 'date')}
      ${fi('montantFacture', 'Montant de la facture (€)', 'text', 'inputmode="decimal"')}${fi('paye', 'Montant payé (€) *', 'text', 'inputmode="decimal" required')}
      ${fi('date', 'Date du paiement *', 'date', 'required')}
      <div class="f"><label for="fp-mode">Mode de paiement</label><select id="fp-mode">${['Virement', 'Virement instantané', 'Prélèvement', 'Carte', 'Chèque', 'LCR', 'Espèces'].map((m) => `<option${x.mode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
      ${fi('ref', 'Référence du virement')}${fi('chantier', 'Chantier / objet')}
      <div class="f"><label for="fp-note">Note</label><textarea id="fp-note">${esc(x.note || '')}</textarea></div>
      <div class="row"><button class="btn p" type="submit" style="flex:1">Enregistrer</button><button class="btn" type="button" data-fpcancel>Annuler</button>${fpEdit !== 'new' ? '<button class="btn r" type="button" data-fpdel>Supprimer</button>' : ''}</div></form>`;
  }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-fpm],[data-fpnew],[data-fpedit],[data-fpcancel],[data-fpdel],[data-fppdf]'); if (!t || !owner) return;
    if (t.dataset.fpm) { const d = new Date(fpMonth + '-15'); d.setMonth(d.getMonth() + +t.dataset.fpm); fpMonth = d.toISOString().slice(0, 7); return CUSTOM.facpay(); }
    if (t.hasAttribute('data-fpnew')) { fpEdit = 'new'; return CUSTOM.facpay(); }
    if (t.dataset.fpedit) { fpEdit = t.dataset.fpedit; return CUSTOM.facpay(); }
    if (t.hasAttribute('data-fpcancel')) { fpEdit = null; return CUSTOM.facpay(); }
    if (t.hasAttribute('data-fpdel')) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; } fpData.items = fpData.items.filter((y) => y.id !== fpEdit); try { await fpSave(); toast('Supprimée'); } catch (er) { toast('Impossible'); } fpEdit = null; return CUSTOM.facpay(); }
    if (t.hasAttribute('data-fppdf')) return fpPdf();
  });
  document.addEventListener('submit', async (e) => {
    if (!e.target || e.target.id !== 'fp-f') return; e.preventDefault(); if (!owner) return;
    const v = (k) => (($('#fp-' + k) || {}).value || '').trim();
    const d = { fournisseur: v('fournisseur'), facture: v('facture'), dateFacture: v('dateFacture'), montantFacture: v('montantFacture').replace(',', '.'), paye: v('paye').replace(',', '.'), date: v('date'), mode: v('mode'), ref: v('ref'), chantier: v('chantier'), note: v('note') };
    if (!d.fournisseur || !num(d.paye) || !d.date) return toast('Fournisseur, montant payé et date obligatoires');
    if (!num(d.montantFacture)) d.montantFacture = d.paye;
    if (fpEdit === 'new') fpData.items.push(Object.assign({ id: 'fp' + Date.now(), cree: Date.now() }, d));
    else { const x = fpData.items.find((y) => y.id === fpEdit); if (x) Object.assign(x, d); }
    try { await fpSave(); toast('Enregistrée'); fpMonth = d.date.slice(0, 7); fpEdit = null; CUSTOM.facpay(); } catch (er) { toast('Enregistrement impossible'); }
  });
  async function fpPdf() {
    if (!dl) return toast('Téléchargement indisponible');
    const D = await fpLoad(), Lm = D.items.filter((x) => String(x.date || '').startsWith(fpMonth)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (!Lm.length) return toast('Aucune facture payée ce mois-ci');
    toast('Préparation du PDF…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const blue = L.rgb(.12, .39, .79), ink = L.rgb(.1, .13, .17), grey = L.rgb(.42, .45, .48), line = L.rgb(.86, .89, .91), soft = L.rgb(.93, .96, 1), PW = 841.89, PH = 595.28, M = 30, W = PW - 2 * M;
    const clean = (x) => String(x ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '').trim();
    const mois = new Date(fpMonth + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    let im = null; if (lg) { try { im = await doc.embedPng(lg); } catch (e) {} }
    let pg, t, n = 0;
    const txt = (x, X, top, sz = 9, f = F, col = ink, al) => { x = clean(x); const w = f.widthOfTextAtSize(x, sz); pg.drawText(x, { x: al === 'r' ? X - w : X, y: PH - top - sz * .8, size: sz, font: f, color: col }); };
    const fit = (x, sz, w, f = F) => { x = clean(x); while (x && f.widthOfTextAtSize(x, sz) > w) x = x.slice(0, -2); return x; };
    const C = [[M + 6, 'Payée le', 52], [M + 62, 'Fournisseur', 150], [M + 216, 'N° facture', 120], [M + 340, 'Réf. virement / objet', 230], [M + 574, 'Mode', 78], [PW - M - 96, 'Facture', 0, 'r'], [PW - M - 6, 'Payé', 0, 'r']];
    const newPage = () => {
      pg = doc.addPage([PW, PH]); n++;
      if (im) pg.drawImage(im, { x: M, y: PH - 86, width: 56, height: 56 });
      txt('AS CLIMVENTIL', 96, 30, 14, B, blue);
      ['8 avenue de la Carelle, 94290 Villeneuve-le-Roi', '06 99 09 58 97 - asclimventil@yahoo.com'].forEach((l, k) => txt(l, 96, 48 + k * 11, 8.5, F, grey));
      txt('RELEVÉ DES FACTURES FOURNISSEURS PAYÉES', PW - M, 30, 13, B, ink, 'r'); txt(mois.charAt(0).toUpperCase() + mois.slice(1), PW - M, 48, 11, F, grey, 'r');
      pg.drawLine({ start: { x: M, y: PH - 94 }, end: { x: PW - M, y: PH - 94 }, thickness: 1.2, color: blue });
      t = 104; pg.drawRectangle({ x: M, y: PH - t - 18, width: W, height: 18, color: blue });
      C.forEach(([x, l, , al]) => txt(l, x, t + 5, 8.5, B, L.rgb(1, 1, 1), al)); t += 22;
    };
    newPage();
    let tf = 0, tp = 0;
    Lm.forEach((x, i) => {
      const extra = [x.chantier, x.note].filter(Boolean).join(' — ');
      if (t + 34 > PH - 50) newPage();
      if (i % 2) pg.drawRectangle({ x: M, y: PH - t - (extra ? 28 : 16), width: W, height: extra ? 28 : 16, color: soft });
      txt(fmtD(x.date), C[0][0], t + 3); txt(fit(x.fournisseur, 9, C[1][2], B), C[1][0], t + 3, 9, B); txt(fit(x.facture, 9, C[2][2]), C[2][0], t + 3); txt(fit(x.ref, 9, C[3][2]), C[3][0], t + 3); txt(fit(x.mode, 9, C[4][2]), C[4][0], t + 3);
      txt(eur(num(x.montantFacture)), C[5][0], t + 3, 9, F, ink, 'r'); txt(eur(num(x.paye)), C[6][0], t + 3, 9, B, ink, 'r');
      if (extra) txt(fit(extra, 8, W - 70, F), C[1][0], t + 16, 8, F, grey);
      t += extra ? 30 : 18; pg.drawLine({ start: { x: M, y: PH - t + 2 }, end: { x: PW - M, y: PH - t + 2 }, thickness: .5, color: line });
      tf += num(x.montantFacture); tp += num(x.paye);
    });
    if (t + 40 > PH - 50) newPage();
    t += 8; pg.drawRectangle({ x: PW - M - 300, y: PH - t - 22, width: 300, height: 22, color: soft });
    txt('TOTAL PAYÉ DU MOIS', PW - M - 292, t + 7, 10, B, blue); txt(eur(tp), PW - M - 6, t + 6, 11, B, ink, 'r');
    t += 28; txt(Lm.length + ' facture' + (Lm.length > 1 ? 's' : '') + ' · total des factures ' + eur(tf) + (tf - tp > 0.004 ? ' · reste à payer ' + eur(tf - tp) : ''), PW - M - 6, t, 8.5, F, grey, 'r');
    doc.getPages().forEach((p2, i) => { pg = p2; txt('AS CLIMVENTIL SASU au capital de 30 000 € - SIRET 895 116 002 00018 - TVA FR18895116002', M, PH - 24, 7, F, grey); txt('Page ' + (i + 1) + ' / ' + n, PW - M, PH - 24, 7, F, grey, 'r'); });
    const out = await doc.save();
    await dl.save({ filename: safeName('Factures payees ' + fpMonth) + '.pdf', data: new Blob([out], { type: 'application/pdf' }), text: 'Bonjour,\n\nVeuillez trouver ci-joint le relevé des factures fournisseurs payées en ' + mois + '.\n\nCordialement,\nAS CLIMVENTIL' });
  }
  P.epi = { t: 'EPI du jour', ic: '🦺', d: 'Qui a confirmé ses EPI ce matin, et ce qui manque', own: 1, custom: 1 };
  let epDay = today();
  CUSTOM.epi = () => {
    const f = arFs(); if (!f) return;
    if (CUSTOM.epi.on !== epDay) { CUSTOM.epi.on = epDay; if (CUSTOM.epi.un) CUSTOM.epi.un(); CUSTOM.epi.un = f.collection('epi').where('jour', '==', epDay).onSnapshot((s) => { cache.epiday = s.docs.map((d) => d.data()); if (location.hash === '#plus/epi' && !sec.hidden) CUSTOM.epi(); }, () => {}); }
    const M = (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid && !/c[ée]line/i.test(m.nom || '')), E = cache.epiday || [];
    sec.innerHTML = pageHead(P.epi) + `<div class="wk"><button class="btn" type="button" data-epday="-1">‹</button><b>${esc(fmtD(epDay))}</b><button class="btn" type="button" data-epday="1">›</button></div>` +
      M.map((m) => { const x = E.find((y) => y.uid === m.uid);
        if (!x) return `<div class="px-it"><b>${esc(m.nom)}</b><small>⏳ Pas encore confirmé</small></div>`;
        const mq = Object.keys(x.ok || {}).filter((k) => !x.ok[k]);
        return `<div class="px-it" style="${mq.length ? 'border:2px solid #c62828' : ''}"><b>${esc(m.nom)}</b><small>${mq.length ? '⚠️ Il manque :' : '✅ Tous les EPI'} ${x.t && x.t.toDate ? '— ' + x.t.toDate().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}</small>${mq.map((k) => `<small style="color:#c62828">${esc(epiLbl(k))} : « ${esc((x.pourquoi || {})[k] || '')} »</small>`).join('')}${Object.keys(x.ok || {}).filter((k) => x.ok[k] === 'na').length ? `<small class="mute">➖ Pas besoin aujourd'hui : ${Object.keys(x.ok).filter((k) => x.ok[k] === 'na').map((k) => esc(epiLbl(k).replace(/^\S+ /, ''))).join(', ')}</small>` : ''}</div>`; }).join('');
  };
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-epday]'); if (!t) return; const d = new Date(epDay + 'T12:00'); d.setDate(d.getDate() + (+t.dataset.epday)); epDay = iso(d); CUSTOM.epi(); });
  P.arrivees = { t: 'Arrivées sur chantier', ic: '📍', d: 'Heure réelle d\'arrivée et de départ, et si le salarié était bien sur place', own: 1, custom: 1 };
  CUSTOM.arrivees = () => {
    const L = (cache.arall || []).filter((x) => x.jour === arDay).sort((a, b) => ((a.t && a.t.seconds) || 0) - ((b.t && b.t.seconds) || 0));
    const H = (cache.heures || []).filter((h) => h.date === arDay);
    sec.innerHTML = pageHead(P.arrivees) + `<div class="wk"><button class="btn" type="button" data-arday="-1" aria-label="Jour précédent">‹</button><b>${esc(new Date(arDay + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</b><button class="btn" type="button" data-arday="1" aria-label="Jour suivant">›</button></div>
      <p class="mute">Heure donnée par le serveur (le salarié ne peut pas la changer). La distance est calculée entre sa position et l'adresse du chantier.</p>` +
      (L.length ? L.map((x) => { const h = H.find((y) => rtN(y.technicien).split(' ')[0] === rtN(x.nom).split(' ')[0] || rtN(x.nom).includes(rtN(y.technicien)));
        return `<div class="px-it">${tag(x.type === 'depart' ? 'Départ ' + arTime(x) : 'Arrivée ' + arTime(x), x.type === 'depart' ? '' : 't-ent')}<b>${esc(x.nom)}</b><small>${esc(x.chantier)}</small><small data-ardist="${esc(x.id)}">${x.sansPos ? '⚠️ Position refusée sur le téléphone' : 'Calcul de la distance…'}</small>${h ? `<small class="mute">Pointage saisi : ${esc(h.debut)} – ${esc(h.fin)}</small>` : ''}${x.lat ? `<a class="btn" style="margin-top:6px;text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}">Voir sur la carte</a>` : ''}</div>`; }).join('')
        : '<div class="empty">Aucun pointage d\'arrivée ce jour-là.</div>');
    L.filter((x) => x.lat).forEach(async (x) => { const p = await arPlace(x.chantier), el = document.querySelector(`[data-ardist="${CSS.escape(x.id)}"]`); if (!el) return;
      if (!p) { el.textContent = 'Adresse du chantier introuvable : position enregistrée (voir la carte)'; return; }
      const m = arDist(x.lat, x.lng, p.lat, p.lng), ok = m <= 300 + (x.acc || 0); el.innerHTML = (ok ? '✅ Sur le chantier' : '⚠️ Loin du chantier') + ' — ' + (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' km') + ' de l\'adresse' + (x.acc ? ' (précision ± ' + x.acc + ' m)' : ''); el.style.color = ok ? '' : '#c62828'; });
  };
  document.addEventListener('change', (e) => { const t = e.target; if (!t.name || !t.name.startsWith('epi_')) return; const w = document.querySelector(`[data-epiwhy="${t.name.slice(4)}"]`); if (w) { w.hidden = t.value !== '0'; if (!w.hidden) w.focus(); } });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'epi-f') return; e.preventDefault(); const fm = e.target, f = arFs(); if (!f) return;
    const ok = {}, pq = {};
    for (const [k, l] of EPI) { const r = fm.querySelector(`input[name="epi_${k}"]:checked`); if (!r) return toast('Réponds pour : ' + l.replace(/^\S+ /, '')); ok[k] = r.value === '1' ? true : r.value === 'na' ? 'na' : false; if (!ok[k]) { const w = fm.querySelector(`[data-epiwhy="${k}"]`), v = (w.value || '').trim(); if (v.length < 3) { w.hidden = false; w.focus(); return toast('Explique pourquoi tu n\'as pas : ' + l.replace(/^\S+ /, '')); } pq[k] = v.slice(0, 300); } }
    if (!arNom) { try { const m = await f.doc('membres/' + uid).get(); arNom = (m.exists && m.data().nom) || email || 'Salarié'; } catch (er) { arNom = email || 'Salarié'; } }
    const complet = Object.values(ok).every(Boolean);
    try {
      await f.doc('epi/' + uid + '_' + today()).set({ uid, nom: arNom, jour: today(), ok, pourquoi: pq, complet, t: firebase.firestore.FieldValue.serverTimestamp() });
      if (!complet && window.__nfPush) window.__nfPush('owner', '🦺 ' + arNom + ' n\'a pas : ' + Object.keys(pq).map((k) => epiLbl(k).replace(/^\S+ /, '') + ' (' + pq[k] + ')').join(', '), '#plus/epi');
      toast(complet ? 'EPI confirmés, bon chantier !' : 'Enregistré, le patron est prévenu');
    } catch (er) { toast('Non enregistré : vérifie la connexion'); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-arswitch]'); if (!t) return;
    const mine = (cache.armine || []).filter((x) => x.jour === today()), last = mine[mine.length - 1], af = cache.affme;
    if (!last || !af) return; t.disabled = true;
    await arPoint('depart', null, last.chantier); await arPoint('arrivee', null, af.chantier); t.disabled = false;
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ar],[data-arday]'); if (!t) return;
    if (t.dataset.ar) { arPoint(t.dataset.ar, t); return; }
    if (t.dataset.arday) { const d = new Date(arDay + 'T12:00'); d.setDate(d.getDate() + (+t.dataset.arday)); arDay = iso(d); CUSTOM.arrivees(); }
  });
  /* ---------- remise des EPI signée : le patron prépare, le salarié coche « Lu et approuvé » et signe sur son téléphone ---------- */
  const ER_ITEMS = [['casque', 'Casque de chantier'], ['chaussures', 'Chaussures de sécurité S3'], ['gants', 'Gants de manutention'], ['gantsfroid', 'Gants anti-froid (manipulation fluide)'], ['lunettes', 'Lunettes de protection'], ['auditif', 'Protections auditives'], ['gilet', 'Gilet haute visibilité'], ['masque', 'Masque anti-poussière FFP2'], ['harnais', 'Harnais + longe (travail en hauteur)'], ['vetements', 'Vêtements de travail']];
  const ER_MOTIFS = ['Première dotation', 'Remplacement (usure)', 'Remplacement (casse)', 'Remplacement (perte)', 'Complément'];
  const ER_ENG = ['les porter sur chaque chantier, pendant toute la durée du travail ;', 'en prendre soin et les garder sur moi, pas oubliés dans un camion ou sur un chantier ;', 'signaler le jour même à mon employeur tout EPI perdu, cassé ou usé, avec ce qui s\'est passé ;', 'restituer ces équipements en cas de départ de la société.'];
  const ER_PATRON = 'André Filipe GOUVEIA DA SILVA';
  P.epiremise = { t: 'Documents et EPI à signer', ic: '✍️', d: 'Remise des EPI, comptes rendus, notes : le salarié coche « Lu et approuvé » et signe sur son téléphone, tu reçois le PDF signé', custom: 1 };
  const erTitle = (x) => x.kind === 'doc' ? (x.titre || 'Document') : (x.motif || 'Remise d\'EPI') + ' du ' + fmtD(x.date);
  let erList = [], erOn = false, erForm = null;
  const erPending = () => owner ? 0 : erList.filter((x) => x.statut !== 'signe').length;
  const erT = (ms) => { if (!ms) return ''; const d = new Date(ms); return d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  function erWatch() {
    const f = arFs(); if (!f || erOn || !uid) return; erOn = true;
    const q = owner ? f.collection('interventions').where('epiRemise', '==', true) : f.collection('interventions').where('auteur', '==', uid).where('epiRemise', '==', true);
    q.onSnapshot((s) => { erList = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.cree || 0) - (a.cree || 0)); if (location.hash === '#plus/epiremise' && !sec.hidden && !erForm) CUSTOM.epiremise(); else refresh(); }, () => { erOn = false; });
  }
  const erBanner = () => { const n = erPending(); return n ? `<button class="px-msg" type="button" data-pxgo="epiremise" style="width:100%;text-align:left;border:2px solid #1565c0;cursor:pointer"><b style="font-size:18px">✍️ ${n > 1 ? n + ' documents' : 'Un document'} à signer</b><small>Lis le document, coche « Lu et approuvé » et signe avec le doigt.</small></button>` : ''; };
  /* pavé de signature au doigt */
  function erPad(id, label) {
    return `<div class="f"><label>${esc(label)}</label><canvas data-erpad="${id}" width="600" height="220" style="width:100%;height:150px;border:2px dashed var(--line);border-radius:10px;background:#fff;touch-action:none"></canvas><button class="btn" type="button" data-erclr="${id}" style="margin-top:6px">Effacer</button></div>`;
  }
  const erPads = {};
  function erPadInit() {
    document.querySelectorAll('[data-erpad]').forEach((c) => {
      if (c._on) return; c._on = 1; const g = c.getContext('2d'), k = c.dataset.erpad; erPads[k] = { c, used: false };
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0d2a6b';
      let dn = false; const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
      c.addEventListener('pointerdown', (e) => { dn = true; c.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + .1, y + .1); g.stroke(); erPads[k].used = true; e.preventDefault(); });
      c.addEventListener('pointermove', (e) => { if (!dn) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); e.preventDefault(); });
      const up = () => { dn = false; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
  }
  const erSig = (k) => { const p = erPads[k]; return p && p.used ? p.c.toDataURL('image/png') : ''; };
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-erclr]'); if (!t) return; const p = erPads[t.dataset.erclr]; if (!p) return; const g = p.c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, p.c.width, p.c.height); p.used = false; });

  CUSTOM.epiremise = () => {
    erWatch();
    if (erForm && ($('#er-f') || $('#er-sf'))) return;
    if (erForm && erForm.kind === 'new' && owner) return erNewForm();
    if (erForm && erForm.kind === 'docnew' && owner) return erDocForm();
    if (erForm && erForm.kind === 'sign' && !owner) return erSignForm(erForm.id);
    if (!owner) {
      const todo = erList.filter((x) => x.statut !== 'signe'), done = erList.filter((x) => x.statut === 'signe');
      sec.innerHTML = pageHead({ t: '✍️ Mes documents à signer' }) + `<p class="mute">Les documents et remises d'EPI à signer. Une fois signé, le document reste ici et le patron le reçoit.</p>` +
        (todo.length ? '<h3>À signer</h3>' + todo.map((x) => `<div class="px-it" style="border:2px solid #1565c0"><b>${x.kind === 'doc' ? '📄 ' : '🦺 '}${esc(erTitle(x))}</b><small>${x.kind === 'doc' ? 'Envoyé le ' + esc(fmtD(x.date)) : (x.items || []).length + ' équipement(s) : ' + esc((x.items || []).map((i) => i.l).join(', '))}</small><button class="btn p w sm-big" type="button" data-ersign="${esc(x.id)}" style="margin-top:8px">✍️ Vérifier et signer</button></div>`).join('') : '') +
        (done.length ? '<h3>Signées</h3>' + done.map((x) => `<div class="px-it"><b>✅ ${esc(erTitle(x))}</b><small>Signée le ${esc(erT(x.signeMs))}</small><button class="btn" type="button" data-erview="${esc(x.id)}" style="margin-top:6px">👁️ Voir le document signé</button></div>`).join('') : '') +
        (!erList.length ? '<div class="empty">Aucun document à signer pour l\'instant.</div>' : '');
      return;
    }
    const M = (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid && !/c[ée]line/i.test(m.nom || ''));
    sec.innerHTML = pageHead(P.epiremise) + `<div class="row" style="gap:8px;margin-bottom:12px"><button class="btn p" type="button" data-ernew style="flex:1">🦺 Remise d'EPI</button><button class="btn p" type="button" data-erdocnew style="flex:1">📄 Document à signer</button></div>` +
      (M.length ? `<div class="px-sum">${M.map((m) => { const L = erList.filter((x) => x.auteur === m.uid), s = L.filter((x) => x.statut === 'signe').length; return `<b>${esc(m.nom)}</b> : ${s} signée(s)${L.length - s ? ', <span style="color:#e65100">' + (L.length - s) + ' en attente</span>' : ''}`; }).join(' · ')}</div>` : '') +
      (erList.length ? erList.map((x) => `<div class="px-it" style="${x.statut === 'signe' ? '' : 'border:2px solid #ff9800'}"><b>${esc(x.nom)} — ${x.kind === 'doc' ? '📄 ' : '🦺 '}${esc(erTitle(x))}</b><small>${x.kind === 'doc' ? 'Envoyé le ' + esc(fmtD(x.date)) : esc((x.items || []).map((i) => i.l + (i.taille ? ' (T. ' + i.taille + ')' : '') + (+i.qte > 1 ? ' x' + i.qte : '')).join(', '))}</small>
        <small style="color:${x.statut === 'signe' ? '#2e7d32' : '#e65100'}">${x.statut === 'signe' ? '✅ Lu et approuvé, signé le ' + esc(erT(x.signeMs)) : '⏳ En attente de la signature du salarié'}</small>
        <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${x.statut === 'signe' ? `<button class="btn p" type="button" data-erpdf="${esc(x.id)}">📄 PDF signé</button>` : `<button class="btn" type="button" data-errel="${esc(x.id)}">🔔 Relancer</button>`}<button class="btn r" type="button" data-erdel="${esc(x.id)}">Supprimer</button></div></div>`).join('') : '<div class="empty">Rien pour l\'instant.</div>');
  };
  function erNewForm() {
    const M = (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid && !/c[ée]line/i.test(m.nom || ''));
    sec.innerHTML = pageHead(P.epiremise) + `<form class="card" id="er-f">
      <div class="f"><label>Salarié</label><select id="er-who"><option value="">— choisir —</option>${M.map((m) => `<option value="${esc(m.uid)}">${esc(m.nom || 'Salarié')}</option>`).join('')}</select></div>
      <div class="f"><label>Date de remise</label><input type="date" id="er-date" value="${today()}"></div>
      <div class="f"><label>Motif</label><select id="er-motif">${ER_MOTIFS.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
      <label class="ck" style="font-weight:600"><input type="checkbox" id="er-min" style="width:22px;height:22px"> Apprenti mineur : un parent signe aussi</label>
      <h3 style="margin-top:12px">EPI remis</h3>
      ${ER_ITEMS.map(([k, l]) => `<div style="border-top:1px solid var(--line);padding:8px 0"><label class="ck" style="border:0;padding:0"><input type="checkbox" data-erk="${k}" style="width:22px;height:22px"> ${esc(l)}</label><div class="row" style="gap:6px;margin-top:4px"><input data-ert="${k}" placeholder="Taille" style="flex:1"><input data-erq="${k}" type="number" min="1" value="1" style="width:80px" aria-label="Quantité"></div></div>`).join('')}
      <div style="border-top:1px solid var(--line);padding:8px 0"><input id="er-autre" placeholder="Autre EPI (facultatif)"><div class="row" style="gap:6px;margin-top:4px"><input id="er-autre-t" placeholder="Taille" style="flex:1"><input id="er-autre-q" type="number" min="1" value="1" style="width:80px" aria-label="Quantité"></div></div>
      ${erPad('patron', 'Ta signature (pour AS CLIMVENTIL)')}
      <p class="mute">Le cachet de la société et ta signature sont ajoutés sur le PDF. Le salarié reçoit une notification pour vérifier et signer.</p>
      <div class="row"><button class="btn p" type="submit" style="flex:1">📨 Envoyer au salarié pour signature</button><button class="btn" type="button" data-ercancel>Annuler</button></div></form>`;
    erPadInit();
  }
  function erDocForm() {
    const M = (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid && !/c[ée]line/i.test(m.nom || ''));
    sec.innerHTML = pageHead(P.epiremise) + `<form class="card" id="er-df">
      <div class="f"><label>Titre</label><input id="er-dti" placeholder="Ex. : Compte rendu de la réunion du 18/12/2026"></div>
      <div class="f"><label>Texte du document (le salarié le lit avant de signer)</label><textarea id="er-dtx" rows="12"></textarea></div>
      <h3>Salariés qui doivent signer</h3>${M.map((m) => `<div style="border-top:1px solid var(--line);padding:6px 0"><label class="ck" style="border:0;padding:0"><input type="checkbox" data-erdu="${esc(m.uid)}" style="width:22px;height:22px"> ${esc(m.nom || 'Salarié')}</label><label style="font-size:13px;display:flex;gap:6px;align-items:center;margin-left:30px"><input type="checkbox" data-erdp="${esc(m.uid)}"> apprenti mineur : un parent signe aussi</label></div>`).join('')}
      ${erPad('patron', 'Ta signature (pour AS CLIMVENTIL)')}
      <div class="row"><button class="btn p" type="submit" style="flex:1">📨 Envoyer pour signature</button><button class="btn" type="button" data-ercancel>Annuler</button></div></form>`;
    erPadInit();
  }
  function erSignForm(id) {
    const x = erList.find((y) => y.id === id); if (!x) { erForm = null; return CUSTOM.epiremise(); }
    if (x.kind === 'doc') {
      sec.innerHTML = pageHead({ t: '✍️ Document à signer' }) + `<form class="card" id="er-sf" data-id="${esc(id)}"><h3 style="margin-top:0">${esc(x.titre || 'Document')}</h3>
        ${String(x.texte || '').split(/\n\s*\n/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
        <p class="mute">De : ${esc(x.patron || ER_PATRON)}, Président d'AS CLIMVENTIL — le ${esc(fmtD(x.date))}</p>
        <label class="ck" style="font-weight:700;font-size:17px"><input type="checkbox" id="er-lu" style="width:26px;height:26px"> Lu et approuvé</label>
        ${erPad('sal', 'Ma signature')}
        ${x.mineur ? `<h3>Parent (apprenti mineur)</h3><div class="f"><label>Nom et prénom du parent</label><input id="er-pnom"></div><label class="ck"><input type="checkbox" id="er-plu" style="width:22px;height:22px"> Lu et approuvé (parent)</label>${erPad('parent', 'Signature du parent')}` : ''}
        <div class="row"><button class="btn p sm-big" type="submit" style="flex:1">✍️ Je signe</button><button class="btn" type="button" data-ercancel>Plus tard</button></div></form>`;
      return erPadInit();
    }
    sec.innerHTML = pageHead({ t: '✍️ Remise d\'EPI à signer' }) + `<form class="card" id="er-sf" data-id="${esc(id)}">
      <p><b>AS CLIMVENTIL</b> te remet gratuitement, le ${esc(fmtD(x.date))} (${esc(x.motif || 'remise')}) :</p>
      ${(x.items || []).map((i) => `<div class="px-it" style="margin:4px 0">✅ <b>${esc(i.l)}</b>${i.taille ? ' — taille ' + esc(i.taille) : ''}${+i.qte > 1 ? ' — quantité ' + esc(i.qte) : ''}</div>`).join('')}
      <h3 style="margin-top:12px">Mon engagement</h3><p>Je reconnais avoir reçu ces équipements en bon état. Je m'engage à :</p><ol>${ER_ENG.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <p>Je sais que le non-port des EPI, ou leur perte répétée par négligence, peut entraîner une sanction disciplinaire.</p>
      <label class="ck" style="font-weight:700;font-size:17px"><input type="checkbox" id="er-lu" style="width:26px;height:26px"> Lu et approuvé</label>
      ${erPad('sal', 'Ma signature')}
      ${x.mineur ? `<h3>Parent (apprenti mineur)</h3><div class="f"><label>Nom et prénom du parent</label><input id="er-pnom"></div><label class="ck"><input type="checkbox" id="er-plu" style="width:22px;height:22px"> Lu et approuvé (parent)</label>${erPad('parent', 'Signature du parent')}` : ''}
      <div class="row"><button class="btn p sm-big" type="submit" style="flex:1">✍️ Je signe</button><button class="btn" type="button" data-ercancel>Plus tard</button></div></form>`;
    erPadInit();
  }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ernew],[data-erdocnew],[data-ercancel],[data-ersign],[data-erview],[data-erpdf],[data-errel],[data-erdel]'); if (!t) return;
    if (t.hasAttribute('data-ernew')) { erForm = { kind: 'new' }; return erNewForm(); }
    if (t.hasAttribute('data-erdocnew')) { erForm = { kind: 'docnew' }; return erDocForm(); }
    if (t.hasAttribute('data-ercancel')) { erForm = null; return CUSTOM.epiremise(); }
    if (t.dataset.ersign) { erForm = { kind: 'sign', id: t.dataset.ersign }; return erSignForm(t.dataset.ersign); }
    if (t.dataset.erview) return erView(t.dataset.erview);
    if (t.dataset.erpdf) return erPdf(t.dataset.erpdf);
    const x = erList.find((y) => y.id === (t.dataset.errel || t.dataset.erdel)); if (!x) return;
    if (t.dataset.errel) { if (window.__nfPush) window.__nfPush(x.auteur, '✍️ Rappel : tu as un document à signer dans l\'appli : ' + erTitle(x), '#plus/epiremise'); return toast('Relance envoyée à ' + x.nom); }
    if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; }
    try { await arFs().doc('interventions/' + x.id).delete(); toast('Remise supprimée'); } catch (er) { toast('Suppression impossible'); }
  });
  document.addEventListener('submit', async (e) => {
    const fm = e.target; if (!fm || (fm.id !== 'er-f' && fm.id !== 'er-sf' && fm.id !== 'er-df')) return; e.preventDefault(); const f = arFs(); if (!f) return toast('Connexion requise');
    if (fm.id === 'er-df') {
      const titre = $('#er-dti').value.trim(), texte = $('#er-dtx').value.trim(), who = [...fm.querySelectorAll('[data-erdu]:checked')].map((c) => c.dataset.erdu);
      if (!titre || texte.length < 10) return toast('Titre et texte obligatoires'); if (!who.length) return toast('Choisis au moins un salarié');
      const sp = erSig('patron'); if (!sp) return toast('Signe dans le cadre avant d\'envoyer');
      try {
        for (const w of who) { const m = (cache.rtmembres || []).find((y) => y.uid === w) || {}; await f.collection('interventions').doc().set({ epiRemise: true, kind: 'doc', type: 'Document à signer', auteur: w, nom: m.nom || 'Salarié', date: today(), titre: titre.slice(0, 120), texte: texte.slice(0, 20000), mineur: !!(fm.querySelector(`[data-erdp="${w}"]`) || {}).checked, sigPatron: sp, patron: ER_PATRON, cree: Date.now(), statut: 'a_signer' }); if (window.__nfPush) window.__nfPush(w, '✍️ Document à signer : ' + titre.slice(0, 80), '#plus/epiremise'); }
        erForm = null; toast('Envoyé pour signature'); CUSTOM.epiremise();
      } catch (er) { toast('Envoi impossible : vérifie la connexion'); }
      return;
    }
    if (fm.id === 'er-f') {
      const who = $('#er-who').value, m = (cache.rtmembres || []).find((y) => y.uid === who); if (!who || !m) return toast('Choisis le salarié');
      const items = [];
      ER_ITEMS.forEach(([k, l]) => { if (fm.querySelector(`[data-erk="${k}"]`).checked) items.push({ k, l, taille: fm.querySelector(`[data-ert="${k}"]`).value.trim().slice(0, 20), qte: Math.max(1, +fm.querySelector(`[data-erq="${k}"]`).value || 1) }); });
      const au = $('#er-autre').value.trim(); if (au) items.push({ k: 'autre', l: au.slice(0, 60), taille: $('#er-autre-t').value.trim().slice(0, 20), qte: Math.max(1, +$('#er-autre-q').value || 1) });
      if (!items.length) return toast('Coche au moins un EPI');
      const sp = erSig('patron'); if (!sp) return toast('Signe dans le cadre avant d\'envoyer');
      const date = $('#er-date').value || today(), ref = f.collection('interventions').doc();
      try {
        await ref.set({ epiRemise: true, type: 'Remise EPI', auteur: who, nom: m.nom || 'Salarié', date, motif: $('#er-motif').value, mineur: $('#er-min').checked, items, sigPatron: sp, patron: ER_PATRON, cree: Date.now(), statut: 'a_signer' });
        if (window.__nfPush) window.__nfPush(who, '✍️ Le patron t\'a remis des EPI : vérifie la liste et signe dans l\'appli', '#plus/epiremise');
        erForm = null; toast('Envoyé à ' + (m.nom || 'le salarié') + ' pour signature'); CUSTOM.epiremise();
      } catch (er) { toast('Envoi impossible : vérifie la connexion'); }
      return;
    }
    const x = erList.find((y) => y.id === fm.dataset.id); if (!x) return;
    if (!$('#er-lu').checked) return toast('Coche « Lu et approuvé »');
    const ss = erSig('sal'); if (!ss) return toast('Signe dans le cadre');
    const upd = { luApprouve: true, sigSal: ss, signeMs: Date.now(), signeLe: firebase.firestore.FieldValue.serverTimestamp(), statut: 'signe', appareil: String(navigator.userAgent || '').slice(0, 160) };
    if (x.mineur) {
      const pn = $('#er-pnom').value.trim(), sp = erSig('parent');
      if (pn.length < 3) return toast('Nom et prénom du parent'); if (!$('#er-plu').checked) return toast('Le parent coche « Lu et approuvé »'); if (!sp) return toast('Signature du parent');
      Object.assign(upd, { parentNom: pn.slice(0, 60), sigParent: sp, parentLu: true });
    }
    try {
      await f.doc('interventions/' + x.id).update(upd);
      if (window.__nfPush) window.__nfPush('owner', '✍️ ' + (x.nom || 'Un salarié') + ' a signé (lu et approuvé) : ' + erTitle(x), '#plus/epiremise');
      erForm = null; toast('Signé, merci ! Le patron a reçu le document.'); CUSTOM.epiremise();
    } catch (er) { toast('Signature non enregistrée : vérifie la connexion'); }
  });
  /* le salarié voit son document signé dans l'appli */
  function erView(id) {
    const x = erList.find((y) => y.id === id); if (!x) return;
    if (x.kind === 'doc') {
      sec.innerHTML = pageHead({ t: '📄 Document signé' }) + `<div class="card" style="background:#fff;color:#111"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111;padding-bottom:6px"><img src="logo.png" alt="" style="height:44px"><small style="text-align:right">AS CLIMVENTIL — SASU au capital de 30 000 €<br>SIRET 895 116 002 00018</small></div>
        <h3>${esc(x.titre)}</h3>${String(x.texte || '').split(/\n\s*\n/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
        <p><b>${esc(x.nom)} — lu et approuvé</b>, signé le ${esc(erT(x.signeMs))}</p><img src="${esc(x.sigSal || '')}" alt="Signature" style="max-width:220px;border:1px solid #ddd">
        ${x.mineur && x.sigParent ? `<p><b>Parent : ${esc(x.parentNom || '')}</b> — lu et approuvé</p><img src="${esc(x.sigParent)}" alt="" style="max-width:220px;border:1px solid #ddd">` : ''}
        <p>Pour AS CLIMVENTIL : ${esc(x.patron || ER_PATRON)}, Président</p>${x.sigPatron ? `<img src="${esc(x.sigPatron)}" alt="" style="max-width:220px;border:1px solid #ddd">` : ''}</div><button class="btn w" type="button" data-pxgo="epiremise" style="margin-top:10px">‹ Retour</button>`;
      return;
    }
    sec.innerHTML = pageHead({ t: '📄 Remise d\'EPI signée' }) + `<div class="card" style="background:#fff;color:#111">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111;padding-bottom:6px"><img src="logo.png" alt="" style="height:44px"><small style="text-align:right">AS CLIMVENTIL — SASU au capital de 30 000 €<br>SIRET 895 116 002 00018</small></div>
      <h3 style="text-align:center">Fiche de remise des EPI</h3>
      <p>Salarié : <b>${esc(x.nom)}</b><br>Date de remise : <b>${esc(fmtD(x.date))}</b> — ${esc(x.motif || '')}</p>
      ${(x.items || []).map((i) => `<div style="border-bottom:1px solid #ddd;padding:4px 0">☑ ${esc(i.l)}${i.taille ? ' — T. ' + esc(i.taille) : ''}${+i.qte > 1 ? ' — x' + esc(i.qte) : ''}</div>`).join('')}
      <p style="margin-top:10px">Je reconnais avoir reçu gratuitement ces équipements en bon état et je m'engage à :</p><ol>${ER_ENG.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <p><b>Lu et approuvé</b> — signé le ${esc(erT(x.signeMs))}</p><img src="${esc(x.sigSal || '')}" alt="Signature" style="max-width:220px;border:1px solid #ddd">
      ${x.mineur && x.sigParent ? `<p><b>Parent : ${esc(x.parentNom || '')}</b> — lu et approuvé</p><img src="${esc(x.sigParent)}" alt="Signature du parent" style="max-width:220px;border:1px solid #ddd">` : ''}
      <p style="margin-top:10px">Pour AS CLIMVENTIL : ${esc(x.patron || ER_PATRON)}, Président</p><img src="${esc(x.sigPatron || '')}" alt="Signature" style="max-width:220px;border:1px solid #ddd">
      <div style="display:inline-block;border:3px double #1565c0;color:#1565c0;padding:6px 10px;margin-top:8px;transform:rotate(-3deg);font-size:12px;text-align:center"><b>AS CLIMVENTIL</b><br>3 rue du Mont Cassin<br>94480 Ablon-sur-Seine<br>SIRET 895 116 002 00018</div></div>
      <button class="btn w" type="button" data-pxgo="epiremise" style="margin-top:10px">‹ Retour</button>`;
  }
  /* le PDF signé pour le patron */
  async function erDocPdf(x) {
    toast('Préparation du PDF…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const ink = L.rgb(.1, .13, .17), grey = L.rgb(.42, .45, .48), line = L.rgb(.75, .78, .8), stamp = L.rgb(.08, .34, .75), PW = 595.28, PH = 841.89, M = 46;
    const clean = (s) => String(s ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '').trim();
    const wrap = (s, sz, w, f = F) => { const out = []; let cur = ''; clean(s).split(/\s+/).forEach((wd) => { const tr = cur ? cur + ' ' + wd : wd; if (f.widthOfTextAtSize(tr, sz) > w && cur) { out.push(cur); cur = wd; } else cur = tr; }); if (cur) out.push(cur); return out; };
    let im = null; if (lg) { try { im = await doc.embedPng(lg); } catch (e) {} }
    let pg, t;
    const txt = (s, X, top, sz = 10, f = F, col = ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? X - w : X, y: PH - top - sz * .8, size: sz, font: f, color: col }); };
    const page = () => { pg = doc.addPage([PW, PH]); if (im) pg.drawImage(im, { x: M, y: PH - 84, width: 48, height: 48 }); txt('AS CLIMVENTIL', PW - M, 40, 13, B, ink, 'r'); txt('SASU au capital de 30 000 € - SIRET 895 116 002 00018', PW - M, 57, 7.5, F, grey, 'r'); txt('3 rue du Mont Cassin, 94480 Ablon-sur-Seine - 8 av. de la Carelle, 94290 Villeneuve-le-Roi', PW - M, 67, 7.5, F, grey, 'r'); pg.drawLine({ start: { x: M, y: PH - 92 }, end: { x: PW - M, y: PH - 92 }, thickness: 1, color: ink }); t = 108; };
    const need = (h) => { if (t + h > PH - 70) page(); };
    page();
    wrap(x.titre, 12, PW - 2 * M, B).forEach((l) => { txt(l, M, t, 12, B); t += 16; }); t += 4;
    txt('Destinataire : ' + x.nom + ' - le ' + fmtD(x.date), M, t, 9, F, grey); t += 18;
    String(x.texte || '').split(/\n/).forEach((p) => { if (!p.trim()) { t += 6; return; } wrap(p, 9.5, PW - 2 * M).forEach((l) => { need(13); txt(l, M, t, 9.5); t += 13; }); });
    t += 10; need(150);
    const W2 = (PW - 2 * M - 16) / 2;
    pg.drawRectangle({ x: M, y: PH - t - 130, width: W2, height: 130, borderColor: line, borderWidth: .8 }); pg.drawRectangle({ x: M + W2 + 16, y: PH - t - 130, width: W2, height: 130, borderColor: line, borderWidth: .8 });
    txt(clean('Le salarié : ' + x.nom), M + 8, t + 8, 9.5, B); txt('Lu et approuvé - signé le ' + erT(x.signeMs), M + 8, t + 22, 8.5, B, stamp);
    txt('Pour AS CLIMVENTIL', M + W2 + 24, t + 8, 9.5, B); txt((x.patron || ER_PATRON) + ', Président', M + W2 + 24, t + 22, 8.5, F, grey);
    for (const [X, s] of [[M, x.sigSal], [M + W2 + 16, x.sigPatron]]) { if (!s) continue; try { const ii = await doc.embedPng(s); const k = Math.min(130 / ii.width, 80 / ii.height); pg.drawImage(ii, { x: X + 10, y: PH - t - 124, width: ii.width * k, height: ii.height * k }); } catch (e) {} }
    const sx = M + 2 * W2 + 16 - 128, sy = PH - t - 124, rot = L.degrees(-6);
    pg.drawRectangle({ x: sx, y: sy, width: 120, height: 56, borderColor: stamp, borderWidth: 2, rotate: rot, borderOpacity: .85 });
    [['AS CLIMVENTIL', 10, B, 38], ['3 rue du Mont Cassin', 6.5, F, 27], ['94480 Ablon-sur-Seine', 6.5, F, 19], ['SIRET 895 116 002 00018', 6.5, F, 11]].forEach(([s, sz, f, dy]) => { const w = f.widthOfTextAtSize(s, sz), a = -6 * Math.PI / 180, ox = (120 - w) / 2; pg.drawText(s, { x: sx + ox * Math.cos(a) - dy * Math.sin(a), y: sy + ox * Math.sin(a) + dy * Math.cos(a), size: sz, font: f, color: stamp, rotate: rot, opacity: .85 }); });
    t += 140;
    if (x.mineur) { need(105); pg.drawRectangle({ x: M, y: PH - t - 100, width: PW - 2 * M, height: 100, borderColor: line, borderWidth: .8 }); txt('Représentant légal (apprenti mineur) : ' + (x.parentNom || ''), M + 8, t + 8, 9.5, B); if (x.parentLu) txt('Lu et approuvé', M + 8, t + 22, 8.5, B, stamp); if (x.sigParent) { try { const ii = await doc.embedPng(x.sigParent); const k = Math.min(200 / ii.width, 66 / ii.height); pg.drawImage(ii, { x: M + 10, y: PH - t - 94, width: ii.width * k, height: ii.height * k }); } catch (e) {} } }
    wrap('Document signé électroniquement dans l\'appli terrain AS CLIMVENTIL le ' + erT(x.signeMs) + '. Réf. ' + x.id + '. Un exemplaire reste consultable par le salarié dans son appli.', 7.5, PW - 2 * M).forEach((l, n) => { txt(l, M, PH - 56 + n * 10, 7.5, F, grey); });
    const out = await doc.save();
    await dl.save({ filename: safeName(x.titre + ' - ' + x.nom) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  async function erPdf(id) {
    const x = erList.find((y) => y.id === id); if (!x) return; if (!dl) return toast('Téléchargement indisponible');
    if (x.kind === 'doc') return erDocPdf(x);
    toast('Préparation du PDF…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const ink = L.rgb(.1, .13, .17), grey = L.rgb(.42, .45, .48), line = L.rgb(.75, .78, .8), soft = L.rgb(.93, .95, .97), stamp = L.rgb(.08, .34, .75), PW = 595.28, PH = 841.89, M = 42;
    const clean = (s) => String(s ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '').trim();
    const pg = doc.addPage([PW, PH]);
    const txt = (s, X, top, sz = 10, f = F, col = ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? X - w : al === 'c' ? X - w / 2 : X, y: PH - top - sz * .8, size: sz, font: f, color: col }); };
    const wrap = (s, sz, w, f = F) => { const out = []; let cur = ''; clean(s).split(' ').forEach((wd) => { const tr = cur ? cur + ' ' + wd : wd; if (f.widthOfTextAtSize(tr, sz) > w && cur) { out.push(cur); cur = wd; } else cur = tr; }); if (cur) out.push(cur); return out; };
    let im = null; if (lg) { try { im = await doc.embedPng(lg); } catch (e) {} }
    if (im) pg.drawImage(im, { x: M, y: PH - 92, width: 56, height: 56 });
    txt('AS CLIMVENTIL', PW - M, 40, 14, B, ink, 'r');
    txt('SASU au capital de 30 000 € - SIRET 895 116 002 00018', PW - M, 58, 8, F, grey, 'r');
    txt('Siège : 3 rue du Mont Cassin, 94480 Ablon-sur-Seine', PW - M, 69, 8, F, grey, 'r');
    txt('Bureau : 8 av. de la Carelle, 94290 Villeneuve-le-Roi', PW - M, 80, 8, F, grey, 'r');
    pg.drawLine({ start: { x: M, y: PH - 100 }, end: { x: PW - M, y: PH - 100 }, thickness: 1.2, color: ink });
    txt('FICHE DE REMISE DES ÉQUIPEMENTS DE PROTECTION INDIVIDUELLE', PW / 2, 116, 12.5, B, ink, 'c');
    let t = 144;
    txt('Salarié : ', M, t, 10.5, B); txt(x.nom, M + 52, t, 10.5); txt('Date de remise : ', PW / 2 + 20, t, 10.5, B); txt(fmtD(x.date), PW / 2 + 112, t, 10.5);
    t += 17; txt('Motif : ', M, t, 10.5, B); txt(x.motif || '', M + 42, t, 10.5);
    t += 24; const C = [M + 8, M + 300, M + 390, PW - M - 8];
    pg.drawRectangle({ x: M, y: PH - t - 20, width: PW - 2 * M, height: 20, color: soft });
    txt('Équipement', C[0], t + 6, 9.5, B); txt('Taille', C[1], t + 6, 9.5, B); txt('Quantité', C[2], t + 6, 9.5, B); txt('Reçu', C[3], t + 6, 9.5, B, ink, 'r');
    t += 20;
    (x.items || []).forEach((i) => { txt(i.l, C[0], t + 6, 10); txt(i.taille || '-', C[1], t + 6, 10); txt(String(i.qte || 1), C[2] + 18, t + 6, 10); txt('X', C[3] - 12, t + 6, 10, B); pg.drawRectangle({ x: C[3] - 15, y: PH - t - 17, width: 13, height: 13, borderColor: ink, borderWidth: .8 }); t += 20; pg.drawLine({ start: { x: M, y: PH - t }, end: { x: PW - M, y: PH - t }, thickness: .5, color: line }); });
    t += 14; txt('Engagement du salarié', M, t, 11, B); t += 18;
    wrap('Je reconnais avoir reçu gratuitement les équipements ci-dessus, en bon état. Je m\'engage à :', 9.5, PW - 2 * M).forEach((l) => { txt(l, M, t, 9.5); t += 13; });
    ER_ENG.forEach((e2, n) => { wrap((n + 1) + '. ' + e2, 9.5, PW - 2 * M - 12).forEach((l) => { txt(l, M + 10, t, 9.5); t += 13; }); });
    wrap('Je sais que le non-port des EPI, ou leur perte répétée par négligence, peut entraîner une sanction disciplinaire.', 9.5, PW - 2 * M).forEach((l) => { txt(l, M, t, 9.5); t += 13; });
    t += 12;
    const box = (X, w, title, sub, sig, note) => { pg.drawRectangle({ x: X, y: PH - t - 132, width: w, height: 132, borderColor: line, borderWidth: .8 }); txt(title, X + 8, t + 8, 9.5, B); if (sub) txt(sub, X + 8, t + 22, 8.5, F, grey); if (note) txt(note, X + 8, t + 34, 8.5, B, stamp); return sig; };
    const W3 = (PW - 2 * M - 16) / 2;
    const sigs = [[M, box(M, W3, 'Le salarié : ' + x.nom, 'Mention : « Lu et approuvé »', x.sigSal, 'Lu et approuvé — signé le ' + erT(x.signeMs))], [M + W3 + 16, box(M + W3 + 16, W3, 'Pour AS CLIMVENTIL', (x.patron || ER_PATRON) + ', Président', x.sigPatron, '')]];
    for (const [X, s] of sigs) { if (!s) continue; try { const ii = await doc.embedPng(s); const k = Math.min(130 / ii.width, 80 / ii.height); pg.drawImage(ii, { x: X + 10, y: PH - t - 124, width: ii.width * k, height: ii.height * k }); } catch (e) {} }
    /* cachet de la société */
    const sx = M + W3 + 16 + W3 - 128, sy = PH - t - 126, rot = L.degrees(-6);
    pg.drawRectangle({ x: sx, y: sy, width: 120, height: 56, borderColor: stamp, borderWidth: 2, rotate: rot, borderOpacity: .85 });
    pg.drawRectangle({ x: sx + 4, y: sy + 4, width: 112, height: 48, borderColor: stamp, borderWidth: .7, rotate: rot, borderOpacity: .85 });
    [['AS CLIMVENTIL', 10, B, 38], ['3 rue du Mont Cassin', 6.5, F, 27], ['94480 Ablon-sur-Seine', 6.5, F, 19], ['SIRET 895 116 002 00018', 6.5, F, 11]].forEach(([s, sz, f, dy]) => { const w = f.widthOfTextAtSize(s, sz), a = -6 * Math.PI / 180, ox = (120 - w) / 2; pg.drawText(s, { x: sx + ox * Math.cos(a) - dy * Math.sin(a), y: sy + ox * Math.sin(a) + dy * Math.cos(a), size: sz, font: f, color: stamp, rotate: rot, opacity: .85 }); });
    t += 140;
    if (x.mineur) {
      pg.drawRectangle({ x: M, y: PH - t - 100, width: PW - 2 * M, height: 100, borderColor: line, borderWidth: .8 });
      txt('Représentant légal (apprenti mineur) : ' + (x.parentNom || ''), M + 8, t + 8, 9.5, B); txt(x.parentLu ? 'Lu et approuvé' : '', M + 8, t + 22, 8.5, B, stamp);
      if (x.sigParent) { try { const ii = await doc.embedPng(x.sigParent); const k = Math.min(200 / ii.width, 66 / ii.height); pg.drawImage(ii, { x: M + 10, y: PH - t - 94, width: ii.width * k, height: ii.height * k }); } catch (e) {} }
      t += 110;
    }
    wrap('Document signé électroniquement dans l\'appli terrain AS CLIMVENTIL. Signature du salarié enregistrée le ' + erT(x.signeMs) + '. Réf. ' + x.id + '. Un exemplaire reste consultable par le salarié dans son appli.', 7.5, PW - 2 * M).forEach((l, n) => { txt(l, M, PH - 60 + n * 10, 7.5, F, grey); });
    const out = await doc.save();
    await dl.save({ filename: safeName('Remise EPI ' + x.nom + ' ' + fmtD(x.date).replace(/\//g, '-')) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  /* ---------- messagerie : groupe de toute l'équipe + une discussion par salarié avec le patron ---------- */
  let chCur = null, chUnsub = {}, chNom = '';
  const chMsgs = {};
  const CH_G = 'groupe';
  const chSeenKey = (u) => 'chSeen_' + uid + '_' + u;
  const chSeen = (u) => { try { return +localStorage.getItem(chSeenKey(u)) || 0; } catch (e) { return 0; } };
  const chSetSeen = (u) => { try { localStorage.setItem(chSeenKey(u), String(Date.now())); } catch (e) {} };
  const chT = (m) => (m.t && m.t.toMillis ? m.t.toMillis() : m.ms || 0);
  const chUnread = (u) => (chMsgs[u] || []).filter((m) => m.auteur !== uid && chT(m) > chSeen(u)).length;
  const chTotal = () => Object.keys(chMsgs).reduce((s, u) => s + chUnread(u), 0);
  const chPath = (u) => (u === CH_G ? 'groupe' : 'discussions/' + u + '/msgs');
  function chListen(u) {
    const f = arFs(); if (!f || chUnsub[u]) return;
    chUnsub[u] = f.collection(chPath(u)).orderBy('t', 'desc').limit(150).onSnapshot((s) => {
      chMsgs[u] = s.docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
      if (location.hash.startsWith('#plus/chat') && !sec.hidden && !$('#ch-in:focus')) CUSTOM.chat(); else refresh();
    }, () => {});
  }
  const chAv = (u, em, sz = 46) => { const p = (cache.avatars || {})[u]; return p ? `<img src="${esc(p)}" alt="" style="width:${sz}px;height:${sz}px;border-radius:50%;object-fit:cover;display:block">` : em; };
  function chWatch() {
    if (!uid) return;
    if (!chWatch.av) { const f = arFs(); if (f) { chWatch.av = 1; f.collection('avatars').onSnapshot((s) => { cache.avatars = {}; s.docs.forEach((d) => { cache.avatars[d.id] = d.data().photo || ''; }); if (location.hash.startsWith('#plus/chat') && !sec.hidden && !$('#ch-in:focus')) CUSTOM.chat(); }, () => {}); } }
    chListen(CH_G);
    if (!owner) { chListen(uid); return; }
    (cache.rtmembres || []).forEach((m) => m.uid && chListen(m.uid));
  }
  /* ---------- traduction automatique en français (vue du patron) + correcteur ---------- */
  const aiSample = async (p, o) => { const f = await window.claude.use('sample'); if (!f) throw new Error('IA indisponible'); return f(p, o); };
  let chTr = {}; try { chTr = JSON.parse(localStorage.getItem('chTrFr') || '{}') || {}; } catch (e) { chTr = {}; }
  const chTrBusy = {};
  const chTrSave = () => { try { const k = Object.keys(chTr); if (k.length > 800) k.slice(0, k.length - 800).forEach((x) => delete chTr[x]); localStorage.setItem('chTrFr', JSON.stringify(chTr)); } catch (e) {} };
  function chTxt(m, me) {
    const tr = owner && !me ? (m.fr || chTr[m.id]) : '';
    if (!tr || tr === '=') return esc(m.texte) + (owner && !me && chTrBusy[m.id] ? '<small style="display:block;opacity:.7;font-size:11px">🌐 traduction…</small>' : '');
    return esc(tr) + `<details style="margin-top:4px;font-size:12px;opacity:.8"><summary style="cursor:pointer">🌐 Traduit en français · voir l'original</summary><span style="white-space:pre-wrap">${esc(m.texte)}</span></details>`;
  }
  function chTrQueue(L) {
    if (!owner || !window.claude) return;
    L.filter((m) => m.auteur !== uid && m.auteur !== 'bot' && m.id && !m.fr && !chTr[m.id] && !chTrBusy[m.id] && String(m.texte || '').trim().split(/\s+/).length >= 2).slice(-15).forEach(async (m) => {
      chTrBusy[m.id] = 1;
      try {
        const r = String(await aiSample("Message d'un salarié d'une entreprise de climatisation en France, écrit dans un chat d'équipe. S'il est déjà en français (même avec des fautes ou du langage familier), réponds uniquement : FR. Sinon, traduis-le en français naturel et simple, en gardant le ton, sans rien ajouter ni commenter.\n\nMessage :\n" + String(m.texte).slice(0, 1500), { modelTier: 'quick' })).trim();
        chTr[m.id] = !r || /^FR\.?$/i.test(r) ? '=' : r; chTrSave();
      } catch (e) {}
      delete chTrBusy[m.id];
      if (location.hash.startsWith('#plus/chat') && !sec.hidden && !$('#ch-in:focus')) CUSTOM.chat();
    });
  }
  async function chFix(btn) {
    const i = $('#ch-in'), txt = (i && i.value || '').trim(); if (!txt) return toast('Écris ton message d\'abord');
    if (!window.claude) return toast('Correcteur indisponible');
    btn.disabled = true; const old = btn.textContent; btn.textContent = '✨ …';
    try {
      const r = String(await aiSample("Corrige l'orthographe, la grammaire et la ponctuation de ce message, sans changer le sens, le ton ni la langue. Garde-le court et simple. Réponds uniquement avec le message corrigé, sans guillemets ni commentaire.\n\nMessage :\n" + txt.slice(0, 1500), { modelTier: 'quick' })).trim();
      if (r && i.value.trim() === txt) { i.value = r; toast('Message corrigé ✅'); }
    } catch (e) { toast('Correction impossible : vérifie la connexion'); }
    btn.disabled = false; btn.textContent = old; i.focus();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-chfix]'); if (b) chFix(b); });
  // correcteur du clavier (Android / iPhone) activé dans toutes les zones de texte
  const AC_SKIP = /iban|bic|mail|tel|siret|immat|pass|mdp|code|serie|num/i;
  const acOn = (el) => { if (el.dataset.ac || AC_SKIP.test(el.id || el.name || '')) return; if (el.tagName === 'INPUT' && !['text', 'search', ''].includes((el.getAttribute('type') || '').toLowerCase())) return; el.dataset.ac = 1; el.setAttribute('spellcheck', 'true'); el.setAttribute('autocorrect', 'on'); if (!el.hasAttribute('autocapitalize')) el.setAttribute('autocapitalize', 'sentences'); if (!el.lang) el.lang = 'fr'; };
  const acScan = (r) => { if (r && r.querySelectorAll) r.querySelectorAll('textarea,input').forEach(acOn); };
  try { new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (/^(TEXTAREA|INPUT)$/.test(n.tagName)) acOn(n); else acScan(n); } }))).observe(document.body, { childList: true, subtree: true }); acScan(document.body); } catch (e) {}
  P.chat = { t: 'Messagerie', ic: '💬', d: 'Groupe de toute l\'équipe et discussions avec le patron', custom: 1 };
  const chRow = (u, nom, sub) => { const L = chMsgs[u] || [], last = L[L.length - 1], n = chUnread(u);
    return `<button class="px-it" type="button" data-chopen="${esc(u)}" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;cursor:pointer"><span ${owner && u !== CH_G ? `data-avup="${esc(u)}" title="Changer la photo" ` : ''}style="position:relative;flex:none;width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:24px;background:${u === CH_G ? '#1565c0' : 'var(--soft)'}">${u === CH_G ? '👥' : chAv(owner ? u : 'patron', owner ? '👷' : '👔')}${owner && u !== CH_G ? '<b style="position:absolute;right:-4px;bottom:-4px;font-size:14px;background:var(--card);border-radius:50%;padding:1px">📷</b>' : ''}</span><span style="flex:1;min-width:0"><b>${esc(nom)}</b><small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last ? esc((last.auteur === uid ? 'Toi : ' : u === CH_G && last.nom ? last.nom.split(' ')[0] + ' : ' : '') + String(last.texte || '').slice(0, 70)) : esc(sub)}</small></span>${n ? `<span style="flex:none;background:#25d366;color:#fff;border-radius:20px;padding:0 8px;font:700 13px/22px Barlow,sans-serif">${n}</span>` : ''}</button>`; };
  CUSTOM.chat = () => {
    chWatch();
    if (!owner && chCur && chCur !== CH_G && chCur !== uid) chCur = null;
    if (!chCur) {
      const M = owner ? (cache.rtmembres || []).filter((m) => m.uid && m.uid !== uid) : [];
      sec.innerHTML = pageHead(P.chat) + chRow(CH_G, '👥 Groupe AS CLIMVENTIL', 'Toute l\'équipe') +
        `<div class="px-gh" style="margin-top:14px">${owner ? 'Discussions privées' : 'Discussion privée'}</div>` +
        (owner ? (M.length ? M.map((m) => chRow(m.uid, m.nom || m.email || 'Salarié', 'Aucun message')).join('') : '<div class="empty">Aucun salarié actif.</div>') + `<button class="btn w" type="button" data-avup="patron" style="margin-top:10px;display:flex;align-items:center;justify-content:center;gap:10px">${chAv('patron', '👔', 30)} 📷 Ma photo (vue par les salariés)</button><p class="mute" style="font-size:13px">Appuie sur le rond d'un salarié pour mettre sa photo.</p>` : chRow(uid, 'Le patron', 'Écris au patron en privé'));
      return;
    }
    const u = chCur, L = chMsgs[u] || [], grp = u === CH_G;
    const who = grp ? '👥 Groupe AS CLIMVENTIL' : owner ? (((cache.rtmembres || []).find((m) => m.uid === u) || {}).nom || 'Salarié') : '👔 Le patron';
    sec.innerHTML = `<div class="sec" style="margin-top:0"><button class="btn" type="button" data-chback>‹ Retour</button><h2 style="flex:1;margin-left:10px;font-size:20px">${esc(who)}</h2></div>` +
      `<div id="ch-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px">${L.length ? L.map((m) => { const me = m.auteur === uid, d = chT(m) ? new Date(chT(m)) : null, hr = d ? esc(d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })) : 'envoi…';
        if (m.auteur === 'bot') return `<div style="align-self:center;max-width:92%;text-align:center;background:light-dark(#fff6e0,#2c2410);border:1px solid light-dark(#f0d28a,#5a4a1c);border-radius:14px;padding:10px 14px;white-space:pre-wrap">${esc(m.texte)}<small style="display:block;opacity:.7;font-size:11px;margin-top:4px">${hr}</small></div>`;
        return `<div style="align-self:${me ? 'flex-end' : 'flex-start'};max-width:82%;background:${me ? '#1565c0' : 'var(--card)'};color:${me ? '#fff' : 'inherit'};border:1px solid ${me ? '#1565c0' : 'var(--line)'};border-radius:14px;padding:8px 12px;white-space:pre-wrap;word-break:break-word">${grp && !me ? `<b style="display:flex;align-items:center;gap:6px;font-size:13px;color:#ff9800">${chAv(m.auteur, '', 22)}${esc(m.nom || '')}</b>` : ''}${chTxt(m, me)}<small style="display:block;opacity:.75;font-size:11px;margin-top:2px;color:inherit">${hr}</small></div>`; }).join('') : `<div class="empty">Aucun message. ${grp ? 'Dis bonjour à l\'équipe 👋' : 'Écris ' + (owner ? 'à ' + esc(who) : 'au patron') + ' ci-dessous.'}</div>`}</div>
      <form id="ch-f" class="card" style="position:sticky;bottom:70px;display:flex;gap:8px;align-items:flex-end;padding:8px"><textarea id="ch-in" rows="2" placeholder="Écris ton message…" style="flex:1;resize:vertical" spellcheck="true" autocorrect="on" autocapitalize="sentences"></textarea><div style="display:flex;flex-direction:column;gap:6px"><button class="btn" type="button" data-chfix title="Corriger les fautes">✨ Corriger</button><button class="btn p" type="submit">Envoyer</button></div></form>`;
    chSetSeen(u); refreshBadge(); if (owner) chTrQueue(L);
    setTimeout(() => { const b = $('#ch-f'); if (b) b.scrollIntoView({ block: 'end' }); }, 50);
  };
  function chAvUp(u) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => { const fl = i.files && i.files[0]; if (!fl) return; const im = new Image(), url = URL.createObjectURL(fl);
      im.onload = async () => { const c = document.createElement('canvas'), S = 200, k = Math.min(im.width, im.height); c.width = c.height = S; c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, S, S); URL.revokeObjectURL(url);
        try { await arFs().doc('avatars/' + u).set({ photo: c.toDataURL('image/jpeg', .82), t: Date.now() }); toast('Photo enregistrée'); } catch (er) { toast('Photo non enregistrée'); } };
      im.src = url; };
    i.click();
  }
  function refreshBadge() { const n = chTotal(); document.querySelectorAll('[data-chbadge]').forEach((x) => { x.textContent = n || ''; x.style.display = n ? '' : 'none'; }); }
  async function chSend() {
    const i = $('#ch-in'), txt = (i && i.value || '').trim(); if (!txt) return;
    const f = arFs(), u = chCur; if (!f || !u) return;
    if (!chNom) { if (owner && /^asclimventil@/i.test(email)) chNom = 'André (patron)'; else { try { const m = await f.doc('membres/' + uid).get(); chNom = (m.exists && m.data().nom) || (owner ? 'Céline' : email) || 'Salarié'; } catch (e) { chNom = email || 'Salarié'; } } }
    i.value = '';
    try {
      await f.collection(chPath(u)).add({ auteur: uid, nom: chNom, texte: txt.slice(0, 2000), t: firebase.firestore.FieldValue.serverTimestamp() });
      // groupe : la notification à toute l'équipe est envoyée par le serveur
      if (u !== CH_G && window.__nfPush) window.__nfPush(owner ? u : 'owner', '💬 ' + chNom + ' : ' + txt.slice(0, 120), '#plus/chat');
    } catch (e) { i.value = txt; toast('Message non envoyé : vérifie la connexion'); }
  }
  document.addEventListener('click', (e) => {
    const av = e.target.closest('[data-avup]'); if (av && owner) { chAvUp(av.dataset.avup); return; }
    const t = e.target.closest('[data-chopen],[data-chback]'); if (!t) return;
    if (t.dataset.chopen) { chCur = t.dataset.chopen; CUSTOM.chat(); scrollTo(0, 0); return; }
    if (t.dataset.chback !== undefined) { chCur = null; CUSTOM.chat(); }
  });
  document.addEventListener('submit', (e) => { if (e.target.id === 'ch-f') { e.preventDefault(); chSend(); } });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'ch-in' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); chSend(); } });
  /* ---------- calendrier des apprentis : semaine école / semaine entreprise ---------- */
  const apCfg = () => cache.apcfg || {};
  const apMon = (d) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x); };
  const apAdd = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return iso(x); };
  function apDay(cal, d) {
    const c = (apCfg().cal || {})[cal]; if (!c) return '';
    const wd = new Date(d + 'T12:00').getDay(); if (wd === 0 || wd === 6) return 'we';
    if (d < c.debut || d > c.fin) return 'hors';
    if ((apCfg().feries || []).includes(d)) return 'ferie';
    return (c.ecole || []).some((r) => r.a <= d && d <= r.b) ? 'ecole' : 'entreprise';
  }
  function apRatio(cal) {
    const c = (apCfg().cal || {})[cal]; if (!c) return 1; let e = 0, n = 0;
    for (let d = c.debut; d <= c.fin; d = apAdd(d, 1)) { const s = apDay(cal, d); if (s === 'ecole') n++; else if (s === 'entreprise') e++; }
    return e + n ? e / (e + n) : 1;
  }
  function apWeek(cal, mon) {
    const st = [0, 1, 2, 3, 4].map((i) => apDay(cal, apAdd(mon, i))), ec = st.filter((x) => x === 'ecole').length, en = st.filter((x) => x === 'entreprise').length;
    const c = (apCfg().cal || {})[cal] || {}, J = ['lun', 'mar', 'mer', 'jeu', 'ven'];
    if (!ec && !en) return { t: st.includes('hors') ? 'hors contrat' : 'pas de cours ni de travail prévu', k: '' };
    if (!ec) return { t: 'en entreprise toute la semaine', k: 'pro' };
    if (!en) return { t: 'à l\'école toute la semaine (' + (c.nom || '') + ')', k: 'ecole' };
    return { t: 'école ' + st.map((x, i) => x === 'ecole' ? J[i] : '').filter(Boolean).join(', ') + ' · entreprise ' + st.map((x, i) => x === 'entreprise' ? J[i] : '').filter(Boolean).join(', '), k: 'mix' };
  }
  const apPers = () => apCfg().pers || [];
  function apHome() {
    if (!apPers().length) return '';
    const m = apMon(today()), n = apAdd(m, 7);
    const line = (p, mon) => { const w = apWeek(p.cal, mon); return `<small style="display:block;margin-top:4px">${w.k === 'ecole' ? '🎓' : w.k === 'mix' ? '🔀' : '🔧'} <b style="display:inline;font-size:inherit">${esc(p.nom)}</b> : ${esc(w.t)}</small>`; };
    return `<div class="px-msg" style="background:var(--card);border-color:var(--line)"><b>🎓 Apprentis — semaine du ${esc(fmtD(m))}</b>${apPers().map((p) => line(p, m)).join('')}<small class="mute" style="display:block;margin-top:6px">Semaine prochaine :</small>${apPers().map((p) => line(p, n)).join('')}<button class="lk" type="button" data-pxgo="apprentis" style="display:block;margin-top:6px">Voir le calendrier complet</button></div>`;
  }
  let apSel = 0; const apSelI = () => Math.min(apSel, Math.max(0, apPers().length - 1));
  const apTabs = () => apPers().length > 1 ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin:0 0 12px">${apPers().map((p, i) => `<button class="btn${i === apSelI() ? ' p' : ''}" type="button" data-apsel="${i}">🎓 ${esc(p.nom)}</button>`).join('')}</div>` : '';
  P.apprentis = { t: 'Calendrier des apprentis', ic: '🎓', d: 'Semaines à l\'école et en entreprise de chaque apprenti', own: 1, custom: 1 };
  CUSTOM.apprentis = () => {
    const m0 = apMon(today());
    sec.innerHTML = pageHead(P.apprentis) + apTabs() + (apPers().length ? apPers().filter((p, i) => i === apSelI()).map((p) => { const c = (apCfg().cal || {})[p.cal] || {};
      const W = []; for (let w = apMon(c.debut || today()); w <= (c.fin || apAdd(m0, 112)); w = apAdd(w, 7)) W.push(w);
      let mo = '';
      return `<div class="card"><h3 style="margin-top:0">${esc(p.nom)}</h3><small class="mute">${esc(c.nom || '')} · contrat du ${esc(fmtD(c.debut))} au ${esc(fmtD(c.fin))} · ${Math.round(apRatio(p.cal) * 100)} % du temps en entreprise</small>
        ${W.map((w) => { const x = apWeek(p.cal, w), mm = new Date(w + 'T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), hd = mm !== mo ? (mo = mm, `<h4 style="margin:14px 0 4px;text-transform:capitalize">${esc(mm)}</h4>`) : ''; return hd + `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)${w === m0 ? ';font-weight:700;background:var(--soft)' : ''}${w < m0 ? ';opacity:.45' : ''}"${w === m0 ? ' data-apnow' : ''}><span>${w === m0 ? '▶ Cette semaine' : 'Sem. du ' + esc(fmtD(w))}</span>${tag(x.k === 'ecole' ? 'École' : x.k === 'mix' ? 'École + entreprise' : x.k === 'pro' ? 'Entreprise' : x.t, x.k === 'ecole' ? 't-dep' : x.k === 'pro' ? 't-ent' : '')}</div>${x.k === 'mix' ? `<small class="mute">${esc(x.t)}</small>` : ''}`; }).join('')}</div>`; }).join('')
      : '<div class="empty">Aucun calendrier enregistré.</div>');
  };
  document.addEventListener('click', (e) => { const as = e.target.closest('[data-apsel]'); if (as) { apSel = +as.dataset.apsel; CUSTOM.apprentis(); setTimeout(() => { const n = document.querySelector('[data-apnow]'); if (n) n.scrollIntoView({ block: 'center' }); }, 100); return; } if (e.target.closest('[data-pxgo="apprentis"]')) setTimeout(() => { const n = document.querySelector('[data-apnow]'); if (n) n.scrollIntoView({ block: 'center' }); }, 400); });

  /* ---------- rentabilité des chantiers (gérant seulement) ----------
     coût horaire réel de chaque personne (coût employeur ÷ heures payées), heures pointées,
     achats, sous-traitance, notes de frais, part des frais fixes → bénéfice net du chantier */
  let rtCur = null, rtSal = false;
  const rtN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const rtMins = (h) => { const [a, b] = String(h.debut || '0:0').split(':').map(Number), [c, e] = String(h.fin || '0:0').split(':').map(Number); return Math.max(0, (c * 60 + e) - (a * 60 + b) - num(h.pause)); };
  const rtCfg = () => cache.rtcfg || {};
  const rtTaux = (tech) => { const s = (rtCfg().sal || {})[rtN(tech)]; if (!s || !num(s.cout)) return null; return Math.max(0, num(s.cout) - num(s.aide)) / ((num(s.h) || 151.67) * (s.cal ? apRatio(s.cal) : 1)); };
  const rtFixeH = () => { const c = rtCfg(); return num(c.hprod) ? num(c.fixes) / num(c.hprod) : 0; };
  const rtFr = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
  function rtCalc(key) {
    const H = (cache.heures || []).filter((h) => rtN(h.chantier) === key);
    const doc = list('rentab').find((r) => r.key === key) || {};
    const per = {}; let mo = 0, min = 0, manque = new Set();
    H.forEach((h) => { const m = rtMins(h), t = h.technicien || '?', tx = rtTaux(t); per[t] = per[t] || { m: 0, c: 0 }; per[t].m += m; min += m; if (tx == null) manque.add(t); else { per[t].c += m / 60 * tx; mo += m / 60 * tx; } });
    const ach = (doc.achats || []), achT = ach.reduce((s, a) => s + num(a.m), 0);
    const st = ach.filter((a) => a.t === 'Sous-traitance').reduce((s, a) => s + num(a.m), 0);
    const fr = list('frais').filter((f) => rtN(f.chantier) === key), frT = fr.reduce((s, f) => s + num(f.montant) / 1.2, 0);
    const fixes = min / 60 * rtFixeH(), vendu = num(doc.vendu), ger = num(rtCfg().hprod) ? min / 60 * num(rtCfg().gerant) / num(rtCfg().hprod) : 0;
    const cout = mo + achT + frT + fixes, net = vendu - cout;
    return { key, nom: doc.nom || (H[0] && H[0].chantier) || key, doc, H, per, mo, min, ach, achT, st, fr, frT, fixes, ger, vendu, cout, net, manque: [...manque] };
  }
  function rtKeys() {
    const m = {};
    (cache.heures || []).forEach((h) => { const k = rtN(h.chantier); if (k) m[k] = m[k] || h.chantier; });
    list('chantiers').forEach((c) => { const k = rtN(c.nom); if (k) m[k] = m[k] || c.nom; });
    list('rentab').forEach((r) => { if (r.key) m[r.key] = r.nom || m[r.key] || r.key; });
    return m;
  }
  function rtPeople() {
    const s = new Set(['André (gérant)']);
    (cache.heures || []).forEach((h) => h.technicien && s.add(h.technicien.trim()));
    (cache.rtmembres || []).forEach((m) => { if (!m.nom) return; const t = rtN(m.nom).split(' '); if (![...s].some((x) => t.includes(rtN(x).split(' ')[0]))) s.add(m.nom.trim()); });
    Object.values(rtCfg().sal || {}).forEach((x) => x.nom && s.add(x.nom));
    const seen = {}; return [...s].filter((n) => { const k = rtN(n); if (seen[k]) return false; seen[k] = 1; return true; }).sort((a, b) => a.localeCompare(b));
  }
  const rtSt = (r) => (r.doc && r.doc.statut) || 'En cours';
  const rtCard = (r) => { const pc = r.vendu ? r.net / r.vendu * 100 : 0, st = rtSt(r); return `<button class="px-it" type="button" data-rtopen="${esc(r.key)}" style="display:block;width:100%;text-align:left;cursor:pointer">
          ${r.vendu ? tag((st === 'Terminé' ? (r.net >= 0 ? 'Gagné ' : 'Perdu ') : (r.net >= 0 ? 'À ce jour +' : 'À ce jour −')) + eur(Math.abs(r.net)) + ' · ' + rtFr(pc) + ' %', r.net >= 0 ? 't-ent' : 't-dep') : tag('Prix vendu à saisir', 't-dep')}${st !== 'En cours' ? ' ' + tag(st === 'Terminé' ? 'Terminé le ' + fmtD(r.doc.fin) : 'En pause depuis le ' + fmtD(r.doc.pause)) : ''}
          <b>${esc(r.nom)}</b><small>${Math.floor(r.min / 60)} h ${pad2(Math.round(r.min % 60))} · main-d'œuvre ${eur(r.mo)} · achats ${eur(r.achT)}${r.frT ? ' · frais ' + eur(r.frT) : ''}${r.vendu ? ' · vendu ' + eur(r.vendu) : ''}</small>${r.manque.length ? `<small style="color:#c62828">Coût de l'heure manquant : ${r.manque.map(esc).join(', ')}</small>` : ''}</button>`; };
  function rtHome() {
    const K = rtKeys(), R = Object.keys(K).map((k) => rtCalc(k)).filter((r) => (r.min || r.vendu || r.achT) && rtSt(r) !== 'Terminé');
    const y = today().slice(0, 4), F = Object.keys(K).map((k) => rtCalc(k)).filter((r) => rtSt(r) === 'Terminé' && r.vendu && String(r.doc.fin || '').startsWith(y)), T = F.reduce((x, r) => x + r.net, 0);
    if (!R.length && !F.length) return '';
    return `<div class="px-msg" style="background:var(--card);border-color:var(--line)"><b>💰 Rentabilité des chantiers</b>` +
      R.map((r) => { const pc = r.vendu ? r.net / r.vendu * 100 : 0; return `<button class="lk" type="button" data-rthome="${esc(r.key)}" style="display:block;width:100%;text-align:left;margin-top:8px;color:inherit"><b style="display:inline;font-size:inherit">${rtSt(r) === 'En pause' ? '⏸ ' : '🔨 '}${esc(r.nom.length > 40 ? r.nom.slice(0, 40) + '…' : r.nom)}</b><small>${r.vendu ? `À ce jour : <b style="display:inline;font-size:inherit;color:${r.net >= 0 ? '#2e7d32' : '#c62828'}">${r.net >= 0 ? '+' : '−'}${eur(Math.abs(r.net))}</b> (${rtFr(pc)} %) · ${Math.floor(r.min / 60)} h passées` : 'Prix vendu à saisir'}</small></button>`; }).join('') +
      (F.length ? `<small style="display:block;margin-top:8px">🏁 ${F.length} chantier${F.length > 1 ? 's' : ''} terminé${F.length > 1 ? 's' : ''} en ${y} : <b style="display:inline;font-size:inherit;color:${T >= 0 ? '#2e7d32' : '#c62828'}">${T >= 0 ? 'gagné ' : 'perdu '}${eur(Math.abs(T))}</b></small>` : '') +
      `<button class="lk" type="button" data-pxgo="heurech" style="display:block;margin-top:8px">Tout voir</button></div>`;
  }
  CUSTOM.heurech = () => {
    if (rtCur) return rtDetail();
    const c = rtCfg(), P2 = rtPeople(), sal = c.sal || {};
    const K = rtKeys(), rows = Object.keys(K).map((k) => rtCalc(k)).filter((r) => r.min || r.vendu || r.achT).sort((a, b) => (b.doc.maj || 0) - (a.doc.maj || 0) || b.min - a.min);
    const tot = rows.reduce((s, r) => s + (r.vendu ? r.net : 0), 0);
    const missing = P2.filter((n) => rtTaux(n) == null && (cache.heures || []).some((h) => rtN(h.technicien) === rtN(n)));
    sec.innerHTML = pageHead(P.heurech) +
      (missing.length ? `<div class="px-sum" style="border-color:#e65100">⚠️ Coût de l'heure à renseigner pour : <b>${missing.map(esc).join(', ')}</b></div>` : '') +
      `<details class="card" ${rtSal || missing.length ? 'open' : ''} id="rt-sal"><summary style="cursor:pointer;font-weight:700;font-size:17px">💶 Coût de l'heure de chaque personne</summary>
      <form id="rt-f" style="margin-top:10px">
      <p class="mute" style="margin-top:0">Sur la fiche de paie, prends la ligne <b>« Coût total employeur »</b> (salaire + toutes les charges patronales). Pour toi, mets ce que ta rémunération coûte à la société (net + cotisations).</p>
      ${P2.map((n, i) => { const s = sal[rtN(n)] || {}, tx = rtTaux(n); return `<div class="card" style="padding:10px;margin-bottom:8px"><b>${esc(n)}</b>
        <div class="g2"><div class="f"><label for="rt-c${i}">Coût total employeur / mois (€)</label><input id="rt-c${i}" data-rtc="${esc(n)}" inputmode="decimal" value="${esc(s.cout || '')}" placeholder="Ex. 2 950"></div>
        <div class="f"><label for="rt-h${i}">Heures payées / mois</label><input id="rt-h${i}" data-rth="${esc(n)}" inputmode="decimal" value="${esc(s.h || '151,67')}"></div>
        <div class="f"><label for="rt-a${i}">Aides reçues / mois (€)</label><input id="rt-a${i}" data-rta="${esc(n)}" inputmode="decimal" value="${esc(s.aide || '')}" placeholder="Apprenti : aide de l'État"></div>
        <div class="f"><label for="rt-k${i}">Calendrier d'école</label><select id="rt-k${i}" data-rtk="${esc(n)}"><option value="">Aucun (salarié)</option>${Object.keys(apCfg().cal || {}).map((k) => `<option value="${esc(k)}"${s.cal === k ? ' selected' : ''}>${esc(apCfg().cal[k].nom)}</option>`).join('')}</select></div></div>
        <small class="mute">${tx != null ? 'Coût réel de l\'heure sur le chantier : <b style="display:inline;font-size:15px;color:var(--ink)">' + eur(tx) + '</b>' + (s.cal ? ' (' + Math.round(apRatio(s.cal) * 100) + ' % du temps en entreprise, le reste à l\'école)' : '') + (num(s.aide) ? ' · aides déduites' : '') : 'Coût de l\'heure : à calculer'}</small></div>`; }).join('')}
      <div class="f"><label for="rt-nv">Ajouter une personne</label><input id="rt-nv" placeholder="Prénom Nom (comme dans le pointage)"></div>
      <h3 style="margin:14px 0 4px">Frais fixes de la société</h3>
      <p class="mute" style="margin-top:0">Loyer local + bureau, camions, essence, comptable, secrétariat, assurances… <b>sans ta rémunération</b>. Ils sont répartis sur chaque heure travaillée.</p>
      <div class="g2"><div class="f"><label for="rt-fx">Frais fixes / mois (€)</label><input id="rt-fx" inputmode="decimal" value="${esc(c.fixes || '')}" placeholder="Ex. 4 500"></div>
      <div class="f"><label for="rt-hp">Heures travaillées / mois (toute l'équipe)</label><input id="rt-hp" inputmode="decimal" value="${esc(c.hprod || '')}" placeholder="Ex. 450"></div></div>
      <div class="f"><label for="rt-ger">Ta rémunération / mois (coût total pour la société)</label><input id="rt-ger" inputmode="decimal" value="${esc(c.gerant || '')}" placeholder="Ex. 6 447"></div>
      <small class="mute">Montrée à part : tu travailles aussi sur d'autres chantiers, dépannages et devis.</small>
      <small class="mute">${rtFixeH() ? 'Frais fixes par heure travaillée : <b style="display:inline;font-size:15px;color:var(--ink)">' + eur(rtFixeH()) + '</b>' : ''}</small>
      <button class="btn p w" type="submit" style="margin-top:10px">Enregistrer les coûts</button></form></details>` +
      `<button class="btn p w" type="button" data-rtnew style="margin:4px 0 12px">+ Nouveau chantier à suivre</button>` +
      (rows.length ? ['En cours', 'En pause', 'Terminé'].map((st) => { const R = rows.filter((r) => rtSt(r) === st); if (!R.length) return ''; const T = R.reduce((x, r) => x + (r.vendu ? r.net : 0), 0);
          return `<h3 style="margin:16px 0 6px">${st === 'En cours' ? '🔨 En cours' : st === 'En pause' ? '⏸ En pause' : '🏁 Terminés'} (${R.length})</h3>` + (st === 'Terminé' ? `<div class="px-sum">${T >= 0 ? 'Gagné' : 'Perdu'} au total sur les chantiers terminés : <b style="color:${T >= 0 ? '#2e7d32' : '#c62828'}">${eur(Math.abs(T))}</b> HT</div>` : '') + R.map(rtCard).join(''); }).join('')
        : '<div class="empty">Aucun chantier pour l\'instant : pointe des heures ou ajoute un chantier.</div>');
  };
  function rtDetail() {
    const r = rtCalc(rtCur), d = r.doc;
    const dv = list('devis').filter((x) => x.statut === 'Accepté' && [x.chantier, x.client].some((v) => rtN(v) === r.key));
    const pc = r.vendu ? r.net / r.vendu * 100 : 0;
    const L = (l, v, b) => `<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>${l}</span>${b ? '<b>' + v + '</b>' : '<span>' + v + '</span>'}</div>`;
    const st = rtSt(r);
    sec.innerHTML = `<div class="sec" style="margin-top:0"><button class="btn" type="button" data-rtback>‹ Chantiers</button><h2 style="flex:1;margin-left:10px">${esc(r.nom)}</h2></div>
      ${st === 'Terminé' ? `<div class="card" style="background:${r.net >= 0 ? '#e8f5e9' : '#ffebee'};border:2px solid ${r.net >= 0 ? '#2e7d32' : '#c62828'};color:#111"><b style="font-size:18px">🏁 Chantier terminé le ${esc(fmtD(d.fin))}</b><div style="font:700 28px/1.2 'Barlow Condensed',sans-serif;color:${r.net >= 0 ? '#2e7d32' : '#c62828'}">${r.vendu ? (r.net >= 0 ? 'Gagné : ' : 'Perdu : ') + eur(Math.abs(r.net)) : 'Prix vendu à saisir'}</div></div>` : ''}
      <div class="card"><div class="row" style="justify-content:space-between;align-items:center"><span>État : <b style="display:inline">${st === 'En pause' ? '⏸ En pause depuis le ' + esc(fmtD(d.pause)) : st === 'Terminé' ? '🏁 Terminé' : '🔨 En cours'}</b></span></div>
        <div class="row" style="margin-top:8px">${st === 'En cours' ? `<button class="btn" type="button" data-rtst="En pause" style="flex:1">⏸ Mettre en pause</button><button class="btn p" type="button" data-rtst="Terminé" style="flex:1">🏁 Fin de chantier</button>` : st === 'En pause' ? `<button class="btn p" type="button" data-rtst="En cours" style="flex:1">▶ Reprendre le chantier</button><button class="btn" type="button" data-rtst="Terminé" style="flex:1">🏁 Fin de chantier</button>` : `<button class="btn" type="button" data-rtst="En cours" style="flex:1">Rouvrir le chantier</button>`}</div>
        ${st === 'En pause' ? '<small class="mute">Pendant la pause, le chantier disparaît de la liste des salariés pour le pointage.</small>' : ''}
        <button class="btn w" type="button" data-rtxls style="margin-top:8px">📥 Télécharger pour Excel</button></div>
      <div class="card" style="border:2px solid ${r.vendu ? (r.net >= 0 ? '#2e7d32' : '#c62828') : 'var(--line)'}">
        <div class="mute">Bénéfice du chantier (HT, avant ta rémunération et l'impôt)</div>
        <div style="font:700 34px/1.1 'Barlow Condensed',sans-serif;color:${r.net >= 0 ? '#2e7d32' : '#c62828'}">${r.vendu ? eur(r.net) : '—'}</div>
        <div class="mute">${r.vendu ? 'soit ' + rtFr(pc) + ' % du prix vendu' : 'Saisis le prix vendu pour voir le résultat'}</div>
        <div style="margin-top:10px">${L('Prix vendu HT', eur(r.vendu), 1)}${L('Main-d\'œuvre (' + Math.floor(r.min / 60) + ' h ' + pad2(Math.round(r.min % 60)) + ')', '− ' + eur(r.mo))}${L('Matériel et achats', '− ' + eur(r.achT - r.st))}${r.st ? L('Sous-traitance', '− ' + eur(r.st)) : ''}${r.frT ? L('Notes de frais (HT)', '− ' + eur(r.frT)) : ''}${r.fixes ? L('Part des frais fixes (sans ta rémunération)', '− ' + eur(r.fixes)) : ''}${L('Coût total du chantier', eur(r.cout), 1)}</div>
        ${r.ger && r.vendu ? `<div style="margin-top:10px;padding:8px 10px;border-radius:10px;background:var(--soft)"><small>Si on compte aussi ta rémunération au prorata des heures (− ${eur(r.ger)}) :</small><b style="display:block;color:${r.net - r.ger >= 0 ? '#2e7d32' : '#c62828'}">${eur(r.net - r.ger)}</b></div>` : ''}
        ${r.manque.length ? `<p style="color:#c62828;margin-bottom:0">⚠️ Coût de l'heure manquant pour ${r.manque.map(esc).join(', ')} : ses heures ne sont pas comptées.</p>` : ''}
      </div>
      <form class="card" id="rt-v"><h3 style="margin-top:0">Prix vendu</h3>
        <div class="f"><label for="rt-vd">Montant vendu au client (€ HT)</label><input id="rt-vd" inputmode="decimal" value="${esc(d.vendu || '')}" placeholder="Ex. 8 500"></div>
        ${dv.map((x) => { const t = dvTot(x); return `<button class="btn w" type="button" data-rtdv="${esc(String(t.ht))}" style="margin-bottom:8px">Reprendre le devis ${esc(x.num)} accepté : ${eur(t.ht)} HT</button>`; }).join('')}
        <button class="btn p w" type="submit">Enregistrer le prix vendu</button></form>
      <form class="card" id="rt-a"><h3 style="margin-top:0">Matériel acheté pour ce chantier</h3>
        ${r.ach.length ? r.ach.map((a, i) => `<div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding:6px 0"><span><b style="display:inline;font-size:15px">${eur(num(a.m))}</b> HT · ${esc(a.d || '')}<br><small class="mute">${esc(a.t || 'Matériel')}${a.date ? ' · ' + esc(fmtD(a.date)) : ''}</small></span><button class="btn r" type="button" data-rtrm="${i}">✕</button></div>`).join('') : '<p class="mute">Aucun achat noté.</p>'}
        <div class="f" style="margin-top:10px"><label for="rt-ad">Description / fournisseur</label><input id="rt-ad" placeholder="Ex. Clim Daikin + liaisons — Climalife"></div>
        <div class="g3"><div class="f"><label for="rt-am">Montant HT (€)</label><input id="rt-am" inputmode="decimal"></div>
        <div class="f"><label for="rt-at">Type</label><select id="rt-at">${['Matériel', 'Sous-traitance', 'Location', 'Autre'].map((o) => `<option>${o}</option>`).join('')}</select></div>
        <div class="f"><label for="rt-adt">Date</label><input id="rt-adt" type="date" value="${today()}"></div></div>
        <button class="btn p w" type="submit">+ Ajouter l'achat</button></form>
      <div class="card"><h3 style="margin-top:0">Temps passé par personne</h3>
        ${Object.keys(r.per).length ? Object.keys(r.per).map((t) => { const x = r.per[t], tx = rtTaux(t); return L(esc(t) + ' · ' + Math.floor(x.m / 60) + ' h ' + pad2(Math.round(x.m % 60)) + (tx != null ? ' × ' + eur(tx) : ''), tx != null ? eur(x.c) : '<span style="color:#c62828">coût manquant</span>'); }).join('') : '<p class="mute">Aucune heure pointée sur ce chantier. Les heures sont reliées par le nom du chantier dans le pointage.</p>'}
        ${r.fr.length ? '<h3>Notes de frais</h3>' + r.fr.map((f) => L(esc(fmtD(f.date)) + ' · ' + esc(f.type || ''), eur(num(f.montant)) + ' TTC')).join('') : ''}
      </div>
      <button class="btn r w" type="button" data-rtdel>${d.id ? 'Retirer ce chantier du suivi' : ''}</button>`;
    if (!d.id) $('[data-rtdel]').remove();
  }
  async function rtXls(r) {
    const n = (x) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ','), q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const L = [];
    const row = (...a) => L.push(a.map((v) => typeof v === 'number' ? n(v) : q(v)).join(';'));
    row('AS CLIMVENTIL — Rentabilité du chantier'); row('Chantier', r.nom); row('État', rtSt(r) + (r.doc.fin ? ' le ' + fmtD(r.doc.fin) : '')); row('Exporté le', fmtD(today())); row('');
    row('Prix vendu HT (€)', r.vendu); row('Main-d\'œuvre (€)', r.mo); row('Matériel et achats (€)', r.achT - r.st); row('Sous-traitance (€)', r.st); row('Notes de frais HT (€)', r.frT);
    row('Part des frais fixes, sans ta rémunération (€)', r.fixes); row('Coût total du chantier (€)', r.cout); row('Bénéfice du chantier (€)', r.net); row('Marge (%)', r.vendu ? r.net / r.vendu * 100 : 0);
    row('Part de ta rémunération au prorata (€)', r.ger); row('Résultat après ta rémunération (€)', r.net - r.ger); row('');
    row('Personne', 'Heures', 'Coût de l\'heure (€)', 'Coût (€)');
    Object.keys(r.per).forEach((t) => { const x = r.per[t], tx = rtTaux(t); row(t, x.m / 60, tx == null ? '' : tx, tx == null ? '' : x.c); }); row('');
    if (r.ach.length) { row('Achat', 'Type', 'Date', 'Montant HT (€)'); r.ach.forEach((a) => row(a.d || '', a.t || 'Matériel', fmtD(a.date), num(a.m))); row(''); }
    row('Date', 'Personne', 'Début', 'Fin', 'Pause (min)', 'Heures');
    [...r.H].sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.technicien).localeCompare(String(b.technicien))).forEach((h) => row(fmtD(h.date), h.technicien || '', h.debut || '', h.fin || '', num(h.pause), rtMins(h) / 60));
    const name = ('Rentabilite ' + r.nom).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) + '.csv';
    await dl.save({ filename: name, data: new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }) });
  }
  async function rtSave(key, patch) {
    const d = list('rentab').find((x) => x.key === key), nom = (d && d.nom) || rtKeys()[key] || key;
    if (d) await db.doc('rentab/' + d.id).set({ ...patch, maj: Date.now() }, { merge: true });
    else await db.collection('rentab').add({ key, nom, vendu: '', achats: [], ...patch, cree: Date.now(), maj: Date.now() });
  }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rtopen],[data-rtback],[data-rtnew],[data-rtrm],[data-rtdv],[data-rtdel],[data-rtst],[data-rthome],[data-rtxls]'); if (!t) return;
    try {
      if (t.dataset.rtxls !== undefined) { await rtXls(rtCalc(rtCur)); return; }
      if (t.dataset.rthome) { rtCur = t.dataset.rthome; location.hash = 'plus/heurech'; return; }
      if (t.dataset.rtst) {
        const ns = t.dataset.rtst;
        if (ns === 'Terminé' && !t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore pour confirmer la fin'; return; }
        const patch = { statut: ns }; if (ns === 'En pause') patch.pause = today(); if (ns === 'Terminé') patch.fin = today(); if (ns === 'En cours') { patch.pause = ''; patch.fin = ''; }
        await rtSave(rtCur, patch);
        const nm = rtN(rtCalc(rtCur).nom), c = list('chantiers').find((x) => { const k = rtN(x.nom); return k && (k === rtCur || rtCur.includes(k) || nm.includes(k)); });
        if (c) await db.doc('chantiers/' + c.id).update({ statut: ns, maj: Date.now() }).catch(() => {});
        toast(ns === 'Terminé' ? 'Chantier terminé : il n\'apparaît plus aux salariés' : ns === 'En pause' ? 'Chantier en pause' : 'Chantier repris'); rtDetail(); return;
      }
      if (t.dataset.rtopen) { rtCur = t.dataset.rtopen; rtDetail(); scrollTo(0, 0); return; }
      if (t.dataset.rtback !== undefined) { rtCur = null; CUSTOM.heurech(); return; }
      if (t.dataset.rtnew !== undefined) { const n = (prompt('Nom du chantier (le même que dans le pointage) :') || '').trim(); if (!n) return; const k = rtN(n); if (!list('rentab').some((x) => x.key === k)) await db.collection('rentab').add({ key: k, nom: n, vendu: '', achats: [], cree: Date.now(), maj: Date.now() }); rtCur = k; setTimeout(rtDetail, 300); return; }
      if (t.dataset.rtdv) { $('#rt-vd').value = String(Math.round(num(t.dataset.rtdv) * 100) / 100).replace('.', ','); return; }
      if (t.dataset.rtrm) { const r = rtCalc(rtCur), a = [...r.ach]; a.splice(+t.dataset.rtrm, 1); await rtSave(rtCur, { achats: a }); toast('Achat retiré'); return; }
      if (t.dataset.rtdel !== undefined) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore pour confirmer'; return; } const d = list('rentab').find((x) => x.key === rtCur); if (d) await db.doc('rentab/' + d.id).delete(); rtCur = null; CUSTOM.heurech(); toast('Retiré du suivi'); return; }
    } catch (er) { toast('Action impossible, réessaie'); }
  });
  document.addEventListener('toggle', (e) => { if (e.target.id === 'rt-sal') rtSal = e.target.open; }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-pxgo="heurech"]')) rtCur = null; }, true);
  document.addEventListener('submit', async (e) => {
    const f = e.target; if (!['rt-f', 'rt-v', 'rt-a'].includes(f.id)) return; e.preventDefault();
    try {
      if (f.id === 'rt-f') {
        const sal = { ...(rtCfg().sal || {}) };
        $$('[data-rtc]', f).forEach((i) => { const n = i.dataset.rtc, q = (a) => $(`[data-${a}="${CSS.escape(n)}"]`, f).value.trim(); if (i.value.trim()) sal[rtN(n)] = { nom: n, cout: i.value.trim(), h: q('rth') || '151,67', aide: q('rta'), cal: q('rtk') }; else delete sal[rtN(n)]; });
        const nv = $('#rt-nv').value.trim(); if (nv && !sal[rtN(nv)]) sal[rtN(nv)] = { nom: nv, cout: '', h: '151,67' };
        const c = { sal, fixes: $('#rt-fx').value.trim(), hprod: $('#rt-hp').value.trim(), gerant: $('#rt-ger').value.trim(), maj: Date.now() };
        await db.doc('config/couts').set(c); cache.rtcfg = c; rtSal = true; CUSTOM.heurech(); toast('Coûts enregistrés'); return;
      }
      if (f.id === 'rt-v') { await rtSave(rtCur, { vendu: $('#rt-vd').value.trim() }); toast('Prix vendu enregistré'); return; }
      if (f.id === 'rt-a') {
        const m = $('#rt-am').value.trim(); if (!num(m)) return toast('Indique le montant HT');
        const r = rtCalc(rtCur); await rtSave(rtCur, { achats: [...r.ach, { d: $('#rt-ad').value.trim(), m, t: $('#rt-at').value, date: $('#rt-adt').value }] }); toast('Achat ajouté'); return;
      }
    } catch (er) { toast('Enregistrement impossible, réessaie'); }
  });
  CUSTOM.stats = () => {
    const I = cache.interventions || [], H = cache.heures || [];
    const y = String(new Date().getFullYear()), M = Array.from({ length: 12 }, (_, i) => y + '-' + pad2(i + 1));
    const cnt = M.map((m) => I.filter((i) => String(i.date || '').startsWith(m)).length), mx = Math.max(1, ...cnt);
    const types = {}; I.filter((i) => String(i.date || '').startsWith(y)).forEach((i) => (types[i.type] = (types[i.type] || 0) + 1));
    const fl = {}; I.filter((i) => String(i.date || '').startsWith(y)).forEach((i) => (i.fluides || []).forEach((f) => { const k = f.fluide || '?'; fl[k] = fl[k] || [0, 0]; fl[k][0] += num(f.charge_aj); fl[k][1] += num(f.recup); }));
    const mins = (h) => { const [a, b] = String(h.debut || '0:0').split(':').map(Number), [c, e] = String(h.fin || '0:0').split(':').map(Number); return Math.max(0, (c * 60 + e) - (a * 60 + b) - num(h.pause)); };
    const hm = M.map((m) => H.filter((h) => String(h.date || '').startsWith(m)).reduce((s, h) => s + mins(h), 0) / 60);
    const ct = list('contrats').reduce((s, c) => s + num(c.montant), 0);
    sec.innerHTML = pageHead(P.stats) + `<div class="px-sum"><b>${I.filter((i) => String(i.date || '').startsWith(y)).length}</b> interventions en ${y} · <b>${Math.round(hm.reduce((a, b) => a + b, 0))}</b> h pointées${ct ? ' · contrats ' + eur(ct) + ' HT/an' : ''}</div>
      <div class="card"><h3>Interventions par mois (${y})</h3>${M.map((m, i) => `<div style="margin-bottom:6px"><small class="mute">${new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'long' })} — ${cnt[i]}</small><span class="px-bar" style="width:${Math.max(2, cnt[i] / mx * 100)}%"></span></div>`).join('')}</div>
      <div class="card"><h3>Par type</h3>${Object.keys(types).map((k) => `<div class="row" style="justify-content:space-between"><span>${esc(k)}</span><b>${types[k]}</b></div>`).join('') || '<p class="mute">Aucune intervention cette année.</p>'}</div>
      <div class="card"><h3>Fluides ${y}</h3>${Object.keys(fl).map((k) => `<div class="row" style="justify-content:space-between"><span>${esc(k)}</span><span>chargé ${fl[k][0].toLocaleString('fr-FR')} kg · récupéré ${fl[k][1].toLocaleString('fr-FR')} kg</span></div>`).join('') || '<p class="mute">Aucun mouvement de fluide.</p>'}</div>`;
  };

  /* ---------- rappels clients : entretiens, contrats, contrôles d'étanchéité ---------- */
  let rpMsgs = {};
  function rpList() {
    const out = [], cl = list('clients'), I = cache.interventions || [], done = (cache.rpcfg || {}).faits || {};
    const findC = (n) => cl.find((c) => String(c.nom || '').toLowerCase() === String(n || '').toLowerCase()) || {};
    list('contrats').forEach((c) => { const n = P.contrats.next(c); if (n && days(n) <= 45) out.push({ k: 'ct_' + c.id + '_' + n, quand: n, client: c.client, tel: c.tel || findC(c.client).tel, mail: findC(c.client).mail, quoi: 'Visite d\'entretien (contrat)', obj: 'la visite d\'entretien prévue à votre contrat' }); });
    const avec = new Set(list('contrats').map((c) => String(c.client || '').toLowerCase()));
    const last = {}; I.filter((i) => i.type === 'Entretien' && i.client).forEach((i) => { const k = i.client.toLowerCase(); if (!last[k] || i.date > last[k].date) last[k] = i; });
    Object.values(last).forEach((i) => { if (avec.has(i.client.toLowerCase())) return; const n = addM(i.date, 12); if (days(n) <= 45 && days(n) >= -120) out.push({ k: 'ent_' + i.client.toLowerCase() + '_' + n, quand: n, client: i.client, tel: findC(i.client).tel || ((i.contact || '').match(/(\+?\d[\d .-]{8,})/) || [])[1], mail: findC(i.client).mail, quoi: 'Entretien annuel (dernier le ' + fmtD(i.date) + ')', obj: 'l\'entretien annuel de votre climatisation (le dernier date du ' + fmtD(i.date) + ')' }); });
    const eq = {}; I.forEach((i) => (i.fluides || []).forEach((f) => { if (!f.equip || !i.client) return; const k = (i.client + '|' + f.equip).toLowerCase(); if (!eq[k] || i.date > eq[k].i.date) eq[k] = { i, f }; }));
    Object.values(eq).forEach(({ i, f }) => { const tq = window.__teq ? window.__teq(f.fluide, f.charge) : null, mo = window.__ctrlMois ? window.__ctrlMois(tq) : null; if (!mo) return; const n = addM(i.date, mo); if (days(n) <= 45) out.push({ k: 'etan_' + (i.client + '_' + f.equip).toLowerCase() + '_' + n, quand: n, client: i.client, tel: findC(i.client).tel || ((i.contact || '').match(/(\+?\d[\d .-]{8,})/) || [])[1], mail: findC(i.client).mail, quoi: 'Contrôle d\'étanchéité obligatoire — ' + f.equip, obj: 'le contrôle d\'étanchéité obligatoire de votre installation (' + f.equip + '), à faire avant le ' + fmtD(n) }); });
    const seen = {}; return out.filter((r) => { const k = r.client.toLowerCase() + r.quoi.slice(0, 12); if (seen[k]) return false; seen[k] = 1; return true; }).map((r) => ({ ...r, fait: done[r.k] || '' })).sort((a, b) => (!!a.fait - !!b.fait) || a.quand.localeCompare(b.quand));
  }
  const rpTxt = (r) => `Bonjour,\n\nC'est AS CLIMVENTIL. Il est bientôt temps de prévoir ${r.obj}.\n\nUn entretien régulier garde votre climatisation efficace, économe et conforme. Quel jour vous arrangerait dans les prochaines semaines ?\n\nBonne journée,\nAndré — AS CLIMVENTIL\n06 99 09 58 97`;
  /* ---------- offre contrat d'entretien pour les clients particuliers (3 ans payés + 4e année offerte) ---------- */
  const OE_DEF = { ui: 40, gr: 100, tva: 10 };
  const OE_ST = { a: '📞 À contacter', c: '⏳ Contacté', o: '✅ Accepté', n: '❌ Pas intéressé' };
  let oeCfg = null, oeOn = false;
  function oeWatch() { if (oeOn || !db) return; oeOn = true; db.doc('config/offreEntretien').onSnapshot((d) => { oeCfg = d.exists ? d.data() : { tarifs: OE_DEF, prospects: [] }; if (location.hash === '#plus/offreent' && !sec.hidden && !document.activeElement.closest('#v-plus input,#v-plus textarea')) CUSTOM.offreent(); }, () => { oeOn = false; }); }
  const oeT = () => ({ ...OE_DEF, ...((oeCfg || {}).tarifs || {}) });
  const oeHT = (p) => { const t = oeT(); return num(p.ui) * num(t.ui) + num(p.gr) * num(t.gr); };
  const oeTTC = (p) => Math.round(oeHT(p) * (1 + num(oeT().tva) / 100) * 100) / 100;
  const oeE = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const oeCiv = (p) => String(p.civ || p.nom || '').trim();
  const oeSms = (p) => `Bonjour ${oeCiv(p)}, c'est André d'AS CLIMVENTIL. Pour que votre climatisation reste efficace et dure longtemps, je vous propose un contrat d'entretien : ${oeE(oeTTC(p))} TTC par an pour ${p.ui} unité${p.ui > 1 ? 's' : ''} intérieure${p.ui > 1 ? 's' : ''} et ${p.gr} groupe${p.gr > 1 ? 's' : ''} extérieur${p.gr > 1 ? 's' : ''}, et la 4e année est OFFERTE (engagement 3 ans). Prix bloqué 4 ans et intervention prioritaire en cas de panne. Intéressé ? Répondez simplement à ce message. Notre appli : https://asclimventil-ui.github.io/terrain/client.html – André, 06 99 09 58 97`;
  const oeMail = (p) => `Bonjour ${oeCiv(p)},\n\nNous avons installé ou entretenu votre climatisation et nous vous remercions de votre confiance.\n\nUne climatisation entretenue chaque année consomme moins, souffle un air plus sain et dure plus longtemps. Nous vous proposons notre contrat d'entretien :\n\n• Votre installation : ${p.ui} unité${p.ui > 1 ? 's' : ''} intérieure${p.ui > 1 ? 's' : ''} et ${p.gr} groupe${p.gr > 1 ? 's' : ''} extérieur${p.gr > 1 ? 's' : ''}\n• Entretien complet une fois par an : ${oeE(oeTTC(p))} TTC (${oeE(oeHT(p))} HT)\n• Engagement 3 ans : la 4e année est OFFERTE (vous économisez ${oeE(oeTTC(p))})\n• Prix bloqué pendant 4 ans\n• Intervention prioritaire en cas de panne\n\nPour en profiter, répondez simplement à ce mail ou appelez-moi au 06 99 09 58 97. Nous convenons ensemble de la date de la première visite.\n\n📲 Notre appli AS CLIMVENTIL (rendez-vous, dépannage, rappel d'entretien) :\n• Android : https://play.google.com/store/apps/details?id=fr.asclimventil.client\n• iPhone : https://asclimventil-ui.github.io/terrain/client.html (ouvrir avec Safari, puis Partager → « Sur l'écran d'accueil »)\n\nBien cordialement,\nAndré — AS CLIMVENTIL`;
  async function oeSave(fn) { const c = JSON.parse(JSON.stringify(oeCfg || { tarifs: OE_DEF, prospects: [] })); fn(c); c.maj = Date.now(); oeCfg = c; await db.doc('config/offreEntretien').set(c); }
  P.offreent = { t: 'Offre contrat d\'entretien', ic: '💶', d: 'Clients particuliers à qui proposer un entretien : 3 ans payés, 4e année offerte', own: 1, custom: 1 };
  CUSTOM.offreent = () => {
    oeWatch(); if (!oeCfg) { sec.innerHTML = pageHead(P.offreent) + '<div class="empty">Chargement…</div>'; return; }
    const t = oeT(), L = (oeCfg.prospects || []).map((p, i) => ({ ...p, i })), n = (s) => L.filter((p) => (p.st || 'a') === s).length;
    const tot = L.filter((p) => p.st === 'o').reduce((s, p) => s + oeHT(p), 0);
    sec.innerHTML = pageHead(P.offreent) + `<div class="card"><b>💶 Tes tarifs (HT, par visite annuelle)</b>
      <div class="row" style="gap:8px;margin-top:8px"><div class="f" style="flex:1"><label>Unité intérieure</label><input type="number" data-oet="ui" value="${esc(t.ui)}"></div><div class="f" style="flex:1"><label>Groupe extérieur</label><input type="number" data-oet="gr" value="${esc(t.gr)}"></div><div class="f" style="flex:1"><label>TVA %</label><input type="number" data-oet="tva" value="${esc(t.tva)}"></div></div>
      <small class="mute">Offre : contrat de 3 ans payé chaque année, la 4e année est offerte. Le client voit le prix TTC.</small></div>
      <div class="px-sum">${n('a')} à contacter · ${n('c')} contacté${n('c') > 1 ? 's' : ''} · <b>${n('o')} accepté${n('o') > 1 ? 's' : ''}</b>${tot ? ' · ' + oeE(tot) + ' HT/an' : ''}</div>` +
      L.map((p) => { const wa = waNum(p.tel); return `<div class="px-it" style="${p.st === 'o' ? 'border:2px solid #2e7d32' : p.st === 'n' ? 'opacity:.55' : ''}"><b>${esc(p.nom)}</b><small>${esc(p.adr || '')}${p.note ? ' · ' + esc(p.note) : ''}</small>
        <div class="row" style="gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap"><span>UI</span><button class="btn" type="button" data-oeq="${p.i}:ui:-1">−</button><b>${p.ui}</b><button class="btn" type="button" data-oeq="${p.i}:ui:1">+</button><span style="margin-left:8px">Groupes</span><button class="btn" type="button" data-oeq="${p.i}:gr:-1">−</button><b>${p.gr}</b><button class="btn" type="button" data-oeq="${p.i}:gr:1">+</button></div>
        <small><b>${oeE(oeHT(p))} HT</b> / ${oeE(oeTTC(p))} TTC par an · 4 ans pour ${oeE(oeTTC(p) * 3)} TTC au lieu de ${oeE(oeTTC(p) * 4)}</small>
        <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${wa ? `<button class="btn p" type="button" data-oewa="${p.i}">WhatsApp</button>` : ''}${p.tel ? `<button class="btn" type="button" data-oesms="${p.i}">SMS</button>` : ''}${p.email ? `<button class="btn" type="button" data-oemail="${p.i}">E-mail</button>` : ''}${!p.tel && !p.email ? '<small class="mute">Pas de téléphone ni de mail</small>' : ''}
        <select data-oest="${p.i}" style="flex:1;min-width:150px">${Object.entries(OE_ST).map(([k, v]) => `<option value="${k}"${(p.st || 'a') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        ${p.contacte ? `<small class="mute">Contacté le ${esc(fmtD(p.contacte))}</small>` : ''}</div>`; }).join('') +
      `<details class="card" style="margin-top:12px"><summary style="cursor:pointer"><b>+ Ajouter un client</b></summary><form id="oe-f" style="margin-top:8px"><div class="f"><label>Nom</label><input id="oe-n" required></div><div class="f"><label>Téléphone</label><input id="oe-t" type="tel"></div><div class="f"><label>E-mail</label><input id="oe-m" type="email"></div><div class="f"><label>Adresse</label><input id="oe-a"></div><div class="row" style="gap:8px"><div class="f" style="flex:1"><label>Unités intérieures</label><input id="oe-ui" type="number" min="0" value="1"></div><div class="f" style="flex:1"><label>Groupes</label><input id="oe-gr" type="number" min="0" value="1"></div></div><button class="btn p w" type="submit">Ajouter</button></form></details>`;
  };
  document.addEventListener('change', async (e) => {
    const t = e.target; if (!owner || !t.dataset) return;
    if (t.dataset.oet) { const k = t.dataset.oet, v = num(t.value); await oeSave((c) => { c.tarifs = { ...OE_DEF, ...(c.tarifs || {}), [k]: v }; }); t.blur(); CUSTOM.offreent(); return; }
    if (t.dataset.oest !== undefined) {
      const i = +t.dataset.oest, st = t.value, p = (oeCfg.prospects || [])[i]; if (!p) return;
      await oeSave((c) => { c.prospects[i].st = st; if (st === 'c' && !c.prospects[i].contacte) c.prospects[i].contacte = today(); });
      if (st === 'o' && !p.contrat) {
        try { const r = await db.collection('contrats').add({ client: p.nom, adresse: p.adr || '', tel: p.tel || '', equip: p.ui + ' unité(s) intérieure(s) + ' + p.gr + ' groupe(s) extérieur(s) — contrat 3 ans + 4e année offerte', freq: '12 mois', montant: oeHT(p), debut: today(), cree: Date.now() });
          await oeSave((c) => { c.prospects[i].contrat = r.id; }); toast('Contrat créé dans « Contrats d\'entretien »');
          if (window.__espaceFor) { try { const cc = { client: p.nom, contact: p.civ || '', tel: p.tel || '', email: p.email || '', adresse: p.adr || '' }; const k = await window.__espaceFor(cc, { date: today(), contrat: true }); const ref = 'CE-' + today().slice(0, 4) + '-' + r.id.slice(0, 5).toUpperCase(); await db.doc('contrats/' + r.id).update({ espace: k, ref }); await db.doc('espaces/' + k).set({ offre: { ui: num(p.ui), gr: num(p.gr), ht: oeHT(p), ttc: oeTTC(p), tva: num(oeT().tva), debut: today(), ref, contrat: r.id } }, { merge: true }); if (window.__espaceShare) window.__espaceShare(cc, 'contrat'); } catch (er2) {} }
        } catch (er) { toast('Contrat non créé'); }
      }
      CUSTOM.offreent();
    }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'oe-f' || !owner) return; e.preventDefault();
    const p = { nom: $('#oe-n').value.trim(), tel: $('#oe-t').value.trim(), email: $('#oe-m').value.trim(), adr: $('#oe-a').value.trim(), ui: Math.max(0, +$('#oe-ui').value || 0), gr: Math.max(0, +$('#oe-gr').value || 0), st: 'a' };
    if (!p.nom) return toast('Nom du client'); await oeSave((c) => { (c.prospects = c.prospects || []).push(p); }); toast('Client ajouté'); CUSTOM.offreent();
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-oeq],[data-oewa],[data-oesms],[data-oemail]'); if (!t || !owner) return;
    if (t.dataset.oeq) { const [i, k, d] = t.dataset.oeq.split(':'); await oeSave((c) => { c.prospects[+i][k] = Math.max(0, num(c.prospects[+i][k]) + (+d)); }); CUSTOM.offreent(); return; }
    const i = +(t.dataset.oewa || t.dataset.oesms || t.dataset.oemail), p = (oeCfg.prospects || [])[i]; if (!p) return;
    await oeSave((c) => { if ((c.prospects[i].st || 'a') === 'a') c.prospects[i].st = 'c'; if (!c.prospects[i].contacte) c.prospects[i].contacte = today(); });
    if (t.dataset.oewa) location.href = 'https://wa.me/' + waNum(p.tel) + '?text=' + encodeURIComponent(oeSms(p));
    else if (t.dataset.oesms) location.href = 'sms:' + String(p.tel).replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(oeSms(p));
    else location.href = 'mailto:' + p.email + '?subject=' + encodeURIComponent('Entretien de votre climatisation : la 4e année offerte') + '&body=' + encodeURIComponent(oeMail(p));
  });
  // chaque jour (1re ouverture par le gérant) : la date du prochain entretien de chaque contrat est recopiée dans l'espace du client
  // -> l'appli client affiche le rappel et la fenêtre « C'est l'heure de votre entretien » 30 jours avant
  (function ceSync(n) {
    setTimeout(async () => {
      if (!owner || !db) return n < 12 && ceSync(n + 1);
      const k = 'ceSync_' + today(); try { if (localStorage.getItem(k)) return; } catch (e) {}
      try {
        const [cs, es] = await Promise.all([db.collection('contrats').get(), db.collection('espaces').get()]);
        const E = es.docs.map((d) => ({ id: d.id, ...d.data() }));
        for (const d of cs.docs) {
          const c = d.data(); if (c.statut === 'En attente de signature') continue; const an = +today().slice(0, 4), sais = (c.derniere && c.derniere >= an + '-01-01') || today() > an + '-06-30' ? (an + 1) + '-05-15' : an + '-05-15', nx = c.rappelGerant ? P.contrats.next(c) : sais; if (!nx) continue;
          const lw = String(c.client || '').trim().toLowerCase(), e = E.find((x) => x.id === c.espace) || E.find((x) => x.nomL === lw); if (!e) continue;
          if (e.entretien !== nx || !e.contrat) await db.doc('espaces/' + e.id).update({ entretien: nx, contrat: true, maj: Date.now() });
          if (!c.espace) await db.doc('contrats/' + d.id).update({ espace: e.id }).catch(() => {});
        }
        try { localStorage.setItem(k, '1'); } catch (e) {}
      } catch (e) {}
    }, 8000);
  })(0);
  // contrats signés au doigt dans l'appli client : la signature arrive dans « Demandes des clients »,
  // on la range dans l'espace du client (il retrouve son contrat signé) et dans le contrat
  (function sgSync(n) {
    setTimeout(async () => {
      if (!owner || !db) return n < 12 && sgSync(n + 1);
      try {
        const es = await db.collection('espaces').get();
        for (const d of es.docs) {
          const o = d.data().offre; if (!o || o.signe || !o.ref) continue;
          const q = await db.collection('demandesClients').where('k', '==', d.id).get();
          const s = q.docs.map((x) => x.data()).filter((x) => /^✍️ CONTRAT D'ENTRETIEN SIGNÉ/.test(x.texte || '') && String(x.texte).includes(o.ref) && (x.photos || [])[0]).sort((a, b) => (b.t || 0) - (a.t || 0))[0];
          if (!s) continue;
          const tg = /\[ui=(\d+);gr=(\d+);ht=([\d.]+);ttc=([\d.]+)\]/.exec(s.texte || ''); if (tg) Object.assign(o, { ui: +tg[1], gr: +tg[2], ht: +tg[3], ttc: +tg[4] });
          const dt = iso(new Date(s.t || Date.now()));
          const up = { 'offre.signe': dt, 'offre.nom': s.nom || '', 'offre.sig': s.photos[0], 'offre.ui': +o.ui || 0, 'offre.gr': +o.gr || 0, 'offre.ht': +o.ht || 0, 'offre.ttc': +o.ttc || 0, maj: Date.now() };
          if (s.adresse) up.adresse = s.adresse; if (s.tel) up.tel = s.tel; if (s.email) up.email = s.email;
          await db.doc('espaces/' + d.id).update(up);
          if (o.contrat) await db.doc('contrats/' + o.contrat).update({ signe: dt, signePar: s.nom || '', statut: 'Signé' }).catch(() => {});
          else {
            const e = d.data(), nl = String(e.nom || '').trim().toLowerCase();
            const r = await db.collection('contrats').add({ client: e.nom || s.nom || '', adresse: s.adresse || e.adresse || '', tel: s.tel || e.tel || '', email: s.email || e.email || '', equip: (+o.ui) + ' unité(s) intérieure(s) + ' + (+o.gr) + ' groupe(s) extérieur(s) — ' + (o.an1 === 0 ? 'contrat 4 ans : 1re année offerte puis 3 ans payés' : 'contrat 3 ans + 4e année offerte' + (o.an1 ? ' — 1re année à ' + o.an1 + ' € TTC' : '')), freq: '12 mois', montant: +o.ht || 0, an1: +o.an1 || 0, debut: dt, ref: o.ref, espace: d.id, signe: dt, signePar: s.nom || '', cree: Date.now() });
            await db.doc('espaces/' + d.id).update({ 'offre.contrat': r.id, contrat: true });
            const oc = await db.doc('config/offreEntretien').get();
            if (oc.exists) { const pr = oc.data().prospects || []; let ch = false; pr.forEach((p) => { if (String(p.nom || '').trim().toLowerCase() === nl) { p.st = 'o'; p.contrat = r.id; ch = true; } }); if (ch) await db.doc('config/offreEntretien').update({ prospects: pr, maj: Date.now() }); }
          }
          toast('✍️ Contrat signé : ' + (s.nom || d.data().nom || ''));
        }
      } catch (e) { console.warn('sgSync', e); }
    }, 9000);
  })(0);
  P.rappels = { t: 'Rappels clients', ic: '📣', d: 'Entretiens et contrôles à prévoir : message prêt à envoyer au client', own: 1, custom: 1 };
  CUSTOM.rappels = () => {
    const L = rpList(); rpMsgs = {};
    const todo = L.filter((r) => !r.fait).length;
    sec.innerHTML = pageHead(P.rappels) + `<p class="mute">L'appli repère les clients à relancer (contrats, entretiens annuels, contrôles d'étanchéité dans les 45 jours ou en retard). Un appui ouvre le message prêt à envoyer.</p>` +
      (L.length ? `<div class="px-sum"><b>${todo}</b> client${todo > 1 ? 's' : ''} à prévenir</div>` + L.map((r, i) => { rpMsgs[i] = r; const wa = waNum(r.tel), d = days(r.quand); return `<div class="px-it"${r.fait ? ' style="opacity:.6"' : ''}>${r.fait ? tag('Prévenu le ' + fmtD(r.fait), 't-ent') : tag(d < 0 ? 'En retard de ' + (-d) + ' j' : 'Dans ' + d + ' j', 't-dep')}<b>${esc(r.client)}</b><small>${esc(r.quoi)} · avant le ${esc(fmtD(r.quand))}</small>
        <div class="row">${wa ? `<button class="btn p" type="button" data-rpwa="${i}">WhatsApp</button>` : ''}${r.tel ? `<button class="btn" type="button" data-rpsms="${i}">SMS</button>` : ''}${r.mail ? `<button class="btn" type="button" data-rpmail="${i}">E-mail</button>` : ''}${!r.tel && !r.mail ? '<small class="mute">Pas de téléphone ni d\'e-mail : ajoute-les dans Clients</small>' : ''}<button class="btn" type="button" data-rpok="${i}">${r.fait ? 'Annuler' : '✓ Prévenu'}</button></div></div>`; }).join('')
        : '<div class="empty">Aucun client à relancer pour l\'instant.</div>');
  };
  async function rpMark(r, on) { const f = { ...((cache.rpcfg || {}).faits || {}) }; if (on) f[r.k] = today(); else delete f[r.k]; cache.rpcfg = { faits: f }; await db.doc('config/rappels').set({ faits: f, maj: Date.now() }); }

  /* ---------- bilan annuel des fluides (déclaration annuelle) ---------- */
  let blY = String(new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0));
  function blCalc(y) {
    const I = (cache.interventions || []).filter((i) => String(i.date || '').startsWith(y)), B = list('bouteilles'), by = {}, ops = [];
    const g = (f) => (by[f] = by[f] || { acq: 0, ch: 0, rec: 0, rendu: 0, n: 0, nb: 0 });
    B.filter((b) => b.type === 'neuve' && String(b.date || '').startsWith(y)).forEach((b) => { const x = g(b.fluide || '?'); x.acq += num(b.kg); x.nb++; });
    const recPar = {}; (cache.interventions || []).forEach((i) => (i.fluides || []).forEach((f) => { if (f.bout_rec) recPar[f.bout_rec] = (recPar[f.bout_rec] || 0) + num(f.recup); }));
    B.filter((b) => b.type === 'recup' && String(b.retour || '').startsWith(y)).forEach((b) => { g(b.fluide || '?').rendu += recPar[b.numero] || recPar[b.id] || 0; });
    I.forEach((i) => (i.fluides || []).forEach((f) => { if (!num(f.charge_aj) && !num(f.recup)) return; const x = g(f.fluide || '?'); x.ch += num(f.charge_aj); x.rec += num(f.recup); x.n++; ops.push({ d: i.date, c: i.client || '', e: f.equip || '', fl: f.fluide || '?', nat: f.nature || i.type || '', ch: num(f.charge_aj), rec: num(f.recup) }); }));
    ops.sort((a, b) => String(a.d).localeCompare(String(b.d)));
    return { by, ops };
  }
  const kg = (n) => (Math.round(n * 1000) / 1000).toLocaleString('fr-FR') + ' kg';
  P.bilan = { t: 'Bilan annuel des fluides', ic: '📑', d: 'Achats, charges, récupérations, retours : prêt pour la déclaration', own: 1, custom: 1 };
  CUSTOM.bilan = () => {
    watch('bouteilles');
    const { by, ops } = blCalc(blY), F = Object.keys(by).sort();
    sec.innerHTML = pageHead(P.bilan) + `<div class="wk"><button class="btn" type="button" data-bly="-1" aria-label="Année précédente">‹</button><b>Année ${esc(blY)}</b><button class="btn" type="button" data-bly="1" aria-label="Année suivante">›</button></div>
      <p class="mute">Pour la déclaration annuelle des fluides à envoyer à SOCOTEC (attestation de capacité ACO / SQ025651-001) avant le 31 janvier. Calculé à partir des bouteilles et des fiches d'intervention.</p>` +
      (F.length ? F.map((f) => { const x = by[f]; return `<div class="card"><h3 style="margin-top:0">${esc(f)}</h3>
        <div class="row" style="justify-content:space-between"><span>Fluide neuf acheté (${x.nb} bouteille${x.nb > 1 ? 's' : ''})</span><b>${kg(x.acq)}</b></div>
        <div class="row" style="justify-content:space-between"><span>Chargé dans les installations</span><b>${kg(x.ch)}</b></div>
        <div class="row" style="justify-content:space-between"><span>Récupéré</span><b>${kg(x.rec)}</b></div>
        <div class="row" style="justify-content:space-between"><span>Rendu au distributeur (Rolesco)</span><b>${kg(x.rendu)}</b></div>
        <small class="mute">${x.n} opération${x.n > 1 ? 's' : ''} sur les fiches</small></div>`; }).join('') +
        `<button class="btn p w" type="button" data-blpdf>📄 PDF du bilan ${esc(blY)}</button><button class="btn w" type="button" data-blcopy style="margin-top:8px">Copier le bilan</button>
        <details class="card" style="margin-top:12px"><summary style="cursor:pointer">Détail des ${ops.length} opérations</summary>${ops.map((o) => `<small style="display:block;border-bottom:1px solid var(--line);padding:4px 0">${esc(fmtD(o.d))} · ${esc(o.c)} · ${esc(o.e)} · ${esc(o.fl)} · ${esc(o.nat)}${o.ch ? ' · chargé ' + kg(o.ch) : ''}${o.rec ? ' · récupéré ' + kg(o.rec) : ''}</small>`).join('')}</details>`
        : '<div class="empty">Aucun mouvement de fluide enregistré pour cette année.</div>');
  };
  const blText = () => { const { by } = blCalc(blY); return `AS CLIMVENTIL — Bilan des fluides frigorigènes ${blY}\nAttestation de capacité ACO / SQ025651-001 (SOCOTEC, catégorie I)\n\n` + Object.keys(by).sort().map((f) => { const x = by[f]; return `${f} : acheté ${kg(x.acq)} · chargé ${kg(x.ch)} · récupéré ${kg(x.rec)} · rendu au distributeur ${kg(x.rendu)}`; }).join('\n'); };
  async function blPdf() {
    const L = await loadPdfLib(), { by, ops } = blCalc(blY), doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const clean = (s) => String(s || '').replace(/[^\x20-\x7E -ÿŒœ€]/g, '').replace(/ /g, ' ');
    let pg = doc.addPage([595, 842]), y = 800; const T = (s, x, sz = 10, f = F) => pg.drawText(clean(s), { x, y, size: sz, font: f });
    const nl = (h = 14) => { y -= h; if (y < 50) { pg = doc.addPage([595, 842]); y = 800; } };
    T('AS CLIMVENTIL - Bilan annuel des fluides frigorigenes ' + blY, 40, 15, B); nl(18);
    T('SASU - SIRET 895 116 002 00018 - Attestation de capacite ACO / SQ025651-001 (SOCOTEC, cat. I, valable jusqu\'au 17/06/2031)', 40, 8); nl(12);
    T('Detecteur de fuite : BOSCH CS LD 1.0 - Fluide recupere rendu a ROLESCO Fresnes', 40, 8); nl(24);
    T('Fluide', 40, 10, B); T('Achete (kg)', 140, 10, B); T('Charge (kg)', 240, 10, B); T('Recupere (kg)', 340, 10, B); T('Rendu (kg)', 450, 10, B); nl(4); pg.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 0.5 }); nl(14);
    const f3 = (n) => (Math.round(n * 1000) / 1000).toLocaleString('fr-FR').replace(/ /g, ' ');
    Object.keys(by).sort().forEach((f) => { const x = by[f]; T(f, 40, 10, B); T(f3(x.acq), 140); T(f3(x.ch), 240); T(f3(x.rec), 340); T(f3(x.rendu), 450); nl(16); });
    nl(14); T('Detail des operations', 40, 12, B); nl(16);
    ops.forEach((o) => { T(fmtD(o.d), 40, 8); T(String(o.c).slice(0, 34), 95, 8); T(String(o.e).slice(0, 22), 260, 8); T(o.fl, 370, 8); T(o.ch ? 'charge ' + f3(o.ch) : '', 420, 8); T(o.rec ? 'recup. ' + f3(o.rec) : '', 490, 8); nl(11); });
    nl(20); T('Etabli le ' + fmtD(today()) + ' - Andre Filipe GOUVEIA DA SILVA, President', 40, 9);
    const out = await doc.save();
    await dl.save({ filename: 'Bilan fluides ' + blY + ' AS CLIMVENTIL.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rpwa],[data-rpsms],[data-rpmail],[data-rpok],[data-bly],[data-blpdf],[data-blcopy]'); if (!t) return;
    try {
      const r = rpMsgs[t.dataset.rpwa || t.dataset.rpsms || t.dataset.rpmail || t.dataset.rpok];
      if (t.dataset.rpwa) { await rpMark(r, true); location.href = 'https://wa.me/' + waNum(r.tel) + '?text=' + encodeURIComponent(rpTxt(r)); return; }
      if (t.dataset.rpsms) { await rpMark(r, true); location.href = 'sms:' + String(r.tel).replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(rpTxt(r)); return; }
      if (t.dataset.rpmail) { await rpMark(r, true); location.href = 'mailto:' + r.mail + '?subject=' + encodeURIComponent('Entretien de votre climatisation — AS CLIMVENTIL') + '&body=' + encodeURIComponent(rpTxt(r)); return; }
      if (t.dataset.rpok) { await rpMark(r, !r.fait); CUSTOM.rappels(); return; }
      if (t.dataset.bly) { blY = String(+blY + (+t.dataset.bly)); CUSTOM.bilan(); return; }
      if (t.dataset.blpdf !== undefined) { toast('Préparation du PDF…'); await blPdf(); return; }
      if (t.dataset.blcopy !== undefined) { await navigator.clipboard.writeText(blText()); toast('Bilan copié'); return; }
    } catch (er) { toast('Action impossible, réessaie'); }
  });
  /* ---------- retards et absences par salarié, avec le lieu exact ---------- */
  P.retabs = { t: 'Retards et absences', ic: '⏰', d: 'Pour chaque salarié : retards et absences, avec le lieu exact (chantier, adresse, position GPS)', own: 1, custom: 1 };
  let raSel = '', raP = null, raRdv = { k: '', L: [] };
  const raK = (n) => rlFirst(n);
  const raTok = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(.)\1+/g, '$1').split(/[^a-z]+/).filter((w) => w.length >= 3);
  const raSame = (a, b) => { const B = raTok(b); return raTok(a).some((w) => B.includes(w)); };
  const raMapLL = (la, ln) => `https://www.google.com/maps/search/?api=1&query=${la},${ln}`;
  const raMapA = (a) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`;
  const raAdr = (ch) => { const c = list('chantiers').find((x) => rtN(x.nom) === rtN(ch)); return c ? c.adresse || '' : ''; };
  const raTs = (x) => (x.t && x.t.seconds ? x.t.seconds * 1000 : 0);
  const raHr = (x) => { const s = raTs(x); if (!s) return ''; const d = new Date(s); return pad2(d.getHours()) + 'h' + pad2(d.getMinutes()); };
  async function raLoadRdv(P0) {
    const k = P0.du + '_' + P0.au; if (raRdv.k === k) return; raRdv = { k, L: [] };
    try { const s = await db.collection('rdv').where('date', '>=', P0.du).get(); raRdv.L = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.date <= P0.au && r.statut !== 'annule'); if (location.hash === '#plus/retabs' && !sec.hidden) CUSTOM.retabs(); } catch (e) {}
  }
  function raData() {
    const keep = rlP; rlP = raP || (raP = rlPer()); const r = rlCalc(); rlP = keep; const P0 = r.per;
    const mem = (cache.rtmembres || []).filter((m) => !/test google/i.test(m.nom || ''));
    const names = mem.map((m) => String(m.nom || '').trim()).filter(Boolean); r.people.forEach((p) => { if (!names.some((n) => raSame(n, p.nom))) names.push(p.nom); });
    const fer = (cache.apcfg || {}).feries || [], ign = ((cache.rlcfg || {}).ignAbs) || {}, lim = today();
    const allH = cache.heures || [], allA = cache.arall || [];
    return { P0, names, per: names.map((n) => {
      const k = raK(n), p = { L: [].concat(...r.people.filter((x) => raSame(x.nom, n)).map((x) => x.L)) }, m = mem.find((x) => String(x.nom || '').trim() === n) || {};
      const A = allA.filter((a) => a.type !== 'depart' && (a.uid && m.uid ? a.uid === m.uid : raSame(a.nom, n)));
      const firstArr = (d) => A.filter((a) => a.jour === d).sort((a, b) => raTs(a) - raTs(b))[0];
      const ev = [];
      p.L.filter((x) => x.ret > 0).forEach((x) => { const g = firstArr(x.date); const ch = (x.man && x.man.lieu) || x.ch || (g && g.chantier) || ''; ev.push({ kind: 'retard', date: x.date, min: x.ret, ch, adr: (x.man && x.man.adresse) || raAdr(ch), g, src: x.src, note: x.man && x.man.note, id: x.man && x.man.id }); });
      list('retards').filter((a) => a.type === 'absence' && raSame(a.nom, n) && a.date >= P0.du && a.date <= P0.au).forEach((a) => ev.push({ kind: 'absence', date: a.date, ch: a.lieu || '', adr: a.adresse || raAdr(a.lieu), note: a.note, just: a.just, id: a.id }));
      const seen = [...allH.filter((h) => raSame(h.technicien, n)).map((h) => h.date), ...A.map((a) => a.jour)].filter(Boolean).sort();
      const start = seen[0] || '9999', ap = apPers().find((x) => raSame(x.nom, n));
      for (let d = P0.du > start ? P0.du : start; d <= P0.au && d < lim; d = apAdd(d, 1)) {
        const wd = new Date(d + 'T12:00').getDay(); if (wd === 0 || wd === 6 || fer.includes(d)) continue;
        if (allH.some((h) => h.date === d && raSame(h.technicien, n)) || A.some((a) => a.jour === d)) continue;
        if (ev.some((e) => e.date === d && e.kind === 'absence') || ign[k + '_' + d]) continue;
        if (ap && ['ecole', 'hors', 'ferie'].includes(apDay(ap.cal, d))) continue;
        if (list('conges').some((c) => c.statut === 'Accepté' && c.du <= d && d <= c.au && ((m.email && c.qui === m.email) || (c.auteur && m.uid && c.auteur === m.uid)))) continue;
        const rv = raRdv.L.filter((x) => x.date === d && m.uid && x.tech === m.uid);
        ev.push({ kind: 'nopoint', date: d, ch: rv.map((x) => x.client || x.objet).filter(Boolean).join(', '), adr: (rv[0] && rv[0].adresse) || '', key: k + '_' + d });
      }
      ev.sort((a, b) => b.date.localeCompare(a.date));
      return { nom: n, k, ev, nR: ev.filter((e) => e.kind === 'retard').length, minR: ev.filter((e) => e.kind === 'retard').reduce((s, e) => s + e.min, 0), nA: ev.filter((e) => e.kind === 'absence').length, nN: ev.filter((e) => e.kind === 'nopoint').length };
    }) };
  }
  CUSTOM.retabs = () => {
    watch('retards'); watch('conges', 1);
    const D = raData(); raLoadRdv(D.P0);
    if (!D.per.some((x) => x.k === raSel)) raSel = D.per[0] ? D.per[0].k : '';
    const cur = D.per.find((x) => x.k === raSel), dj = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const lieu = (e, lab) => `${e.ch || e.adr ? `<small>📍 ${lab} : <b>${esc(e.ch || '—')}</b>${e.adr ? ` — <a href="${raMapA(e.adr)}" target="_blank" rel="noopener">${esc(e.adr)}</a>` : ''}</small>` : `<small class="mute">📍 ${lab} : non renseigné</small>`}`;
    const card = (e) => {
      if (e.kind === 'retard') return `<div class="px-it" style="border-left:5px solid #ea8a00">${tag('Retard ' + rlR(e.min), 't-dep')}<b>⏰ ${esc(dj(e.date))}</b>${lieu(e, 'Chantier')}${e.g && e.g.lat ? `<small>🛰️ Position à l'arrivée${raHr(e.g) ? ' (' + raHr(e.g) + ')' : ''} : <a href="${raMapLL(e.g.lat, e.g.lng)}" target="_blank" rel="noopener">voir sur la carte</a></small><small data-radist="${esc(e.date)}" data-rach="${esc(e.g.chantier || e.ch)}" data-ralat="${e.g.lat}" data-ralng="${e.g.lng}" data-raacc="${e.g.acc || 0}">Calcul de la distance…</small>` : '<small class="mute">🛰️ Pas de pointage GPS ce jour-là</small>'}${e.src ? `<small class="mute">${esc(e.src)}</small>` : ''}${e.note ? `<small>📝 ${esc(e.note)}</small>` : ''}</div>`;
      if (e.kind === 'absence') return `<div class="px-it" style="border-left:5px solid #c62828">${tag(e.just ? 'Absence justifiée' : 'Absence', e.just ? '' : 't-dep')}<b>🚫 ${esc(dj(e.date))}</b>${lieu(e, 'Lieu prévu')}${e.note ? `<small>📝 ${esc(e.note)}</small>` : ''}<div class="row"><button class="lk" type="button" data-radel="${esc(e.id)}">retirer</button></div></div>`;
      return `<div class="px-it" style="border-left:5px solid #9aa5b1">${tag('Aucun pointage', '')}<b>❓ ${esc(dj(e.date))}</b>${e.ch || e.adr ? lieu(e, 'Prévu au planning') : '<small class="mute">📍 Rien de prévu au planning ce jour-là</small>'}<div class="row"><button class="btn" type="button" data-raabs="${esc(e.date)}">🚫 Noter absent</button><button class="btn" type="button" data-raign="${esc(e.key)}">✔ Il était là</button></div></div>`;
    };
    const chs = list('chantiers').map((c) => c.nom).filter(Boolean);
    sec.innerHTML = pageHead(P.retabs) + `<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><div class="f" style="flex:1;min-width:130px"><label for="ra-du">Du</label><input id="ra-du" type="date" value="${esc(D.P0.du)}"></div><div class="f" style="flex:1;min-width:130px"><label for="ra-au">Au</label><input id="ra-au" type="date" value="${esc(D.P0.au)}"></div></div><small class="mute">Le retard vient du pointage (1re heure du jour ou arrivée GPS, début prévu ${esc((cache.rlcfg || {}).debut || '08:00')}). Le lieu : le chantier, son adresse et la position GPS au moment du pointage. Un jour de semaine sans aucun pointage (hors congés acceptés, fériés et école des apprentis) est signalé pour que tu dises s'il était absent.</small></div>`
      + (D.per.length ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">${D.per.map((x) => `<button class="btn${x.k === raSel ? ' p' : ''}" type="button" data-rasel="${esc(x.k)}">${esc(x.nom)}${x.nR + x.nA + x.nN ? ` <span class="px-n" style="position:static">${x.nR + x.nA + x.nN}</span>` : ''}</button>`).join('')}</div>` : '')
      + (cur ? `<div class="px-sum"><b>${esc(cur.nom)}</b> · ${cur.nR} retard${cur.nR > 1 ? 's' : ''} (${rlR(cur.minR)}) · ${cur.nA} absence${cur.nA > 1 ? 's' : ''}${cur.nN ? ' · ' + cur.nN + ' jour' + (cur.nN > 1 ? 's' : '') + ' sans pointage à vérifier' : ''}</div>
        <details class="card"><summary style="cursor:pointer"><b>➕ Noter un retard ou une absence pour ${esc(cur.nom)}</b></summary><form id="ra-f" style="margin-top:8px">
          <div class="row" style="gap:8px"><div class="f" style="flex:1"><label for="ra-ty">Quoi</label><select id="ra-ty"><option value="retard">⏰ Retard</option><option value="absence">🚫 Absence</option></select></div><div class="f" style="flex:1"><label for="ra-d">Jour</label><input id="ra-d" type="date" value="${esc(today())}" required></div></div>
          <div class="f" id="ra-mw"><label for="ra-m">Retard (minutes)</label><input id="ra-m" type="number" min="0" step="5" inputmode="numeric" placeholder="30"></div>
          <div class="f"><label for="ra-ch">Lieu (chantier)</label><input id="ra-ch" list="ra-chl" placeholder="Chantier où il devait être"><datalist id="ra-chl">${chs.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
          <div class="f"><label for="ra-ad">Adresse exacte</label><input id="ra-ad" placeholder="Se remplit avec l'adresse du chantier"></div>
          <div class="f"><label for="ra-no">Note</label><input id="ra-no" placeholder="Ex. pas prévenu, bouchons, malade…"></div>
          <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input id="ra-j" type="checkbox"> Justifié (prévenu, certificat…)</label>
          <button class="btn p w" type="submit">Enregistrer</button></form></details>
        ${cur.ev.length ? cur.ev.map(card).join('') : '<div class="empty">Aucun retard ni absence sur cette période. 👍</div>'}` : '<div class="empty">Aucun salarié.</div>');
    sec.querySelectorAll('[data-radist]').forEach(async (el) => { const p = await arPlace(el.dataset.rach); if (!document.body.contains(el)) return; if (!p) { el.textContent = 'Adresse du chantier introuvable : voir la position sur la carte'; return; } const m = arDist(+el.dataset.ralat, +el.dataset.ralng, p.lat, p.lng), ok = m <= 300 + (+el.dataset.raacc || 0); el.innerHTML = (ok ? '✅ Il était bien sur le chantier' : '⚠️ Loin du chantier') + ' — ' + (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' km') + ' de l\'adresse'; el.style.color = ok ? '' : '#c62828'; });
  };
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t || !t.id) return;
    if (t.id === 'ra-du' || t.id === 'ra-au') { const du = document.getElementById('ra-du').value, au = document.getElementById('ra-au').value; if (du && au && du <= au) { raP = { du, au }; CUSTOM.retabs(); } }
    if (t.id === 'ra-ty') { const w = document.getElementById('ra-mw'); if (w) w.style.display = t.value === 'absence' ? 'none' : ''; }
    if (t.id === 'ra-ch') { const a = document.getElementById('ra-ad'); const v = raAdr(t.value); if (a && v) a.value = v; }
  });
  document.addEventListener('submit', async (e) => {
    if (!e.target || e.target.id !== 'ra-f') return; e.preventDefault();
    const D = raData(), cur = D.per.find((x) => x.k === raSel); if (!cur) return;
    const g = (i) => (document.getElementById(i) || {}).value || '', type = g('ra-ty'), date = g('ra-d'), min = Math.max(0, Math.round(+g('ra-m') || 0));
    if (!date) return toast('Indique le jour'); if (type === 'retard' && !min) return toast('Indique le retard en minutes');
    const d = { date, nom: cur.nom, min: type === 'retard' ? min : 0, note: g('ra-no').trim(), type, lieu: g('ra-ch').trim(), adresse: g('ra-ad').trim(), just: !!(document.getElementById('ra-j') || {}).checked, cree: Date.now(), auteur: uid };
    try { const old = list('retards').find((r) => r.date === date && raSame(r.nom, cur.nom) && (r.type || 'retard') === type); if (old) await db.doc('retards/' + old.id).set(d); else await db.collection('retards').add(d); toast(type === 'absence' ? 'Absence enregistrée' : 'Retard enregistré'); setTimeout(() => CUSTOM.retabs(), 400); } catch (er) { toast('Enregistrement impossible'); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rasel],[data-raabs],[data-raign],[data-radel]'); if (!t) return;
    if (t.dataset.rasel !== undefined) { raSel = t.dataset.rasel; CUSTOM.retabs(); return; }
    if (t.dataset.raabs) { const D = raData(), cur = D.per.find((x) => x.k === raSel), ev = cur && cur.ev.find((x) => x.kind === 'nopoint' && x.date === t.dataset.raabs); if (!cur) return;
      try { await db.collection('retards').add({ date: t.dataset.raabs, nom: cur.nom, min: 0, type: 'absence', lieu: (ev && ev.ch) || '', adresse: (ev && ev.adr) || '', note: '', just: false, cree: Date.now(), auteur: uid }); toast('Absence enregistrée'); setTimeout(() => CUSTOM.retabs(), 400); } catch (er) { toast('Impossible'); } return; }
    if (t.dataset.raign) { try { await db.doc('config/releve').set({ ignAbs: { [t.dataset.raign]: 1 } }, { merge: true }); toast('Noté : il était présent'); setTimeout(() => CUSTOM.retabs(), 400); } catch (er) { toast('Impossible'); } return; }
    if (t.dataset.radel) { if (!confirm('Retirer cette absence ?')) return; try { await db.doc('retards/' + t.dataset.radel).delete(); toast('Absence retirée'); setTimeout(() => CUSTOM.retabs(), 400); } catch (er) { toast('Impossible'); } }
  });
  /* ---------- relevé mensuel des heures et retards (pour le comptable) ---------- */
  P.releve = { t: 'Relevé des heures', ic: '🗓️', d: 'Heures et retards de chaque salarié, PDF à imprimer pour le comptable', own: 1, custom: 1 };
  const rlFirst = (s) => String(s || '').trim().split(/\s+/)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rlHM = (s) => { const [a, b] = String(s || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
  const rlH = (m) => Math.floor(m / 60) + 'h' + pad2(Math.round(m % 60));
  const rlR = (m) => !m ? '—' : m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? pad2(m % 60) : '');
  const rlClock = (ts) => { const d = ts && ts.toDate ? ts.toDate() : null; return d ? pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : ''; };
  const rlPer = () => {
    const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8);
    const end = d >= 25 ? new Date(y, m - 1, 25) : new Date(y, m - 2, 25), start = new Date(end.getFullYear(), end.getMonth() - 1, 26);
    return { du: iso(start), au: iso(end) };
  };
  let rlP = null;
  function rlCalc() {
    const P0 = rlP || (rlP = rlPer()), deb = rlHM((cache.rlcfg || {}).debut || '08:00');
    const H = (cache.heures || []).filter((h) => h.date >= P0.du && h.date <= P0.au);
    const R = list('retards').filter((r) => r.date >= P0.du && r.date <= P0.au);
    const A = (cache.arall || []).filter((a) => a.type !== 'depart' && a.jour >= P0.du && a.jour <= P0.au);
    const people = {};
    const get = (nom) => { const k = rlFirst(nom); if (!k) return null; return people[k] || (people[k] = { nom: String(nom).trim(), jours: {} }); };
    H.forEach((h) => { const p = get(h.technicien); if (!p) return; const j = p.jours[h.date] || (p.jours[h.date] = { date: h.date, ent: [] }); j.ent.push(h); });
    R.forEach((r) => { const p = get(r.nom); if (!p) return; const j = p.jours[r.date] || (p.jours[r.date] = { date: r.date, ent: [] }); if (r.type === 'absence') j.abs = r; else j.man = r; });
    Object.values(people).forEach((p) => {
      p.L = Object.values(p.jours).sort((a, b) => a.date.localeCompare(b.date)).map((j) => {
        const e = j.ent.slice().sort((a, b) => String(a.debut).localeCompare(String(b.debut)));
        const arr = e.length ? e[0].debut : '', dep = e.length ? e.reduce((m, x) => (String(x.fin) > m ? String(x.fin) : m), '') : '';
        const min = e.reduce((s, x) => s + Math.max(0, rlHM(x.fin) - rlHM(x.debut) - num(x.pause)), 0);
        const ch = [...new Set(e.map((x) => x.chantier).filter(Boolean))].join(', ');
        const gps = A.filter((a) => a.jour === j.date && rlFirst(a.nom) === rlFirst(p.nom)).map((a) => rlClock(a.t)).filter(Boolean).sort()[0] || '';
        let ret = 0, src = '';
        if (j.man) { ret = Math.max(0, Math.round(num(j.man.min))); src = j.man.note || 'saisi'; }
        else if (e.length) { const reel = gps && rlHM(gps) > rlHM(arr) + 5 ? gps : arr; ret = Math.max(0, rlHM(reel) - deb); if (reel === gps && ret) src = 'arrivée GPS ' + gps; }
        return { date: j.date, ch: ch || (j.abs ? 'ABSENT' + (j.abs.lieu ? ' - ' + j.abs.lieu : '') : ''), arr, dep, gps, min, ret, src, man: j.man, abs: j.abs };
      });
      p.min = p.L.reduce((s, x) => s + x.min, 0); p.ret = p.L.reduce((s, x) => s + x.ret, 0); p.nRet = p.L.filter((x) => x.ret > 0).length; p.nJ = p.L.filter((x) => x.min > 0).length; p.nAbs = p.L.filter((x) => x.abs).length;
      const wk = {}; p.L.forEach((x) => { const d = new Date(x.date + 'T12:00'), k = iso(new Date(d.getTime() - ((d.getDay() + 6) % 7) * 864e5)); wk[k] = (wk[k] || 0) + x.min; });
      p.hs = Object.values(wk).reduce((s, v) => s + Math.max(0, v - 35 * 60), 0);
    });
    return { per: P0, deb, people: Object.values(people).sort((a, b) => a.nom.localeCompare(b.nom)) };
  }
  CUSTOM.releve = () => {
    watch('retards');
    const r = rlCalc(), dj = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    sec.innerHTML = pageHead(P.releve) + `<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap">
        <div class="f" style="flex:1;min-width:130px"><label for="rl-du">Du</label><input id="rl-du" type="date" value="${esc(r.per.du)}"></div>
        <div class="f" style="flex:1;min-width:130px"><label for="rl-au">Au</label><input id="rl-au" type="date" value="${esc(r.per.au)}"></div>
        <div class="f" style="flex:1;min-width:110px"><label for="rl-deb">Début prévu</label><input id="rl-deb" type="time" value="${esc((cache.rlcfg || {}).debut || '08:00')}"></div></div>
        <small class="mute">Le retard se calcule sur la 1re heure pointée du jour (ou l'arrivée GPS si elle est plus tard). Tu peux aussi saisir un retard à la main, il remplace le calcul.</small></div>
      <div class="row" style="gap:8px;margin:10px 0"><button class="btn p" type="button" data-rlpdf style="flex:1;min-height:52px">📄 PDF à imprimer / envoyer</button></div>${pyCard(r)}
      <details class="card"><summary style="cursor:pointer"><b>➕ Saisir un retard à la main</b></summary><form id="rl-f" style="margin-top:8px">
        <div class="f"><label for="rl-n">Salarié</label><select id="rl-n">${[...new Set([...(cache.rtmembres || []).map((m) => m.nom).filter(Boolean), ...r.people.map((p) => p.nom)])].map((n) => `<option>${esc(n)}</option>`).join('')}</select></div>
        <div class="row" style="gap:8px"><div class="f" style="flex:1"><label for="rl-d">Jour</label><input id="rl-d" type="date" value="${esc(today())}" required></div><div class="f" style="flex:1"><label for="rl-m">Retard (minutes)</label><input id="rl-m" type="number" min="0" step="5" inputmode="numeric" required placeholder="45"></div></div>
        <div class="f"><label for="rl-no">Note (facultatif)</label><input id="rl-no" placeholder="Ex. bouchons, pas prévenu…"></div>
        <button class="btn p w" type="submit">Enregistrer le retard</button></form></details>
      <h3>Récapitulatif du ${esc(fmtD(r.per.du))} au ${esc(fmtD(r.per.au))}</h3>` +
      (r.people.length ? `<table><thead><tr><th>Salarié</th><th class="n">Jours</th><th class="n">Heures</th><th class="n">Retard total</th></tr></thead><tbody>${r.people.map((p) => `<tr><td>${esc(p.nom)}</td><td class="n">${p.nJ}</td><td class="n"><b>${rlH(p.min)}</b></td><td class="n"><b style="color:${p.ret ? '#c62828' : 'inherit'}">${rlR(p.ret)}</b>${p.nRet ? `<br><small>${p.nRet} jour${p.nRet > 1 ? 's' : ''}</small>` : ''}</td></tr>`).join('')}</tbody></table>` +
        r.people.map((p) => `<details class="card" style="margin-top:10px"><summary style="cursor:pointer"><b>${esc(p.nom)}</b> · ${rlH(p.min)} · retard ${rlR(p.ret)}</summary>
          ${p.L.map((x) => `<div style="border-bottom:1px solid var(--line);padding:6px 0;font-size:14px"><b>${esc(dj(x.date))}</b> ${x.arr ? esc(x.arr) + '–' + esc(x.dep) : ''} · ${rlH(x.min)}${x.ret ? ` · <b style="color:#c62828">retard ${rlR(x.ret)}</b>` : ''}${x.ch ? `<br><small class="mute">${esc(x.ch)}</small>` : ''}${x.src ? `<br><small class="mute">${esc(x.src)}</small>` : ''}${x.man ? ` <button class="lk" type="button" data-rldel="${esc(x.man.id)}">retirer le retard saisi</button>` : ''}</div>`).join('')}</details>`).join('')
        : '<div class="empty">Aucune heure pointée sur cette période.</div>');
  };
  // Salaires : le 25, André vérifie le relevé puis le valide ; le comptable reçoit le PDF + le récapitulatif par mail.
  // Heures sup : jamais déclarées sans l'accord d'André (case à cocher par salarié).
  let pyC = null;
  function pyWatch() { if (pyC !== null || !db) return; pyC = {}; db.doc('config/paie').onSnapshot((s) => { pyC = s.exists ? s.data() : {}; refresh(); }, () => {}); }
  const pyNom = (q) => { const m = (cache.rtmembres || []).find((x) => String(x.email || '').toLowerCase() === String(q || '').toLowerCase() || x.uid === q); return m && m.nom ? m.nom : String(q || ''); };
  const pyEur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  function pyData(r) {
    const CG = list('conges').filter((x) => x.statut === 'Accepté' && x.du <= r.per.au && x.au >= r.per.du).sort((a, b) => String(a.du).localeCompare(String(b.du)));
    const FT = {}; list('frais').filter((x) => x.date >= r.per.du && x.date <= r.per.au).forEach((x) => { const n = pyNom(x.qui); FT[n] = (FT[n] || 0) + num(x.montant); });
    return { CG, FT };
  }
  function pyCard(r) {
    pyWatch(); watch('conges', 1); watch('frais', 1);
    const c = pyC || {}, A = (c.hs || {})[r.per.au] || {}, sent = (c.envois || {})[r.per.au], { CG, FT } = pyData(r), HS = r.people.filter((p) => p.hs > 0);
    return `<div class="card" style="border:2px solid #1b8a3a;margin:10px 0"><h3 style="margin-top:0">💶 Envoi au comptable (salaires)</h3>
      <small class="mute">Vérifie le relevé, puis valide : ton Yahoo Mail s'ouvre avec le PDF des heures, absences et retards, les congés et les notes de frais pour le comptable, du ${esc(fmtD(r.per.du))} au ${esc(fmtD(r.per.au))}.</small>
      <div class="f" style="margin-top:8px"><label for="py-mail">E-mail du comptable</label><input id="py-mail" type="email" value="${esc(c.email || '')}" placeholder="Adresse du cabinet pour les salaires"></div>
      <b>Heures au-delà de 35 h par semaine</b>
      ${HS.length ? HS.map((p) => `<label style="display:flex;gap:10px;align-items:center;margin:6px 0"><input type="checkbox" data-pyhs="${esc(rlFirst(p.nom))}"${A[rlFirst(p.nom)] ? ' checked' : ''} style="width:22px;height:22px"><span>${esc(p.nom)} : ${rlH(p.hs)} — déclarer en heures sup</span></label>`).join('') + '<small class="mute">Non coché = pas déclaré au comptable. Rien n\'est déclaré sans ton accord.</small>' : '<p class="mute" style="margin:4px 0">Aucune.</p>'}
      <b style="display:block;margin-top:8px">Congés acceptés</b>${CG.length ? CG.map((x) => `<div><small>${esc(pyNom(x.qui))} : ${esc(x.type || 'Congé')} du ${esc(fmtD(x.du))} au ${esc(fmtD(x.au))}</small></div>`).join('') : '<p class="mute" style="margin:4px 0">Aucun.</p>'}
      <b style="display:block;margin-top:8px">Notes de frais</b>${Object.keys(FT).length ? Object.entries(FT).map(([n, v]) => `<div><small>${esc(n)} : ${pyEur(v)} TTC</small></div>`).join('') : '<p class="mute" style="margin:4px 0">Aucune.</p>'}
      <button class="btn p w" type="button" data-pysend style="margin-top:10px;min-height:52px"${/@/.test(c.email || '') ? '' : ' disabled'}>✅ Valider et envoyer depuis Yahoo</button>
      ${!/@/.test(c.email || '') ? '<small class="mute">Indique d\'abord l\'e-mail du comptable.</small>' : ''}
      ${sent ? `<p style="margin:8px 0 0">${sent.statut === 'erreur' ? '⚠️ Envoi impossible : ' + esc(sent.erreur || '') : '✅ Préparé dans Yahoo Mail le ' + new Date(sent.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + ' à ' + esc(sent.to)}</p>` : ''}</div>`;
  }
  async function pySend(btn) {
    const c = pyC || {}, to = String(c.email || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast('E-mail du comptable');
    const res = await rlPdf(true), r = res.r, A = (c.hs || {})[r.per.au] || {}, { CG, FT } = pyData(r);
    if (!confirm('Envoyer les éléments de paie du ' + fmtD(r.per.du) + ' au ' + fmtD(r.per.au) + ' à ' + to + ' ?')) return;
    btn.disabled = true;
    let b = ''; const u = res.out; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    const hs = r.people.filter((p) => p.hs > 0 && A[rlFirst(p.nom)]);
    const texte = 'Bonjour,\n\nVeuillez trouver ci-joint le relevé des heures, absences et retards de nos salariés du ' + fmtD(r.per.du) + ' au ' + fmtD(r.per.au) + ', pour l\'établissement des salaires.\n\n'
      + r.people.map((p) => '• ' + p.nom + ' : ' + p.nJ + ' jour' + (p.nJ > 1 ? 's' : '') + ' travaillé' + (p.nJ > 1 ? 's' : '') + ', ' + rlH(p.min) + (p.nAbs ? ', ' + p.nAbs + ' absence' + (p.nAbs > 1 ? 's' : '') : '') + (p.ret ? ', retards ' + rlR(p.ret) : '')).join('\n')
      + '\n\nCongés et absences acceptés : ' + (CG.length ? '\n' + CG.map((x) => '• ' + pyNom(x.qui) + ' : ' + (x.type || 'Congé') + ' du ' + fmtD(x.du) + ' au ' + fmtD(x.au)).join('\n') : 'aucun.')
      + '\n\nNotes de frais à rembourser : ' + (Object.keys(FT).length ? '\n' + Object.entries(FT).map(([n, v]) => '• ' + n + ' : ' + pyEur(v) + ' TTC').join('\n') : 'aucune.')
      + '\n\nHeures supplémentaires : ' + (hs.length ? '\n' + hs.map((p) => '• ' + p.nom + ' : ' + rlH(p.hs)).join('\n') : 'aucune.')
      + '\n\nCordialement,\nAndré Filipe GOUVEIA DA SILVA\nPrésident – AS CLIMVENTIL\n06 99 09 58 97';
    try {
      const sujet = 'AS CLIMVENTIL – Éléments de paie ' + res.mo;
      try { await navigator.clipboard.writeText(to); } catch (e) {}
      await db.doc('config/paie').set({ envois: { [r.per.au]: { t: Date.now(), to, statut: 'yahoo' } } }, { merge: true });
      db.doc('config/releve').set({ imprime: r.per.au.slice(0, 7) }, { merge: true }).catch(() => {});
      alert('Choisis Yahoo Mail : le PDF et le texte sont prêts.\n\nL\'adresse du comptable (' + to + ') est copiée : appuie longtemps dans « À » puis « Coller », et envoie.');
      await dl.save({ filename: 'Releve heures ' + res.mo + ' AS CLIMVENTIL.pdf', data: new Blob([res.out], { type: 'application/pdf' }), text: texte, subject: sujet });
    } catch (e) { btn.disabled = false; if (String(e && e.message) !== 'reserve') toast('Envoi impossible'); }
  }
  document.addEventListener('change', async (e) => {
    const t = e.target; if (!owner || !db || !t) return;
    if (t.id === 'py-mail') { await db.doc('config/paie').set({ email: t.value.trim() }, { merge: true }); toast('E-mail du comptable enregistré'); return; }
    if (t.dataset && t.dataset.pyhs !== undefined) { const r = rlCalc(); await db.doc('config/paie').set({ hs: { [r.per.au]: { [t.dataset.pyhs]: t.checked } } }, { merge: true }); }
  });
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-pysend]'); if (t && owner) pySend(t); });
  async function rlPdf(send) {
    const r = rlCalc(), L = await loadPdfLib(), doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const clean = (s) => String(s ?? '').replace(/–/g, '-').replace(/[^\x20-\x7E\xA0-\xFFŒœ€]/g, '').replace(/ /g, ' ');
    const red = L.rgb(.78, .16, .16), grey = L.rgb(.45, .45, .45);
    let pg, y; const T = (s, x, sz = 10, f = F, c) => pg.drawText(clean(s), { x, y, size: sz, font: f, color: c });
    const R = (s, x, sz = 10, f = F, c) => T(s, x - f.widthOfTextAtSize(clean(s), sz), sz, f, c);
    const line = () => { pg.drawLine({ start: { x: 40, y: y - 4 }, end: { x: 555, y: y - 4 }, thickness: .5, color: grey }); };
    const head = (t) => { pg = doc.addPage([595, 842]); y = 800; T('AS CLIMVENTIL', 40, 16, B, L.rgb(.08, .4, .75)); R('Relevé des heures, retards et absences', 555, 12, B); y -= 16; T(t, 40, 11, B); R('Période du ' + fmtD(r.per.du) + ' au ' + fmtD(r.per.au), 555, 10); y -= 13; T('Heure de début prévue : ' + rlH(r.deb).replace('h', 'h'), 40, 9, F, grey); y -= 22; };
    const nl = (h, t) => { y -= h; if (y < 60) head(t + ' (suite)'); };
    head('Récapitulatif');
    T('Salarié', 40, 10, B); R('Jours', 300, 10, B); R('Heures', 390, 10, B); R('Jours de retard', 480, 10, B); R('Retard total', 555, 10, B); line(); nl(18, 'Récapitulatif');
    let tm = 0, tr = 0;
    r.people.forEach((p) => { T(p.nom + (p.nAbs ? '  (' + p.nAbs + ' absence' + (p.nAbs > 1 ? 's' : '') + ')' : ''), 40, 10, F, p.nAbs ? red : undefined); R(String(p.nJ), 300); R(rlH(p.min), 390, 10, B); R(String(p.nRet), 480); R(rlR(p.ret), 555, 10, B, p.ret ? red : undefined); tm += p.min; tr += p.ret; nl(16, 'Récapitulatif'); });
    line(); nl(16, 'Récapitulatif'); T('TOTAL', 40, 10, B); R(rlH(tm), 390, 10, B); R(rlR(tr), 555, 10, B, tr ? red : undefined);
    r.people.forEach((p) => {
      head(p.nom);
      T('Date', 40, 9, B); T('Chantier', 120, 9, B); R('Arrivée', 350, 9, B); R('Départ', 400, 9, B); R('Heures', 455, 9, B); R('Retard', 555, 9, B); line(); nl(16, p.nom);
      p.L.forEach((x) => {
        T(new Date(x.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }), 40, 9);
        T(String(x.ch || '').slice(0, 40), 120, 9); R(x.arr, 350, 9); R(x.dep, 400, 9); R(x.min ? rlH(x.min) : '', 455, 9); R(rlR(x.ret), 555, 9, x.ret ? B : F, x.ret ? red : undefined);
        if (x.src) { nl(10, p.nom); T(x.src, 130, 7, F, grey); }
        if (x.abs) { nl(11, p.nom); T('ABSENCE' + (num(x.abs.min) ? ' ' + rlH(num(x.abs.min)) : '') + (x.abs.lieu ? ' - ' + x.abs.lieu : '') + (x.abs.note ? ' : ' + x.abs.note : '') + (x.abs.just ? ' (justifiée)' : ' (non justifiée)'), 120, 8, B, red); }
        nl(14, p.nom);
      });
      line(); nl(16, p.nom); T('TOTAL ' + p.nom, 40, 10, B); R(rlH(p.min), 455, 10, B); R(rlR(p.ret), 555, 10, B, p.ret ? red : undefined);
      nl(14, p.nom); T(p.nJ + ' jour' + (p.nJ > 1 ? 's' : '') + ' travaillé' + (p.nJ > 1 ? 's' : '') + ' · ' + p.nRet + ' jour' + (p.nRet > 1 ? 's' : '') + ' avec retard' + (p.nAbs ? ' · ' + p.nAbs + ' absence' + (p.nAbs > 1 ? 's' : '') : ''), 40, 9, F, grey);
      if (p.hs && (((pyC || {}).hs || {})[r.per.au] || {})[rlFirst(p.nom)]) { nl(14, p.nom); T('Heures supplementaires autorisees par l\'employeur : ' + rlH(p.hs), 40, 9, B); }
      nl(40, p.nom); T('Signature du salarié :', 40, 9); T('Signature de l\'employeur :', 320, 9);
    });
    const pages = doc.getPages(); pages.forEach((p, i) => p.drawText(clean('AS CLIMVENTIL - SASU - SIRET 895 116 002 00018 - Établi le ' + fmtD(today()) + ' - page ' + (i + 1) + '/' + pages.length), { x: 40, y: 25, size: 7, font: F, color: grey }));
    const out = await doc.save(), mo = new Date(r.per.au + 'T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    if (send === true) return { out, mo, r };
    try { arFs().doc('config/releve').set({ imprime: r.per.au.slice(0, 7) }, { merge: true }); } catch (e) {}
    await dl.save({ filename: 'Releve heures ' + mo + ' AS CLIMVENTIL.pdf', data: new Blob([out], { type: 'application/pdf' }), text: 'Bonjour,\n\nVeuillez trouver ci-joint le relevé des heures et des retards de nos salariés du ' + fmtD(r.per.du) + ' au ' + fmtD(r.per.au) + '.\n\nCordialement,\nAndré Filipe GOUVEIA DA SILVA\nAS CLIMVENTIL' });
  }
  function rlHome() {
    const t = today(), d = +t.slice(8), k = t.slice(0, 7), c = cache.rlcfg || {};
    if (d < 25 || c.imprime === k) return '';
    return `<div class="px-msg" style="background:#e3f2fd;border-color:#90caf9"><b>🗓️ Relevé des heures du mois prêt</b><small>Heures et retards de chaque salarié, à imprimer pour le comptable.</small><button class="btn p w" type="button" data-pxgo="releve" style="margin-top:8px">Ouvrir le relevé</button></div>`;
  }
  function rlNotif() { // le 25 : une notification aux administrateurs, une fois par mois
    const f = arFs(), t = today(); if (!f || +t.slice(8) < 25) return;
    f.doc('config/releve').get().then((d) => { const k = t.slice(0, 7); if (((d.exists && d.data()) || {}).notif === k) return; return f.doc('config/releve').set({ notif: k }, { merge: true }).then(() => { if (window.__nfPush) window.__nfPush('owner', '🗓️ Le relevé des heures et retards du mois est prêt à imprimer pour le comptable', '#plus/releve'); }); }).catch(() => {});
  }
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.id || !/^rl-(du|au|deb)$/.test(t.id)) return;
    if (t.id === 'rl-deb') { if (t.value) { cache.rlcfg = { ...(cache.rlcfg || {}), debut: t.value }; try { arFs().doc('config/releve').set({ debut: t.value }, { merge: true }); } catch (er) {} } }
    else { const du = $('#rl-du').value, au = $('#rl-au').value; if (du && au && du <= au) rlP = { du, au }; }
    t.blur(); CUSTOM.releve();
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'rl-f') return; e.preventDefault();
    const d = { nom: $('#rl-n').value, date: $('#rl-d').value, min: Math.max(0, Math.round(num($('#rl-m').value))), note: $('#rl-no').value.trim(), cree: Date.now() };
    if (!d.nom || !d.date) return toast('Choisis le salarié et le jour');
    try { const old = list('retards').find((r) => r.date === d.date && rlFirst(r.nom) === rlFirst(d.nom)); if (old) await arFs().doc('retards/' + old.id).set(d); else await arFs().collection('retards').add(d); toast('Retard enregistré'); document.activeElement && document.activeElement.blur(); setTimeout(() => CUSTOM.releve(), 400); } catch (er) { toast('Enregistrement impossible'); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rlpdf],[data-rldel]'); if (!t) return;
    if (t.dataset.rldel) { try { await arFs().doc('retards/' + t.dataset.rldel).delete(); toast('Retard retiré'); setTimeout(() => CUSTOM.releve(), 400); } catch (er) { toast('Impossible'); } return; }
    toast('Préparation du PDF…'); try { await rlPdf(); } catch (er) { if (!er || er.name !== 'AbortError') toast('PDF non créé, réessaie'); }
  });

  /* ---------- documents du personnel : fiches de paie, attestations ---------- */
  P.docsal = { t: 'Fiches de paie et documents', ic: '🗂️', d: 'Fiches de paie, attestations : à télécharger ou imprimer', custom: 1 };
  const DS_TYPES = ['Fiche de paie', 'Attestation', 'Formation / habilitation', 'Permis de conduire', 'Habilitation électrique', 'Attestation fluides (frigoriste)', 'Visite médicale', 'Carte BTP', 'CACES / nacelle', 'SST (secourisme)', 'Contrat / avenant', 'Autre document'];
  const dsExpTxt = (d) => { if (!d.expire) return ''; const n = days(d.expire); return `<small style="color:${n < 0 ? '#c62828' : n <= 30 ? '#e65100' : '#2e7d32'}">${n < 0 ? '⛔ Plus valable depuis le ' : n <= 30 ? '⏳ Plus valable le ' : '✅ Valable jusqu\'au '}${esc(fmtD(d.expire))}</small>`; };
  const dsExpL = () => (typeof dsList === 'undefined' ? [] : dsList).filter((d) => d.expire && days(d.expire) <= 30).sort((a, b) => String(a.expire).localeCompare(String(b.expire)));
  const dsStore = () => { try { return window.firebase && firebase.storage ? firebase.storage() : null; } catch (e) { return null; } };
  const dsT = (ms) => { if (!ms) return ''; const d = new Date(ms); return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  let dsList = [], dsOn = false, dsFor = '';
  function dsWatch() {
    const f = arFs(); if (!f || dsOn || !uid) return; dsOn = true;
    const q = owner ? f.collection('docsal') : f.collection('docsal').where('uid', '==', uid);
    q.onSnapshot((s) => { dsList = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.cree || 0) - (a.cree || 0)); if (location.hash === '#plus/docsal' && !sec.hidden && !$('#ds-f input:focus')) CUSTOM.docsal(); else refresh(); }, () => {});
  }
  const dsNew = () => owner ? 0 : dsList.filter((d) => !d.vu).length;
  function dsStatus(d) {
    const s = [];
    if (d.vu) s.push('👁️ ouvert le ' + dsT(d.vu)); if (d.dl) s.push('⬇️ téléchargé le ' + dsT(d.dl)); if (d.imp) s.push('🖨️ imprimé le ' + dsT(d.imp));
    return s.length ? s.join(' · ') : (owner ? '⏳ pas encore ouvert' : '🆕 nouveau');
  }
  document.addEventListener('change', async (e) => { const t = e.target; if (!t || !t.dataset || !t.dataset.dsexpin || !owner) return; try { await arFs().doc('docsal/' + t.dataset.dsexpin).update({ expire: t.value || '' }); toast(t.value ? 'Date de validité enregistrée' : 'Date retirée'); } catch (er) { toast('Impossible'); } });
  CUSTOM.docsal = () => {
    dsWatch();
    const card = (d) => `<div class="px-it"><b>${d.type === 'Fiche de paie' ? '💶' : '📄'} ${esc(d.titre || d.type)}</b><small>${esc(d.type)}${owner ? ' · ' + esc(d.nom || '') : ''} · ajouté le ${esc(dsT(d.cree))}</small>${dsExpTxt(d)}${owner ? `<label style="display:flex;gap:8px;align-items:center;margin-top:6px;font-size:13px">📅 Valable jusqu'au <input type="date" data-dsexpin="${esc(d.id)}" value="${esc(d.expire || '')}" style="max-width:170px"></label>` : ''}
      <small style="color:${d.vu ? '#2e7d32' : owner ? '#e65100' : '#1565c0'}">${dsStatus(d)}</small>
      <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn" type="button" data-dsact="vu" data-dsid="${esc(d.id)}">👁️ Voir</button><button class="btn" type="button" data-dsact="dl" data-dsid="${esc(d.id)}">⬇️ Télécharger</button><button class="btn" type="button" data-dsact="imp" data-dsid="${esc(d.id)}">🖨️ Imprimer</button>${owner ? `<button class="btn r" type="button" data-dsdel="${esc(d.id)}">Supprimer</button>` : ''}</div></div>`;
    if (!owner) {
      sec.innerHTML = pageHead({ t: '🗂️ Mes fiches de paie et documents' }) + `<p class="mute">Tes fiches de paie, attestations et documents envoyés par le patron. Tu peux les voir, les télécharger ou les imprimer.</p>` +
        (dsList.length ? DS_TYPES.map((ty) => { const L = dsList.filter((d) => (d.type || 'Autre document') === ty); return L.length ? `<h3>${esc(ty === 'Fiche de paie' ? 'Fiches de paie' : ty === 'Attestation' ? 'Attestations' : ty === 'Formation / habilitation' ? 'Formations et habilitations' : ty)}</h3>` + L.map(card).join('') : ''; }).join('') : '<div class="empty">Aucun document pour l\'instant.</div>');
      return;
    }
    const M = (cache.rtmembres || []).filter((m) => m.uid);
    const sel = dsFor || (M[0] && M[0].uid) || '';
    const L = dsList.filter((d) => d.uid === sel);
    const XL = dsExpL();
    sec.innerHTML = pageHead(P.docsal) + (XL.length ? `<div class="px-msg" style="background:#fff3e0;border-color:#ffb74d"><b>⏳ Documents à renouveler</b>${XL.map((d) => `<small style="display:block;margin-top:4px;color:${days(d.expire) < 0 ? '#c62828' : '#e65100'}">${days(d.expire) < 0 ? '⛔' : '⏳'} <b style="display:inline;font-size:inherit">${esc(d.nom || '')}</b> : ${esc(d.titre || d.type)} — ${days(d.expire) < 0 ? 'plus valable depuis le ' : 'plus valable le '}${esc(fmtD(d.expire))}</small>`).join('')}</div>` : '') + `<form class="card" id="ds-f" onsubmit="return false">
        <div class="f"><label for="ds-u">Salarié</label><select id="ds-u">${M.map((m) => `<option value="${esc(m.uid)}"${m.uid === sel ? ' selected' : ''}>${esc(m.nom || m.email || 'Salarié')}</option>`).join('')}</select></div>
        <div class="row" style="gap:8px"><div class="f" style="flex:1"><label for="ds-t">Type</label><select id="ds-t">${DS_TYPES.map((t) => `<option>${esc(t)}</option>`).join('')}</select></div>
        <div class="f" style="flex:1"><label for="ds-ti">Titre</label><input id="ds-ti" placeholder="Ex. Novembre 2026" value="${esc(new Date(new Date().getFullYear(), new Date().getMonth() - (new Date().getDate() < 15 ? 1 : 0), 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}"></div></div>
        <div class="f"><label for="ds-exp">Valable jusqu'au (permis, habilitation, visite médicale… facultatif)</label><input id="ds-exp" type="date"></div>
        <label class="btn p w file" style="min-height:52px">📎 Choisir le PDF ou la photo et envoyer<input type="file" accept="application/pdf,image/*" multiple data-dsfile></label>
        <p class="mute" id="ds-st" style="font-size:13px;margin:6px 0 0">Le salarié reçoit une notification. Tu es prévenu quand il l'ouvre, le télécharge ou l'imprime.</p></form>
      <h3>Documents de ${esc((M.find((m) => m.uid === sel) || {}).nom || 'ce salarié')}</h3>` + (L.length ? L.map(card).join('') : '<div class="empty">Aucun document pour ce salarié.</div>');
  };
  async function dsUpload(files) {
    const S = dsStore(), f = arFs(), st = $('#ds-st'); if (!S || !f) return toast('Stockage indisponible');
    const u = $('#ds-u').value, m = (cache.rtmembres || []).find((x) => x.uid === u) || {}, type = $('#ds-t').value, titre = $('#ds-ti').value.trim();
    if (!u) return toast('Choisis le salarié');
    let n = 0;
    for (const fl of files) {
      if (fl.size > 20 * 1024 * 1024) { toast('Fichier trop lourd (20 Mo max)'); continue; }
      try {
        const ext = (fl.name.split('.').pop() || 'pdf').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'pdf', path = 'docsal/' + u + '/' + Date.now() + '-' + n + '.' + ext;
        if (st) st.textContent = 'Envoi de ' + fl.name + '…';
        await S.ref(path).put(fl, { contentType: fl.type || 'application/pdf' });
        const t = files.length > 1 ? (titre ? titre + ' – ' : '') + fl.name.replace(/\.[^.]+$/, '') : (titre || fl.name.replace(/\.[^.]+$/, ''));
        await f.collection('docsal').add({ uid: u, nom: m.nom || m.email || '', type, titre: t.slice(0, 80), path, fichier: fl.name.slice(0, 120), ct: fl.type || 'application/pdf', taille: fl.size, cree: Date.now(), auteur: uid, expire: (($('#ds-exp') || {}).value || '') });
        if (window.__nfPush) window.__nfPush(u, (type === 'Fiche de paie' ? '💶 Ta fiche de paie « ' : '📄 Nouveau document « ') + t.slice(0, 60) + ' » est disponible', '#plus/docsal');
        n++;
      } catch (e) { toast('Envoi impossible : ' + fl.name); }
    }
    if (st) st.textContent = n ? '✅ ' + n + ' document' + (n > 1 ? 's' : '') + ' envoyé' + (n > 1 ? 's' : '') : 'Aucun document envoyé';
  }
  async function dsOpen(id, act) {
    const d = dsList.find((x) => x.id === id), S = dsStore(); if (!d || !S) return;
    const Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform()), PL = (Cap && Cap.Plugins) || {};
    const w = native ? null : window.open('', '_blank');
    if (w) { try { w.document.write('<p style="font:18px sans-serif;padding:24px">Ouverture du document…</p>'); } catch (e) {} }
    toast('Ouverture…');
    let url;
    try { url = await S.ref(d.path).getDownloadURL(); } catch (e) { if (w) w.close(); return toast('Document introuvable, vérifie la connexion'); }
    if (!owner) {
      const upd = { [act]: Date.now() }; if (!d.vu) upd.vu = Date.now();
      try { arFs().doc('docsal/' + id).update(upd); } catch (e) {}
      const verb = act === 'imp' ? 'imprimé' : act === 'dl' ? 'téléchargé' : 'ouvert';
      if (window.__nfPush && (act !== 'vu' || !d.vu)) window.__nfPush('owner', (act === 'imp' ? '🖨️ ' : act === 'dl' ? '⬇️ ' : '👁️ ') + (d.nom || 'Un salarié') + ' a ' + verb + ' « ' + (d.titre || d.type) + ' »', '#plus/docsal');
    }
    if (native && PL.CapacitorHttp && PL.Filesystem && PL.Share) {
      const name = ((d.titre || d.type) + ' AS CLIMVENTIL').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 70) + '.' + ((d.fichier || '').split('.').pop() || 'pdf').toLowerCase().slice(0, 5);
      try {
        const r = await PL.CapacitorHttp.get({ url, responseType: 'blob' });
        const f = await PL.Filesystem.writeFile({ path: name, data: r.data, directory: 'CACHE' });
        await PL.Share.share({ title: name, files: [f.uri], dialogTitle: act === 'imp' ? 'Imprimer' : 'Enregistrer ou ouvrir' });
      } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast('Ouverture impossible, réessaie'); }
      return;
    }
    if (w) w.location.href = url; else location.href = url;
    if (act === 'imp') toast('Dans le document : Partager › Imprimer (ou Ctrl+P sur ordinateur)');
    else if (act === 'dl') toast('Dans le document : Partager › Enregistrer dans Fichiers (ou bouton Télécharger)');
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'ds-u') { dsFor = t.value; t.blur(); CUSTOM.docsal(); return; }
    if (t.matches && t.matches('[data-dsfile]')) { const fl = [...t.files]; t.value = ''; if (fl.length) dsUpload(fl); }
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-dsact],[data-dsdel]'); if (!t) return;
    if (t.dataset.dsdel) {
      if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; }
      const d = dsList.find((x) => x.id === t.dataset.dsdel); if (!d) return;
      try { const S = dsStore(); if (S && d.path) await S.ref(d.path).delete().catch(() => {}); await arFs().doc('docsal/' + d.id).delete(); toast('Document supprimé'); } catch (er) { toast('Suppression impossible'); }
      return;
    }
    dsOpen(t.dataset.dsid, t.dataset.dsact);
  });

  /* devis */
  let dvLines = null, dvEdit = null;
  CUSTOM.devis = () => {
    watch('devis');
    if (dvLines) return devisForm();
    const L = [...list('devis')].sort((a, b) => String(b.num).localeCompare(String(a.num)));
    sec.innerHTML = pageHead(P.devis) + `<button class="btn p w" type="button" data-dvnew style="margin-bottom:12px">+ Nouveau devis</button>` +
      (L.length ? L.map((d) => { const t = dvTot(d); return `<div class="px-it">${tag(d.statut || 'Envoyé', d.statut === 'Accepté' ? 't-ent' : d.statut === 'Refusé' ? 't-dep' : '')}<b>${esc(d.num)} — ${esc(d.client)}</b><small>${esc(fmtD(d.date))} · ${eur(t.ht)} HT · ${eur(t.ttc)} TTC</small><div class="row"><button class="btn p" type="button" data-dvpdf="${esc(d.id)}">PDF</button><button class="btn" type="button" data-dvedit="${esc(d.id)}">Modifier</button><button class="btn" type="button" data-dvst="${esc(d.id)}" data-s="Accepté">Accepté</button><button class="btn" type="button" data-dvst="${esc(d.id)}" data-s="Refusé">Refusé</button></div></div>`; }).join('') : '<div class="empty">Aucun devis pour l\'instant.</div>');
  };
  const TVA = [['autoliq', 'Autoliquidation (sous-traitance BTP)', 0], ['10', 'TVA 10 % (rénovation logement)', 10], ['5.5', 'TVA 5,5 %', 5.5], ['20', 'TVA 20 %', 20]];
  const dvTot = (d) => { const ht = (d.lignes || []).reduce((s, l) => s + num(l.q) * num(l.pu), 0); const r = (TVA.find((x) => x[0] === d.tva) || TVA[3])[2]; const tva = ht * r / 100; return { ht, tva, ttc: ht + tva, r }; };
  function nextNum() { const y = String(new Date().getFullYear()); const n = list('devis').filter((d) => String(d.num || '').startsWith('D' + y)).map((d) => parseInt(String(d.num).split('-')[1]) || 0); return 'D' + y + '-' + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0'); }
  function devisForm() {
    let d = dvEdit ? list('devis').find((x) => x.id === dvEdit) || {} : {};
    if (!dvEdit) { try { const pf = JSON.parse(sessionStorage.getItem('dvPrefill') || 'null'); if (pf) { d = { client: pf.client, adresse: pf.adresse, objet: pf.note }; sessionStorage.removeItem('dvPrefill'); } } catch (e) {} }
    sec.innerHTML = pageHead(P.devis) + `<form class="card" id="dv-f"><h3>${dvEdit ? 'Devis ' + esc(d.num) : 'Nouveau devis ' + nextNum()}</h3>
      <div class="f"><label for="dv-c">Client</label><input id="dv-c" list="clients" required value="${esc(d.client || '')}"></div>
      <div class="f"><label for="dv-a">Adresse du client</label><input id="dv-a" value="${esc(d.adresse || '')}"></div>
      <div class="f"><label for="dv-ch">Adresse des travaux (si différente)</label><input id="dv-ch" value="${esc(d.chantier || '')}"></div>
      <div class="f"><label for="dv-o">Objet</label><input id="dv-o" value="${esc(d.objet || 'Fourniture et pose de climatisation')}"></div>
      <label>Lignes (désignation · quantité · prix unitaire HT)</label><div id="dv-l">${dvLines.map((l, i) => `<div class="px-l"><input data-l="${i}" data-c="d" value="${esc(l.d)}" placeholder="Désignation"><input data-l="${i}" data-c="q" inputmode="decimal" value="${esc(l.q)}" placeholder="Qté"><input data-l="${i}" data-c="pu" inputmode="decimal" value="${esc(l.pu)}" placeholder="PU HT"><button class="x" type="button" data-dvrm="${i}" aria-label="Retirer">✕</button></div>`).join('')}</div>
      <div class="row" style="margin-bottom:12px"><button class="btn" type="button" data-dvadd>+ Ligne</button><button class="btn" type="button" data-dvmo>+ Main-d'œuvre (${eur(num(cfg.taux || 50))}/h)</button></div>
      <div class="f"><label for="dv-t">TVA</label><select id="dv-t">${TVA.map(([k, l]) => `<option value="${k}"${(d.tva || 'autoliq') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="px-sum" id="dv-sum"></div>
      <div class="row"><button class="btn p" type="submit" style="flex:1">Enregistrer et faire le PDF</button><button class="btn" type="button" data-dvcancel>Annuler</button>${dvEdit ? '<button class="btn r" type="button" data-dvdel>Supprimer</button>' : ''}</div></form>`;
    dvSum();
  }
  function dvRead() { $$('#dv-l [data-l]').forEach((el) => { dvLines[+el.dataset.l][el.dataset.c] = el.value; }); }
  function dvSum() { const el = $('#dv-sum'); if (!el) return; dvRead(); const t = dvTot({ lignes: dvLines, tva: $('#dv-t').value }); el.innerHTML = `Total HT <b>${eur(t.ht)}</b> · ${t.r ? 'TVA ' + eur(t.tva) + ' · TTC <b>' + eur(t.ttc) + '</b>' : 'TVA autoliquidée'} · acompte 40 % : ${eur(t.ttc * .4)}`; }
  let plP = null; const loadPdfLib = () => plP || (plP = new Promise((ok, ko) => { if (window.PDFLib) return ok(window.PDFLib); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'; s.onload = () => ok(window.PDFLib); s.onerror = () => { plP = null; ko(new Error('Module PDF indisponible')); }; document.head.appendChild(s); }));
  const logoP = () => fetch('logo.png').then((r) => r.arrayBuffer()).catch(() => null);
  async function cxPdf(c) {
    const m = c.mat || {}, rows = [];
    CX_CAT.forEach((g) => { const it = []; g.it.forEach((x) => cxUnits(x).forEach(({ u, key }) => { if (num(m[key]) > 0) it.push([x.t, u, String(m[key])]); })); if (it.length) rows.push([g.g.replace(/^\S+\s+/, ''), it]); });
    const autres = String(c.matNote || '').split('\n').map((x) => x.trim()).filter(Boolean);
    return listPdf({ nom: c.nom, adresse: c.adresse, rows, autres });
  }
  async function mlPdf(ml) {
    const it = (ml.items || []).map((x) => { const t = String(x.t || '').trim(), q = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:x\s+|×\s*)?(.+)$/i); return q ? [q[2].replace(/^./, (ch) => ch.toUpperCase()), '', q[1]] : [t, '', '']; }).filter((r) => r[0]);
    return listPdf({ nom: ml.chantier, adresse: '', date: ml.date, rows: it.length ? [['Matériel', it]] : [], autres: [] });
  }
  async function listPdf(c) {
    if (!dl) return toast('Téléchargement indisponible');
    const rows = c.rows, autres = c.autres || [];
    if (!rows.length && !autres.length) return toast('La liste est vide : mets des quantités d\'abord');
    toast('Préparation du PDF…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const blue = L.rgb(.12, .39, .79), ink = L.rgb(.1, .13, .17), grey = L.rgb(.42, .45, .48), line = L.rgb(.86, .89, .91), soft = L.rgb(.93, .96, 1), PW = 595.28, PH = 841.89, M = 36, W = PW - 2 * M;
    const clean = (x) => String(x ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '').trim();
    let im = null; if (lg) { try { im = await doc.embedPng(lg); } catch (e) {} }
    let pg, t, n = 0;
    const txt = (x, X, top, sz = 10, f = F, col = ink, al) => { x = clean(x); const w = f.widthOfTextAtSize(x, sz); pg.drawText(x, { x: al === 'r' ? X - w : X, y: PH - top - sz * .8, size: sz, font: f, color: col }); };
    const fit = (x, sz, w, f = F) => { x = clean(x); while (x && f.widthOfTextAtSize(x, sz) > w) x = x.slice(0, -2); return x; };
    const newPage = () => {
      pg = doc.addPage([PW, PH]); n++;
      if (im) pg.drawImage(im, { x: M, y: PH - 96, width: 64, height: 64 });
      txt('AS CLIMVENTIL', 110, 36, 15, B, blue);
      ['Climatisation - VMC - Installation, dépannage, entretien', '8 avenue de la Carelle, 94290 Villeneuve-le-Roi', '06 99 09 58 97 - asclimventil@yahoo.com - asclimventil.fr'].forEach((l, k) => txt(l, 110, 56 + k * 12, 9, F, grey));
      txt('LISTE DE MATÉRIEL', PW - M, 36, 15, B, ink, 'r'); txt(c.date ? fmtD(c.date) : new Date().toLocaleDateString('fr-FR'), PW - M, 56, 10, F, grey, 'r');
      pg.drawLine({ start: { x: M, y: PH - 108 }, end: { x: PW - M, y: PH - 108 }, thickness: 1.2, color: blue });
      t = 120;
      if (n === 1) {
        pg.drawRectangle({ x: M, y: PH - t - 46, width: W, height: 46, color: soft });
        txt('Chantier', M + 10, t + 8, 9, F, grey); txt(fit(c.nom, 12, W - 90, B), M + 80, t + 7, 12, B);
        if (c.adresse) { txt('Adresse', M + 10, t + 27, 9, F, grey); txt(fit(c.adresse, 10, W - 90), M + 80, t + 27, 10); }
        t += 60;
      }
      pg.drawRectangle({ x: M, y: PH - t - 20, width: W, height: 20, color: blue });
      txt('Désignation', M + 8, t + 6, 9.5, B, L.rgb(1, 1, 1)); txt('Conditionnement', M + W - 170, t + 6, 9.5, B, L.rgb(1, 1, 1)); txt('Quantité', PW - M - 8, t + 6, 9.5, B, L.rgb(1, 1, 1), 'r');
      t += 24;
    };
    const need = (h) => { if (t + h > PH - 60) newPage(); };
    newPage();
    const row = (a, b, q) => { need(20); txt(fit(a, 10, W - 200), M + 8, t + 4, 10); txt(b, M + W - 170, t + 4, 10, F, grey); txt(q, PW - M - 8, t + 3, 11, B, ink, 'r'); pg.drawLine({ start: { x: M, y: PH - t - 18 }, end: { x: PW - M, y: PH - t - 18 }, thickness: .6, color: line }); t += 20; };
    rows.forEach(([g, it]) => { need(44); txt(g.toUpperCase(), M + 8, t + 6, 9, B, blue); t += 20; it.forEach((r) => row(...r)); t += 4; });
    if (autres.length) { need(44); txt('AUTRE MATÉRIEL', M + 8, t + 6, 9, B, blue); t += 20; autres.forEach((a) => row(a, '', '')); }
    const nb = rows.reduce((x, r) => x + r[1].length, 0) + autres.length;
    need(30); t += 8; txt(nb + ' ligne' + (nb > 1 ? 's' : ''), M + 8, t, 9, F, grey);
    const tp = await tpGet();
    if (tp) { try { const si = await doc.embedPng(tp), bw = 200, bh = 110; need(bh + 30); t += 14; const bx = PW - M - bw; txt('Cachet et signature', bx, t, 9, B, grey); const sc = Math.min((bw - 10) / si.width, (bh - 10) / si.height); const iw = si.width * sc, ih = si.height * sc; pg.drawImage(si, { x: bx + (bw - iw) / 2, y: PH - t - 14 - bh + (bh - ih) / 2, width: iw, height: ih }); t += bh + 14; } catch (e) {} }
    doc.getPages().forEach((p2, i) => { pg = p2; txt('AS CLIMVENTIL SASU au capital de 30 000 € - SIRET 895 116 002 00018 - TVA FR18895116002', M, PH - 30, 7, F, grey); txt('Page ' + (i + 1) + ' / ' + n, PW - M, PH - 30, 7, F, grey, 'r'); });
    const out = await doc.save();
    await dl.save({ filename: safeName('Liste materiel ' + c.nom) + '.pdf', data: new Blob([out], { type: 'application/pdf' }), text: 'Bonjour,\n\nVeuillez trouver ci-joint la liste de matériel pour le chantier ' + c.nom + '.\n\nCordialement,\nAS CLIMVENTIL' });
  }
  async function pvPdf(d) {
    if (!dl) return toast('Téléchargement indisponible');
    toast('Préparation du PV…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const blue = L.rgb(.29, .56, .89), ink = L.rgb(.13, .13, .13), grey = L.rgb(.42, .42, .42), PW = 595.28, PH = 841.89, M = 36, W = PW - 2 * M;
    const clean = (s) => String(s ?? '').replace(/µ/g, 'u').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '');
    const pg = doc.addPage([PW, PH]); let t = 0;
    const txt = (s, x, top, sz = 10, f = F, c = ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? x - w : x, y: PH - top - sz * .8, size: sz, font: f, color: c }); };
    const wrap = (s, sz, w) => { const out = []; clean(s).split('\n').forEach((par) => { let c = ''; par.split(/\s+/).filter(Boolean).forEach((wd) => { const x = c ? c + ' ' + wd : wd; if (F.widthOfTextAtSize(x, sz) <= w) c = x; else { if (c) out.push(c); c = wd; } }); out.push(c); }); return out; };
    if (lg) { try { const im = await doc.embedPng(lg); pg.drawImage(im, { x: M, y: PH - 100, width: 70, height: 70 }); } catch (e) {} }
    txt('AS ClimVentil', 116, 40, 13, B, blue); ['3 Rue du Mont Cassin, 94480 Ablon-sur-Seine', 'asclimventil@yahoo.com — 06 99 09 58 97', 'Attestation de capacité ACO / SQ025651-001'].forEach((l, k) => txt(l, 116, 58 + k * 12, 9));
    txt("PROCÈS-VERBAL D'ESSAIS", PW - M, 40, 14, B, blue, 'r'); txt('Date : ' + fmtD(d.date), PW - M, 60, 10, F, grey, 'r');
    t = 120;
    const sec = (title) => { t += 8; pg.drawRectangle({ x: M, y: PH - t - 18, width: W, height: 18, color: blue }); txt(title, M + 8, t + 5, 10, B, L.rgb(1, 1, 1)); t += 26; };
    const row = (a, b) => { txt(a, M + 8, t, 10, F, grey); txt(b || '—', M + 230, t, 10, B); t += 15; };
    sec('Installation'); row('Client', d.client); row('Adresse', d.adresse); wrap(d.install || '', 10, W - 240).slice(0, 4).forEach((l, k) => { if (!k) txt('Équipements', M + 8, t, 10, F, grey); txt(l, M + 230, t, 10, B); t += 14; }); if (!d.install) row('Équipements', ''); row('Fluide frigorigène', d.fluide);
    sec("Épreuve de résistance à l'azote"); row("Pression d'épreuve", d.az_p ? d.az_p + ' bar' : ''); row('Durée de maintien', d.az_d ? d.az_d + ' h' : '');
    row('Pression début / fin', (d.az_p1 || '?') + ' bar / ' + (d.az_p2 || '?') + ' bar'); row('Température début / fin', (d.az_t1 || '?') + ' °C / ' + (d.az_t2 || '?') + ' °C'); row('Résultat', d.az_r);
    sec('Tirage au vide'); row('Durée du tirage', d.v_d ? d.v_d + ' min' : ''); row('Vide atteint', d.v_v ? d.v_v + ' microns' : ''); row('Temps de maintien', d.v_m ? d.v_m + ' min' : ''); row('Vide après maintien', d.v_r ? d.v_r + ' microns' : ''); row('Résultat', d.v_res);
    sec('Charge en fluide'); row('Charge usine', d.ch_u ? d.ch_u + ' kg' : ''); row('Charge complémentaire', d.ch_a ? d.ch_a + ' kg' : ''); row('Charge totale', (num(d.ch_u) + num(d.ch_a)) ? String(Math.round((num(d.ch_u) + num(d.ch_a)) * 1000) / 1000).replace('.', ',') + ' kg' : '');
    if (d.obs) { sec('Observations'); wrap(d.obs, 10, W - 16).slice(0, 6).forEach((l) => { txt(l, M + 8, t, 10); t += 13; }); }
    t += 14; const sw = (W - 16) / 2;
    for (const [k, [a, b, sg]] of [['Le technicien', d.tech, d.sig_t], ['Le client', d.cl_nom, d.sig_c]].entries()) {
      const x = M + k * (sw + 16); txt(a, x, t, 10, B, blue); txt(b || '', x, t + 14, 10);
      pg.drawRectangle({ x, y: PH - t - 110, width: sw, height: 80, borderColor: L.rgb(.8, .82, .85), borderWidth: .8 });
      if (sg && String(sg).startsWith('data:image/png')) { try { const im = await doc.embedPng(sg); const h = Math.min(74, (sw - 10) * im.height / im.width); pg.drawImage(im, { x: x + 5, y: PH - t - 107, width: h * im.width / im.height, height: h }); } catch (e) {} }
    }
    txt('AS ClimVentil SASU au capital de 30 000€ - SIRET 89511600200018 - N° de TVA : FR18895116002', M, 805, 7, F, grey);
    const out = await doc.save();
    await dl.save({ filename: safeName('PV essais ' + d.client + ' ' + fmtD(d.date).replace(/\//g, '-')) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  async function formPdf(kind, d) {
    if (!dl) return toast('Téléchargement indisponible');
    toast('Préparation du PDF…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const blue = L.rgb(.29, .56, .89), ink = L.rgb(.13, .13, .13), grey = L.rgb(.42, .42, .42), PW = 595.28, PH = 841.89, M = 36, W = PW - 2 * M;
    const clean = (s) => String(s ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '');
    let pg = doc.addPage([PW, PH]), t = 0;
    const txt = (s, x, top, sz = 10, f = F, c = ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? x - w : x, y: PH - top - sz * .8, size: sz, font: f, color: c }); };
    const wrap = (s, sz, w) => { const out = []; clean(s).split('\n').forEach((par) => { let c = ''; par.split(/\s+/).filter(Boolean).forEach((wd) => { const x = c ? c + ' ' + wd : wd; if (F.widthOfTextAtSize(x, sz) <= w) c = x; else { if (c) out.push(c); c = wd; } }); out.push(c); }); return out; };
    const need = (h) => { if (t + h > 780) { pg = doc.addPage([PW, PH]); t = 50; } };
    if (lg) { try { const im = await doc.embedPng(lg); pg.drawImage(im, { x: M, y: PH - 100, width: 70, height: 70 }); } catch (e) {} }
    txt('AS ClimVentil', 116, 40, 13, B, blue); ['3 Rue du Mont Cassin, 94480 Ablon-sur-Seine', 'asclimventil@yahoo.com — 06 99 09 58 97'].forEach((l, k) => txt(l, 116, 58 + k * 12, 9));
    const title = kind === 'attach' ? 'ATTACHEMENT — TRAVAUX SUPPLÉMENTAIRES' : (d.statut === 'Toutes les réserves levées' ? 'PV DE LEVÉE DES RÉSERVES' : 'LISTE DES RÉSERVES');
    txt(title, PW - M, 40, 12, B, blue, 'r'); txt('Date : ' + fmtD(d.date), PW - M, 60, 10, F, grey, 'r');
    t = 118;
    const sec = (s) => { need(40); t += 6; pg.drawRectangle({ x: M, y: PH - t - 18, width: W, height: 18, color: blue }); txt(s, M + 8, t + 5, 10, B, L.rgb(1, 1, 1)); t += 26; };
    const row = (a, b) => { need(16); txt(a, M + 8, t, 10, F, grey); txt(b || '—', M + 200, t, 10, B); t += 15; };
    const para = (s) => wrap(s || '—', 10, W - 16).forEach((l) => { need(14); txt(l, M + 8, t, 10); t += 13; });
    const list = (s) => String(s || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => wrap('• ' + l, 10, W - 16).forEach((x) => { need(14); txt(x, M + 8, t, 10); t += 13; }));
    if (kind === 'attach') {
      sec('Chantier'); row('Chantier', d.chantier); row("Donneur d'ordre", d.do); row('Technicien', d.tech);
      sec('Travaux supplémentaires réalisés'); para(d.travaux);
      sec('Temps et matériel'); row('Heures passées', d.heures ? d.heures + ' h' : ''); row('Nombre de techniciens', d.nb); if (d.mat) { t += 2; txt('Matériel fourni :', M + 8, t, 10, F, grey); t += 14; list(d.mat); }
    } else {
      sec('Chantier'); row('Chantier', d.chantier); row('Client', d.client); row('Technicien', d.tech);
      sec('Réserves'); list(d.liste || '—');
      if (d.faites) { sec('Réserves levées'); list(d.faites); }
      row('Statut', d.statut);
    }
    if (d.photo && d.photo.data) { try { const im = await doc.embedJpg(d.photo.data); const h = Math.min(220, (W / 2) * im.height / im.width); need(h + 20); t += 8; pg.drawImage(im, { x: M + 8, y: PH - t - h, width: h * im.width / im.height, height: h }); t += h + 8; } catch (e) {} }
    need(130); t += 14;
    txt(kind === 'attach' ? "Bon pour accord du donneur d'ordre" : 'Signature du client', M, t, 10, B, blue); txt((kind === 'attach' ? d.sig_nom : d.cl_nom) || '', M, t + 14, 10);
    pg.drawRectangle({ x: M, y: PH - t - 110, width: W / 2, height: 80, borderColor: L.rgb(.8, .82, .85), borderWidth: .8 });
    if (d.sig_c && String(d.sig_c).startsWith('data:image/png')) { try { const im = await doc.embedPng(d.sig_c); const h = Math.min(74, (W / 2 - 10) * im.height / im.width); pg.drawImage(im, { x: M + 5, y: PH - t - 107, width: h * im.width / im.height, height: h }); } catch (e) {} }
    doc.getPages().forEach((p) => p.drawText(clean('AS ClimVentil SASU au capital de 30 000€ - SIRET 89511600200018 - N° de TVA : FR18895116002'), { x: M, y: PH - 812, size: 7, font: F, color: grey }));
    const out = await doc.save();
    await dl.save({ filename: safeName((kind === 'attach' ? 'Attachement ' : 'Reserves ') + d.chantier + ' ' + fmtD(d.date).replace(/\//g, '-')) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }
  // signature au doigt dans les formulaires
  let sigC = null;
  const sigPt = (c, e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  document.addEventListener('pointerdown', (e) => { const c = e.target.closest && e.target.closest('canvas[data-sig]'); if (!c) return; e.preventDefault(); sigC = c; c.setPointerCapture(e.pointerId); const g = c.getContext('2d'); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#10202c'; if (!c.dataset.drawn) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } c.dataset.drawn = '1'; const [x, y] = sigPt(c, e); g.beginPath(); g.moveTo(x, y); });
  document.addEventListener('pointermove', (e) => { if (!sigC) return; const g = sigC.getContext('2d'), [x, y] = sigPt(sigC, e); g.lineTo(x, y); g.stroke(); });
  document.addEventListener('pointerup', () => { sigC = null; });
  document.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-sigx],[data-pvpdf],[data-fpdf]'); if (!x) return;
    if (x.dataset.fpdf) { const [kd, id] = x.dataset.fpdf.split('|'); const d = list(kd).find((z) => z.id === id); if (d) formPdf(kd, d).catch(() => toast('PDF impossible')); return; }
    if (x.dataset.sigx) { const c = $('#' + x.dataset.sigx); c.getContext('2d').clearRect(0, 0, c.width, c.height); delete c.dataset.drawn; c.dataset.sig = ''; return; }
    if (x.dataset.pvpdf) { const d = list('pv').find((z) => z.id === x.dataset.pvpdf); if (d) pvPdf(d).catch(() => toast('PDF impossible')); }
  });
  async function devisPdf(d) {
    if (!dl) return toast('Téléchargement indisponible');
    toast('Préparation du devis…');
    const [L, lg] = await Promise.all([loadPdfLib(), logoP()]);
    const doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts.Helvetica), B = await doc.embedFont(L.StandardFonts.HelveticaBold);
    const blue = L.rgb(.29, .56, .89), ink = L.rgb(.13, .13, .13), grey = L.rgb(.42, .42, .42), line = L.rgb(.86, .88, .9), PW = 595.28, PH = 841.89, M = 34, W = PW - 2 * M;
    const clean = (s) => String(s ?? '').replace(/[^\n\x20-\x7E\xA0-\xFFŒœ€‘’“”–—…•]/g, '');
    const wrap = (s, f, sz, w) => { const out = []; clean(s).split('\n').forEach((par) => { let c = ''; par.split(/\s+/).filter(Boolean).forEach((wd) => { const t = c ? c + ' ' + wd : wd; if (f.widthOfTextAtSize(t, sz) <= w) c = t; else { if (c) out.push(c); c = wd; } }); out.push(c); }); return out; };
    let logo = null; if (lg) { try { logo = await doc.embedPng(lg); } catch (e) {} }
    let pg, t; const pages = [];
    const txt = (s, x, top, sz = 9, f = F, c = ink, al) => { s = clean(s); const w = f.widthOfTextAtSize(s, sz); pg.drawText(s, { x: al === 'r' ? x - w : x, y: PH - top - sz * .8, size: sz, font: f, color: c }); };
    const newPage = () => { pg = doc.addPage([PW, PH]); pages.push(pg); if (logo) { const lw = 330, lh = lw * logo.height / logo.width; pg.drawImage(logo, { x: (PW - lw) / 2, y: (PH - lh) / 2 - 40, width: lw, height: lh, opacity: .07 }); } t = pages.length === 1 ? 0 : 50; };
    const need = (h) => { if (t + h > 770) newPage(); };
    newPage();
    if (logo) pg.drawImage(logo, { x: M, y: PH - 116, width: 86, height: 86 });
    txt('AS ClimVentil', 134, 52, 13, B, blue);
    ['3 Rue du Mont Cassin', '94480 Ablon-sur-Seine', 'asclimventil@yahoo.com', '06 99 09 58 97'].forEach((l, k) => txt(l, 134, 70 + k * 12, 9.5));
    txt('Devis N° ' + d.num, PW - M, 40, 13, B, blue, 'r'); txt('Date : ' + fmtD(d.date), PW - M, 60, 9, F, grey, 'r'); txt('Validité : 30 jours', PW - M, 72, 9, F, grey, 'r');
    const cl = wrap(d.adresse || '', F, 9.5, 212).slice(0, 3), bx = PW - M - 236, bh = 30 + cl.length * 12;
    pg.drawRectangle({ x: bx, y: PH - 136 - bh, width: 236, height: bh, borderColor: blue, borderWidth: .9, color: L.rgb(1, 1, 1), opacity: .85, borderOpacity: 1 });
    txt(d.client, bx + 12, 148, 10, B); cl.forEach((l, k) => txt(l, bx + 12, 164 + k * 12, 9.5));
    t = 136 + bh + 22; txt(d.objet || 'Devis', M, t, 12, B, blue); t += 16;
    if (d.chantier) { txt('Adresse des travaux : ' + d.chantier, M, t, 9.5); t += 14; }
    t += 6;
    const head = () => { pg.drawRectangle({ x: M, y: PH - t - 20, width: W, height: 20, color: blue }); txt('Désignation', M + 8, t + 6, 9.5, B, L.rgb(1, 1, 1)); txt('Qté', M + W - 170, t + 6, 9.5, B, L.rgb(1, 1, 1), 'r'); txt('PU HT', M + W - 95, t + 6, 9.5, B, L.rgb(1, 1, 1), 'r'); txt('Total HT', M + W - 8, t + 6, 9.5, B, L.rgb(1, 1, 1), 'r'); t += 26; };
    head();
    (d.lignes || []).filter((l) => l.d || num(l.pu)).forEach((l) => { const ls = wrap(l.d, F, 9.5, W - 210); need(ls.length * 12 + 8); if (t < 60) head(); ls.forEach((s, k) => txt(s, M + 8, t + k * 12, 9.5)); txt(String(l.q || ''), M + W - 170, t, 9.5, F, ink, 'r'); txt(eur(num(l.pu)), M + W - 95, t, 9.5, F, ink, 'r'); txt(eur(num(l.q) * num(l.pu)), M + W - 8, t, 9.5, F, ink, 'r'); t += ls.length * 12 + 4; pg.drawLine({ start: { x: M, y: PH - t }, end: { x: M + W, y: PH - t }, thickness: .5, color: line }); t += 6; });
    const T = dvTot(d); need(110); t += 6;
    const tr = (a, b, bold) => { txt(a, M + W - 120, t, 10, bold ? B : F, ink, 'r'); txt(b, M + W - 8, t, 10, bold ? B : F, ink, 'r'); t += 15; };
    tr('Total HT', eur(T.ht), true);
    if (d.tva === 'autoliq') { tr('TVA', 'Autoliquidation'); txt('Autoliquidation de la TVA – article 283-2 nonies du CGI : TVA due par le preneur.', M, t, 8.5, F, grey); t += 14; }
    else { tr('TVA ' + String(T.r).replace('.', ',') + ' %', eur(T.tva)); tr('Total TTC', eur(T.ttc), true); }
    tr('Acompte 40 % à la commande', eur((d.tva === 'autoliq' ? T.ht : T.ttc) * .4));
    t += 8; need(120);
    wrap(cfg.cond || 'Acompte de 40 % à la commande, solde à la fin des travaux. Devis valable 30 jours.', F, 9, W).forEach((s) => { txt(s, M, t, 9, F, grey); t += 11; });
    if (cfg.iban) { t += 4; txt('Règlement par virement : IBAN ' + cfg.iban + (cfg.bic ? ' — BIC ' + cfg.bic : ''), M, t, 9, B); t += 14; }
    t += 10; const sw = (W - 14) / 2;
    [['AS ClimVentil', 'Le ' + fmtD(d.date)], ['Bon pour accord du client', 'Date, signature, « bon pour accord »']].forEach(([a, b], k) => { const x = M + k * (sw + 14); pg.drawRectangle({ x, y: PH - t - 20, width: sw, height: 20, color: blue }); txt(a, x + 10, t + 6, 10, B, L.rgb(1, 1, 1)); pg.drawRectangle({ x, y: PH - t - 90, width: sw, height: 70, borderColor: line, borderWidth: .8 }); txt(b, x + 10, t + 28, 8.5, F, grey); });
    pages.forEach((p, k) => { pg = p; p.drawLine({ start: { x: M, y: PH - 796 }, end: { x: PW - M, y: PH - 796 }, thickness: .8, color: blue }); txt('AS ClimVentil SASU au capital de 30 000€ - SIRET 89511600200018 - N° de TVA : FR18895116002', M, 802, 7); txt('3 Rue du Mont Cassin 94480 Ablon-sur-Seine - asclimventil@yahoo.com - 06 99 09 58 97', M, 811, 7); txt((k + 1) + ' / ' + pages.length, PW - M, 806, 7.5, F, grey, 'r'); });
    const out = await doc.save();
    await dl.save({ filename: safeName('Devis ' + d.num + ' ' + d.client) + '.pdf', data: new Blob([out], { type: 'application/pdf' }) });
  }

  /* ---------- accueil : messages et alertes ---------- */
  const homeBox = document.createElement('div'); homeBox.id = 'px-home';
  const topBox = document.createElement('div'); topBox.id = 'px-top';
  const acc = $('#v-accueil'); if (acc) { acc.insertBefore(topBox, acc.querySelector('.hero')); const k = acc.querySelector('.kpi'); acc.insertBefore(homeBox, k ? k.nextSibling : acc.querySelector('.hero')); }
  const arBox = document.createElement('div'); arBox.id = 'ar-heures';
  const vh = $('#v-heures'); if (vh) { const lk = $('#h-lock', vh); vh.insertBefore(arBox, lk || vh.children[1] || null); }
  function renderHome() {
    const now = today();
    const msgs = list('messages').filter((m) => !m.jusqua || m.jusqua >= now).sort((a, b) => (b.cree || 0) - (a.cree || 0)).slice(0, 3);
    const top = msgs.map((m) => `<div class="px-msg">📣 ${esc(m.texte)}<small>Message du gérant</small></div>`).join('');
    let h = '';
    if (owner) {
      const al = ['vehicules', 'contrats', 'documents', 'conges'].flatMap((k) => P[k].alerts(list(P[k].coll)));
      const low = list('stock').filter((s) => num(s.qte) <= num(s.mini));
      dsExpL().forEach((d) => al.push({ d: d.expire, t: (days(d.expire) < 0 ? '⛔ ' : '⏳ ') + (d.titre || d.type) + ' de ' + (d.nom || '') + (days(d.expire) < 0 ? ' : plus valable depuis le ' : ' : plus valable le ') + fmtD(d.expire), p: 'docsal' }));
      if (low.length) al.push({ d: now, t: low.length + ' article' + (low.length > 1 ? 's' : '') + ' à racheter pour les camions', p: 'stock' });
      if (al.length) h += `<div class="px-msg" style="background:var(--soft);border-color:var(--line)"><b>À surveiller</b>${al.sort((a, b) => String(a.d).localeCompare(String(b.d))).slice(0, 6).map((a) => `<button class="lk" type="button" data-pxgo="${a.p}" style="display:block;margin-top:4px">${esc(a.t)}${a.d && a.d !== now ? ' — ' + esc(fmtD(a.d)) : ''}</button>`).join('')}</div>`;
    }
    let top2 = '';
    if (owner) h = rlHome() + cxHome() + h + rtHome() + apHome(); else if (uid) { const n = dsNew(); h = arHome() + smTiles() + cxHome() + h; if (n) top2 = `<div class="px-msg" style="background:#e3f2fd;border-color:#90caf9"><b>🗂️ ${n} nouveau${n > 1 ? 'x' : ''} document${n > 1 ? 's' : ''} pour toi</b><small>Fiche de paie ou attestation envoyée par le patron.</small><button class="btn p w" type="button" data-pxgo="docsal" style="margin-top:8px">Ouvrir mes documents</button></div>`; }
    arBox.innerHTML = !owner && uid ? arHome() : '';
    topBox.innerHTML = top + top2;
    homeBox.innerHTML = h;
  }

  /* ---------- fiche : envoyer le compte rendu au client ---------- */
  function addSendButton() {
    const ed = $('#ed .wrap:not(.edh .wrap)') || $('#ed > .wrap');
    const del = $('#ed-del'); if (!del || $('#px-send')) return;
    const b = document.createElement('button'); b.id = 'px-send'; b.type = 'button'; b.className = 'btn w own'; b.style.marginBottom = '10px';
    b.textContent = 'Envoyer le compte rendu au client (WhatsApp)';
    del.parentNode.insertBefore(b, del);
    const b2 = document.createElement('button'); b2.id = 'px-sendpdf'; b2.type = 'button'; b2.className = 'btn p w own'; b2.style.marginBottom = '10px';
    b2.textContent = '📤 Envoyer la fiche PDF au client' + (cfg.avis ? ' + lien d\'avis Google' : '');
    b.parentNode.insertBefore(b2, b);
    b2.addEventListener('click', () => {
      const v = (id) => ($('#' + id) || {}).value || '';
      const txt = `Bonjour,\n\nVous trouverez ci-joint la fiche de notre intervention du ${fmtD(v('f-date'))}${v('f-adr') ? ' au ' + v('f-adr') : ''} (${v('f-type')}).\n${cfg.avis ? '\nSi vous êtes satisfait, un avis Google nous aide beaucoup (1 minute) : ' + cfg.avis + '\n' : ''}\nMerci de votre confiance,\nAS CLIMVENTIL — 06 99 09 58 97`;
      if (typeof window.ficheOut === 'function') window.ficheOut('fiche', txt); else toast('Mets l\'appli à jour');
    });
    b.addEventListener('click', () => {
      const v = (id) => ($('#' + id) || {}).value || '';
      const tel = (v('f-contact').match(/(\+?\d[\d .-]{8,})/) || [])[1] || '';
      const txt = `Bonjour,\n\nVoici le compte rendu de notre intervention du ${fmtD(v('f-date'))}${v('f-adr') ? ' au ' + v('f-adr') : ''} (${v('f-type')}).\n${v('f-trav') ? '\nTravaux réalisés :\n' + v('f-trav') + '\n' : ''}${v('f-obs') ? '\nObservations :\n' + v('f-obs') + '\n' : ''}\nLa fiche d'intervention en PDF suit ce message.\n${cfg.avis ? '\nVotre avis compte beaucoup pour nous : ' + cfg.avis + '\n' : ''}\nMerci de votre confiance,\nAS CLIMVENTIL — 06 99 09 58 97`;
      const n = waNum(tel);
      location.href = 'https://wa.me/' + (n || '') + '?text=' + encodeURIComponent(txt);
    });
  }

  /* ---------- navigation ---------- */
  function show() {
    const on = location.hash.startsWith('#plus');
    if (on) {
      $$('main section').forEach((s) => (s.hidden = s !== sec));
      $$('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === 'plus'));
      editId = null; dvLines = null; dvEdit = null;
      const k = location.hash.split('/')[1] || '';
      if (k && P[k] && P[k].link) { location.hash = P[k].link; return; }
      if (k) renderPage(k); else renderMenu();
      window.scrollTo(0, 0);
    } else sec.hidden = true;
    if (location.hash === '#heures') $$('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === 'plus'));
  }
  addEventListener('hashchange', () => setTimeout(show, 0));

  /* ---------- clics ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-pxgo],[data-pxnew],[data-pxedit],[data-pxcancel],[data-pxdelform],[data-pxfile],[data-pxqty],[data-pxm],[data-pxcg],[data-pxdel],[data-pxplan],[data-pxvisite],[data-pximport],[data-pxcopylow],[data-pxcopyfrais],[data-dvnew],[data-dvedit],[data-dvpdf],[data-dvst],[data-dvadd],[data-dvmo],[data-dvrm],[data-dvcancel],[data-dvdel]');
    if (!t) return;
    const k = location.hash.split('/')[1] || '', p = P[k];
    try {
      if (t.dataset.pxgo !== undefined) { location.hash = t.dataset.pxgo ? 'plus/' + t.dataset.pxgo : 'plus'; return; }
      if (t.dataset.pxnew !== undefined) { editId = ''; renderPage(k); $('#px-f').scrollIntoView({ block: 'start' }); return; }
      if (t.dataset.pxedit) { editId = t.dataset.pxedit; renderPage(k); $('#px-f').scrollIntoView({ block: 'start' }); return; }
      if (t.dataset.pxcancel !== undefined) { editId = null; renderPage(k); return; }
      if (t.dataset.pxdelform !== undefined) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; } await del(p.coll, editId); editId = null; renderPage(k); toast('Supprimé'); return; }
      if (t.dataset.pxdel) { await del(p.coll, t.dataset.pxdel); toast('Supprimé'); return; }
      if (t.dataset.pxfile) { const x = list(p.coll).find((z) => z.id === t.dataset.pxfile); if (x) openFile(x[t.dataset.f], (x.titre || x.nom || x.type || 'document')); return; }
      if (t.dataset.pxqty) { const s = list('stock').find((z) => z.id === t.dataset.pxqty); if (s) await db.doc('stock/' + s.id).update({ qte: String(Math.max(0, num(s.qte) + (+t.dataset.d))), maj: Date.now() }); return; }
      if (t.dataset.pxm) { const d = new Date(month + '-15'); d.setMonth(d.getMonth() + (+t.dataset.pxm)); month = d.toISOString().slice(0, 7); renderPage(k); return; }
      if (t.dataset.pxcg) { await db.doc('conges/' + t.dataset.pxcg).update({ statut: t.dataset.s, maj: Date.now() }); toast('Demande ' + t.dataset.s.toLowerCase()); return; }
      if (t.dataset.pxvisite) { await db.doc('contrats/' + t.dataset.pxvisite).update({ derniere: today(), maj: Date.now() }); toast('Visite notée : prochaine date recalculée'); return; }
      if (t.dataset.pxplan) {
        const c = list('contrats').find((z) => z.id === t.dataset.pxplan); if (!c) return;
        const n = P.contrats.next(c); const d = n && n > today() ? n : today();
        await db.collection('rdv').add({ date: d, heure: '08:30', duree: 120, client: c.client, adresse: c.adresse || '', tel: c.tel || '', objet: 'Entretien', tech: uid, techNom: 'Gérant', note: 'Contrat d\'entretien' + (c.equip ? ' — ' + c.equip : ''), statut: 'prevu', cree: Date.now(), maj: Date.now() });
        toast('Visite ajoutée au Planning le ' + fmtD(d) + ' à 8 h 30 : modifie-la dans Planning si besoin'); return;
      }
      if (t.dataset.pximport !== undefined) {
        const have = new Set(list('clients').map((c) => String(c.nom).toLowerCase())); const seen = {};
        (cache.interventions || []).forEach((i) => { const n = (i.client || '').trim(); if (n && !have.has(n.toLowerCase()) && !seen[n.toLowerCase()]) seen[n.toLowerCase()] = { nom: n, adresse: i.adresse || '', tel: ((i.contact || '').match(/(\+?\d[\d .-]{8,})/) || [])[1] || '', note: i.contact || '' }; });
        const L = Object.values(seen); for (const c of L) await save('clients', null, c); toast(L.length ? L.length + ' client(s) importé(s)' : 'Tous les clients des fiches sont déjà là'); return;
      }
      if (t.dataset.pxcopylow !== undefined) { const low = list('stock').filter((s) => num(s.qte) <= num(s.mini)); await navigator.clipboard.writeText('À racheter :\n' + low.map((s) => '- ' + s.article + ' (' + (s.camion || '') + ', reste ' + (s.qte || 0) + ' ' + (s.unite || '') + ')').join('\n')); toast('Liste copiée'); return; }
      if (t.dataset.pxcopyfrais !== undefined) { const L = list('frais').filter((f) => String(f.date || '').startsWith(month)).sort((a, b) => String(a.date).localeCompare(String(b.date))); const tot = L.reduce((s, f) => s + num(f.montant), 0); await navigator.clipboard.writeText('AS CLIMVENTIL — notes de frais ' + month + '\n\n' + L.map((f) => fmtD(f.date) + ' · ' + f.type + ' · ' + eur(num(f.montant)) + ' · ' + (f.chantier || '') + (f.qui ? ' · ' + f.qui : '')).join('\n') + '\n\nTotal : ' + eur(tot)); toast('Récap copié'); return; }
      // devis
      if (t.dataset.dvnew !== undefined) { dvEdit = null; dvLines = [{ d: '', q: '1', pu: '' }]; devisForm(); return; }
      if (t.dataset.dvedit) { const d = list('devis').find((z) => z.id === t.dataset.dvedit); dvEdit = d.id; dvLines = JSON.parse(JSON.stringify(d.lignes || [])); devisForm(); return; }
      if (t.dataset.dvpdf) { const d = list('devis').find((z) => z.id === t.dataset.dvpdf); if (d) await devisPdf(d); return; }
      if (t.dataset.dvst) { await db.doc('devis/' + t.dataset.dvst).update({ statut: t.dataset.s, maj: Date.now() }); toast('Devis ' + t.dataset.s.toLowerCase()); return; }
      if (t.dataset.dvadd !== undefined) { dvRead(); dvLines.push({ d: '', q: '1', pu: '' }); devisForm(); return; }
      if (t.dataset.dvmo !== undefined) { dvRead(); dvLines.push({ d: 'Main-d\'œuvre (heure)', q: '8', pu: String(num(cfg.taux || 50)).replace('.', ',') }); devisForm(); return; }
      if (t.dataset.dvrm) { dvRead(); dvLines.splice(+t.dataset.dvrm, 1); if (!dvLines.length) dvLines.push({ d: '', q: '1', pu: '' }); devisForm(); return; }
      if (t.dataset.dvcancel !== undefined) { dvLines = null; dvEdit = null; CUSTOM.devis(); return; }
      if (t.dataset.dvdel !== undefined) { if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore'; return; } await del('devis', dvEdit); dvLines = null; dvEdit = null; CUSTOM.devis(); toast('Devis supprimé'); return; }
    } catch (er) { toast(er && er.message && er.message.length < 90 ? er.message : 'Action impossible, réessaie'); }
  });
  document.addEventListener('change', async (e) => {
    const c = e.target.closest('[data-pxck]');
    if (c) { const m = list('materiel').find((z) => z.id === c.dataset.pxck); if (!m) return; const it = (m.items || []).map((x) => ({ ...x })); it[+c.dataset.i].ok = c.checked; try { await db.doc('materiel/' + m.id).update({ items: it, maj: Date.now() }); } catch (er) { toast('Impossible pour l\'instant'); } }
    if (e.target.closest('#dv-f')) dvSum();
  });
  document.addEventListener('input', (e) => { if (e.target.closest('#dv-l')) dvSum(); });
  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (f.id === 'px-f') {
      e.preventDefault(); const k = location.hash.split('/')[1], p = P[k];
      const old = editId ? list(p.coll).find((x) => x.id === editId) : null;
      try { let d = await readForm(f, p.fields, old); if (p.prep) d = p.prep(d, old); if (!old) d.auteur = uid; await save(p.coll, editId || null, d); editId = null; renderPage(k); toast('Enregistré'); }
      catch (er) { toast(er && er.message && er.message.length < 90 ? er.message : 'Enregistrement impossible, réessaie'); }
    }
    if (f.id === 'rg-f') {
      e.preventDefault(); const v = (id) => $('#' + id).value.trim();
      cfg = { ...cfg, avis: v('rg-avis') };
      try { await db.doc('config/app').set({ avis: cfg.avis }, { merge: true }); await db.doc('config/avis').set({ url: cfg.avis || '' }); toast('Réglages enregistrés'); } catch (er) { toast('Enregistrement impossible'); }
    }
    if (f.id === 'dv-f') {
      e.preventDefault(); dvRead();
      const old = dvEdit ? list('devis').find((x) => x.id === dvEdit) : null;
      const d = { client: $('#dv-c').value.trim(), adresse: $('#dv-a').value.trim(), chantier: $('#dv-ch').value.trim(), objet: $('#dv-o').value.trim(), tva: $('#dv-t').value, lignes: dvLines.filter((l) => l.d || num(l.pu)), num: old ? old.num : nextNum(), date: old ? old.date : today(), statut: old ? old.statut || 'Envoyé' : 'Envoyé' };
      try { const id = await save('devis', dvEdit, d); dvLines = null; dvEdit = null; CUSTOM.devis(); await devisPdf({ ...d, id }); } catch (er) { toast(er && er.message && er.message.length < 90 ? er.message : 'Devis non enregistré'); }
    }
  });

  /* ---------- démarrage ---------- */
  (async () => {
    try {
      db = await window.claude.use('db'); dl = await window.claude.use('downloads');
      const u = await window.claude.use('user'); owner = await u.isOwner(); uid = await u.id(); email = (u.email && await u.email()) || '';
    } catch (e) { return; }
    if (!db) return;
    watch('messages'); watch('chantiers'); if (owner) watch('chantiersPriv'); arWatch(); chWatch(); dsWatch(); erWatch(); suWatch();
    if (owner) {
      ['vehicules', 'contrats', 'documents', 'stock', 'clients', 'outillage', 'demandesClients'].forEach((c) => watch(c));
      watch('conges', 1);
      db.doc('config/app').onSnapshot((d) => { cfg = d.exists ? d.data() : {}; }, () => {});
      db.collection('interventions').orderBy('date', 'desc').limit(1000).onSnapshot((s) => { cache.interventions = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.epiRemise); refresh(); }, () => {});
      db.collection('heures').orderBy('date', 'desc').limit(2000).onSnapshot((s) => { cache.heures = s.docs.map((d) => ({ id: d.id, ...d.data() })); refresh(); }, () => {});
      watch('rentab'); watch('frais', 1); watch('devis'); watch('bouteilles');
      db.doc('config/rappels').onSnapshot((d) => { cache.rpcfg = d.exists ? d.data() : {}; }, () => {});
      db.doc('config/apprentis').onSnapshot((d) => { cache.apcfg = d.exists ? d.data() : {}; refresh(); }, () => {});
      db.doc('config/releve').onSnapshot((d) => { cache.rlcfg = d.exists ? d.data() : {}; refresh(); }, () => {}); watch('retards'); setTimeout(rlNotif, 4000);
      db.doc('config/couts').onSnapshot((d) => { cache.rtcfg = d.exists ? d.data() : {}; refresh(); }, () => {});
      db.collection('membres').onSnapshot((s) => { cache.rtmembres = s.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((m) => m.actif && !/test google/i.test(m.nom || '')); chWatch(); }, () => {});
    }
    const mo = new MutationObserver(() => { if (!$('#ed').hidden && owner) addSendButton(); });
    const ed = $('#ed'); if (ed) mo.observe(ed, { attributes: true, attributeFilter: ['hidden'] });
    refresh(); show();
  })();
  show();
})();
