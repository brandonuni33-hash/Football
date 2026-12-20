# Locomotion Lab · Mission 01

Ouvrir `lab.html?locomotion-lab=1` ou choisir **Locomotion Lab** dans le Lab de conduite.
Base de la branche : `37857db` (dernier candidat dédié au Dribble Lab ; le chantier City 3v3 est distinct).
Le terrain, la caméra et Yanis restent ceux de ce Lab. Aucun ballon, adversaire, moteur Rapier
ou calcul de conduite n’est lancé dans ce mode. Aucune animation ajoutée.

- **A** : courbe, seuils, réglage analogique, cap d’accélération et pilotage du buste d’origine,
  isolés des corrections liées au ballon. La couche du rig peut encore orienter la pose en A.
- **B** : le joystick semi-flottant alimente une seule zone morte à 5,5 % et une courbe
  continue jusqu’à 5,12 m/s. Le moteur gère vitesse, freinage et orientation à 60 Hz ;
  un grand virage freine davantage quand l’élan est important. Le rendu interpole sans réécrire
  position et orientation. Aucun bouton Sprint sur mobile.
- Réglages en direct (B), réinitialisation et quatre bascules : posture procédurale,
  IK des appuis, IK sur le rig visible et correction des semelles. Le curseur angulaire
  et la cadence sont communiqués au rig ; les bascules ne changent pas la trajectoire.
- Diagnostic facultatif, rafraîchi environ 7 fois/s : entrée, direction réelle,
  vitesse cible/effective, cadence écran, âge du dernier événement au premier changement
  de vitesse compatible. Ce dernier chiffre mesure l’entrée → simulation, pas l’écran.
- Intégration future : `LocomotionEngine` expose `speed`, `target`, `acceleration`,
  `localX/localZ`, `angularSpeed`, `turnAngle`, `braking`, `phase` et
  `requested`. Le moteur ne dépend ni du rendu ni du rig.
  Ne pas transférer la courbe au ballon ou au 3v3 sans une mission distincte.

## Vérification

Depuis `web-chapter` :
`npm ci`, `npm run build`, `node --import tsx --test tests/locomotion-engine.ts`,
`node tests/locomotion-browser.mjs`, puis
`STP_REFERENCE=/chemin/web-chapter-de-37857db node tests/locomotion-nonregression.mjs`.

Ordres de grandeur issus d’un replay (angle de vitesse dans les 10° de la cible, vitesse > 0,5 m/s) :

| Mesure | A · Origine | B · Candidat |
|---|---:|---:|
| Stick à 7,5 % | 0 m/s | 0,056 m/s |
| Stick à 25 % | 0,35 m/s | 0,70 m/s |
| Stick à 72 % | 2,60 m/s | 2,94 m/s |
| Réorientation à 90°, à pleine vitesse | 617 ms | 367 ms |
| Réorientation à 180°, à pleine vitesse | 550 ms | 350 ms |
| Vitesse maximale | 5,12 m/s | 5,12 m/s |

Les mêmes commandes au tick produisent les mêmes positions à 30, 60 et 120 FPS
dans le banc. Ce n’est pas une mesure de FPS sur iPhone.
Il reste à juger sur téléphone la lecture visuelle de l’appui sur les pivots
et l’impression de glissement à très basse vitesse. Ce travail ne valide pas
le skinning ni le naturel des poses d’Astra.
