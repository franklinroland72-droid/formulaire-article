# Spécifications du formulaire d'ajout d'article sur Trello


## Objet

Le formulaire permet à un contributeur d'ajouter un article au tableau Trello de suivi sans pouvoir créer de carte incomplète ou mal formée. Un envoi valide crée exactement une carte. Un envoi invalide n'en crée aucune et explique pourquoi.

Le formulaire est un Power-Up personnalisé, réservé aux membres du tableau. Ses fichiers sont hébergés gratuitement sur GitHub Pages : aucun serveur n'est nécessaire. Il fonctionne avec le plan gratuit de Trello, dans un navigateur. Il sert uniquement à créer des cartes et ne modifie pas les cartes existantes. Un second bouton, « Articles du journal », liste les cartes destinées au journal.

## Champs du formulaire

Le formulaire compte quatre champs obligatoires et trois champs optionnels.

| Champ | Obligatoire | Saisie | Destination dans la carte |
| --- | --- | --- | --- |
| Nom de l'article | Oui | Texte sur une ligne, 150 caractères max | Titre de la carte |
| Auteur | Oui | Texte sur une ligne, 100 caractères max | Description, ligne Auteur |
| Lien du document | Oui | Adresse web | Pièce jointe de la carte (lien) |
| Article pour le journal ? | Oui | Deux choix, Oui ou Non, aucun coché par défaut | Étiquette « Journal » si Oui |
| Description | Non | Texte sur plusieurs lignes, 2 000 caractères max | Description, après la ligne Auteur |
| Date limite de relecture | Non | Sélecteur de date | Échéance de la carte |
| Colonne | Non | Liste déroulante des colonnes du tableau, « En écriture » présélectionnée | Colonne où la carte est placée |

Les champs obligatoires portent une marque visible. La liste des colonnes est lue sur le tableau à chaque ouverture du formulaire : une colonne ajoutée dans Trello apparaît donc sans modifier le code.

## Règles de validation

Tous les champs sont contrôlés à la validation, et toutes les erreurs sont signalées en une seule fois. Les espaces en début et en fin de saisie sont retirés avant tout contrôle.

| Champ | Règle | Cas refusé |
| --- | --- | --- |
| Nom de l'article | Non vide, 150 caractères max, aucune carte ouverte du même nom sur le tableau | Champ vide ou rempli d'espaces, nom déjà utilisé |
| Auteur | Non vide, 100 caractères max | Champ vide ou rempli d'espaces |
| Lien du document | Non vide, lien d'édition Google Docs, document que tous ceux qui ont le lien peuvent commenter ou modifier | Champ vide, lien qui n'est pas un Google Docs, lien de lecture seule, document privé ou en lecture seule |
| Article pour le journal ? | Oui ou Non coché | Aucun des deux cochés |
| Description | 2 000 caractères max | Texte trop long |
| Date limite de relecture | Date valide, aujourd'hui ou plus tard | Date passée |
| Colonne | Colonne existante du tableau | Colonne supprimée entre l'ouverture du formulaire et l'envoi |

### Nom déjà utilisé

Le nom saisi est comparé aux titres des cartes ouvertes du tableau, sans tenir compte des majuscules ni des espaces en début et en fin. Les cartes archivées ne sont pas prises en compte. Si un titre identique existe, l'envoi est refusé.

### Lien d'édition

Seuls les liens Google Docs sont acceptés. Un lien est accepté s'il a la forme docs.google.com/document/d/identifiant/edit, suivi ou non de paramètres. Un lien qui se termine par /view, /preview, /pub ou /pubhtml est refusé comme lien de lecture seule.

### Partage du document

Un lien en /edit peut pointer vers un document privé ou partagé en lecture seule. Le formulaire vérifie donc aussi le partage réel du document : il doit être réglé sur « Tous les utilisateurs disposant du lien », en **Commentateur** ou en **Éditeur**.

Pour cela, le formulaire lit la page /edit du document comme un visiteur anonyme, sans clé API, sans compte Google et sans les cookies du membre. Cette lecture part en même temps que celle du tableau Trello.

| Réponse de Google | Partage | Effet |
| --- | --- | --- |
| Le visiteur peut modifier | Éditeur | Accepté |
| Le visiteur peut commenter mais pas modifier | Commentateur | Accepté |
| Le visiteur peut seulement lire | Lecteur | Refusé |
| Erreur 401, 403, 404 ou redirection vers la connexion | Privé | Refusé |
| Indices introuvables, Google ne répond pas en 10 secondes, autre erreur | Inconnu | Accepté, avec un avertissement |

Deux indices sont lus dans la page :

- la valeur interne `docs-smheo`, qui vaut `true` seulement si le visiteur peut modifier ;
- la barre d'outils du document (`id="docs-toolbar"`), présente pour un éditeur ou un commentateur, absente pour un lecteur.

Ils ont été vérifiés en décembre 2026 en changeant le partage d'un même document (Lecteur, Éditeur, Commentateur). Google ne les documente pas et peut les changer : c'est pourquoi leur absence ne bloque jamais l'envoi.

## Carte créée

La carte est créée en un seul appel à Trello, avec son titre, sa description, le lien du document en pièce jointe, son échéance, sa colonne et, le cas échéant, son étiquette. Soit la carte existe complète, soit elle n'existe pas : aucune carte à moitié remplie n'est possible.

| Élément de la carte | Contenu |
| --- | --- |
| Titre | Nom de l'article, tel que saisi |
| Colonne | Colonne choisie, sinon « En écriture » |
| Position | En bas de la colonne |
| Échéance | Date limite de relecture à 18 h, heure de Paris ; aucune échéance si le champ est vide |
| Étiquette | « Journal » si l'article est pour le journal ; aucune étiquette sinon |
| Pièce jointe | Lien du document Google Docs |
| Description | Générée selon le modèle ci-dessous |

### Étiquette « Journal »

L'étiquette est cherchée sur le tableau par son nom, « Journal », sans tenir compte des majuscules ni des espaces en début et en fin. Si le tableau n'en a pas, le formulaire la crée (en rouge) juste avant la carte, puis la réutilise aux envois suivants. Les étiquettes ne sont lues que si la réponse est Oui.

Si Trello ne répond pas après la création de l'étiquette, la carte n'est pas créée : il reste seulement une étiquette sans carte, réutilisée au prochain envoi.

### Modèle de description

La description est écrite par le code, jamais par le contributeur. Si le champ Description est rempli, son texte suit la ligne Auteur, après une ligne vide, sans titre.

```markdown
**Auteur :** Marie Dupont

Texte saisi dans le champ Description.
```

## Messages affichés

Chaque envoi se termine par un seul message : refus avec la liste des problèmes, ou confirmation. Le bouton Valider est désactivé pendant l'envoi, pour éviter les cartes en double.

### Refus

Le message commence toujours par « L'article n'a pas été ajouté. », suivi d'une ligne par problème. Les champs en erreur sont mis en évidence, et toutes les saisies sont conservées pour que le contributeur n'ait qu'à corriger.

| Problème | Ligne affichée |
| --- | --- |
| Nom vide | Le nom de l'article est obligatoire. |
| Nom déjà utilisé | Un article portant ce nom existe déjà sur le tableau. |
| Auteur vide | L'auteur est obligatoire. |
| Lien vide | Le lien du document est obligatoire. |
| Lien qui n'est pas un Google Docs | Le lien du document doit être un lien Google Docs. |
| Lien de lecture seule | Le lien du document est un lien de lecture : copiez le lien depuis le document ouvert en mode édition. |
| Document privé ou en lecture seule | Le document n'est pas ouvert aux commentaires : dans Google Docs, Partager → Accès général → « Tous les utilisateurs disposant du lien » → Commentateur ou Éditeur. |
| Journal non coché | Indiquez si l'article est pour le journal : Oui ou Non. |
| Description trop longue | La description dépasse 2 000 caractères. |
| Date passée | La date limite de relecture est déjà passée. |
| Colonne introuvable | La colonne choisie n'existe plus : rechargez la page. |
| Trello ne répond pas | Trello n'a pas répondu : réessayez dans quelques minutes. |

### Confirmation

Le message affiché est « Article envoyé sur le Trello, dans la colonne X. », où X est le nom de la colonne. Si l'article est pour le journal, il devient « Article envoyé sur le Trello, dans la colonne X, avec l'étiquette Journal. » Le formulaire est ensuite vidé, prêt pour un nouvel article.

Si le partage du document n'a pas pu être vérifié, le message ajoute : « Le partage du document n'a pas pu être vérifié : assurez-vous que tous ceux qui ont le lien peuvent le commenter ou le modifier. »

## Bouton « Articles du journal »

Le bouton « Articles du journal », visible de tous les membres du tableau, ouvre une liste des cartes ouvertes qui portent l'étiquette « Journal », par ordre alphabétique, chacune suivie du nom de sa colonne. Un champ permet de chercher dans la liste, et un clic sur un article ouvre sa carte. Les cartes archivées et celles des colonnes archivées n'apparaissent pas.

La liste est lue par la bibliothèque Power-Up de Trello : elle ne demande pas d'autorisation. Le filtre de Trello, par étiquette, donne le même résultat directement sur le tableau.

## Sécurité et contraintes techniques

- Plan gratuit : aucun champ personnalisé n'est utilisé, car ils sont réservés aux plans payants. Toutes les informations tiennent dans le titre, la description, les pièces jointes, l'échéance, la colonne et les étiquettes, disponibles sur le plan gratuit.
- Accès : seuls les membres du tableau voient le bouton du formulaire. Chaque membre autorise le Power-Up avec son propre compte Trello, et aucun token partagé n'est stocké.
- Validation dans le navigateur : les règles s'exécutent chez le membre, sans serveur. Elles guident la saisie sans la verrouiller, car un membre peut toujours créer une carte à la main dans Trello. Cette limite est acceptée.
- Saisies affichées telles quelles : le texte saisi est inséré dans la description sans être interprété comme du code, pour qu'un contributeur ne puisse pas casser la mise en forme de la carte.

## Mise en place

La mise en place se fait une seule fois, par un administrateur de l'espace de travail Trello.

1. Déposer les fichiers du Power-Up dans un dépôt GitHub et activer GitHub Pages.
2. Dans le portail d'administration des Power-Ups (trello.com/power-ups/admin), créer un Power-Up rattaché à l'espace de travail du tableau, avec l'adresse GitHub Pages comme adresse du connecteur.
3. Activer la capacité « boutons de tableau », générer la clé API et ajouter l'adresse GitHub Pages aux origines autorisées.
4. Activer le Power-Up sur le tableau, dans la section des Power-Ups personnalisés.
5. Lors de sa première utilisation, chaque membre clique une fois sur « Autoriser ».

## Hors périmètre

- Applications mobiles de Trello : non prises en charge pour l'instant.
- Documents partagés seulement avec une organisation (« Tous les membres de… ») : ils sont refusés, car la vérification se fait en visiteur anonyme.
- Outils d'édition autres que Google Docs.
- Personnes qui ne sont pas membres du tableau.
