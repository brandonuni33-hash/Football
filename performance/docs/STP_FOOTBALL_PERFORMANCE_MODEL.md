# Capacités et exécution

`engine.js` est pur, sans DOM ni rendu. Les entrées sont des notes canoniques, un gabarit et un contexte. Temps en secondes, angles en radians, distances en mètres. Taille saisie en cm, poids en kg. Les coefficients ci-dessous constituent un réglage expérimental, sans prétention de valeur physiologique universelle.

## Conversion

Pour une note n, poser x = (n − 1)/98 puis a = x(1,32 − 0,32x). Cette courbe croît et réduit le gain marginal au sommet. C borne entre 0 et 1. La charge L = C(fatigue initiale + travail + 0,55 × (1 − condition)). Fitness et moral sont des fractions dans le lab et des pourcentages dans le modèle de carrière. La charge est transitoire, remise à zéro lors du changement de profil.

- Plafond V = (4,5 + 5,25 vitesse)(1 − 0,24 L) m/s. Accélération A = (2,65 + 4,65 acceleration)(1 − 0,32 L) m/s². Le plancher maintient le joueur débutant mobile. Les deux variables séparent le départ du sprint établi.
- Équilibre B = 0,42 puissance + 0,26 acceleration + 0,18 placement + 0,14 C((masse/taille² − 14)/15). Freinage D = (4,25 + 3,75 B)(1 − 0,23 L). Les estimations 0,9 V/A et V²/(2D) supposent une accélération constante. Le déplacement réel répartit l’accélération entre les deux axes puis tient compte de l’appui.
- Coordination K = 0,38 controle + 0,32 dribble + 0,30 acceleration. Rotation de référence (6,5 + 6K)(1 − 0,25L). Préparation 0,132 − 0,063K + 0,052L, plus 0,025 pour la frappe. Récupération 0,42 − 0,21K + 0,18L, plus 0,10 fois la difficulté en sortie du résolveur.
- Cycle de référence = taille × (1,25 + 0,57 vitesse)(1 − 0,15L). La fréquence dans le tableau de bord est une estimation vitesse/longueur. Le mélange de mouvements ajuste la longueur exacte du clip.
- Résistance au déplacement (0,68 + 0,64B)(1 − 0,22L). Portée 0,65 + 0,22 defense + 0,12 placement + 0,08B − 0,11L. Détente (0,19 + 0,23 puissance + 0,13 acceleration)(1 − 0,27L). Les contacts au sol répartissent la correction en fonction de la fermeté des deux participants.
- Avec e = C(vitesse réelle/V), le travail additionnel vaut dt × [(0,009 − 0,005 endurance)(e² + effort secondaire) − (0,001 + 0,0025 endurance) max(0, 1 − 3e)]. Le coût quadratique distingue le sprint de la marche. La simulation longue intègre les séquences actives avec une pondération réduite à 0,32.

## Mélanges de compétence S

| Action | Somme pondérée sur notes converties |
|---|---|
| contrôle | 76 % contrôle, 24 % dribble |
| passe | 71 % passe, 17 % vision, 12 % contrôle |
| tir | 58 % tir, 32 % finition, 10 % sang-froid |
| conduite | 63 % dribble, 22 % contrôle, 15 % accélération |
| tacle | 55 % défense, 23 % placement, 13 % accélération, 9 % puissance |
| interception | 42 % placement, 40 % défense, 18 % vision |
| protection | 56 % puissance, 29 % contrôle, 15 % placement |
| tête | 37 % placement, 29 % finition, 24 % puissance, 10 % concentration |

Le score technique privilégie la compétence spécialisée. La force maximale du tir est calibrée séparément de la précision. Le jeu en temps réel conserve les règles Two Feet de portée, de récupération et de protection. Les résolveurs agrégés de duel sont surtout utilisés en simulation.

## Difficulté et mouvement du ballon

Difficulté d = C(0,19 stress + 0,17 L + 0,12 pied faible + 0,12 |sin(angle/2)| + 0,10 e + 0,14 instabilité + 0,19 erreur de commande + 0,10 enjeu + terme spécifique). Le stress utilise le maximum entre pression réglée et pression locale, atténué par la résistance à la pression. L’enjeu est modulé par sangFroid et bigMatchPlayer. La commande par défaut est respectée. Les entrées optionnelles de timing ne sont pas toutes instrumentées sur téléphone.

Le terme spécifique additionne 0,24 C(vitesse entrante/24) et 0,09 (1 − préparation) pour la réception. Il vaut 0,22 C(1 − espace/3) en conduite, 0,19 C(distance/42) + 0,09 risque de ligne en passe et frappe, 0,15 C(vitesse entrante/24) sinon.

La qualité Q = C(S(1 − 0,46d) − 0,29d + 0,04(moral − 0,5)). La marge angulaire vaut (0,019 + 0,178(1 − Q)^1,55 + 0,095d) × (1,23 − 0,13 regularite − 0,10 concentration). Le résidu de 0,019 empêche la perfection systématique. L’angle de départ est la consigne plus cette marge multipliée par un bruit signé borné. Aucun tirage binaire du succès d’une action.

| Sortie | Loi |
|---|---|
| Première touche | Base de 0,22 m à l’arrêt ou 0,24 + 0,56 × inclinaison, plus (0,07 + 0,64(1 − Q)^1,55 + 0,44d)(0,45 + 0,55 × valeur absolue du bruit) |
| Tir | (13 + 18 puissance + 2 tir)(1 − 0,25d) m/s avant placement, lob et traînée |
| Passe | (6 + 0,57 distance)(1 + erreur angulaire), borné de 5 à 16 + 8 puissance m/s |
| Tête | 6 + 11Q m/s |
| Tacle | portée effective × (0,78 + 0,28Q), risque de faute C(0,65 erreur de timing + 0,25 e + 0,22 angle normalisé − 0,35 Q) |

Les coefficients représentent des hypothèses de jouabilité à confronter à des mesures par catégorie. La largeur de couloir, le rayon d’intervention et la couverture du gardien produisent des conséquences physiques différentes à partir de cette même exécution.
