# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Le code, les identifiants et les commentaires sont en français. Garder cette langue pour toute nouvelle contribution.

## Le projet

« Duel au crépuscule » — un jeu de combat 2D en canvas, sans dépendance, sans build. Direction visuelle assumée : estampe ukiyo-e au crépuscule. La page est le papier washi, le cadre `.estampe` est l'estampe, et le menu comme le combat s'affichent dans ce même cadre.

## Lancer et vérifier

Aucun gestionnaire de paquets, aucun build, aucune suite de tests. Ouvrir `index.html` suffit.

```bash
python -m http.server 8137      # nécessaire pour piloter le jeu depuis Chrome
```

Deux contraintes d'outillage à connaître avant de perdre du temps :

- **L'extension Chrome refuse les URL `file://`.** Toute vérification au navigateur passe par le serveur local ci-dessus.
- **Un onglet en arrière-plan gèle `requestAnimationFrame`.** Le jeu paraît figé alors que la logique est saine. Pour tester de façon déterministe, appeler `boucle()` à la main depuis la console — c'est la méthode fiable :

```js
demarrer({mode:'duel', adversaire:'ia', niveau:1, p1:'ren', p2:'goro'});
for (let i = 0; i < 500; i++) boucle();     // 500 images de combat
gel = 1e6; dessiner();                       // fige une pose pour la capturer
```

`gel` (l'arrêt sur image des impacts) court-circuite la boucle : la mettre à une grande valeur immobilise entièrement la scène sans casser l'état — pratique pour inspecter une frame d'attaque précise.

## Architecture

### Scripts classiques, pas de modules ES

`index.html` charge les sept fichiers de `js/` dans un ordre qui compte. Ce sont des `<script>` classiques **délibérément** : les modules ES casseraient l'ouverture par double-clic (CORS sur `file://`). Les `const`/`let` de premier niveau partagent l'environnement lexical global, ce qui tient lieu d'imports.

Ordre : `donnees` → `decor` → `combattant` → `ia` → `hud` → `menu` → `jeu`. Un nouveau fichier doit être inséré à sa place dans la chaîne de dépendances.

### Où vit quoi

- `donnees.js` — toutes les constantes réglables : `ATK`, `SPECIAUX`, `PERSONNAGES`, `MODES`, `NIVEAUX`, `SCENES`, `JAUGES_FICHE`. C'est le fichier à ouvrir pour un ajustement d'équilibrage ou de contenu.
- `decor.js` — pinceaux réutilisables (`montagne`, `torii`, `houppier`, `lanterne`, `pin`…), les quatre `PEINTRES`, les particules (`Ciel`) et le fondu entre scènes (`Fond`).
- `combattant.js` — la classe, la physique (`maj`), la séparation, les collisions (`frappe`) et le dessin.
- `jeu.js` — **le seul fichier qui modifie l'état de la partie**. Entrées, machine à états, modes, boucle.

### Repères du canvas

Espace logique fixe de `W`×`H` = 960×440, mis à l'échelle par le CSS. `SOL = 372` est la ligne de sol : tout combattant y a son origine, pieds compris. Les peintres de décor reçoivent un contexte déjà translaté de `(20, 20)` et doivent déborder de 20px de chaque côté — sans quoi la secousse d'impact découvre les bords.

### Tout est en images, pas en secondes

Pas de delta time : 60 im/s est supposé partout. `chrono` est en images (`mode.chrono * 60`), comme `stun`, `startup`, `active`, `recover`. Ne pas introduire de temps réel sans revoir l'ensemble.

### Les scènes sont pré-peintes et mises en cache

`scenePeinte(id)` peint une scène une fois dans un canvas hors écran, puis la garde dans `cacheScenes`. Chaque image se contente d'un `drawImage`. Conséquence : **modifier un `PEINTRE` exige un rechargement complet**, le cache ne s'invalide pas tout seul.

### Les coups spéciaux

Chaque combattant en a deux, décrits dans `SPECIAUX` (`donnees.js`), déclenchés
par **garde + poing** et **garde + pied**, au sol uniquement. L'IA les demande
par le même chemin — elle pose `garde` et `poing` dans le même objet d'entrée,
il n'y a pas de canal séparé.

Un descripteur de spécial est un descripteur de coup ordinaire enrichi. Les
champs optionnels que le moteur sait lire : `elan` (impulsion horizontale au
départ), `bond` (le coup décolle), `coups` + `cadence` (frappes multiples),
`armure` + `absorbe` (s'arme sans se laisser interrompre, en encaissant une
part des dégâts), `esquive` (intangible pendant l'armement), `perce` (multiplie
ce qui passe la garde). Ajouter un spécial sans nouveau champ ne demande donc
qu'une entrée de données, plus un pinceau.

Trois conséquences à connaître :

- **`f.atk` porte le descripteur lui-même**, plus une clé de `ATK`. D'où
  `A.geste` (`'poing'` / `'pied'`) pour choisir la posture à dessiner, et non
  une comparaison sur le nom du coup.
- **`recharge` est le vrai levier d'équilibrage**, pas `dmg` : environ 13 images
  par point de dégât réellement infligé (`dmg` × `force`). Les dix coups tiennent
  ainsi dans une bande de 2 à 3,7 dégâts par seconde soutenus.
- **Le dessin d'un spécial vit dans `PINCEAUX_SPE`** (`combattant.js`), une
  fonction par coup, peignant dans le repère du combattant (origine aux pieds,
  x vers l'avant, miroir déjà posé). `donnees.js` ne contient que les nombres,
  la couleur `aura` et le kanji.

Le HUD montre deux petits sceaux au bord intérieur de chaque jauge : le kanji
du coup, et son remplissage par le bas pendant la recharge.

### La couture entre combat et effets

`frappe(a, d)` applique les dégâts et renvoie un compte rendu (`{pare, ko, gel, secousse, dir, ix, iy}`) ou `null`. C'est `encaisser()` dans `jeu.js` qui le traduit en arrêt sur image, secousse d'écran et éclats d'encre. Ne pas déclencher d'effets depuis `frappe` : la logique de combat ignore le rendu, et cette séparation permet de tester les collisions sans canvas.

### Les statistiques sont câblées, pas décoratives

Chaque personnage porte `vitesse`, `force`, `vigueur`, `saut`, `parade`, `allonge`, `hate`. Elles agissent réellement : `allonge` multiplie `ATK.porte` (et la longueur des membres dessinés), `hate` module `recover` via `Combattant.duree()`, `parade` remplace le facteur de garde, `vigueur` remplace les 100 PV en dur. `ia.js` en tient compte aussi — distance d'engagement calculée sur l'allonge, tendance à garder selon `parade`.

Ajouter un combattant = une entrée dans `PERSONNAGES`, une paire dans `SPECIAUX` et deux pinceaux dans `PINCEAUX_SPE` ; le menu et le HUD reprennent tout seuls. Veiller à rester dans les bornes `min`/`max` de `JAUGES_FICHE`, sinon la barre de la fiche sature sans le dire.

Un point mesuré et laissé tel quel : en IA contre IA, le roster n'est pas plat — Goro gagne ~89 % de ses manches, Yuki ~10 %. Les spéciaux n'y changent rien (±6 points), c'était déjà le cas avant eux. La vigueur 130 et la parade 0.09 de Goro pèsent lourd face à une IA qui échange volontiers ; à corriger dans `PERSONNAGES` si on décide un jour d'aplanir.

### Menu et combat partagent le cadre

`afficher(enMenu)` dans `jeu.js` bascule menu / canvas / barre / pavé tactile. `menu.js` ne connaît rien du combat : il rassemble un choix et le rend via `resoudre()` (c'est là que le tirage « au hasard » est résolu). `phase` vaut `'menu' | 'pret' | 'combat' | 'ko' | 'fin'` ; la boucle sort immédiatement en `'menu'`.

Le décor change à chaque manche via `changerDecor()` appelé depuis `apresKo()`.

## Langage visuel

Les jetons de couleur et de fonte sont dans `:root` de `css/estampe.css`, dupliqués en constantes JS en tête de `donnees.js` (`WASHI`, `KIN`, `SHU`, `MINCHO`, `GOTHIC`) pour le canvas. Une seule pile mincho porte le français et les kanji.

Deux règles apprises à l'usage :

- Les combattants sont cernés d'un trait d'encre (`CERNE` dans `combattant.js`), sans quoi une teinte sombre se fond dans un ciel sombre. Le cerne est neutralisé pendant le flash blanc d'impact.
- Éviter les kanji à traits rares comme emblèmes d'interface : `一` et `二` se lisaient comme des éléments vides, d'où les formes formelles `壱` / `弐`.
