/* decor.js — les quatre scènes, leurs plans, et ce qui tombe du ciel.

   Chaque scène est peinte une fois — un canvas hors écran par plan — puis
   simplement recopiée à chaque image. Les canvas débordent de MARGE de chaque
   côté : la secousse d'impact et la dérive des plans découvriraient les bords
   sans ce mou. */

const MARGE = 48;

/* 遠近 — les plans de l'estampe, du fond vers l'avant.

   L'arène ne bouge pas : les combattants et le sol sont cloués à l'écran, ce
   qui est un choix de jeu de combat autant qu'une nécessité — la physique, le
   HUD et les manettes tactiles comptent tous en coordonnées d'écran. La
   profondeur ne vient donc pas d'une caméra qui suit, mais de deux choses :

   - `derive` : le plan glisse selon le milieu du duel. Les valeurs sont signées
     autour du sol — le lointain part d'un côté, l'avant-plan de l'autre, comme
     lorsqu'on se déplace devant une fenêtre. C'est ce contraste qui creuse
     l'image, pas l'amplitude, gardée volontairement faible.
   - `tremble` : la part de la secousse d'impact encaissée. Le ciel bouge à
     peine, les bambous du premier plan fouettent. Une secousse graduée par la
     profondeur creuse plus que le glissement lui-même.

   `avant:true` marque les plans peints par-dessus les combattants. Un plan
   qu'une scène ne définit pas ne coûte rien : il est simplement absent. */
const PLANS = [
  { id:'ciel',     derive:  10, tremble: .12, avant:false },
  { id:'lointain', derive:   6, tremble: .30, avant:false },
  { id:'moyen',    derive: -10, tremble: .62, avant:false },
  { id:'sol',      derive:   0, tremble: 1,   avant:false },
  { id:'avant',    derive: -26, tremble:1.30, avant:true  },
  { id:'voile',    derive:   0, tremble: 0,   avant:true  }
];

/* ─────────────────────────  pinceaux communs  ───────────────────────── */

function bande(g, x, y, w, h, col, a){
  g.save(); g.globalAlpha = a; g.fillStyle = col;
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, h/2); else g.rect(x, y, w, h);
  g.fill(); g.restore();
}

function cielDegrade(g, arrets, bas){
  const c = g.createLinearGradient(0, -MARGE, 0, bas);
  arrets.forEach(([p, col]) => c.addColorStop(p, col));
  // Le dégradé s'arrête à `bas`, mais le remplissage descend jusqu'au bas du
  // calque : la dernière couleur se prolonge d'elle-même, et aucune couture ne
  // peut s'ouvrir sous le ciel, quoi que dérivent les plans les uns par rapport
  // aux autres.
  g.fillStyle = c; g.fillRect(-MARGE, -MARGE, W + 2*MARGE, H + 2*MARGE);
}

function astre(g, x, y, r, col, halo, rHalo){
  if (halo){
    const h = g.createRadialGradient(x, y, r * .2, x, y, rHalo);
    h.addColorStop(0, halo); h.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = h; g.beginPath(); g.arc(x, y, rHalo, 0, 7); g.fill();
  }
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

function etoiles(g, n, hautMax, col){
  g.fillStyle = col;
  for (let i = 0; i < n; i++){
    const x = (i * 137.5) % (W + 2*MARGE) - MARGE;
    const y = ((i * 71.3) % hautMax);
    const r = .6 + ((i * 13) % 7) / 7 * 1.1;
    g.globalAlpha = .25 + ((i * 29) % 10) / 10 * .55;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

/* Une crête en festons : sert aux lignes d'arbres comme aux collines. */
function crete(g, yBas, yHaut, pas, col, rugosite){
  g.fillStyle = col;
  g.beginPath(); g.moveTo(-MARGE, yBas);
  for (let x = -MARGE; x <= W + MARGE; x += pas){
    g.quadraticCurveTo(x + pas/2, yHaut - ((x * 7) % rugosite), x + pas, yHaut + rugosite/3);
  }
  g.lineTo(W + MARGE, yBas); g.closePath(); g.fill();
}

/* Une montagne, avec calotte de neige dentelée optionnelle. */
function montagne(g, xg, xd, xPic1, xPic2, yPic, base, col, neige){
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(xg, base); g.lineTo(xPic1, yPic); g.lineTo(xPic2, yPic); g.lineTo(xd, base);
  g.closePath(); g.fill();
  if (!neige) return;
  const l = xPic2 - xPic1, d = yPic + 34;
  g.fillStyle = neige;
  g.beginPath();
  g.moveTo(xPic1, yPic); g.lineTo(xPic2, yPic);
  g.lineTo(xPic2 + l * .5, d);
  g.lineTo(xPic2 + l * .28, d - 12); g.lineTo(xPic2 - l * .05, d - 1);
  g.lineTo(xPic1 + l * .3, d - 13); g.lineTo(xPic1 - l * .05, d - 2);
  g.lineTo(xPic1 - l * .42, d - 6);
  g.closePath(); g.fill();
}

function pagode(g, x, base, s, col){
  g.fillStyle = col;
  for (let i = 0; i < 4; i++){
    const y = base - i * 30 * s;
    const w = (62 - i * 11) * s;
    g.beginPath();                       // toiture aux avant-toits relevés
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * .5, y - 9 * s, x, y - 12 * s);
    g.quadraticCurveTo(x + w * .5, y - 9 * s, x + w, y);
    g.quadraticCurveTo(x + w * .5, y - 3 * s, x, y - 4 * s);
    g.quadraticCurveTo(x - w * .5, y - 3 * s, x - w, y);
    g.fill();
    g.fillRect(x - (w - 14 * s) / 2, y - 30 * s, w - 14 * s, 30 * s);
  }
  g.fillRect(x - 1.5 * s, base - 148 * s, 3 * s, 28 * s);
}

function torii(g, xg, xd, haut, col, liseré){
  const P = 12;
  g.fillStyle = col;
  g.fillRect(xg - P/2, haut, P, SOL - haut);
  g.fillRect(xd - P/2, haut, P, SOL - haut);
  g.fillRect(xg - 26, haut + 32, xd - xg + 52, 9);           // 貫 nuki
  g.beginPath();                                              // 笠木 kasagi
  g.moveTo(xg - 62, haut + 8);
  g.quadraticCurveTo((xg + xd)/2, haut - 14, xd + 62, haut + 8);
  g.lineTo(xd + 58, haut + 20);
  g.quadraticCurveTo((xg + xd)/2, haut, xg - 58, haut + 20);
  g.closePath(); g.fill();
  g.fillRect((xg + xd)/2 - 7, haut + 20, 14, 16);
  if (!liseré) return;
  g.strokeStyle = liseré; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(xd + P/2, haut + 14); g.lineTo(xd + P/2, SOL); g.stroke();
  g.beginPath(); g.moveTo(xg + P/2, haut + 14); g.lineTo(xg + P/2, SOL); g.stroke();
}

function bambou(g, x, larg, col){
  g.strokeStyle = col; g.lineCap = 'butt'; g.lineWidth = larg;
  g.beginPath(); g.moveTo(x, -MARGE); g.lineTo(x + 4, H + MARGE); g.stroke();
  g.lineWidth = 1.4; g.strokeStyle = 'rgba(233,220,194,.16)';
  for (let y = 10; y < H; y += 62){
    g.beginPath(); g.moveTo(x - larg/2, y); g.lineTo(x + larg/2, y + 1); g.stroke();
  }
  g.strokeStyle = col; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 3; i++){
    const y = 60 + i * 96, d = (i % 2 ? -1 : 1) * 26;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d, y - 14, x + d * 1.9, y - 4); g.stroke();
  }
}

function lanterne(g, x, base, s){
  const pierre = '#4C4E5C', trait = 'rgba(14,12,18,.85)';
  g.strokeStyle = trait; g.lineWidth = 1.5; g.lineJoin = 'round';
  const bloc = (bx, by, bw, bh) => {
    g.fillStyle = pierre; g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
  };
  bloc(x - 14 * s, base - 7 * s, 28 * s, 7 * s);
  bloc(x - 5 * s, base - 34 * s, 10 * s, 27 * s);
  bloc(x - 16 * s, base - 41 * s, 32 * s, 7 * s);
  g.fillStyle = '#E8A85C';
  g.beginPath(); g.rect(x - 10 * s, base - 59 * s, 20 * s, 18 * s); g.fill(); g.stroke();
  g.strokeStyle = trait; g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x - 3.5 * s, base - 59 * s); g.lineTo(x - 3.5 * s, base - 41 * s);
  g.moveTo(x + 3.5 * s, base - 59 * s); g.lineTo(x + 3.5 * s, base - 41 * s);
  g.stroke();
  g.fillStyle = pierre; g.strokeStyle = trait; g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x - 21 * s, base - 59 * s);
  g.quadraticCurveTo(x, base - 78 * s, x + 21 * s, base - 59 * s);
  g.lineTo(x + 12 * s, base - 59 * s);
  g.quadraticCurveTo(x, base - 69 * s, x - 12 * s, base - 59 * s);
  g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(x, base - 78 * s, 3.5 * s, 0, 7); g.fill(); g.stroke();
  const lueur = g.createRadialGradient(x, base - 49 * s, 4, x, base - 49 * s, 62 * s);
  lueur.addColorStop(0, 'rgba(232,168,92,.28)');
  lueur.addColorStop(1, 'rgba(232,168,92,0)');
  g.fillStyle = lueur;
  g.beginPath(); g.arc(x, base - 49 * s, 62 * s, 0, 7); g.fill();
}

/* Un conifère, en triangles empilés. */
function pin(g, x, base, haut, col, neige){
  const etages = 4;
  g.fillStyle = col;
  for (let i = 0; i < etages; i++){
    const y = base - (haut / etages) * i;
    const l = (26 - i * 5) * (haut / 110);
    g.beginPath();
    g.moveTo(x - l, y); g.lineTo(x, y - haut / etages * 1.7); g.lineTo(x + l, y);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#3A2A20';
  g.fillRect(x - 2.5, base - 6, 5, 8);
  if (!neige) return;
  g.fillStyle = neige;
  for (let i = 0; i < etages; i++){
    const y = base - (haut / etages) * i;
    const l = (26 - i * 5) * (haut / 110);
    g.beginPath();
    g.moveTo(x - l * .8, y - 2); g.lineTo(x, y - haut / etages * 1.5);
    g.lineTo(x + l * .8, y - 2); g.lineTo(x + l * .4, y - 5);
    g.lineTo(x, y - 2); g.lineTo(x - l * .45, y - 6);
    g.closePath(); g.fill();
  }
}

/* Un arbre à houppier : cerisier ou érable selon les couleurs. */
function houppier(g, x, base, s, colTronc, cols){
  g.strokeStyle = colTronc; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 7 * s;
  g.beginPath(); g.moveTo(x, base); g.lineTo(x - 3 * s, base - 44 * s); g.stroke();
  g.lineWidth = 4 * s;
  g.beginPath(); g.moveTo(x - 3 * s, base - 40 * s); g.lineTo(x - 24 * s, base - 60 * s); g.stroke();
  g.beginPath(); g.moveTo(x - 3 * s, base - 44 * s); g.lineTo(x + 20 * s, base - 62 * s); g.stroke();
  const amas = [
    [-30, -68, 24], [-6, -78, 28], [22, -70, 24],
    [-18, -56, 18], [8, -58, 20], [36, -56, 15], [-40, -52, 14]
  ];
  amas.forEach(([ax, ay, ar], i) => {
    g.fillStyle = cols[i % cols.length];
    g.beginPath(); g.arc(x + ax * s, base + ay * s, ar * s, 0, 7); g.fill();
  });
}

/* ─────────────────────────  les sols  ───────────────────────── */

function solBois(g){
  g.fillStyle = '#3B2B21'; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.strokeStyle = '#2A1D17'; g.lineWidth = 2;
  for (let x = -MARGE; x < W + MARGE; x += 64){
    g.beginPath(); g.moveTo(x, SOL); g.lineTo(x - 10, H + MARGE); g.stroke();
  }
  const b = g.createLinearGradient(0, SOL, 0, H + MARGE);
  b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = b; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.fillStyle = '#7A5334'; g.fillRect(-MARGE, SOL - 2, W + 2*MARGE, 3);
  g.fillStyle = 'rgba(201,162,39,.30)'; g.fillRect(-MARGE, SOL - 3, W + 2*MARGE, 1);
}

function solDalles(g, col, joint, lisere){
  g.fillStyle = col; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.strokeStyle = joint; g.lineWidth = 1.5;
  for (let i = 0; i < 4; i++){
    const y = SOL + 8 + i * 17;
    g.beginPath(); g.moveTo(-MARGE, y); g.lineTo(W + MARGE, y); g.stroke();
    for (let x = -MARGE + (i % 2 ? 42 : 0); x < W + MARGE; x += 84){
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 17); g.stroke();
    }
  }
  const b = g.createLinearGradient(0, SOL, 0, H + MARGE);
  b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.42)');
  g.fillStyle = b; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.fillStyle = lisere; g.fillRect(-MARGE, SOL - 2, W + 2*MARGE, 3);
}

function solNeige(g){
  g.fillStyle = '#D6DFEA'; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.fillStyle = '#FFFFFF';                       // bourrelet de crête
  g.beginPath(); g.moveTo(-MARGE, SOL + 6);
  for (let x = -MARGE; x <= W + MARGE; x += 60){
    g.quadraticCurveTo(x + 30, SOL - 6 - ((x * 11) % 7), x + 60, SOL + 2);
  }
  g.lineTo(W + MARGE, SOL - 4); g.lineTo(-MARGE, SOL - 4); g.closePath(); g.fill();
  g.fillStyle = 'rgba(122,150,184,.15)';         // creux bleutés, à peine marqués
  for (let x = -10; x < W + MARGE; x += 92){
    g.beginPath(); g.ellipse(x, SOL + 28 + ((x * 13) % 18), 58, 5, 0, 0, 7); g.fill();
  }
  const b = g.createLinearGradient(0, SOL, 0, H + MARGE);
  b.addColorStop(0, 'rgba(90,120,160,0)'); b.addColorStop(1, 'rgba(60,84,120,.40)');
  g.fillStyle = b; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
}

function vignette(g, force){
  const v = g.createRadialGradient(W/2, H/2, H * .42, W/2, H/2, H * 1.02);
  v.addColorStop(0, 'rgba(12,10,8,0)');
  v.addColorStop(1, 'rgba(12,10,8,' + force + ')');
  g.fillStyle = v; g.fillRect(-MARGE, -MARGE, W + 2*MARGE, H + 2*MARGE);
}

/* ─────────────────────────  les quatre scènes  ─────────────────────────

   Une scène est un objet de plans, nommés d'après PLANS. Règle de répartition :
   tout ce qui touche le sol reste dans `sol`, sinon un torii glisserait sur ses
   propres pieds pendant que le platelage, lui, ne bouge pas. Ne dérivent que
   les masses franchement détachées du sol — crêtes, montagnes, cimes — et les
   silhouettes de tout premier plan, qui n'ont pas de pied visible. */

const PEINTRES = {

  /* 黄昏の社 — le sanctuaire, dernière lumière sur le Fuji */
  sanctuaire: {
    ciel(g){
      cielDegrade(g, [
        [0, '#0C1226'], [.40, '#243258'], [.68, '#6B4A66'], [.87, '#B9603F'], [1, '#E39A55']
      ], 268);
      astre(g, 688, 240, 62, '#D9492E', 'rgba(238,148,78,.50)', 168);
      bande(g,  46,  76, 320, 15, WASHI, .13);
      bande(g, 152, 106, 216, 11, WASHI, .10);
      bande(g, 512,  62, 268, 13, '#F0C89A', .14);
      bande(g, 624, 128, 224, 10, '#F0C89A', .11);
      bande(g, 286, 154, 208,  9, WASHI, .08);
    },
    lointain(g){
      montagne(g, 78, 418, 224, 276, 138, 264, '#1C2A4A', 'rgba(224,214,190,.78)');
    },
    moyen(g){
      pagode(g, 842, 262, .78, '#131C31');
      crete(g, 300, 262, 34, '#14203A', 22);
    },
    sol(g){
      g.fillStyle = '#232A44'; g.fillRect(-MARGE, 302, W + 2*MARGE, 34);       // mur d'enceinte
      g.fillStyle = '#131A2E'; g.fillRect(-MARGE, 294, W + 2*MARGE, 10);
      g.fillStyle = 'rgba(233,220,194,.10)'; g.fillRect(-MARGE, 294, W + 2*MARGE, 1.5);
      g.strokeStyle = 'rgba(19,26,46,.55)'; g.lineWidth = 1;
      for (let x = 0; x < W + MARGE; x += 22){
        g.beginPath(); g.moveTo(x, 304); g.lineTo(x, 336); g.stroke();
      }
      g.fillStyle = '#1A2136'; g.fillRect(-MARGE, 336, W + 2*MARGE, SOL - 336); // gravier ratissé
      g.strokeStyle = 'rgba(233,220,194,.055)'; g.lineWidth = 1;
      for (let y = 342; y < SOL; y += 7){
        g.beginPath(); g.moveTo(-MARGE, y + .5); g.lineTo(W + MARGE, y + .5); g.stroke();
      }
      lanterne(g, 76, SOL, 1.15);
      lanterne(g, 888, SOL, 1.15);
      torii(g, 250, 710, 182, '#150F13', 'rgba(217,110,62,.42)');
      solBois(g);
    },
    avant(g){
      bambou(g, 16, 13, '#0F1722'); bambou(g, 44, 8, '#131C29');
      bambou(g, 942, 14, '#0F1722'); bambou(g, 914, 8, '#131C29');
    },
    voile(g){ vignette(g, .55); }
  },

  /* 夜桜 — les cerisiers de nuit, sous la lune */
  cerisiers: {
    ciel(g){
      cielDegrade(g, [
        [0, '#06081A'], [.38, '#16143A'], [.70, '#33204C'], [1, '#4E2B4A']
      ], 292);
      etoiles(g, 90, 200, '#EFE4CE');
      astre(g, 214, 104, 46, '#F2ECDA', 'rgba(226,220,240,.30)', 150);
      g.fillStyle = 'rgba(10,8,26,.55)';                        // craquelures de la lune
      g.beginPath(); g.arc(200, 96, 8, 0, 7); g.fill();
      g.beginPath(); g.arc(228, 118, 5, 0, 7); g.fill();
      bande(g, 380, 92, 300, 12, '#C9AECF', .12);
      bande(g, 520, 132, 230, 9, '#C9AECF', .09);
    },
    lointain(g){
      crete(g, 306, 258, 46, '#0E0C22', 30);                    // collines lointaines
    },
    moyen(g){
      // l'allée de cerisiers : des cimes détachées du sol, elles peuvent glisser
      houppier(g, 120, 322, .72, '#241830', ['#8E5F79', '#7A4F68']);
      houppier(g, 830, 320, .70, '#241830', ['#8E5F79', '#7A4F68']);
      houppier(g, 402, 330, .62, '#241830', ['#7A4F68', '#6B4459']);
    },
    sol(g){
      g.fillStyle = '#141030'; g.fillRect(-MARGE, 300, W + 2*MARGE, SOL - 300);
      lanterne(g, 300, SOL, 1);
      lanterne(g, 664, SOL, 1);
      solDalles(g, '#2A2438', '#1A1526', '#6B5A72');
    },
    avant(g){
      houppier(g, 44, SOL + 10, 1.35, '#2E1F2C', ['#F0C2D2', '#E2A6BC', '#D993AC']);
      houppier(g, 926, SOL + 12, 1.4, '#2E1F2C', ['#F0C2D2', '#E2A6BC', '#D993AC']);
    },
    voile(g){ vignette(g, .60); }
  },

  /* 雪の峠 — le col, lumière blanche et sapins chargés */
  col: {
    ciel(g){
      cielDegrade(g, [
        [0, '#1B2740'], [.42, '#405872'], [.74, '#8399AE'], [1, '#C2CFDB']
      ], 300);
      astre(g, 300, 150, 40, 'rgba(246,248,252,.75)', 'rgba(232,240,250,.35)', 150);
      bande(g, 480, 88, 320, 16, '#FFFFFF', .16);
      bande(g, 600, 126, 250, 11, '#FFFFFF', .12);
      bande(g,  60, 168, 240, 10, '#FFFFFF', .10);
    },
    lointain(g){
      montagne(g, 380, 900, 606, 668, 96, 300, '#33455E', '#E8EFF6');
      montagne(g, -60, 420, 132, 176, 150, 300, '#3D5170', '#DCE6F0');
    },
    moyen(g){
      crete(g, 322, 288, 40, '#22303F', 18);
      for (let i = 0; i < 7; i++){                              // rideau de sapins
        const x = 30 + i * 152, h = 82 + ((i * 37) % 34);
        pin(g, x, 336, h, '#22362E', '#E6EDF4');
      }
    },
    sol(g){
      g.fillStyle = '#48586B'; g.fillRect(-MARGE, 336, W + 2*MARGE, SOL - 336); // roche sous la neige
      solNeige(g);
    },
    avant(g){
      pin(g, 96, SOL + 6, 148, '#1B2B24', '#F2F6FA');
      pin(g, 880, SOL + 10, 162, '#1B2B24', '#F2F6FA');
    },
    voile(g){ vignette(g, .42); }
  },

  /* 紅葉の谷 — la vallée, érables et rivière basse */
  erables: {
    ciel(g){
      cielDegrade(g, [
        [0, '#2E1E18'], [.36, '#6E4020'], [.70, '#B9752C'], [1, '#EAB65C']
      ], 282);
      astre(g, 302, 150, 52, 'rgba(250,208,128,.92)', 'rgba(248,196,110,.45)', 200);
      bande(g,  70,  74, 300, 14, '#F6D9A8', .18);
      bande(g, 430,  46, 300, 12, '#F6D9A8', .14);
      bande(g, 640, 112, 240, 10, '#F6D9A8', .12);
      bande(g, 520, 168, 200,  9, '#F6D9A8', .10);
    },
    lointain(g){
      // des crêtes basses et voilées de brume : la vallée est un fond, pas un décor
      montagne(g, -60, 336, 112, 158, 194, 268, '#8A7159', null);
      montagne(g, 244, 648, 420, 472, 182, 268, '#7A6149', null);
      montagne(g, 560, 960, 742, 790, 200, 268, '#6B5442', null);
    },
    moyen(g){
      crete(g, 300, 250, 38, '#3E2C22', 24);
      houppier(g, 150, 330, .78, '#3A2418', ['#B8492F', '#D2652C']);
      houppier(g, 760, 326, .74, '#3A2418', ['#C1402E', '#DD7A2C']);
    },
    sol(g){
      g.fillStyle = '#3E5A63'; g.fillRect(-MARGE, 296, W + 2*MARGE, 40);        // la rivière
      g.fillStyle = 'rgba(238,226,198,.20)';
      for (let i = 0; i < 9; i++){
        const y = 302 + (i % 4) * 8;
        g.fillRect(-MARGE + ((i * 137) % (W + 2*MARGE)), y, 60 + (i % 3) * 30, 2);
      }
      g.fillStyle = '#2B1F18'; g.fillRect(-MARGE, 336, W + 2*MARGE, SOL - 336); // berge
      solBoisRoux(g);
    },
    avant(g){
      houppier(g, 40, SOL + 14, 1.45, '#4A2E1C', ['#D9662B', '#C1402E', '#E3922F']);
      houppier(g, 930, SOL + 16, 1.5, '#4A2E1C', ['#E3922F', '#C1402E', '#D9662B']);
    },
    voile(g){ vignette(g, .50); }
  }
};

/* Le platelage roux de la vallée : même dessin que la véranda, autre bois. */
function solBoisRoux(g){
  g.fillStyle = '#57381F'; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.strokeStyle = '#3B2413'; g.lineWidth = 2;
  for (let x = -MARGE; x < W + MARGE; x += 64){
    g.beginPath(); g.moveTo(x, SOL); g.lineTo(x - 10, H + MARGE); g.stroke();
  }
  const b = g.createLinearGradient(0, SOL, 0, H + MARGE);
  b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.46)');
  g.fillStyle = b; g.fillRect(-MARGE, SOL, W + 2*MARGE, H - SOL + MARGE);
  g.fillStyle = '#A0713D'; g.fillRect(-MARGE, SOL - 2, W + 2*MARGE, 3);
  g.fillStyle = 'rgba(201,162,39,.30)'; g.fillRect(-MARGE, SOL - 3, W + 2*MARGE, 1);
}

/* ────────────────  la mise en plans d'une scène  ──────────────── */

/* La bande verticale réellement peinte d'un calque. On ne recopie que celle-là
   à chaque image : la plupart des plans n'occupent qu'un tiers de la hauteur, et
   un calque vide disparaît tout à fait. Mesuré sur la vallée : 1605 lignes
   recopiées par image au lieu de 3216, soit la moitié du remplissage épargnée —
   ce qui compte sur un téléphone, où l'on paie au pixel.

   Le balayage lit un pixel sur trois en largeur : de quoi cerner une bande,
   trois fois moins cher qu'une lecture complète. Il n'a lieu qu'une fois par
   scène, à la peinture. */
function bandeUtile(o){
  let d;
  try { d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; }
  catch (e){ return { y0: 0, h: o.height }; }        // par prudence : tout le calque
  let y0 = -1, y1 = -1;
  for (let y = 0; y < o.height; y++){
    const base = y * o.width * 4;
    for (let x = 0; x < o.width; x += 3){
      if (d[base + x * 4 + 3] > 2){
        if (y0 < 0) y0 = y;
        y1 = y + 1;
        break;
      }
    }
  }
  return y0 < 0 ? null : { y0, h: y1 - y0 };
}

/* Peint une scène, un canvas par plan, et garde le tout en cache. Modifier un
   PEINTRE exige donc toujours un rechargement complet — ou `oublierScenes()`
   depuis la console, ce qui evite de perdre la partie en cours. */
const cacheScenes = {};

function scenePeinte(id){
  if (cacheScenes[id]) return cacheScenes[id];
  const peintre = PEINTRES[id] || PEINTRES.sanctuaire;
  const plans = [];
  for (const plan of PLANS){
    const trace = peintre[plan.id];
    if (!trace) continue;
    const o = document.createElement('canvas');
    o.width = W + 2*MARGE; o.height = H + 2*MARGE;
    const g = o.getContext('2d');
    g.translate(MARGE, MARGE);
    trace(g);
    const bande = bandeUtile(o);
    if (bande) plans.push({ toile: o, bande, plan });
  }
  cacheScenes[id] = plans;
  return plans;
}

/* Confort d'atelier : reprendre les pinceaux sans recharger la page. */
function oublierScenes(){
  for (const k in cacheScenes) delete cacheScenes[k];
  feuille = null;                        // le grain se règle aussi depuis la console
  if (typeof fond !== 'undefined' && fond) fond.repeindre();
}

/* ─────────────────────────  ce qui tombe du ciel  ───────────────────────── */

const TYPES_PARTICULE = {
  sakura: { n:34, forme:'petale', cols:['#F3DCE2', '#E9BFCB'],
            taille:[2.4, 5.8], vy:[.32, 1.07], amp:[10, 38], alpha:[.30, .80] },
  neige:  { n:74, forme:'flocon', cols:['#FFFFFF', '#DFE9F4', '#C9D8E8'],
            taille:[1.1, 3.0], vy:[.45, 1.55], amp:[6, 26], alpha:[.35, .90] },
  erable: { n:28, forme:'feuille', cols:['#D9662B', '#C1402E', '#E3922F', '#A8332A'],
            taille:[3.0, 7.2], vy:[.40, 1.20], amp:[16, 52], alpha:[.45, 1.0] }
};

const entre = (a, b) => a + Math.random() * (b - a);

function nouvelleParticule(type, init){
  const t = TYPES_PARTICULE[type] || TYPES_PARTICULE.sakura;
  return {
    type,
    x: Math.random() * W, y: init ? Math.random() * H : entre(-40, -12),
    vy: entre(t.vy[0], t.vy[1]),
    ph: Math.random() * 7, vph: entre(.012, .034), amp: entre(t.amp[0], t.amp[1]),
    r: Math.random() * 7, vr: (Math.random() - .5) * (t.forme === 'feuille' ? .16 : .07),
    s: entre(t.taille[0], t.taille[1]),
    a: entre(t.alpha[0], t.alpha[1]),
    col: t.cols[(Math.random() * t.cols.length) | 0]
  };
}

/* Le ciel garde toujours le même nombre de particules ; quand le décor
   change, chacune prend le nouveau type en se recyclant — la neige remplace
   les pétales par le haut, sans coupure. */
class Ciel {
  constructor(type){
    this.type = type;
    this.lot = Array.from({ length: TYPES_PARTICULE[type].n }, () => nouvelleParticule(type, true));
  }
  changer(type){
    if (type === this.type) return;
    this.type = type;
    const vise = TYPES_PARTICULE[type].n;
    while (this.lot.length < vise) this.lot.push(nouvelleParticule(type, false));
  }
  maj(){
    const vise = TYPES_PARTICULE[this.type].n;
    for (let i = this.lot.length - 1; i >= 0; i--){
      const p = this.lot[i];
      p.y += p.vy; p.ph += p.vph; p.r += p.vr;
      if (p.y > H + 18){
        if (this.lot.length > vise) this.lot.splice(i, 1);
        else this.lot[i] = nouvelleParticule(this.type, false);
      }
    }
  }
  dessin(ctx){
    ctx.save();
    for (const p of this.lot){
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.translate(p.x + Math.sin(p.ph) * p.amp, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.col;
      const f = TYPES_PARTICULE[p.type].forme;
      if (f === 'flocon'){
        ctx.beginPath(); ctx.arc(0, 0, p.s * .6, 0, 7); ctx.fill();
      } else if (f === 'feuille'){
        ctx.beginPath();
        ctx.ellipse(0, 0, p.s * .95, p.s * .6, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(60,26,14,.45)'; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.lineTo(p.s * .9, 0); ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -p.s);
        ctx.quadraticCurveTo(p.s, -p.s * .2, 0, p.s);
        ctx.quadraticCurveTo(-p.s * .9, -p.s * .2, 0, -p.s);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ─────────────────────────  le fond à l'écran  ───────────────────────── */

/* Garde la scène courante, la précédente, et le fondu entre les deux. */
/* 遊 — le regard.

   Il ne déplace pas l'arène : il ne fait que dire, entre -1 et 1, de quel côté
   penche le duel. Chaque plan en tire sa dérive selon sa profondeur. Le
   rattrapage est lent à dessein — l'estampe suit le combat de loin, elle ne le
   poursuit pas. */
let regard = 0;

/* 340 plutôt que la demi-largeur : mesure faite, un duel se tasse dans un coin
   bien plus souvent qu'il ne tient le centre — en IA contre IA, le milieu médian
   tombe vers 670, et le regard saturait alors les trois quarts du temps. Un
   diviseur large garde la dérive vivante et réserve la butée aux vrais
   acculements. */
function regardMaj(a, b){
  const vise = Math.max(-1, Math.min(1, ((a.x + b.x) / 2 - W/2) / 340));
  regard += (vise - regard) * 0.035;
}

class Fond {
  constructor(idx){
    this.idx = idx;
    this.courant = scenePeinte(SCENES[idx].id);
    this.ancien = null;
    this.fondu = 1;
    this.ciel = new Ciel(SCENES[idx].particules);
  }
  get scene(){ return SCENES[this.idx]; }
  allerA(idx){
    if (idx === this.idx) return;
    this.ancien = this.courant;
    this.idx = idx;
    this.courant = scenePeinte(SCENES[idx].id);
    this.fondu = 0;
    this.ciel.changer(SCENES[idx].particules);
  }
  suivante(){ this.allerA((this.idx + 1) % SCENES.length); }
  /* Après oublierScenes() : reprendre les calques neufs sans couper la partie. */
  repeindre(){
    this.courant = scenePeinte(SCENES[this.idx].id);
    this.ancien = null;
    this.fondu = 1;
  }
  maj(){
    if (this.fondu < 1) this.fondu = Math.min(1, this.fondu + .022);
    this.ciel.maj();
  }

  /* Un plan, à sa dérive et à sa part de secousse près. On ne recopie que la
     bande peinte, et l'ordonnée reste juste : la bande est repérée dans le
     canvas source, dont l'origine est à -MARGE de la scène. */
  static poser(ctx, calque, sx, sy){
    const { toile, bande, plan } = calque;
    const dx = regard * plan.derive + sx * plan.tremble;
    const dy = sy * plan.tremble;
    ctx.drawImage(
      toile, 0, bande.y0, toile.width, bande.h,
      -MARGE + dx, -MARGE + bande.y0 + dy, toile.width, bande.h
    );
  }

  /* `avant` choisit le côté : les plans du fond avant les combattants, ceux du
     premier plan après. Le fondu d'une scène à l'autre se fait plan par plan,
     l'ancienne dessous à pleine opacité, la neuve par-dessus en montant. */
  dessin(ctx, sx, sy, avant){
    if (this.fondu < 1 && this.ancien){
      for (const c of this.ancien) if (c.plan.avant === avant) Fond.poser(ctx, c, sx, sy);
      ctx.save();
      ctx.globalAlpha = this.fondu;
      for (const c of this.courant) if (c.plan.avant === avant) Fond.poser(ctx, c, sx, sy);
      ctx.restore();
      return;
    }
    for (const c of this.courant) if (c.plan.avant === avant) Fond.poser(ctx, c, sx, sy);
  }
}

/* ─────────────────────────  紙 — le grain du papier  ─────────────────────────

   Les aplats d'un canvas sont parfaitement lisses ; le washi ne l'est jamais.
   C'est ce qui manquait le plus : sans tooth, une estampe reste un dessin
   vectoriel. On peint donc une fois une feuille aux dimensions de l'estampe —
   moucheture claire et sombre, fibres longues, encrage inégal — et on la pose
   telle quelle sur chaque image.

   Trois partis pris :

   - **Composition normale, ni `multiply` ni `overlay`.** Ces deux modes n'ont
     presque aucun effet sur du quasi-noir, et les quatre scènes sont sombres :
     le grain aurait disparu là où il compte. Une couche à faible alpha marque
     l'ombre aussi bien que la lumière, et n'exige aucun mode de fusion exotique
     — ce qui vaut mieux sur téléphone.
   - **La feuille ne tremble ni ne dérive.** C'est le papier, pas la scène :
     l'image bouge dessous, le grain reste. C'est très exactement la métaphore
     de l'estampe, et cela permet un `drawImage` aligné, le moins cher qui soit.
   - **Le grain se pose avant le HUD.** Les jauges et les sceaux sont une
     annotation portée sur l'épreuve, pas une partie de l'impression ; du grain
     sur du texte de 11px ne serait que du bruit.

   Le tout coûte un unique aplat plein cadre par image, et 1,7 Mo une fois. */

/* Le seul bouton : force d'ensemble de la feuille. `let` a dessein, pour se
   regler a chaud en console. Compare sur les quatre decors : sans grain les
   aplats sont plastiques, au-dela de 0,8 les fibres deviennent des rayures.
   0,55 tient partout, y compris sur 夜桜, la plus sombre. */
let GRAIN = 0.55;

function peindreFeuille(){
  const o = document.createElement('canvas');
  o.width = W; o.height = H;
  const g = o.getContext('2d');

  /* 斑 — l'encrage inégal. Un bruit très basse définition, étiré à tout le
     cadre : l'interpolation en fait des nuées douces, qu'aucune boucle par
     pixel n'aurait données aussi vite. C'est ce qui sauve les grands aplats de
     ciel de leur platitude. */
  const nuee = document.createElement('canvas');
  nuee.width = 34; nuee.height = 16;
  const ng = nuee.getContext('2d');
  const nim = ng.createImageData(34, 16);
  for (let i = 0; i < 34 * 16; i++){
    const d = nim.data, k = i * 4, clair = Math.random() < .5;
    d[k]     = clair ? 244 : 26;
    d[k + 1] = clair ? 234 : 20;
    d[k + 2] = clair ? 206 : 16;
    d[k + 3] = Math.random() * 22;
  }
  ng.putImageData(nim, 0, 0);
  g.drawImage(nuee, 0, 0, W, H);

  /* 目 — le grain fin, en tuile. À cette finesse la répétition est invisible,
     et une tuile de 128 coûte trente fois moins qu'une feuille entière peinte
     pixel à pixel. Deux tiers des points restent vides : c'est ce vide qui
     empêche le grain de virer au voile gris. */
  const T = 128;
  const tuile = document.createElement('canvas');
  tuile.width = T; tuile.height = T;
  const tg = tuile.getContext('2d');
  const tim = tg.createImageData(T, T);
  for (let i = 0; i < T * T; i++){
    const d = tim.data, k = i * 4, r = Math.random();
    if (r < .30){                       // la fibre claire du papier, qui accroche
      d[k] = 246; d[k + 1] = 238; d[k + 2] = 214; d[k + 3] = 8 + Math.random() * 24;
    } else if (r < .56){                // le creux, où l'encre s'accumule
      d[k] = 24;  d[k + 1] = 18;  d[k + 2] = 14;  d[k + 3] = 6 + Math.random() * 18;
    }
  }
  tg.putImageData(tim, 0, 0);
  g.fillStyle = g.createPattern(tuile, 'repeat');
  g.fillRect(0, 0, W, H);

  /* 繊維 — les fibres longues. Le washi en montre toujours quelques-unes, à
     peine, presque couchées. Ce sont elles qui disent « papier » plutôt que
     « bruit numérique ». */
  g.lineCap = 'round';
  for (let i = 0; i < 44; i++){
    const x = Math.random() * W, y = Math.random() * H;
    const l = 40 + Math.random() * 180, pente = (Math.random() - .5) * 15;
    g.strokeStyle = Math.random() < .6 ? 'rgba(246,238,214,.11)' : 'rgba(26,20,15,.10)';
    g.lineWidth = Math.random() < .8 ? 1 : 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + l / 2, y + pente, x + l, y + pente * .35);
    g.stroke();
  }
  return o;
}

/* Peinte à la première image, puis gardée. `oublierScenes()` la jette aussi :
   régler le grain se fait ainsi depuis la console, sans recharger. */
let feuille = null;

function grainPapier(ctx){
  if (!feuille) feuille = peindreFeuille();
  ctx.save();
  ctx.globalAlpha = GRAIN;
  ctx.drawImage(feuille, 0, 0);
  ctx.restore();
}
