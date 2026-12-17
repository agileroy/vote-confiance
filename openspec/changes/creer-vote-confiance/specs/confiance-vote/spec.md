## ADDED Requirements

### Requirement: Vote de 1 à 5 doigts
La vue participant SHALL afficher le titre du vote, le numéro du tour en cours et 5 boutons, de 1 à 5 doigts, chacun avec son chiffre, une main dessinée et son libellé : 1 « Je ne m'engage pas : c'est bloquant », 2 « J'ai de fortes réserves », 3 « J'ai des réserves, mais je m'engage », 4 « Je suis confiant », 5 « Je suis très confiant ». Le vote SHALL être enregistré au clic, avec la confirmation « Vote enregistré, merci ! Le commentaire ci-dessous est facultatif. ». Les boutons SHALL être utilisables au clavier et au doigt (au moins 44 × 44 px).

#### Scenario: Premier vote
- **GIVEN** un participant dans une salle aux votes ouverts
- **WHEN** il touche le bouton « 4 · Je suis confiant »
- **THEN** ce bouton est marqué comme choisi et le vote 4 est enregistré

### Requirement: Changer son vote
Un participant SHALL avoir un seul vote par tour, qu'il SHALL pouvoir changer tant que les votes du tour sont ouverts. Après la révélation, son vote SHALL être figé. Un participant qui recharge la page SHALL retrouver son vote et son commentaire du tour en cours.

#### Scenario: Changement d'avis
- **GIVEN** un participant qui a voté 4
- **WHEN** il touche « 2 » avant la révélation
- **THEN** son vote devient 2 et le tour compte toujours un seul vote pour lui

#### Scenario: Après la révélation
- **GIVEN** un tour révélé
- **WHEN** le participant essaie de changer son vote
- **THEN** les boutons sont désactivés et la base refuse l'écriture

### Requirement: Commentaire facultatif
Sous la question « Qu'est-ce qui te ferait monter d'un doigt ? », un participant SHALL pouvoir laisser un commentaire de 1 à 500 caractères, avec ou sans vote, l'envoyer avec le bouton « Envoyer le commentaire », le modifier et le retirer tant que les votes du tour sont ouverts. Un participant a au plus un commentaire par tour.

#### Scenario: Commentaire au deuxième tour
- **GIVEN** un participant qui a commenté au tour 1
- **WHEN** le tour 2 s'ouvre
- **THEN** son champ de commentaire est vide, et son commentaire du tour 1 reste dans les résultats du tour 1

### Requirement: Anonymat et dissociation
Aucun prénom ne SHALL être demandé ni affiché. Le vote et le commentaire d'un participant SHALL être stockés sans lien lisible par un autre que lui : l'animateur et les autres participants MUST NOT pouvoir relier un commentaire à un vote, ni d'un tour à l'autre. La vue participant SHALL rappeler que le vote et le commentaire sont anonymes et dissociés.

#### Scenario: L'animateur tente de relier
- **GIVEN** un tour révélé avec 3 votes et 3 commentaires
- **WHEN** l'animateur lit tout ce que la base lui permet de lire
- **THEN** il obtient les votes et les commentaires, mais aucune donnée qui associe un commentaire à un vote

### Requirement: Votes cachés avant la révélation
Avant la révélation du tour en cours, un participant MUST NOT pouvoir lire les votes ni les commentaires des autres pour ce tour, ni dans l'interface ni dans la base. Après la révélation, il SHALL voir les mêmes résultats que l'animateur.

#### Scenario: Participant curieux
- **GIVEN** un tour aux votes ouverts
- **WHEN** un participant tente de lire les votes du tour
- **THEN** la base refuse la lecture
