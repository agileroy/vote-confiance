## 1. Logique et base

- [ ] 1.1 Écrire `site/js/confiance-core.js` à partir de `roti-core.js` : libellés des 5 valeurs, code de salle, titre, commentaire, moyenne à la française, verdict (seuil 3), nombre de votes à 1 ou 2, répartition, tours (numéro, limite de 20), synthèse texte, liste « Mes votes ». Vérification : `tests/confiance-core.test.mjs` couvre les exemples des specs (3,6 et engagement, 2,6 et pas d'engagement, 5-5-5-1, aucun vote, tour 21 refusé).
- [ ] 1.2 Reprendre `site/js/firebase-db.js` et `site/js/memory-db.js` de `roti` (clés de démo `confiance.*`).
- [ ] 1.3 Écrire `site/js/confiance-store.js` à partir de `roti-store.js`, avec les chemins par tour : création, suivi selon le rôle et le tour, vote, commentaire, révélation, réouverture, nouveau tour, lecture des tours passés, suppression, présence, résumé pour « Mes votes ». Vérification : `tests/confiance-store.test.mjs` joue plusieurs clients sur un serveur en mémoire soumis à `tests/database.rules.json`.

## 2. Règles Firebase (dépôt `roti`)

- [ ] 2.1 Ajouter la branche `confiance` à `database.rules.json` dans `roti`, autres branches inchangées. Vérification : `tests/confiance-rules.test.mjs` (alphabet des codes, valeurs 1 à 5, commentaires 1 à 500 caractères, écriture limitée au tour en cours et ouvert, tour + 1 au plus et jusqu'à 20 réservé à l'animateur après révélation, lectures des tours passés, anonymat, purge à 30 jours) et `npm test` au vert dans `roti`.
- [ ] 2.2 Pousser `roti` sur `main` (publication automatique des règles), recopier `database.rules.json` dans `tests/` de `vote-confiance`, `meteo-sprint` et `quizz`, et y lancer `npm test`. Vérification : fichiers identiques octet pour octet, tests au vert.

## 3. Interface

- [ ] 3.1 Écrire `site/index.html`, `site/app.css`, `site/js/theme.js` et `site/img/favicon.svg` à partir de `roti` : accueil, vue participant (boutons de 1 à 5 doigts avec main en SVG), vue animateur (verdict, votes à 1 ou 2, frise des tours). Vérification : aucune ressource externe.
- [ ] 3.2 Écrire `site/js/ui.js` et `site/js/app.js` : accueil (créer, rejoindre, Mes votes), vue participant, vue animateur (code, QR code, compteurs, révéler, verdict, rouvrir, nouveau tour, tours passés, copier la synthèse, supprimer), mode démo. Vérification : liste de contrôle 4.1.

## 4. Vérification et publication

- [ ] 4.1 Jouer en mode démo dans un navigateur automatisé : création avec titre, trois participants, révélation avec un vote à 1, nouveau tour, deuxième révélation et frise des tours, retardataire avec « Rouvrir les votes », synthèse copiée, Mes votes (rouvrir, supprimer), lien animateur ouvert par un participant, commentaire contenant du HTML. Vérification : aucune erreur dans la console, résultats conformes aux scénarios.
- [ ] 4.2 Vérifier l'affichage à 360, 390, 1280 et 1440 px, en thème clair et sombre. Vérification : captures sans défilement horizontal.
- [ ] 4.3 Ajouter `package.json`, `.github/workflows/pages.yml` (repris de `roti`, sans le job `rules`), `README.md`, pousser sur `main` et vérifier la publication sur https://agileroy.github.io/vote-confiance/.
- [ ] 4.4 Ajouter la carte « Vote de confiance » dans https://agileroy.github.io/outils/ (dépôt `agileroy.github.io`) et mettre à jour le compteur d'outils.
- [ ] 4.5 Faire un vote de confiance réel sur le site publié, à plusieurs téléphones. Vérification : validation explicite de l'auteur.
