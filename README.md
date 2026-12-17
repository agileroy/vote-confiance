# vote-confiance

**Vote de confiance** (poing de 1 à 5, « fist of five ») pour vérifier qu'une équipe croit en son plan avant de s'y engager, sans publicité : chacun vote depuis son téléphone, en secret, puis l'animateur révèle les résultats d'un coup.

> En cours de spécification : voir `openspec/changes/creer-vote-confiance/`.

| Doigts | Libellé |
|---|---|
| 1 | Je ne m'engage pas : c'est bloquant |
| 2 | J'ai de fortes réserves |
| 3 | J'ai des réserves, mais je m'engage |
| 4 | Je suis confiant |
| 5 | Je suis très confiant |

Verdict : l'équipe s'engage si la moyenne est d'au moins 3. Les votes à 1 ou 2 sont toujours mis en avant, pour que ces personnes s'expriment avant de conclure. Après la discussion, un nouveau tour repart de zéro, et l'évolution des tours reste visible.

Même fonctionnement et même architecture que le [ROTI](https://github.com/agileroy/roti), dans le même projet Firebase.

## Méthode

Le projet suit le développement piloté par les spécifications avec [OpenSpec](https://github.com/Fission-AI/OpenSpec) : `openspec/specs/` décrit le comportement attendu, `openspec/changes/` les changements en cours. Commandes Claude Code : `/opsx:explore`, `/opsx:propose`, `/opsx:apply`, `/opsx:archive`.
