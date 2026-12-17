# Architecture cible

Conserver application/systemRegistry.js comme composition root, domain/ comme propriétaire métier, state/ comme persistance et ui/ comme présentation. web-chapter reste adaptateur gameplay 3D. application/chapterCareerBridge.js constitue un contrat provisoire, pas une intégration active.

Ordre : valider contrat de transfert, adapter carrière sans club, intégrer sauvegarde unique, brancher fin du 3v3, réutiliser Career Hub, intégrer World Model après tests. Préserver laboratoires hors runtime principal. Déploiement unique à concevoir : les origines web distinctes ne partagent pas localStorage.