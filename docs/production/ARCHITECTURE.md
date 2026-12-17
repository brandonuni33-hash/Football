# Audit des frontières du jeu

Complément à [l'architecture historique](../../ARCHITECTURE.md). Les chemins partent de Football. L'inventaire couvre les écarts de branches et une lecture ciblée des points d'entrée et des responsabilités. Les prototypes secondaires ne sont pas tous exécutés.

## Ce qui tourne aujourd'hui

- Carrière JavaScript ES modules. main.js et application/ relient commandes et événements de core/, systèmes du domain/, état et interface. Examiner gameEngine.js, engineFacade.js et systemRegistry.js avant tout ajout. stateManager.js persiste localement avec schéma et migrations. Voir [carrière](CAREER.md).
- Chapitre Web. Vite 7.3.1, TypeScript 5.9.3, Three.js 0.180.0, Rapier 3D compat 0.19.3. web-chapter/src/main.ts pilote écrans, entrées et reprise. sim.ts compose les modules JS de lab/ et physics.ts. view.ts, city.ts, actors.ts et motion.ts matérialisent la partie. Le moteur du joueur mobile est ce client WebGL. Aucun serveur de match déployé démontré.
- Le laboratoire lab.html possède une boucle et un monde Rapier propres. dribble-lab.ts lit la poitrine en coordonnées monde, met à jour le squelette et déclenche les contacts dans la même boucle. Une modification esthétique peut donc influencer un duel. Simuler ce fichier sur un serveur tel quel importerait aussi le rendu.
- Les dépendances du chapitre ont leur propre verrou npm. La racine cible Node 22.23.2 avec @playwright/test ^1.54.2. Le chapitre utilise Playwright 1.56.1 et Chromium Sparticuz 141. Exécuter les deux installations séparément. Le build du chapitre seul ne teste aucune carrière.
- supabase/functions/beta-signup et les deux migrations beta_signups concernent la liste d'attente. Aucun contrat de monde partagé n'en découle.

## Autres pistes retrouvées

Source | Preuve et portée | Réutilisation prudente
---|---|---
Football, feature/stp-football-2d-v0 | prototype/football-2d-control-lab-v1, famille des fonctions reprises dans src/lab | Comparer les règles et les coordonnées avant tout report
Football, test/stp-11v11-pages-v8 | stp-test/11v11/eleven-v-eleven-gameplay-lab, engine.js et interactionGameplayV8.js | Examiner largeurs et rôles, aucune preuve de 22 humains synchronisés
Football, prototype/3d-semi-auto-v0 et preview/player-feel-m2-rigged-fixed | Cinq HTML prototype-3d et prévisualisation par sprites décrite dans ACTEURS.md | Références de caméra et silhouette, pas de dépendance de production
Football, engine/stp-core-foundations-v1 | stp-core/README.md, C++20 CMake GLFW OpenGL, pas fixe | Inspiration pour la boucle. Coût de portage et maintenance native disproportionnés à ce stade
STP-Football-Lab-clean | docs/GAMEPLAY_NORTH_STAR.md, scripts/ball/ball_physics.gd sur feature/ball-physics-v0-01, RigidBody3D, raycast et intégration des forces | Conserver les intentions et mesures. Godot et Rapier ont des solveurs distincts
STP_Unity_Lab | feat/raw-movement-lab-v1, RawPlayerMotor.cs, CharacterController et Input System, vitesse par défaut 5,2. Branches de terrain et CI WebGL | Comparer la réponse de la caméra et du mouvement. Aucun match complet vérifié
RigLab-Agent | benchmark/brookrig-vs-blender-weights-v1, benchmark/weights_v1/decision_engine.py contrôle les preuves de pondération | Outil de fabrication hors jeu, pas de modèle prêt à substituer prouvé
Street | Dépôt vide à la consultation | Rien à intégrer

## Choix soumis à validation

Option | Avantage | Coût et limite
---|---|---
Client actuel intégralement local | Risque de changement minimal | Autorité locale incompatible avec les compétitions partagées
Web modulaire et serveur autoritaire progressif | Réutilise les deux bases, permet de tester hors écran et de conserver le solo | Nécessite une frontière stable de simulation et des tests de latence
Port Godot ou Unity | Éditeur de scènes et animation intégrés | Réécriture des contacts, contrôles et sauvegardes, budget Safari et distribution à requalifier
Moteur natif propriétaire | Maîtrise du rendu | Pipeline mobile, réseau et outillage à entretenir dès maintenant

**Recommandation D01** — conserver Football et ses répertoires. Définir des contrats sans réorganiser les fichiers. Un seul processus métier modulaire au départ, avec des instances de match isolables quand le réseau devient nécessaire. Reporter tout découpage en microservices jusqu'à une mesure de saturation.

Frontière proposée | Entrée | Sortie et propriétaire
---|---|---
Commandes | Joystick et boutons | Intentions numérotées par joueur et pas, sans coordonnées imposées par le client
Simulation | Intentions et état initial versionné | Positions, contacts et faits de match produits par une seule instance
Présentation | Deux instantanés et faits | Poses, sons et interpolation sans écriture métier
Carrière | Résultat identifié et accepté | Progression et classement enregistrés une fois
Narration | Faits durables et point de vue | Mémoire narrative, scènes et rappels
Réseau | Sessions et intentions | Contrôle d'accès, ordre, acquittement et resynchronisation

Le premier essai devra enregistrer les points de contact calculés par le rig avant de comparer une représentation indépendante de Three.js. Conserver le chemin actuel tant que les écarts ne sont pas expliqués. Les règles temporelles et la réplication sont détaillées dans [WORLD](WORLD.md).
