/* Aide au dépannage — climatisation à détente directe. Données indicatives : toujours confirmer avec la notice de service du modèle. */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- codes défaut ---------- */
const S='Mesurer la sonde (débranchée) et comparer à la table de la marque ; vérifier connecteur et câble.';
const COM='Vérifier câblage int/ext (ordre, serrage, pas de raccord), tension secteur, ligne de communication qui doit varier ; fusibles et LED des cartes.';
const CODES={
'Daikin':[
['A1','Carte électronique intérieure','Couper 1 min puis relancer ; vérifier connecteurs ; si persistant remplacer la carte int.'],
['A3','Niveau des condensats anormal','Pompe de relevage, flotteur, évacuation bouchée, pente.'],
['A5','Protection antigel (froid) ou haute pression (chaud)','Filtres, échangeur int, ventilateur int, charge en fluide.'],
['A6','Moteur ventilateur intérieur','Turbine bloquée, moteur, connecteur ; tension d\'alimentation du moteur.'],
['AF','Anomalie évacuation / humidificateur','Évacuation des condensats, pompe.'],
['AH','Filtre / nettoyage','Nettoyer le filtre et réinitialiser.'],
['C4','Sonde échangeur intérieur','Sonde liquide/échangeur int. '+S],
['C5','Sonde échangeur intérieur (milieu)','Sonde échangeur int. '+S],
['C9','Sonde air ambiant intérieur','Sonde de reprise. '+S],
['CC','Capteur d\'humidité','Capteur et connecteur.'],
['E1','Carte électronique extérieure','Alimentation, connecteurs ; remplacer la carte ext si persistant.'],
['E3','Haute pression (pressostat HP)','Échangeur ext encrassé, ventilateur ext, vanne fermée, surcharge, incondensables.'],
['E4','Basse pression','Manque de fluide, vanne fermée, détendeur, filtre bouché.'],
['E5','Surcharge / blocage compresseur','Charge en fluide, vannes ouvertes, enroulements, refroidissement compresseur.'],
['E6','Démarrage compresseur impossible (blocage)','Enroulements U-V-W, module de puissance, pression équilibrée avant démarrage.'],
['E7','Moteur ventilateur extérieur','Hélice bloquée, moteur, connecteur, carte.'],
['E8','Surintensité d\'entrée','Tension secteur, compresseur, charge, échangeur ext encrassé.'],
['EA','Vanne 4 voies','Bobine (tension et résistance), différence de pression, sondes échangeurs.'],
['F3','Température de refoulement trop haute','Manque de fluide, détendeur, sonde de refoulement.'],
['F6','Haute pression (contrôle)','Échangeur ext encrassé, recirculation d\'air, surcharge.'],
['H0','Capteur du système compresseur','Câblage compresseur et carte inverter.'],
['H6','Détection de position du compresseur','Câbles U-V-W, enroulements, module inverter.'],
['H8','Capteur de courant (CT)','Carte ext.'],
['H9','Sonde air extérieur','Sonde air ext. '+S],
['J3','Sonde de refoulement','Sonde refoulement. '+S],
['J6','Sonde échangeur extérieur','Sonde échangeur ext. '+S],
['J8','Sonde liquide','Sonde liquide. '+S],
['J9','Sonde gaz / aspiration','Sonde gaz. '+S],
['L3','Surchauffe boîtier électrique','Ventilation de la carte, ventilateur ext.'],
['L4','Surchauffe radiateur inverter','Ventilateur ext, échangeur encrassé, pâte thermique.'],
['L5','Surintensité inverter (IPM)','Compresseur (enroulements, isolement), module de puissance.'],
['P4','Sonde radiateur inverter','Carte ext.'],
['U0','Manque de fluide','Recherche de fuite, vannes ouvertes, détendeur, charge.'],
['U2','Tension anormale','Tension secteur et sous charge, câble, carte.'],
['U4','Communication intérieur / extérieur','Ligne de communication. '+COM],
['U5','Communication télécommande','Câble télécommande, adresse, deux télécommandes maîtres.'],
['UA','Combinaison int / ext incompatible','Modèles compatibles, réglages carte.'],
['UF','Erreur de câblage ou vanne fermée','Câblage int/ext croisé (multi-split), vannes 3 voies.']],
'Mitsubishi Electric':[
['P1','Sonde air intérieur (TH1)','Sonde de reprise. '+S],
['P2','Sonde tuyauterie intérieure (TH2)','Sonde liquide int. '+S],
['P4','Capteur condensats','Flotteur / capteur de la pompe, connecteur.'],
['P5','Débordement condensats','Pompe de relevage, évacuation, pente.'],
['P6','Protection antigel / surchauffe','Filtres, échangeur int, ventilateur int, charge.'],
['P8','Température tuyauterie anormale','Sondes TH2/TH5, charge, détendeur.'],
['P9','Sonde 2 phases intérieure (TH5)','Sonde. '+S],
['E0–E5','Communication télécommande filaire','Câble télécommande, réglage maître/esclave.'],
['E6','Communication intérieur / extérieur','Ligne S1-S2-S3. '+COM],
['E8 / E9','Signal de communication int/ext','Câblage, carte, alimentation.'],
['EA / Eb / EC','Erreur de câblage ou d\'unités','Nombre d\'unités, câblage croisé, combinaison.'],
['Ed','Communication série extérieure','Carte ext / carte inverter.'],
['U1','Haute pression anormale (63H)','Échangeur ext encrassé, ventilateur ext, vanne fermée, surcharge.'],
['U2','Température de refoulement / manque de fluide','Charge, fuite, détendeur, sonde TH4.'],
['U3','Sonde de refoulement ouverte / en court-circuit (TH4)','Sonde TH4. '+S],
['U4','Sondes extérieures (TH3, TH6, TH7, TH8)','Sondes ext. '+S],
['U5','Surchauffe dissipateur','Ventilateur ext, échangeur, flux d\'air.'],
['U6','Surintensité compresseur (module de puissance)','Compresseur, module de puissance, câbles U-V-W.'],
['U7','Surchauffe au refoulement trop faible','Retour liquide, détendeur, sonde TH4.'],
['U8','Moteur ventilateur extérieur','Moteur, connecteur, carte.'],
['U9','Tension anormale','Tension secteur, PFC, carte.'],
['UF','Surintensité compresseur (blocage)','Compresseur bloqué, vannes, enroulements.'],
['UL','Basse pression (63L)','Manque de fluide, vanne fermée, détendeur.'],
['UP','Coupure surintensité compresseur','Compresseur, module, charge.'],
['Clignotements','Muraux MSZ : défaut affiché par clignotement du voyant','Compter les clignotements et lire la table du manuel de service.']],
'Atlantic / Fujitsu':[
['11','Communication série int / ext','Ligne de communication. '+COM],
['12','Communication télécommande filaire','Câble, polarité, réglages.'],
['14','Communication réseau','Câblage réseau, adresses.'],
['22','Puissance de l\'unité intérieure','Combinaison et réglages.'],
['32','Carte électronique intérieure','Carte int, alimentation.'],
['41','Sonde air ambiant intérieur','Sonde de reprise. '+S],
['42','Sonde échangeur intérieur','Sonde échangeur int. '+S],
['51','Moteur ventilateur intérieur','Turbine, moteur DC, connecteur, carte.'],
['53','Pompe de relevage','Pompe, flotteur, évacuation.'],
['62','Carte électronique extérieure','Carte ext, alimentation.'],
['63','Inverter','Carte inverter, compresseur.'],
['64','Circuit PFC','Tension secteur, carte.'],
['65','Coupure IPM','Compresseur, module de puissance.'],
['71','Sonde de refoulement','Sonde refoulement. '+S],
['72','Sonde température compresseur','Sonde. '+S],
['73','Sonde échangeur extérieur (liquide)','Sonde. '+S],
['74','Sonde air extérieur','Sonde. '+S],
['75','Sonde aspiration gaz','Sonde. '+S],
['77','Sonde dissipateur','Carte ext.'],
['84','Capteur de courant','Carte ext.'],
['86','Pressostat / capteur de pression','Capteur, pression réelle.'],
['94','Détection de coupure (trip)','Compresseur, surcharge, tension.'],
['95','Contrôle moteur compresseur','Câbles compresseur, module.'],
['97','Moteur ventilateur extérieur','Moteur, hélice, connecteur.'],
['99','Vanne 4 voies','Bobine, différence de pression, sondes.'],
['A1','Protection température de refoulement','Manque de fluide, détendeur.'],
['A3','Protection température compresseur','Charge, ventilation, sonde.'],
['A5','Protection basse pression','Manque de fluide, vanne fermée.'],
['Clignotements','Muraux : défaut par clignotement des voyants Fonctionnement / Minuterie','Compter les clignotements et lire la table du manuel.']],
'Toshiba':[
['04','Communication série int / ext','Ligne de communication. '+COM],
['08','Vanne 4 voies / inversion','Bobine, sonde échangeur int.'],
['0b','Condensats','Pompe, flotteur, évacuation.'],
['0C','Sonde air intérieur (TA)','Sonde. '+S],
['0d','Sonde échangeur intérieur (TC)','Sonde. '+S],
['11','Moteur ventilateur intérieur','Moteur DC, connecteur, carte.'],
['12','Carte électronique intérieure','Carte int.'],
['14','Surintensité inverter','Compresseur, module.'],
['16','Détection de position','Câbles U-V-W, compresseur.'],
['17','Détection de courant','Carte ext.'],
['18','Sonde échangeur extérieur (TE)','Sonde. '+S],
['19','Sonde de refoulement (TD)','Sonde. '+S],
['1A','Moteur ventilateur extérieur','Moteur, hélice.'],
['1C','Commande compresseur','Carte ext, compresseur.'],
['1d','Compresseur bloqué','Enroulements, vannes, pressions.'],
['1E','Température de refoulement élevée','Manque de fluide, détendeur.'],
['1F','Compresseur hors service','Compresseur, câblage.'],
['21','Haute pression','Échangeur ext, ventilateur, vannes.']],
'Panasonic':[
['H11','Communication intérieur / extérieur','Ligne de communication. '+COM],
['H14','Sonde air intérieur','Sonde. '+S],
['H15','Sonde température compresseur','Sonde. '+S],
['H16','Transformateur de courant (CT)','Carte ext, charge.'],
['H19','Moteur ventilateur intérieur','Moteur, connecteur, carte.'],
['H23','Sonde échangeur intérieur','Sonde. '+S],
['H27','Sonde air extérieur','Sonde. '+S],
['H28','Sonde échangeur extérieur','Sonde. '+S],
['H33','Tension int / ext incompatible','Modèles et alimentation.'],
['H97','Moteur ventilateur extérieur','Moteur, hélice.'],
['H98','Protection haute pression intérieure (chaud)','Filtres, ventilateur int.'],
['H99','Antigel intérieur','Filtres, ventilateur, charge.'],
['F11','Vanne 4 voies','Bobine, sondes.'],
['F91','Cycle frigorifique anormal','Charge, fuite, vannes.'],
['F93','Rotation compresseur anormale','Compresseur, module.'],
['F95','Haute pression en froid','Échangeur ext, ventilateur.'],
['F96','Surchauffe IPM','Ventilation, module.'],
['F97','Surchauffe compresseur','Charge, fuite.'],
['F98','Courant total élevé','Tension, compresseur, encrassement.'],
['F99','Pic de courant continu','Compresseur, module de puissance.']],
'LG':[
['CH01','Sonde air intérieur','Sonde. '+S],
['CH02','Sonde échangeur intérieur','Sonde. '+S],
['CH05','Communication intérieur / extérieur','Ligne de communication. '+COM],
['CH06','Sonde sortie échangeur intérieur','Sonde. '+S],
['CH09','Mémoire EEPROM intérieure','Carte int.'],
['CH10','Moteur ventilateur intérieur','Moteur, connecteur.'],
['CH21','Pic de courant IPM','Compresseur, module.'],
['CH22','Surintensité d\'entrée (CT)','Tension, charge.'],
['CH23','Tension bus continu basse','Alimentation, carte.'],
['CH26','Démarrage compresseur','Compresseur, câbles.'],
['CH27','Circuit PFC','Carte ext.'],
['CH29','Surintensité phase compresseur','Compresseur, module.'],
['CH32','Température de refoulement élevée','Charge, détendeur.'],
['CH34','Haute pression','Échangeur ext, ventilateur.'],
['CH41','Sonde de refoulement','Sonde. '+S],
['CH44','Sonde air extérieur','Sonde. '+S],
['CH45','Sonde échangeur extérieur','Sonde. '+S],
['CH46','Sonde aspiration','Sonde. '+S],
['CH53','Communication (côté extérieur)','Câblage, cartes.'],
['CH61','Échangeur extérieur trop chaud','Échangeur, ventilateur, charge.'],
['CH62','Dissipateur inverter trop chaud','Ventilation, module.'],
['CH67','Ventilateur extérieur bloqué','Hélice, moteur.']],
'Samsung':[
['E101','Communication intérieur / extérieur','Ligne de communication. '+COM],
['E121','Sonde air intérieur','Sonde. '+S],
['E122','Sonde échangeur intérieur','Sonde. '+S],
['E154','Moteur ventilateur intérieur','Moteur, connecteur.'],
['E201','Communication (côté extérieur)','Câblage, adresses.'],
['E221','Sonde air extérieur','Sonde. '+S],
['E237','Sonde échangeur extérieur','Sonde. '+S],
['E251','Sonde de refoulement','Sonde. '+S],
['E416','Température de refoulement élevée','Charge, détendeur.'],
['E458','Ventilateur extérieur','Moteur, hélice.'],
['E461','Démarrage compresseur','Compresseur, module.'],
['E464','Surintensité IPM','Compresseur, module.'],
['E554','Fuite de fluide détectée','Recherche de fuite, charge.']]};

/* ---------- illustrations ---------- */
const SVG_CYCLE=`<svg viewBox="0 0 360 250" role="img" aria-label="Cycle frigorifique d'un split en froid avec l'emplacement des sondes" style="width:100%;max-width:560px;display:block;margin:auto">
<rect x="6" y="18" width="168" height="224" rx="12" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="4 4"/><text x="14" y="34" font-size="11" fill="currentColor" opacity=".7">Unité extérieure</text>
<rect x="208" y="18" width="146" height="132" rx="12" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="4 4"/><text x="216" y="34" font-size="11" fill="currentColor" opacity=".7">Unité intérieure</text>
<path d="M24 58h128M24 66h128M24 74h128M24 82h128" stroke="#d2352a" stroke-width="2.5"/><text x="30" y="98" font-size="10" fill="currentColor">Échangeur ext. (condenseur)</text>
<path d="M226 58h112M226 66h112M226 74h112M226 82h112" stroke="#1f63c9" stroke-width="2.5"/><text x="216" y="98" font-size="10" fill="currentColor">Échangeur int. (évaporateur)</text>
<circle cx="62" cy="190" r="24" fill="#d2352a" fill-opacity=".15" stroke="#d2352a" stroke-width="2"/><text x="40" y="226" font-size="10" fill="currentColor">Compresseur</text>
<rect x="104" y="160" width="26" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="96" y="155" font-size="9" fill="currentColor">V. 4 voies</text>
<path d="M155 112l9 9-9 9-9-9z" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="120" y="142" font-size="9" fill="currentColor">Détendeur</text>
<path d="M78 172 L104 168" stroke="#d2352a" stroke-width="3" fill="none"/>
<path d="M117 160 V70 H152" stroke="#d2352a" stroke-width="3" fill="none"/>
<path d="M152 78 H164 V112" stroke="#e98a2b" stroke-width="2.5" fill="none"/>
<path d="M164 130 V140 H200 V62 H226" stroke="#1f63c9" stroke-width="2" fill="none"/>
<path d="M338 82 H346 V200 H130 V176" stroke="#5d9bf0" stroke-width="3.5" fill="none"/>
<path d="M117 176 V206 H86" stroke="#5d9bf0" stroke-width="3.5" fill="none"/>
<g font-size="9" font-weight="700">
<circle cx="92" cy="170" r="5" fill="#d2352a"/><text x="60" y="160" fill="#d2352a">Td</text>
<circle cx="88" cy="70" r="5" fill="#d2352a"/><text x="80" y="52" fill="#d2352a">Tcond</text>
<circle cx="182" cy="140" r="5" fill="#e98a2b"/><text x="178" y="158" fill="#e98a2b">Tliq</text>
<circle cx="282" cy="70" r="5" fill="#1f63c9"/><text x="274" y="52" fill="#1f63c9">Téch</text>
<circle cx="250" cy="200" r="5" fill="#1f63c9"/><text x="240" y="218" fill="#1f63c9">Tasp</text>
<circle cx="320" cy="122" r="5" fill="currentColor"/><text x="262" y="126" fill="currentColor">Ta reprise</text>
<circle cx="30" cy="132" r="5" fill="currentColor"/><text x="12" y="150" fill="currentColor">Text</text>
<rect x="190" y="194" width="12" height="12" fill="#1f63c9"/><text x="178" y="234" fill="#1f63c9">Prise BP (vanne gaz)</text>
</g></svg>`;
const SVG_OHM=`<svg viewBox="0 0 320 120" role="img" aria-label="Mesure d'une sonde débranchée à l'ohmmètre" style="width:100%;max-width:440px;display:block;margin:auto">
<rect x="10" y="40" width="70" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="2"/><text x="18" y="62" font-size="11" fill="currentColor">Carte</text>
<rect x="86" y="48" width="22" height="18" rx="2" fill="none" stroke="currentColor" stroke-dasharray="3 3"/><text x="74" y="92" font-size="9" fill="currentColor">débranchée</text>
<path d="M120 57 H180 M180 52 v10" stroke="currentColor" stroke-width="2"/><rect x="180" y="50" width="34" height="14" rx="7" fill="#1f63c9" fill-opacity=".2" stroke="#1f63c9"/><text x="182" y="40" font-size="10" fill="currentColor">Sonde NTC</text>
<rect x="236" y="20" width="76" height="86" rx="10" fill="#ffd34d" stroke="currentColor"/><rect x="246" y="30" width="56" height="24" rx="3" fill="#e9f0d8" stroke="currentColor"/><text x="250" y="47" font-size="12" font-weight="700" fill="#10212b">10,0 kΩ</text><text x="252" y="78" font-size="10" fill="#10212b">Ω</text>
<path d="M126 57 C150 100 220 110 250 96" stroke="#d2352a" stroke-width="1.6" fill="none"/><path d="M126 60 C160 112 230 120 290 96" stroke="#10212b" stroke-width="1.6" fill="none"/>
</svg>`;
const SVG_COM=`<svg viewBox="0 0 320 120" role="img" aria-label="Mesure de la ligne de communication au bornier" style="width:100%;max-width:440px;display:block;margin:auto">
<rect x="20" y="30" width="150" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="2"/>
<g font-size="12" font-weight="700" fill="currentColor"><circle cx="50" cy="50" r="10" fill="none" stroke="currentColor"/><text x="46" y="54">L</text><circle cx="95" cy="50" r="10" fill="none" stroke="currentColor"/><text x="91" y="54">N</text><circle cx="140" cy="50" r="10" fill="none" stroke="#1f63c9" stroke-width="2"/><text x="136" y="54" fill="#1f63c9">S</text></g>
<text x="20" y="92" font-size="9" fill="currentColor">Bornier ext. (L N S / 1 2 3 / S1 S2 S3)</text>
<rect x="232" y="16" width="80" height="86" rx="10" fill="#ffd34d" stroke="currentColor"/><rect x="242" y="26" width="60" height="24" rx="3" fill="#e9f0d8" stroke="currentColor"/><text x="246" y="43" font-size="11" font-weight="700" fill="#10212b">0↔30 V</text><text x="246" y="74" font-size="10" fill="#10212b">V continu</text>
<path d="M95 60 C120 110 220 112 250 96" stroke="#10212b" stroke-width="1.6" fill="none"/><path d="M140 60 C170 100 240 108 290 96" stroke="#d2352a" stroke-width="1.6" fill="none"/>
</svg>`;

/* ---------- guide des pannes ---------- */
const PANNES=[
['L\'unité ne s\'allume pas',null,['Disjoncteur et différentiel enclenchés.','Tension L-N à l\'arrivée : 230 V (entre 207 et 253 V).','Fusible de la carte intérieure (souvent 3,15 A) et alimentation de la carte.','Télécommande : piles, récepteur infrarouge (tester avec l\'appareil photo du téléphone), interrupteur de secours sur l\'unité.','Multi-split / gainable : vérifier aussi l\'alimentation du groupe extérieur.']],
['Erreur de communication / le groupe extérieur ne démarre pas',SVG_COM,['Couper l\'alimentation, contrôler le câblage int/ext : même ordre des bornes des deux côtés, serrage, aucun raccord ni domino.','Câble adapté (en général 4G1,5 mm²) et éloigné des câbles de puissance.','Sous tension, mesurer en continu entre N (ou 2) et S (ou 3) : la tension doit VARIER en permanence. Fixe ou à 0 V = pas de dialogue (carte ou câble).','Vérifier la tension secteur au groupe extérieur, ses fusibles et ses LED de diagnostic.','Combinaison d\'unités compatible et réglages de la carte (adresses en multi).']],
['Ne refroidit pas ou ne chauffe pas assez',SVG_CYCLE,['Mode et consigne corrects, filtres propres, échangeurs propres des deux côtés.','Ventilateurs intérieur et extérieur à la bonne vitesse.','Écart de température de l\'air entrée / sortie : environ 8 à 14 K en froid, 15 à 25 K en chaud.','Vannes 3 voies grandes ouvertes, liaisons ni écrasées ni pliées.','Pressions et surchauffe / sous-refroidissement : voir l\'onglet P/T. Surchauffe haute et BP basse = manque de fluide ou restriction.','Longueur de liaisons au-delà de la précharge : complément de charge fait ?']],
['Manque de fluide / recherche de fuite',null,['Indices : BP basse, surchauffe élevée, refoulement chaud, givre partiel sur l\'échangeur ou au détendeur, défaut U0 / U2 / F91 selon la marque.','Contrôler d\'abord les raccords flare, les vannes 3 voies (chapeaux et tiges), les brasures, les échangeurs.','Détecteur électronique puis bulles ; en cas de doute, vider et mettre sous azote à la pression d\'épreuve du fabricant (souvent 38 à 41,5 bar pour R32 / R410A).','Après réparation : tirage au vide sous 500 microns (0,67 mbar), puis tenue au vide : si ça remonte vite, fuite ou humidité.','Charge à la balance selon la plaque ; R410A et autres mélanges chargés en phase liquide.']],
['Coupure haute pression / surchauffe',null,['En froid : échangeur extérieur encrassé, ventilateur extérieur lent ou à l\'arrêt, air chaud qui recircule, groupe en plein soleil confiné.','En chaud : filtre ou échangeur intérieur encrassé, ventilateur intérieur.','Surcharge en fluide ou incondensables (air dans le circuit) : HP élevée avec sous-refroidissement élevé.','Vanne de service partiellement fermée.']],
['L\'unité intérieure givre',null,['Filtres et échangeur intérieur encrassés, ventilateur intérieur trop lent.','Manque de fluide (givre partiel à l\'entrée de l\'échangeur).','Sonde échangeur intérieur hors tolérance : mesurer la sonde.','Fonctionnement en froid avec un air extérieur très froid.']],
['Fuite d\'eau à l\'unité intérieure',null,['Unité de niveau, pente de l\'évacuation, évacuation pas écrasée ni remontante.','Bac et tuyau d\'évacuation bouchés : nettoyer.','Pompe de relevage : alimentation, flotteur, clapet, aspiration bouchée.','Isolant des liaisons frigorifiques jusque dans l\'unité (condensation sur les flares).']],
['Le compresseur ne démarre pas ou disjoncte',null,['Tension d\'alimentation au groupe, à vide et pendant la tentative de démarrage.','Compresseur inverter : débrancher U-V-W du module ; les trois résistances U-V, V-W, U-W doivent être faibles (environ 0,5 à 3 Ω) et égales entre elles.','Isolement de chaque borne à la masse au mégohmmètre 500 V : au moins 2 MΩ ; en dessous de 1 MΩ = défaut (sauf compresseur froid noyé d\'huile, à réchauffer).','Compresseur non inverter : condensateur à la valeur de la plaque (±10 %), protection thermique, relais.','Module de puissance (IPM) : défauts L5, U6, 65, F99… selon la marque.','Pressions équilibrées avant le redémarrage (attendre 3 minutes).']],
['Le ventilateur ne tourne pas',null,['Rien ne bloque l\'hélice ou la turbine ; roulements libres à la main.','Moteur AC : condensateur, enroulements, alimentation 230 V.','Moteur DC (3 à 5 fils) : environ 310 V continu, 15 V, signal de vitesse ; retour de rotation vers la carte. Moteur ou carte : tester avec une carte ou un moteur connus bons si possible.']],
['La vanne 4 voies ne bascule pas (pas de chaud)',null,['Bobine : 230 V présents en mode chaud ? Résistance de la bobine environ 1 à 2 kΩ.','Différence de pression suffisante pour basculer : relancer après 3 minutes.','Tiroir collé : tapoter légèrement la vanne pendant l\'inversion.','Sondes échangeurs (défaut EA, 08, F11…).']],
['Détendeur électronique',null,['Au démarrage, la bobine fait des clics (initialisation) : c\'est normal.','Bobine 12 V : environ 40 à 50 Ω entre le commun et chaque phase (selon fabricant).','Détendeur bloqué fermé : BP très basse et surchauffe très élevée ; bloqué ouvert : BP haute, surchauffe nulle, retour liquide.']]];

/* ---------- valeurs de référence ---------- */
const REF=[['Tension secteur monophasé','230 V (de 207 à 253 V)'],['Sondes air / échangeur (NTC)','5, 10, 15 ou 20 kΩ à 25 °C selon la marque'],['Sonde de refoulement (NTC)','souvent 50 à 200 kΩ à 25 °C'],['Bobine détendeur électronique','environ 40 à 50 Ω par phase'],['Bobine vanne 4 voies 230 V','environ 1 à 2 kΩ'],['Enroulements compresseur inverter','environ 0,5 à 3 Ω, égaux entre phases'],['Isolement compresseur','au moins 2 MΩ (mégohmmètre 500 V)'],['Ligne de communication','tension continue qui varie en permanence'],['Écart d\'air en froid / en chaud','8 à 14 K / 15 à 25 K'],['Surchauffe (détendeur électronique)','environ 4 à 8 K'],['Sous-refroidissement','environ 3 à 7 K'],['Tirage au vide','sous 500 microns (0,67 mbar)']];

/* ---------- pression / température (bar absolus, rosée, valeurs arrondies) ---------- */
const PT={'R32':[[-30,2.73],[-20,4.05],[-10,5.82],[0,8.13],[10,11.07],[20,14.75],[30,19.28],[40,24.78],[50,31.41],[60,39.3]],
'R410A':[[-30,2.70],[-20,3.99],[-10,5.73],[0,7.99],[10,10.85],[20,14.43],[30,18.85],[40,24.2],[50,30.6],[60,38.3]],
'R134a':[[-30,0.84],[-20,1.33],[-10,2.01],[0,2.93],[10,4.15],[20,5.72],[30,7.70],[40,10.17],[50,13.18],[60,16.82]]};
const ATM=1.013;
const pAt=(fl,T)=>{const t=PT[fl];if(T<=t[0][0])return t[0][1];for(let k=1;k<t.length;k++){const [t1,p1]=t[k-1],[t2,p2]=t[k];if(T<=t2){const a=(T-t1)/(t2-t1);return Math.exp(Math.log(p1)+a*(Math.log(p2)-Math.log(p1)))}}return t[t.length-1][1]};
const tAt=(fl,pAbs)=>{const t=PT[fl];if(pAbs<=t[0][1])return t[0][0];for(let k=1;k<t.length;k++){const [t1,p1]=t[k-1],[t2,p2]=t[k];if(pAbs<=p2){const a=(Math.log(pAbs)-Math.log(p1))/(Math.log(p2)-Math.log(p1));return t1+a*(t2-t1)}}return t[t.length-1][0]};
const fr=(n,d=1)=>Number(n).toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:NaN};

/* ---------- rendu ---------- */
const root=$('#v-hotlines');if(!root)return;
const head=document.createElement('div');
head.innerHTML=`<style>
.chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px}.chips button{flex:none;min-height:44px;padding:0 16px;border-radius:22px;border:1.5px solid var(--line);background:var(--card);font-weight:600;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--bp);border-color:var(--bp);color:#fff}
.cd{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:8px}.cd b{font:700 22px "Barlow Condensed",sans-serif;color:var(--hp);margin-right:8px}.cd p{margin:4px 0 0;color:var(--mute);font-size:15px}
.pn{background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:8px}.pn summary{padding:14px;font-weight:700;cursor:pointer;font-size:17px}.pn ol{margin:0;padding:0 16px 14px 34px}.pn li{margin-bottom:6px}.pn .ill{padding:0 12px 10px}
.warn{background:light-dark(#fff6e0,#2c2410);border:1px solid light-dark(#f0d28a,#5a4a1c);border-radius:10px;padding:10px 12px;font-size:14px;margin-bottom:12px}
.res{font:700 34px/1.1 "Barlow Condensed",sans-serif;color:var(--bp)}
</style>
<div class="sec" style="margin-top:0"><h2>Dépannage</h2></div>
<div class="chips" role="group" aria-label="Rubriques">${[['codes','Codes défaut'],['pannes','Pannes'],['sondes','Sondes et valeurs'],['pt','Pression / temp.'],['hot','Hotlines']].map(([k,l],n)=>`<button type="button" data-dp="${k}" aria-pressed="${n===0}">${l}</button>`).join('')}</div>
<div class="dp" id="dp-codes">
<div class="warn">Codes les plus courants, à confirmer avec la notice de service du modèle : un même code peut changer de sens selon la gamme.</div>
<div class="g2 f"><select id="cd-m" aria-label="Marque">${Object.keys(CODES).map(m=>`<option>${esc(m)}</option>`).join('')}</select><input id="cd-q" type="search" placeholder="Code ou mot (ex. U4, sonde)" aria-label="Chercher un code"></div>
<div id="cd-l"></div></div>
<div class="dp" id="dp-pannes" hidden><p class="mute" style="margin-top:0">Touche une panne pour voir les contrôles, dans l'ordre.</p>${PANNES.map(([t,ill,st])=>`<details class="pn"><summary>${esc(t)}</summary>${ill?`<div class="ill">${ill}</div>`:''}<ol>${st.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></details>`).join('')}</div>
<div class="dp" id="dp-sondes" hidden>
<div class="card"><h3 style="font-size:20px;margin-bottom:8px">Tester une sonde</h3>${SVG_OHM}
<p class="mute">Sonde débranchée de la carte, ohmmètre sur les deux fils. Une sonde NTC baisse en résistance quand elle chauffe. Mesurer aussi la température réelle au thermomètre à côté de la sonde.</p>
<div class="g3"><div class="f"><label for="nt-r">Valeur à 25 °C</label><select id="nt-r">${[5,10,15,20,50,100,200].map(r=>`<option value="${r}"${r===10?' selected':''}>${r} kΩ</option>`).join('')}</select></div>
<div class="f"><label for="nt-b">Coefficient B</label><select id="nt-b">${[3435,3450,3950,3977,4050].map(b=>`<option${b===3950?' selected':''}>${b}</option>`).join('')}</select></div>
<div class="f"><label for="nt-m">Mesure (kΩ)</label><input id="nt-m" inputmode="decimal" placeholder="ex. 12,4"></div></div>
<p>Température correspondante : <span class="res" id="nt-o">—</span></p>
<div class="scroll"><table id="nt-t"></table></div>
<p class="mute">Valeurs calculées pour une NTC type. La table exacte (valeur à 25 °C et coefficient B) est dans le manuel de service de la marque.</p></div>
<div class="card"><h3 style="font-size:20px;margin-bottom:8px">Valeurs de référence</h3><table class="stack"><thead><tr><th>Contrôle</th><th>Valeur habituelle</th></tr></thead><tbody>${REF.map(([a,b])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
<p class="mute">Ordres de grandeur courants ; le manuel de service du modèle fait foi.</p></div></div>
<div class="dp" id="dp-pt" hidden>
<div class="card"><h3 style="font-size:20px;margin-bottom:8px">Surchauffe et sous-refroidissement</h3>
<div class="f"><label for="pt-f">Fluide</label><select id="pt-f">${Object.keys(PT).map(f=>`<option>${f}</option>`).join('')}</select></div>
<div class="g2"><div class="f"><label for="pt-bp">BP lue (bar relatif)</label><input id="pt-bp" inputmode="decimal"></div><div class="f"><label for="pt-ta">T° tuyau aspiration (°C)</label><input id="pt-ta" inputmode="decimal"></div>
<div class="f"><label for="pt-hp">HP lue (bar relatif)</label><input id="pt-hp" inputmode="decimal"></div><div class="f"><label for="pt-tl">T° tuyau liquide (°C)</label><input id="pt-tl" inputmode="decimal"></div></div>
<div class="g2"><div><span class="mute">Surchauffe</span><div class="res" id="pt-sh">—</div><small class="mute" id="pt-sh2"></small></div><div><span class="mute">Sous-refroidissement</span><div class="res" id="pt-sc">—</div><small class="mute" id="pt-sc2"></small></div></div></div>
<div class="card"><h3 style="font-size:20px;margin-bottom:8px">Table pression / température</h3><div class="scroll"><table id="pt-t"></table></div>
<p class="mute">Pression de saturation arrondie, en bar relatif (lecture manomètre) et absolu. Valeurs indicatives à 0,1 à 0,2 bar près.</p></div></div>`;
const hot=document.createElement('div');hot.className='dp';hot.id='dp-hot';hot.hidden=true;
while(root.firstChild)hot.appendChild(root.firstChild);
const h2=hot.querySelector('.sec');if(h2)h2.remove();
root.appendChild(head);root.appendChild(hot);

$$('[data-dp]').forEach(b=>b.addEventListener('click',()=>{$$('[data-dp]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$$('#v-hotlines .dp').forEach(p=>p.hidden=p.id!=='dp-'+b.dataset.dp)}));

const drawCodes=()=>{const m=$('#cd-m').value,q=$('#cd-q').value.trim().toLowerCase();const l=(CODES[m]||[]).filter(c=>!q||c.join(' ').toLowerCase().includes(q));
  $('#cd-l').innerHTML=l.length?l.map(([c,d,a])=>`<div class="cd"><b>${esc(c)}</b>${esc(d)}<p>${esc(a)}</p></div>`).join(''):'<div class="empty">Aucun code trouvé pour cette recherche.</div>'};
$('#cd-m').addEventListener('change',drawCodes);$('#cd-q').addEventListener('input',drawCodes);drawCodes();

const ntR=(r25,B,T)=>r25*Math.exp(B*(1/(T+273.15)-1/298.15));
const drawNtc=()=>{const r=+$('#nt-r').value,B=+$('#nt-b').value,m=num($('#nt-m').value);
  $('#nt-o').textContent=isFinite(m)&&m>0?fr(1/(Math.log(m/r)/B+1/298.15)-273.15)+' °C':'—';
  const Ts=[-20,-10,0,5,10,15,20,25,30,35,40,50,60,70,80,90,100];
  $('#nt-t').innerHTML=`<thead><tr><th>°C</th>${Ts.map(t=>`<th class="n">${t}</th>`).join('')}</tr></thead><tbody><tr><td>kΩ</td>${Ts.map(t=>{const v=ntR(r,B,t);return `<td class="n">${fr(v,v<10?2:1)}</td>`}).join('')}</tr></tbody>`};
['nt-r','nt-b'].forEach(id=>$('#'+id).addEventListener('change',drawNtc));$('#nt-m').addEventListener('input',drawNtc);drawNtc();

const drawPt=()=>{const f=$('#pt-f').value,Ts=[];for(let t=-30;t<=60;t+=5)Ts.push(t);
  $('#pt-t').innerHTML=`<thead><tr><th class="n">°C</th><th class="n">bar relatif</th><th class="n">bar absolu</th></tr></thead><tbody>${Ts.map(t=>{const p=pAt(f,t);return `<tr><td class="n">${t}</td><td class="n"><b>${fr(p-ATM)}</b></td><td class="n">${fr(p)}</td></tr>`}).join('')}</tbody>`;
  const bp=num($('#pt-bp').value),ta=num($('#pt-ta').value),hp=num($('#pt-hp').value),tl=num($('#pt-tl').value);
  if(isFinite(bp)&&isFinite(ta)){const ts=tAt(f,bp+ATM),sh=ta-ts;$('#pt-sh').textContent=fr(sh)+' K';$('#pt-sh2').textContent='Évaporation à '+fr(ts)+' °C — '+(sh<3?'faible : risque de retour liquide':sh>10?'élevée : manque de fluide ou restriction':'normale')}else{$('#pt-sh').textContent='—';$('#pt-sh2').textContent=''}
  if(isFinite(hp)&&isFinite(tl)){const tc=tAt(f,hp+ATM),sc=tc-tl;$('#pt-sc').textContent=fr(sc)+' K';$('#pt-sc2').textContent='Condensation à '+fr(tc)+' °C — '+(sc<2?'faible : manque de fluide':sc>10?'élevé : surcharge ou restriction':'normal')}else{$('#pt-sc').textContent='—';$('#pt-sc2').textContent=''}};
['pt-f'].forEach(id=>$('#'+id).addEventListener('change',drawPt));['pt-bp','pt-ta','pt-hp','pt-tl'].forEach(id=>$('#'+id).addEventListener('input',drawPt));drawPt();
})();
