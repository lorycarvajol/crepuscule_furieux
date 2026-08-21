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

Pour vérifier la mise en page tactile, ne pas compter sur un redimensionnement de fenêtre : le navigateur est souvent maximisé et le zoom fausse `innerWidth`. Une iframe au gabarit voulu applique les media queries correctement, et son `contentWindow.eval()` donne accès aux `const` de premier niveau (`j1`, `touches`, `fond`…), qui ne sont pas des propriétés de `window` :

```html
<iframe src="/index.html" width="844" height="390"></iframe>
```

Attention au cache : le serveur de `http.server` ne pose pas d'en-tête, et Chrome resert volontiers un CSS périmé. `fetch(url, {cache:'reload'})` avant de recharger l'iframe.

## Architecture

### Scripts classiques, pas de modules ES

`index.html` charge les sept fichiers de `js/` dans un ordre qui compte. Ce sont des `<script>` classiques **délibérément** : les modules ES casseraient l'ouverture par double-clic (CORS sur `file://`). Les `const`/`let` de premier niveau partagent l'environnement lexical global, ce qui tient lieu d'imports.

Ordre : `donnees` → `decor` → `combattant` → `effets` → `ia` → `hud` → `menu` → `jeu`. Un nouveau fichier doit être inséré à sa place dans la chaîne de dépendances.

### Où vit quoi

- `donnees.js` — toutes les constantes réglables : `ATK`, `SPECIAUX`, `PERSONNAGES`, `MODES`, `NIVEAUX`, `SCENES`, `JAUGES_FICHE`, plus le squelette (`OS`) et les postures (`POSES`). C'est le fichier à ouvrir pour un ajustement d'équilibrage, de contenu ou d'animation.
- `decor.js` — pinceaux réutilisables (`montagne`, `torii`, `houppier`, `lanterne`, `pin`…), les quatre `PEINTRES` et leurs plans, les particules (`Ciel`), le fondu entre scènes (`Fond`) et le grain du papier (`peindreFeuille`).
- `combattant.js` — la classe, la physique (`maj`), la séparation, les collisions (`frappe`), le squelette (`chaine`, `meler`, `poseDe`) et le dessin.
- `effets.js` — ce que l'impact laisse sur le papier : giclée d'encre, 集中線, étoile, anneau de parade, et le sillage du coup. Ne touche jamais à l'état de la partie.
- `jeu.js` — **le seul fichier qui modifie l'état de la partie**. Entrées, machine à états, modes, boucle.

### Repères du canvas

Espace logique fixe de `W`×`H` = 960×440, mis à l'échelle par le CSS. `SOL = 372` est la ligne de sol : tout combattant y a son origine, pieds compris. Les peintres de décor reçoivent un contexte déjà translaté de `(MARGE, MARGE)` et doivent déborder de `MARGE` de chaque côté — sans quoi la secousse d'impact, ou la dérive d'un plan, découvre les bords. `MARGE` vaut 48 : la secousse maximale est de 12, le plan le plus proche l'encaisse à 1,3 et dérive de 26 en plus.

### Tout est en images, pas en secondes

Pas de delta time : 60 im/s est supposé partout. `chrono` est en images (`mode.chrono * 60`), comme `stun`, `startup`, `active`, `recover`. Ne pas introduire de temps réel sans revoir l'ensemble.

### Les scènes sont peintes en plans, une fois, et mises en cache

Une scène n'est pas une image mais **un jeu de plans** — `ciel`, `lointain`, `moyen`, `sol`, `avant`, `voile`, décrits dans `PLANS` (`decor.js`). Un `PEINTRE` est donc un objet dont chaque clé est un plan, et non plus une fonction unique. `scenePeinte(id)` peint chaque plan dans son propre canvas hors écran et garde la liste dans `cacheScenes`.

**Règle de répartition, la seule qui compte : tout ce qui touche le sol reste dans `sol`.** Un torii, une lanterne, un mur d'enceinte — tout ce qui a un pied visible. Sans quoi l'objet glisse sur un sol qui, lui, ne bouge pas. Ne dérivent que les masses franchement détachées du sol (crêtes, montagnes, cimes) et les silhouettes de tout premier plan, qui n'ont pas de pied visible.

Deux conséquences :

- **Modifier un `PEINTRE` exige toujours un rechargement**, le cache ne s'invalide pas seul — mais `oublierScenes()` depuis la console le vide et repeint sans perdre la partie en cours. C'est la bonne façon d'itérer sur un décor.
- Chaque calque connaît sa **bande utile**, mesurée à la peinture en lisant son canal alpha (`bandeUtile`). On ne recopie que cette bande, et un plan qu'une scène ne définit pas ne coûte rien du tout. Mesuré sur la vallée : 1605 lignes recopiées par image au lieu de 3216.

### La profondeur ne vient pas d'une caméra

L'arène est fixe. Les combattants et le sol sont cloués à l'écran — la physique, le HUD et les manettes tactiles comptent tous en coordonnées d'écran, et sur un téléphone on veut voir l'arène entière. La profondeur vient donc d'ailleurs :

- `regard` (dans `decor.js`) dit, entre -1 et 1, de quel côté penche le duel. Chaque plan en tire sa `derive`, **signée autour du sol** : le ciel part d'un côté, l'avant-plan de l'autre. C'est ce contraste qui creuse l'image, pas l'amplitude.
- `tremble` gradue la secousse d'impact par la profondeur : le ciel bouge à peine, les bambous du premier plan fouettent. À l'usage, c'est ce qui creuse le plus.

Un point mesuré : un duel se tasse dans un coin bien plus souvent qu'il ne tient le centre (milieu médian vers 670 en IA contre IA). D'où le diviseur large de `regardMaj` — un diviseur serré collerait la dérive en butée les trois quarts du temps. Si l'IA cesse un jour d'acculer, ce nombre est à revoir.

`dessiner()` pose l'estampe en trois passes : les plans du fond, le plan d'action (combattants et éclats, secousse pleine), puis les plans `avant:true`. Le HUD est dessiné hors de toute translation.

### Le grain du papier

Les aplats d'un canvas sont parfaitement lisses ; le washi ne l'est jamais. `peindreFeuille()` compose une fois une feuille de W×H — moucheture claire et sombre en tuile de 128, nuées d'encrage inégal (un bruit de 34×16 étiré à tout le cadre, l'interpolation faisant le flou), quelques fibres longues — que `grainPapier()` pose sur chaque image. Un seul bouton : `GRAIN`, en `let` pour se régler à chaud.

Trois choix qui ont une raison :

- **Composition normale, ni `multiply` ni `overlay`.** C'est contre-intuitif pour une texture de papier, mais ces deux modes n'ont presque aucun effet sur du quasi-noir — et les quatre scènes sont sombres. Le grain aurait disparu là où il compte le plus. Une couche à faible alpha marque l'ombre aussi bien que la lumière, sans mode de fusion exotique, ce qui vaut mieux sur téléphone.
- **La feuille ne tremble ni ne dérive.** C'est le papier, pas la scène : l'image bouge dessous, le grain reste. C'est la métaphore de l'estampe, et cela permet un `drawImage` aligné, l'opération plein cadre la moins chère qui soit — mesuré à 0,012 ms par image.
- **Le grain se pose avant le HUD.** Jauges et sceaux sont une annotation portée sur l'épreuve ; du grain sur du texte de 11px ne serait que du bruit.

`GRAIN` vaut 0,55, comparé sur les quatre décors : sans grain les aplats sont plastiques, au-delà de 0,8 les fibres se lisent comme des rayures. `oublierScenes()` jette aussi la feuille, de sorte que régler le grain se fait en console.

Le menu partage la même feuille, en surimpression CSS (`.ecran::after`) puisqu'il est en DOM et non peint — les deux moitiés du cadre doivent être la même estampe.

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

`frappe(a, d)` applique les dégâts et renvoie un compte rendu (`{pare, ko, gel, secousse, aura, dir, ix, iy}`) ou `null`. C'est `encaisser()` dans `jeu.js` qui le traduit en arrêt sur image, secousse d'écran et appel à `impact()`. Ne pas déclencher d'effets depuis `frappe` : la logique de combat ignore le rendu, et cette séparation permet de tester les collisions sans canvas. `effets.js` peut être retiré en entier sans qu'une manche se joue autrement.

`secousse` sert de **poids** : c'est déjà le nombre qui dit la lourdeur d'un coup, et tout l'impact s'y échelonne — un jab (2) ouvre huit rais courts, un K.O. (12) en ouvre dix-huit. Inutile d'introduire un second nombre.

Deux pièges tenus par l'expérience, tous deux mesurés :

- **L'impact se pose sur un corps blanc.** `flash` blanchit le combattant touché pendant six images, et le gel dure cinq : pendant tout le temps où l'on regarde l'impact, le corps sous lui est blanc. Une étoile claire y disparaissait entièrement. Les rais et l'étoile portent donc le même cerne d'encre que les combattants (`ENCRE_CERNE`), sombre dessous, teinte dessus.
- **Le sillage s'enregistre sur toute la durée du coup**, armement compris, et non sur les seules images actives. Mesuré : *tout* coup touche à sa **première** image active (t=4 pour le poing, t=9 pour le pied) — et comme le gel suspend justement la prise de relevés, le sillage était vide exactement sur l'image où on veut le voir. Ce que l'armement ajoute ne gêne pas : chaque segment se dessine selon sa propre longueur, si bien qu'un geste lent n'écrit rien.

Le sillage n'était pas possible avant les poses interpolées : c'était une forme fixe, dessinée en supposant où se trouvait le poing. `boutDuCoup()` relève maintenant sa position réelle, dépassement compris, et vaut pour n'importe quel coup — spécial compris — sans qu'on ait rien à décrire.

### Les combattants sont animés par des poses, pas par des coordonnées

Les postures étaient écrites en dur, un `moveTo/lineTo` par état. Un coup passait donc de « bras plié » à « bras tendu » sans rien entre les deux : ni armement, ni accompagnement, ni dépassement — les trois choses qui font qu'un coup se sent partir et arriver.

Une posture est maintenant une entrée de `POSES` (`donnees.js`) : des **angles d'articulations**, en degrés depuis la verticale basse, positifs vers l'avant — 0 pend, 90 pointe droit devant, 180 lève. Un membre s'écrit `[épaule, coude]` ou `[hanche, genou]`, avec un troisième terme facultatif, l'étirement. `poseDe(f)` mêle deux clés et `chaine()` en tire la ligne brisée à dessiner.

Les valeurs ont été **relevées sur l'ancien dessin, pas réinventées** : la silhouette est la même, elle sait seulement bouger.

Ce qu'il faut savoir avant d'y toucher :

- **Un coup se cale sur les nombres du moteur**, pas sur les siens : `startup` arme, `active` frappe, le reste range. Le dessin ne décide de rien — un coup rapide *paraît* rapide sans qu'on ait à le régler deux fois. Ajouter un coup ne demande donc aucun réglage d'animation.
- **`ELAN` dépasse sa cible d'environ 9 %**, et c'est ce qui donne le fouetté. Conséquence : une pose de frappe se place pour que le **dépassement** tombe juste, pas la pose elle-même. Le poing vise 88° et non 90 — à 92 il culminait à hauteur de tête et se lisait comme un crochet.
- **L'étirement est assumé.** Un bras de 25px ne saurait pas porter à 54 ; les poses de frappe l'étirent (`ETIRE_PLEIN`), comme le « smear » du dessin animé. C'est le seul endroit où agit `allonge`, introduit **en proportion de l'étirement** : nul au repos — sinon Ren aurait les pieds sous le sol — entier à pleine extension, pour que la portée dessinée suive la portée réelle. Sans ce dosage, le pied de Ren s'arrêtait onze pixels avant sa propre boîte de touche.
- **Ordre de profondeur** : membres arrière, puis le corps, puis membres avant. Les membres arrière prennent la teinte d'ombre — c'est ce qui creuse la silhouette maintenant que les bras peuvent franchement se croiser.
- **La garde se tasse pour de bon.** `haut` valait déjà 74 au lieu de 94 pendant la garde, mais le dessin, lui, ne se baissait pas.

Un point laissé ouvert : **les spéciaux empruntent les poses ordinaires**, choisies sur `A.geste`. Ça tient, mais certains pinceaux de `PINCEAUX_SPE` racontent autre chose que la pose — 鉄槌 pose son encre au-dessus de la tête alors que le poing, lui, se recule. Le remède serait un jeu de clés propre à chaque spécial ; c'est dix triplets de poses à dessiner, pas une correction.

### Les statistiques sont câblées, pas décoratives

Chaque personnage porte `vitesse`, `force`, `vigueur`, `saut`, `parade`, `allonge`, `hate`. Elles agissent réellement : `allonge` multiplie `ATK.porte` (et l'extension des membres pendant un coup — voir `chaine()`), `hate` module `recover` via `Combattant.duree()`, et par là le rythme même de l'animation, `parade` remplace le facteur de garde, `vigueur` remplace les 100 PV en dur. `ia.js` en tient compte aussi — distance d'engagement calculée sur l'allonge, tendance à garder selon `parade`.

Ajouter un combattant = une entrée dans `PERSONNAGES`, une paire dans `SPECIAUX` et deux pinceaux dans `PINCEAUX_SPE` ; le menu et le HUD reprennent tout seuls. Veiller à rester dans les bornes `min`/`max` de `JAUGES_FICHE`, sinon la barre de la fiche sature sans le dire.

Un point mesuré et laissé tel quel : en IA contre IA, le roster n'est pas plat — Goro gagne ~89 % de ses manches, Yuki ~10 %. Les spéciaux n'y changent rien (±6 points), c'était déjà le cas avant eux. La vigueur 130 et la parade 0.09 de Goro pèsent lourd face à une IA qui échange volontiers ; à corriger dans `PERSONNAGES` si on décide un jour d'aplanir.

### Menu et combat partagent le cadre

`afficher(enMenu)` dans `jeu.js` bascule menu / canvas / barre / manettes tactiles, pose `body.en-combat` (le plein écran au pouce) et relâche les doigts en cours. `menu.js` ne connaît rien du combat : il rassemble un choix et le rend via `resoudre()` (c'est là que le tirage « au hasard » est résolu). `phase` vaut `'menu' | 'pret' | 'combat' | 'ko' | 'fin'` ; la boucle sort immédiatement en `'menu'`.

Le décor change à chaque manche via `changerDecor()` appelé depuis `apresKo()`.

### Le jeu au pouce vient d'abord

La cible est le téléphone. Le clavier reste intact, mais rien ne doit être conçu en supposant deux mains sur un clavier.

Ce qui en découle, déjà en place :

- **Les manettes sont dans `.estampe`, pas sous elle**, posées en surimpression dans les deux coins bas — là où le décor est calme et où les pouces tombent. Le centre, où se joue le duel, n'est jamais couvert. Dès `body.en-combat`, l'estampe prend tout l'écran : en-tête, notes et bandeau se retirent.
- **Deux touches `必` remplacent l'accord garde+coup**, intenable à un pouce. `MAP_J1`/`MAP_J2` portent deux entrées de plus (`Spe1A`, `Spe2A`…) et `entree()` les traduit en `garde` + `poing` dans la même image — le moteur ne voit aucune différence avec le clavier. Ces touches n'ont volontairement pas d'équivalent clavier.
- **Les doigts sont suivis par identifiant de pointeur**, jamais par survol : à deux pouces, le survol de l'un relâchait la touche tenue par l'autre. La capture, plus un filet sur `window` et `visibilitychange`, garantit qu'aucune touche ne reste enfoncée — sans quoi le combattant part courir tout seul.
- **Le portrait n'est pas bloqué**, seulement découragé (`.tourner`) : un appareil dont la rotation est verrouillée doit rester jouable.

Reste ouvert : le multijoueur. Deux joueurs sur un même téléphone et le jeu en réseau ne demandent pas la même architecture — rien n'a été tranché.

Un détail connu : la signature du décor (`signatureDecor`, en bas à droite) passe derrière la touche `蹴` au pouce. Transitoire et translucide, laissé tel quel.

## Langage visuel

Les jetons de couleur et de fonte sont dans `:root` de `css/estampe.css`, dupliqués en constantes JS en tête de `donnees.js` (`WASHI`, `KIN`, `SHU`, `MINCHO`, `GOTHIC`) pour le canvas. Une seule pile mincho porte le français et les kanji.

Deux règles apprises à l'usage :

- Les combattants sont cernés d'un trait d'encre (`CERNE` dans `combattant.js`), sans quoi une teinte sombre se fond dans un ciel sombre. Le cerne est neutralisé pendant le flash blanc d'impact.
- Éviter les kanji à traits rares comme emblèmes d'interface : `一` et `二` se lisaient comme des éléments vides, d'où les formes formelles `壱` / `弐`.
