/* jeu.js — l'orchestre : entrées, machine à états, modes, rotation du décor
   et boucle de rendu. C'est le seul fichier qui touche à l'état de la partie. */

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const hoteMenu = document.getElementById('ecran');
const estampe = document.getElementById('estampe');

/* ─────────────────────────  entrées  ───────────────────────── */

const touches = {}, pressees = new Set();
const bloquees = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

/* gauche, droite, saut, garde, poing, pied, gauche bis, puis les deux touches
   de spécial. Ces deux dernières n'existent qu'au pouce : elles n'ont pas de
   équivalent clavier, où l'accord garde+coup se fait sans peine. */
const MAP_J1 = ['KeyQ', 'KeyD', 'KeyZ', 'KeyS', 'KeyF', 'KeyG', 'KeyA', 'Spe1A', 'Spe2A'];
const MAP_J2 = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL', 'ArrowLeft', 'Spe1B', 'Spe2B'];

/* Une touche 必 tient lieu d'accord : elle pose la garde et le coup dans la
   même image, ce que le moteur lit exactement comme garde+poing au clavier. La
   garde reste ensuite tenue tant que le doigt reste posé — ce qui est juste,
   puisque le doigt est bien posé. */
function entree(cfg){
  const spe1 = touches[cfg[7]], spe2 = touches[cfg[8]];
  return {
    gauche: touches[cfg[0]] || touches[cfg[6]],
    droite: touches[cfg[1]],
    saut:   touches[cfg[2]],
    garde:  touches[cfg[3]] || spe1 || spe2,
    poing:  pressees.has(cfg[4]) || pressees.has(cfg[7]),
    pied:   pressees.has(cfg[5]) || pressees.has(cfg[8])
  };
}
const REPOS = { gauche:false, droite:false, saut:false, garde:false, poing:false, pied:false };

addEventListener('keydown', e => {
  if (phase !== 'menu' && bloquees.has(e.code)) e.preventDefault();
  if (!touches[e.code]) pressees.add(e.code);
  touches[e.code] = true;
  if (e.code === 'Enter' && phase === 'fin') rejouer();
  if (e.code === 'Escape' && phase !== 'menu') ouvrirMenu();
});
addEventListener('keyup', e => { touches[e.code] = false; });

/* 指 — les manettes au pouce.

   On suit les doigts par identifiant de pointeur, et non par survol : à deux
   pouces, le survol d'un doigt relâchait la touche tenue par l'autre. La
   capture assure qu'on reçoit toujours le relâchement, même si le pouce a
   glissé hors de la touche entre-temps — sans quoi le combattant restait à
   courir tout seul. */
const doigts = new Map();

function presserTouche(k){ if (!touches[k]) pressees.add(k); touches[k] = true; }

function relacherManettes(){
  doigts.forEach(k => { touches[k] = false; });
  doigts.clear();
}

document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (_){}
    doigts.set(e.pointerId, k);
    presserTouche(k);
  });
  const lever = e => {
    if (doigts.get(e.pointerId) !== k) return;
    doigts.delete(e.pointerId);
    touches[k] = false;
  };
  b.addEventListener('pointerup', lever);
  b.addEventListener('pointercancel', lever);
});

/* Filet : si un relâchement se perd — capture refusée, doigt sorti de la page,
   onglet masqué — la touche resterait enfoncée et le combattant courrait seul.
   On écoute donc aussi la fenêtre, qui voit tout. */
addEventListener('pointerup', e => {
  const k = doigts.get(e.pointerId);
  if (k === undefined) return;
  doigts.delete(e.pointerId);
  touches[k] = false;
});
addEventListener('pointercancel', e => {
  const k = doigts.get(e.pointerId);
  if (k === undefined) return;
  doigts.delete(e.pointerId);
  touches[k] = false;
});
addEventListener('visibilitychange', () => { if (document.hidden) relacherManettes(); });

/* ─────────────────────────  état  ───────────────────────── */

const j1 = new Combattant(PERSONNAGES[0]);
const j2 = new Combattant(PERSONNAGES[1]);

let config = null, mode = MODES[0];
let phase = 'menu', pt = 100, round = 1, chrono = 0;
let gel = 0, secousse = 0, vainqueur = null, dernierGagnant = null;
let ordreSurvie = [], vague = 0;
let signatureT = 0;

const fond = new Fond(0);
/* ─────────────────────────  cycle d'une partie  ───────────────────────── */

const melanger = t => t.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

function demarrer(cfg){
  config = cfg;
  mode = parModeId(cfg.mode);
  j1.enfiler(parId(cfg.p1));

  if (mode.id === 'survie'){
    // le joueur ne s'affronte pas lui-même : on le retire du rouleau
    ordreSurvie = melanger(PERSONNAGES.filter(p => p.id !== cfg.p1).map(p => p.id));
    vague = 0;
    j2.enfiler(parId(ordreSurvie[0]));
  } else {
    ordreSurvie = [];
    j2.enfiler(parId(cfg.p2));
  }

  j1.manches = 0; j2.manches = 0;
  round = 1; vainqueur = null; dernierGagnant = null;
  changerDecor((Math.random() * SCENES.length) | 0);
  nouvelleManche();
  fermerMenu();
}

function rejouer(){ if (config) demarrer(config); }

function nouvelleManche(pvJ1){
  j1.reset(300, 1, pvJ1);
  j2.reset(660, -1);
  chrono = mode.chrono * 60;
  phase = 'pret'; pt = 100; secousse = 0; gel = 0;
  effetsVider();
}

function changerDecor(idx){
  fond.allerA(idx === undefined ? (fond.idx + 1) % SCENES.length : idx);
  signatureT = 200;
}

function finManche(gagnant){
  if (phase !== 'combat') return;
  phase = 'ko'; pt = 130; dernierGagnant = gagnant;
  if (!gagnant || mode.manchesPourGagner === 0) return;

  if (mode.id === 'survie'){
    if (gagnant === j2) vainqueur = j2;
    else if (vague >= ordreSurvie.length - 1) vainqueur = j1;
    return;
  }
  gagnant.manches++;
  if (gagnant.manches >= mode.manchesPourGagner) vainqueur = gagnant;
}

/* Ce qui suit un K.O. : manche suivante, adversaire suivant, ou fin. */
function apresKo(){
  if (vainqueur){ phase = 'fin'; return; }
  changerDecor();
  if (mode.id === 'survie' && dernierGagnant === j1){
    vague++;
    j2.enfiler(parId(ordreSurvie[vague]));
    nouvelleManche(Math.min(j1.vigueur, j1.pv + j1.vigueur / 3));
    return;
  }
  round++;
  nouvelleManche();
}

/* ─────────────────────────  boucle  ───────────────────────── */

function boucle(){
  requestAnimationFrame(boucle);

  if (phase === 'menu'){ return; }
  if (gel > 0){ gel--; dessiner(); return; }

  if (phase === 'pret'){
    if (--pt <= 0) phase = 'combat';
  } else if (phase === 'combat'){
    const i1 = entree(MAP_J1);
    const i2 = config.adversaire === 'duo'
      ? entree(MAP_J2)
      : cerveau(j2, j1, config.niveau);
    maj(j1, i1, j2);
    maj(j2, i2, j1);
    separer(j1, j2);
    encaisser(frappe(j1, j2), j2);
    encaisser(frappe(j2, j1), j1);

    if (mode.id === 'entrainement'){          // 稽古 : la vigueur remonte seule
      j1.pv = Math.min(j1.vigueur, j1.pv + .09);
      j2.pv = Math.min(j2.vigueur, j2.pv + .09);
    }
    if (chrono > 0 && --chrono <= 0){
      if (j1.part === j2.part) finManche(null);
      else finManche(j1.part > j2.part ? j1 : j2);
    }
  } else if (phase === 'ko'){
    maj(j1, REPOS, j2); maj(j2, REPOS, j1);
    if (--pt <= 0) apresKo();
  }

  pressees.clear();
  if (secousse > 0) secousse *= 0.86;
  if (signatureT > 0) signatureT--;
  dessiner();
}

function encaisser(coup, cible){
  if (!coup) return;
  gel = coup.gel;
  secousse = coup.secousse;
  impact(coup);                        // giclée, rais et étoile : voir effets.js
  if (coup.ko) finManche(cible === j1 ? j2 : j1);
}

/* ─────────────────────────  rendu  ───────────────────────── */

/* L'estampe se pose en trois passes : les plans du fond, le plan d'action
   (combattants et éclats, qui prennent la secousse pleine), puis l'avant-plan
   et le voile. Chaque plan de décor applique lui-même sa dérive et sa part de
   secousse — c'est là que naît la profondeur. Le HUD, dessiné hors de toute
   translation, reste immobile. */
function dessiner(){
  const sx = (Math.random() - .5) * secousse * 2, sy = (Math.random() - .5) * secousse * 2;

  // L'arrêt sur image fige tout — y compris le sillage, qu'on veut justement
  // pouvoir regarder pendant qu'il dure.
  if (gel <= 0){
    fond.maj(); effetsMaj(); regardMaj(j1, j2);
    sillageMaj(j1); sillageMaj(j2);
  }

  fond.dessin(ctx, sx, sy, false);

  ctx.save();
  ctx.translate(sx, sy);
  const ordre = j1.y <= j2.y ? [j1, j2] : [j2, j1];
  ordre.forEach(f => sillageDessin(ctx, f));      // le sillage passe derrière
  ordre.forEach(f => dessinerCombattant(ctx, f));
  effetsDessin(ctx);                              // l'encre de l'impact devant
  ctx.restore();

  fond.dessin(ctx, sx, sy, true);

  ctx.save();                                 // ce qui tombe passe devant tout
  ctx.translate(sx * 1.3, sy * 1.3);
  fond.ciel.dessin(ctx);
  ctx.restore();

  grainPapier(ctx);                           // le papier, lui, ne bouge pas
  hud();
}

function hud(){
  const pastilles = mode.id === 'duel' ? mode.manchesPourGagner : 0;
  jauge(ctx, 38, 34, j1, false, pastilles);
  jauge(ctx, W - 38, 34, j2, true, pastilles);

  sceauChrono(ctx, mode.chrono > 0 ? Math.max(0, Math.ceil(chrono / 60)) : '稽');

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(233,220,194,.62)';
  ctx.font = '400 13px ' + MINCHO;
  ctx.fillText(sousTitre(), W/2, 92);
  ctx.textAlign = 'left';

  const a = annonce();
  if (a) grandTexte(ctx, a[0], a[1], a[2]);

  signatureDecor(ctx, fond.scene, Math.min(1, signatureT / 40));
}

function sousTitre(){
  if (mode.id === 'survie') return '第' + chiffre(vague + 1) + '戦 / ' + chiffre(ordreSurvie.length);
  if (mode.id === 'entrainement') return '稽古';
  return '第' + chiffre(round) + '番';
}

function annonce(){
  if (phase === 'pret'){
    if (pt > 40){
      if (mode.id === 'survie') return ['対', 'Adversaire ' + chiffre(vague + 1) + ' · ' + j2.nom];
      if (mode.id === 'entrainement') return ['稽古', 'Entraînement libre'];
      return ['構え', 'Manche ' + round];
    }
    return ['勝負', 'Combat !'];
  }
  if (phase === 'ko' && !vainqueur) return ['一本', 'K.O.'];
  if (phase === 'fin'){
    const invite = 'Entrée pour rejouer · Échap pour le menu';
    if (mode.id === 'survie'){
      return vainqueur === j1
        ? ['完', 'Le rouleau est achevé', invite]
        : ['終', j2.nom + ' t\'arrête au ' + chiffre(vague + 1) + 'e combat', invite];
    }
    return ['勝', vainqueur.nom + ' l\'emporte', invite];
  }
  return null;
}

/* ─────────────────────────  navigation  ───────────────────────── */

/* Le menu et le combat occupent le même cadre : on bascule l'un pour l'autre,
   manettes tactiles comprises. */
function afficher(enMenu){
  phase = enMenu ? 'menu' : phase;
  estampe.classList.toggle('en-menu', enMenu);
  document.body.classList.toggle('en-combat', !enMenu);   // au pouce : plein écran
  hoteMenu.hidden = !enMenu;
  cv.hidden = enMenu;
  document.getElementById('barre').hidden = enMenu;
  document.getElementById('pad').hidden = enMenu;
  relacherManettes();        // un doigt posé pendant la bascule resterait collé
}

function ouvrirMenu(){
  afficher(true);
  hoteMenu.querySelector('#commencer').focus({ preventScroll:true });
}

function fermerMenu(){ afficher(false); }

const menu = new Menu(hoteMenu, demarrer);
document.getElementById('rejouer').addEventListener('click', rejouer);
document.getElementById('auMenu').addEventListener('click', ouvrirMenu);

ouvrirMenu();
boucle();
