# Orizonbel – application interne

Application web (installable sur téléphone) pour les plannings, chantiers, devis, frais et comptes d'Orizonbel.

- **Pleins pouvoirs** (codes PAT, SEC) : accès à tout.
- **Travailleurs** (codes OUV, PRE) : uniquement leurs chantiers et leurs tickets. Jamais de téléphone, d'e-mail ni de prix : c'est bloqué dans la base de données elle-même, et des tests automatiques le vérifient.

## État d'avancement

| Étape | Contenu | État |
| --- | --- | --- |
| 0 | Base de données complète, règles d'accès, données de démonstration | ✅ |
| 1 | Connexion, rôles, codes personnels, gestion des utilisateurs | ✅ |
| 2 | Plannings et affectation | ✅ |
| 3 | Notifications (cloche, push sur le téléphone, rappel la veille à 18 h) | ✅ |
| 4 | Devis et fiche chantier | à venir |
| 5 | Tickets de frais | à venir |
| 6 | Comptes | à venir |
| 7 | Demandes clients | à venir |
| 8 | CRM | à venir |
| 9 | Assistant IA | à venir |
| 10 | Tableau de bord | à venir |

## Comment c'est construit

| Brique | Rôle |
| --- | --- |
| Next.js 16.5 + TypeScript | Les écrans et le serveur |
| Supabase (région Francfort) | Base de données, comptes, fichiers privés |
| Vercel | Hébergement |
| API Claude (Anthropic) | Lecture des documents (étape 9) |

Fichiers importants :

- `supabase/migrations/` : la structure de la base et **toutes les règles d'accès** (fichier `..._security.sql`).
- `tests/security.test.ts` : les tests qui prouvent qu'un travailleur ne peut rien obtenir d'interdit.
- `scripts/seed-demo.ts` : les données de démonstration.
- `.env.example` : la liste des clés à fournir.

## Les clés (jamais dans le code)

Toutes les clés vont dans un fichier `.env.local` (sur ton ordinateur) ou dans les « Environment Variables » de Vercel (en ligne). Copie `.env.example` et remplis :

| Variable | Où la trouver |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > ton projet > Project Settings > Data API > Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys > clé « publishable » |
| `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys > clé « secret ». **Ne la montre à personne.** |
| `NEXT_PUBLIC_SITE_URL` | L'adresse de l'appli, par ex. `https://app.orizonbel.eu` |
| `ANTHROPIC_API_KEY` | console.anthropic.com > API Keys (étape 9) |
| `RESEND_API_KEY` | resend.com > API Keys (e-mails « mot de passe oublié ») |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Lance `npm run vapid` : copie « Public Key » et « Private Key » |
| `CRON_SECRET` | Une longue suite de caractères au hasard (au moins 32). Vercel l'utilise tout seul pour le rappel de la veille |

## Les notifications

- **Dans l'appli** : une cloche en haut de l'écran avec le nombre de messages non lus.
- **Sur le téléphone** : chacun les active une fois dans *Profil > Activer les notifications*. Sur iPhone, il faut d'abord installer l'appli sur l'écran d'accueil (voir plus bas).
- **Quand ?** Nouvelle affectation, changement de date, d'adresse, de consignes, d'accès ou de description, annulation, retrait de l'équipe, et rappel la veille (18 h, réglable dans la table `settings`, clé `reminder_hour`).
- **« Vu »** : après un changement important, le « Vu » du travailleur est remis à zéro : il doit reconfirmer, et tu le vois sur la fiche de l'intervention.
- **Rappel de la veille** : Vercel appelle `/api/cron/rappels` à 16 h et 17 h (heure universelle) ; l'appli n'envoie qu'à 18 h, heure de Bruxelles, été comme hiver. Chaque personne ne reçoit qu'un rappel par intervention.
- Le texte des notifications ne contient que le titre, la date et l'adresse : jamais de téléphone, d'e-mail ni de prix.

## Lancer l'application sur un ordinateur (pour un développeur)

Il faut Node.js 22 et Docker.

```bash
npm install
npx supabase start          # base de données locale (la 1re fois : quelques minutes)
cp .env.example .env.local  # puis colle l'URL et les clés affichées par la commande précédente
npm run seed:demo           # remplit la démo
npm run dev                 # ouvre http://localhost:3000
```

Tests :

```bash
npm run test:security       # confidentialité (base locale + démo nécessaires)
npm run build && npm start  # puis, dans un autre terminal :
npm run test:e2e            # parcours d'écrans dans un téléphone simulé
```

## Comptes de démonstration

Mot de passe de tous les comptes : `Demo-Orizonbel-2026`

| Compte | Code | Rôle |
| --- | --- | --- |
| maxence@demo.orizonbel.test | PAT-01 | Pleins pouvoirs |
| lionel@demo.orizonbel.test | PAT-02 | Pleins pouvoirs |
| sec1@demo.orizonbel.test (Sophie) | SEC-01 | Pleins pouvoirs |
| sec2@demo.orizonbel.test (Nadia) | SEC-02 | Pleins pouvoirs |
| benjamin@demo.orizonbel.test | OUV-01 | Travailleur |
| fernand@demo.orizonbel.test | OUV-02 | Travailleur, chef de chantier sur Jardinage 1 et les déménagements |
| karim@, tom@, yassine@demo.orizonbel.test | OUV-03 à 05 | Travailleurs |
| presta@demo.orizonbel.test (Jardins Dupont) | PRE-01 | Prestataire externe |

## Mettre l'application en ligne

1. **GitHub** : crée un dépôt **privé** `orizonbel-app` et mets-y ce code.
2. **Supabase** : crée un projet (région *Central EU – Frankfurt*). Dans *SQL Editor*, colle le contenu de `supabase/setup-complet.sql` et clique sur *Run* (ou, pour un développeur : `npx supabase link` puis `npx supabase db push`).
3. Dans Supabase > *Authentication* > *Sign In / Providers* : désactive « Allow new users to sign up » (seuls les pleins pouvoirs créent les comptes).
4. **Vercel** : *Add New > Project*, importe le dépôt GitHub, choisis la région *Frankfurt (fra1)*, colle les variables de la section « Les clés », puis *Deploy*.
5. Dans Supabase > *Authentication* > *URL Configuration* : mets l'adresse Vercel dans *Site URL*.
6. **Nom de domaine** (facultatif) : dans Vercel > *Domains*, ajoute `app.orizonbel.eu` et suis les instructions DNS.

## Créer les premiers comptes

1. Le tout premier compte pleins pouvoirs se crée une seule fois, depuis un ordinateur où le fichier `.env.local` pointe vers la base en ligne :
   ```bash
   npm run create-admin -- "Maxence Lagnaux" maxence@orizonbel.eu "MotDePasseProvisoire"
   ```
   Il reçoit le code PAT-01.
2. Ensuite, tout se fait dans l'application : **Plus > Utilisateurs et codes > Ajouter une personne**. Choisis la fonction (Patron, Secrétaire, Ouvrier, Prestataire), donne un mot de passe provisoire : le code (ex. OUV-06) est attribué automatiquement.
3. La personne se connecte puis change son mot de passe dans **Profil**.
4. Pour bloquer quelqu'un (départ, fin de contrat) : sa fiche > **Désactiver ce compte**. Il ne peut plus se connecter, son historique reste.

Les fonctions et préfixes se modifient dans **Plus > Fonctions et préfixes**.

## Installer l'application sur un téléphone

**iPhone** (iOS 16.4 ou plus récent)

1. Ouvre l'adresse de l'application dans **Safari** (pas Chrome).
2. Touche le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisis **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvre l'application depuis la nouvelle icône Orizonbel : c'est indispensable pour recevoir les notifications.

**Android**

1. Ouvre l'adresse de l'application dans **Chrome**.
2. Touche le menu **⋮** en haut à droite.
3. Choisis **Ajouter à l'écran d'accueil** (ou **Installer l'application**), puis confirme.

## Sécurité : ce qui est garanti

- Les données interdites aux travailleurs (téléphone, e-mail, prix, paiements, comptes) sont dans des tables qu'un compte travailleur ne peut pas lire. La base refuse, quel que soit l'écran ou le lien utilisé.
- Un travailleur ne lit une intervention (adresse, codes d'accès) que s'il y est affecté, et jusqu'à 7 jours après la fin du chantier.
- Les fichiers « Internes » ne sont lisibles que par les pleins pouvoirs, même avec un lien direct.
- Un travailleur ne peut pas changer son rôle, son code ni valider ses propres tickets.
- Toutes les créations et modifications importantes sont enregistrées avec le code de la personne (journal).

## Production (mise en ligne le 17/12/2026)

- Appli : https://orizonbel-app.vercel.app (Vercel, offre Hobby, déploiement automatique à chaque modification de `main`).
- Base : projet Supabase « orizonbel » (Francfort). Les valeurs publiques sont dans `.env.production`.
- Les clés secrètes Supabase sont posées dans Vercel par l'intégration officielle Supabase ↔ Vercel (Supabase > Settings > Integrations).
- Restent à ajouter dans Vercel quand on activera ces fonctions : `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`.
