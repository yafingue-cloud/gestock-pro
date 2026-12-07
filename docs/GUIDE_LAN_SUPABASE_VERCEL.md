# GeStock Pro — Guide Multi-Tenant Sécurisé (Supabase Auth + RLS + Vercel) & Réseau Local (LAN)

Ce guide couvre les deux modes d'exploitation multi-postes de **GeStock Pro** :
1. **Mode Cloud Multi-Tenant Sécurisé (Supabase + Vercel)** — recommandé pour l'accès en ligne multi-entreprises et multi-agences.
2. **Mode Réseau Local (LAN)** — base partagée sur le réseau interne sans connexion Internet.

---

## PARTIE 1 — Architecture Cloud Multi-Tenant & Sécurité Maximale

### Niveaux de protection intégrés
1. **Authentification obligatoire (Supabase Auth JWT)** :
   - Aucune donnée métier n'est accessible anonymement (`anon` n'a **aucun** droit de lecture/écriture sur les tables métiers).
   - Connexion par Email + Mot de passe fort (≥ 8 caractères), rafraîchissement automatique du jeton JWT, révocation serveur à la déconnexion, et **verrouillage automatique après 30 minutes d'inactivité**.
2. **Isolation stricte par Société (PostgreSQL Row Level Security — RLS)** :
   - Chaque entreprise est un **Tenant** indépendant (`tenants`, `tenant_members`, `tenant_states`, `tenant_snapshots`, `tenant_security_audit`).
   - Les politiques PostgreSQL RLS vérifient cryptographiquement `auth.uid()` sur chaque requête : un utilisateur de l'Entreprise A ne peut **physiquement jamais** lire ni modifier les données de l'Entreprise B, même en forgeant une requête API directe.
   - Les vues analytiques SQL (`v_tenant_products`, `v_tenant_invoices`, `v_tenant_customers`) utilisent `security_invoker = true` afin d'appliquer strictement le RLS de l'appelant.
   - Le cache navigateur (`LocalStorage`) est isolé par `tenant_id` (`gestock_pro_state_v1::tenant_<uuid>`).
3. **Invitations sécurisées & Audit immuable** :
   - L'administrateur d'une société invite ses collaborateurs via un **code cryptographique à usage unique valable 7 jours**, strictement lié à l'adresse email invitée.
   - Toutes les actions sensibles (création de société, invitations, changements de rôle, points de restauration) sont enregistrées dans `tenant_security_audit` via fonctions `SECURITY DEFINER`.
4. **Durcissement Vercel & Navigateur** :
   - En-têtes HTTP de sécurité sur toutes les routes (`vercel.json`) : **CSP strict (`script-src 'self'` sans aucun script inline)**, **HSTS (`max-age=63072000; includeSubDomains; preload`)**, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
   - Aucune clé `SUPABASE_SERVICE_ROLE_KEY` côté client ni dans le dépôt. `/api/config` n'accepte que `GET` same-origin.
   - `.vercelignore` empêche la publication des scripts locaux (`server.ps1`, `*.bat`, `data/`, `supabase/`).

---

### Étape 1 — Installer le schéma SQL Multi-Tenant dans Supabase
> **IMPORTANT (Erreur fréquente Chrome) :** Avant de coller le SQL dans Supabase, **désactivez la traduction automatique de Google Chrome** sur `supabase.com` (cliquez sur l'icône de traduction dans la barre d'adresse → *Toujours afficher en anglais / Ne jamais traduire ce site*). Sinon Chrome traduit les mots-clés SQL (`select` → `sélectionner`, `from` → `de`) et provoque une erreur SQL !

1. Ouvrez votre projet Supabase → **SQL Editor → New query**.
2. Ouvrez le fichier local `supabase/schema.sql` avec le Bloc-notes (Notepad), sélectionnez **tout** (`Ctrl+A`, `Ctrl+C`).
3. Collez l'intégralité dans le SQL Editor de Supabase (vérifiez que la ligne 1 commence bien par `-- GeStock Pro - Secure Multi-Tenant` et que le texte est en anglais SQL : `create table`, `select`, `from`) puis cliquez sur **Run**.
4. Dans Supabase → **Authentication → Providers → Email** : vérifiez que **Email** est activé (vous pouvez désactiver *Confirm email* pendant les tests, ou le laisser activé en production pour vérifier les adresses email !).

### Étape 2 — Déploiement sécurisé sur Vercel
Les variables d'environnement suivantes doivent être configurées sur Vercel (en mode Production & Preview) :
- `SUPABASE_URL` = URL de votre projet Supabase (`https://xxxx.supabase.co`)
- `SUPABASE_ANON_KEY` = clé publique `anon` de votre projet Supabase

Déploiement en ligne de commande :
```bash
cd gestock-pro
vercel login
vercel link
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel --prod
```

### Étape 3 — Premiers pas en ligne
1. Ouvrez votre URL HTTPS Vercel.
2. Créez votre compte administrateur (**Créer un compte**), puis créez votre société (en choisissant **« Migrer ma base locale actuelle »** si vous êtes sur le PC qui contient déjà vos données, ou **« Base de production vierge »**).
3. Depuis **Paramètres Généraux → Multi-Tenant, Sécurité & LAN**, invitez vos caissiers, magasiniers et gérants en générant leur code d'invitation sécurisé.

---

## PARTIE 2 — Installation Locale Réseau (LAN Multi-Postes sans Internet)

1. **Sur le PC Serveur (1 seule fois)** : exécutez `Ouvrir_Parefeu_Port_8765.bat` en tant qu'Administrateur.
2. **Démarrer le serveur partagé** : double-cliquez sur `Lancer_Serveur_Reseau_LAN.bat`.
3. **Postes clients** : ouvrez dans Chrome / Edge l'adresse IP affichée (`http://192.168.x.x:8765/`). La base partagée est stockée dans `data\gestock-db.json` avec sauvegarde journalière automatique dans `data\backups\`.
