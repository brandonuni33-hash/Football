# Tribunes et sièges · passe de détail

Portée : les onze études de grandes enceintes issues de la passe photo. La silhouette, les toitures, les fins de journée et le terrain ne changent pas. La vue « Sièges · gros plan » isole les détails de construction. Exemple : [Bordeaux, tribune vide de jour](https://stp-stadium-studio.vercel.app/?terrain=bordeaux&cam=seats&public=0&eclairage=day).

- Treads et contremarches sont de vrais plans séparés, non plus des gradins continus texturés. Les escaliers d'allée ont deux niveaux de marche par rangée, des nez clairs et des garde-corps. Les accès découpent plusieurs rangées et sont en retrait.
- La coque, le dossier et le pied du siège forment un vrai maillage. Référence fonctionnelle : [Ferco, ARC Lite](https://fercoseating.com/products/sports/arc-stadia/arc-lite), siège de tribune moulé montable sur une marche ou au sol. Géométrie originale non dérivée d'un modèle du fabricant.
- Les sièges à proximité sont instanciés par blocs visibles. Le nombre de blocs détaillés est limité à 5/8/11 selon le profil, créé à la demande et évincé du cache en changeant de zone. À distance, deux lots au plus échantillonnent un atlas. Les sièges simulés ne se superposent pas aux vrais dans la même zone. Le public de proximité est une silhouette simplifiée, pas une foule animée.
- Les exports GLB conservent les degrés, les allées et les rangées distantes pour assurer un poids prévisible. Le détail de proximité est calculé dans le studio, pas exporté dans le GLB courant.
- Contrôles automatisés : admissibilité des 11 configurations, limites de terrain préservées, géométries finies, plafonds de blocs détaillés, retombée au rendu distant quand on recule. Aucun FPS sur téléphone imputé à ces contrôles.
