# STP Production Manager

Les tickets [#56](https://github.com/brandonuni33-hash/Football/issues/56), [#57](https://github.com/brandonuni33-hash/Football/issues/57), [#58](https://github.com/brandonuni33-hash/Football/issues/58) et [#59](https://github.com/brandonuni33-hash/Football/issues/59) forment le registre vivant. Le Studio affiche un instantané en lecture seule. La date de l’instantané n’indique ni activité en cours ni réservation. Les rôles d’Astra et de Dot sont interchangeables ; une seule personne modifie un périmètre à la fois.

## Réserver et transmettre

Depuis `web-chapter/`, avec un remote `origin` pointant sur le dépôt officiel et un accès Git en écriture :

```sh
node scripts/stp-reservation.mjs status studio-validation
node scripts/stp-reservation.mjs claim studio-validation astra 2
node scripts/stp-reservation.mjs check studio-validation astra <jeton>
# Pousser les modifications sur la branche de travail, pas sur main.
node scripts/stp-reservation.mjs checkpoint studio-validation astra <jeton> point.json
node scripts/stp-reservation.mjs release studio-validation astra <dernier-jeton>
```

- Commencer par lire le ticket, la dernière réservation et le dernier point de reprise. Réserver seulement une mission sur laquelle on va travailler.
- Le CLI charge les périmètres depuis la branche d’intégration distante. Vérifier le jeton avant chaque push de travail. Utiliser `renew <mission> <agent> <jeton> 2` avant échéance ; un nouveau jeton invalide le précédent. Arrêter les écritures dès qu’une vérification échoue.
- Après un état stable ou avant une pause, pousser la branche et remplir une copie de [checkpoint.example.json](production/checkpoint.example.json). Le checkpoint vérifie le commit distant, puis conserve les fichiers, choix, tests, blocages et le prochain geste. Utiliser le **nouveau** jeton retourné par `checkpoint` pour poursuivre. Garder la branche accessible jusqu’à la reprise.
- Au changement d’agent, laisser dans le ticket le lien du commit et un résumé. Le checkpoint reste consultable après libération ; la nouvelle personne réserve puis reprend au même SHA. Consigner ce qui a été réellement testé, sur quelle version et sur quel appareil.

## Limites et validation

Le verrou écrit atomiquement les références Git de la mission et de ses périmètres. Il reste consultatif : GitHub ne bloque pas un contributeur qui pousse hors de cette procédure. L’expiration s’appuie sur des horloges synchronisées et ménage 60 secondes de marge côté reprise. Modifier les périmètres uniquement lorsqu’aucune réservation de ces périmètres n’est active. En cas de doute, lire le ticket et ne jamais forcer un verrou manuellement.

`node tests/stp-production.mjs` valide les réservations sur un remote Git local jetable. Le test ne prouve pas les droits de ton compte GitHub ni une mesure de cadence sur iPhone.
