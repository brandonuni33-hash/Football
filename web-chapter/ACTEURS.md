# Les joueurs du city

La distribution utilise un modèle humanoïde créé pour ce chapitre et animé par squelette. Les huit instances partagent le même maillage de départ et les mêmes clips. Elles varient par le gabarit, les proportions du bas du visage, la coiffure et les couleurs. L’équipe du héros porte du bleu et les adversaires du rouge. Les deux gardiens portent du vert et du jaune.

## Sources et décisions

- Dans Football, le relevé des objets Git des branches récupérées ne contient pas de modèle GLB, glTF, Blender, FBX ou OBJ. L’aperçu [Player Feel Mission 2](https://github.com/brandonuni33-hash/Football/tree/preview/player-feel-m2-rigged-fixed/previews/player-feel/mission-2-rigged-fixed) assemble une planche de sprites WebP. La vue en perspective et le changement de tenue ont motivé la création d’un maillage 3D.
- Le catalogue [Avatar V0](https://github.com/brandonuni33-hash/Football/blob/agent/stp-avatar-v0/prototype/avatar-v0/avatarModel.js) fournit les quatre teints, six coupes et cinq couleurs de cheveux. Les tenues du quartier et les apparences des partenaires sont des interprétations propres au chapitre.
- L’inventaire récursif des 45 branches de RigLab-Agent a identifié 330 chemins de fichiers distincts, sans modèle ni animation 3D directement importable. Le générateur organique du laboratoire sert de banc d’essai au placement des os. Le [contrat canonique](https://github.com/brandonuni33-hash/RigLab-Agent/blob/main/riglab/contracts/canonical_skeleton.py) a fourni les noms, l’ordre et la parenté des 17 os. Les coordonnées de repos, les poids, les vêtements, les coiffures et les animations sont nouveaux.
- Les personnages, leurs textiles et leurs clips sont originaux. Les maillots portent une impression sur une texture de 512 × 512 pixels projetée sur la surface avant la déformation. Le modèle est inversé pour les gauchers, avec correction du sens de lecture du numéro.

## Reproduction du modèle

Exécuter `python3 tools/players.py` dans le dossier du chapitre avec NumPy et SciPy. Ce script de production écrit `public/actors/joueurs.glb` (1 287 160 octets). Les modules `kit.py`, `portraits.py` et `gaits.py` utilisent le même repère. Le navigateur charge uniquement le binaire.

Le corps comprend 14 152 triangles, dont 4 256 pour le visage. Une coiffure ajoute de 2 876 à 6 684 triangles. Sur chaque personnage seuls le corps et la coupe sélectionnée sont affichés. L’alpha de la couleur du GLB code le pigment avant conversion dans `src/actors.ts`. Un attribut séparé sert au matériau de `src/surfaces.ts`. La peau, le tissu, les cheveux et les chaussures ont des réponses différentes à la lumière. La maille est créée dans le shader et s’atténue avec la distance.

## Jeu et limites

L’animation combine 19 clips par personnage. `src/motion.ts` conserve une phase de foulée commune et mélange les poids dans AnimationMixer. `src/legs.ts` résout la cuisse et le tibia dans le repère du modèle, même inversé. Les gestes suivent les événements de la simulation. Les appuis et les ombres restent des corrections visuelles. Les collisions de jeu passent toujours par Rapier.

Les visages restent fixes. La chevelure est solidaire de la tête et les plis suivent les os. Les joueurs gardent une parenté visuelle. Les distances pied-ballon varient selon le gabarit et la trajectoire. Voir [mesures, protocole et limites](V2.md).
