# Match, événements et sauvegarde

## Usage

```js
import { fixtureResult, commitMatch } from './career.js'
const row = fixtureResult(player, { id: 's1-j4', home: false, opponentStrength: 55 },
                          { seed: 481, format: 11 })
const applied = commitMatch(player, row, { focusAttribute: 'controle' })
```

Pour une expérience sans écriture appeler seulement fixtureResult ou `simulate` dans simulation.js. Le mode carrière de production n’appelle pas automatiquement l’adaptateur. Réserver commitMatch aux apparitions officielles confirmées, jamais aux remises en place du laboratoire. Pour un match joué, appeler beginSession avec l’identifiant de la rencontre et le personnage canonique avant le coup d’envoi, puis result une fois le match terminé. La télémétrie détaillée du city reste plus limitée sur les passes réussies et les tirs cadrés.

## Vérité du résultat

Chaque session possède matchId, joueur et chronologie goalEvents. Le contrat historique `goalEventResolver.js` impose la séquence, la minute, le camp, le buteur, la passe éventuelle et la contribution. Les contre-son-camp ont une source distincte. Le résumé des buts est redérivé pour obtenir score domicile/extérieur, résultat, buts et passes du héros. La statistique par participant dérive des événements. Le laboratoire conserve ses propres identifiants locaux.

Les matchs compressés avancent en 36 décisions sur 3 minutes ou 630 décisions sur 90 minutes. Trois ou onze participants par camp sont abstraits par des rôles et des opportunités. La simulation courte n’essaie pas de reproduire chaque arrêt à trois buts de l’arène. Le format 11 ne simule pas 22 corps physiques. Les préférences, la position, les notes, le temps et le score pondèrent les utilités. Une passe peut dépasser un couloir, être interceptée ou amener une touche trop longue. Un duel compare les marges du porteur et du défenseur. Un tir doit rester dans le cadre et dépasser la couverture du gardien. Le rendu ne décide jamais de ces résultats.

Le générateur LCG32 utilise 1664525 et 1013904223 modulo 2³². Les expériences utilisent le même ordre de tirage par graine de départ. Les embranchements peuvent ensuite consommer des nombres différents. Les perturbations du city dépendent du pas de simulation. Une correspondance exacte des scores entre les deux résolutions n’est pas attendue.

## Progression unique

Le chemin ancien `player.js → applyProgression` accepte une note ou une conversion d’XP, avec vieillissement optionnel. Le chemin de match `matchProgressionSystem.js` est utilisé par le simulateur court, les systèmes de match et le nouvel adaptateur. Les deux fonctions historiques restent intactes. L’adaptateur passe une seule fois par `commitPlayerResult` de simulatedMatchSystem.js. Celui-ci crédite les fractions de progression puis les statistiques et le potentiel de saison. Un match déjà appliqué revient avant tout second crédit. La signature de la rencontre est obligatoire. Le laboratoire ne doit jamais appeler en parallèle le chemin XP.

Les fractions persistent dans le registre du joueur. Sur six matchs, plafond de +1 de note générale et +2 sur un attribut ciblé par chapitre. Jouer peu réduit le gain avec un plancher historique de 25 % pour le facteur de minutes. La note, les contributions, la fenêtre d’âge, la marge au potentiel et la régularité interviennent. Un résultat déjà consommé ne remet pas les plafonds à zéro. Le potentiel est révisé par finalizeSeason sur les prestations enregistrées. Les tirages de saison historiques n’ont pas été remplacés. Les tests les isolent avec une graine temporaire rétablie en fin de test.

## Limites d’intégration

L’application historique reste responsable du calendrier, de la convocation, des sauvegardes, des remplacements et du bilan de saison. La fonction de fixture est prévue pour un participant titulaire sur le format choisi. Une entrée en cours de match demande une gestion du segment réellement joué. Le lab ne recalcule pas l’histoire. Les réactions des médias et les souvenirs restent extérieurs au moteur.
