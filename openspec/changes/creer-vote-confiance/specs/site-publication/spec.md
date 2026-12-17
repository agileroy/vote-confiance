## ADDED Requirements

### Requirement: Publication automatique
Le site SHALL être publié sur GitHub Pages, à l'adresse https://agileroy.github.io/vote-confiance/, à chaque push sur `main`. Les tests automatiques SHALL être lancés avant la publication, et la publication MUST NOT avoir lieu si un test échoue. Les tests SHALL aussi être lancés sur chaque pull request, sans publication. Les fichiers publiés SHALL être versionnés pour éviter les styles et scripts périmés en cache.

#### Scenario: Test en échec
- **GIVEN** un push sur `main` qui casse un test
- **WHEN** le workflow GitHub Actions s'exécute
- **THEN** le job de tests échoue et le site publié reste la version précédente

### Requirement: Interface et appareils
L'interface SHALL être en français. La vue animateur SHALL être lisible projetée (1280 px et plus) et la vue participant utilisable sur téléphone (360 px et plus), sans défilement horizontal. Le site SHALL fonctionner en thème clair et sombre, avec un bouton de bascule mémorisé ; sans choix mémorisé, le thème suit le système.

#### Scenario: Participant sur téléphone
- **GIVEN** un téléphone de 360 px de large
- **WHEN** le participant vote, commente puis consulte les résultats
- **THEN** tout tient dans la largeur de l'écran, sans défilement horizontal

### Requirement: Service tiers limité à Firebase
Le site MUST NOT charger de police web, de CDN, de traceur ni de publicité. Firebase SHALL être le seul service tiers. Si le service est injoignable, le site SHALL l'indiquer dès l'ouverture (« Service temps réel injoignable : vérifiez votre réseau, le VPN de l'entreprise le bloque. »).

#### Scenario: Réseau qui bloque Firebase
- **GIVEN** un réseau qui bloque Firebase
- **WHEN** l'utilisateur ouvre le site ou le lien d'un vote
- **THEN** le message de service injoignable s'affiche à la place de l'accueil ou du vote

### Requirement: Connexion au service temps réel
Le site SHALL n'utiliser que des connexions HTTPS (port 443) vers Firebase, avec une connexion anonyme. Si la connexion est perdue, l'écran SHALL afficher « Connexion perdue, reconnexion… » et reprendre automatiquement.

#### Scenario: Coupure réseau
- **GIVEN** un participant dans une salle
- **WHEN** sa connexion est coupée puis rétablie
- **THEN** le message s'affiche pendant la coupure, puis la salle se met à jour

### Requirement: Mode démo
Avec `?demo` dans l'adresse, le site SHALL fonctionner sans Firebase, entre les onglets d'un même navigateur, chaque onglet étant un participant distinct.

#### Scenario: Essai à plusieurs onglets
- **GIVEN** un onglet animateur et deux onglets participants ouverts avec `?demo`
- **WHEN** les deux participants votent et l'animateur révèle
- **THEN** les trois onglets affichent le même verdict et les mêmes résultats

### Requirement: Écritures contrôlées par la base
Les règles de la branche `confiance` SHALL n'autoriser que l'animateur à révéler, rouvrir, ouvrir un nouveau tour et supprimer sa salle (ou n'importe qui après 30 jours). Un participant SHALL n'écrire que son propre vote (entier de 1 à 5), son propre commentaire (1 à 500 caractères) et sa présence, seulement dans le tour en cours et tant qu'il est ouvert.

#### Scenario: Participant malveillant
- **GIVEN** un participant d'un tour ouvert
- **WHEN** il tente d'écrire le vote d'un autre, un vote de 6, de modifier le commentaire d'un autre, de révéler ou d'ouvrir un tour
- **THEN** les règles refusent l'écriture

### Requirement: Lectures contrôlées par la base
Les votes et commentaires d'un tour SHALL être lisibles par l'animateur, et par tous seulement après la révélation de ce tour ou une fois le tour terminé. Le lien entre un participant et son commentaire SHALL n'être lisible que par lui.

#### Scenario: Animateur qui cherche l'auteur d'un commentaire
- **GIVEN** un tour révélé
- **WHEN** l'animateur tente de lire le lien entre les participants et les commentaires
- **THEN** les règles refusent la lecture

### Requirement: Règles partagées publiées depuis le ROTI
La branche `confiance` SHALL être écrite, testée et publiée depuis le dépôt `roti`, seul éditeur de `database.rules.json` dans le projet Firebase `roti-vleroy`. Ce dépôt SHALL en garder une copie identique dans `tests/database.rules.json`, sous laquelle ses tests jouent les parcours ; il MUST NOT publier lui-même les règles.

#### Scenario: Copie périmée
- **GIVEN** une copie `tests/database.rules.json` sans la branche `confiance`
- **WHEN** les tests s'exécutent
- **THEN** un test échoue et le site n'est pas publié
