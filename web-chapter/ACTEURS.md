# Les joueurs du city

La distribution utilise un modèle humanoïde créé pour ce chapitre et animé par squelette. Les huit instances partagent le même maillage de départ et les mêmes clips. Elles varient par le gabarit, les proportions du bas du visage, la coiffure et les couleurs. L’équipe du héros porte du bleu et les adversaires du rouge. Les deux gardiens portent du vert et du jaune.

## Sources et décisions

- Dans Football, le relevé des objets Git des branches récupérées ne contient pas de modèle GLB, glTF, Blender, FBX ou OBJ. L’aperçu [Player Feel Mission 2](https://github.com/brandonuni33-hash/Football/tree/preview/player-feel-m2-rigged-fixed/previews/player-feel/mission-2-rigged-fixed) assemble une planche de sprites WebP. La vue en perspective et le changement de tenue ont motivé la création d’un maillage 3D.
- Le catalogue [Avatar V0](https://github.com/brandonuni33-hash/Football/blob/agent/stp-avatar-v0/prototype/avatar-v0/avatarModel.js) fournit les quatre teints, six coupes et cinq couleurs de cheveux. Les tenues du quartier et les apparences des partenaires sont des interprétations propres au chapitre.
- L’inventaire récursif des 45 branches de RigLab-Agent a identifié 330 chemins de fichiers distincts, sans modèle ni animation 3D directement importable. Le générateur organique du laboratoire sert de banc d’essai au placement des os. Le [contrat canonique](https://github.com/brandonuni33-hash/RigLab-Agent/blob/main/riglab/contracts/canonical_skeleton.py) a fourni les noms, l’ordre et la parenté des 17 os. Les coordonnées de repos, les poids, les vêtements, les coiffures et les animations sont nouveaux.
- Aucune capture de mouvement, texture de personnage ou géométrie externe n’est requise. Le numéro dorsal est dessiné au chargement sur une texture de 128 × 128 pixels.

## Reproduction et contrôle

Le fichier livré `public/actors/joueurs.glb` occupe 473 136 octets. Pour le reconstruire, exécuter `python3 tools/players.py` dans le dossier du chapitre avec NumPy et SciPy. Ce script de production ne s’exécute pas chez le joueur. Le corps comprend 7 220 triangles. Chacune des six coiffures ajoute de 276 à 2 180 triangles. Le chargement conserve uniquement la coiffure sélectionnée. L’alpha de l’attribut de couleur stocke le numéro de palette avant conversion en RVB par `src/actors.ts`.

Le test `node tests/actors.mjs` a chargé le GLB via Three.js et a vérifié la structure, les matrices et les hauteurs de pied et de tête à 30 instants de chacun des 14 clips. Le validateur glTF 2.0.0-dev.3.10 n’a signalé aucune erreur ni aucun avertissement. Une scène de contrôle sous Chromium avec Playwright a permis de comparer visuellement les silhouettes, la course et les gestes de jeu.

## Limites

Les transitions durent 55 à 125 ms et la cadence des foulées varie selon la vitesse. Les animations de passe et de tir ciblent une frappe du pied droit après cinq pas de simulation à 60 Hz. La portée du pied dépend de la taille et la distance du ballon varie pendant la conduite. Un décalage entre le pied et le ballon reste possible. Le modèle et ses gestes sont inversés pour un gaucher, avec une correction du sens de lecture du numéro. Cette préférence ne change pas la précision du tir. Le modèle a un visage fixe, sans synchronisation labiale. Les joueurs gardent une parenté visuelle et un rendu stylisé. Aucun test de cette scène isolée ne mesure les performances de Safari sur iPhone.
