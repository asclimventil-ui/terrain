/* Pont entre l'appli terrain et Firebase.
   Fournit window.claude.use('db' | 'user' | 'downloads' | 'sample') pour que
   index.html fonctionne comme avant, mais avec les comptes et les données
   d'AS CLIMVENTIL (Firebase) au lieu de Claude. */
(() => {
  const C = window.APP_CONFIG;
  firebase.initializeApp(C.firebase);
  const auth = firebase.auth();
  const fs = firebase.firestore();
  fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const fns = firebase.app().functions(C.region);
  const Cap = window.Capacitor;
  const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const P = (Cap && Cap.Plugins) || {};

  let me = null, isOwner = false, firstLogin = true, resolveReady;
  const ready = new Promise(r => (resolveReady = r));

  /* ---------- styles de l'écran de connexion et de l'équipe ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #lg{position:fixed;inset:0;z-index:9999;background:var(--bg,#0c1419);display:flex;align-items:center;justify-content:center;padding:24px}
  #lg[hidden],#eq[hidden],#da[hidden]{display:none}
  #da{position:fixed;inset:0;z-index:10000;background:var(--bg,#0c1419);display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto}
  #da form{width:100%;max-width:360px;display:grid;gap:12px;text-align:center}
  #da img{width:72px;height:72px;margin:0 auto}#da .er{color:var(--hp,#f0675c);font-weight:600;min-height:1.4em}#da .mute{color:var(--mute,#93a4af);font-size:14px}
  .tb button{position:relative}.tb button i.dot{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:var(--hp,#f0675c);color:#fff;font:700 11px/19px Barlow,system-ui,sans-serif;font-style:normal;text-align:center}.tb button i.dot[hidden]{display:none}
  #lg form{width:100%;max-width:360px;display:grid;gap:12px;text-align:center}
  #lg img{width:96px;height:96px;margin:0 auto}
  #lg h2{font-size:28px}
  #lg .er{color:var(--hp,#f0675c);font-weight:600;min-height:1.4em}
  #lg .mute,#eq .mute{color:var(--mute,#93a4af);font-size:14px}
  .tb{display:flex;gap:6px;margin-left:8px}
  .tb button[hidden]{display:none!important}
  .tb button{min-height:38px;min-width:38px;padding:0;display:grid;place-items:center;border-radius:9px;border:1.5px solid var(--line,#25343f);background:var(--card,#15212a);color:var(--ink,#e8eef2);font:600 13px Barlow,system-ui,sans-serif;cursor:pointer}
  #eq{position:fixed;inset:0;z-index:9000;background:var(--bg,#0c1419);overflow:auto;padding:calc(16px + env(safe-area-inset-top)) 16px 40px}
  #eq .in{max-width:640px;margin:0 auto;display:grid;gap:14px}
  #eq .row{display:flex;align-items:center;gap:10px;justify-content:space-between;border:1px solid var(--line,#25343f);border-radius:12px;padding:12px;background:var(--card,#15212a)}
  #eq .row b{display:block}
  #eq .off{opacity:.55}
  #eq form{display:grid;gap:10px;border:1px solid var(--line,#25343f);border-radius:12px;padding:14px;background:var(--card,#15212a)}
  header.top{padding-top:env(safe-area-inset-top)}
  body.secure *{-webkit-user-select:none;user-select:none}
  body.secure input,body.secure textarea{-webkit-user-select:text;user-select:text}
  @media (max-width:520px){header.top .st{display:none}.top h1{font-size:19px;line-height:1.1}.tb{margin-left:auto;gap:5px}.tb button{min-width:36px;min-height:36px}}
  `;
  document.head.appendChild(css);

  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

  /* ---------- écran de connexion ---------- */
  const lg = el(`<div id="lg" hidden><form autocomplete="on">
    <img src="logo.png" alt="Logo AS CLIMVENTIL">
    <h2>AS CLIMVENTIL</h2>
    <div class="mute">Appli terrain — accès réservé à l'équipe</div>
    <input type="email" name="email" placeholder="Adresse e-mail" required autocomplete="username">
    <input type="password" name="pw" placeholder="Mot de passe" required autocomplete="current-password">
    <button class="btn p w" type="submit">Se connecter</button>
    <div class="er" role="alert"></div>
    <button class="btn w" type="button" data-reset>Mot de passe oublié</button>
    <button class="btn w" type="button" data-ask>Nouveau salarié ? Demander un accès</button>
  </form></div>`);
  const showLogin = (msg) => {
    if (!lg.isConnected) document.body.appendChild(lg);
    lg.hidden = false;
    lg.querySelector('.er').textContent = msg || '';
  };
  const lgErr = (e) => {
    const c = e && e.code || '';
    if (c.includes('invalid') || c.includes('wrong-password') || c.includes('user-not-found')) return 'E-mail ou mot de passe incorrect';
    if (c.includes('user-disabled')) return 'Accès fermé. Contacte le gérant.';
    if (c.includes('too-many')) return 'Trop d\'essais. Réessaie dans quelques minutes.';
    if (c.includes('network')) return 'Pas de connexion internet';
    return 'Connexion impossible, réessaie';
  };
  lg.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, b = f.querySelector('[type=submit]');
    b.disabled = true; lg.querySelector('.er').textContent = '';
    try { await auth.signInWithEmailAndPassword(f.email.value.trim(), f.pw.value); }
    catch (e) { lg.querySelector('.er').textContent = lgErr(e); }
    b.disabled = false;
  });
  lg.querySelector('[data-reset]').addEventListener('click', async () => {
    const m = lg.querySelector('[name=email]').value.trim();
    if (!m) { lg.querySelector('.er').textContent = 'Tape ton adresse e-mail d\'abord'; return; }
    try { await auth.sendPasswordResetEmail(m); lg.querySelector('.er').textContent = 'E-mail envoyé : regarde ta boîte mail'; }
    catch (e) { lg.querySelector('.er').textContent = lgErr(e); }
  });

  /* ---------- demande d'accès (nouveau salarié) ---------- */
  let asking = false;
  const da = el(`<div id="da" hidden><form autocomplete="on">
    <img src="logo.png" alt="Logo AS CLIMVENTIL">
    <h2 style="font-size:24px">Demander un accès</h2>
    <div class="mute">Le gérant d'AS CLIMVENTIL doit valider ta demande avant que tu puisses entrer dans l'appli.</div>
    <input name="nom" placeholder="Nom et prénom" required maxlength="60">
    <input type="email" name="email" placeholder="Ton adresse e-mail" required autocomplete="username">
    <input type="password" name="pw" placeholder="Choisis un mot de passe (8 caractères mini)" minlength="8" required autocomplete="new-password">
    <button class="btn p w" type="submit">Envoyer la demande</button>
    <div class="er" role="alert"></div>
    <button class="btn w" type="button" data-back>Retour</button>
  </form></div>`);
  lg.querySelector('[data-ask]').addEventListener('click', () => { if (!da.isConnected) document.body.appendChild(da); da.hidden = false; });
  da.querySelector('[data-back]').addEventListener('click', () => (da.hidden = true));
  da.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, b = f.querySelector('[type=submit]'), er = f.querySelector('.er');
    b.disabled = true; er.textContent = 'Envoi…'; asking = true;
    let msg = null;
    try {
      const nom = f.nom.value.trim().slice(0, 60), email = f.email.value.trim();
      let cred;
      try { cred = await auth.createUserWithEmailAndPassword(email, f.pw.value); }
      catch (e) { if (String(e.code).includes('email-already-in-use')) cred = await auth.signInWithEmailAndPassword(email, f.pw.value); else throw e; }
      const uid = cred.user.uid;
      const m = await fs.doc('membres/' + uid).get().catch(() => null);
      if (m && m.exists && m.data().actif === true) msg = 'Tu as déjà un accès : connecte-toi avec ton e-mail et ton mot de passe.';
      else {
        const d = await fs.doc('demandes/' + uid).get().catch(() => null);
        if (!(d && d.exists)) await fs.doc('demandes/' + uid).set({ nom, email, cree: Date.now() });
        msg = 'Demande envoyée ✅ Le gérant doit la valider. Ensuite, connecte-toi avec cet e-mail et ce mot de passe.';
      }
      await auth.signOut();
      da.hidden = true; f.reset(); er.textContent = '';
    } catch (e) {
      const c = String(e && e.code || '');
      er.textContent = c.includes('weak-password') ? 'Mot de passe trop court (8 caractères minimum)' : c.includes('invalid-email') ? 'Adresse e-mail incorrecte'
        : (c.includes('wrong-password') || c.includes('invalid-credential') || c.includes('invalid-login')) ? 'Cette adresse a déjà un compte : mets ton mot de passe habituel' : c.includes('network') ? 'Pas de connexion internet' : 'Demande impossible, réessaie';
      try { await auth.signOut(); } catch (x) {}
    }
    b.disabled = false;
    setTimeout(() => { asking = false; if (msg) showLogin(msg); }, 800);
  });

  /* ---------- protection écran (Android : captures bloquées) ---------- */
  const secure = async (on) => {
    document.body.classList.toggle('secure', on);
    const ps = P.PrivacyScreen;
    if (!ps) return;
    try { on ? await ps.enable() : await ps.disable(); } catch (e) {}
  };
  if (!isOwner) document.addEventListener('copy', (e) => { if (!isOwner) e.preventDefault(); });
  document.addEventListener('contextmenu', (e) => { if (!isOwner && !/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });

  /* ---------- barre du haut : équipe / déconnexion ---------- */
  const tb = el(`<div class="tb"><button type="button" data-eq hidden aria-label="Équipe" title="Équipe"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.2c3 .2 5.5 2.3 5.5 5.8"/></svg></button><button type="button" data-out aria-label="Se déconnecter" title="Se déconnecter"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v9"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg></button></div>`);
  tb.querySelector('[data-out]').addEventListener('click', () => {
    if (confirm('Se déconnecter de l\'appli ?')) auth.signOut().then(() => location.reload());
  });
  tb.querySelector('[data-eq]').addEventListener('click', () => openTeam());

  /* ---------- gestion de l'équipe (gérant seulement) ---------- */
  const eq = el(`<div id="eq" hidden><div class="in">
    <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:28px">Équipe</h2><button class="btn" type="button" data-close>Fermer</button></div>
    <div class="mute">Crée un accès pour chaque salarié. Quand un salarié part, appuie sur « Fermer l'accès » : il est déconnecté tout de suite et ne peut plus rien voir.</div>
    <div data-dem></div>
    <div data-list></div>
    <form data-new>
      <b>Nouveau salarié</b>
      <input name="nom" placeholder="Nom et prénom" required>
      <input name="email" type="email" placeholder="Adresse e-mail du salarié" required>
      <input name="pw" placeholder="Mot de passe provisoire (8 caractères mini)" minlength="8" required>
      <button class="btn p w" type="submit">Créer l'accès</button>
      <div class="mute" data-msg></div>
    </form>
  </div></div>`);
  eq.querySelector('[data-close]').addEventListener('click', () => (eq.hidden = true));
  let unsubTeam = null;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function openTeam() {
    if (!isOwner) return;
    if (!eq.isConnected) document.body.appendChild(eq);
    eq.hidden = false;
    if (unsubTeam) return;
    unsubTeam = fs.collection('membres').orderBy('nom').onSnapshot((s) => {
      const L = eq.querySelector('[data-list]');
      L.innerHTML = s.docs.length ? '' : '<div class="mute">Aucun salarié pour l\'instant.</div>';
      s.docs.forEach((d) => {
        const m = d.data();
        const r = el(`<div class="row ${m.actif ? '' : 'off'}"><div><b>${esc(m.nom)}</b><span class="mute">${esc(m.email)} — ${m.actif ? 'accès ouvert' : 'accès fermé'}</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button class="btn ${m.actif ? 'r' : ''}" type="button" data-tg>${m.actif ? 'Fermer l\'accès' : 'Rouvrir'}</button>${m.actif ? '' : '<button class="btn r" type="button" data-del>Supprimer</button>'}</div></div>`);
        const del = r.querySelector('[data-del]');
        if (del) del.addEventListener('click', async () => {
          if (!confirm('Supprimer définitivement ' + m.nom + ' (' + m.email + ') de la liste ? Ses fiches déjà enregistrées restent.')) return;
          del.disabled = true;
          try { await fs.doc('membres/' + d.id).delete(); }
          catch (e) { alert('Impossible : ' + (e.message || e)); del.disabled = false; }
        });
        r.querySelector('[data-tg]').addEventListener('click', async (ev) => {
          const b = ev.target;
          if (m.actif && !confirm('Fermer l\'accès de ' + m.nom + ' ?')) return;
          b.disabled = true;
          try { await fs.doc('membres/' + d.id).set({ actif: !m.actif, maj: Date.now() }, { merge: true }); }
          catch (e) { alert('Impossible : ' + (e.message || e)); }
          b.disabled = false;
        });
        L.appendChild(r);
      });
    });
  }
  eq.querySelector('[data-new]').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, msg = f.querySelector('[data-msg]'), b = f.querySelector('[type=submit]');
    b.disabled = true; msg.textContent = 'Création…';
    try {
      await creerSalarie(f.nom.value.trim(), f.email.value.trim(), f.pw.value);
      msg.textContent = 'Accès créé. Donne-lui son e-mail et ce mot de passe.';
      f.reset();
    } catch (e) { msg.textContent = 'Impossible : ' + (e.message || e); }
    b.disabled = false;
  });

  // Création d'un compte salarié sans déconnecter le gérant (seconde instance Firebase)
  let app2 = null;
  async function creerSalarie(nom, email, pw) {
    if (!nom || !email || !pw || pw.length < 8) throw new Error('nom, e-mail et mot de passe de 8 caractères minimum');
    if (!app2) app2 = firebase.initializeApp(C.firebase, 'creation');
    const a2 = app2.auth();
    let uid;
    try { uid = (await a2.createUserWithEmailAndPassword(email, pw)).user.uid; }
    catch (e) {
      if (String(e.code).includes('email-already-in-use')) {
        try { uid = (await a2.signInWithEmailAndPassword(email, pw)).user.uid; }
        catch (e2) { throw new Error('cette adresse a déjà un compte : utilise le même mot de passe qu\'avant, ou une autre adresse'); }
      } else if (String(e.code).includes('weak-password')) throw new Error('mot de passe trop faible');
      else if (String(e.code).includes('invalid-email')) throw new Error('adresse e-mail incorrecte');
      else throw e;
    }
    await a2.signOut().catch(() => {});
    await fs.doc('membres/' + uid).set({ nom, email, actif: true, cree: Date.now() }, { merge: true });
  }

  /* ---------- demandes d'accès reçues (gérant) ---------- */
  let demWatch = null, demT0 = Date.now();
  function watchDemandes() {
    if (demWatch) return;
    const btn = tb.querySelector('[data-eq]');
    if (!btn.querySelector('i.dot')) btn.insertAdjacentHTML('beforeend', '<i class="dot" hidden></i>');
    demWatch = fs.collection('demandes').orderBy('cree', 'desc').limit(50).onSnapshot((s) => {
      const L = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      const dot = btn.querySelector('i.dot'); dot.hidden = !L.length; dot.textContent = String(L.length);
      const fresh = s.docChanges().filter((c) => c.type === 'added' && (c.doc.data().cree || 0) > demT0 && !s.metadata.fromCache);
      if (fresh.length && window.__nfAlert) window.__nfAlert(fresh.map((c) => ({ texte: '🙋 Demande d\'accès : ' + (c.doc.data().nom || c.doc.data().email), lien: '' })));
      const box = eq.querySelector('[data-dem]');
      box.innerHTML = L.length ? '<b style="display:block;margin:6px 0">Demandes d\'accès en attente</b>' : '';
      L.forEach((d) => {
        const r = el(`<div class="row" style="margin-bottom:8px;border-color:var(--hp,#f0675c)"><div><b>${esc(d.nom)}</b><span class="mute">${esc(d.email)}</span></div><div style="display:flex;gap:6px"><button class="btn p" type="button" data-ok>Accepter</button><button class="btn" type="button" data-no>Refuser</button></div></div>`);
        r.querySelector('[data-ok]').addEventListener('click', async (ev) => {
          ev.target.disabled = true;
          try { await fs.doc('membres/' + d.id).set({ nom: d.nom, email: d.email, actif: true, cree: Date.now() }, { merge: true }); await fs.doc('demandes/' + d.id).delete(); }
          catch (e) { alert('Impossible : ' + (e.message || e)); ev.target.disabled = false; }
        });
        r.querySelector('[data-no]').addEventListener('click', async (ev) => {
          if (!confirm('Refuser la demande de ' + d.nom + ' ?')) return;
          ev.target.disabled = true;
          try { await fs.doc('demandes/' + d.id).delete(); } catch (e) { alert('Impossible : ' + (e.message || e)); ev.target.disabled = false; }
        });
        box.appendChild(r);
      });
    }, () => {});
  }

  /* ---------- session ---------- */
  auth.onAuthStateChanged(async (u) => {
    if (asking) return;
    if (!u) { me = null; showLogin(); return; }
    const realOwner = (C.admins || [C.ownerEmail]).map((x) => x.toLowerCase()).includes((u.email || '').toLowerCase());
    let apSal = false; try { apSal = realOwner && sessionStorage.getItem('apercuSal') === '1'; } catch (e) {}
    const owner = realOwner && !apSal;
    if (!owner && !realOwner) {
      let ok = false;
      try { const m = await fs.doc('membres/' + u.uid).get({ source: 'server' }); ok = m.exists && m.data().actif === true; }
      catch (e) { try { const m = await fs.doc('membres/' + u.uid).get(); ok = m.exists && m.data().actif === true; } catch (e2) {} }
      if (!ok) {
        let wait = false;
        try { const d = await fs.doc('demandes/' + u.uid).get(); wait = d.exists; } catch (e) {}
        await auth.signOut(); showLogin(wait ? 'Ta demande d\'accès est en attente : le gérant doit la valider.' : 'Accès fermé. Contacte le gérant.'); return;
      }
      // surveille la fermeture d'accès en direct
      fs.doc('membres/' + u.uid).onSnapshot((d) => { if (!d.exists || d.data().actif !== true) auth.signOut().then(() => location.reload()); }, () => {});
    }
    if (!firstLogin && me && me.uid !== u.uid) { location.reload(); return; }
    me = u; isOwner = owner; firstLogin = false;
    lg.hidden = true;
    if (!tb.isConnected) { const h = document.querySelector('header.top .wrap'); (h || document.body).appendChild(tb); }
    tb.querySelector('[data-eq]').hidden = !owner;
    if (owner) watchDemandes();
    secure(!owner);
    if (apSal && !document.getElementById('apsal-bar')) { const bar = document.createElement('div'); bar.id = 'apsal-bar'; bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:#ff9800;color:#000;font:700 15px Barlow,sans-serif;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;display:flex;align-items:center;justify-content:space-between;gap:8px'; bar.innerHTML = '<span>👀 Aperçu : tu vois l\'appli comme un salarié</span><button type="button" style="border:0;border-radius:8px;padding:8px 12px;font:700 15px Barlow,sans-serif;background:#000;color:#fff">↩ Revenir</button>'; bar.querySelector('button').onclick = () => { try { sessionStorage.removeItem('apercuSal'); } catch (e) {} location.hash = 'accueil'; location.reload(); }; document.body.appendChild(bar); document.body.style.paddingTop = '52px'; }
    resolveReady();
  });

  /* ---------- base de données ---------- */
  const emptyQ = {
    orderBy() { return emptyQ; }, limit() { return emptyQ; }, where() { return emptyQ; },
    onSnapshot(cb) { setTimeout(() => cb({ docs: [], metadata: { fromCache: false } }), 0); return () => {}; },
    get() { return Promise.resolve({ docs: [], empty: true }); },
  };
  const dbApi = {
    collection(path) {
      const ref = fs.collection(path);
      if (isOwner) return ref;
      if (path === 'heures') return Object.assign(Object.create(emptyQ), { doc: (id) => ref.doc(id), add: (d) => ref.add(d) });
      if (path === 'interventions') {
        const q = () => ref.where('auteur', '==', me.uid);
        return {
          doc: (id) => (id ? ref.doc(id) : ref.doc()),
          add: (d) => ref.add(d),
          orderBy: (...a) => q().orderBy(...a),
          limit: (n) => q().limit(n),
          where: (...a) => q().where(...a),
          onSnapshot: (...a) => q().onSnapshot(...a),
          get: () => q().get(),
        };
      }
      return ref;
    },
    doc: (path) => fs.doc(path),
  };

  /* ---------- utilisateur ---------- */
  const userApi = {
    isOwner: async () => isOwner,
    id: async () => (me ? me.uid : null),
    can: async () => true,
    email: async () => (me ? me.email : null),
  };

  /* ---------- téléchargements (gérant seulement) ---------- */
  const b64 = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
  const dlApi = {
    async save({ filename, data, text, subject }) {
      if (!isOwner) { alert('Réservé au gérant : la fiche reste dans l\'appli.'); throw new Error('reserve'); }
      if (native && P.Filesystem && P.Share) {
        const w = await P.Filesystem.writeFile({ path: filename, data: await b64(data), directory: 'CACHE' });
        await P.Share.share(text ? { title: subject || filename, text, files: [w.uri], dialogTitle: 'Envoyer' } : { title: filename, files: [w.uri] });
        return;
      }
      if (text && navigator.share) {
        const f = new File([data], filename, { type: data.type || 'application/pdf' });
        if (!navigator.canShare || navigator.canShare({ files: [f] })) { try { await navigator.share({ title: filename, text, files: [f] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    },
  };

  /* ---------- lecture de photos par Claude (plaque, légendes) ---------- */
  const shrink = (file, max = 1600) => new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); ko(e); };
    img.src = url;
  });
  const ask = async (prompt, opts = {}) => {
    const images = await Promise.all((opts.images || []).map((f) => shrink(f)));
    const r = await fns.httpsCallable('claude', { timeout: 60000 })({ prompt, images, quick: opts.modelTier === 'quick' });
    return r.data.text;
  };
  const sampleApi = Object.assign((prompt, opts) => ask(prompt, opts), {
    limits: async () => ({ images: true }),
    json: async (prompt, opts) => {
      const t = await ask(prompt + '\n\nRéponds uniquement avec le JSON, sans texte autour.', opts);
      const m = t.match(/\{[\s\S]*\}/);
      return JSON.parse(m ? m[0] : t);
    },
  });

  /* ---------- cloche : notifications de l'équipe ---------- */
  (() => {
    const FSN = firebase.firestore;
    const ncss = document.createElement('style');
    ncss.textContent = `
    .tb .bell{position:relative}
    .tb .bell i{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:var(--hp,#f0675c);color:#fff;font:700 11px/19px Barlow,system-ui,sans-serif;font-style:normal;text-align:center}
    .tb .bell i[hidden]{display:none}
    .tb .bell.ring svg{animation:ring .9s ease 2}
    @keyframes ring{0%,100%{transform:rotate(0)}20%{transform:rotate(18deg)}40%{transform:rotate(-16deg)}60%{transform:rotate(10deg)}80%{transform:rotate(-6deg)}}
    #nf{position:fixed;inset:0;z-index:9100;background:var(--bg,#0c1419);overflow:auto;padding:calc(16px + env(safe-area-inset-top)) 16px 40px}
    #nf[hidden]{display:none}
    #nf .in{max-width:640px;margin:0 auto;display:grid;gap:10px}
    #nf .it{display:block;width:100%;text-align:left;border:1px solid var(--line,#25343f);border-radius:12px;padding:12px;background:var(--card,#15212a);color:var(--ink,#e8eef2);font:500 15px Barlow,system-ui,sans-serif;cursor:pointer}
    #nf .it.new{border-color:var(--acc,#4a8fe3);box-shadow:inset 4px 0 0 var(--acc,#4a8fe3)}
    #nf .it small{display:block;margin-top:4px;color:var(--mute,#93a4af);font-size:13px}
    #nf .mute{color:var(--mute,#93a4af);font-size:14px}`;
    document.head.appendChild(ncss);

    const bell = el(`<button type="button" class="bell" aria-label="Notifications" title="Notifications"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg><i hidden>0</i></button>`);
    const nf = el(`<div id="nf" hidden><div class="in">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:28px">Notifications</h2><button class="btn" type="button" data-close>Fermer</button></div>
      <div class="mute" data-sub></div>
      <div data-list style="display:grid;gap:10px"></div>
    </div></div>`);
    nf.querySelector('[data-close]').addEventListener('click', () => (nf.hidden = true));

    let nom = '', items = [], seen = 0, t0 = Date.now(), unsub = null, ln = null, uidN = null;
    const key = () => 'nfSeen_' + (me ? me.uid : '');
    const getSeen = () => { try { return +localStorage.getItem(key()) || 0; } catch (e) { return 0; } };
    const setSeen = (v) => { seen = v; try { localStorage.setItem(key(), String(v)); } catch (e) {} };
    const fd = (s) => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? m[3] + '/' + m[2] : String(s || ''); };
    const ago = (t) => { const d = new Date(t), n = new Date(); const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? "aujourd'hui à " + hm : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' à ' + hm; };
    const box = (b) => fs.collection('notifs/' + b + '/items');

    /* ce qui déclenche une notification */
    function evt(coll, kind, d, old) {
      d = d || {};
      if (!isOwner) {
        const n = nom || (me && me.email) || 'Un salarié';
        switch (coll) {
          case 'interventions': if (kind === 'set') return ['owner', `📋 ${n} a ${d.signature ? 'signé' : 'enregistré'} une fiche — ${d.client || 'sans client'}`, '#interventions']; break;
          case 'heures': if (kind === 'add') return ['owner', `⏱️ ${n} a pointé ses heures du ${fd(d.date)}`, '#heures']; break;
          case 'arrivees': if (kind === 'add') return ['owner', `📍 ${d.nom || n} : ${d.type === 'depart' ? 'départ du' : 'arrivé sur le'} chantier ${d.chantier || ''}${d.sansPos ? ' (position refusée)' : ''}`, '#plus/arrivees']; break;
          case 'frais': if (kind === 'add') return ['owner', `🧾 Note de frais de ${n} : ${d.montant || '?'} € — ${d.chantier || ''}`, '#plus/frais']; break;
          case 'conges': if (kind === 'add') return ['owner', `🌴 ${n} demande un congé du ${fd(d.du)} au ${fd(d.au)}`, '#plus/conges']; break;
          case 'materiel': if (kind === 'add') return ['owner', `📦 ${n} a ajouté une liste de matériel`, '#plus/materiel']; break;
          case 'stock': if (kind === 'add') return ['owner', `🚚 ${n} a ajouté « ${d.article || 'un article'} » au stock`, '#plus/stock']; break;
          case 'bouteilles': if (kind === 'add') return ['owner', `🧪 ${n} a ajouté une bouteille de fluide`, '#fluides']; break;
          case 'rdv': if (kind === 'update' && d.statut === 'fait') return ['owner', `✅ ${n} a terminé un rendez-vous${old && old.client ? ' — ' + old.client : ''}`, '#planning']; break;
        }
        return null;
      }
      switch (coll) {
        case 'messages': if (kind === 'add') return ['all', `📣 ${d.texte || 'Nouveau message du gérant'}`, '#accueil']; break;
        case 'chantiers': if (kind === 'add') return ['all', `🏗️ Nouveau chantier : ${d.nom || ''}${d.adresse ? ' — ' + d.adresse : ''}`, '#plus/chantiers']; break;
        case 'documents': if (kind === 'add') return ['all', `📄 Nouveau document : ${d.titre || d.nom || d.type || ''}`, '#plus/documents']; break;
        case 'materiel': if (kind === 'add') return ['all', '📦 Nouvelle liste de matériel à charger', '#plus/materiel']; break;
        case 'rdv': if ((kind === 'add' || kind === 'set') && d.tech && me && d.tech !== me.uid) return [d.tech, `📅 ${kind === 'add' ? 'Nouveau RDV' : 'RDV modifié'} : ${fd(d.date)}${d.heure ? ' à ' + d.heure : ''} — ${d.client || ''}${d.adresse ? ', ' + d.adresse : ''}`, '#planning']; break;
        case 'conges': if (kind === 'update' && d.statut && old && old.auteur && old.auteur !== (me && me.uid)) return [old.auteur, `🌴 Ta demande de congé du ${fd(old.du)} au ${fd(old.au)} est ${String(d.statut).toLowerCase()}e`, '#plus/conges']; break;
      }
      return null;
    }
    function fire(coll, kind, d, old, id) {
      if (!me) return;
      if (coll === 'interventions' && kind === 'set' && id) {
        /* une seule notification par fiche : à la création, puis à la signature */
        const k = 'nfFi_' + id, st = (d && d.signature) ? 's' : 'e';
        let prev = null; try { prev = localStorage.getItem(k); } catch (x) {}
        if (prev === 's' || prev === st) return;
        try { localStorage.setItem(k, st); } catch (x) {}
      }
      let e = null; try { e = evt(coll, kind, d, old); } catch (er) {}
      if (!e) return;
      box(e[0]).add({ texte: String(e[1]).slice(0, 240), lien: e[2] || '', auteur: me.uid, nom: nom || (isOwner ? 'Le gérant' : me.email || ''), t: Date.now() }).catch(() => {});
    }

    window.__nfPush = (b, t, l) => { if (!me) return; box(b).add({ texte: String(t).slice(0, 240), lien: l || '', auteur: me.uid, nom: nom || (isOwner ? 'Le gérant' : me.email || ''), t: Date.now() }).catch(() => {}); };
    /* on écoute les enregistrements de toute l'appli */
    const CR = FSN.CollectionReference && FSN.CollectionReference.prototype, DR = FSN.DocumentReference && FSN.DocumentReference.prototype;
    if (CR && DR) {
    const oAdd = CR.add, oSet = DR.set, oUpd = DR.update;
    CR.add = function (data) {
      const r = oAdd.apply(this, arguments), c = this.path;
      if (!c.includes('/')) r.then(() => fire(c, 'add', data)).catch(() => {});
      return r;
    };
    DR.set = function (data) {
      const r = oSet.apply(this, arguments), p = this.path.split('/');
      if (p.length === 2) r.then(() => fire(p[0], 'set', data, null, p[1])).catch(() => {});
      return r;
    };
    DR.update = function (data) {
      const p = this.path.split('/');
      const old = p.length === 2 && (p[0] === 'conges' || p[0] === 'rdv') ? this.get().then((s) => s.data()).catch(() => null) : Promise.resolve(null);
      const r = oUpd.apply(this, arguments);
      if (p.length === 2) Promise.all([r, old]).then(([, o]) => fire(p[0], 'update', typeof data === 'object' ? data : {}, o)).catch(() => {});
      return r;
    };
    }

    /* son + notification Android */
    let ac = null;
    const beep = () => {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        const t = ac.currentTime;
        [[880, 0], [1320, .16]].forEach(([f, dt]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + dt); g.gain.exponentialRampToValueAtTime(.35, t + dt + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dt + .28); o.connect(g); g.connect(ac.destination); o.start(t + dt); o.stop(t + dt + .3); });
      } catch (e) {}
      try { navigator.vibrate && navigator.vibrate([180, 80, 180]); } catch (e) {}
    };
    document.addEventListener('touchstart', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} }, { once: true, passive: true });
    let nid = 1;
    const LN = () => P.LocalNotifications;
    async function initLN() {
      const L = LN(); if (!L) return;
      try {
        const p = await L.checkPermissions();
        if (p.display !== 'granted') await L.requestPermissions();
        if (L.createChannel) await L.createChannel({ id: 'equipe', name: 'Équipe AS CLIMVENTIL', description: 'Messages et activité de l\'équipe', importance: 5, visibility: 1, vibration: true });
        L.addListener('localNotificationActionPerformed', (a) => { const l = a && a.notification && a.notification.extra && a.notification.extra.lien; if (l) location.hash = l; });
      } catch (e) {}
    }
    window.__nfAlert = (l) => alertNew(l);
    async function alertNew(list) {
      bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring');
      const visible = document.visibilityState === 'visible';
      if (visible) { beep(); const t = document.getElementById('toast'); if (t) { t.textContent = list[0].texte; t.classList.add('on'); clearTimeout(alertNew.t); alertNew.t = setTimeout(() => t.classList.remove('on'), 4000); } }
      const L = LN();
      if (L && !visible && !window.__pushOn) {
        try { await L.schedule({ notifications: list.slice(0, 5).map((n) => ({ id: (nid++ % 100000) + 1, title: 'AS CLIMVENTIL', body: n.texte, channelId: 'equipe', extra: { lien: n.lien || '' } })) }); } catch (e) {}
      }
    }

    /* affichage */
    function render() {
      const n = items.filter((x) => x.t > seen && x.auteur !== me.uid).length;
      const b = bell.querySelector('i'); b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
      if (nf.hidden) return;
      nf.querySelector('[data-sub]').textContent = isOwner ? 'Tout ce que tes salariés enregistrent dans l\'appli.' : 'Messages, rendez-vous et réponses du gérant.';
      const L = items.filter((x) => x.auteur !== me.uid);
      nf.querySelector('[data-list]').innerHTML = L.length ? L.map((x) => `<button type="button" class="it ${x.t > seen ? 'new' : ''}" data-l="${esc(x.lien || '')}">${esc(x.texte)}<small>${esc(x.nom || '')} · ${esc(ago(x.t))}</small></button>`).join('') : '<div class="mute">Aucune notification pour l\'instant.</div>';
    }
    bell.addEventListener('click', () => {
      if (!nf.isConnected) document.body.appendChild(nf);
      nf.hidden = false; render();
      setTimeout(() => { setSeen(Date.now()); render(); }, 1500);
    });
    nf.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b) return; nf.hidden = true; setSeen(Date.now()); render(); if (b.dataset.l) location.hash = b.dataset.l; });

    function start() {
      if (!me || uidN === me.uid) return;
      uidN = me.uid; seen = getSeen(); t0 = Date.now();
      const tbx = document.querySelector('.tb'); if (tbx && !bell.isConnected) tbx.insertBefore(bell, tbx.firstChild);
      if (!isOwner) fs.doc('membres/' + me.uid).get().then((d) => { nom = (d.exists && d.data().nom) || ''; }).catch(() => {});
      else nom = 'Le gérant';
      initLN();
      const boxes = isOwner ? ['owner'] : ['all', me.uid];
      const per = {};
      boxes.forEach((b) => {
        box(b).orderBy('t', 'desc').limit(40).onSnapshot((s) => {
          const fresh = s.docChanges().filter((c) => c.type === 'added').map((c) => ({ id: c.doc.id, ...c.doc.data() })).filter((x) => x.t > Math.max(t0, seen) && x.auteur !== me.uid);
          per[b] = s.docs.map((d) => ({ id: d.id, ...d.data() }));
          items = Object.values(per).flat().sort((a, c) => (c.t || 0) - (a.t || 0)).slice(0, 60);
          render();
          if (fresh.length && !s.metadata.fromCache) alertNew(fresh.sort((a, c) => c.t - a.t));
        }, () => {});
      });
      // ménage : le gérant efface les notifications de plus de 60 jours
      if (isOwner) ['owner', 'all'].forEach((b) => box(b).where('t', '<', Date.now() - 60 * 864e5).limit(100).get().then((s) => s.docs.forEach((d) => d.ref.delete().catch(() => {}))).catch(() => {}));
    }
    ready.then(start);
  })();

  // modules ajoutés à l'appli (planning…)
  document.addEventListener('DOMContentLoaded', () => {
    ['planning.js', 'modules.js', 'outils.js', 'fin.js', 'espace.js'].forEach((f) => { const s = document.createElement('script'); s.src = f; document.body.appendChild(s); });
  });

  window.claude = {
    async use(name) {
      await ready;
      return { db: dbApi, user: userApi, downloads: dlApi, sample: sampleApi }[name] || null;
    },
  };
})();
