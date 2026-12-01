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

## 8. Intégration de la base de données SQLite

Une base de données SQLite locale a été intégrée au backend FastAPI afin d'assurer la persistance des rapports d'analyse.

### Fonctionnalités implémentées

- Initialisation automatique de la base de données.
- Enregistrement et récupération des rapports.
- Consultation de l'historique des investigations.
- Pagination et classement chronologique.
- Validation des résultats avant enregistrement.
- Gestion des transactions et rollback.
- Requêtes SQL paramétrées.
- Séparation entre les résultats de démonstration et les prédictions réelles.

### Résultats des tests après intégration

| Indicateur | Résultat |
|---|---:|
| Tests frontend précédemment validés | 33/33 |
| Tests backend | 65/65 |
| Tests automatisés cumulés | 98 |
| Tests échoués | 0 |
| Couverture du backend | 92,39 % |
| Instructions couvertes | 255/276 |
| Temps d'exécution des tests backend | 2,26 s |

### Couverture par composant

- database.py : 100 %
- main.py : 94,44 %
- article_extractor.py : 94,29 %
- analysis_repository.py : 91,89 %
- schemas.py : 88,17 %

Les tests de persistance utilisent des bases de données temporaires isolées de la base réelle.

Les endpoints de consultation de l'historique ont également été vérifiés manuellement.

Le module d'inférence eHCAN reste en attente d'intégration. Aucun résultat artificiel de classification n'est enregistré dans la base de données réelle.

## 9. Bibliothèque ISOT et laboratoire de robustesse

### Bibliothèque d'articles ISOT

Une bibliothèque d'articles de référence a été implémentée afin de permettre la consultation d'exemples issus du jeu de test final.

Les fonctionnalités comprennent le chargement des articles, la validation des labels, le filtrage par classe, la détection des identifiants dupliqués et la consultation des statistiques.

L'importation des articles authentiques reste en attente de la finalisation du jeu de test.

### Laboratoire de robustesse

Un service de transformation textuelle a été développé afin d'étudier ultérieurement la sensibilité des modèles aux caractéristiques linguistiques et structurelles des articles.

Cinq transformations sont disponibles :

- Suppression des marqueurs d'attribution Reuters.
- Conversion du texte en minuscules.
- Suppression de certains signes de ponctuation.
- Normalisation des espaces.
- Réorganisation reproductible des phrases.

Ces transformations permettent de préparer des expériences de sensibilité et d'analyse des biais potentiels.

### Résultats de validation logicielle

| Indicateur | Résultat |
|---|---:|
| Tests frontend précédemment validés | 33/33 |
| Tests backend | 130/130 |
| Total des tests automatisés | 163 |
| Tests échoués | 0 |
| Couverture du backend | 94,76 % |
| Couverture du service Research Lab | 100 % |
| Couverture de la bibliothèque ISOT | 100 % |
| Instructions couvertes | 416/439 |
| Durée des tests backend avec couverture | 4,90 s |

Les transformations ont également été vérifiées manuellement à travers Swagger UI.

L'évaluation de la robustesse des modèles reste à réaliser après l'intégration des modèles entraînés. Aucun résultat de prédiction artificiel n'est utilisé dans le mode Live.