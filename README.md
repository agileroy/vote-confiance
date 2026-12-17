# vote-confiance

**Vote de confiance** (poing de 1 à 5, « fist of five ») pour vérifier qu'une équipe croit en son plan avant de s'y engager, sans publicité : chacun vote depuis son téléphone, en secret, puis l'animateur révèle le verdict d'un coup.

**Site : https://agileroy.github.io/vote-confiance/**

| Doigts | Libellé |
|---|---|
| 5 | Je suis très confiant |
| 4 | Je suis confiant |
| 3 | J'ai des réserves, mais je m'engage |
| 2 | J'ai de fortes réserves |
| 1 | Je ne m'engage pas : c'est bloquant |

## Fonctionnement

- **Une salle par vote** : l'animateur clique sur « Créer un vote » (sujet facultatif, par exemple « Objectifs du PI 4 ») et projette son écran : code de 4 lettres, adresse et QR code. Les participants rejoignent depuis leur téléphone, sans compte ni prénom.
- **Vote** : 5 boutons de 1 à 5 doigts, chacun avec son libellé, enregistrés au clic ; un commentaire facultatif sous la question « Qu'est-ce qui te ferait monter d'un doigt ? » (500 caractères au plus). Vote et commentaire se changent jusqu'à la révélation.
- **Anonymat** : le vote et le commentaire sont stockés séparément, sans lien lisible par un autre que leur auteur. Personne, pas même l'animateur, ne peut savoir quel commentaire va avec quel vote.
- **Révélation et verdict** : avant, l'écran de l'animateur n'affiche que le nombre de votes, de commentaires et de participants connectés. « Révéler » fige les votes et affiche sur tous les écrans le verdict, la moyenne (« 3,6 / 5 »), la répartition et les commentaires. L'équipe s'engage si la moyenne (exacte, non arrondie) est d'au moins 3 (règle SAFe). Les votes à 1 ou 2 sont toujours signalés (« 1 vote à 1 ou 2 : à écouter avant de conclure »), même quand l'équipe s'engage.
- **Tours** : après la discussion, « Nouveau tour » relance un vote vierge (20 tours au plus). Les tours terminés restent consultables par tous ; une frise montre l'évolution (« Tour 1 · 2,6 · Pas d'engagement → Tour 2 · 3,4 · Engagement »). « Rouvrir les votes » accueille un retardataire dans le tour en cours.
- **Copier la synthèse** : titre, date, puis pour chaque tour révélé la moyenne, le verdict, les votes à 1 ou 2, la répartition et les commentaires, prêts à coller dans un compte rendu.
- **Mes votes** : l'accueil liste les votes créés dans ce navigateur (sujet, date, nombre de tours, résultat du dernier tour), à rouvrir ou à supprimer. Les salles sont supprimées 30 jours après leur création.
- **Mode démo** : avec `?demo` dans l'adresse, l'outil fonctionne sans Firebase, entre les onglets d'un même navigateur.

## Tuto vidéo

Un tuto vidéo d'environ 1 min 25, avec voix off et sous-titres, est intégré à l'accueil (`site/video/`) : créer un vote, copier le lien, voter et commenter, révéler le verdict, lancer un nouveau tour, copier la synthèse. Il est filmé sur le site en mode démo, avec quatre participants dans d'autres onglets.

## Réseau d'entreprise

Le VPN de l'entreprise (proxy Zscaler) bloque GitHub Pages et Firebase : voter depuis son téléphone, hors VPN, via le QR code.

## Architecture

Site statique (HTML/CSS/JavaScript, sans build) publié sur GitHub Pages, polices système, ni CDN ni traceur. Architecture et code repris du [ROTI](https://github.com/agileroy/roti). Seul service tiers : Firebase Realtime Database (connexion anonyme), dans le projet Firebase `roti-vleroy`, partagé avec le ROTI, la Météo du sprint et le Quiz.

- `site/js/confiance-core.js` : logique pure (libellés, code de salle, validations, moyenne, verdict, répartition, tours, synthèse, liste « Mes votes »), testée avec Node.js ;
- `site/js/confiance-store.js` : actions sur la base (création, purge, vote, commentaire, révélation, réouverture, nouveau tour, suppression, présence) ; chaque rôle ne lit que les nœuds qui lui sont permis ;
- `site/js/firebase-db.js` (seul module qui parle à Firebase), `site/js/memory-db.js` (même interface en mémoire, pour les tests et le mode démo), `site/js/firebase-config.js` ;
- `site/js/ui.js` : accueil, vue participant et vue animateur ; `site/js/hand.js` : main dessinée en SVG (1 à 5 doigts) ; `site/js/theme.js` : thème clair ou sombre ; `site/js/app.js` : point d'entrée ;
- `site/vendor/qrcode-generator-1.4.4.js` : QR code de la salle (licence MIT).

### Règles de sécurité

Les règles de la base sont écrites, testées et publiées **depuis le dépôt `roti`** (`database.rules.json`, branche `confiance`, tests `tests/confiance-rules.test.mjs`), seul éditeur des règles du projet. Ce dépôt en garde une copie identique dans `tests/database.rules.json`, sous laquelle ses tests jouent les parcours ; il ne publie pas les règles. Après toute modification dans `roti`, recopier le fichier ici.

Le tour en cours est rangé en chaîne (`"1"` à `"20"`) : les règles ne comparent ainsi que des chaînes.

```
confiance/expiry/{code}                             { createdAt, hostUid }   réservation du code, purge à 30 jours
confiance/rooms/{code}/meta                         { hostUid, createdAt, title, status: open | revealed, round: "1".."20" }
confiance/rooms/{code}/rounds/{tour}/votes/{uid}    1 à 5
confiance/rooms/{code}/rounds/{tour}/comments/{cid} texte du commentaire (identifiant aléatoire, sans auteur)
confiance/rooms/{code}/rounds/{tour}/claimed/{cid}  true : identifiant déjà attribué
confiance/rooms/{code}/rounds/{tour}/mine/{uid}     cid du commentaire de ce participant, lisible par lui seul
confiance/rooms/{code}/participants/{uid}/connections/{id}   présence (une entrée par onglet)
```

Un participant n'écrit que dans le tour en cours, tant qu'il est ouvert. Les votes et commentaires d'un tour sont lisibles par l'animateur, et par tous une fois le tour révélé ou terminé. Seul l'animateur ouvre un nouveau tour, après la révélation, vers un tour encore vierge.

## Développement

```sh
npm test                                          # logique, parcours complets sous les règles
python3 -m http.server 8765 --directory site      # puis http://localhost:8765/?demo
```

Chaque push sur `main` lance les tests puis publie `site/` sur GitHub Pages ; un test en échec bloque la publication.

## Méthode

Le projet suit le développement piloté par les spécifications avec [OpenSpec](https://github.com/Fission-AI/OpenSpec) : `openspec/specs/` décrit le comportement attendu, `openspec/changes/` les changements en cours. Commandes Claude Code : `/opsx:explore`, `/opsx:propose`, `/opsx:apply`, `/opsx:archive`.
