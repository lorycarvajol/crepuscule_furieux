/* donnees.js — les constantes du jeu : dimensions, palette, coups,
   combattants, décors et modes. Aucun code de rendu ici. */

const W = 960, H = 440, SOL = 372, G = 0.9;

const MINCHO = '"Yu Mincho","Hiragino Mincho ProN","MS Mincho","Songti SC",serif';
const GOTHIC = '"Yu Gothic UI","Hiragino Kaku Gothic ProN","Segoe UI",system-ui,sans-serif';
const WASHI = '#EFE4CE', KIN = '#C9A227', SHU = '#C7452E';

/* Les deux coups ordinaires. `porte` et `recover` sont ensuite modulés par
   l'allonge et la hâte du combattant, si bien qu'un même coup ne se joue pas
   pareil selon qui le porte. `geste` nomme la posture à dessiner. */
const ATK = {
  poing: { geste:'poing', startup:4, active:4, recover:9,  dmg:6,  porte:52, haut:-70, ep:16, stun:15, recul:3.2, secousse:2 },
  pied:  { geste:'pied',  startup:9, active:5, recover:20, dmg:14, porte:70, haut:-44, ep:20, stun:26, recul:8.5, secousse:6 }
};

/* 力士 — le roster.
   vitesse  : déplacement au sol
   force    : multiplicateur de dégâts
   vigueur  : points de vie
   saut     : impulsion verticale
   parade   : part des dégâts encaissée en garde (plus bas = meilleure garde)
   allonge  : multiplicateur de portée des coups
   hate     : multiplicateur du temps de récupération (plus bas = plus vif)   */
const PERSONNAGES = [
  {
    id:'kai', nom:'Kaï', mon:'藍', lecture:'ai', epithete:'la lame patiente',
    teinte:'#2E6C8E', ombre:'#17415A', ruban:'#EFE4CE',
    vitesse:3.9, force:0.95, vigueur:100, saut:15.2, parade:0.18, allonge:1.00, hate:1.00,
    fort:'Aucun trou dans sa garde : il encaisse, il rend, il attend.',
    faible:'Ne domine nulle part — il faut aller chercher la victoire.'
  },
  {
    id:'brann', nom:'Brann', mon:'朱', lecture:'shu', epithete:'le poing de forge',
    teinte:'#C7452E', ombre:'#84271A', ruban:'#221A14',
    vitesse:3.2, force:1.18, vigueur:104, saut:14.2, parade:0.20, allonge:1.00, hate:1.18,
    fort:'Chaque coup mord : deux pieds bien placés changent la manche.',
    faible:'Lent à se replacer — un coup manqué se paie cher.'
  },
  {
    id:'yuki', nom:'Yuki', mon:'雪', lecture:'yuki', epithete:'la neige qui tourne',
    teinte:'#A9BFD4', ombre:'#5C7791', ruban:'#C7452E',
    vitesse:4.9, force:0.74, vigueur:84, saut:17.0, parade:0.30, allonge:0.92, hate:0.78,
    fort:'Vive et haute : elle enchaîne avant que l\'autre ne se relève.',
    faible:'Frêle, et sa garde tient mal — elle ne survit pas à l\'échange.'
  },
  {
    id:'goro', nom:'Goro', mon:'岩', lecture:'iwa', epithete:'la pierre du seuil',
    teinte:'#6E7B4F', ombre:'#3E4A2A', ruban:'#C9A227',
    vitesse:2.7, force:1.06, vigueur:130, saut:12.8, parade:0.09, allonge:1.05, hate:1.22,
    fort:'Immense réserve et garde de granit : il use l\'adversaire.',
    faible:'Pesant et bas — on lui tourne autour, on le saute.'
  },
  {
    id:'ren', nom:'Ren', mon:'蓮', lecture:'ren', epithete:'le lotus qui coupe',
    teinte:'#8C6BA8', ombre:'#4E3866', ruban:'#EFE4CE',
    vitesse:3.6, force:0.86, vigueur:94, saut:15.6, parade:0.19, allonge:1.20, hate:0.86,
    fort:'Touche de plus loin que tout le monde et se replace vite.',
    faible:'Frappe sans poids : il lui faut beaucoup de coups pour conclure.'
  }
];

const parId = id => PERSONNAGES.find(p => p.id === id) || PERSONNAGES[0];

/* 必殺 — deux coups spéciaux par combattant, tenus au même clavier que le
   reste : garde + poing pour le premier, garde + pied pour le second. On ne
   les lance que les pieds au sol.

   L'équilibre ne tient pas aux dégâts seuls mais à trois freins qui jouent
   ensemble, et c'est là qu'il faut régler plutôt que dans `dmg` :

   1. `recharge` — le nombre d'images avant de pouvoir le rejouer. La règle
      suivie ici : environ 13 images par point de dégât réellement infligé
      (`dmg` × `force` du personnage). Un gros coup revient donc rarement.
   2. l'ouverture — `startup` long et `recover` long : manqué, un spécial se
      punit toujours. Aucun ne descend sous 6 images d'armement.
   3. la spécialité — chacun ne règle qu'un problème (approcher, punir un
      saut, tenir l'échange, toucher de loin), jamais tous.

   Les dégâts bruts suivent la `force` du personnage, comme les coups
   ordinaires : Yuki et Ren frappent peu mais reviennent vite, Goro et Brann
   frappent lourd et attendent longtemps. C'est voulu — le spécial prolonge
   la fiche, il ne la corrige pas.

   Champs optionnels lus par le moteur :
     elan     impulsion horizontale au départ (défaut 1.4, comme un coup ordinaire)
     bond     impulsion verticale — le coup décolle
     coups    nombre de touches, avec `cadence` images entre deux
     armure   le coup s'arme sans se laisser interrompre ; `absorbe` est la
              part des dégâts encaissée pendant l'armement
     esquive  intangible pendant l'armement (le coup adverse traverse)
     perce    multiplie les dégâts passant la garde adverse                */
const SPECIAUX = {
  kai: [
    { id:'kai0', nom:'L\'eau calme', mon:'静水', lecture:'seisui', geste:'poing',
      resume:'Encaisse le coup sans broncher, puis le rend.',
      startup:9, active:3, recover:26, dmg:20, porte:58, haut:-62, ep:22,
      stun:34, recul:9, secousse:7, elan:2, armure:1, absorbe:0.30,
      aura:'#8FC3DA', recharge:270 },
    { id:'kai1', nom:'L\'éclair unique', mon:'一閃', lecture:'issen', geste:'pied',
      resume:'Un pas glissé, une remontée qui cueille l\'adversaire en l\'air.',
      startup:12, active:4, recover:24, dmg:24, porte:74, haut:-80, ep:34,
      stun:30, recul:10, secousse:8, elan:9,
      aura:'#EFE4CE', recharge:330 }
  ],
  brann: [
    { id:'brann0', nom:'La masse de fer', mon:'鉄槌', lecture:'tettsui', geste:'poing',
      resume:'Lent à tomber, mais la garde ne le retient qu\'à moitié.',
      startup:14, active:5, recover:30, dmg:22, porte:62, haut:-56, ep:30,
      stun:34, recul:12, secousse:9, elan:6, perce:1.6,
      aura:'#E8763F', recharge:360 },
    { id:'brann1', nom:'La gerbe d\'étincelles', mon:'火花', lecture:'hibana', geste:'pied',
      resume:'Deux frappes coup sur coup : la première ouvre, la seconde entre.',
      startup:11, active:16, recover:24, dmg:9, porte:58, haut:-48, ep:24,
      stun:14, recul:2.4, secousse:5, coups:2, cadence:8,
      aura:'#F0A63C', recharge:300 }
  ],
  yuki: [
    { id:'yuki0', nom:'La danse de neige', mon:'舞雪', lecture:'maiyuki', geste:'poing',
      resume:'Trois touches légères qui clouent l\'adversaire sur place.',
      startup:6, active:16, recover:22, dmg:6, porte:50, haut:-58, ep:22,
      stun:11, recul:1.4, secousse:3, elan:3, coups:3, cadence:5,
      aura:'#DCEBF6', recharge:220 },
    // la roue frappe sous elle pendant le bond : `haut` est mesuré depuis ses
    // pieds à elle, qui sont en l'air — d'où une boîte basse et très épaisse
    { id:'yuki1', nom:'La roue de glace', mon:'氷輪', lecture:'hyorin', geste:'pied',
      resume:'Un bond tournoyant qui franchit la distance et retombe sur la garde.',
      startup:8, active:8, recover:20, dmg:17, porte:66, haut:-18, ep:64,
      stun:26, recul:7, secousse:6, elan:8, bond:11,
      aura:'#BFD8EA', recharge:250 }
  ],
  goro: [
    { id:'goro0', nom:'L\'immobile', mon:'不動', lecture:'fudo', geste:'poing',
      resume:'S\'arme sans reculer d\'un pouce, quitte à prendre le coup.',
      startup:16, active:5, recover:30, dmg:23, porte:60, haut:-50, ep:34,
      stun:36, recul:13, secousse:10, elan:0, armure:1, absorbe:0.75,
      aura:'#C9A227', recharge:360 },
    { id:'goro1', nom:'Le grondement', mon:'地鳴り', lecture:'jinari', geste:'pied',
      resume:'Une onde qui court au ras du sol, très loin — mais qui se saute.',
      startup:14, active:8, recover:28, dmg:15, porte:128, haut:-16, ep:30,
      stun:30, recul:7, secousse:12, elan:0, perce:1.4,
      aura:'#A88B4A', recharge:320 }
  ],
  ren: [
    { id:'ren0', nom:'Le pas du lotus', mon:'蓮歩', lecture:'renpo', geste:'poing',
      resume:'Glisse au travers du coup adverse et ressort en estoc.',
      startup:10, active:4, recover:24, dmg:16, porte:62, haut:-58, ep:20,
      stun:28, recul:8, secousse:5, elan:11, esquive:1,
      aura:'#C7A8DC', recharge:250 },
    { id:'ren1', nom:'La fleur lointaine', mon:'遠花', lecture:'enka', geste:'pied',
      resume:'Un balayage démesuré : peu de poids, mais nul n\'est hors d\'atteinte.',
      startup:13, active:6, recover:30, dmg:13, porte:96, haut:-50, ep:34,
      stun:26, recul:6, secousse:6, elan:3,
      aura:'#D8BCE8', recharge:280 }
  ]
};

/* Le libellé des deux entrées, dans l'ordre du tableau ci-dessus. */
const SPE_ENTREES = ['Garde + poing', 'Garde + pied'];
const speciauxDe = id => SPECIAUX[id] || [];

/* Les barres de la fiche : ce que le joueur lit avant de choisir.
   `val` ramène chaque statistique sur 0..1, `inverse` pour celles où
   « moins » vaut « mieux ». */
const JAUGES_FICHE = [
  { cle:'vitesse', nom:'Vitesse', min:2.5, max:5.0 },
  { cle:'force',   nom:'Force',   min:0.70, max:1.20 },
  { cle:'vigueur', nom:'Vigueur', min:80, max:132 },
  { cle:'allonge', nom:'Allonge', min:0.90, max:1.22 },
  { cle:'parade',  nom:'Garde',   min:0.32, max:0.08 },   // inversée
  { cle:'hate',    nom:'Reprise', min:1.25, max:0.75 }    // inversée
];

/* 対戦形式 — les modes. `manchesPourGagner` à 0 signifie « pas de score ». */
const MODES = [
  {
    id:'duel', nom:'Duel', mon:'決闘',
    resume:'Premier à deux manches. Soixante secondes par manche.',
    manchesPourGagner:2, chrono:60, deuxJoueurs:true
  },
  {
    id:'survie', nom:'Survie', mon:'生存',
    resume:'Les cinq combattants, l\'un après l\'autre. Tu ne récupères qu\'un tiers de ta vigueur entre deux.',
    manchesPourGagner:1, chrono:75, deuxJoueurs:false
  },
  {
    id:'entrainement', nom:'Entraînement', mon:'稽古',
    resume:'Sans chrono ni décompte. La vigueur remonte seule : le temps de trouver ses distances.',
    manchesPourGagner:0, chrono:0, deuxJoueurs:true
  }
];
const parModeId = id => MODES.find(m => m.id === id) || MODES[0];

const NIVEAUX = [
  { id:0, nom:'Tranquille', mon:'静' },
  { id:1, nom:'Normal',     mon:'常' },
  { id:2, nom:'Sévère',     mon:'厳' }
];

/* 背景 — les décors. L'ordre est celui de la rotation : le fond change à
   chaque manche, avec un fondu. `particules` nomme ce qui tombe du ciel. */
const SCENES = [
  { id:'sanctuaire', nom:'Le sanctuaire au crépuscule', mon:'黄昏の社', particules:'sakura' },
  { id:'cerisiers',  nom:'La nuit des cerisiers',       mon:'夜桜',     particules:'sakura' },
  { id:'col',        nom:'Le col enneigé',              mon:'雪の峠',   particules:'neige'  },
  { id:'erables',    nom:'La vallée des érables',       mon:'紅葉の谷', particules:'erable' }
];

/* ─────────────────────────  骨 — le squelette et ses poses  ─────────────────

   Les postures étaient écrites en dur, un `moveTo/lineTo` par état : d'où des
   coups qui passaient de « bras plié » à « bras tendu » sans rien entre les
   deux. Elles sont maintenant des angles d'articulations, que le dessin
   interpole — ce qui donne l'armement, l'accompagnement et le dépassement,
   les trois choses qui font qu'un coup se sent partir et arriver.

   Les valeurs ci-dessous ont été relevées sur l'ancien dessin, pas réinventées :
   la silhouette est la même, elle sait seulement bouger.

   Convention d'angle : **degrés depuis la verticale basse, positifs vers
   l'avant**. 0 pend le long du corps, 90 pointe droit devant, 180 lève.
   Un membre s'écrit `[épaule, coude]` ou `[hanche, genou]`, avec un troisième
   terme facultatif : l'étirement.

   `hanche` abaisse (positif) ou relève le bassin — le souffle au repos, le
   tassement de la garde. `buste` penche le torse, positif vers l'avant.
   `tete` incline la tête et ses rubans. */

const OS = { cuisse: 18.5, tibia: 16.5, bras: 12.7, avantBras: 12.6 };

/* L'étirement des deux poses de frappe, et donc la référence de « pleine
   extension » : c'est à cette valeur que l'allonge de la fiche agit tout à
   fait sur le membre. Voir `chaine()`. */
const ETIRE_PLEIN = 1.9;

const POSES = {

  /* 構え — la garde, dont tout part et où tout revient */
  garde:   { hanche: 0, buste:  0, tete:  0,
             brasAv: [ 39, -18], brasAr: [-39,  18],
             jambeAv: [ 18,  14], jambeAr: [-13, -14] },

  /* 呼吸 — le souffle : la garde monte et descend à peine */
  souffle: { hanche: 2, buste: -1, tete:  1,
             brasAv: [ 42, -15], brasAr: [-42,  20],
             jambeAv: [ 17,  13], jambeAr: [-12, -13] },

  /* 歩 — le pas est un chassé, pas une marche : la garde ne se défait jamais.
     Les deux clés sont les deux extrêmes, que le dessin fait battre. */
  marcheA: { hanche: 1, buste:  3, tete:  0,
             brasAv: [ 24, -10], brasAr: [-52,  26],
             jambeAv: [ 30,  20], jambeAr: [-25, -18] },
  marcheB: { hanche:-1, buste:  3, tete:  0,
             brasAv: [ 50, -24], brasAr: [-28,  12],
             jambeAv: [  9,   8], jambeAr: [ -6,  -9] },

  /* 跳 — en l'air, les jambes se ramassent */
  saut:    { hanche: 4, buste:  6, tete: -3,
             brasAv: [ 58, -34], brasAr: [-58,  28],
             jambeAv: [ 45,  31], jambeAr: [-41,  34] },

  /* 守 — la garde basse. Le bassin descend pour de bon : `haut` valait déjà 74
     au lieu de 94 pendant la garde, mais le dessin, lui, ne se tassait pas. */
  block:   { hanche: 8, buste: -5, tete:  2,
             brasAv: [ 58,  52], brasAr: [-48, -40],
             jambeAv: [ 48,  32], jambeAr: [-45, -30] },

  /* 被弾 — encaisser : le buste part en arrière, les appuis se calent */
  touche:  { hanche: 2, buste: -8, tete: -6,
             brasAv: [-14, -45], brasAr: [-56, -18],
             jambeAv: [ 28,  24], jambeAr: [-30, -26] },

  /* 倒 — à terre. Le corps entier bascule par ailleurs ; ici il ne reste
     qu'à laisser les membres retomber. */
  ko:      { hanche: 6, buste:  4, tete:  8,
             brasAv: [ 30, -46], brasAr: [-34, -56],
             jambeAv: [ 34,  26], jambeAr: [-16, -34] },

  /* 拳 — le poing, en trois temps.
     溜め : le poing se recule et le buste se ferme — c'est l'armement qui
     rend la frappe lisible, et il n'existait pas. */
  poingArme:   { hanche: 2, buste:-11, tete: -2,
                 brasAv: [-32, -62], brasAr: [ 48,  22],
                 jambeAv: [ 25,  21], jambeAr: [-24, -20] },
  /* 打 : le bras s'étire pour atteindre la portée réelle du coup. L'étirement
     est assumé — c'est le « smear » du dessin animé, et sans lui un bras long
     de 25px ne saurait pas porter à 54.

     88 et non 90 : `ELAN` dépasse sa cible d'environ 9 %, soit ici une dizaine
     de degrés. Viser 88 fait culminer le poing juste au-dessus de l'horizontale
     puis retomber au niveau de la poitrine — un direct qui claque. Viser 92
     l'envoyait à hauteur de tête, et le coup se lisait comme un crochet. La
     clé est posée pour que le dépassement tombe juste, pas la pose finale. */
  poingFrappe: { hanche: 2, buste:  9, tete:  3,
                 brasAv: [ 88,  88, 1.9], brasAr: [-52, -22],
                 jambeAv: [ 30,  24], jambeAr: [-26, -21] },
  /* 戻 : le geste file au-delà avant de se ranger */
  poingRetour: { hanche: 1, buste:  3, tete:  1,
                 brasAv: [ 26, -34], brasAr: [-34,  12],
                 jambeAv: [ 22,  18], jambeAr: [-18, -16] },

  /* 蹴 — le pied. 溜め : le genou monte, le pied se replie sous la cuisse,
     le buste part en arrière pour faire contrepoids. */
  piedArme:    { hanche: 0, buste:-15, tete: -4,
                 brasAv: [-24, -52], brasAr: [-62, -14],
                 jambeAv: [ 60, -20], jambeAr: [-14, -11] },
  piedFrappe:  { hanche: 0, buste:-17, tete: -5,
                 brasAv: [-34, -64], brasAr: [-72, -24],
                 jambeAv: [103, 105, 1.9], jambeAr: [-18, -14] },
  piedRetour:  { hanche: 1, buste: -9, tete: -2,
                 brasAv: [-14, -44], brasAr: [-58, -14],
                 jambeAv: [ 42,  22], jambeAr: [-20, -16] }
};
