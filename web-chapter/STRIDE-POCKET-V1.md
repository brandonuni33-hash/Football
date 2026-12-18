# STP · Ballon à une foulée · V1 expérimentale

`/lab.html?maitrise=foulee&replay=deux-pas&vue=side` ouvre **D · Ballon à une foulée**. **C · Garde des options** reste le témoin. Pour sentir l’écart, utiliser le replay **Deux pas lents, puis 90°**, puis **Jeu libre**. Le replay donne une fenêtre fixe de marche avant la coupe ; le nombre exact de contacts ou d’appuis peut varier.

- **Ligne droite :** au contact validé seulement, estimer où sera la balle par rapport au corps après un horizon court, modulé par la vitesse, le pied disponible et la portée. Accorder un peu plus de roulement et une petite marge sur le côté du pied actif si nécessaire. Si la balle a déjà assez d’avance, ne pas rajouter d’énergie. Un ballon qui roule droit et reste à portée n’entraîne pas une relance prématurée du plan de touche.
- **Virage et reprise :** ne pas ajouter de poussée de marche linéaire en virage. On reprend le contrôle C pour les coupes, le freinage et les départs obliques. Une reprise ne tire pas le ballon vers le joueur. Rien n’est posé ou aimanté en cours de jeu. Le résolveur conserve le même événement d’impulsion et le pied suit toujours la cible de contact.
- **Périmètre :** réglage de la conduite lente au sol, sans changement du rig, du sprint, de Toucher fin ni du système principal. Les mètres visés expriment un horizon de conduite, pas une distance forcée ni un indicateur graphique.

## Reproduire

```sh
npm run build
node --import tsx --test tests/stride-pocket.ts
STP_POCKET_OUT=/tmp/foulee.json STP_POCKET_CAPTURE=/tmp/foulee node tests/stride-pocket-browser.mjs
```

40 scénarios par profil : deux pieds, quatre inclinaisons, ligne droite, deux 90°, arrêt/reprise 135° et demi-tour. Mesurer la longueur réelle du roulé 12 ticks après la première touche, la distance à la cheville et la retouche après changement. Répéter en jeu libre sur iPhone : départ lent et 90°, éviter de juger uniquement l’écart balle-racine ou la vitesse de sortie. L’expérience automatisée tourne dans Chromium et ne valide pas le ressenti tactile.
