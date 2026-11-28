# Cauris

**Cauris est un cahier de tontine pour le téléphone.** Une application web installable (PWA) qui permet à un groupe d’amis de suivre une tontine hebdomadaire : qui reçoit la cagnotte cette semaine, qui a cotisé, qui a déjà été servi.

L’organisateur gère tout. Les autres membres ouvrent un simple lien, sans compte ni mot de passe, et voient les mêmes informations en temps réel.

> Lien de démonstration : _à compléter après le déploiement_

Guide pas à pas : [GUIDE_UTILISATION.md](./GUIDE_UTILISATION.md).

## À quoi ça sert

Dans une tontine, chacun cotise le même montant chaque semaine et une personne différente reçoit la cagnotte à chaque tour. Les questions reviennent toujours : *« C’est qui cette semaine ? », « Qui n’a pas encore payé ? », « J’ai déjà reçu ou pas ? »*

Cauris répond à ces questions sur un écran, sans carnet ni groupe WhatsApp à relire.

Exemple : 9 personnes, 2 500 FCFA par semaine et par personne, donc 9 semaines. Chaque semaine, un bénéficiaire reçoit 22 500 FCFA. La semaine se termine le vendredi et l’argent doit être remis au plus tard le samedi à 12 h.

Tout est réglable : le montant, la devise, le nombre de membres, la date de début, le jour de fin de semaine, le délai et l’heure limite de remise. L’app sert donc à n’importe quel groupe, pas seulement au premier.

## Fonctionnalités

- **Semaine en cours** : bénéficiaire en grand, dates, compte à rebours jusqu’à la remise, progression des cotisations.
- **Statut vert** quand tout le monde a cotisé.
- **Nom barré** quand un bénéficiaire a reçu son argent.
- **Calendrier** de toutes les semaines avec leur bénéficiaire et leur statut.
- **Liste des membres** dans l’ordre du tirage.
- **Temps réel** : un changement de l’organisateur apparaît chez tout le monde, sans recharger.
- **Installable** sur l’écran d’accueil, avec barre de navigation en bas comme une app native.
- **Mode hors ligne** : les dernières données vues restent consultables, avec un bandeau d’information.
- **Thème automatique** selon les préférences clair/sombre de l’appareil.

## Notifications push

Chaque membre choisit son nom sur le lien de la tontine, puis peut activer les rappels sur son appareil depuis le bandeau **Activer les rappels**. La permission du navigateur est demandée uniquement après ce clic. Pour changer le membre associé à cet appareil, utiliser **Changer de nom sur cet appareil** dans l’onglet Membres.

L’organisateur active les notifications, choisit les jours (mercredi et vendredi par défaut) et l’heure dans l’onglet Admin. L’heure par défaut est 9 h, fuseau `Africa/Lome` (UTC+0). Seuls les membres placés qui n’ont pas cotisé reçoivent le rappel. Une remise confirmée notifie tous les appareils abonnés; une cotisation cochée confirme l’enregistrement au membre concerné. **Envoyer un rappel maintenant** cible les cotisations encore manquantes. **Notification de test** vérifie l’abonnement du membre sélectionné.

Les notifications nécessitent que chaque membre les active sur chacun de ses appareils. Sur iPhone/iPad, iOS/iPadOS 16.4 ou plus récent et l’installation sur l’écran d’accueil sont nécessaires. Choisir un nom associe l’appareil à ce membre, mais ne constitue pas une authentification : toute personne ayant le lien secret peut choisir un nom de la liste.

## Comment l’utiliser

### Si tu es membre

1. Ouvre le lien que l’organisateur t’a envoyé.
2. Choisis ton nom dans la liste des membres, ou inscris-toi si l’organisateur a ouvert les inscriptions. Le choix est mémorisé sur ton téléphone.
3. Consulte la semaine en cours, le calendrier et l’ordre des bénéficiaires.
4. Pour l’installer :
   - **Android (Chrome)** : menu ⋮ puis « Installer l’application ».
   - **iPhone (Safari)** : bouton Partager puis « Sur l’écran d’accueil ».

Tu ne peux que consulter. Seul l’organisateur modifie les données.

### Si tu es l’organisateur

1. Crée un compte organisateur (email et mot de passe).
2. Choisis « Nouvelle tontine » et renseigne le nom, le montant, la devise, la date de début, le jour de fin de semaine et l’heure limite.
3. Ajoute les membres **dans l’ordre du tirage au sort** (le tirage se fait en dehors de l’app).
4. Dans l’onglet **Membres**, partage le lien d’invitation avec le groupe.
5. Chaque semaine, quand quelqu’un te donne sa cotisation, **touche son nom** sur l’écran Semaine pour le cocher.
6. Quand tout le monde a payé, la carte passe au vert. Remets l’argent au bénéficiaire, puis marque la remise : son nom est barré.

## Stack technique

- React, Vite, Tailwind CSS, React Router
- vite-plugin-pwa (manifeste, service worker, hors ligne)
- Supabase : Postgres, Auth et Realtime
- Déploiement sur Vercel

## Installation locale

Prérequis : Node.js 22 et un projet [Supabase](https://supabase.com).

```bash
npm install
cp .env.example .env.local
npm test
npm run test:responsive
npm run dev
```

Renseigner dans `.env.local` :

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_VAPID_PUBLIC_KEY=...
```

La clé à utiliser est la clé **anon** (publique), prévue pour le navigateur. Ne jamais y mettre la clé `service_role`.

Sans ces variables, l’accueil explique la configuration. En développement, `/exemple` montre un groupe fictif de 9 personnes, uniquement sur cet appareil.
`npm run test:responsive` utilise Google Chrome/Chromium (`CHROME_BIN` permet de préciser son chemin) pour vérifier les écrans sur plusieurs largeurs, thèmes et tailles de texte.

## Mise en place de Supabase

1. Créer un projet Supabase.
2. Authentication → Providers → Email : laisser l’email activé. Pour entrer tout de suite, désactiver « Confirm email ». Sinon, confirmer l’adresse avant la première connexion.
3. SQL Editor → New query. Coller le fichier `supabase/migrations/001_init.sql`, puis Run.
4. Project Settings → API : copier Project URL et la clé `anon` `public` dans `.env.local`.
5. Relancer `npm run dev`, puis créer le compte organisateur depuis l’app.

Le script SQL crée les tables, active la sécurité par ligne (RLS), ajoute la fonction `join_tontine` et active le temps réel.
Pour activer la suppression protégée des tontines, exécuter `supabase/migrations/003_delete_tontine.sql` dans SQL Editor après `001_init.sql` (et après `002_push.sql` si les notifications push sont installées).

## Déploiement sur Vercel

1. Pousser le dépôt sur GitHub.
2. Importer le projet dans Vercel (framework détecté : Vite). Le fichier `vercel.json` renvoie les routes vers `index.html`.
3. Ajouter les variables d’environnement `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis déployer. Elles sont lues au moment du build : si tu les ajoutes après, relance un déploiement.
4. Si la confirmation d’email est active, ajouter l’adresse Vercel dans Supabase → Authentication → URL Configuration → Site URL.

## Déploiement Web Push

Les commandes ci-dessous supposent que le CLI Supabase (version 1.215.0 ou plus récente, nécessaire pour configurer les entrées JavaScript) est installé et que `PROJECT_REF` est fourni. Générer les valeurs dans un terminal privé et ne jamais publier la clé privée VAPID ou le secret cron.

1. Générer les clés VAPID et conserver les deux valeurs affichées :

   ```bash
   npx --yes web-push generate-vapid-keys
   ```

2. Générer un secret cron :

   ```bash
   openssl rand -hex 32
   ```

3. Lier le projet et enregistrer les secrets utilisés par les Edge Functions. Remplacer les valeurs d’exemple par celles du projet et les clés générées :

   ```bash
   supabase link --project-ref VOTRE_PROJECT_REF
   supabase secrets set \
     VAPID_PUBLIC_KEY=VOTRE_CLE_PUBLIQUE \
     VAPID_PRIVATE_KEY=VOTRE_CLE_PRIVEE \
     VAPID_SUBJECT=mailto:contact@example.com \
     CRON_SECRET=VOTRE_SECRET_CRON
   ```

4. Dans Supabase → SQL Editor, enregistrer l’URL du projet et le même secret cron dans Vault. Remplacer les deux valeurs :

   ```sql
   select vault.create_secret('https://VOTRE_PROJECT_REF.supabase.co', 'cauris_project_url');
   select vault.create_secret('VOTRE_SECRET_CRON', 'cauris_push_cron_secret');
   ```

5. Déployer les deux fonctions JavaScript :

   ```bash
   supabase functions deploy send-reminders --project-ref VOTRE_PROJECT_REF
   supabase functions deploy notify-event --project-ref VOTRE_PROJECT_REF
   ```

6. Dans SQL Editor, exécuter tout le fichier `supabase/migrations/002_push.sql`. Il ajoute le schéma et planifie `cauris-send-reminders` à la minute 0 de chaque heure (`0 * * * *`). La fonction compare l’heure courante à l’heure réglée en `Africa/Lome`; comme Lomé est UTC+0, 9 h à Lomé correspond à 9 h UTC.

7. Dans les variables d’environnement Vercel, ajouter `VITE_VAPID_PUBLIC_KEY` avec la **clé publique** générée, puis redéployer. La clé privée VAPID et `CRON_SECRET` restent uniquement dans les secrets Supabase.

8. Vérifier la planification dans SQL Editor :

   ```sql
   select jobname, schedule, active
   from cron.job
   where jobname = 'cauris-send-reminders';
   ```

## Sécurité et confidentialité

- La **lecture est publique** : le lien du groupe (`/t/…`) fait office de secret. Ne le partage qu’avec les membres.
- La sélection du nom sur un appareil n’est **pas une authentification** : toute personne ayant le lien secret peut choisir un membre de la liste. L’écriture des données de la tontine reste réservée au compte organisateur; l’inscription via `join_tontine` n’est possible que si les inscriptions sont ouvertes.
- Aucune clé secrète n’est présente dans le code du navigateur.
- Cauris **ne manipule pas d’argent** : l’app sert de cahier de suivi, les cotisations et les remises se font entre vous, hors de l’app.

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur local |
| `npm test` | Tests (semaines, délais, montants) |
| `npm run build` | Build de l’application et de la PWA |
| `npm run icons` | Regénère les icônes du manifeste |

## Contribuer

Les idées et corrections sont les bienvenues : ouvre une *issue* ou une *pull request*.
# quart_tontine
