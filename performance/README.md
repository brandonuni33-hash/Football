# Street to Pro · Performance V1

Branche de travail basée sur Foundation ab24f4f. Le chapitre, les sauvegardes et le lancement de production restent inchangés. Laboratoire web et hors ligne. La vue détaillée utilise WebGL 2. Le fichier autonome est aussi fourni dans la livraison.

## Lancement

Depuis ce dossier, sous Node 22.23 ou 24 et npm, exécuter les commandes suivantes.

```sh
npm ci
npm run build
npm test
```

Pour tester sur téléphone, exécuter `node build.mjs --web dist` et servir le contenu de `dist/` en HTTPS. Les cinq fichiers doivent rester ensemble à la même adresse de base. Le démarrage attend la physique, les modèles et la première image. En cas d’interruption de 45 secondes, utiliser **Réessayer**. Sans WebGL 2, le labo projette les articulations animées en vue légère avec le même moteur de jeu. Le paramètre `?lite=1` force cette vue sans télécharger le maillage maître. La vue légère ne permet pas de vérifier les déformations du maillage. Les deux modes exigent JavaScript et WebAssembly.

Pour la version hors ligne, ouvrir **STP-Lab-V1.html** dans un navigateur. Sur iOS, les aperçus de fichiers peuvent bloquer les scripts. Une alternative locale est de servir le dossier avec un serveur HTTP et d’ouvrir cette page dans Safari. La page embarque modèles, code et WebAssembly. Le fichier compilé est exclu de Git. Aucun service externe requis en jeu.

Pour la recette Chromium, installer Chromium via Playwright ou fournir le chemin de son exécutable dans CHROMIUM puis exécuter `npm run browser`. Régénérer la banque par `npm run bake`. Réimporter les exports par `blender -b --python-exit-code 1 -P rig/check.py` sous Blender 4.3.2.

## Essai de trois minutes

1. Dans Studio, choisir Jeune débutant puis Mémoriser A. Passer à Confirmé ou Élite. Activer Duo et Squelette. Changer d’angle, mettre en pause et avancer image par image. Essayer aussi Kemi et Rudhi.
2. Choisir Jouer 3 × 3. Attaque vers la droite. Stick gauche ou flèches / ZQSD / WASD. Maj sprint, E protection, R recul, F passe, espace tir, C feinte, T tacle, B appel, J saut.
3. Maintenir une direction en touchant Recevoir. Répéter à 20 et 95 en contrôle. Écart +150 ms mesure les centres projetés au sol. Poitrine, Cuisse, Tête et Défendre préparent des situations reproductibles. Tête déclenche aussi le saut. Balle au pied remet le ballon devant le joueur. Rejouer réinitialise temps et charge.
4. Choisir un geste dans les menus puis utiliser le bouton correspondant. Refaire le tir à puissance variable. La vitesse en jeu est mesurée au centre du personnage. Le tir affiché correspond à la consigne à la libération. Les tests enregistrent aussi la vitesse réelle après intégration.
5. Simuler × 100 rejoue les mêmes graines pour A et B. Format 3 ou 11. Les deux premiers nombres forment le score collectif moyen, puis viennent le taux de passes du joueur et ses buts cumulés. La carrière réelle reste intacte.

Les sept origines en haut appliquent les coefficients de départ centrés. L’origine en bas change l’affinité sans écraser les curseurs. L’âge seul ne modifie ni les compétences ni la taille. La configuration A utilise localStorage si disponible. Les curseurs sous la ligne de flottaison sont accessibles en faisant défiler le panneau.

## Lecture technique

Les dix documents de `docs` couvrent audit, rig, transfert, recherche, clips, runtime, paramètres, simulation et vérifications. Commencer par [l’audit](docs/STP_AUDIT.md) et [la recette](docs/STP_ANIMATION_VALIDATION.md). Consulter `tests/results.json`, `tests/chains.json`, `tests/ground.json` et `audit/cmu.json` pour les données.

Cette itération propose un moteur de laboratoire et des interfaces explicites pour la carrière. Le match 11 × 11 est une simulation événementielle. Les matchs du mode histoire gardent leur moteur par défaut. Aucun déploiement public, migration automatique, multijoueur ni modification de main.
