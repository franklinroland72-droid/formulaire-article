# Instructions pour Claude

## Avant chaque push

Si le push contient une modification des fichiers servis à Trello (pages `*.html` à la racine, `js/`, `css/`, `icones/`), lancer d'abord :

```sh
npm run nouvelle-version
```

Puis `npm test`, et inclure dans le commit les fichiers mis à jour (`package.json` et les adresses `?v=`). Sans ce nouveau numéro, Trello et GitHub Pages peuvent continuer à servir les anciens fichiers en cache (voir README.md, « Publier une mise à jour »).

Inutile si le push ne touche que les tests, la maquette, les outils ou la documentation.
