## ADDED Requirements

### Requirement: Création d'un vote
Depuis l'accueil, « Créer un vote » SHALL créer une salle avec un code libre de 4 lettres (sans I, L ni O), au tour 1, et faire du navigateur appelant l'animateur. Un titre facultatif de 80 caractères au plus SHALL pouvoir être saisi avant la création. La vue animateur SHALL afficher le code en grand, l'adresse et un QR code menant à la vue participant.

#### Scenario: Vote créé avec un titre
- **GIVEN** l'accueil
- **WHEN** l'animateur saisit « Objectifs du PI 4 » et clique sur « Créer un vote »
- **THEN** une salle est créée, la vue animateur affiche « Objectifs du PI 4 », « Tour 1 », le code, l'adresse, le QR code et 0 vote

### Requirement: Rejoindre un vote
Un participant SHALL rejoindre la salle en scannant le QR code, en ouvrant `?salle=CODE`, ou en saisissant le code à l'accueil (majuscules et espaces ignorés), sans compte ni prénom. Un code invalide ou inconnu SHALL être signalé.

#### Scenario: Code inconnu
- **GIVEN** l'accueil
- **WHEN** un participant saisit un code qui ne correspond à aucune salle
- **THEN** il voit « Aucun vote avec ce code. »

#### Scenario: Code mal saisi
- **GIVEN** l'accueil
- **WHEN** un participant saisit « ab »
- **THEN** il voit « Le code fait 4 lettres. »

### Requirement: Vue animateur réservée
La vue animateur (`?animer=CODE`) SHALL n'être affichée qu'au navigateur qui a créé la salle ; un autre navigateur SHALL être redirigé vers la vue participant.

#### Scenario: Lien animateur partagé par erreur
- **GIVEN** une salle créée sur l'ordinateur de l'animateur
- **WHEN** un participant ouvre `?animer=CODE` sur son téléphone
- **THEN** il arrive sur la vue participant

### Requirement: Présence
La vue animateur SHALL afficher en temps réel le nombre de participants connectés (un navigateur compte une fois, quel que soit le nombre d'onglets) ; un participant qui ferme la page ou perd le réseau SHALL cesser d'être compté.

#### Scenario: Participant qui part
- **GIVEN** 3 participants connectés
- **WHEN** l'un d'eux ferme son onglet
- **THEN** la vue animateur affiche 2 participants connectés

### Requirement: Mes votes
L'accueil SHALL lister les votes créés dans ce navigateur, du plus récent au plus ancien, avec leur titre (ou « Vote sans titre »), leur date, le nombre de tours et le résultat du dernier tour révélé (moyenne et verdict) ou « Votes ouverts ». Chaque vote SHALL pouvoir être rouvert ou supprimé après confirmation. Un vote qui n'existe plus SHALL disparaître de la liste. La liste SHALL indiquer qu'elle est propre à ce navigateur.

#### Scenario: Supprimer un vote
- **GIVEN** un vote dans la liste
- **WHEN** l'animateur clique sur « Supprimer » et confirme
- **THEN** la salle et tous ses tours sont effacés, et un participant qui ouvre son lien voit « Aucun vote avec ce code. »

### Requirement: Purge après 30 jours
Les salles SHALL être supprimées 30 jours après leur création, selon le même mécanisme que le ROTI : n'importe quel navigateur peut supprimer une salle expirée dont il connaît le code, et la création d'un vote supprime les salles expirées de la liste « Mes votes » de ce navigateur. La liste des codes réservés MUST NOT être lisible en entier. Avant 30 jours, seul l'animateur SHALL pouvoir supprimer sa salle.

#### Scenario: Salle de 31 jours
- **GIVEN** une salle créée il y a 31 jours, dans la liste « Mes votes »
- **WHEN** l'animateur crée un nouveau vote depuis ce navigateur
- **THEN** l'ancienne salle, ses tours et la réservation de son code sont supprimés
