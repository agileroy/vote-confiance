## ADDED Requirements

### Requirement: Suivi en direct sans dévoiler
Tant que les votes du tour sont ouverts, la vue animateur SHALL afficher en temps réel le nombre de votes, de commentaires et de participants connectés, et rien qui permette de deviner les votes.

#### Scenario: Votes qui arrivent
- **GIVEN** la vue animateur projetée, votes ouverts
- **WHEN** deux participants votent et l'un commente
- **THEN** l'écran affiche « 2 votes » et « 1 commentaire », sans aucune valeur

### Requirement: Révéler
« Révéler » SHALL être désactivé tant que le tour n'a aucun vote. Un clic SHALL figer les votes du tour et afficher d'un coup, sur la vue animateur et sur toutes les vues participant, le verdict, la moyenne, la répartition, les votes à 1 ou 2 et les commentaires du tour.

#### Scenario: Révélation
- **GIVEN** un tour avec les votes 5, 4, 4, 4 et 1
- **WHEN** l'animateur clique sur « Révéler »
- **THEN** tous les écrans affichent « L'équipe s'engage », la moyenne 3,6 sur 5, la répartition et « 1 vote à 1 ou 2 : à écouter avant de conclure »

### Requirement: Verdict
Le verdict SHALL être « L'équipe s'engage » si la moyenne des votes du tour est d'au moins 3, et « Pas d'engagement pour l'instant » sinon. Il SHALL être signalé par un texte et une couleur, jamais par la couleur seule.

#### Scenario: Moyenne sous le seuil
- **GIVEN** un tour avec les votes 4, 3, 2, 2 et 2
- **WHEN** les résultats sont révélés
- **THEN** la moyenne affichée est « 2,6 / 5 » et le verdict « Pas d'engagement pour l'instant »

#### Scenario: Moyenne exactement à 3
- **GIVEN** un tour avec les votes 4 et 2
- **WHEN** les résultats sont révélés
- **THEN** le verdict est « L'équipe s'engage »

### Requirement: Votes à 1 ou 2 mis en avant
Quand un tour révélé compte au moins un vote à 1 ou 2, la vue SHALL afficher leur nombre à côté du verdict, avec l'invitation « à écouter avant de conclure », quel que soit le verdict. Sans vote à 1 ou 2, l'encart SHALL être absent.

#### Scenario: Engagement avec un vote bloquant
- **GIVEN** un tour avec les votes 5, 5, 5 et 1
- **WHEN** les résultats sont révélés
- **THEN** le verdict est « L'équipe s'engage » et l'encart affiche « 1 vote à 1 ou 2 : à écouter avant de conclure »

### Requirement: Moyenne et répartition
La moyenne SHALL être arrondie à une décimale et écrite à la française (« 3,6 / 5 »), avec le nombre de votes. La répartition SHALL montrer, de 5 à 1 doigt, une barre proportionnelle, le nombre et le pourcentage de votes, y compris pour les valeurs sans vote.

#### Scenario: Valeur absente
- **GIVEN** les votes 5, 4 et 4
- **WHEN** les résultats sont révélés
- **THEN** les lignes 3, 2 et 1 affichent 0 vote et une barre vide

### Requirement: Commentaires
Les commentaires du tour SHALL s'afficher après la révélation, sans vote associé, dans un ordre qui ne reflète ni l'ordre d'arrivée ni les votes. Sans commentaire, la vue SHALL afficher « Aucun commentaire. ». Le texte SHALL être affiché comme du texte, jamais interprété comme du HTML.

#### Scenario: Commentaire piégé
- **GIVEN** un commentaire « <img src=x onerror=alert(1)> »
- **WHEN** les résultats sont révélés
- **THEN** le texte s'affiche tel quel et aucun script ne s'exécute

### Requirement: Rouvrir les votes
Après la révélation, « Rouvrir les votes » SHALL remettre le tour en cours en votes ouverts : votes et commentaires déjà donnés sont conservés, redeviennent modifiables et sont de nouveau cachés jusqu'à la prochaine révélation. Le numéro du tour ne change pas.

#### Scenario: Retardataire
- **GIVEN** le tour 2 révélé avec 5 votes
- **WHEN** l'animateur rouvre les votes et qu'un retardataire vote
- **THEN** le tour 2 compte 6 votes, et la prochaine révélation en tient compte

### Requirement: Copier la synthèse
Après une révélation, « Copier la synthèse » SHALL copier en texte brut le titre, la date, puis pour chaque tour révélé : moyenne, verdict, nombre de votes à 1 ou 2, répartition de 5 à 1 et commentaires.

#### Scenario: Deux tours
- **GIVEN** une salle avec le tour 1 à 2,6 et le tour 2 à 3,4, tous deux révélés
- **WHEN** l'animateur clique sur « Copier la synthèse »
- **THEN** le texte copié contient « Tour 1 : 2,6 / 5, pas d'engagement » puis « Tour 2 : 3,4 / 5, l'équipe s'engage », chacun avec sa répartition et ses commentaires
