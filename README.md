# Bot Discord – notes de mise à jour Overwatch

Le bot, écrit en TypeScript, vérifie la page officielle française des notes de mise à jour une fois par jour. Lorsqu’un nouveau patch apparaît, il publie des cartes Discord avec le portrait des héros et un résumé concis de leurs changements. Les commentaires longs de Blizzard ne sont pas recopiés ; le titre des cartes renvoie à la source officielle. Si le patch ne contient pas de changement de héros, le bot publie un résumé général.

## Préparation

1. Installez [Node.js 20 ou plus récent](https://nodejs.org/).
2. Dans le [portail développeur Discord](https://discord.com/developers/applications), créez une application puis un bot. Copiez son token et ne le partagez pas.
3. Invitez le bot sur votre serveur avec le scope `bot` et les permissions `View Channel`, `Send Messages` et `Embed Links`.
4. Activez le mode développeur de Discord, faites un clic droit sur le salon cible et choisissez **Copier l’identifiant du salon**.
5. Copiez `.env.example` vers `.env`, puis renseignez `DISCORD_TOKEN` et `DISCORD_CHANNEL_ID`.

## Lancement

Dans le dossier du projet :

```sh
npm install
npm start
```

La commande `npm start` compile aussi le TypeScript avant de démarrer le bot.

Pour envoyer une seule fois dans le salon configuré un aperçu d’une ancienne mise à jour :

```sh
npm run preview:nov3
npm run preview:nov5
```

Ces prévisualisations ne modifient pas l’état du dernier patch publié par le bot automatique.

## Automatisation gratuite avec GitHub Actions

Le workflow `.github/workflows/patch-notes.yml` lance une vérification deux fois par jour (18 h 05 et 19 h 05 UTC). GitHub peut retarder ces déclenchements. Chaque exécution compare le dernier patch publié avec `data/last-posted.json`, puis committe ce fichier après une publication afin d’éviter les doublons.

1. Créez un dépôt GitHub pour ce projet et placez les fichiers du projet à sa racine.
2. Dans **Settings → Secrets and variables → Actions**, ajoutez les secrets `DISCORD_TOKEN` et `DISCORD_CHANNEL_ID`. Ne poussez jamais le fichier `.env`.
3. Dans l’onglet **Actions**, activez le workflow, puis lancez **Overwatch patch notes → Run workflow** pour le tester.

Le workflow conserve l’identifiant du dernier patch dans `data/last-posted.json`, versionné dans le dépôt, afin d’éviter les doublons entre deux exécutions. Il a besoin de la permission d’écriture sur le dépôt pour committer ce fichier : si la branche `main` est protégée, autorisez GitHub Actions à pousser ou adaptez la règle. Les runners standard sont gratuits pour les dépôts publics, tandis que les dépôts privés utilisent le quota inclus dans le forfait GitHub.

Ne lancez pas `npm start` en même temps que GitHub Actions, afin d’éviter les publications en double.
