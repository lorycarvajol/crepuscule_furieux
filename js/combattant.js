/* combattant.js — l'état d'un combattant, sa physique, et son dessin.
   Les statistiques viennent de la fiche choisie dans PERSONNAGES : elles
   pilotent la vitesse, les dégâts, la vigueur, le saut, la garde, la portée
   et le temps de récupération. */

class Combattant {
  constructor(fiche){
    this.enfiler(fiche);
    Object.assign(this, {
      x:0, y:SOL, vx:0, vy:0, face:1, st:'idle', t:0, atk:null,
      touches:0, dernierT:-99, recharge:[0, 0], armure:0, invul:0,
      stun:0, anim:0, manches:0, air:false, flash:0, plan:'wait', pt:0, feu:false
    });
    this.pv = this.vigueur;
  }

  /* Change de personnage sans changer d'objet : le jeu garde ses références. */
  enfiler(fiche){
    this.fiche = fiche;
    this.id = fiche.id; this.nom = fiche.nom; this.mon = fiche.mon;
    this.teinte = fiche.teinte; this.ombre = fiche.ombre; this.ruban = fiche.ruban;
    this.vitesse = fiche.vitesse; this.force = fiche.force; this.vigueur = fiche.vigueur;
    this.saut = fiche.saut; this.parade = fiche.parade;
    this.allonge = fiche.allonge; this.hate = fiche.hate;
    this.speciaux = speciauxDe(fiche.id);
  }

  reset(x, face, pv){
    this.x = x; this.face = face; this.pv = pv === undefined ? this.vigueur : pv;
    this.vx = 0; this.vy = 0; this.y = SOL;
    this.st = 'idle'; this.t = 0; this.atk = null; this.stun = 0;
    this.touches = 0; this.dernierT = -99; this.armure = 0; this.invul = 0;
    this.recharge = this.speciaux.map(() => 0);
    this.air = false; this.flash = 0; this.plan = 'wait'; this.pt = 0;
  }

  get haut(){ return this.st === 'block' ? 74 : 94; }
  get part(){ return this.pv / this.vigueur; }

  /* Durée totale d'un coup pour ce combattant : seule la récupération varie. */
  duree(a){ return a.startup + a.active + Math.round(a.recover * this.hate); }

  /* Le spécial `i` s'il est rechargé, sinon null. */
  special(i){
    const s = this.speciaux[i];
    return s && this.recharge[i] <= 0 ? s : null;
  }

  /* 0 pendant la recharge, 1 quand le coup est de nouveau disponible : c'est
     ce que lit la petite jauge du HUD. */
  pret(i){
    const s = this.speciaux[i];
    if (!s) return 0;
    return 1 - Math.max(0, this.recharge[i]) / s.recharge;
  }
}

function maj(f, inp, foe){
  f.anim++;
  if (f.flash > 0) f.flash--;
  for (let i = 0; i < f.recharge.length; i++) if (f.recharge[i] > 0) f.recharge[i]--;
  f.armure = 0; f.invul = 0;      // reposés chaque image, l'attaque les relève

  if (f.st === 'ko'){
    f.vy += G; f.y += f.vy;
    if (f.y > SOL){ f.y = SOL; f.vy = 0; }
    f.x += f.vx; f.vx *= 0.88;
    return;
  }

  if (!f.air && f.st !== 'attaque' && f.stun <= 0) f.face = foe.x >= f.x ? 1 : -1;

  if (f.stun > 0){
    f.stun--; f.st = 'touche';
    f.vx *= 0.86; f.x += f.vx; f.vy += G; f.y += f.vy;
    if (f.y >= SOL){ f.y = SOL; f.vy = 0; f.air = false; }
    if (f.stun === 0) f.st = 'idle';
    return;
  }

  if (f.st === 'attaque'){
    const A = f.atk;
    f.t++;
    if (f.t <= A.startup){                 // 溜め — l'armement, et ce qu'il protège
      if (A.armure) f.armure = A.absorbe;
      if (A.esquive) f.invul = 1;
    }
    f.vx *= 0.8; f.x += f.vx;
    f.vy += G; f.y += f.vy;
    if (f.y >= SOL){ f.y = SOL; f.vy = 0; f.air = false; }
    if (f.t >= f.duree(A)){ f.st = 'idle'; f.atk = null; f.t = 0; f.touches = 0; }
    f.x = Math.max(48, Math.min(W - 48, f.x));
    return;
  }

  if (inp.poing || inp.pied){
    // 必殺 — garde tenue + un bouton de frappe, les pieds au sol
    const i = inp.pied ? 1 : 0;
    const spe = inp.garde && !f.air ? f.special(i) : null;
    const A = spe || ATK[inp.pied ? 'pied' : 'poing'];
    if (spe) f.recharge[i] = spe.recharge;
    f.st = 'attaque'; f.atk = A; f.t = 0; f.touches = 0; f.dernierT = -99;
    f.vx = f.air ? f.vx : f.face * (A.elan === undefined ? 1.4 : A.elan);
    if (A.bond && !f.air){ f.vy = -A.bond; f.air = true; }
  } else if (inp.garde && !f.air){
    f.st = 'block'; f.vx = 0;
  } else {
    f.vx = 0;
    if (inp.gauche) f.vx = -f.vitesse;
    if (inp.droite) f.vx = f.vitesse;
    if (inp.saut && !f.air){ f.vy = -f.saut; f.air = true; }
    f.st = f.air ? 'saut' : (f.vx !== 0 ? 'marche' : 'idle');
  }

  f.x += f.vx;
  f.vy += G; f.y += f.vy;
  if (f.y >= SOL){ f.y = SOL; f.vy = 0; f.air = false; }
  f.x = Math.max(48, Math.min(W - 48, f.x));
}

function separer(a, b){
  const d = b.x - a.x, min = 46;
  if (Math.abs(d) < min && Math.abs(a.y - b.y) < 70){
    const p = (min - Math.abs(d)) / 2 * (d >= 0 ? 1 : -1);
    a.x -= p; b.x += p;
    a.x = Math.max(48, Math.min(W - 48, a.x));
    b.x = Math.max(48, Math.min(W - 48, b.x));
  }
}

/* Teste et applique la frappe de `a` sur `d`. Renvoie null si rien ne touche,
   sinon un compte rendu que le jeu traduit en arrêt sur image, en secousse et
   en éclats d'encre — la logique de combat ne pilote pas les effets. */
function frappe(a, d){
  if (a.st !== 'attaque' || d.st === 'ko') return null;
  const A = a.atk;
  if (a.t < A.startup || a.t >= A.startup + A.active) return null;

  // 連打 — un coup ordinaire ne touche qu'une fois ; un spécial à plusieurs
  // temps rouvre sa boîte tous les `cadence` images, jusqu'à `coups`.
  const coups = A.coups || 1;
  if (a.touches >= coups) return null;
  if (a.touches > 0 && a.t - a.dernierT < (A.cadence || 1e9)) return null;

  const porte = A.porte * a.allonge;
  const x1 = a.x + (a.face > 0 ? 18 : -18 - porte), x2 = x1 + porte;
  const y1 = a.y + A.haut - A.ep/2, y2 = y1 + A.ep;
  const hx1 = d.x - 22, hx2 = d.x + 22, hy1 = d.y - d.haut, hy2 = d.y;
  if (x2 < hx1 || x1 > hx2 || y2 < hy1 || y1 > hy2) return null;

  if (d.invul > 0) return null;          // 蓮歩 — le coup traverse sans rien trouver

  a.touches++; a.dernierT = a.t;
  const pare = d.st === 'block' && ((d.x > a.x && d.face < 0) || (d.x < a.x && d.face > 0));
  const part = pare ? Math.min(1, d.parade * (A.perce || 1)) : (d.armure || 1);
  d.pv = Math.max(0, d.pv - A.dmg * a.force * part);
  // ni recul ni interruption pour qui s'arme sous armure : c'est le prix payé
  if (!d.armure) d.vx = (d.x >= a.x ? 1 : -1) * A.recul * (pare ? 0.4 : 1);
  if (!pare){
    d.flash = 6;
    if (!d.armure){ d.stun = A.stun; d.st = 'touche'; }
  }

  const ko = d.pv <= 0;
  if (ko){ d.st = 'ko'; d.vy = -8; d.vx = (d.x >= a.x ? 1 : -1) * 5; }

  return {
    pare, ko, secousse: pare ? 2 : A.secousse, gel: pare ? 3 : 5,
    aura: A.aura || null,                // de quoi teinter l'encre d'un spécial
    dir: d.x >= a.x ? 1 : -1,
    ix: (Math.max(x1, hx1) + Math.min(x2, hx2)) / 2,
    iy: (Math.max(y1, hy1) + Math.min(y2, hy2)) / 2
  };
}

/* ─────────────────────────  dessin  ───────────────────────── */

/* 隈取り — le cerne d'encre : chaque membre est posé à l'encre, puis recouvert
   de sa teinte, comme les contours d'une estampe. Nul pendant le flash blanc
   de l'impact, pour que celui-ci reste franc. */
let CERNE = null;
function membre(ctx, col, larg, tracer){
  if (CERNE){
    ctx.strokeStyle = CERNE; ctx.lineWidth = larg + 4;
    ctx.beginPath(); tracer(); ctx.stroke();
  }
  ctx.strokeStyle = col; ctx.lineWidth = larg;
  ctx.beginPath(); tracer(); ctx.stroke();
}
function cerner(ctx, larg){
  if (!CERNE) return;
  ctx.strokeStyle = CERNE; ctx.lineWidth = larg; ctx.stroke();
}

/* 必殺の筆 — un pinceau par coup spécial. Chacun peint dans le repère du
   combattant : origine aux pieds, x vers l'avant (le miroir est déjà posé),
   y négatif vers le haut. Les nombres du coup restent dans donnees.js ;
   ici, on ne fait que le montrer. */
const PINCEAUX_SPE = {
  // 静水 — l'eau se rassemble pendant la garde, puis se retourne
  kai0(ctx, f, A, ph, ext){
    ctx.strokeStyle = A.aura;
    if (ph === 0){
      for (let i = 0; i < 3; i++){
        ctx.globalAlpha = 0.16 + i * 0.12; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(6, -60, 42 - i*11 - ext*14, -1.3, 1.3); ctx.stroke();
      }
    } else if (ph === 1){
      ctx.globalAlpha = 0.75; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(-6, -60, 56 * f.allonge, -1.0, 1.0); ctx.stroke();
      ctx.globalAlpha = 0.42; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-10, -60, 68 * f.allonge, -0.8, 0.8); ctx.stroke();
    }
  },
  // 一閃 — la traînée du pas, puis la remontée
  kai1(ctx, f, A, ph){
    ctx.strokeStyle = A.aura;
    if (ph < 1){
      ctx.globalAlpha = 0.3; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-48, -8); ctx.stroke();
      return;
    }
    const all = f.allonge;
    ctx.globalAlpha = 0.85; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(52*all, -40, 60*all, -104); ctx.stroke();
    ctx.globalAlpha = 0.4; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(44*all, -46, 48*all, -110); ctx.stroke();
  },
  // 鉄槌 — le poing monte haut, puis tombe comme une masse
  brann0(ctx, f, A, ph, ext){
    const all = f.allonge;
    ctx.strokeStyle = A.aura; ctx.fillStyle = A.aura;
    if (ph === 0){
      ctx.globalAlpha = 0.22 + ext * 0.4; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, -96); ctx.lineTo(26, -120); ctx.stroke();
      ctx.beginPath(); ctx.arc(26, -120, 6 + ext * 6, 0, 7); ctx.fill();
    } else if (ph === 1){
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(14, -104); ctx.lineTo(48*all, -44); ctx.lineTo(30*all, -38);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++){
        const a = -0.9 + i * 0.5;
        ctx.beginPath(); ctx.moveTo(46*all, -44);
        ctx.lineTo(46*all + Math.cos(a) * 26, -44 + Math.sin(a) * 26); ctx.stroke();
      }
    }
  },
  // 火花 — la gerbe, qui dure le temps des deux frappes
  brann1(ctx, f, A, ph){
    if (ph !== 1) return;
    const all = f.allonge;
    ctx.fillStyle = A.aura;
    for (let i = 0; i < 11; i++){
      const a = i * 0.57 + f.anim * 0.2, r = 14 + ((i * 7 + f.anim * 3) % 24);
      ctx.globalAlpha = Math.max(0, 0.55 - r / 60);
      ctx.beginPath(); ctx.arc(42*all + Math.cos(a)*r, -48 + Math.sin(a)*r, 2.2, 0, 7); ctx.fill();
    }
  },
  // 舞雪 — la neige tourne devant elle pendant toute la rafale
  yuki0(ctx, f, A, ph){
    if (ph < 1) return;
    ctx.fillStyle = A.aura;
    for (let i = 0; i < 12; i++){
      const a = i * 0.52 + f.anim * 0.18, r = 9 + (i % 4) * 9;
      ctx.globalAlpha = 0.55 - (i % 4) * 0.09;
      ctx.beginPath();
      ctx.arc(28 + Math.cos(a) * r * 1.3, -56 + Math.sin(a) * r, 2 + (i % 3), 0, 7);
      ctx.fill();
    }
  },
  // 氷輪 — la roue, qui s'ouvre avec le bond
  yuki1(ctx, f, A, ph, ext){
    ctx.strokeStyle = A.aura;
    ctx.globalAlpha = 0.22 + ext * 0.5; ctx.lineWidth = 3 + ext * 4;
    ctx.beginPath(); ctx.arc(2, -48, 42 * f.allonge * (0.7 + ext * 0.4), 0, 7); ctx.stroke();
    if (ph === 1){
      ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(2, -48, 54 * f.allonge, 0, 7); ctx.stroke();
    }
  },
  // 不動 — le sol se fend sous lui pendant qu'il s'arme, sans qu'il bouge
  goro0(ctx, f, A, ph, ext){
    ctx.strokeStyle = A.aura; ctx.fillStyle = A.aura;
    if (ph === 0){
      ctx.globalAlpha = 0.18 + ext * 0.5; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -52, 46, 0, 7); ctx.stroke();
      ctx.globalAlpha = 0.32;
      for (let i = 0; i < 3; i++){
        ctx.beginPath(); ctx.moveTo(-14 + i*14, 0); ctx.lineTo(-24 + i*19, -11 - i*4); ctx.stroke();
      }
    } else if (ph === 1){
      ctx.globalAlpha = 0.72; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(10, -48, 50 * f.allonge, -1.1, 0.7); ctx.stroke();
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 5; i++){
        ctx.beginPath(); ctx.arc(24 + i*11, -6 - i*3, 3, 0, 7); ctx.fill();
      }
    }
  },
  // 地鳴り — l'onde court au ras du sol jusqu'au bout de la portée
  goro1(ctx, f, A, ph, ext){
    ctx.strokeStyle = A.aura;
    if (ph < 1){
      ctx.globalAlpha = 0.18 + ext * 0.3; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(26, -4); ctx.stroke();
      return;
    }
    const L = A.porte * f.allonge;
    ctx.fillStyle = A.aura;
    for (let i = 0; i < 8; i++){
      const x = 18 + (L - 18) * (i / 7), h = 34 - i * 2.6;
      ctx.globalAlpha = 0.75 - i * 0.06;
      ctx.lineWidth = 3.4 - i * 0.25;
      ctx.beginPath(); ctx.moveTo(x, -2); ctx.quadraticCurveTo(x + 9, -h, x + 20, -2); ctx.stroke();
      ctx.globalAlpha = 0.4 - i * 0.04;      // la poussière que l'onde soulève
      ctx.beginPath(); ctx.arc(x + 6, -h - 5, 2.4, 0, 7); ctx.fill();
    }
  },
  // 蓮歩 — les images laissées derrière, puis l'estoc au bout du glissé
  ren0(ctx, f, A, ph){
    ctx.strokeStyle = A.aura; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++){
      ctx.globalAlpha = 0.22 / i;
      ctx.beginPath(); ctx.ellipse(-i * 17, -46, 12, 32, 0, 0, 7); ctx.stroke();
    }
    if (ph === 1){
      const L = A.porte * f.allonge;
      ctx.globalAlpha = 0.8; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, -58); ctx.lineTo(L, -58); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.fillStyle = A.aura;
      ctx.beginPath(); ctx.arc(L, -58, 5, 0, 7); ctx.fill();
    }
  },
  // 遠花 — le grand arc, et les pétales qu'il sème
  ren1(ctx, f, A, ph, ext){
    const R = A.porte * f.allonge * 0.9;
    ctx.strokeStyle = A.aura;
    ctx.globalAlpha = 0.18 + ext * 0.5; ctx.lineWidth = 3 + ext * 3;
    ctx.beginPath(); ctx.arc(0, -50, R * (0.6 + ext * 0.4), -1.15, 0.5); ctx.stroke();
    if (ph === 1){
      ctx.fillStyle = A.aura;
      for (let i = 0; i < 6; i++){
        const a = -1.1 + i * 0.32;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * R, -50 + Math.sin(a) * R, 5, 3, a, 0, 7); ctx.fill();
      }
    }
  }
};

function pinceauSpecial(ctx, f, A, ph, ext){
  const p = PINCEAUX_SPE[A.id];
  if (p){
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    p(ctx, f, A, ph, ext);
    ctx.restore();
  }
  // 銘 — le nom du coup s'élève au-dessus du combattant, puis s'efface
  const v = f.t / (A.startup + A.active + 10);
  if (v > 1) return;
  ctx.save();
  ctx.scale(f.face, 1);              // face² = 1 : le kanji se lit à l'endroit
  ctx.globalAlpha = Math.min(0.8, (1 - v) * 1.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = A.aura;
  ctx.font = '400 19px ' + MINCHO;
  ctx.fillText(A.mon, 0, -110 - v * 20);
  ctx.restore();
  ctx.textAlign = 'left';
}

/* ─────────────────────────  骨 — poser un squelette  ───────────────────── */

/* Cinématique directe d'un membre à deux segments. Les angles suivent la
   convention de POSES : degrés depuis la verticale basse, positifs vers
   l'avant. Rend les six coordonnées de la ligne brisée épaule–coude–main.

   L'étirement est le seul endroit où agit `allonge`, et il faut deux choses
   à la fois : qu'un membre au repos vaille 1 quelle que soit la fiche — sinon
   Ren aurait les pieds sous le sol et Yuki flotterait — et qu'un membre à
   pleine extension vaille `etire × allonge`, pour que la portée dessinée suive
   la portée réelle du coup. D'où l'effet de l'allonge introduit en proportion
   de l'étirement : nul au repos, entier à pleine extension. Sans ce dosage,
   le pied de Ren s'arrêtait onze pixels avant sa propre boîte de touche. */
function chaine(ox, oy, art, l1, l2, allonge){
  const s = art[2] === undefined ? 1 : art[2];
  const part = Math.min(1, Math.max(0, (s - 1) / (ETIRE_PLEIN - 1)));
  const e = s * (1 + (allonge - 1) * part);
  const r1 = art[0] * Math.PI / 180, r2 = art[1] * Math.PI / 180;
  const x1 = ox + Math.sin(r1) * l1 * e, y1 = oy + Math.cos(r1) * l1 * e;
  return [ox, oy, x1, y1, x1 + Math.sin(r2) * l2 * e, y1 + Math.cos(r2) * l2 * e];
}

function traceMembre(ctx, p){
  ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]);
}

const ent = (a, b, u) => a + (b - a) * u;

/* Mêle deux poses. Toutes portent les mêmes clés, ce qui permet de parcourir
   l'une pour lire l'autre. L'étirement absent vaut 1. */
function meler(a, b, u){
  const m = {};
  for (const k in a){
    const va = a[k], vb = b[k];
    if (Array.isArray(va)){
      m[k] = [ent(va[0], vb[0], u), ent(va[1], vb[1], u),
              ent(va[2] === undefined ? 1 : va[2], vb[2] === undefined ? 1 : vb[2], u)];
    } else {
      m[k] = ent(va, vb, u);
    }
  }
  return m;
}

/* 緩急 — les courbes. Un jeu de combat se sent dans celles-ci bien plus que
   dans les poses : `ELAN` dépasse sa cible avant d'y revenir, ce qui donne au
   coup son fouetté ; `SORTIE` part franc et se pose ; `DOUX` relie sans heurt. */
const SORTIE = u => 1 - Math.pow(1 - u, 3);
const DOUX   = u => u < .5 ? 4*u*u*u : 1 - Math.pow(-2*u + 2, 3) / 2;
const ELAN   = u => { const c = 1.9; return 1 + (c+1)*Math.pow(u-1, 3) + c*Math.pow(u-1, 2); };

/* La pose d'un combattant à cette image.

   Un coup se joue en trois temps calés sur les mêmes nombres que la logique de
   combat : `startup` arme, `active` frappe, le reste range. Le dessin ne
   décide de rien — il ne fait que rendre lisible ce que le moteur compte déjà,
   si bien qu'un coup rapide *paraît* rapide sans qu'on ait à le régler deux
   fois. */
function poseDe(f){
  if (f.st === 'ko')     return POSES.ko;
  if (f.st === 'touche') return POSES.touche;
  if (f.st === 'block')  return POSES.block;
  if (f.st === 'saut')   return POSES.saut;

  if (f.st === 'attaque' && f.atk){
    const A = f.atk, g = A.geste;
    if (f.t < A.startup)
      return meler(POSES.garde, POSES[g + 'Arme'], SORTIE(f.t / A.startup));
    if (f.t < A.startup + A.active)
      return meler(POSES[g + 'Arme'], POSES[g + 'Frappe'],
                   ELAN((f.t - A.startup) / A.active));
    const rec = Math.max(1, Math.round(A.recover * f.hate));
    const u = Math.min(1, (f.t - A.startup - A.active) / rec);
    return u < .4
      ? meler(POSES[g + 'Frappe'], POSES[g + 'Retour'], SORTIE(u / .4))
      : meler(POSES[g + 'Retour'], POSES.garde, DOUX((u - .4) / .6));
  }

  if (f.st === 'marche')
    return meler(POSES.marcheA, POSES.marcheB, (Math.sin(f.anim / 5) + 1) / 2);

  return meler(POSES.garde, POSES.souffle, (Math.sin(f.anim / 16) + 1) / 2);
}

/* ─────────────────────────  le combattant  ───────────────────────── */

/* Ordre de profondeur : membres arrière, puis le corps, puis membres avant.
   Les membres arrière prennent la teinte d'ombre — c'est ce qui creuse la
   silhouette maintenant que les bras peuvent franchement se croiser. */
function dessinerCombattant(ctx, f){
  ctx.save();
  ctx.globalAlpha = 0.30; ctx.fillStyle = '#0B0806';
  ctx.beginPath(); ctx.ellipse(f.x, SOL + 3, 26, 6, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;

  ctx.translate(f.x, f.y);
  ctx.scale(f.face, 1);
  const c = f.flash > 0 ? '#FFFFFF' : f.teinte, o = f.flash > 0 ? '#FFFFFF' : f.ombre;
  CERNE = f.flash > 0 ? null : 'rgba(18,13,10,.9)';

  if (f.st === 'ko'){ ctx.rotate(-1.35); ctx.translate(-16, -6); }

  const P = poseDe(f);
  const A = f.st === 'attaque' ? f.atk : null;
  const ph = A ? (f.t < A.startup ? 0 : f.t < A.startup + A.active ? 1 : 2) : -1;
  const ext = ph === 1 ? 1 : ph === 0 ? 0.35 : ph === 2 ? 0.5 : 0;
  const all = f.allonge;

  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  const hy = -34 + P.hanche;                   // la hanche : l'origine du buste

  // 脚 — les jambes, dans le repère racine : le buste tourne, elles non
  const jAr = chaine(-2, hy, P.jambeAr, OS.cuisse, OS.tibia, all);
  const jAv = chaine( 2, hy, P.jambeAv, OS.cuisse, OS.tibia, all);
  membre(ctx, o, 9, () => traceMembre(ctx, jAr));
  membre(ctx, o, 9, () => traceMembre(ctx, jAv));

  if (A && A.geste === 'pied' && ph === 1){    // 払い — l'arc de pinceau
    ctx.save();
    ctx.strokeStyle = 'rgba(243,233,214,.55)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(4, -40, 64 * all, -0.95, 0.22); ctx.stroke();
    ctx.strokeStyle = 'rgba(243,233,214,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(4, -40, 70 * all, -0.75, 0.10); ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, hy);
  ctx.rotate(P.buste * Math.PI / 180);

  // 腕（奥）— le bras arrière passe derrière le buste
  const bAr = chaine(-6, -38, P.brasAr, OS.bras, OS.avantBras, all);
  membre(ctx, o, 8, () => traceMembre(ctx, bAr));

  // 袴 — le hakama sur les hanches
  ctx.fillStyle = o;
  ctx.beginPath();
  ctx.moveTo(-16, -2); ctx.lineTo(16, -2); ctx.lineTo(21, 20); ctx.lineTo(-21, 20);
  ctx.closePath(); ctx.fill();
  cerner(ctx, 2);
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 19); ctx.stroke();

  // 胴着 — le buste
  ctx.fillStyle = c;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-15, -46, 30, 48, 10);
  else ctx.rect(-15, -46, 30, 48);
  ctx.fill();
  cerner(ctx, 2);

  // 襟 — le col croisé
  ctx.strokeStyle = o; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-11,-44); ctx.lineTo(2,-25); ctx.lineTo(13,-42); ctx.stroke();

  // 帯 — la ceinture
  ctx.fillStyle = f.flash > 0 ? '#FFFFFF' : KIN;
  ctx.fillRect(-16, -12, 32, 8);
  ctx.fillRect(-4, -12, 6, 13);

  // 腕（前）— le bras avant, par-dessus
  // 突き — la traînée du poing vivait ici, dessinée en supposant la pose ;
  // `sillageDessin` la relève maintenant de la main elle-même (effets.js).
  const bAv = chaine(6, -38, P.brasAv, OS.bras, OS.avantBras, all);
  membre(ctx, c, 8, () => traceMembre(ctx, bAv));

  if (f.st === 'block'){                       // 気 — l'arc de garde, d'autant
    ctx.save();                                // plus net que la garde tient
    const solide = 1 - f.parade;
    ctx.strokeStyle = 'rgba(201,162,39,' + (.18 + solide * .38).toFixed(2) + ')';
    ctx.lineWidth = 1.6 + solide * 2.2;
    ctx.beginPath(); ctx.arc(6, -30, 30, -1.05, 1.05); ctx.stroke();
    ctx.restore();
  }

  // 頭 — la tête et ses rubans, inclinées ensemble depuis la nuque
  ctx.save();
  ctx.translate(2, -46);
  ctx.rotate(P.tete * Math.PI / 180);
  ctx.translate(-2, 46);

  ctx.fillStyle = c;
  ctx.beginPath(); ctx.arc(2, -58, 13, 0, 7); ctx.fill();
  cerner(ctx, 2);

  // 鉢巻 — le bandeau et ses rubans au vent
  const rb = f.flash > 0 ? '#FFFFFF' : f.ruban;
  const fl = Math.sin(f.anim / 7) * 4 + (f.st === 'marche' || f.st === 'saut' ? 3 : 0);
  ctx.strokeStyle = rb; ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-10,-62); ctx.lineTo(14,-63); ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-10,-62);
  ctx.quadraticCurveTo(-24,-60+fl, -35,-51+fl*1.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10,-60);
  ctx.quadraticCurveTo(-21,-52-fl, -29,-42-fl*1.3); ctx.stroke();
  ctx.restore();

  ctx.restore();

  if (A && A.mon) pinceauSpecial(ctx, f, A, ph, ext);   // l'encre du spécial par-dessus
  ctx.restore();
}
