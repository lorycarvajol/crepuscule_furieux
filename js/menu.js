/* menu.js — 選び, l'écran de sélection.
   Construit en DOM (et non sur le canvas) pour rester lisible au clavier et
   se replier proprement sur un petit écran. Il ne connaît rien du combat :
   il rassemble un choix et le rend à jeu.js. */

/* 壱 et 弐 plutôt que 一 et 二 : les formes formelles des chiffres se lisent
   comme des emblèmes, là où un simple trait passe pour un élément vide. */
const CAMPS = [
  { n:1, mon:'壱', titre:'Joueur' },
  { n:2, mon:'弐', titre:'Adversaire' }
];

class Menu {
  constructor(hote, surCommencer){
    this.hote = hote;
    this.surCommencer = surCommencer;
    this.choix = {
      mode: 'duel',
      adversaire: 'ia',
      niveau: 1,
      perso: { 1: 'kai', 2: 'brann' },
      hasard: { 1: false, 2: false }
    };
    this.batir();
    this.rafraichir();
  }

  /* ── construction ── */

  batir(){
    this.hote.innerHTML = `
      <div class="ecran-tete">
        <span class="ecran-mon">立合</span>
        <h2>Prépare le duel</h2>
        <p>Trois formes de combat, cinq combattants, quatre décors qui tournent.</p>
      </div>

      <section class="bloc">
        <h3><span class="mon">形式</span> Forme du combat</h3>
        <div class="rangee" id="rMode" role="group" aria-label="Forme du combat"></div>
        <p class="resume" id="resumeMode"></p>
      </section>

      <section class="bloc">
        <h3><span class="mon">相手</span> Adversaire</h3>
        <div class="rangee" id="rAdv" role="group" aria-label="Adversaire"></div>
        <div class="rangee rangee-fine" id="rNiveau" role="group" aria-label="Niveau"></div>
      </section>

      <section class="bloc">
        <h3><span class="mon">力士</span> Combattants</h3>
        <div class="camps" id="camps"></div>
      </section>

      <div class="ecran-pied">
        <p class="note" id="noteDecor"></p>
        <button class="commencer" id="commencer">
          <span class="mon">開始</span><span>Commencer</span>
        </button>
      </div>`;

    this.rMode = this.hote.querySelector('#rMode');
    this.rAdv = this.hote.querySelector('#rAdv');
    this.rNiveau = this.hote.querySelector('#rNiveau');
    this.resumeMode = this.hote.querySelector('#resumeMode');
    this.campsEl = this.hote.querySelector('#camps');
    this.noteDecor = this.hote.querySelector('#noteDecor');

    MODES.forEach(m => this.rMode.appendChild(
      this.pastille(m.mon, m.nom, () => { this.choix.mode = m.id; this.rafraichir(); },
                    () => this.choix.mode === m.id)));

    [['ia', '機', 'Ordinateur'], ['duo', '人', 'Deuxième joueur']].forEach(([id, mon, nom]) =>
      this.rAdv.appendChild(
        this.pastille(mon, nom, () => { this.choix.adversaire = id; this.rafraichir(); },
                      () => this.choix.adversaire === id)));

    NIVEAUX.forEach(n => this.rNiveau.appendChild(
      this.pastille(n.mon, n.nom, () => { this.choix.niveau = n.id; this.rafraichir(); },
                    () => this.choix.niveau === n.id, true)));

    CAMPS.forEach(c => this.campsEl.appendChild(this.camp(c)));

    this.hote.querySelector('#commencer').addEventListener('click', () => {
      this.surCommencer(this.resoudre());
    });
  }

  pastille(mon, nom, action, actif, fine){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pastille' + (fine ? ' pastille-fine' : '');
    b.innerHTML = `<span class="mon">${mon}</span><span class="lat">${nom}</span>`;
    b.addEventListener('click', action);
    b._actif = actif;
    return b;
  }

  camp(c){
    const el = document.createElement('div');
    el.className = 'camp';
    el.dataset.camp = c.n;
    el.innerHTML = `
      <div class="camp-tete">
        <span class="camp-mon">${c.mon}</span>
        <span class="camp-titre" data-titre="${c.n}">${c.titre}</span>
      </div>
      <div class="grille" role="group" aria-label="Combattant ${c.n}"></div>
      <div class="fiche" data-fiche="${c.n}"></div>
      <p class="camp-verrou" data-verrou="${c.n}"></p>`;

    const grille = el.querySelector('.grille');
    PERSONNAGES.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'carte';
      b.style.setProperty('--teinte', p.teinte);
      b.style.setProperty('--ombre', p.ombre);
      b.innerHTML = `<span class="carte-mon">${p.mon}</span><span class="carte-nom">${p.nom}</span>`;
      b.addEventListener('click', () => {
        this.choix.perso[c.n] = p.id;
        this.choix.hasard[c.n] = false;
        this.rafraichir();
      });
      b.addEventListener('pointerenter', () => this.peindreFiche(c.n, p, true));
      b.addEventListener('focus', () => this.peindreFiche(c.n, p, true));
      b.addEventListener('pointerleave', () => this.rafraichirFiche(c.n));
      b.addEventListener('blur', () => this.rafraichirFiche(c.n));
      b._perso = p;
      grille.appendChild(b);
    });

    if (c.n === 2){
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'carte carte-hasard';
      b.innerHTML = `<span class="carte-mon">任</span><span class="carte-nom">Au hasard</span>`;
      b.addEventListener('click', () => { this.choix.hasard[2] = true; this.rafraichir(); });
      b._hasard = true;
      grille.appendChild(b);
    }
    return el;
  }

  /* ── fiche d'un combattant ── */

  peindreFiche(camp, p, apercu){
    const el = this.hote.querySelector(`[data-fiche="${camp}"]`);
    const barres = JAUGES_FICHE.map(j => {
      const t = Math.max(0, Math.min(1, (p[j.cle] - j.min) / (j.max - j.min)));
      return `<div class="stat">
                <span class="stat-nom">${j.nom}</span>
                <span class="stat-piste"><i style="width:${(t * 100).toFixed(0)}%"></i></span>
              </div>`;
    }).join('');
    // 必殺 — les deux spéciaux, avec l'entrée qui les déclenche
    const coups = speciauxDe(p.id).map((s, i) => `
      <li class="coup">
        <span class="coup-mon">${s.mon}</span>
        <span class="coup-corps">
          <b>${s.nom}</b>
          <span class="coup-entree">${SPE_ENTREES[i]}</span>
          <span class="coup-resume">${s.resume}</span>
        </span>
      </li>`).join('');

    el.style.setProperty('--teinte', p.teinte);
    el.classList.toggle('apercu', !!apercu);
    el.innerHTML = `
      <div class="fiche-tete">
        <span class="fiche-mon">${p.mon}</span>
        <span class="fiche-nom">${p.nom}</span>
        <span class="fiche-epithete">« ${p.epithete} »</span>
      </div>
      <div class="stats">${barres}</div>
      <dl class="traits">
        <dt>Force</dt><dd>${p.fort}</dd>
        <dt>Faiblesse</dt><dd>${p.faible}</dd>
      </dl>
      <ul class="coups">${coups}</ul>`;
  }

  rafraichirFiche(camp){
    if (this.choix.hasard[camp]){
      const el = this.hote.querySelector(`[data-fiche="${camp}"]`);
      el.classList.remove('apercu');
      el.style.setProperty('--teinte', 'rgba(233,220,194,.5)');
      el.innerHTML = `
        <div class="fiche-tete">
          <span class="fiche-mon">任</span>
          <span class="fiche-nom">Au hasard</span>
          <span class="fiche-epithete">« on verra bien »</span>
        </div>
        <p class="fiche-vide">Le combattant est tiré au sort au moment d'entrer sur la scène.</p>`;
      return;
    }
    this.peindreFiche(camp, parId(this.choix.perso[camp]), false);
  }

  /* ── mise à jour de tout l'écran ── */

  rafraichir(){
    const mode = parModeId(this.choix.mode);
    const solo = this.choix.adversaire === 'ia';
    const campLibre = mode.id !== 'survie';

    this.hote.querySelectorAll('.pastille').forEach(b => {
      if (b._actif) b.setAttribute('aria-pressed', String(b._actif()));
    });

    this.resumeMode.textContent = mode.resume;

    // le second joueur n'a de sens que si le mode l'autorise
    const duoPossible = mode.deuxJoueurs;
    this.rAdv.children[1].disabled = !duoPossible;
    if (!duoPossible && this.choix.adversaire === 'duo') this.choix.adversaire = 'ia';
    this.rAdv.children[1].setAttribute('aria-pressed', String(this.choix.adversaire === 'duo'));
    this.rNiveau.classList.toggle('eteint', !solo);
    this.rNiveau.querySelectorAll('button').forEach(b => { b.disabled = !solo; });

    this.hote.querySelector('[data-titre="2"]').textContent =
      mode.id === 'survie' ? 'Les cinq, l\'un après l\'autre'
                           : solo ? 'Ordinateur' : 'Deuxième joueur';

    const camp2 = this.hote.querySelector('[data-camp="2"]');
    camp2.classList.toggle('verrouille', !campLibre);
    camp2.querySelectorAll('.carte').forEach(b => { b.disabled = !campLibre; });
    this.hote.querySelector('[data-verrou="2"]').textContent =
      campLibre ? '' : 'En survie, les adversaires se présentent dans l\'ordre du rouleau.';

    CAMPS.forEach(c => {
      this.hote.querySelectorAll(`[data-camp="${c.n}"] .carte`).forEach(b => {
        const choisi = b._hasard ? this.choix.hasard[c.n]
                                 : !this.choix.hasard[c.n] && b._perso.id === this.choix.perso[c.n];
        b.classList.toggle('choisie', choisi);
        b.setAttribute('aria-pressed', String(choisi));
      });
      this.rafraichirFiche(c.n);
    });

    this.noteDecor.textContent = campLibre
      ? 'Le décor change à chaque manche : ' + SCENES.map(s => s.nom.replace(/^L[ae]s? /, '')).join(', ') + '.'
      : 'Le décor change à chaque adversaire vaincu.';
  }

  /* Le choix figé, prêt pour le jeu : le hasard est tiré ici. */
  resoudre(){
    const tirage = () => PERSONNAGES[(Math.random() * PERSONNAGES.length) | 0].id;
    return {
      mode: this.choix.mode,
      adversaire: this.choix.adversaire,
      niveau: this.choix.niveau,
      p1: this.choix.hasard[1] ? tirage() : this.choix.perso[1],
      p2: this.choix.hasard[2] ? tirage() : this.choix.perso[2]
    };
  }
}
