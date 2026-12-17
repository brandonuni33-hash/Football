# Contrat des attributs

Le fichier `domain/player/playerSystem.js` fournit FOOTBALL_ATTRIBUTES, MENTAL_ATTRIBUTES et ORIGINS. La seule modification dans ce module est l’export de la table d’origines existante. Les curseurs modifient une copie en mémoire. Ils n’appellent jamais createPlayer sur la sauvegarde. Aucun champ de compétence permanent supplémentaire.

| Champ 1–99 | Effet dans le modèle |
|---|---|
| vitesse | plafond de déplacement et longueur de cycle |
| acceleration | accélération, relance, changement d’appui et détente |
| endurance | coût de course et récupération au repos |
| puissance | impulsion de tir, résistance, hauteur du saut |
| finition | exécution des conclusions, tête |
| tir | dispersion de frappe, faible part de la vitesse de sortie |
| passe | précision et dosage |
| controle | réception, qualité d’appui, maîtrise en déplacement |
| dribble | conduite, toucher et préparation |
| vision | choix IA, lecture de la pression, qualité de passe |
| placement | portée défensive, couverture et jeu aérien |
| defense | tacle, interception et couverture du gardien simulé |
| concentration | amplitude des écarts et tête |
| sangFroid | geste décisif et frappe |
| decision | variabilité des choix autonomes uniquement |
| regularite | dispersion de l’exécution |

Le niveau historique est borné entre 1 et 99. La création applique 40 + décalage + tirage entier uniforme de −4 à +4. Le laboratoire présente volontairement le milieu de cet intervalle pour rendre les comparaisons reproductibles. Les scénarios d’âge et de niveau sont des données de test. L’origine définit un point de départ. Le rôle, les préférences et la personnalité ne sont pas déduits automatiquement de celle-ci.

## Décalages canoniques

Colonnes dans l’ordre des douze attributs footballistiques du tableau précédent. La source est l’objet ORIGINS.d. Toute modification du modèle historique doit entraîner une mise à jour des contrôles de compatibilité.

| Origine | Vit | Acc | End | Pui | Fin | Tir | Pas | Ctrl | Dri | Vis | Pla | Déf |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| CENTRE_FORMATION | 5 | 4 | 8 | 8 | 2 | 2 | 12 | 0 | −5 | 8 | 10 | 10 |
| CLUB_AMATEUR | 8 | 7 | 5 | 5 | −2 | −2 | −8 | 4 | 10 | −5 | −4 | −5 |
| FUTSAL | 5 | 8 | −4 | −10 | 6 | 6 | 12 | 15 | 22 | 12 | 3 | −8 |
| STREET | 12 | 14 | −3 | −8 | 5 | 5 | −12 | 10 | 25 | 2 | −8 | −15 |
| ATHLETE | 15 | 14 | 15 | 18 | −12 | −12 | −10 | −5 | −15 | −3 | 0 | −3 |
| DEBUTANT_TARDIF | 10 | 8 | 8 | 8 | −10 | −10 | −15 | −10 | −18 | −5 | −10 | −10 |
| FILS_DE_PRO | 3 | 3 | 2 | 2 | 8 | 8 | 10 | 7 | 8 | 7 | 7 | 5 |

## Champs cachés et formes historiques

La création tire consistency et bigMatchPlayer de 8 à 16, injuryProneness de 4 à 12. Le module d’évolution des attributs cachés accepte 1 à 20. La normalisation canonique resserre consistency à 1–16. Le lab utilise 1–16, 1–20 et 1–20. Le mental numérique ancien est lu sans mutation. La création dérive regularite de consistency × 5,5. Pour l’exécution, seule regularite est utilisée si elle existe. consistency sert de repli, sans double bonus. Le calcul historique des fractions de progression conserve ses deux facteurs corrélés. Réviser cette corrélation changerait les trajectoires des sauvegardes. bigMatchPlayer intervient dans les actions à enjeu. injuryProneness est conservé sans créer de blessure dans l’atelier.

## Cycle de carrière

Début à 14 ans, potentiel initial 75–80, bornes individuelles max(69, base − 15) et min(95, base + 15), pic individuel 15–28. Le potentiel saisonnier réagit aux prestations selon potentialSystem.js. Les coefficients de progression par âge restent 1,18 pour 14–15, 1,12 pour 16–17, 1,04 pour 18–21, 0,90 pour 22–24, 0,74 pour 25–27, 0,54 pour 28–30, 0,30 pour 31–34 et 0,16 au-delà. Déclin physique dans le chemin historique à partir de 31 ans, avec arrondis entiers. Retraite possible à 34 ans, fin à 42 ans. Aucun multiplicateur d’âge ou de potentiel dans la vitesse instantanée. Le réglage d’âge de l’atelier ne réexécute pas la carrière.
