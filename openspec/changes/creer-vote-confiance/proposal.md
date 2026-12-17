## Why

À la fin d'un PI Planning, d'un sprint planning ou de toute réunion qui débouche sur un plan, le vote de confiance (poing de 1 à 5) vérifie que l'équipe croit au plan avant de s'y engager. À main levée, les avis s'alignent sur les premiers doigts levés, et ceux qui doutent n'osent pas montrer un ou deux doigts. Le ROTI (https://agileroy.github.io/roti/) a déjà résolu ce problème pour la fin de réunion : vote caché au téléphone, puis révélation. Le vote de confiance a besoin du même mécanisme, avec un verdict et plusieurs tours.

## What Changes

- **Salles de vote** : comme le ROTI, l'animateur crée une salle (titre facultatif, par exemple « Objectifs du PI 4 »), projette le code de 4 lettres, l'adresse et le QR code ; les participants rejoignent depuis leur téléphone, sans compte ni prénom.
- **Vote** : 5 boutons de 1 à 5 doigts, chacun avec son libellé (de « Je ne m'engage pas : c'est bloquant » à « Je suis très confiant »), et un commentaire anonyme facultatif guidé par la question « Qu'est-ce qui te ferait monter d'un doigt ? ». Vote et commentaire modifiables jusqu'à la révélation.
- **Anonymat** : repris du ROTI ; personne, pas même l'animateur, ne peut relier un commentaire à un vote.
- **Révélation et verdict** : « Révéler » affiche sur tous les écrans la moyenne (« 3,6 / 5 »), la répartition de 5 à 1 doigt, les commentaires et un verdict : « L'équipe s'engage » si la moyenne est d'au moins 3, sinon « Pas d'engagement pour l'instant ». Le nombre de votes à 1 ou 2 est toujours mis en avant (« 1 vote à 1 ou 2 : à écouter avant de conclure »).
- **Tours** : après la discussion, « Nouveau tour » efface l'écran et relance un vote à zéro ; les tours précédents restent consultables, et la vue animateur montre l'évolution (« Tour 1 : 2,6 → Tour 2 : 3,4 »). « Rouvrir les votes » accueille un retardataire dans le tour en cours, sans repartir de zéro.
- **Copier la synthèse** : titre, date, résultat de chaque tour (moyenne, verdict, répartition) et commentaires, prêts à coller dans un compte rendu.
- **Mes votes** : l'accueil liste les votes créés dans ce navigateur, à rouvrir ou à supprimer ; purge automatique à 30 jours.
- **Mode démo** (`?demo`) : sans Firebase, entre les onglets d'un même navigateur.
- **Règles Firebase** : nouvelle branche `confiance`, ajoutée dans `database.rules.json` du dépôt `roti` (seul éditeur des règles) avec ses tests, puis recopiée dans `tests/database.rules.json` de ce dépôt.
- **Boîte à outils** : carte « Vote de confiance » dans https://agileroy.github.io/outils/.

Hors périmètre : choix de la règle de verdict par l'animateur (seuil fixe à 3 de moyenne), vote nominatif, plusieurs équipes dans une même salle (vote de confiance du train SAFe agrégé), historique d'une équipe dans le temps, tuto vidéo (à faire après la première version), interface en anglais.

## Capabilities

### New Capabilities

- `confiance-room` : création d'une salle, code et QR code, rejoindre, présence, liste « Mes votes », suppression et purge après 30 jours.
- `confiance-vote` : vue participant : 1 à 5 doigts et libellés, commentaire facultatif, modification jusqu'à la révélation, anonymat et dissociation vote / commentaire.
- `confiance-results` : vue animateur : suivi en direct sans dévoiler, révélation, moyenne, répartition, verdict, votes à 1 ou 2 mis en avant, commentaires, rouvrir les votes, synthèse.
- `confiance-rounds` : tours successifs, remise à zéro, historique et évolution des tours.
- `site-publication` : publication GitHub Pages, interface (langue, appareils, thèmes), service tiers limité à Firebase, mode démo, règles partagées publiées depuis `roti`.

### Modified Capabilities

_Aucune dans ce dépôt._ Dans le dépôt `roti`, `database.rules.json` gagne la branche `confiance` et ses tests ; le README de `roti` mentionne le nouvel outil parmi ceux qui partagent la base.

## Impact

- Ajoutés dans `vote-confiance` : `site/` (repris de `roti` et adapté), `tests/`, `.github/workflows/pages.yml` (sans le job `rules`), `package.json`, `README.md`, `openspec/` et les commandes OpenSpec de `.claude/`.
- Dépôt `roti` : branche `confiance` dans `database.rules.json`, `tests/confiance-rules.test.mjs`, README. La publication automatique des règles par le workflow de `roti` s'en charge.
- Dépôts `meteo-sprint` et `quizz` : recopie de `database.rules.json` dans leur `tests/`, comme à chaque changement de règles.
- `agileroy.github.io` : carte « Vote de confiance » dans `outils/index.html`.
- Action manuelle de l'auteur : vérifier que GitHub Pages publie depuis « GitHub Actions » dans les réglages de `vote-confiance`.
