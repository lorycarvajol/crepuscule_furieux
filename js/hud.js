/* hud.js — tout ce qui se pose par-dessus la scène : jauges, sceau du
   chronomètre, cartouches d'annonce. Rien ici ne modifie l'état du jeu. */

const CHIFFRES = ['一', '二', '三', '四', '五'];
const chiffre = n => CHIFFRES[n - 1] || n;

function paraPath(ctx, px, w, y, h, biais, droite){
  ctx.beginPath();
  if (droite){
    ctx.moveTo(px, y); ctx.lineTo(px + w, y);
    ctx.lineTo(px + w + biais, y + h); ctx.lineTo(px + biais, y + h);
  } else {
    ctx.moveTo(px + biais, y); ctx.lineTo(px + w + biais, y);
    ctx.lineTo(px + w, y + h); ctx.lineTo(px, y + h);
  }
  ctx.closePath();
}

/* La jauge de vigueur. `pastilles` vaut 0 en entraînement (pas de décompte)
   et le nombre de manches à gagner sinon. */
function jauge(ctx, x, y, f, droite, pastilles){
  const L = 330, h = 15, biais = 7;
  const px = droite ? x - L : x;

  paraPath(ctx, px, L, y, h, droite ? -biais : biais, droite);
  ctx.fillStyle = 'rgba(20,16,14,.72)'; ctx.fill();

  ctx.save();
  ctx.clip();
  const w = L * Math.max(0, f.part);
  ctx.fillStyle = f.part > 0.30 ? f.teinte : '#D8534F';
  ctx.fillRect(droite ? x - w - biais : px - biais, y, w + biais * 2, h);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(droite ? x - w - biais : px - biais, y, w + biais * 2, 4);
  ctx.restore();

  paraPath(ctx, px, L, y, h, droite ? -biais : biais, droite);
  ctx.strokeStyle = 'rgba(201,162,39,.55)'; ctx.lineWidth = 1; ctx.stroke();

  // 紋 — l'emblème et le nom
  ctx.textAlign = droite ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  const nx = droite ? x : px;
  ctx.fillStyle = f.teinte;
  ctx.font = '400 20px ' + MINCHO;
  ctx.fillText(f.mon, nx, y - 9);
  const lm = ctx.measureText(f.mon).width;
  ctx.fillStyle = WASHI;
  ctx.font = '500 12px ' + GOTHIC;
  const ancien = ctx.letterSpacing;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillText(f.nom.toUpperCase(), droite ? nx - lm - 9 : nx + lm + 9, y - 11);
  if ('letterSpacing' in ctx) ctx.letterSpacing = ancien || '0px';

  // 必殺 — les deux sceaux de recharge, à l'extrémité intérieure de la jauge
  f.speciaux.forEach((s, i) => {
    const bx = (droite ? x - L + 4 : px + L - 40) + i * 20;
    const by = y + h + 6, c = 16;
    const pret = f.pret(i);

    ctx.fillStyle = 'rgba(20,16,14,.72)';
    ctx.fillRect(bx, by, c, c);
    ctx.fillStyle = 'rgba(201,162,39,.22)';         // remplissage par le bas
    ctx.fillRect(bx, by + c * (1 - pret), c, c * pret);
    ctx.strokeStyle = pret >= 1 ? 'rgba(201,162,39,.85)' : 'rgba(201,162,39,.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + .5, by + .5, c - 1, c - 1);

    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = pret >= 1 ? WASHI : 'rgba(233,220,194,.34)';
    ctx.font = '400 11px ' + MINCHO;
    ctx.fillText(s.mon.slice(0, 1), bx + c/2, by + c/2 + 1);
    ctx.restore();
  });

  // 星 — les manches gagnées
  for (let i = 0; i < pastilles; i++){
    const cx = droite ? x - 8 - i*19 : px + 8 + i*19;
    const cy = y + h + 14;
    ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, 7);
    ctx.fillStyle = i < f.manches ? SHU : 'rgba(233,220,194,.13)';
    ctx.fill();
    if (i < f.manches){
      ctx.strokeStyle = 'rgba(201,162,39,.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.stroke();
    }
  }
  ctx.textAlign = 'left';
}

/* Le sceau du chronomètre. Sans chrono (entraînement), il porte 稽 au lieu
   d'un décompte. */
function sceauChrono(ctx, texte){
  ctx.save();
  ctx.translate(W/2, 46);
  ctx.fillStyle = SHU;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-28, -28, 56, 56, 4); else ctx.rect(-28, -28, 56, 56);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243,233,214,.42)'; ctx.lineWidth = 1;
  ctx.strokeRect(-23.5, -23.5, 47, 47);
  ctx.fillStyle = WASHI;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const kanji = typeof texte === 'string';
  ctx.font = kanji ? '400 30px ' + MINCHO
                   : '500 27px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(texte, 0, kanji ? 1 : 2);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

/* Le cartouche d'annonce : kanji, traduction française, et une invite
   optionnelle — le cartouche s'agrandit pour la contenir plutôt que de la
   laisser flotter sur les combattants. */
function grandTexte(ctx, kanji, latin, invite){
  ctx.save();
  ctx.textAlign = 'center';

  ctx.font = '400 78px ' + MINCHO;
  const l = ctx.measureText(kanji).width;
  ctx.font = '400 15px ' + GOTHIC;
  const ll = ctx.measureText(latin).width;
  let li = 0;
  if (invite){ ctx.font = '400 13px ' + GOTHIC; li = ctx.measureText(invite).width; }

  const larg = Math.max(l + 52, ll + 44, li + 44);
  const bas = invite ? 60 : 26;
  ctx.fillStyle = 'rgba(23,19,16,.46)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(W/2 - larg/2, H/2 - 82, larg, 82 + bas, 3);
  else ctx.rect(W/2 - larg/2, H/2 - 82, larg, 82 + bas);
  ctx.fill();

  ctx.font = '400 78px ' + MINCHO;
  ctx.fillStyle = SHU;
  ctx.fillText(kanji, W/2 + 2, H/2 + 2);
  ctx.fillStyle = WASHI;
  ctx.fillText(kanji, W/2, H/2);

  ctx.font = '400 15px ' + GOTHIC;
  ctx.fillStyle = WASHI;
  ctx.fillText(latin, W/2, H/2 + 24);

  ctx.strokeStyle = 'rgba(201,162,39,.45)'; ctx.lineWidth = 1;
  ctx.beginPath();
  const ry = H/2 + (invite ? 36 : 34), rl = invite ? larg/2 - 14 : l/2 + 46;
  ctx.moveTo(W/2 - rl, ry); ctx.lineTo(W/2 + rl, ry);
  ctx.stroke();

  if (invite){
    ctx.font = '400 13px ' + GOTHIC;
    ctx.fillStyle = 'rgba(233,220,194,.62)';
    ctx.fillText(invite, W/2, H/2 + 54);
  }
  ctx.restore();
}

/* Le bandeau discret qui nomme le décor courant, en bas à droite. */
function signatureDecor(ctx, scene, opacite){
  if (opacite <= 0) return;
  ctx.save();
  ctx.globalAlpha = opacite;
  ctx.textAlign = 'right';
  ctx.fillStyle = WASHI;
  ctx.font = '400 15px ' + MINCHO;
  ctx.fillText(scene.mon, W - 24, H - 34);
  ctx.font = '400 11px ' + GOTHIC;
  ctx.fillStyle = 'rgba(233,220,194,.68)';
  ctx.fillText(scene.nom, W - 24, H - 18);
  ctx.restore();
  ctx.textAlign = 'left';
}
