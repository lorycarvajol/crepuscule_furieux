/* ia.js — l'adversaire.
   Le cerveau raisonne en « plans » tenus quelques images, pour que ses
   décisions se lisent au lieu de trembler d'une image à l'autre. Il tient
   compte de son propre personnage : une longue allonge cherche la mi-distance,
   un lourd garde plus volontiers, un rapide harcèle de près. */

function cerveau(moi, foe, niveau){
  const d = Math.abs(foe.x - moi.x);
  const inp = { gauche:false, droite:false, saut:false, garde:false, poing:false, pied:false };
  moi.feu = false;

  // 見切り — lire le départ du coup adverse et lever la garde
  if (foe.st === 'attaque' && foe.t <= foe.atk.startup + 1 && d < 130
      && Math.random() < [0.05, 0.18, 0.38][niveau]){
    moi.plan = 'garde'; moi.pt = 16;
  }

  if (moi.pt > 0) moi.pt--;
  else {
    const r = Math.random();
    // la portée utile dépend de l'allonge : Ren attaque d'où Goro ne touche pas
    const portee = 100 * moi.allonge;
    const gardeVolontiers = moi.parade < 0.15;    // une garde solide invite à s'en servir
    const vif = moi.vitesse > 4.2;

    if (d > portee * 1.9){ moi.plan = 'avance'; moi.pt = 18; }
    else if (d > portee){
      moi.plan = r < 0.48 ? 'avance' : r < 0.72 ? 'pied' : r < 0.84 ? 'saut' : 'attente';
      moi.pt = 14; moi.feu = true;
    } else {
      moi.plan = r < 0.40 ? 'poing'
               : r < 0.58 ? 'pied'
               : r < (gardeVolontiers ? 0.80 : 0.72) ? 'garde'
               : r < 0.88 ? 'recule' : 'avance';
      moi.pt = vif ? 9 : 13; moi.feu = true;
    }
    if (niveau === 0 && Math.random() < 0.4){ moi.plan = 'attente'; moi.pt = 26; }
    if (niveau === 2 && d < 70 && Math.random() < 0.3){ moi.plan = 'poing'; moi.pt = 8; moi.feu = true; }

    // 必殺 — un spécial rechargé se tente si la distance lui convient, et
    // d'autant plus volontiers que le niveau est élevé. La portée demandée
    // est celle du coup lui-même : l'onde de Goro part de loin, l'estoc
    // de Ren se lance à mi-distance.
    if (!moi.air){
      const i = Math.random() < 0.5 ? 0 : 1;
      const s = moi.special(i);
      if (s && d < s.porte * moi.allonge + 26 && Math.random() < [0.05, 0.14, 0.26][niveau]){
        moi.plan = i === 0 ? 'spe0' : 'spe1';
        moi.pt = 10; moi.feu = true;
      }
    }
  }

  const vers = foe.x > moi.x ? 1 : -1;
  if (moi.plan === 'avance'){ if (vers > 0) inp.droite = true; else inp.gauche = true; }
  if (moi.plan === 'recule'){ if (vers > 0) inp.gauche = true; else inp.droite = true; }
  if (moi.plan === 'garde') inp.garde = true;
  if (moi.plan === 'saut' && moi.feu) inp.saut = true;
  if (moi.plan === 'poing' && moi.feu) inp.poing = true;
  if (moi.plan === 'pied' && moi.feu) inp.pied = true;
  // le spécial se demande comme au clavier : la garde tenue, plus la frappe
  if (moi.plan === 'spe0' && moi.feu){ inp.garde = true; inp.poing = true; }
  if (moi.plan === 'spe1' && moi.feu){ inp.garde = true; inp.pied = true; }
  return inp;
}
