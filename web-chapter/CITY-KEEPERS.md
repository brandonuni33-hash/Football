# Gardiens du City

Le mode garde ses trois joueurs de champ par équipe et ajoute un gardien IA
de chaque côté. Le modèle Three.js et le ballon Rapier sont réutilisés ;
aucun changement dans le laboratoire libre ou dans les commandes du match.

Le gardien ferme son angle selon la position du ballon. Il lit ensuite sa
trajectoire réelle, avec un délai de réaction de 115 ms et une accélération
bornée. La pose ajuste les deux bras ; un ballon rapide doit traverser le
volume balayé par un gant ou atteindre le corps. Un ballon lent doit entrer
dans la zone des jambes. L'arrêt ne téléporte pas le ballon : une seule
impulsion le repousse, puis le jeu se poursuit. Le dernier contact du gardien
compte pour les remises en jeu. Les tirs suffisamment excentrés ou hauts
peuvent toujours rentrer.

Le City dispose ici d'arrêts debout et de déviations, pas de plongeons
complets, de prise à deux mains, ni de relances scriptées.

Tests après compilation :

    node --import tsx --test tests/city-keeper.ts
    node tests/city-keeper-browser.mjs
    node tests/city-browser.mjs
    node tests/city-touch-ergonomics.mjs

Le dernier passage complet depuis le Studio demande le build unifié
(`sh scripts/build-unified-studio.sh`). Les tests Playwright sont effectués
en navigateur et ne constituent pas une mesure sur iPhone physique.
