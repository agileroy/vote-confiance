## ADDED Requirements

### Requirement: Nouveau tour
Après la révélation d'un tour, la vue animateur SHALL proposer « Nouveau tour ». Un clic SHALL ouvrir le tour suivant, vide : aucun vote ni commentaire n'est reporté, et toutes les vues participant affichent le nouveau numéro de tour avec des boutons vierges. Une salle SHALL compter au plus 20 tours ; seul l'animateur SHALL pouvoir ouvrir un tour, et seulement après la révélation du tour en cours.

#### Scenario: Deuxième tour après discussion
- **GIVEN** le tour 1 révélé avec « Pas d'engagement pour l'instant »
- **WHEN** l'animateur clique sur « Nouveau tour »
- **THEN** les participants voient « Tour 2 », sans vote choisi, et la vue animateur affiche 0 vote

#### Scenario: Participant qui force un tour
- **GIVEN** le tour 1 aux votes ouverts
- **WHEN** un participant tente d'écrire `round: 2` dans la salle
- **THEN** la base refuse l'écriture

#### Scenario: Vote dans un tour fermé
- **GIVEN** le tour 2 ouvert
- **WHEN** un participant tente d'écrire un vote pour le tour 1
- **THEN** la base refuse l'écriture

### Requirement: Historique des tours
Dès qu'une salle compte plus d'un tour, la vue animateur SHALL afficher une frise des tours, dans l'ordre, avec pour chaque tour révélé sa moyenne et son verdict ; un clic sur un tour passé SHALL afficher ses résultats complets (répartition, votes à 1 ou 2, commentaires). Les résultats des tours terminés SHALL rester lisibles par les participants.

#### Scenario: Évolution visible
- **GIVEN** le tour 1 terminé à 2,6 et le tour 2 révélé à 3,4
- **WHEN** l'animateur regarde l'écran projeté
- **THEN** la frise affiche « Tour 1 · 2,6 · Pas d'engagement » puis « Tour 2 · 3,4 · Engagement »

#### Scenario: Consulter un tour passé
- **GIVEN** la frise des tours
- **WHEN** l'animateur clique sur « Tour 1 »
- **THEN** il voit la répartition et les commentaires du tour 1, puis revient au tour en cours
