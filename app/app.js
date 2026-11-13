/* =========================================================
   Déclic — chargement et affichage des shootings
   Semaine 10 : le JSON.  Semaine 11 : fetch().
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
  alerteChiffre: document.getElementById("alerteChiffre"),
  alerteTitre:   document.getElementById("alerteTitre"),
  alerteDetail:  document.getElementById("alerteDetail"),
  recherche:     document.getElementById("recherche"),
  chips:         document.querySelectorAll(".chip"),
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
   (C'est la leçon du compteur cassé : voir bug.md)            */
let shootings = [];
let filtre = "tous";
let recherche = "";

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
    return;
  }

  el.alerte.classList.remove("calme");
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

function libelleType(t) {
  const m = { mariage: "Mariage", portrait: "Portrait", concert: "Concert", corporate: "Corporate" };
  return m[t] || t;
}

/* Filtre + recherche + tri, puis rendu */
function afficherListe() {
  const q = recherche.trim().toLowerCase();

  let visibles = shootings.filter(f => {
    const okFiltre = filtre === "tous" || f.etape === filtre;
    const okTexte  = q === "" || f.client.toLowerCase().includes(q);
    return okFiltre && okTexte;
  });

  /* Tri par urgence : les retards d'abord, du plus ancien au plus récent,
     puis les autres par date de livraison promise.                     */
  visibles.sort((a, b) => {
    const ra = enRetard(a), rb = enRetard(b);
    if (ra !== rb) return ra ? -1 : 1;
    return a.livraisonPromise.localeCompare(b.livraisonPromise);
  });

  if (visibles.length === 0) {
    el.videTitre.textContent = q
      ? `Aucun shooting ne correspond à « ${recherche.trim()} ».`
      : "Aucun shooting à cette étape.";
    afficherEtat("vide");
    return;
  }

  el.liste.replaceChildren(...visibles.map(creerFiche));
  afficherEtat("liste");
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
    afficherEtat("erreur");
  }
}

/* =========================================================
   Les événements
   ========================================================= */
el.recherche.addEventListener("input", e => {
  recherche = e.target.value;
  afficherListe();
});

el.chips.forEach(chip => {
  chip.addEventListener("click", () => {
    el.chips.forEach(c => c.setAttribute("aria-pressed", String(c === chip)));
    filtre = chip.dataset.etape;
    afficherListe();
  });
});

el.videReset.addEventListener("click", () => {
  recherche = "";
  filtre = "tous";
  el.recherche.value = "";
  el.chips.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.etape === "tous")));
  afficherListe();
  el.recherche.focus();
});

el.reessayer.addEventListener("click", charger);

/* =========================================================
   Démarrage
   ========================================================= */
majDate();
charger();
