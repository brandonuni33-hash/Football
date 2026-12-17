# Coopération et STP World · cible à instruire

Un monde européen persistant accueille initialement 100 humains entourés d'IA. Ce nombre décrit une population, pas la charge d'une rencontre. Les matches simultanés, les remplaçants, les humains par match et le taux de présence restent à fixer.

## Acquis et manques
domain/world/worldSystem.js et worldCatalog.js décrivent la carrière locale. La branche engine/world-model-v1 contient worldModel.js, worldActivationPolicy.js, worldModelBridge.js et tests/unit/worldModelV1.test.js. Elle propose BUBBLE pour l'entourage proche, ACTIVE pour les compétitions pertinentes et GLOBAL pour les autres clubs. Cinq commits propres et 168 de retard. Préserver les identifiants en changeant de détail. Une même équipe proche de deux utilisateurs doit avoir une histoire commune. Ni cette branche ni le laboratoire 11 contre 11 ne prouvent un service multijoueur.

## Architecture recommandée après accord

1. Un service de monde gère sessions, contrôle du joueur, clubs, calendrier UTC et inscriptions. Les clients affichent l'heure locale. Tester changements d'heure, reports et doubles convocations. Les règles de disponibilité et d'absence relèvent du directeur créatif.
2. Un seul producteur de résultat par rencontre. Pour une affiche jouée, réserver une instance autoritaire. Pour les autres, réserver le simulateur métier. La transition programmé → réservé → en cours → terminé → comptabilisé utilise une version et une réservation expirante. Une reprise retrouve le même match.
3. Essayer WebSocket sécurisé avant de complexifier le transport. Le client transmet une intention séquencée. Le serveur vérifie identité, rôle, limites et ordre, puis renvoie instantanés et derniers numéros acceptés. Prédire le joueur local, interpoler les autres, corriger progressivement. Tester 10, 20 et 30 instantanés/s indépendamment du pas physique. Mesurer retard des messages en présence de pertes. Éviter de supposer des calculs flottants identiques entre Safari et serveur.
4. En coopération, négocier la reprise IA et le retour humain à une frontière de pas. Un seul contrôleur actif par avatar. Conserver séparément les faits communs et les dialogues privés. Ne transmettre que les données autorisées au coéquipier.
5. Évaluer PostgreSQL transactionnel pour résultats, contrats et événements. Clé unique monde + match pour le résultat et monde + match + joueur + effet pour les conséquences. Écrire événement et état ensemble. Notifications rejouables, instantanés de secours et contrôle de version empêchent une seconde attribution.
6. Maintenir le client statique sur Vercel. Évaluer séparément un hébergement de processus persistants en Europe. Mesurer coût par match, temps de pas, mémoire, débit, file d'attente et coût par monde avant sélection du fournisseur.

## Essais avant ouverture
Comparer 100 comptes dispersés puis connectés en même temps, un pic de lancement simultané et des compétitions intégralement IA. Simuler 40, 100 puis 200 ms aller-retour, gigue, perte de 1 puis 3 %, coupure de 15 s et serveur interrompu lors d'un transfert. Exiger zéro résultat contradictoire et aucune opération financière dupliquée. Fixer la capacité par machine après mesure. Prévoir signalement, confidentialité et règles de communication avant tout accès public.
