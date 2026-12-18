# STP Athletic Mannequin V1 — candidat anatomique

**Décision : ne pas modifier le Master Rig de production.** Le rapport 0,761 entre les centres hanche–genou et genou–cheville a été reproduit indépendamment sur le GLB livré avec LF1, le runtime de référence et le .blend source. L’animation change fortement la course sans changement du rig ; modifier les pivots seuls déplace les pieds et casse les appuis des anciens clips. D est une expérience, pas la nouvelle anatomie de Yanis.

## Provenance et méthode

- Locomotion V6 publique : `57080cee638151424be446608a6900b40b76e877`. Studio animation standard : `1cbbfcc37f403d6d5eef542f3967c82f7c47b3e0`. Base d’intégration STP Studio : `cf98dcc31db95bf3a79989294c389949c0adf763`.
- Locomotion Foundation V1 : source `Yanis-LF1.blend`, plus `STP-Dot-LF1.zip` (GLB, rapport, lecteur). La source .blend a 78 os, dont 45 déformants ; le runtime historique léger compte 21 joints et ne représente pas tout le standard.
- Mesure Blender au repos avec matrice monde et script GLB distinct sur hiérarchie TRS, en mètres, distances diaphyses **non** mesurées. L’empreinte de la source .blend et toutes les matrices locales de repos sont dans `anatomy.json`. Haut Y dans glTF, avant +Z ; haut Z et avant −Y dans la source Blender.
- A = modèle Yanis LF1 et sept clips existants ; B = mêmes pivots/poses sans maillage ; C = mannequin unique gris sur les pivots LF1 ; D = même recette anatomique avec genoux déplacés le long de la corde hanche–cheville, en conservant les décalages transverses et les deux extrémités. Aucun clip neuf. Les variantes partagent le temps du clip, l’orientation de caméra et le déplacement de référence. Les silhouettes C/D sont des maillages skinnés neutres, issus de volumes continus, pas un décor ni un personnage final.

## Mesures au repos

| Distance 3D entre centres | A/B/C | D |
|---|---:|---:|
| Hanche → genou G/D | 33,079 cm | 38,669 cm |
| Genou → cheville G/D | 43,498 cm | 37,906 cm |
| Rapport cuisse / jambe | 0,7605 | 1,0201 |
| Hauteur du bassin dans le GLB | 86,843 cm | inchangée |
| Écart entre centres de hanche | 15,559 cm | inchangé |
| Épaule → coude G/D | 21,335 cm | inchangé |
| Coude → poignet G/D | 21,442 cm | inchangé |
| Poignet → repère majeur | 9,163 cm | inchangé |
| Cheville → repère orteils | 14,869 cm | inchangé |
| Clavicule : départ → épaule | 9,556 cm | inchangé |
| Bassin → lombaires → thorax | 10,940 + 19,363 cm | inchangé |
| Thorax → base cervicale → tête | 21,977 + 8,713 cm | inchangé |

Le genou D se déplace d’environ 5,6 cm le long de la corde. Le pied et les hanches au repos restent au même endroit. La longueur des deux segments est mesurée par distance entre pivots, et non le long des surfaces ou de l’axe anatomique d’un os. Les contrôles/articulations de nom voisin (Hip, Knee, Ankle, Cap, Deltoid) ne sont pas cumulés dans les longueurs.

### Ce que l’audit permet et ne permet pas de conclure

- **Genoux :** distribution cuisse/jambe atypique par comparaison des modèles, test D justifié. Les décalages latéral et sagittal sont conservés dans le plan transversal à la corde ; la rotation tibiale, l’axe mécanique réel et le placement de la rotule ne sont pas validés. Sans repères palpés ou IRM, pas de diagnostic anatomique individuel.
- **Bassin et hanches :** largeur des centres plausible dans la comparaison de modèles, mais elle ne valide ni profondeur, ni antéversion, ni orientation de la géométrie externe. Les centres fonctionnels dépendent de la géométrie pelvienne. Dans le laboratoire, le bassin est un indicateur visuel, pas le centre de masse.
- **Pied :** cheville et repère d’orteils ne mesurent pas la longueur complète du pied. La largeur du talon, l’arche, la première articulation métatarso-phalangienne, l’axe sous-talien et le point précis de semelle sont à calibrer selon le maillage et la chaussure. Les repères de sol sont des marqueurs de comparaison, pas des contacts de force.
- **Tronc, crâne, nuque :** quatre repères de rig sont mesurables, pas la courbure cervicale/lombaire, l’inclinaison individuelle du bassin ni les dimensions anatomiques du crâne. Ces éléments sont modélisés de façon générique, pas revendiqués comme mesures de Yanis. Le modèle gris rend ces silhouettes comparables sans la coiffure et les vêtements.
- **Épaules, bras, mains :** mesures et hiérarchie vérifiées, bras presque égal à l’avant-bras sur cette définition ; pas assez d’information pour déplacer le coude. Ne pas traiter les contrôles/clavicules comme une articulation gléno-humérale validée ni prétendre mesurer un glissement d’omoplate. Les doigts et leurs pivots restent compatibles en nom ; le maillage volontairement simplifié n’est pas destiné aux gros plans des mains.
- **Amplitudes :** le comparatif mesure les angles des clips, pas les limites passives individuelles. Les valeurs CDC/ISB servent à mettre en place des conventions et des contrôles de plausibilité, pas à contraindre tous les athlètes à des seuils fixes.
- **Skinning :** A et C ont les mêmes pivots et clips mais pas les mêmes volumes ni pondérations. Ce test sépare la pose de la silhouette, pas le mesh des poids. Le mannequin possède au plus deux influences nominales par sommet, avec topologie générée/lissée, pas de retopologie manuelle ni de correctifs musculaires. Contrôle du maillage via mode filaire ; vérifier ensuite à la main plis et volumes sous grandes flexions.

## Résultats de l’expérience

- **7 clips, 559 poses échantillonnées à 60 Hz en Chromium.** La marche, le cycle V6 et le LF1 sont distincts ; flexion, transfert, micro-appuis et la feinte droite-gauche sont des clips existants. A/B/C : écart des 19 pivots lus à la précision du test (0,001 mm) : 0.
- En course intermédiaire, la flexion maximale mesurée du genou est **115,57° en V6, 87,56° en LF1**, sans changement de squelette. L’avance maximale de la cheville par rapport à la hanche sur l’axe d’avancement passe de **26,63 à 21,38 cm**. C’est une preuve que la pose et le rythme comptent, pas une preuve que la sensation de pédalage a disparu.
- D sans adaptation : écart maximal à la position de référence de la cheville de **9,15 cm** sur V6 et **7,32 cm** en LF1. Le raccourcissement d’un segment seul ne peut pas préserver les appuis avec FK brute. Avec « D · IK d’essai », l’écart max observé sur les sept clips tombe à **0,001 mm** : l’IK analytique reprend délibérément les cibles de cheville A qui sont atteignables dans cet essai. **Ce n’est pas** une preuve de contact de semelle, d’absence de glisse, de physique d’appui ni de meilleure course.
- Un seul rendu WebGL, géométries partagées quand c’est possible, pas de simulation de ballon, panneau hors scène. Mannequins à environ 41 k triangles chacun, pas un LOD de jeu validé. La comparaison A/B charge une seule fois le GLB de Yanis, environ 235 k triangles sur A ; le maillage de B n’est pas rendu. Performances iPhone réel non mesurées.

## Contrat morphologique à conserver

1. **Rig** : identifiants/hierarchie d’abord, en mètres, axes canon et marqueurs explicites par morphologie. Séparer squelette de déformation, contrôleurs et volumes de contact ; comparer matrices de repos et nommer une révision de rest pose avant de publier.
2. **Animation** : archiver poses/fenêtres d’appui/foulée/root motion sur le mannequin, non sur la morphologie artistique de Yanis. Pour le diagnostic, comparer dans cet ordre : pose brute à vitesse identique, solution IK, puis locomotion intégrée.
3. **Retargeting** : reproduire les phases et l’orientation ; recalculer la chaîne hanche–genou–cheville, la direction préférée de flexion et la portée ; verrouiller d’abord le marqueur talon ou avant-pied à l’échelle de la chaussure, pas la cheville seule. Laisser de la liberté au pied en vol. Auditer des morphologies différentes avant de devenir standard et prévoir une bibliothèque de clips toujours compatible avec l’ancien rig.
4. **Prochaine décision** : tester C/D en aveugle sur *le même* LF1, au profil puis à ¼ de vitesse ; ajouter une course mocap indépendante après cartographie. Mesurer déplacement horizontal du point de semelle réellement planté et résidu en fin d’appui. Ne promouvoir D que si la silhouette et la foulée sont meilleures sans glissement supplémentaire ni déformation au genou. Si C et D restent semblables à l’œil, prioriser cadence, retour du pied et timing du transfert plutôt qu’une migration générale du squelette.

## Références

- [Publication et modèle adulte Rajagopal2016 (marche/course)](https://pubmed.ncbi.nlm.nih.gov/27392337/) ; [fichier modèle OpenSim](https://raw.githubusercontent.com/opensim-org/opensim-models/master/Models/Rajagopal/Rajagopal2016.osim). Distances fonctionnelles calculées à 0° : 40,805 / 39,647 cm (1,029), écart centres des hanches 15,452 cm ; ce modèle n’est pas une norme adolescente.
- [Owen, tableau anthropométrique secondaire, p. 4](https://braceworks.ca/wp-content/uploads/2016/02/IC18-Owen.pdf#page=4) : respectivement 38,8 / 38,4 cm à 14 ans et 39,6 / 39,4 à 15 ans, sur statures de référence indiquées. Pas une distribution de footballeurs.
- [Kim et al., mesures radiographiques enfants](https://pmc.ncbi.nlm.nih.gov/articles/PMC3055116/) : longueur tibia/fémur 0,78 chez les garçons de cette cohorte, **pas** un ratio de pivots du rig et ordre inverse.
- [Harrington et al., centres de hanche à l’IRM](https://ora.ox.ac.uk/objects/uuid%3A4bab07c0-b0e5-4a65-a3a0-e57299aab8d8), [ISB membre inférieur/rachis](https://pubmed.ncbi.nlm.nih.gov/11934426/), [Grood–Suntay, convention du genou](https://pubmed.ncbi.nlm.nih.gov/6865355/), [ISB épaule et bras](https://pubmed.ncbi.nlm.nih.gov/15844264/), [CDC amplitudes passives](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html).
- [Pavlović et al., variations selon la maturité chez les U15](https://pubmed.ncbi.nlm.nih.gov/37189970/). Aucun gabarit d’adolescent unique déduit.
- [Hamner et Delp : marche/course, capture et forces](https://www.sciencedirect.com/science/article/pii/S0021929012006768) ; [CMU sujet 35, marche 01 / course 17](https://mocap.cs.cmu.edu/search.php?subjectnumber=35) proposée comme témoin ; aucun clip externe n’a été importé ni utilisé dans les résultats.

## Reproduire sans modifier le Lab

Depuis `web-chapter` sur la branche candidate, récupérer le `.blend` LF1 original par la bibliothèque de projet ; les actifs d’Astra ne sont pas republiés sur la branche. Les exports préconstruits sont dans le pack de transfert privé. En environnement local :

```bash
blender -b /chemin/Yanis-LF1.blend -t 3 -P anatomy/build.py -- public/anatomy
python3 anatomy/audit_glb.py public/anatomy/*.glb
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4215
# autre terminal :
HOME=/tmp STP_ANATOMY_URL=http://127.0.0.1:4215/anatomy/ node anatomy/test.mjs
```

Le menu « Mannequin · Anatomie » du pont STP Studio mène à `/anatomy/`. L’aperçu isolé ne publie ni nouvelle version du jeu, ni intégration permanente dans les clips stables.
