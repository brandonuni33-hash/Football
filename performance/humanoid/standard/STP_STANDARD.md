# STP • Production des animations de football

## Ouvrir le contrôle

Dans Blender 4.3, utiliser la copie versionnée de Yanis. Dans l’espace Scripting, sélectionner stp_standard.py et cliquer sur Exécuter le script. Dans la vue 3D, ouvrir N puis STP. Le script est local et son activation est manuelle à chaque session. Il ne lance aucun téléchargement. Choisir un geste pour régler la plage de lecture et les témoins. Espace démarre la lecture. Revenir à 1× avant sauvegarde ou export. Le ralenti modifie temporairement la cadence de la scène. Recalculer les fiches après toute modification. Le calcul remplace STP • Clips.json en mémoire, sans sauvegarde automatique sur disque.

Le fichier de départ est Yanis-Frappe-04. Conserver les noms, le maillage, le rig, le skinning et les conventions d’export. Ne jamais modifier STP • Feinte droite puis gauche. La comparer à sa signature avant chaque livraison. Conserver les témoins dans Blender uniquement. Le code cible STP • Terrain, les maillages numérotés de Yanis, les repères L et R et les deux témoins V4. Adapter explicitement ces correspondances si le modèle change.

## Avant de poser les clés

1. Définir la situation, l’intention du joueur, la direction de sortie et le pied disponible. Rechercher plusieurs vidéos professionnelles du même geste en match et à l’entraînement. Noter URL, droits, cadence vérifiée, angle, horodatage et état d’accès. Étudier image par image les séquences lisibles. Identifier les parties masquées ou hors champ. Garder les références pour observation, sans inclure les médias dans les exports.
2. Repérer préparation, pose, réception, compression, poussée, exécution, accompagnement et récupération selon le geste. Mesurer le retard entre bassin, thorax et segments libres. Noter le premier et le dernier point de contact et les appuis réellement visibles. Une pose vidéo seule ne révèle pas les forces.
3. Développer un seul maître par famille. Préserver les asymétries utiles. Comparer à la feinte validée pour le transfert et la rupture de rythme. Reporter les variantes jusqu’à la validation humaine.

## Construire le mouvement

- Poser la chaussure pendant le retour aérien. Distinguer talon, médio-pied, avant-pied, pointe, bord interne, externe et semelle. Immobiliser la zone chargée. En poussée, libérer le talon avant le dernier crampon. En micro-appuis, rester bas. Au freinage, absorber avant la relance.
- Faire céder cheville, genou et hanche ensemble. Vérifier l’axe genou-orteils de face et la flexion de profil. Éviter les verrouillages. Le bassin avance pendant la poussée. Observer sa hauteur et son décalage latéral. La projection du bassin sert de repère visuel, pas de mesure du centre de masse.
- Répartir inclinaison et torsion sur la colonne. Laisser au thorax un retard ou une contre-rotation. Adapter clavicules, épaules et coudes à la charge. En course, bras opposé à la jambe. En conduite, amplitude réduite. En défense, mains disponibles. Stabiliser le regard, relâcher les doigts et les poignets.
- Distinguer accélération, vitesse stabilisée et freinage par le temps d’appui et la longueur de foulée. En frappe, vérifier la succession bassin, cuisse, tibia, chaussure et récupération. En contrôle, amortir puis orienter. Ne jamais accélérer uniformément une boucle pour simuler un autre geste.
- Pour toute nouvelle action avec ballon, renseigner BALLS avec le nom du témoin et les images et surfaces attendues. Vérifier le pied réellement utilisé, adapter la recherche de maillage pour le corps ou le pied gauche. Le contrôle automatique actuel couvre les chaussures sur les gestes droits V4. Inspecter entrée, rapprochement, contact et séparation. Ne jamais lier le ballon du jeu au pied.

## Valider et transmettre

Faire une lecture continue à 1× puis 0,5× de face, de profil et de trois quarts. Vérifier également à la caméra de jeu sur le moteur cible. Examiner bras contre tronc, jambes, vêtements, semelles et ballon. Revoir les courbes près des ruptures et comparer les raccords sur le même pied. Tester sur une copie de la scène. Classer chaque geste en attente, à corriger ou approuvé par le responsable artistique avec date et version. Une mesure favorable ne valide jamais le naturel.

Le catalogue JSON est en mètres, secondes et degrés, Z vertical et avant vers −Y. Les intervalles sont inclusifs en images Blender à 30 i/s. Les poses comprennent positions relatives et quaternions locaux WXYZ. delta_m mesure le bassin, sans extrapolation de vitesse pour les boucles sur place. Les échantillons donnent hauteur du bassin, lacets du bassin et du thorax, puis minima gauche et droit des crampons en millimètres.

Le seuil de contact est de 3 mm. single_support estime l’appui unilatéral. support_cues contient les indications éditoriales et ne mesure aucune force. Le déplacement horizontal suit les mêmes sommets en contact deux images de suite. Au-delà de 5 mm par image, revoir le déplacement du moteur avant de conclure à une glissade. Un saut de rotation locale supérieur à 30° par image déclenche une revue. Une pénétration du sol supérieure à 2 mm exclut le geste. Les ballons de rayon 110 mm sont contrôlés au quart d’image par distance au maillage. Une pénétration supérieure à 1 mm ou un écart de plus de 3 mm à la touche exclut le clip. Ces seuils sont des tolérances de production STP.

Les interruptions proposées se limitent aux extrémités en appui et aux doubles contacts hors phases verrouillées. Les raccords comparent sept repères après alignement du bassin, avec appui commun, erreur quadratique moyenne au plus 16 cm et écart vertical du bassin au plus 6 cm. Vérifier ensuite vitesses, direction, ballon, torsion et intention. Ces propositions ne commandent jamais le gameplay.

## Fiche à remplir pour une nouvelle production

Consigner famille, version, intention, sources observées et limites, phases datées, pied actif, porteur, surface, interruptions interdites, conditions d’entrée et de sortie, raccords testés, résultat à chaque angle et vitesse, caméra cible, défauts résiduels et décision artistique. Livrer un Blender stable, un comparatif et une synthèse par lot.
