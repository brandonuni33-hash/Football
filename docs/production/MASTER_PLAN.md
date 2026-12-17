# Street to Pro · Direction de production
Phase 00 · 17 décembre 2026 · proposition soumise au directeur créatif

Un humain incarne un seul footballeur. La priorité est de pouvoir terminer un match agréable sur téléphone et retrouver ses conséquences dans la vie du joueur. Ensuite viennent les variantes de rythme, le jeu partagé et la persistance européenne.

**Référence auditée** — Football main 11ad1a9 et feature/stp-contact-lab 80f5d7a. Ce dernier ajoute 132 fichiers sous web-chapter. Le [chapitre V3](https://street-to-pro-city-v3.vercel.app/) et le [laboratoire](https://street-to-pro-dribble-lab.vercel.app/) ont des entrées distinctes. Conserver leurs déploiements et les sauvegardes. Aucun nouveau candidat publié pendant cet audit.

## Lecture par responsabilité
- [Architecture et comparaison](ARCHITECTURE.md) · [Inventaire GitHub](BRANCHES.md) · [Décisions](DECISIONS.md)
- [Gameplay](GAMEPLAY.md) · [Carrière et narration](CAREER.md) · [Direction artistique](ART_DIRECTION.md)
- [Monde et coopération](WORLD.md) · [Économie](ECONOMY.md)
- [État réel](PROGRESS.md) · [Tests](TESTS.md) · [Risques et priorités](BACKLOG.md)

## Ordre et conditions de sortie proposés

Chaque ligne exige en plus l'accord explicite du directeur créatif avant fusion majeure. Les seuils restent à approuver. Un échec conserve la version jouable précédente.

Phase | Travail autorisable après la précédente | Preuve attendue
---|---|---
00 | Cartographie et choix | Documents relus, inconnues listées, décision sur D01 à D04
01 | Stabiliser la référence mobile | Trois matchs consécutifs sur iPhone cible, mesures et critères de TESTS, aucun blocage, appréciation des appuis et du duel signée
02 | Définir les frontières du match | Même enregistrement d'entrées avec et sans rendu sur même build, mêmes buts et chronologie des contacts à tolérance approuvée, aucune régression tactile
03 | Relier une rencontre à une carrière de test | Victoire, défaite et nul appliqués une seule fois après double envoi et rechargement, ancien profil toujours lisible, souvenir narratif cohérent
04 | Carrière rapide puis longue | Parcours rapide terminé en sept jours maximum selon cadence convenue, saison longue sans saut de fait obligatoire, reprise et fin de saison rejouées
05 | Mode libre | Deux rotations d'événements testées hors ligne puis après reprise, aucune fuite de récompense vers une carrière
06 | Coopération à deux | Deux clients, une instance autoritaire, déconnexion et retour au même score, résultat unique et décisions privées isolées
07 | Monde européen pilote | 100 comptes de test, semaine simulée avec matches concomitants, absences, mercato, redémarrage et rapprochement comptable sans doublon
08 | Ouverture progressive | Test de charge au pic défini, restauration chronométrée, supervision et retour arrière répétés, revue des droits et données

## Règle de mission
Lire ce dossier et les références du sous-système. Consigner le SHA de départ, dépendances, risques, critères et périmètre autorisé. Créer une branche dédiée. En cas de changement d'un acquis, attendre l'accord sur la justification. Après intervention, archiver commandes, mesures, échecs et lien de prévisualisation si nécessaire. Actualiser PROGRESS, TESTS, BACKLOG et DECISIONS. Le responsable technique recommande, le directeur créatif tranche. Aucun accord implicite.
