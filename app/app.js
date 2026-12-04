/* =========================================================
   Déclic — chargement, filtrage et affichage des shootings
   Semaine 10 : le JSON.
   Semaine 11 : fetch().
   Semaine 12 : événements, filtres dynamiques, formulaire réactif.
   ========================================================= */

/* ---------- Les 7 étapes, dans l'ordre du parcours ---------- */
const ETAPES = [
  { cle: "demande",      libelle: "Demande" },
  { cle: "devis",        libelle: "Devis envoyé" },
  { cle: "confirme",     libelle: "Confirmé" },
  { cle: "photographie", libelle: "Photographié" },
  { cle: "tri",          libelle: "Tri & retouche" },
  { cle: "livre",        libelle: "Livré" },
  { cle: "paye",         libelle: "Payé" },
];

const TERMINEES = ["livre", "paye"];

/* ---------- Les éléments de la page ---------- */
const el = {
  jour:          document.getElementById("jour"),
  alerte:        document.getElementById("alerte"),
  alerteBouton:  document.getElementById("alerteBouton"),
  alerteChiffre: document.getElementById("alerteChiffre"),
  alerteTitre:   document.getElementById("alerteTitre"),
  alerteDetail:  document.getElementById("alerteDetail"),
  outils:        document.getElementById("outils"),
  recherche:     document.getElementById("recherche"),
  chips:         document.querySelectorAll(".chip"),
  etape:         document.getElementById("etape"),
  tri:           document.getElementById("tri"),
  resume:        document.getElementById("resume"),
  reset:         document.getElementById("reset"),
  squelettes:    document.getElementById("squelettes"),
  liste:         document.getElementById("liste"),
  vide:          document.getElementById("vide"),
  videTitre:     document.getElementById("videTitre"),
  videReset:     document.getElementById("videReset"),
  erreur:        document.getElementById("erreur"),
  erreurDetail:  document.getElementById("erreurDetail"),
  reessayer:     document.getElementById("erreurReessayer"),
};

/* ---------- L'état de l'application ----------
   La source de vérité est ici, jamais dans le HTML.
   (C'est la leçon du compteur cassé : voir bug.md)

   Quatre critères indépendants, qui se combinent tous :
   on peut chercher « Kohler » PARMI les retards À l'étape tri,
   triés par prix. Chaque champ ne touche qu'à sa variable,
   et un seul endroit recalcule l'affichage.                   */
let shootings = [];
let vue       = "tous";      /* tous | retard   */
let etape     = "toutes";    /* toutes | une des 7 clés */
let recherche = "";
let tri       = "urgence";   /* urgence | livraison | prix | client */

/* =========================================================
   Petites fonctions utilitaires
   ========================================================= */

/* Aujourd'hui, en AAAA-MM-JJ, pour comparer avec les dates du JSON */
function aujourdhui() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const j = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${j}`;
}

/* Une fiche est en retard si la livraison promise est passée
   et que le shooting n'est ni livré ni payé.
   C'est la seule règle métier de l'application (voir brief.md). */
function enRetard(f) {
  return f.livraisonPromise < aujourdhui() && !TERMINEES.includes(f.etape);
}

/* Nombre de jours de retard */
function joursDeRetard(f) {
  const ms = new Date(aujourdhui()) - new Date(f.livraisonPromise);
  return Math.round(ms / 86400000);
}

function indexEtape(cle) {
  return ETAPES.findIndex(e => e.cle === cle);
}

function libelleEtape(cle) {
  const e = ETAPES.find(e => e.cle === cle);
  return e ? e.libelle : cle;
}

/* 19.09 à partir de 2026-09-19 */
function dateCourte(iso) {
  const [, m, j] = iso.split("-");
  return `${j}.${m}`;
}

/* Les montants sont stockés en CENTIMES, en nombres entiers.
   On ne revient aux francs qu'ici, pour l'affichage.
   (C'est la conclusion de predictions-caisse.md.)             */
function francs(centimes) {
  return (centimes / 100).toFixed(2) + " CHF";
}

/* N'insère jamais de HTML venant des données : on passe par textContent */
function creer(balise, classe, texte) {
  const n = document.createElement(balise);
  if (classe) n.className = classe;
  if (texte !== undefined) n.textContent = texte;
  return n;
}

function libelleType(t) {
  const m = { mariage: "Mariage", portrait: "Portrait", concert: "Concert", corporate: "Corporate" };
  return m[t] || t;
}

/* Un filtre est-il actif ? Sert à montrer le bouton Réinitialiser. */
function filtreActif() {
  return vue !== "tous" || etape !== "toutes" || recherche.trim() !== "" || tri !== "urgence";
}

/* =========================================================
   Affichage
   ========================================================= */

function afficherEtat(nom) {
  el.squelettes.hidden = nom !== "chargement";
  el.liste.hidden      = nom !== "liste";
  el.vide.hidden       = nom !== "vide";
  el.erreur.hidden     = nom !== "erreur";
}

function majDate() {
  const d = new Date();
  el.jour.textContent = d
    .toLocaleDateString("fr-CH", { weekday: "short", day: "numeric", month: "short" })
    .toUpperCase();
}

function majCompteur() {
  const retards = shootings.filter(enRetard);
  el.alerteChiffre.textContent = retards.length;

  if (retards.length === 0) {
    el.alerte.classList.add("calme");
    el.alerteTitre.textContent = "shooting en retard";
    el.alerteDetail.textContent = "Tout est à jour.";
    /* Rien à filtrer : le bloc n'est plus une action */
    el.alerteBouton.disabled = true;
    return;
  }

  el.alerte.classList.remove("calme");
  el.alerteBouton.disabled = false;
  el.alerteTitre.textContent =
    retards.length === 1 ? "shooting en retard" : "shootings en retard";

  const pire = Math.max(...retards.map(joursDeRetard));
  el.alerteDetail.textContent =
    `Le plus ancien attend depuis ${pire} jour${pire > 1 ? "s" : ""}.`;
}

/* Construit une fiche de la liste */
function creerFiche(f) {
  const li = creer("li", "fiche");
  const retard = enRetard(f);
  if (retard) li.classList.add("retard");

  const nom = creer("h2", "fiche__client", f.client);
  li.append(nom);

  if (retard) {
    const j = joursDeRetard(f);
    li.append(creer("p", "fiche__signal", `Retard ${j} j`));
  }

  li.append(creer("p", "fiche__meta",
    `${libelleType(f.type)} · ${f.lieu} · ${dateCourte(f.date)} · ${francs(f.prixCentimes)}`));

  const bas = creer("div", "fiche__bas");
  bas.append(creer("p", "fiche__etape", libelleEtape(f.etape)));

  const position = indexEtape(f.etape) + 1;
  const jauge = creer("div", "jauge");
  jauge.setAttribute("role", "progressbar");
  jauge.setAttribute("aria-valuemin", "1");
  jauge.setAttribute("aria-valuemax", String(ETAPES.length));
  jauge.setAttribute("aria-valuenow", String(position));
  jauge.setAttribute("aria-label", `Étape ${position} sur ${ETAPES.length}`);

  const plein = creer("span", "jauge__plein");
  plein.style.width = Math.round((position / ETAPES.length) * 100) + "%";
  jauge.append(plein);
  bas.append(jauge);

  bas.append(creer("p", "fiche__cpt", `${position}/${ETAPES.length}`));
  li.append(bas);

  return li;
}

/* =========================================================
   Le filtrage dynamique — semaine 12
   ========================================================= */

/* Les quatre critères, chacun dans sa fonction.
   Une fiche est gardée si elle passe les quatre.               */
function passeVue(f) {
  return vue === "tous" || enRetard(f);
}

function passeEtape(f) {
  return etape === "toutes" || f.etape === etape;
}

function passeTexte(f, q) {
  if (q === "") return true;
  /* On cherche dans le client ET dans le lieu */
  return f.client.toLowerCase().includes(q) || f.lieu.toLowerCase().includes(q);
}

/* Les comparateurs de tri.
   Attention : pour le prix on soustrait des nombres. Un sort()
   sans comparateur trierait en texte et mettrait 900 après 1400
   (voir predictions.md, extrait 2).                            */
const COMPARATEURS = {
  urgence(a, b) {
    const ra = enRetard(a), rb = enRetard(b);
    if (ra !== rb) return ra ? -1 : 1;
    return a.livraisonPromise.localeCompare(b.livraisonPromise);
  },
  livraison(a, b) {
    return a.livraisonPromise.localeCompare(b.livraisonPromise);
  },
  prix(a, b) {
    return b.prixCentimes - a.prixCentimes;
  },
  client(a, b) {
    return a.client.localeCompare(b.client, "fr");
  },
};

/* Le message de la liste vide dépend du critère qui a tout exclu.
   « Aucun résultat » tout court ne dit pas quoi relâcher.        */
function messageVide(q) {
  if (q !== "") {
    return `Aucun shooting ne correspond à « ${recherche.trim()} ».`;
  }
  if (vue === "retard" && etape !== "toutes") {
    return `Aucun shooting en retard à l'étape « ${libelleEtape(etape)} ».`;
  }
  if (vue === "retard") {
    return "Aucun shooting en retard. Tout est à jour.";
  }
  return `Aucun shooting à l'étape « ${libelleEtape(etape)} ».`;
}

/* En français le pluriel commence à 2 : « 0 shooting », « 1 shooting »,
   « 2 shootings ». Un simple `n === 1 ? "" : "s"` écrit « 0 shootings ». */
function shootingsAuPluriel(n) {
  return `${n} shooting${n >= 2 ? "s" : ""}`;
}

function majResume(nbVisibles) {
  const total = shootings.length;

  /* « 32 sur 32 » ne dit rien : on ne montre le rapport que si le
     filtrage a réellement écarté des fiches. Changer le tri ne change
     pas le nombre, mais rend quand même le bouton Réinitialiser utile. */
  el.resume.textContent = nbVisibles === total
    ? shootingsAuPluriel(total)
    : `${shootingsAuPluriel(nbVisibles)} sur ${total}`;

  el.reset.hidden = !filtreActif();
}

/* Le seul endroit qui redessine la liste.
   Tous les événements finissent ici.                            */
function afficherListe() {
  const q = recherche.trim().toLowerCase();

  const visibles = shootings
    .filter(f => passeVue(f) && passeEtape(f) && passeTexte(f, q))
    .sort(COMPARATEURS[tri]);

  majResume(visibles.length);

  if (visibles.length === 0) {
    el.videTitre.textContent = messageVide(q);
    afficherEtat("vide");
    return;
  }

  el.liste.replaceChildren(...visibles.map(creerFiche));
  afficherEtat("liste");
}

/* Remet les quatre critères à zéro */
function toutReinitialiser() {
  vue = "tous";
  etape = "toutes";
  recherche = "";
  tri = "urgence";

  el.recherche.value = "";
  el.etape.value = "toutes";
  el.tri.value = "urgence";
  el.chips.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.vue === "tous")));

  afficherListe();
}

/* =========================================================
   Chargement des données — fetch()
   ========================================================= */
async function charger() {
  afficherEtat("chargement");
  try {
    const reponse = await fetch("../shootings.json");

    /* fetch ne lève pas d'erreur sur un 404 : il faut tester ok soi-même.
       C'est le piège principal de fetch().                             */
    if (!reponse.ok) {
      throw new Error(`Le serveur a répondu ${reponse.status}.`);
    }

    const donnees = await reponse.json();

    if (!Array.isArray(donnees)) {
      throw new Error("Le fichier ne contient pas une liste de shootings.");
    }

    shootings = donnees;
    majCompteur();
    afficherListe();

  } catch (err) {
    el.erreurDetail.textContent = err.message;
    el.resume.textContent = "";
    el.reset.hidden = true;
    afficherEtat("erreur");
  }
}

/* =========================================================
   Les événements — semaine 12
   ========================================================= */

/* Le formulaire ne s'envoie jamais : sans ça, Entrée dans le champ
   de recherche rechargerait la page et effacerait tout.           */
el.outils.addEventListener("submit", e => e.preventDefault());

/* « input » et non « change » : la liste se met à jour à chaque
   lettre, sans attendre que le champ perde le focus.              */
el.recherche.addEventListener("input", e => {
  recherche = e.target.value;
  afficherListe();
});

/* Échap vide la recherche, comme dans n'importe quel outil */
el.recherche.addEventListener("keydown", e => {
  if (e.key === "Escape" && recherche !== "") {
    recherche = "";
    el.recherche.value = "";
    afficherListe();
  }
});

/* Les deux vues : tous / en retard */
el.chips.forEach(chip => {
  chip.addEventListener("click", () => {
    el.chips.forEach(c => c.setAttribute("aria-pressed", String(c === chip)));
    vue = chip.dataset.vue;
    afficherListe();
  });
});

/* Les listes déroulantes : « change », elles n'ont pas de frappe */
el.etape.addEventListener("change", e => {
  etape = e.target.value;
  afficherListe();
});

el.tri.addEventListener("change", e => {
  tri = e.target.value;
  afficherListe();
});

/* Le compteur de retard est un raccourci vers la vue « en retard » */
el.alerteBouton.addEventListener("click", () => {
  vue = "retard";
  etape = "toutes";
  recherche = "";
  el.recherche.value = "";
  el.etape.value = "toutes";
  el.chips.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.vue === "retard")));
  afficherListe();
});

el.reset.addEventListener("click", () => {
  toutReinitialiser();
  el.recherche.focus();
});

el.videReset.addEventListener("click", () => {
  toutReinitialiser();
  el.recherche.focus();
});

el.reessayer.addEventListener("click", charger);

/* =========================================================
   Démarrage
   ========================================================= */
majDate();
charger();
