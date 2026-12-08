/* Planning des rendez-vous AS CLIMVENTIL.
   Le gérant crée les rendez-vous (client, adresse, téléphone, objet, technicien).
   Chaque salarié voit les rendez-vous qui lui sont attribués et peut les marquer faits. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => iso(new Date());
  const toast = (m) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const OBJ = ['Installation / mise en service', 'Entretien', 'Dépannage', 'Visite / devis', 'Autre'];
  const DUR = [['30', '30 min'], ['60', '1 h'], ['90', '1 h 30'], ['120', '2 h'], ['180', '3 h'], ['240', 'Demi-journée'], ['480', 'Journée']];
  const tagCls = (o) => o === 'Dépannage' ? 't-dep' : o === 'Entretien' ? 't-ent' : '';
  let db = null, owner = false, uid = null, rdv = [], membres = [], wk = 0, edit = null;

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  nav.tabs{grid-template-columns:repeat(6,minmax(0,1fr))!important}
  nav.tabs a{font-size:12px!important;padding-inline:0!important}
  .pl-it{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px}
  .pl-it.fait{opacity:.6}
  .pl-it .pl-h{display:flex;gap:10px;align-items:baseline}
  .pl-it .pl-t{font:700 22px/1 "Barlow Condensed",sans-serif;white-space:nowrap}
  .pl-it b{font-size:17px}
  .pl-it small{display:block;color:var(--mute);font-size:14px}
  .pl-it .row{margin-top:8px;gap:6px}
  .pl-it .row .btn{min-height:40px;padding:0 12px;font-size:14px;text-decoration:none}
  .pl-day h3{font-size:18px;margin:16px 0 6px;color:var(--mute)}
  #pl-f[hidden]{display:none}
  `;
  document.head.appendChild(css);

  /* ---------- onglet ---------- */
  const nav = $('nav.tabs');
  if (nav) {
    const a = document.createElement('a');
    a.href = '#planning'; a.dataset.t = 'planning';
    a.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Planning';
    const fiches = $('a[data-t="interventions"]', nav);
    nav.insertBefore(a, fiches ? fiches.nextSibling : null);
  }

  /* ---------- page Planning ---------- */
  const sec = document.createElement('section');
  sec.id = 'v-planning'; sec.hidden = true;
  sec.innerHTML = `
  <div class="sec" style="margin-top:0"><h2>Planning</h2><button class="btn p own" type="button" id="pl-add">+ Rendez-vous</button></div>
  <form class="card own" id="pl-f" hidden>
    <div class="sec" style="margin-top:0"><h2 id="pl-ft" style="font-size:22px">Nouveau rendez-vous</h2><button class="btn" type="button" id="pl-x">Fermer</button></div>
    <div class="g3"><div class="f"><label for="pl-d">Date</label><input id="pl-d" type="date" required></div>
    <div class="f"><label for="pl-h">Heure</label><input id="pl-h" type="time" required value="08:30"></div>
    <div class="f"><label for="pl-du">Durée</label><select id="pl-du">${DUR.map(([v, l]) => `<option value="${v}"${v === '120' ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="f"><label for="pl-c">Client</label><input id="pl-c" list="clients" required placeholder="Nom du client ou de la société"></div>
    <div class="f"><label for="pl-a">Adresse</label><input id="pl-a" placeholder="Rue, code postal, ville"></div>
    <div class="g2"><div class="f"><label for="pl-tel">Téléphone</label><input id="pl-tel" type="tel" inputmode="tel" placeholder="06…"></div>
    <div class="f"><label for="pl-o">Objet</label><select id="pl-o">${OBJ.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div></div>
    <div class="f"><label for="pl-tech">Technicien</label><select id="pl-tech"></select></div>
    <div class="f"><label for="pl-n">Note (code, étage, matériel à prévoir…)</label><textarea id="pl-n" style="min-height:60px"></textarea></div>
    <div class="row"><button class="btn p" type="submit" style="flex:1">Enregistrer</button><button class="btn r" type="button" id="pl-del" hidden>Supprimer</button></div>
  </form>
  <div class="wk"><button class="btn" type="button" id="pl-wp" aria-label="Semaine précédente">‹</button><b id="pl-wl"></b><button class="btn" type="button" id="pl-wn" aria-label="Semaine suivante">›</button></div>
  <div id="pl-list"></div>`;
  const main = $('main.wrap') || $('main');
  const after = $('#v-interventions');
  if (main) main.insertBefore(sec, after ? after.nextSibling : null);

  /* ---------- rendez-vous du jour sur l'accueil ---------- */
  const home = document.createElement('div');
  home.innerHTML = '<div class="sec"><h2>Rendez-vous du jour</h2><button class="btn" type="button" data-go="planning">Planning</button></div><div id="pl-today"></div>';
  const kpi = $('#v-accueil .kpi');
  if (kpi) kpi.after(home);

  /* ---------- navigation ---------- */
  function show() {
    const on = location.hash === '#planning';
    if (on) {
      $$('main section').forEach((s) => (s.hidden = s !== sec));
      $$('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === 'planning'));
      render();
    } else sec.hidden = true;
  }
  addEventListener('hashchange', () => setTimeout(show, 0));

  /* ---------- affichage ---------- */
  const weekStart = (off) => { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow + off * 7); d.setHours(0, 0, 0, 0); return d; };
  const mapsUrl = (a) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a);
  const telHref = (t) => { let d = String(t || '').replace(/[^\d+]/g, ''); if (d.startsWith('0')) d = '+33' + d.slice(1); return /^\+?\d{6,15}$/.test(d) ? 'tel:' + d : ''; };
  const durTxt = (v) => (DUR.find(([k]) => k === String(v)) || [0, ''])[1];
  function card(r) {
    const tel = telHref(r.tel);
    return `<div class="pl-it${r.statut === 'fait' ? ' fait' : ''}">
      <div class="pl-h"><span class="pl-t">${esc(r.heure || '')}</span><div style="flex:1"><span class="tg ${tagCls(r.objet)}">${esc(r.objet || '')}${r.statut === 'fait' ? ' · fait' : ''}</span><b style="display:block">${esc(r.client || '')}</b></div></div>
      ${r.adresse ? `<small>${esc(r.adresse)}</small>` : ''}
      <small>${[durTxt(r.duree), r.techNom].filter(Boolean).map(esc).join(' · ')}${r.note ? ' · ' + esc(r.note) : ''}</small>
      <div class="row">
        ${r.adresse ? `<a class="btn" href="${esc(mapsUrl(r.adresse))}" target="_blank" rel="noopener">Itinéraire</a>` : ''}
        ${tel ? `<a class="btn" href="${esc(tel)}">Appeler</a>` : ''}
        <button class="btn p" type="button" data-plfiche="${esc(r.id)}">Créer la fiche</button>
        ${r.statut === 'fait' ? '' : `<button class="btn" type="button" data-plfait="${esc(r.id)}">Fait</button>`}
        ${owner ? `<button class="btn" type="button" data-pledit="${esc(r.id)}">Modifier</button>` : ''}
      </div></div>`;
  }
  const sorted = () => [...rdv].sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  function render() {
    const s = weekStart(wk), e = weekStart(wk + 1), ws = iso(s), we = iso(e), last = new Date(e); last.setDate(last.getDate() - 1);
    const wl = $('#pl-wl');
    if (wl) wl.textContent = wk === 0 ? 'Cette semaine' : 'Du ' + s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' au ' + last.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const L = sorted().filter((r) => r.date >= ws && r.date < we);
    const days = [...new Set(L.map((r) => r.date))];
    const list = $('#pl-list');
    if (list) list.innerHTML = days.length ? days.map((d) => `<div class="pl-day"><h3>${esc(new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}${d === today() ? ' — aujourd\'hui' : ''}</h3>${L.filter((r) => r.date === d).map(card).join('')}</div>`).join('')
      : `<div class="empty">${owner ? 'Aucun rendez-vous cette semaine. Appuie sur « + Rendez-vous » pour en ajouter.' : 'Aucun rendez-vous prévu pour toi cette semaine.'}</div>`;
    const T = sorted().filter((r) => r.date === today());
    const tl = $('#pl-today');
    if (tl) tl.innerHTML = T.length ? T.map(card).join('') : '<div class="empty">Aucun rendez-vous aujourd\'hui.</div>';
  }

  /* ---------- formulaire (gérant) ---------- */
  function fillTech(sel) {
    const s = $('#pl-tech');
    s.innerHTML = `<option value="${esc(uid || '')}" data-nom="Gérant">Moi (gérant)</option>` + membres.filter((m) => m.actif).map((m) => `<option value="${esc(m.id)}" data-nom="${esc(m.nom)}">${esc(m.nom)}</option>`).join('');
    if (sel) s.value = sel;
  }
  function openForm(r) {
    edit = r ? r.id : null; const f = $('#pl-f'); f.hidden = false;
    $('#pl-ft').textContent = r ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous';
    $('#pl-d').value = r ? r.date : (wk === 0 ? today() : iso(weekStart(wk)));
    $('#pl-h').value = r ? r.heure || '' : '08:30';
    $('#pl-du').value = r ? String(r.duree || 120) : '120';
    $('#pl-c').value = r ? r.client || '' : ''; $('#pl-a').value = r ? r.adresse || '' : ''; $('#pl-tel').value = r ? r.tel || '' : '';
    $('#pl-o').value = r ? r.objet || OBJ[0] : OBJ[0]; $('#pl-n').value = r ? r.note || '' : '';
    fillTech(r ? r.tech : uid); $('#pl-del').hidden = !r; f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  sec.addEventListener('click', async (e) => {
    const t = e.target.closest('button,a'); if (!t) return;
    if (t.id === 'pl-add') return openForm(null);
    if (t.id === 'pl-x') { $('#pl-f').hidden = true; edit = null; return; }
    if (t.id === 'pl-wp') { wk--; return render(); }
    if (t.id === 'pl-wn') { wk++; return render(); }
    if (t.id === 'pl-del') {
      if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Appuie encore pour supprimer'; setTimeout(() => { delete t.dataset.arm; t.textContent = 'Supprimer'; }, 3000); return; }
      try { await db.doc('rdv/' + edit).delete(); $('#pl-f').hidden = true; edit = null; toast('Rendez-vous supprimé'); } catch (er) { toast('Suppression impossible'); }
    }
  });
  $('#pl-c', sec).addEventListener('change', () => {
    // reprend l'adresse et le téléphone d'un ancien rendez-vous de ce client
    const v = $('#pl-c').value.trim().toLowerCase(); if (!v) return;
    const p = sorted().reverse().find((r) => (r.client || '').toLowerCase() === v);
    if (p) { if (!$('#pl-a').value) $('#pl-a').value = p.adresse || ''; if (!$('#pl-tel').value) $('#pl-tel').value = p.tel || ''; }
  });
  $('#pl-f', sec).addEventListener('submit', async (e) => {
    e.preventDefault(); if (!db) return toast('Pas de connexion');
    const opt = $('#pl-tech').selectedOptions[0];
    const r = { date: $('#pl-d').value, heure: $('#pl-h').value, duree: +$('#pl-du').value, client: $('#pl-c').value.trim(), adresse: $('#pl-a').value.trim(), tel: $('#pl-tel').value.trim(), objet: $('#pl-o').value, tech: $('#pl-tech').value, techNom: opt ? opt.dataset.nom : '', note: $('#pl-n').value.trim(), maj: Date.now() };
    if (!r.date || !r.client) return toast('Date et client obligatoires');
    try {
      if (edit) await db.doc('rdv/' + edit).set(r, { merge: true });
      else await db.collection('rdv').add({ ...r, statut: 'prevu', cree: Date.now() });
      $('#pl-f').hidden = true; edit = null;
      const d = new Date(r.date + 'T12:00'); wk = Math.floor((d - weekStart(0)) / (7 * 864e5));
      render(); toast('Rendez-vous enregistré');
    } catch (er) { toast('Enregistrement impossible, réessaie'); }
  });

  /* ---------- actions sur un rendez-vous ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-plfiche],[data-plfait],[data-pledit]'); if (!t) return;
    const r = rdv.find((x) => x.id === (t.dataset.plfiche || t.dataset.plfait || t.dataset.pledit)); if (!r) return;
    if (t.dataset.pledit) return openForm(r);
    if (t.dataset.plfait) {
      try { await db.doc('rdv/' + r.id).update({ statut: 'fait', maj: Date.now() }); toast('Rendez-vous marqué fait'); } catch (er) { toast('Impossible pour l\'instant'); }
      return;
    }
    // crée la fiche d'intervention pré-remplie
    const b = document.createElement('button'); b.hidden = true; b.dataset.new = '1'; document.body.appendChild(b); b.click(); b.remove();
    setTimeout(() => {
      const set = (id, v, ev = 'input') => { const el = $('#' + id); if (el && v != null && v !== '') { el.value = v; el.dispatchEvent(new Event(ev, { bubbles: true })); } };
      const type = ['Installation / mise en service', 'Entretien', 'Dépannage'].includes(r.objet) ? r.objet : 'Autre';
      set('f-type', type, 'change'); set('f-date', r.date); set('f-client', r.client); set('f-adr', r.adresse);
      set('f-contact', [r.client, r.tel].filter(Boolean).join(' — ')); set('f-deb', r.heure);
      if (r.techNom && r.techNom !== 'Gérant') set('f-tech', r.techNom);
      if (r.note) set('f-obs', r.note);
      toast('Fiche préparée avec le rendez-vous');
    }, 350);
  });

  /* ---------- données ---------- */
  (async () => {
    try {
      db = await window.claude.use('db');
      const u = await window.claude.use('user');
      owner = await u.isOwner(); uid = await u.id();
    } catch (e) { return; }
    if (!db) return;
    const since = new Date(); since.setDate(since.getDate() - 90);
    const q = owner ? db.collection('rdv').where('date', '>=', iso(since)) : db.collection('rdv').where('tech', '==', uid);
    q.onSnapshot((s) => { rdv = s.docs.map((d) => ({ id: d.id, ...d.data() })); render(); }, () => {});
    if (owner) db.collection('membres').onSnapshot((s) => { membres = s.docs.map((d) => ({ id: d.id, ...d.data() })); }, () => {});
    render(); show();
  })();
  render(); show();
})();
