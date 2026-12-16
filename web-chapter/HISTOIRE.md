# Le prologue de Street to Pro

Le module `src/story.ts` conserve les identifiants des réponses, des souvenirs et des scènes. Les textes du prologue, les noms de locuteurs, les accents et l’ordre des échanges viennent des données éditoriales de Football. L’épilogue est écrit pour ce chapitre Web.

## Choix des sources

L’inventaire des chemins et la recherche des répliques ont couvert les références distantes de Football. Plusieurs versions incompatibles coexistent.

| Sujet | Source et arbitrage |
| --- | --- |
| Souvenirs | La branche `agent/integrate-past-fragments` [9be956d](https://github.com/brandonuni33-hash/Football/tree/9be956d3f8c664a6917cea96061ae16093785f95/content/verticalSlice) déclare cinq souvenirs canoniques et les verrouille par des tests. La version d’essai mobile de `main` en présente quatre et omet la chambre. Les anciennes questions de penalty et de vestiaire précèdent la restauration du storyboard en 9ecad7f. |
| Création | À 14 ans, le brouillon de la même branche regroupe visage et gabarit, propose 145 à 180 cm et 38 à 70 kg, dix postes, deux pieds forts, dix-huit nationalités dont une seconde facultative, puis une enfance en Europe ou en Afrique. L’autre branche [feature/integrate-new-player-creation](https://github.com/brandonuni33-hash/Football/tree/3819403/ui/verticalSlice) sépare le gabarit sur un sixième écran et fixe le pays d’enfance à la France. Ces variantes partagent le même âge et les mêmes limites. |
| Appartement et city | Le fichier [prologueScenes.js](https://github.com/brandonuni33-hash/Football/blob/9be956d3f8c664a6917cea96061ae16093785f95/content/verticalSlice/prologueScenes.js) contient douze répliques par scène. Kemi clôt la première, ouvre la seconde, puis Rudhi a le dernier mot avant le 3 contre 3. |
| Mise en scène | Le contrat historique prévoit trois panneaux, un balayage latéral et les répliques du seul panneau actif. Le présentateur [90d1bc6](https://github.com/brandonuni33-hash/Football/blob/90d1bc664e476fc2fa2fa4e9e6978e2264cde7fe/ui/narrativePanels.js) distingue le média de la réplique. Les fichiers sources fournissent les répliques dans l’ordre sans imposer leur répartition entre les trois panneaux. |
| Direction artistique | Les [chartes](https://github.com/brandonuni33-hash/Football/tree/e23e3708b59fd2a2f57857dddb663b77cbb28c90/docs) demandent une base réaliste, des silhouettes lisibles et un traitement manga concentré sur les émotions. Le volet V2 autorise une stylisation supérieure dans les scènes fortes. |

## Cinq images récupérées

Les fichiers de `public/memories/` proviennent des modules [memoryVisuals](https://github.com/brandonuni33-hash/Football/tree/9be956d3f8c664a6917cea96061ae16093785f95/ui/verticalSlice/memoryVisuals). Le salon, la cour et le city reprennent leurs octets JPEG. Les chaînes Base64 de la chambre et de la porte étaient endommagées. Les images progressives ont été récupérées jusqu’au dernier passage complet et refermées avec le marqueur de fin JPEG. Pour la porte, la source récupérable était la version antérieure eb7b56f. Les cinq images font 220 × 391 pixels. La chambre et la porte perdent de la finesse, particulièrement sur grand écran.

| Ordre | Lieu | Thème | Réponses |
| --- | --- | --- | --- |
| 01 | Salon | L’attention devant un match | 3 |
| 02 | Cour | La prise d’information avec le ballon | 3 |
| 03 | City | La frustration | 3 |
| 04 | Chambre | La réussite d’un partenaire | 4 |
| 05 | Porte | Le doute et la motivation | 4 |

## Après le match

Le scénario source s’arrête à la transition `city-3v3`. Les trois répliques de conclusion prolongent les échanges entre amis. Kemi réagit au résultat, Rudhi aux buts personnels puis aux passes, le héros à sa motivation du dernier souvenir. Les quatre premiers souvenirs gardent leurs identifiants pour la suite éventuelle de la carrière. Le module ne distribue aucun bonus de jeu.

## Contrôles effectués

La commande `node --test tests/story.mjs` sous Node 24 exécute trois tests. Les empreintes SHA-256 des deux jeux de données d’origine vérifient les 17 choix et les 24 répliques. Les deux autres tests couvrent les bornes JPEG et les variantes de conclusion. Les trois tests ont réussi. Les cinq images ont aussi été ouvertes visuellement et décodées par `Image.decode()` dans Chromium avec une fenêtre mobile de 390 × 844. Ce dernier contrôle concerne les fichiers image seuls. Il ne valide ni le parcours interactif ni Safari sur appareil réel.
