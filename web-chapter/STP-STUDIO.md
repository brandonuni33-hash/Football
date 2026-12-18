# STP Studio unifié · première intégration jouable

**Référence protégée :** le Dribble Lab Dual Analog fc9fbcb (sa branche et son aperçu ne changent pas).
**Branche d’intégration :** feature/stp-unified-engine-studio-v1. Aucun changement sur main ni sur les branches Astra.

## Ce qui fonctionne

- L’accueil exécute le Studio interactif existant d’Astra, reconstruit au commit indiqué dans studio/references.json. Le comparateur Character V4.3 est le vrai viewer Astra repris, avec ses modèles d’origine vérifiés par empreinte et un sélecteur commun. Le portrait lourd V4.3 n’est pas chargé dans le Lab.
- Le passage « Tester avec le ballon » envoie **le choix d’asset versionné**, pas une copie du jeu ni une URL tierce. Le Dribble Lab d’origine charge et vérifie le rig et le pack dans sa scène Rapier, avec Dual Analog, Toucher fin, diagnostic et duel conservés. Une navigation remplace la page et libère l’ancien contexte ; aucun iframe de jeu supplémentaire.
- Choix jeu : Yanis Studio 05 et Yanis rig V2.1. Le pack candidat « Trot • Locomotion 06 » provient du Blender Astra, export glTF, avec comparaison des liaisons et poses de référence. Sur Yanis 05 il remplace uniquement la couche autorisée de « course libre ». Les autres clips restent ceux de Studio 05. Les pistes de bassin, root motion, translation et jambes ne commandent ni les collisions ni le joueur. Les extrémités absentes du maillage mobile sont exclues.
- Les cinq attributs 1–99 déjà utilisés (vitesse, accélération, dribble, contrôle, endurance) sont synchronisés entre le panneau, les sliders correspondants du studio Astra et les réglages du Lab sur la même origine. Le Lab conserve sa distinction intention/capacité. Cette synchronisation de **données** ne fusionne pas les formules historiques du 3v3 et les paramètres de contact de Dot.
- Le contrat de fichiers impose version, taille, hash SHA-256, chemin relatif autorisé exclusivement et compatibilité os/pose native. Le pack ne peut apporter que des quaternions de haut du corps/orteils sans modifier le squelette physique. Un échec charge automatiquement Yanis stable embarqué et signale le refus.

## Publier et annuler

1. Astra exporte ses actions glTF avec la pose de référence compatible. Choisir les actions, déclarer la correspondance avec le nom runtime connu, puis utiliser scripts/publish-astra-pack.py. L’outil compare hiérarchie, position, échelle et quaternion de repos, rejette les interpolations non prises en charge. Le mapping admissible ne transforme pas un clip générique en nouvelle mécanique de jeu.
2. Enregistrer un nouveau fichier immuable et un ID/révision nouveau dans public/stp-registry/candidate.json. Réutiliser les identifiants de personnage stables ; une nouvelle pose de référence nécessite un nouvel asset, une revue ou un adaptateur. Les essais Blender non vérifiés restent hors registre publiable.
3. Vérifier les assets et le canal avec scripts/verify-stp-registry.mjs (node --import tsx). Le workflow construit automatiquement les deux surfaces et rejoue les parcours navigateur sur la branche d’intégration. Le studio lit le registre à l’ouverture : une fois le nouveau manifeste candidat publié sur la même origine, aucun changement de code ni nouveau rig n’est nécessaire pour choisir ce pack.
4. Mettre en ligne l’artefact de prévisualisation. La connexion Vercel Git et la promotion automatique vers la production ne sont **pas** activées dans cette livraison. Le stable ne peut pas découvrir le candidat par erreur et la promotion stable est une révision explicitement relue par Astra/Dot, après tests et essai réel. Pour revenir en arrière, choisir Stable ou repointer vers le manifeste archivé ; tant que le même ID/révision est demandé, une publication cassée est refusée.
5. Pour restaurer le service utilisateur, rouvrir l’aperçu Dribble originel fc9fbcb, intact. Le lien du Studio unifié est une prévisualisation distincte.

## Contrats et responsabilités

- **Astra** valide la forme et les collisions visuelles de l’asset, son rig, ses clips, ses fenêtres de contact et ses exports. Standard source Blender : mètres, Z vers le haut et -Y vers l’avant ; sortie runtime glTF mètres, Y vers le haut et axe chaussure +Z. Un nouvel ID de contrat est exigé si l’échelle de bind, les axes ou l’organisation des os changent. Les bornes d’interruption et root motion restent des métadonnées non exécutées pour ce premier pack.
- **Dot** possède l’entrée, les contacts Rapier, l’arbitrage et le profilage, les réglages du Lab et le cycle de déploiement. Ne pas reprendre le root motion d’un auteur comme déplacement additionnel. Les commandes et la physique ne sont pas dupliquées pour permettre le choix de l’asset.
- src/stp-engine contient la première tranche du contrat partagé (registre, chargement, compatibilité). Le 3v3 historique est encapsulé, **pas** migré au moteur de conduite. Stadium Studio, carrière/narration, World et 11v11 restent séparés ou référencés selon l’audit dans public/stp-registry/SOURCES.md. Prochaine tranche : exporter les événements du Lab et présenter un adaptateur match sans créer un second contrôleur de joueur.

## Recette minimale

sh scripts/build-unified-studio.sh, puis node tests/stp-studio-flow.mjs. Le test ouvre le studio d’Astra, sélectionne les deux versions de Yanis dans Character, choisit le pack réel Trot 06, démarre le duel avec le même Lab et vérifie le transfert d’attribut ainsi que le retour au stable. Il force aussi une ressource incompatible et un fichier corrompu : le Lab doit encore tourner sur le modèle embarqué. Pas de rendu simultané du Studio historique et du Lab. Tests de Dual Analog et de conduite à rejouer avant une promotion de gameplay. Aucune mesure de 60 i/s sur un appareil physique ne se déduit de Chromium.
