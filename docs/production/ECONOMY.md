# Économie sportive et exploitation

**Existant** — domain/economy/economySystem.js délègue la valeur au TransferMarket et peut générer un salaire avec Math.random. Les modules marketContextSystem, clubNeedSystem, marketCompetitionSystem et interestPipeline décrivent différentes étapes du marché. Relire le contrat déjà actif avant de recalculer une offre. Cette logique locale ne suffit pas pour une transaction partagée.

**Proposition** — côté serveur, tracer le tirage et la version de règle lors de la création de l'offre. À l'acceptation, vérifier fenêtre, propriété du joueur, budget disponible et révision du contrat. Débiter et créditer ensemble, enregistrer le changement d'effectif et l'événement. Deux offres acceptées simultanément doivent produire un seul club employeur. Un nouvel envoi de la même commande retourne le résultat déjà enregistré.

**À arbitrer** — aucun tarif, monnaie payante ou avantage compétitif approuvé. Séparer budget sportif, progression et achats éventuels. Le modèle d'exploitation devra chiffrer minutes de calcul des matchs, trafic sortant, stockage et modération par monde actif. Tester d'abord la rétention et le coût réel avant un engagement commercial.
