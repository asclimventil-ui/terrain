/* Appli client : espace personnel de chaque client (lien unique) et demandes reçues (devis, dépannage, entretien).
   Côté gérant / administratrice seulement. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fs = () => firebase.firestore();
  const toast = (m) => { if (typeof window.toast === 'function') return window.toast(m); const t = document.getElementById('toast'); if (t && t.classList) { t.textContent = m; t.classList.add('on'); clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('on'), 2600); } };
  const URL0 = 'https://asclimventil-ui.github.io/terrain/client.html?k=';
  const tok = () => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; crypto.getRandomValues(new Uint8Array(20)).forEach((x) => { s += a[x % a.length]; }); return s; };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addM = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };
  const low = (s) => String(s || '').trim().toLowerCase();
  const waNum = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (/^0[1-9]\d{8}$/.test(d)) d = '33' + d.slice(1); return d; };

  // crée l'espace du client, ou complète celui qui existe (même chantier ou même nom de client)
  async function espaceFor(c, o = {}) {
    const nom = (o.client || c.client || '').trim(); if (!nom) throw new Error('Nom du client manquant');
    let k = c.espace || '';
    if (!k) { const q = await fs().collection('espaces').where('nomL', '==', low(nom)).limit(1).get(); if (!q.empty) k = q.docs[0].id; }
    const up = { actif: true, nom, nomL: low(nom), maj: Date.now() };
    const set = (f, v) => { if (v) up[f] = v; };
    set('contact', o.contact || c.contact); set('tel', o.tel || c.tel); set('email', o.mail || c.email); set('adresse', o.adresse || c.adresse);
    if (o.date) { up.entretien = addM(o.date, 12); up.contrat = !!o.contrat; }
    if (o.fin) up.fins = firebase.firestore.FieldValue.arrayUnion(o.fin);
    if (c.id) up.chantiers = firebase.firestore.FieldValue.arrayUnion(c.id);
    if (!k) { k = tok(); up.cree = Date.now(); }
    await fs().doc('espaces/' + k).set(up, { merge: true });
    if (c.id) await fs().doc('chantiersPriv/' + c.id).set({ espace: k }, { merge: true }).catch(() => {});
    return k;
  }
  window.__espaceFor = espaceFor;
  window.__espaceUrl = (k) => URL0 + k;

  // fenêtre de partage du lien
  function sharePanel(k, c, kind) {
    const bj = `Bonjour${c.contact ? ' ' + c.contact : ''},\n\n`, fin = `\n\nAndré – AS CLIMVENTIL\n06 99 09 58 97`;
    const inst = `📲 Pour l'avoir comme une appli sur votre téléphone :\n• iPhone : ouvrez le lien avec Safari, puis Partager → « Sur l'écran d'accueil ».\n• Android : ouvrez le lien avec Chrome, puis « Installer l'appli ».`;
    const msg = kind === 'contrat'
      ? `${bj}Merci pour votre accord ! Votre contrat d'entretien AS CLIMVENTIL est prêt, avec votre prix déjà calculé. Vous pouvez le lire, le signer avec le doigt sur votre téléphone, puis le télécharger ou l'imprimer :\n\n✍️ ${URL0 + k}\n\nCe lien est aussi votre espace client : rappel d'entretien, dépannage, documents.\n\n${inst}${fin}`
      : `${bj}Voici votre espace AS CLIMVENTIL : vos documents, votre entretien, une demande de devis ou un dépannage en un appui.\n\n📲 ${URL0 + k}\n\n${inst}${fin}`;
    const o = document.createElement('div'); o.id = 'es-ov';
    o.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#0f1115);color:var(--ink,#fff);overflow:auto;padding:14px';
    o.innerHTML = `<div style="max-width:640px;margin:0 auto"><div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><button class="btn" type="button" data-esx>‹ Fermer</button><h2 style="flex:1;margin:0;font-size:22px">📲 Espace client</h2></div>
      <p class="mute">Le client garde ce lien (ou l'installe comme une appli) : il voit ses documents et son entretien, et peut t'envoyer une demande de devis ou un dépannage avec photos. Tu reçois une notification.</p>
      <div class="card" style="word-break:break-all"><b>${esc(c.client || '')}</b><br><a href="${URL0 + k}" target="_blank" rel="noopener">${URL0 + k}</a></div>
      <textarea id="es-msg" style="width:100%;min-height:170px;font-size:16px">${esc(msg)}</textarea>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
      <button class="btn p" type="button" data-eswa="${esc(c.tel || '')}">🟢 WhatsApp</button><button class="btn" type="button" data-essms="${esc(c.tel || '')}">💬 SMS</button>
      <button class="btn" type="button" data-esmail="${esc(c.email || '')}">✉ Mail</button><button class="btn" type="button" data-escp>📋 Copier le lien</button></div></div>`;
    document.body.appendChild(o); o._k = k; o._sub = kind === 'contrat' ? 'Votre contrat d\'entretien AS CLIMVENTIL à signer' : 'Votre espace AS CLIMVENTIL';
  }
  window.__espaceShare = async (c, kind) => { try { const k = await espaceFor(c); sharePanel(k, c, kind); } catch (e) { toast(e.message || 'Impossible'); } };

  // page « Demandes des clients »
  let unsub = null, dm = [], esp = [], ins = [];
  const medC = {};
  const medHtml = (it) => it.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${it.filter((x) => !/^video/.test(x.n)).map((x) => `<a href="${esc(x.u)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><img src="${esc(x.u)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px"><small style="display:block;font-size:11px;line-height:1.2">${esc(x.n.replace(/\.\w+$/, '').replace(/-/g, ' '))}</small></a>`).join('')}</div>${it.filter((x) => /^video/.test(x.n)).map((x) => `<video src="${esc(x.u)}" controls playsinline preload="metadata" style="width:100%;border-radius:8px;margin-top:6px"></video>`).join('')}` : '<span class="mute">Aucun fichier reçu (envoi peut-être interrompu).</span>';
  const LAB = { depannage: ['🚨 Dépannage', '#d93025'], devis: ['📝 Devis', '#4a90e2'], entretien: ['🛠 Entretien', '#1b8a3a'], message: ['💬 Message', '#7b5cc4'], rdv: ['📅 Rendez-vous', '#0b4f8a'], avis: ['⭐ Avis', '#ea8a00'] };
  const MOT = { entretien: 'entretien', depannage: 'dépannage', visite: 'visite pour devis', devis: 'visite pour devis' };
  const OBJ = { entretien: 'Entretien', depannage: 'Dépannage', visite: 'Visite / devis', devis: 'Visite / devis' };
  const JN = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const slotTxt = (c) => { const m = String(c || '').match(/^(\d{4}-\d{2}-\d{2}) (\d{2})/); if (!m) return c || ''; const d = new Date(m[1] + 'T12:00:00'), h = +m[2]; return JN[d.getDay()] + ' ' + d.getDate() + ' ' + d.toLocaleDateString('fr-FR', { month: 'long' }) + ' entre ' + h + 'h et ' + (h + 2) + 'h'; };
  // créneaux pris (sans info client) pour l'appli client, et lien des avis Google en public
  async function syncPublic() {
    try {
      const t = today(), rs = await fs().collection('rdv').where('date', '>=', t).get(), oc = await fs().collection('occupe').get();
      const ids = new Set(); const b = fs().batch(); let n = 0;
      rs.docs.forEach((d) => { const r = d.data(); if (!r.date || r.statut === 'annule') return; const h = parseInt(String(r.heure || '08'), 10) || 8; const dur = Math.max(1, Math.ceil((+r.duree || 120) / 60)); ids.add(d.id); b.set(fs().doc('occupe/' + d.id), { d: r.date, h, dur }); n++; });
      oc.docs.forEach((d) => { if (!ids.has(d.id) || d.data().d < t) { b.delete(d.ref); n++; } });
      if (n) await b.commit();
      const a = await fs().doc('config/avis').get(); const url = a.exists && a.data().url ? a.data().url : '';
      const p = await fs().doc('public/info').get(); if (!p.exists || (p.data().avis || '') !== url || !p.data().recaptcha) await fs().doc('public/info').set({ avis: url, recaptcha: '6Leil0UuAAAAAJ70okq64TUW9TNIGGNkY2kDMhg6' }, { merge: true });
    } catch (e) { console.warn('syncPublic', e); }
  }
  async function confirmRdv(d) {
    const m = String(d.creneau || '').match(/^(\S+) (\d{2}):(\d{2})/); if (!m) return toast('Créneau illisible');
    if (!confirm('Confirmer le rendez-vous ' + (MOT[d.motif] || '') + ' de ' + (d.nom || 'ce client') + ' le ' + slotTxt(d.creneau) + ' ?\n\nIl sera ajouté à ton planning.')) return;
    const u = firebase.auth().currentUser;
    const r = { date: m[1], heure: m[2] + ':' + m[3], duree: 120, client: d.nom || 'Client', adresse: d.adresse || '', tel: d.tel || '', objet: OBJ[d.motif] || 'Autre', tech: u ? u.uid : '', techNom: 'Gérant', note: ['Demande appli client' + (d.ia ? ' (assistant)' : ''), d.texte || ''].filter(Boolean).join(' – ').slice(0, 500), statut: 'prevu', cree: Date.now(), maj: Date.now() };
    const ref = await fs().collection('rdv').add(r);
    await fs().doc('occupe/' + ref.id).set({ d: r.date, h: +m[2], dur: 2 });
    await fs().doc('demandesClients/' + d.id).update({ statut: 'traité', traite: Date.now(), rdv: ref.id });
    toast('Rendez-vous ajouté au planning');
    const tel = waNum(d.tel); const txt = 'Bonjour ' + (d.nom || '') + ',\n\nVotre rendez-vous AS CLIMVENTIL (' + (MOT[d.motif] || 'intervention') + ') est confirmé le ' + slotTxt(d.creneau) + (d.adresse ? ', au ' + d.adresse : '') + '.\n\nÀ bientôt,\nAndré – AS CLIMVENTIL\n06 99 09 58 97';
    if (tel && confirm('Prévenir le client sur WhatsApp ? (le message est prêt, tu n\'as qu\'à l\'envoyer)')) location.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(txt);
  }
  // téléchargements de l'appli client (enregistrés à la 1re ouverture sur le téléphone du client)
  const insHtml = () => {
    const I = ins.filter((x) => /^📲/.test(x.texte || '')), V = ins.filter((x) => /^📍/.test(x.texte || ''));
    const nb = (r) => I.filter((x) => r.test(x.texte)).length;
    const dt = (t) => t ? new Date(t).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' à ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
    const L = I.concat(V).sort((x, y) => (y.t || 0) - (x.t || 0)).slice(0, 40);
    return `<details class="px-gr" open><summary class="px-gh">📲 Téléchargements de l'appli client <span class="px-n">${I.length}</span></summary><div class="px-it"><small>🤖 Android (Play Store) : <b>${nb(/Play Store|Android/)}</b> · 🍏 iPhone : <b>${nb(/iPhone/)}</b>${V.length ? ' · 📍 villes indiquées : <b>' + V.length + '</b>' : ''}</small></div>${L.map((x) => `<div class="px-it"><small class="mute">${esc(dt(x.t))}</small><span>${esc(String(x.texte || '').replace(/^📲 Nouvelle installation de l'appli client /, '📲 Installation '))}</span></div>`).join('') || '<p class="mute">Aucun téléchargement enregistré pour l\'instant.</p>'}</details>`;
  };
  function draw(box) {
    if (!box || !document.body.contains(box)) { if (unsub) { unsub(); unsub = null; } return; }
    const card = (d) => { const [l, col] = LAB[d.type] || ['Demande', '#555']; const e = esp.find((x) => x.id === d.k) || {}; const tel = d.tel || e.tel || ''; const adr = d.adresse || e.adresse || '';
      const wa = d.creneau ? 'Bonjour ' + (d.nom || '') + ', c\'est André d\'AS CLIMVENTIL au sujet de votre demande de rendez-vous du ' + slotTxt(d.creneau) + '. ' : 'Bonjour ' + (d.nom || '') + ', c\'est André d\'AS CLIMVENTIL au sujet de votre demande. ';
      return `<div class="px-it" style="${d.statut === 'nouveau' ? 'border-left:5px solid ' + col : 'opacity:.75'}"><div style="display:flex;justify-content:space-between;gap:8px"><b style="color:${col}">${l}${d.type === 'rdv' && d.motif ? ' · ' + esc(MOT[d.motif] || d.motif) : ''}${d.ia ? ' · 🤖' : ''}${d.k === 'public' ? ' · nouveau client' : ''}</b><small class="mute">${new Date(d.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</small></div>
        <b style="font-size:17px">${esc(d.nom || e.nom || 'Client')}</b>${d.note ? `<div style="font-size:20px;color:#f5b400">${'★'.repeat(d.note)}<span style="color:#c9d1d8">${'★'.repeat(5 - d.note)}</span></div>` : ''}${d.creneau ? `<small style="font-weight:700;color:var(--ink,#000)">📅 ${esc(slotTxt(d.creneau))}${d.statut !== 'nouveau' && d.rdv ? ' · ✅ confirmé' : ' · à confirmer'}</small>` : ''}${adr ? `<small>📍 ${esc(adr)}${d.km ? ' · ' + d.km + ' km de Paris' : ''}</small>` : ''}${tel ? `<small>📞 ${esc(tel)}${d.email ? ' · ✉ ' + esc(d.email) : ''}</small>` : ''}${d.texte ? `<p style="margin:6px 0;white-space:pre-wrap">${esc(d.texte)}</p>` : ''}
        ${(d.photos || []).length ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0">${d.photos.map((p, i) => `<img src="${p}" alt="" data-dmimg="${esc(d.id)}:${i}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px">`).join('')}</div>` : ''}
        ${d.medias ? `<div style="margin:6px 0">${medC[d.id] ? medHtml(medC[d.id]) : `<button class="btn" type="button" data-dmload="${esc(d.id)}">📎 Voir les ${d.medias} photo(s) / vidéo</button>`}</div>` : ''}
        <div class="row">${d.creneau && d.statut === 'nouveau' ? `<button class="btn p" type="button" data-dmok="${esc(d.id)}">✅ Confirmer le RDV</button>` : ''}${tel ? `<a class="btn${d.creneau && d.statut === 'nouveau' ? '' : ' p'}" href="tel:${esc(tel.replace(/\s/g, ''))}">📞 Appeler</a><a class="btn" href="https://wa.me/${waNum(tel)}?text=${encodeURIComponent(wa)}" target="_blank" rel="noopener">🟢 WhatsApp</a>` : ''}${adr ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adr)}">🧭</a>` : ''}<button class="btn" type="button" data-dmst="${esc(d.id)}">${d.statut === 'nouveau' ? '✔ Traité' : '↩ À traiter'}</button><button class="btn r" type="button" data-dmdel="${esc(d.id)}">Supprimer</button></div></div>`; };
    const nv = dm.filter((d) => d.statut === 'nouveau');
    box.innerHTML = `<p class="mute">Ce que les clients envoient depuis l'appli AS CLIMVENTIL (ouverte à tous, avec l'assistant 🤖) : rendez-vous à confirmer, dépannages, devis, avis. Un rendez-vous confirmé va dans ton planning. Lien de l'appli à partager : <a href="https://asclimventil-ui.github.io/terrain/client.html" target="_blank" rel="noopener">asclimventil-ui.github.io/terrain/client.html</a>.</p>`
      + (dm.length ? (nv.length ? `<div class="px-gh">À traiter <span class="px-n">${nv.length}</span></div>` + nv.map(card).join('') : '') + (dm.length > nv.length ? `<details class="px-gr"><summary class="px-gh">Traitées <span class="px-n">${dm.length - nv.length}</span></summary>${dm.filter((d) => d.statut !== 'nouveau').map(card).join('')}</details>` : '') : '<div class="empty">Aucune demande pour l\'instant.</div>')
      + `${insHtml()}<details class="px-gr"><summary class="px-gh">Espaces clients <span class="px-n">${esp.length}</span></summary>${esp.map((e) => `<div class="px-it"><b>${esc(e.nom)}</b>${e.adresse ? `<small>📍 ${esc(e.adresse)}</small>` : ''}<small>${e.entretien ? '🛠 Entretien : ' + esc(e.entretien.split('-').reverse().join('/')) + (e.contrat ? ' (contrat)' : '') : ''}${e.offre ? (e.offre.signe ? ' · ✍️ contrat signé le ' + esc(String(e.offre.signe).split('-').reverse().join('/')) : ' · ✍️ contrat à signer') : ''}${e.actif ? '' : ' · ⛔ coupé'}</small><div class="row"><button class="btn" type="button" data-essh="${esc(e.id)}">📲 Envoyer le lien</button><button class="btn" type="button" data-esoff="${esc(e.id)}">${e.actif ? '⛔ Couper l\'accès' : '✅ Rouvrir'}</button></div></div>`).join('')}</details>`;
  }
  window.__dmPage = (box) => {
    if (unsub) unsub();
    const a = fs().collection('demandesClients').orderBy('t', 'desc').limit(200).onSnapshot((s) => { dm = s.docs.map((d) => ({ id: d.id, ...d.data() })); draw(box); }, () => {});
    const b = fs().collection('espaces').onSnapshot((s) => { esp = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => String(x.nom).localeCompare(String(y.nom))); draw(box); }, () => {});
    const c = fs().collection('notifs/owner/items').where('auteur', '==', 'client').onSnapshot((s) => { ins = s.docs.map((d) => d.data()).sort((x, y) => (y.t || 0) - (x.t || 0)); draw(box); }, () => {});
    unsub = () => { a(); b(); c(); }; draw(box); syncPublic();
  };

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-esgo],[data-esx],[data-eswa],[data-essms],[data-esmail],[data-escp],[data-dmst],[data-dmok],[data-dmdel],[data-dmimg],[data-dmload],[data-essh],[data-esoff]'); if (!t) return;
    if (t.dataset.esgo) { const c = (window.__chList ? window.__chList() : []).find((x) => x.id === t.dataset.esgo); if (c) window.__espaceShare(c); return; }
    if (t.dataset.esx !== undefined) { $('#es-ov') && $('#es-ov').remove(); return; }
    const o = $('#es-ov'), m = o && $('#es-msg', o) ? $('#es-msg', o).value : '';
    if (t.dataset.eswa !== undefined) { const n = waNum(t.dataset.eswa); location.href = 'https://wa.me/' + (n || '') + '?text=' + encodeURIComponent(m); return; }
    if (t.dataset.essms !== undefined) { location.href = 'sms:' + (t.dataset.essms || '').replace(/\s/g, '') + (/iphone|ipad/i.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(m); return; }
    if (t.dataset.esmail !== undefined) { location.href = 'mailto:' + encodeURIComponent(t.dataset.esmail || '') + '?subject=' + encodeURIComponent((o && o._sub) || 'Votre espace AS CLIMVENTIL') + '&body=' + encodeURIComponent(m); return; }
    if (t.dataset.escp !== undefined) { try { await navigator.clipboard.writeText(URL0 + o._k); toast('Lien copié'); } catch (er) { toast('Copie impossible'); } return; }
    if (t.dataset.dmst) { const d = dm.find((x) => x.id === t.dataset.dmst); if (d) await fs().doc('demandesClients/' + d.id).update({ statut: d.statut === 'nouveau' ? 'traité' : 'nouveau', traite: Date.now() }).catch(() => toast('Impossible')); return; }
    if (t.dataset.dmok) { const d = dm.find((x) => x.id === t.dataset.dmok); if (d) { t.disabled = true; try { await confirmRdv(d); } catch (er) { toast('Impossible : ' + (er.message || er)); } t.disabled = false; } return; }
    if (t.dataset.dmload) { const id = t.dataset.dmload, bx = t.parentElement; bx.innerHTML = '<span class="mute">Chargement des photos…</span>';
      try { const r = await firebase.storage().ref('devisClients/' + id).listAll(); medC[id] = (await Promise.all(r.items.map(async (x) => ({ n: x.name, u: await x.getDownloadURL() })))).sort((a, b) => a.n.localeCompare(b.n, 'fr', { numeric: true })); bx.innerHTML = medHtml(medC[id]); } catch (er) { console.warn(er); bx.innerHTML = '<span class="mute">Impossible de charger les fichiers.</span>'; } return; }
    if (t.dataset.dmdel) { if (!confirm('Supprimer cette demande ?')) return; const dd = dm.find((x) => x.id === t.dataset.dmdel);
      if (dd && dd.medias) { try { const r = await firebase.storage().ref('devisClients/' + dd.id).listAll(); await Promise.all(r.items.map((x) => x.delete())); } catch (er) { console.warn(er); } delete medC[dd.id]; }
      await fs().doc('demandesClients/' + t.dataset.dmdel).delete().catch(() => toast('Impossible')); return; }
    if (t.dataset.dmimg) { const [id, i] = t.dataset.dmimg.split(':'); const d = dm.find((x) => x.id === id); if (!d) return; const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.95);display:flex;align-items:center;justify-content:center'; v.innerHTML = `<img src="${d.photos[+i]}" alt="" style="max-width:100%;max-height:100%">`; v.onclick = () => v.remove(); document.body.appendChild(v); return; }
    if (t.dataset.essh) { const e2 = esp.find((x) => x.id === t.dataset.essh); if (e2) sharePanel(e2.id, { client: e2.nom, contact: e2.contact, tel: e2.tel, email: e2.email }, e2.offre && !e2.offre.signe ? 'contrat' : ''); return; }
    if (t.dataset.esoff) { const e2 = esp.find((x) => x.id === t.dataset.esoff); if (e2) await fs().doc('espaces/' + e2.id).update({ actif: !e2.actif }).catch(() => toast('Impossible')); }
  });
})();
