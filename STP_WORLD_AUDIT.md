# Audit Foundation V1 — provisoire

Sources : main, feature/stp-web-3d-chapter-one, integration/chapter3d-career-bridge-v1 et comparaisons de branches.

| Système | Source | État / décision |
|---|---|---|
| Narration | domain/narrative, application/narrativeOrchestrator.js | conserver moteur historique |
| Prologue | web-chapter/src/story.ts | 5 souvenirs, 17 réponses, 24 répliques ; conserver IDs |
| Joueur | domain/player/playerSystem.js, player.js | modèle canonique, sept origines |
| Carrière | application/careerApplication.js | suppose un club et un contrat ; blocage sans club |
| Sauvegarde | state/stateManager.js | canonique ; chapitre utilise une autre clé |
| World Model | engine/world-model-v1 | 5 fichiers modifiés, intégration à tester |
| Editor | engine/stp-editor-shell-v0 | comparaison main montre prototypes 3D ; Narrative Studio non confirmé |
| Core C++ | engine/stp-core-foundations-v1 | prototype séparé, ne pas substituer au JS |
| 3D | web-chapter | préserver gameplay |
| Career Hub | ui/career/careerHubPresenter.js | réutiliser |
| Labs et art | branches test/player-feel*, art/master-character*, test/stp-11v11* | isoler, audit détaillé restant |

Audit non exhaustif : comparaison full-game-recovery en erreur ; pagination branches et inspection PR restantes. Aucun doublon supprimé.