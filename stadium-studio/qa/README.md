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
