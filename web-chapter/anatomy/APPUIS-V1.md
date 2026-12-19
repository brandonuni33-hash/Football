# STP · Appuis et transfert de poids V1

Prototype rattaché au comparateur anatomique, sans toucher aux animations sources, à Yanis, au rig de production, à la feinte Astra ou au moteur du jeu. Sans ballon, sans commande de mouvement : l’objectif est d’isoler la pose et la continuité d’appui avant l’intégration.

## Lire la comparaison

- **A · Yanis** : mouvement original.
- **E · Pose resserrée** : seuls les pieds sont rapprochés, de 2,5 cm chacun, par des cibles monde et une IK de jambe. Bassin, tempo, avance, orientations des chaussures et longueur des os restent inchangés. Actif en marche, course LF1, micro-appuis et transfert.
- **F · Appuis et poussée** : même base que E, puis une petite variation de charge dans LF1 et les micro-appuis. Sur « Transfert de poids », cette variante joue un vrai déplacement latéral décidé, des deux côtés, comparé à l'exercice de bascule d'origine. Le déplacement F n'est pas une copie/correction de la feinte Astra. Les trois modes sont comparables sur la même caméra et au même temps.
- Dans « Course LF1 », choisir A/E en vue Face ou Dos, à ¼×. Dans « Transfert de poids », A/F à vitesse réelle d’abord, puis à ¼× et image par image. « Départ ← / Départ → » inverse le test. F s’arrête en fin d’exercice, puis « Rejouer » le relance.
- Les anciens choix B (squelette), C (mannequin) et D (genoux d’essai) restent disponibles.

## Déroulé du transfert F

1. **0–0,29 s :** le pied porteur ne tourne pas et ne glisse pas. Le bassin commence à venir vers lui, avec une flexion progressive.
2. **0,29–0,48 s :** l’autre pied se libère avant que la poussée ne fasse repartir le corps. La position du bassin et le timing du pied sont distincts.
3. **0,48–0,83 s :** sortie latérale légèrement diagonale, le bassin passe de l’autre côté ; le torse et les bras équilibrent le geste. Pied porteur verrouillé en espace monde jusqu’au changement d’appui.
4. **Vers 0,83 s :** réception sur le nouveau pied, le bassin garde sa vitesse pendant le contact. Puis l’ancien appui fait un pas pour se replacer. On ne contraint pas le bassin à la verticale de la chaussure au moment du contact.
5. **1,17–1,42 s :** stabilisation, sans réinitialisation de la pose finale. Le bouton permet de rejouer.

Ces timings décrivent une séquence de validation maîtrisée, pas des durées imposées à tous les joueurs. Les cibles sont continues, la vitesse du bassin ne retombe pas à zéro à chaque clé (interpolation cubique monotone), puis une IK analytique garde les segments à longueur d’origine. Les pieds ne changent pas de côté l’un par rapport à l’autre dans cette séquence.

## Mesures navigateur

Échantillonnage à 60 Hz en Chromium/WebGL ; métriques de trajectoire, pas de test de charge au sol ni de mesure des FPS sur iPhone.

| Mesure | Original / E / F |
|---|---|
| Course LF1, largeur latérale des chevilles | A : ~21,4 cm ; E/F : ~16,4 cm |
| Micro-appuis, même mesure | A : ~26,3 cm ; E/F : ~21,3 cm |
| Déplacement du bassin en E par rapport à A | 0 mm sur les sept clips |
| Feinte validée | Aucun écart sur les repères contrôlés en E/F |
| F, déplacement vers le premier appui avant libération | ~8,5 cm |
| F, compression verticale du bassin à la charge | ~7,2 cm |
| F, sortie latérale du bassin | ~20,7 cm, en miroir |
| F, vitesse latérale du bassin autour de la réception | ~0,34 m/s (mesurée entre 0,82 et 0,84 s) |
| F, décollement de la chaussure libre | ~6,6 cm ; pas de pénétration détectée sur semelles/crampons échantillonnés |
| F, dérive des marqueurs de cheville durant chaque verrouillage | < 0,1 mm dans ce test ; résultat de cibles d’animation verrouillées, pas de mesure en jeu |

Face aux captures du premier essai, le second a retiré les micro-arrêts au passage des clés, et ajouté une opposition des bras pendant la poussée. La réduction de largeur est un réglage d'essai, pas une norme anatomique. La direction, l’inclinaison du joystick et les interruptions n’ont pas été reliées au moteur. On doit encore valider le ressenti sur iPhone et tester, en intégration, la transition départ/abandon/contre-appui. Pas de nouveau système physique ni d’affirmation de force ou de charge humaine.

## Reproduction

Récupérer les trois GLB et le `anatomy.json` de la livraison Mannequin 01 et les copier dans `web-chapter/public/anatomy/`. Pas de nouvel asset ni de GLB de Yanis dans Git. Dans `web-chapter` :

```bash
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4218
# Dans un autre terminal :
HOME=/tmp node anatomy/test-steps.mjs
```

Le test mesure les deux directions, les positions de cheville et d’orteils et les sommets effectivement déformés de la semelle. Il contrôle aussi la séparation E/A, l’absence de croisement dans le cas testé, la conservation de la feinte et les boutons de revue.
