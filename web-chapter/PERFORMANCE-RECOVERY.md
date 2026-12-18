# Street to Pro · récupération de performance

## Référence, faits et limites

- **Référence du ressenti : `f367187d04eb5f6e572642b3279c489c56f9f8ea`**, V2.1, aperçu Vercel `dpl_8Z7sx1nCdKJ7F6c595U5PMjaPohA` envoyé le 18 décembre 2026 à 08:11:38 (Paris). Retour à 08:15:41 : « c’est beaucoup mieux on sent l’image par seconde ». Le retour ne contient pas une mesure de 60 i/s tenues ni un relevé de 10 min. Les anciens tests simulaient l’horloge. **Ce n'est donc pas un commit certifié à 60 i/s sur iPhone.**
- Le modèle Yanis Studio 05 a été envoyé après le retour, à 08:23 (`1981945b53758ce5f8b48b9f1ffc701412a2f930`). La référence et le jeu actuel ne coûtent pas nécessairement les mêmes ressources graphiques même en qualité identique.
- À 11:43 Paris, la capture iPhone montre **30 i/s rendues, 30 rappels/s navigateur, 3 ms de simulation CPU et 5 ms de rendu CPU**. Elle ne contient ni coût GPU, ni comparaison Safari, ni temps d’images sur 10 min. L’aperçu utilisé semble être `b6c1ca0726f921255aa6bd97a6c92d19f50272a2`, après retrait du filtre de haut rafraîchissement. Les 30 ne sont donc pas expliqués par ce seul filtre.
- Le passage d'une présentation « Auto » trop floue à une image nette sur un plateau régulier a été corrigé dans `822835231f0ddb450b11508c1db2d8ec32ddea2e`. La présente version ne réduit pas la qualité, n'enlève aucune mécanique, ne modifie aucun modèle.

## Protocole reproductible

1. **Horloge seule** : ouvrir `perf-clock.html` dans le navigateur intégré puis Safari direct, même iPhone en paysage, économie d'énergie désactivée. Le test attend 10 s sans jeu, assets ni contexte WebGL. Un 30 régulier dans l'horloge seule exclut le gameplay et le rendu 3D comme causes de ce plateau dans ce contexte.
2. **Jeu** : ouvrir `?profil=1` et tester « Normal » pendant 20 s dans chaque contexte. Ce mode maintient la résolution du profil choisi pendant toute la mesure. Aucun envoi automatique de données. Le bouton « Exporter JSON » sauve les résultats localement ; les données de l'appareil ne sont partagées que si le joueur envoie volontairement le fichier.
3. **Comparaison juste** : même iPhone, même navigateur et mêmes conditions (paysage, économie désactivée, luminosité et température comparables), même qualité, scène, réglages d’OS, parcours et effort de jeu. Consigner dimension réelle du framebuffer et nombre de triangles ; comparer aussi le même rig si une différence est attribuée au personnage. Faire d'abord la référence V2.1, puis le candidat ; inverser l'ordre à froid si possible.
4. **Coupures diagnostiques** : tester Normal, Sans WebGL, WebGL vide, Pause simulation, sans pas Rapier, Proxy, Sans IK visible, Sans clips visibles, Sans correction de semelle, Sans colliders, Sans HUD, Sans entrée, Sans conduite. Les coupures sont exclusivement dans le mode profil et changent la scène observée ; elles ne forment pas un jeu valide, ne font pas toujours des différentiels additifs et ne sont jamais des options normales. Recharger ensuite sans paramètre pour jouer.
5. **Endurance** : lancer « Mesurer 10 min » en Normal, au premier plan. Exporter le JSON. Comparer les tranches de 10 s et, en particulier, premières et dernières minutes. Une mesure interrompue (onglet masqué) n'est pas valide. Seuil de décision proposé : en mode 60 Hz, viser ≥ 58 i/s moyens, ≥ 50 au 1 % low, p95 ≤ 20 ms, sans dégradation persistante en fin de session. Un taux d’images en navigateur ne certifie pas la présentation physique de chaque image par le compositeur.

## Mesures

- Rappels du navigateur et images soumises séparés ; moyenne, médiane, p95, p99 et **1 % low = 1 000 / moyenne des 1 % d'intervalles les plus longs** (histogramme à pas de 0,25 ms, queue quantifiée à 1 024 ms). Un rendu WebGL désactivé n'a pas d'images affichées, mais continue de mesurer l'horloge.
- Temps CPU de l'image, du pas de simulation, échantillonnage du joystick, latence observable évènement→traitement, Rapier, publication de colliders, conduite/contact, calcul des matrices, locomotion, interpolation, transfert du rig, IK visible, clips natifs, correction chaussure, interface et appel WebGL. Rapier inclut le solveur de collisions ; certains chronos sont emboîtés, ne pas les additionner. La latence pointeur n'est pas la latence doigt→photon.
- GPU chronométré sans lecture bloquante si l’extension WebGL2 `EXT_disjoint_timer_query_webgl2` est exposée : 1 image sur 24, 3 requêtes maximum. Un résultat absent signifie « indisponible », pas 0 ms. Le temps CPU dans `renderer.render` n’est pas le temps GPU. L'échantillonnage allocateur de Chromium se fait à part ; Safari peut ne fournir ni taille de heap ni mesures GPU. La mémoire JS, lorsqu'exposée, est échantillonnée toutes les 10 s. Rien ne mesure ici la mémoire GPU.
- Fréquences gardées indépendantes : entrée événementielle et intention lue aux pas fixes, physique/colliders/conduite à 60 Hz, pose visible interpolée à chaque rendu, HUD environ 10 Hz, lecture FPS environ 1 Hz, GPU échantillonné, heap à 0,1 Hz. Aucun passage de Rapier ou des contacts à 30 Hz sans preuve.
- `src/lab-physical-profile.ts` prépare un calcul de profil de vitesse max et d'accélération, dérivé des attributs RPG 1–99 une fois à la création ou après révision des attributs, jamais par image. Profil neutre à 50. Non branché au gameplay de cette passe.

### Exécution locale

```sh
git archive f367187:web-chapter | tar -xf - -C /tmp/stp-f367 # depuis la racine du dépôt
ln -s "$PWD/node_modules" /tmp/stp-f367/node_modules # depuis web-chapter, après installation
HOME=/tmp STP_REFERENCE_CHECKOUT=/tmp/stp-f367 STP_ALLOC=1 node tests/lab-profile-compare.mjs
```

Le navigateur du banc headless utilise SwiftShader (rendu logiciel) : les résultats sont des observations de ce banc, pas un débit mobile. Le script journalise un rapport à chaque variante et le test long garde une cadence réelle, pas une horloge simulée.

## Premier passage d'isolation, 18 décembre

Banc Chromium/SwiftShader, profil **Net**, framebuffer identique **750 × 342**, même route clavier. Mesures de capacité du banc, pas iPhone. Les variantes d'isolation courtes sont indicatives (6 s chacune, contre 15 s pour les deux versions complètes). L'ancien passage a émis des avertissements de chargement des polices dans sa copie locale ; le comparer de nouveau avec la liste Vite corrigée avant de figer ces quantités.

| Cas | Moyenne (i/s) | 1 % low | Médiane (ms) | P95 (ms) |
|---|---:|---:|---:|---:|
| V2.1, jeu complet | 25,2 | 5,6 | 33,3 | 99,9 |
| Actuel, jeu complet | 19,5 | 4,3 | 49,9 | 116,7 |
| Actuel, **rappels navigateur** sans aucun envoi WebGL | 55,2 | — | 16,7 | 16,8 |
| Actuel, WebGL vide | 50,1 | — | 16,7 | 16,8 |
| Actuel, simulation en pause | 20,7 | — | — | 116,7 |
| Actuel, sans pas Rapier | 20,4 | — | — | 133,3 |
| Actuel, représentation proxy | 30,7 | — | — | 66,7 |
| Actuel, sans IK visible | 21,4 | — | — | 100,1 |

Les coupures animation, semelles, colliders, HUD, entrée et conduite restent entre **19,6 et 21,6 i/s** dans cette première passe. Sur **ce banc**, la différence importante vient de la charge de dessin de la scène, pas des seuls calculs du jeu ; le proxy aide davantage que de couper les transformations du rig. Le chronomètre GPU du rasteriseur logiciel donnait un p95 autour de 53,5 ms sur les requêtes échantillonnées de la version actuelle. Cela ne permet pas de dire que le GPU de l'iPhone a le même coût, ni que sa limite de 30 Hz a cette origine. Le test horloge seule + navigateur intégré/Safari reste prioritaire.
