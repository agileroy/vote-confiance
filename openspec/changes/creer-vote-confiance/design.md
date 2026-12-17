## Context

Dépôt neuf. Le dépôt `roti` donne le modèle complet : salles à code avec animateur, vote caché puis révélé, dissociation note / commentaire garantie par les règles, liste « Mes ROTI », purge à 30 jours, mode démo, simulateur de règles pour les tests. Le vote de confiance reprend tout cela et ajoute deux choses : un verdict, et des tours successifs qui repartent de zéro. La base Firebase `roti-vleroy` est partagée ; ses règles ne sont publiées que depuis `roti`.

## Goals / Non-Goals

**Goals:**
- Un vote de confiance en moins de deux minutes : QR code projeté, vote au téléphone, révélation, verdict.
- Faire parler ceux qui doutent : votes à 1 ou 2 visibles, commentaire anonyme guidé.
- Plusieurs tours dans la même salle, avec l'évolution sous les yeux.
- Le même anonymat que le ROTI, garanti par les règles de la base.

**Non-Goals:**
- Comptes, équipes, historique d'une équipe dans le temps, agrégation de plusieurs équipes.
- Seuil de verdict réglable.

## Decisions

- **Partir d'une copie de `roti`** plutôt que d'une appli commune à deux modes : le ROTI reste intact, chaque outil garde son nom, son adresse et ses specs. Le code commun (`firebase-db.js`, `memory-db.js`, `theme.js`, QR code, simulateur de règles) est recopié ; une extraction en module partagé n'est pas prévue tant qu'il n'y a pas d'étape de build.

- **Organisation des fichiers** (`site/`) : `index.html`, `app.css`, `img/favicon.svg`, `vendor/qrcode-generator-1.4.4.js`, et dans `js/` : `confiance-core.js` (logique pure : libellés, code, validations, moyenne, verdict, répartition, tours, synthèse, liste « Mes votes »), `confiance-store.js` (actions sur la base), `firebase-db.js`, `memory-db.js` (clés de démo `confiance.*`), `firebase-config.js`, `ui.js`, `theme.js` (clé `confiance.theme`), `app.js`.

- **Adresses** : accueil `/`, vue participant `?salle=CODE`, vue animateur `?animer=CODE`, comme le ROTI.

- **Données** (branche `confiance`) : les votes sont rangés par tour.
  ```
  confiance/expiry/{code}                          { createdAt, hostUid }   réservation du code, purge à 30 jours
  confiance/rooms/{code}/meta                      { hostUid, createdAt, title, status: open|revealed, round: "1".."20" }
  confiance/rooms/{code}/rounds/{n}/votes/{uid}    1 à 5
  confiance/rooms/{code}/rounds/{n}/comments/{cid} texte (1 à 500 caractères)
  confiance/rooms/{code}/rounds/{n}/mine/{uid}     cid du commentaire de ce participant, lisible par lui seul
  confiance/rooms/{code}/rounds/{n}/claimed/{cid}  true
  confiance/rooms/{code}/participants/{uid}/connections/{id}   présence
  ```
  Alternative écartée : un seul jeu de votes effacé à chaque tour, avec un résumé recopié dans un historique par l'animateur. Les résumés seraient écrits par le client, donc falsifiables, et il faudrait des règles de validation comme celles de l'historique de la Météo. Avec un nœud par tour, l'historique est fait des votes eux-mêmes.

- **Tour en cours, rangé en chaîne** : `meta.round` (« 1 » à « 20 ») désigne le tour ouvert aux votes. C'est une chaîne et non un nombre, pour que les règles comparent `$n` (toujours une chaîne) à `meta.round` sans conversion de nombre en texte, dont le comportement dans le langage des règles n'a pas pu être vérifié sur l'émulateur Firebase. Les règles n'autorisent l'écriture de `rounds/{n}/votes`, `comments` et `mine` que si `n` vaut `meta.round` et, pour les votes et commentaires, si `status` vaut `open`. La lecture de `rounds/{n}/votes` et `comments` est permise à l'animateur, ou à tous si `n` diffère de `meta.round` (tour terminé ; un tour à venir est vide) ou si le tour en cours est révélé. `mine` et `claimed` suivent exactement le schéma du ROTI, par tour.

- **Nouveau tour** : réservé à l'animateur, possible seulement après une révélation ; une écriture `meta` qui passe `round` à `n + 1` et `status` à `open`. Faute d'arithmétique sur des chaînes, les règles n'imposent pas « n + 1 » mais garantissent l'essentiel : changement de tour seulement après la révélation, vers un tour encore vierge (aucune donnée sous `rounds/{nouveau}`), nouveau tour ouvert aux votes, au plus « 20 ». Un tour terminé ne peut donc jamais être rouvert aux votes. Le store passe toujours à `n + 1`. Les participants voient le nouveau tour s'ouvrir, leurs boutons redeviennent vides ; leur vote du tour précédent n'est pas reporté.

- **Rouvrir les votes** : comme le ROTI, `status` repasse à `open` sans changer `round` ; votes et commentaires du tour sont conservés et de nouveau cachés.

- **Verdict** : calculé dans `confiance-core.js` à partir des votes du tour : moyenne arrondie à une décimale (« 3,6 »), engagement si la moyenne non arrondie est d'au moins 3, nombre de votes à 1 ou 2. Le seuil est une constante (`SEUIL_ENGAGEMENT = 3`), pas un réglage.

- **Affichage des résultats** : verdict en tête (couleur succès ou alerte, avec un texte, pas seulement une couleur), puis moyenne, répartition de 5 à 1 doigt, encart des votes à 1 ou 2 quand il y en a, puis commentaires. Sur l'écran projeté, une frise des tours (« Tour 1 · 2,6 · Pas d'engagement → Tour 2 · 3,4 · Engagement ») ; un clic sur un tour passé affiche ses résultats.

- **Vue participant** : 5 grands boutons verticaux, chacun avec le nombre de doigts en chiffre et une petite main dessinée en SVG (aucune police d'icônes, aucun emoji, dont le rendu varie), puis le libellé. Enregistrement au clic, comme le ROTI. Le commentaire est placé sous la question « Qu'est-ce qui te ferait monter d'un doigt ? ».

- **Synthèse** : texte brut, tours dans l'ordre, commentaires regroupés par tour.

- **Règles partagées** : la branche `confiance` ne référence qu'elle-même. Elle est écrite et testée dans le dépôt `roti` (`tests/confiance-rules.test.mjs` avec le simulateur `rules-sim.mjs`), qui la publie ; le fichier est ensuite recopié dans `tests/database.rules.json` de `vote-confiance`, `meteo-sprint` et `quizz`. Les tests de `confiance-store` dans ce dépôt jouent les parcours sous cette copie.

## Risks / Trade-offs

- [Code dupliqué entre `roti` et `vote-confiance`] → un correctif de `firebase-db.js` ou du simulateur est à reporter à la main ; acceptable pour deux outils, à reconsidérer au troisième.
- [Peu de votants : avec 3 personnes, un vote à 1 se devine] → inhérent au vote de confiance ; le commentaire reste dissocié du vote.
- [Moyenne trompeuse : 5, 5, 5, 1 donne 4 et « Engagement »] → c'est pour cela que les votes à 1 ou 2 sont affichés à côté du verdict ; la décision revient à l'équipe.
- [Règles publiées depuis un autre dépôt] → un oubli de mise à jour de `roti` bloquerait le vote en production ; la tâche de publication vérifie un vote réel sur le site publié.
