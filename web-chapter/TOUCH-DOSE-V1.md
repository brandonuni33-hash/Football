# Dosage de conduite : test A/B

Dans le même Dribble Lab, `?touche=franche` active la variante conseillée,
`?touche=origine` conserve le dosage déjà livré. `?touche=longue` permet
de reproduire l'essai plus appuyé, non recommandé.

Seule la norme de la vitesse de sortie change sur une touche au sol
effectivement validée, dans la zone de conduite lente et quand la direction
existante est cohérente. La direction de sortie, les animations, les colliders
et la formule de décélération ne sont pas modifiés. Le modèle borne le roulement
supplémentaire en fonction du rayon atteignable à l'horizon de 167 ms ; il
n'annule ni les changements d'intention après la touche ni les collisions.
Le ballon n'est ni rapproché ni repositionné entre les contacts.

`node tests/lab-touch-dose.mjs` compare 24 scénarios : quatre inclinaisons,
deux pieds dominants et trois trajectoires (tout droit, gauche, droite).
Les gains de roulement sont mesurés 10 pas après la première touche, à
condition qu'aucune nouvelle touche ne soit intervenue pendant ces pas.
Pour les 11 virages comparables, médiane +5,8 cm ; aux 24 départs, +6,4 cm.
Aucune perte de possession observée ; l'écart maximal entre le centre
du joueur et le ballon a atteint 51 cm, contre 43 cm pour la référence.
L'essai plus appuyé atteint 55 cm, mais n'améliore pas le gain médian
au démarrage et le réduit dans les virages comparables. Sprint, Toucher fin
maintenu et immobilité sont contrôlés séparément. Tests Chromium avec profil
mobile simulé ; le confort et la fluidité sur iPhone restent à valider.
