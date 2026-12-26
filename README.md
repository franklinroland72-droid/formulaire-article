# Formulaire d'ajout d'article sur Trello

Power-Up Trello qui ajoute un bouton « Ajouter un article » au tableau de suivi. Le formulaire contrôle la saisie et crée une carte complète en un seul appel, ou n'en crée aucune et explique pourquoi. Les spécifications sont dans [Spécifications du formulaire d'ajout d'article sur Trello.md](Spécifications%20du%20formulaire%20d'ajout%20d'article%20sur%20Trello.md).

Site statique, sans serveur ni étape de compilation : les fichiers sont servis tels quels par GitHub Pages.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `index.html`, `js/connector.js` | Connecteur : déclare les boutons de tableau « Ajouter un article » (visible des seuls membres qui peuvent modifier le tableau) et « Articles du journal » |
| `journal.html`, `js/journal.js`, `js/tableauJournal.js`, `css/journal.css` | Fenêtre « Articles du journal » (fenêtre modale, plus large qu'une popup) : tableau sans bordure, nom de l'article ; à droite sa colonne et, en dessous, ses étiquettes sauf « Journal » ; un clic ouvre la carte |
| `form.html`, `js/form.js`, `css/form.css` | Page du formulaire, ouverte dans une fenêtre de Trello |
| `icones/` | Icônes des boutons de tableau, en version claire et blanche (fond sombre) ; `icon.svg` reste l'icône du Power-Up |
| `js/config.js` | Clé API du Power-Up, à renseigner |
| `js/trelloApi.js` | Appels à l'API REST de Trello avec le token du membre |
| `js/core/validation.js` | Règles de validation |
| `js/core/googleDocs.js` | Contrôle de la forme du lien Google Docs, lecture de la réponse de Google sur le partage |
| `js/googleDocsPartage.js` | Appel anonyme à Google pour vérifier que tous ceux qui ont le lien peuvent commenter ou modifier le document |
| `js/core/description.js` | Modèle de description et échappement des saisies |
| `js/core/journal.js` | Étiquette « Journal » : recherche sur le tableau, cartes qui la portent |
| `js/core/dates.js` | Échéance à 18 h heure de Paris, date du jour à Paris |
| `js/core/envoi.js` | Déroulé d'un envoi : lecture du tableau, validation, création |
| `js/core/messages.js` | Tous les textes affichés |

## Tests

```sh
npm test
```

Aucune dépendance à installer (Node 14.18 ou plus récent). Les tests couvrent la logique de `js/core/`, le client API avec un faux `fetch`, et le connecteur (`js/connector.js`) et la fenêtre « Articles du journal » (`js/journal.js`, `js/tableauJournal.js`, avec un faux DOM) avec une fausse bibliothèque Power-Up : boutons déclarés, liste des articles du journal transmise à la fenêtre `journal.html`. Pour `form.html`, ils vérifient seulement que les éléments lus par `js/form.js` existent. Le fonctionnement de la page elle-même (`js/form.js`) se vérifie à la main dans Trello ou dans la maquette.

## Maquette pour essayer en local

```sh
npm run maquette
```

Puis ouvrir http://localhost:8000/maquette/. Le formulaire affiché est le vrai `form.html`. La bibliothèque Power-Up et l'API de Trello sont simulées par [maquette/fauxTrello.js](maquette/fauxTrello.js) : aucune carte ne part sur Trello, et aucune clé API n'est nécessaire. Par défaut, le partage du Google Doc est vérifié auprès du vrai Google, sur le lien saisi ; [maquette/fauxGoogle.js](maquette/fauxGoogle.js) permet aussi de simuler chaque cas.

À gauche, un faux tableau montre les cartes créées (document en pièce jointe, description Markdown brute, échéance à l'heure de Paris) et la liste des appels à Trello et à Google. Des commandes permettent de simuler les cas difficiles : document Google Docs en lecture seule, privé ou impossible à vérifier, Trello lent, en panne ou en panne à la création, autorisation expirée, membre pas encore autorisé, colonne supprimée ou ajoutée pendant que le formulaire est ouvert, carte archivée, étiquette « Journal » supprimée du tableau. Le bouton « Articles du journal » de la maquette affiche la même liste que celui du vrai tableau.

Le même faux Trello sert aux tests d'intégration ([tests/integration.test.js](tests/integration.test.js)).

## Publier une mise à jour

Trello et GitHub Pages gardent en cache les pages, scripts et feuilles de style. Avant chaque publication, lancer :

```sh
npm run nouvelle-version          # 1.0.1 → 1.0.2 (ou : npm run nouvelle-version 2.0.0)
```

Le script ([outils/nouvelleVersion.js](outils/nouvelleVersion.js)) met le numéro dans `package.json` et ajoute `?v=<version>` à chaque adresse locale des pages HTML et des `import` de `js/`. Le connecteur lit ce numéro dans sa propre adresse et le transmet aux fenêtres (`form.html`, `journal.html`) et aux icônes. Les tests échouent si une adresse n'a pas le bon numéro. Seul `index.html`, dont l'adresse est fixée dans l'administration de Trello, reste soumis au cache de GitHub Pages (une dizaine de minutes).

## Mise en place

À faire une seule fois, par un administrateur de l'espace de travail Trello.

1. Déposer ces fichiers dans un dépôt GitHub et activer GitHub Pages (branche principale, dossier racine). Noter l'adresse, par exemple `https://compte.github.io/formulaire-article/`.
2. Sur https://trello.com/power-ups/admin, créer un Power-Up rattaché à l'espace de travail du tableau, avec cette adresse comme « URL du connecteur iframe ».
3. Dans l'onglet « Fonctionnalités », activer « Boutons de tableau » (*board-buttons*).
4. Dans l'onglet « Clé API », générer la clé, et ajouter l'adresse GitHub Pages aux origines autorisées.
5. Copier la clé dans `js/config.js` (`cleApi`), puis publier ce changement sur GitHub.
6. Sur le tableau : menu Power-Ups → Personnalisés → activer le Power-Up.
7. À sa première utilisation, chaque membre clique une fois sur « Autoriser ».

La colonne présélectionnée est celle nommée « En écriture » ; si elle n'existe pas, la première colonne du tableau est présélectionnée.
