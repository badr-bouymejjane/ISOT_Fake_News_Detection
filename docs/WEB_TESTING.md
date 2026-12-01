# Validation technique de Veriscope

## 1. Objectif

La validation technique vise à garantir le bon fonctionnement de l'application web Veriscope, indépendamment des performances scientifiques du modèle de classification eHCAN.

## 2. Tests frontend

Technologies : React, TypeScript, Vite et Node.js Test Runner.

- Nombre de tests : 33
- Tests réussis : 33
- Tests échoués : 0
- Compilation TypeScript : réussie
- Build de production : réussi

Les tests couvrent la validation des données, les contrats API, la navigation, la portabilité, la séparation entre les modes démonstration et réel, ainsi que la gestion des erreurs.

## 3. Tests backend

Technologies : FastAPI, Pytest, pytest-asyncio et HTTPX.

- Nombre de tests : 45
- Tests réussis : 45
- Tests échoués : 0
- Temps d'exécution initial : 2,02 secondes

Répartition :

- Tests des endpoints REST : 19
- Tests de sécurité des URL : 15
- Tests du service d'extraction : 11

## 4. Couverture du code

La couverture du code applicatif backend est de 95,80 %, calculée sur 119 instructions, dont 114 couvertes par les tests.

Le module d'inférence eHCAN n'est pas encore implémenté et ne fait donc pas partie des fonctionnalités effectivement validées.

## 5. Validation fonctionnelle

La communication entre React et FastAPI a été validée.

L'extraction d'un véritable article de The Guardian a été réalisée avec succès grâce à HTTPX et Trafilatura. Le titre, le contenu, la source, la date de publication et l'URL ont été récupérés et affichés dans l'application.

## 6. Sécurité

Les tests vérifient notamment :

- Le rejet des protocoles non autorisés.
- Le rejet des adresses locales et privées.
- La validation des domaines autorisés.
- Le rejet des redirections.
- La limitation de la taille des téléchargements.
- La configuration CORS.
- La gestion des erreurs réseau.

Ces contrôles réduisent les risques dans le cadre d'une démonstration locale, sans constituer un audit de sécurité exhaustif.

## 7. Bilan

Au total, 78 tests automatisés ont été exécutés avec succès : 33 côté frontend et 45 côté backend.

L'intégration et la validation du modèle eHCAN entraîné feront l'objet d'une étape supplémentaire.