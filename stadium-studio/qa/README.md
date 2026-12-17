# Stadium Studio: QA reproductible

Dans `stadium-studio/` :

```sh
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5187
# autre terminal :
node qa/capture.mjs http://127.0.0.1:5187 /tmp/stadium-qa
python qa/contact-sheet.py /tmp/stadium-qa /tmp/contact.png --filter _overview
# optionnel : comparer une référence à la nouvelle version, à noms de caméra constants
python qa/contact-sheet.py /tmp/stadium-baseline /tmp/before-after.png --compare /tmp/stadium-qa --filter _overview
```

Dépendances du banc : Node >= 22 (WebSocket natif), Chromium (variable `CHROMIUM` si nécessaire), Pillow uniquement pour les planches. `STP_QA_FEATURED` permet d'étendre les prises multi-angle (IDs de presets séparés par des virgules). La sortie contient `report.json`, les captures PNG par caméra et une mesure de cadence `requestAnimationFrame` avec médiane et p95 sur 12 échantillons. Le code teste WebGL 2, la navigation des presets, l'édition du terrain, les exports JSON et PNG, les exceptions et le débordement horizontal. Les exports sont vérifiés en mémoire sans ouvrir de demande de téléchargement. Les mesures du Chromium headless Linux utilisent SwiftShader, dont le GPU est simulé par le CPU. L'émulation de la fenêtre et du tactile n'est pas un test de performances, de confort tactile ou de compatibilité sur un téléphone physique.

Si le binaire système manque mais que npm est accessible, installer le binaire
dans un répertoire temporaire (hors dépôt), sans modifier les dépendances :

```sh
mkdir -p /tmp/stp-browser && cd /tmp/stp-browser
npm_config_cache=/tmp/stp-npm npm install --no-audit --no-fund @sparticuz/chromium@158.0.1
node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"
# Reprendre la commande de capture avec CHROMIUM=/tmp/chromium
```

Pour limiter une vérification à quelques environnements, définir
`STP_QA_IDS=city,munich` (les contrôles globaux restent activés). Un contexte
WebGL simulé dans Chromium ne valide ni Safari ni un iPhone physique.
`STP_CHROMIUM_PROXY` permet d'utiliser le proxy réseau déjà prévu pour
l'environnement, si nécessaire, sans désactiver la validation TLS.

Pour isoler les appels de rendu et les triangles d'une présentation de
mesures FPS : `STP_QA_NO_SHOTS=1 STP_QA_STATIC_RENDER=1`. Ce mode désactive
la boucle animée et inspecte un rendu déclenché par la construction de chaque
scène ; il ne fournit aucune mesure de cadence. `progress.json` conserve
les mesures déjà écrites si une session WebGL logicielle expire.

Pour limiter le coût du readback logiciel sur les stades denses, utiliser
`STP_QA_NO_SHOTS=1` pour relever les métriques sans PNG et séparer les
captures par lots avec `STP_QA_IDS=city,amateur,munich`. Sans capture,
`STP_QA_STATIC_RENDER=1` peut relever un premier rendu sans cadence rAF.
Le fichier `progress.json` est sauvegardé au fil de l'exécution lorsqu'un
rendu ou la lecture du canvas prend trop longtemps : ne pas confondre
une série partielle et un rapport complet.

Étalon de comparaison : commit `276691d7ae2a22f1846d3aba2a5c8268b6645013`.
Les tests de phase zéro et les captures de navigateur artificiel ne
remplacent ni un test tactile Safari, ni une scène de match peuplée.

`node qa/scene-totals.mjs > /tmp/stp-geometry-budget.json` génère l'inventaire
de géométrie des presets procéduraux dans les trois niveaux de détail. Les
totaux incluent les objets hors champ et les instances ; les lots de maillage
ne sont pas des appels mesurés dans une image. Le City original, qui charge
des ressources historiques, est exclu de ce calcul et se mesure en navigateur.

`node qa/scene-totals.mjs > qa/geometry-budget.json` reconstruit en Node
les 24 environnements procéduraux dans leurs trois profils et inventorie
la géométrie réellement créée, y compris les groupes hors champ. Le City
original est mesuré dans le navigateur, pas dans cet inventaire.
