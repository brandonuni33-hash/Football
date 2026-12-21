# Dribble Lab : continuité de la chaussure entre les touches

Aperçu A/B :
`lab.html?essai=45&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel=foulee&vue=feet`.
« Voir A » conserve les mêmes entrées et désactive seulement la correction
visuelle. « Jeu libre » utilise les mêmes réglages que le replay.

Les plus grands sauts hors contact sont déjà présents dans le squelette
procédural, bien avant le rendu du modèle. Enlever une correction de chaussure
ne supprime pas ces sauts et peut réintroduire un chevauchement visible.
Limiter trop fortement la jambe procédurale réintroduisait aussi de gros
chevauchements : cette piste est écartée pour ce candidat.

La correction retenue n'agit que sur la présentation du pied libre en
conduite lente. Elle amortit les grands changements de cible, préserve la
jambe porteuse et rend la priorité au contact. Si la pose interpolée ferait
entrer la chaussure ou le mollet dans le ballon, on garde la pose originale.
Le rig, les animations sources, le joueur simulé, Rapier, le dosage et les
fenêtres de contact ne changent pas. F1, sprint, duel et réception exclus.

## Reproduction

`npm run build && node tests/lab-foot-release.mjs`

Le test fait les mêmes entrées pour les deux pieds forts : conduite lente,
ligne droite à 32 %, virages à 45° des deux côtés, arrêt et reprise, sprint
et toucher fin. Il compare à l'identique les trajectoires physiques et les
contacts. La mesure de l'à-coup est la variation de déplacement de la
cheville visible au 95e percentile entre contacts, pas une note de naturel.
Le contrôle du recouvrement porte sur les échantillons de la chaussure et
du mollet utilisés par le laboratoire. `STP_CAPTURE` permet de vérifier les
poses rendues avec les mêmes commandes et la même caméra.
