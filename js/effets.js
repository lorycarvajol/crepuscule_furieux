/* effets.js — ce que l'impact laisse sur le papier.

   La logique de combat ignore le rendu : `frappe()` rend un compte rendu, et
   c'est `encaisser()`, dans jeu.js, qui appelle ici. Rien dans ce fichier ne
   touche à l'état de la partie — on peut retirer le fichier entier sans qu'une
   manche se joue autrement.

   Tout vit dans une seule liste : chaque effet porte son `type`, son âge `t` et
   sa `vie` en images. Rien ne dure : le plus long tient vingt-six images. */

const effets = [];

/* Le sumi n'est pas blanc. Les éclats clairs disent le heurt et se voient sur
   les scènes de nuit ; les sombres donnent le grain de l'encre et sauvent
   l'effet sur le col enneigé, où du clair sur du clair ne dirait rien. */
const ENCRES_CLAIRES = ['#F3EAD6', '#EFE4CE', '#E4D5B8'];
const ENCRES_SOMBRES = ['#1A1410', '#2A1F18'];

const hasard = t => t[(Math.random() * t.length) | 0];

/* Le même cerne que les combattants (`CERNE`, combattant.js), et pour la même
   raison : l'impact se pose sur le corps touché, lequel est **blanc** pendant
   tout le gel. Une étoile claire y disparaissait entièrement — on ne la voyait
   qu'aux endroits où ses rais dépassaient sur le décor. L'encre sombre d'abord,
   la teinte par-dessus : la marque tient alors sur le flash blanc comme sur un
   ciel de nuit. */
const ENCRE_CERNE = 'rgba(20,15,11,.85)';

/* ─────────────────────────  déclenchement  ───────────────────────── */

/* Un impact, tel que le compte rendu de `frappe()` le décrit. Le poids sort de
   la secousse du coup — c'est déjà le nombre qui dit sa lourdeur, inutile d'en
   introduire un second. */
function impact(coup){
  const poids = Math.min(1, coup.secousse / 10);
  const teinte = coup.aura || (coup.pare ? KIN : '#F3EAD6');

  effets.push({
    type: coup.pare ? 'pare' : 'coup',
    x: coup.ix, y: coup.iy, dir: coup.dir, poids, teinte,
    t: 0, vie: coup.pare ? 12 : (coup.ko ? 26 : 14),
    ko: !!coup.ko,
    // 集中線 — les rayons sont tirés une fois pour toutes : recalculés à
    // chaque image, ils scintilleraient au lieu de s'ouvrir.
    rais: rais(coup.dir, poids, coup.ko)
  });

  gicleeEncre(coup.ix, coup.iy, coup.dir, poids, coup.pare, teinte);
}

function rais(dir, poids, ko){
  const n = (ko ? 18 : 8 + poids * 10) | 0;
  const t = [];
  for (let i = 0; i < n; i++){
    const a = (i / n) * Math.PI * 2 + Math.random() * .3;
    // plus longs du côté où part le coup : l'énergie a un sens
    const suit = .55 + .45 * Math.cos(a - (dir > 0 ? 0 : Math.PI));
    t.push({ a, l: (16 + Math.random() * 40) * (.5 + poids) * suit });
  }
  return t;
}

/* 飛沫 — la giclée. Les gouttes partent dans le sens du coup, en éventail. */
function gicleeEncre(x, y, dir, poids, pare, teinte){
  const n = pare ? 6 + poids * 5 : 9 + poids * 15;
  for (let i = 0; i < n; i++){
    const clair = Math.random() < .68;
    effets.push({
      type: 'goutte',
      x, y,
      vx: dir * (.7 + Math.random() * 5.2) * (.6 + poids),
      vy: -3.6 + Math.random() * 2.4,
      col: pare ? (clair ? teinte : '#8A6E1C')
                : (clair ? hasard(ENCRES_CLAIRES) : hasard(ENCRES_SOMBRES)),
      t: 0, vie: 14 + Math.random() * 12,
      s: 1.2 + Math.random() * 2.6
    });
  }
}

function effetsVider(){ effets.length = 0; sillages.clear(); }

/* ─────────────────────────  vie et dessin  ───────────────────────── */

function effetsMaj(){
  for (let i = effets.length - 1; i >= 0; i--){
    const e = effets[i];
    e.t++;
    if (e.type === 'goutte'){
      e.vy += .34; e.x += e.vx; e.y += e.vy; e.vx *= .95;
    }
    if (e.t >= e.vie) effets.splice(i, 1);
  }
}

function effetsDessin(ctx){
  ctx.save();
  ctx.lineCap = 'round';
  for (const e of effets){
    const u = e.t / e.vie;
    if (e.type === 'goutte') goutte(ctx, e, u);
    else rayons(ctx, e, u);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/* Une goutte n'est pas un disque : elle s'étire dans le sens où elle file, et
   s'arrondit en ralentissant. C'est presque le même code qu'un cercle, et cela
   suffit à faire de la projection une encre plutôt qu'une pluie de pastilles. */
function goutte(ctx, e, u){
  const v = Math.hypot(e.vx, e.vy);
  const r = e.s * (1 - u * .5);
  ctx.globalAlpha = Math.max(0, 1 - u) * .9;
  ctx.fillStyle = e.col;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(Math.atan2(e.vy, e.vx));
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (1 + v * .34), r * .62, 0, 0, 7);
  ctx.fill();
  ctx.restore();
}

/* 集中線 et l'étoile d'encre. Les rais s'ouvrent depuis le point de contact en
   laissant un vide au centre qui grandit : c'est ce vide, plus que les traits,
   qui donne le coup. L'étoile ne dure que trois images — au-delà elle se
   remarquerait. */
function rayons(ctx, e, u){
  const pare = e.type === 'pare';
  const r0 = (pare ? 10 : 14) + u * (pare ? 34 : 62);

  const opacite = Math.max(0, 1 - u) * (pare ? .5 : .75);
  const large = (pare ? 1.2 : 1.6) + (1 - u) * 2.2 * e.poids;

  for (const t of e.rais){
    const r1 = r0 + t.l * (1 - u * .8);
    const co = Math.cos(t.a), si = Math.sin(t.a);
    const rai = () => {
      ctx.beginPath();
      ctx.moveTo(e.x + co * r0, e.y + si * r0);
      ctx.lineTo(e.x + co * r1, e.y + si * r1);
      ctx.stroke();
    };
    ctx.globalAlpha = opacite * .7;
    ctx.strokeStyle = ENCRE_CERNE; ctx.lineWidth = large + 2.4; rai();
    ctx.globalAlpha = opacite;
    ctx.strokeStyle = e.teinte;    ctx.lineWidth = large;       rai();
  }

  if (pare){                          // 受け — l'anneau d'or qui repousse
    const anneau = () => { ctx.beginPath(); ctx.arc(e.x, e.y, 8 + u * 30, 0, 7); ctx.stroke(); };
    const w = 3 * (1 - u) + .8;
    ctx.globalAlpha = Math.max(0, 1 - u) * .6;
    ctx.strokeStyle = ENCRE_CERNE; ctx.lineWidth = w + 2.4; anneau();
    ctx.globalAlpha = Math.max(0, 1 - u) * .85;
    ctx.strokeStyle = e.teinte;    ctx.lineWidth = w;        anneau();
    return;
  }

  if (e.t < 4){                       // 打 — l'étoile, franche et brève
    const p = e.t / 4;
    ctx.globalAlpha = 1 - p;
    const n = 5, l = (13 + 26 * e.poids) * (.6 + p);
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++){
      const a = (i / (n * 2)) * Math.PI * 2 - .4;
      const r = i % 2 ? l * .32 : l;
      const px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = ENCRE_CERNE; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.fillStyle = e.teinte; ctx.fill();
  }
}

/* ─────────────────────────  残心 — le sillage du coup  ───────────────────────

   La traînée n'était pas possible avant les poses interpolées : c'était une
   forme fixe, dessinée en supposant où se trouvait le poing. On relève
   maintenant sa position réelle à chaque image, si bien que le sillage épouse
   le geste — dépassement compris — et vaut pour n'importe quel coup, spécial
   ou non, sans qu'on ait rien à décrire.

   Il s'enregistre sur **toute** la durée du coup, armement compris, et non sur
   les seules images actives : mesuré, un coup qui touche à sa première image
   active laissait alors un sillage vide, puisque le gel de l'impact suspend
   justement la prise de relevés. On perdait la traînée exactement sur l'image
   où l'on veut la voir.

   Ce que l'armement ajoute ne gêne pas : chaque segment se dessine en fonction
   de sa **propre longueur**, si bien qu'un geste lent n'écrit rien et qu'un
   geste rapide écrit fort. La traînée apparaît d'elle-même là où ça va vite. */
const sillages = new Map();
const SILLAGE_MAX = 8;

function boutDuCoup(f, P){
  const hy = -34 + P.hanche;
  if (f.atk.geste === 'pied'){
    const j = chaine(2, hy, P.jambeAv, OS.cuisse, OS.tibia, f.allonge);
    return [f.x + f.face * j[4], f.y + j[5]];
  }
  // le bras vit dans le repère du buste : il faut lui repasser son inclinaison
  const b = chaine(6, -38, P.brasAv, OS.bras, OS.avantBras, f.allonge);
  const r = P.buste * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
  return [f.x + f.face * (b[4] * co - b[5] * si), f.y + hy + (b[4] * si + b[5] * co)];
}

function sillageMaj(f){
  let s = sillages.get(f);
  if (!s) sillages.set(f, s = []);
  const A = f.st === 'attaque' ? f.atk : null;
  if (!A || f.t >= A.startup + A.active + 3){
    if (s.length) s.length = 0;
    return;
  }
  const [x, y] = boutDuCoup(f, poseDe(f));
  s.push(x); s.push(y);
  if (s.length > SILLAGE_MAX * 2) s.splice(0, 2);
}

function sillageDessin(ctx, f){
  const s = sillages.get(f);
  if (!s || s.length < 6) return;
  const A = f.atk;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = (A && A.aura) || '#F3EAD6';
  const n = s.length / 2;
  for (let i = 1; i < n; i++){
    const x0 = s[(i-1)*2], y0 = s[(i-1)*2+1], x1 = s[i*2], y1 = s[i*2+1];
    // la longueur du segment dit la vitesse : c'est elle qui décide de l'encre
    const vif = Math.min(1, Math.hypot(x1 - x0, y1 - y0) / 20);
    if (vif < .08) continue;
    const u = i / (n - 1);                 // 0 à la queue, 1 sur la main
    ctx.globalAlpha = u * u * .6 * vif;
    ctx.lineWidth = 1.5 + u * 8 * vif;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}
