# STP Studio · état des connexions

Le canal candidat ne modifie pas le stable. Les références restent épinglées ; main, les branches Astra et les versions utilisées par Landers restent déployées à part.

| Ateliers / moteurs | Référence Git | État dans cette intégration |
|---|---|---|
| Character Studio V4.3 | art/master-character-v43 @ adca5a3, art/master-v43/. [Atelier public de référence](https://stp-atelier-master-v43.vercel.app/) | Comparateur artistique réutilisé. Portrait V4.3 lourd et non animé : ne pas le sélectionner comme personnage de match. Le sélecteur commun charge à part les versions mobiles de Yanis. |
| Studio interactif / performance / rig / animation | feature/stp-animation-standard-v1 @ 1cbbfcc, performance/ ; fondation jouable feature/stp-character-animation-system-v1 @ 537e39b | Interface et build Astra repris. Sa scène et sa simulation 3×3 restent propres au prototype. Choix partagé personnage/pack vers la scène Dot ; pas deux moteurs en même temps. |
| Runtime Yanis / rig / Locomotion 06 | feature/stp-adaptive-dribbling-v1 @ fc9fbcb, Studio 05 1981945, rig 31864d2 ; source Locomotion 06 57080ce | Yanis Studio 05 et rig V2.1 proposés avec compatibilités. Pack candidat Trot 06 exporté du Blender réel ; couche de rotation, jamais mouvement racine ou contacts. Art et iPhone à valider avant promotion. |
| Dribble, contrôles, conduire, Toucher fin, duel, diagnostic | feature/stp-adaptive-dribbling-v1 @ fc9fbcb, web-chapter/ | Même entrée Lab et mêmes commandes. Catalogue commun et profil joueur partagé. |
| Stadium Studio | feature/stp-stadium-studio-v1 @ 835fa415, stadium-studio/ | Studio séparé, 25 environnements. JSON v2 avec limites et spawns ; export GLB n’est pas à lui seul un terrain de match ni une validation artistique mobile. |
| Chapitre 3D T0 | feature/stp-web-3d-chapter-one @ 1c46ddaed7, web-chapter/ | Prototype City jouable ; moteur/sauvegarde locaux. Pas de remplacement ni de pont carrière annoncé. |
| 11v11 | test/stp-11v11-pages-v8 @ e8d5045c26 | Référence 2D et simulations, non un match 3D unifié. |
| Carrière, World, narration | integration/stp-world-foundation-v1 @ ab24f4fc2e, pont 66ca980531, modèle World 1d64df0788, couche narrative 54dd42f696 | Dossiers et contrats existants, pont provisoire pas branché. Aucune sauvegarde partagée ni persistance multijoueur validée. |
