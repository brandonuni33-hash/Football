# Carrière, simulation et mémoire

## Patrimoine réutilisable dans Football

Responsabilité | Sources | Point de contrôle avant raccord
---|---|---
Création et trajectoire | domain/career/originCatalog.js, initialOriginPolicy.js, careerLifecycleSystem.js, careerSystem.js | Associer les réponses du prologue à une origine sans réécrire les choix inconnus
Progression | domain/player/matchProgressionSystem.js, potentialSystem.js, domain/training/trainingManager.js | Vérifier temps de jeu, rôle, âge et application unique
Temps et compétitions | domain/calendar/calendarSystem.js, domain/competition/seasonScheduleBuilder.js, competitionSystem.js, cupSystem.js, domain/career/seasonSystem.js | SeasonSystem.finalize et réinitialisation des statistiques après attribution des résultats
Marché et entourage | domain/transfer/interestPipeline.js, transferSystem.js, domain/relationship/relationshipMemory.js, domain/family et domain/agent | Distinguer offre, accord et changement effectif de club
Long terme | generationHandoffSystem.js et familyLegacySystem.js dans domain/career | Garder isolé du premier parcours, contrôler les identités entre générations

Trois chemins produisent des conséquences potentielles. Le match simulé dans domain/match/simulatedMatchSystem.js mobilise évaluation, sélection, progression, compétition et économie. Le chemin interactif historique utilise interactiveMatchController, interactiveMatchRuntime, choix et mémoire de match. Le city joue chaque pas physique dans web-chapter/src/sim.ts. Ne jamais rejouer un match du city dans le simulateur pour produire ses statistiques. La première rencontre de quartier doit rester hors classement officiel sauf décision éditoriale.

## Mémoire

application/narrativeOrchestrator.js appelle le moteur sur fin de match ou bloc puis le présentateur. domain/narrative/narrativeEngine.js assemble collecte, normalisation, contexte, lecture mémoire, importance, fils, arcs, planification et composition. narrativeStateReducer écrit l'état narratif. state/narrativeState.js v2 distingue cet état de careerMemory et des notifications. Les plafonds incluent 500 faits traités, 150 entrées de journal, 60 séquences récentes et 100 rappels. Un fait sorti de cette fenêtre ne doit jamais pouvoir redonner une récompense.

Le prologue dans web-chapter/src/story.ts suit son propre script. main.ts sérialise player, answers et resume sous stp.chapter1.v1 avec des exceptions de stockage ignorées. Aucune conversion automatique vers state/stateManager.js. Avant toute migration, tester quota refusé, profil ancien, reprise au milieu du prologue et restauration des deux copies.

## Proposition de rythme

Une chronologie, plusieurs politiques de présentation. Étudier refactor/career-director-foundation, docs/career-refactor-roadmap.md, cinq niveaux de SKIP à LANDMARK. Branche à cinq commits propres et 170 de retard. Comparer les règles individuellement. En rapide, agréger entraînements et matchs secondaires en gardant les décisions irréversibles. En longue, détailler semaines et conséquences. En libre, isoler la progression. Le temps partagé de World interdit à un client d'avancer seul le calendrier.

La durée d'une semaine exige de convenir de la fin de carrière et des minutes quotidiennes d'un joueur régulier. Mesurer le temps réel des scènes, rencontres et menus sur plusieurs parcours. Aucun parcours complet chronométré à ce stade.
