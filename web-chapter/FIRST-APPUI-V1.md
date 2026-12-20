# Conduite lente : premier appui utile
Dans le Dribble Lab, comparer `lab.html?touche=franche&crochet=appui` avec
`lab.html?touche=franche&crochet=avant`. Sans paramètre, comportement inchangé.

Le prototype mémorise une réorientation nette du joystick tant que le ballon
est contrôlable au sol, seulement en conduite libre, hors sprint, Toucher fin et
autres ateliers. Il récupère la nouvelle intention même lorsqu'un appui est
déjà préparé, sans retourner la chaussure au dernier moment. La phase de
déplacement et l'autorité des colliders restent inchangées. Le pied qui touche
doit être libre et la surface doit être réellement alignée sur le ballon.
L'impulsion garde la norme déjà calculée. Si la sortie souhaitée passe dans le
couloir de la jambe d'appui, la protection de la trajectoire prime. Le ballon
n'est ni repositionné ni entraîné entre deux appuis.

`npm run build && node tests/lab-first-appui.mjs` : 48 crochets à ±90° par
version, deux pieds forts, trois intensités et quatre phases de départ.
Une première touche est classée hors axe à plus de 45° du joystick.
Test automatisé Chromium, échappement à confirmer au toucher sur iPhone.
