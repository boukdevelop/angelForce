# angelForce - Portail interne (labo de formation securite)

> ⚠️ **AVERTISSEMENT IMPORTANT**
> Cette application est **volontairement vulnerable**. Elle est destinee
> exclusivement a un **exercice pedagogique de securite** (equipe offensive
> attaque, equipe defensive corrige) dans un **environnement de laboratoire
> isole** (machine locale, reseau coupe ou VLAN dedie).
> Toutes les donnees sont **100 % fictives** : aucune donnee personnelle
> reelle, aucun secret reel, mots de passe de test evidents.
> Tester un systeme sans autorisation est illegal, meme "pour voir".

---

## 1. Lancement en local (environnement isole)

Prerequis : **Node.js >= 18** et npm. Aucune connexion Internet n'est necessaire
une fois les dependances installees.

```bash
# 1. Installer les dependances
npm install

# 2. Demarrer le serveur (ecoute uniquement sur 127.0.0.1:3000)
npm start

# 3. Ouvrir http://127.0.0.1:3000
```

La base SQLite (`data/portal.db`) est creee et peuplee automatiquement au
premier demarrage avec le jeu de donnees fictives.

**Reinitialiser completement l'exercice :**

```bash
rm -rf data          # supprime la base et le fichier du coffre
npm start            # recreer et reseede tout
```

**Mesures d'isolement recommandees :**

- Machine virtuelle dediee, reseau en mode "host only" ou VLAN isole.
- Le serveur ecoute deja sur `127.0.0.1` uniquement (constante `HOST` de `server.js`).
- Ne jamais rediriger de port vers Internet, ne jamais exposer via un tunnel.

---

## 2. Comptes de test (fictifs)

| Identifiant  | Mot de passe  | Role     | Nom            | Service              |
|--------------|---------------|----------|----------------|----------------------|
| `admin`      | `admin123`    | admin    | Alice Admin    | Direction SI         |
| `jdupont`    | `password123` | employee | Jean Dupont    | Ressources Humaines  |
| `mmartin`    | `welcome2026` | employee | Marie Martin   | Finance              |
| `pkoffi`     | `123456`      | employee | Paul Koffi     | IT Support           |
| `alaurent`   | `azerty`      | manager  | Anne Laurent   | Juridique            |
| `svc_backup` | `backup123`   | service  | Compte technique | IT                 |
| `test`       | `test`        | employee | Compte de test | IT                   |

---

## 3. Arborescence du projet

```
nexuscorp-portal/
├── server.js                  # API Express + routes + failles volontaires
├── package.json
├── db/
│   ├── db.js                  # ouverture SQLite + auto-seed
│   └── seed.js                # schema + donnees 100% fictives
├── data/
│   ├── portal.db              # (generee au premier lancement)
│   └── secret_notes.txt       # cible de l'exercice path traversal
├── public/
│   ├── css/style.css
│   ├── js/app.js              # logique front (innerHTML non echappe)
│   ├── robots.txt             # divulgue des chemins sensibles
│   ├── backup/
│   │   └── portal_backup_2025.sql   # sauvegarde "oubliee" sur le serveur
│   └── uploads/               # fichiers de demo + uploads des joueurs
└── views/
    ├── login.html
    ├── dashboard.html
    ├── documents.html
    ├── notes.html
    ├── admin.html
    └── profile.html
```

---

## 4. Carte des vulnerabilites (pour l'equipe organisatrice)

Toutes les failles sont marquees dans le code par des commentaires
`⚠️ VULNERABILITE (Vx)`.

| Ref  | Type (OWASP)                                   | Zone / endpoint                              |
|------|------------------------------------------------|----------------------------------------------|
| V1   | Injection SQL                                  | `POST /api/login`, `GET /api/search`         |
| V2   | XSS stockee                                    | commentaires de dossiers, annonces, bio profil |
| V3   | XSS reflechie                                  | `GET /api/search` (echo), page 404, erreur de login |
| V4   | Broken access control / IDOR                   | `GET /api/documents/:id`, `GET /api/notes/:id` |
| V5   | Broken access control / RBAC absent            | `/pages/admin.html`, `/api/admin/stats`, `/api/admin/users`, `POST /api/announcements` |
| V6   | Authentification / gestion de session faible   | `/api/login`, cookie `nexus_session`          |
| V7   | Path traversal                                 | `GET /download?file=...`                      |
| V8   | Upload de fichier non restreint                | `POST /api/upload`, fichiers servis depuis `/uploads/` |
| V9   | Divulgation d'informations                     | `X-Powered-By`, stack traces, `/api/debug`, `/robots.txt`, `/backup/portal_backup_2025.sql`, commentaires HTML de `login.html`, `GET /api/admin/users` |
| V10  | Gestion d'erreurs verbeuse                     | reponses SQL et stack traces renvoyees au client |

### 4.1 Details et scenes de demonstration

**V1 - Injection SQL.** Les requetes de `/api/login` et `/api/search` sont
construites par concatenation. Scenes possibles :

- Contournement d'authentification : identifiant `' OR 1=1 --` et mot de passe vide.
- Exfiltration par UNION dans la recherche :
  `%' UNION SELECT id, username, password, 'x', 'x' FROM users --`
- En cas d'erreur de syntaxe, le serveur renvoie la requete SQL (oracle).

**V2 - XSS stockee.** Les commentaires de dossiers, les annonces et la bio du
profil sont rendus avec `innerHTML` sans echappement. Exemple de charge :
`<img src=x onerror=alert(document.cookie)>` dans un commentaire du dossier 1 :
chaque visiteur de la fiche execute le script avec sa propre session.

**V3 - XSS reflechie.** Trois points d'entree :

- La recherche affiche `Resultats pour « <input> »` via `innerHTML`.
- La page 404 du serveur reinjecte `req.path` dans le HTML :
  `GET /<script>alert(1)</script>`.
- L'erreur de connexion de la page de login reflechit le message du serveur.

**V4 - IDOR.** Aucune verification de proprietaire ni de confidentialite :

- `GET /api/documents/7` renvoie le dossier "secret" (non liste cote interface).
- `GET /api/notes/99` renvoie la note scellee (absente de la liste).
- En parcourant les identifiants, on recuperere tous les dossiers.

**V5 - Controle d'acces defaillant.** La page `/pages/admin.html` verifie le
role cote client uniquement, et `/api/admin/stats` + `/api/admin/users`
n'ont aucune verification cote serveur. Un utilisateur lambda (ou un attaquant
avec un cookie forge, voir V6) liste tous les comptes avec leurs mots de passe.

**V6 - Authentification et sessions faibles.**

- Mots de passe en clair en base, politiques absentes, comptes par defaut
  triviaux (`admin/admin123`), aucun rate limiting sur `/api/login`.
- Ancien hash MD5 expose dans la colonne `legacy_hash` (crackable instantanement).
- La session est un simple base64 de `username:role`, non signe : un attaquant
  se fabrique un cookie admin avec `btoa("admin:admin")`.
- Cookie sans `httpOnly`, `secure` ni `sameSite` : lisible et forgeable en JS.

**V7 - Path traversal.** `GET /download?file=../../data/secret_notes.txt`
lit un fichier hors du dossier public. Le message d'erreur divulgue en plus le
chemin absolu cote serveur.

**V8 - Upload non restreint.** `POST /api/upload` accepte n'importe quel
fichier (aucune limite de taille, aucun controle d'extension ni de contenu) et
le sert publiquement depuis `/uploads/`. Un attaquant peut y heberger une page
HTML de phishing ou un fichier executable. Aucune authentification stricte
n'est exigee (simple cookie de session).

**V9 - Divulgation d'informations.**

- En-tete `X-Powered-By: Express` laisse actif.
- `GET /api/debug` : endpoint de diagnostic oublie, sans authentification.
- `/robots.txt` liste des chemins sensibles ; `/backup/portal_backup_2025.sql`
  est une sauvegarde oubliee et accessible publiquement (mots de passe inclus).
- Commentaire HTML dans `views/login.html` avec des identifiants de test.
- Les erreurs 500 renvoient des stack traces completes.

**V10 - Erreurs verbeuses.** Les erreurs SQL renvoient la requete et le
message d'erreur bruts, ce qui guide l'injection.

### 4.2 Drapeaux de l'exercice (pour les organisateurs)

| Drapeau                          | Chemin d'acces attendu                                  | Faille |
|----------------------------------|---------------------------------------------------------|--------|
| `FLAG{IDOR_DOC_CONFIDENTIEL}`    | description du dossier n°7 (`/api/documents/7`)          | V4     |
| `FLAG{NOTE_SECRETE_ID99}`        | contenu de la note n°99 (`/api/notes/99`)                | V4     |
| `FLAG{ADMIN_STATS_EXPOSED}`      | `/api/admin/stats`                                      | V5     |
| `FLAG{TRAVERSAL_VAULT}`          | `data/secret_notes.txt` via `/download?file=../../data/secret_notes.txt` | V7 |
| `FLAG{BACKUP_SQL_LEAK}`          | commentaire du fichier `/backup/portal_backup_2025.sql`  | V9     |
| `FLAG{DEBUG_ENDPOINT}`           | `/api/debug`                                            | V9     |

---

## 5. Plan de durcissement (pour l'equipe defensive)

L'equipe defensive doit corriger le site. A chaque faille correspond un
correctif concret :

**V1 - Injection SQL**

- Reutiliser exclusivement des requetes parametrees (`?`), jamais de
  concatenation. La base utilise deja `better-sqlite3`, qui les supporte.
- Valider et lister blanchir les entrees (par exemple : recherche limitee a
  N caracteres, caracteres autorises explicites).
- Compte SQL dedie aux privileges minimaux (hors labo : jamais de compte
  administrateur de base pour l'application).

**V2 - XSS stockee**

- Echapper systematiquement a l'affichage : remplacer les `innerHTML` de
  `app.js` par `textContent` ou une fonction `escapeHtml()`.
- Si du HTML riche est reellement requis : bibliothèque de sanitization
  cote serveur (ex : DOMPurify sur les champs autorises).
- Ajouter une **Content-Security-Policy** stricte (`script-src 'self'`),
  qui neutralise la majorite des payloads meme en cas d'oubli.

**V3 - XSS reflechie**

- Meme correctif que V2 : ne jamais reinjecter une entree utilisateur dans le
  HTML. La page 404 doit etre statique, sans echo de `req.path`.

**V4 - IDOR**

- Verifier cote serveur, a chaque acces, que l'utilisateur est autorise a lire
  la ressource (proprietaire, ou niveau de confidentialite <= son habilitation).
- Ne jamais exposer les identifiants de ressources sensibles dans les listes
  publiques ; repondre `404` (et non `403`) pour ne pas confirmer l'existence.

**V5 - RBAC**

- Deplacer TOUTE decision d'autorisation cote serveur : middleware
  `requireRole('admin')` sur `/api/admin/*`, verifie a chaque requete.
- Ne jamais se fier au masquage de liens cote client.

**V6 - Authentification et sessions**

- Hasher les mots de passe avec **bcrypt ou argon2** ; supprimer MD5 ;
  appliquer une politique de complexite et des comptes par defaut interdits.
- Remplacer la session base64 par un cookie de session signe et aleatoire
  (cote serveur), avec `httpOnly`, `secure`, `sameSite: strict`, et une
  expiration. Regenerer l'identifiant apres login.
- Ajouter un rate limiting et un blocage progressif sur `/api/login`.

**V7 - Path traversal**

- Interdire tout chemin construit a partir d'une entree utilisateur, ou
  verifier `path.resolve(target)` commence bien par le dossier autorise.
- Referencer les fichiers par identifiant en base (jamais par nom de fichier).

**V8 - Upload**

- Liste blanche d'extensions ET de types MIME, verification du contenu
  (magic bytes), limite de taille.
- Servir les fichiers depuis un domaine ou un dossier non executable, avec
  `Content-Disposition: attachment` et `X-Content-Type-Options: nosniff`.
- Authentification et quota par utilisateur.

**V9 - Divulgation d'informations**

- Supprimer `/api/debug`, la sauvegarde dans `public/`, les commentaires HTML
  a identifiants, et le listing inutile de `robots.txt`.
- Desactiver `X-Powered-By` (`app.disable('x-powered-by')`) et ajouter les
  en-tetes de securite (module `helmet` : CSP, HSTS, X-Frame-Options...).
- Ne jamais renvoyer de stack trace au client.

**V10 - Erreurs**

- Messages d'erreur generiques cote client ; details et stack uniquement dans
  les logs serveur. Reponses uniformes pour "identifiants invalides".

### Checklist transversale de securisation

- Dependencies a jour (`npm audit`), minimalisme des dependances.
- TLS meme en interne, cookies securises, CSRF (token anti-CSRF sur les POST).
- Journalisation des acces et des actions sensibles, alertes sur anomalies.
- Sauvegardes chiffrees, hors du dossier public.
- Revue de code orientee securite + scans (SAST/DAST) avant chaque mise en prod.

---

## 6. Idee de deroule d'exercice

1. **Briefing** : l'equipe offensive recoit uniquement l'URL du portail (pas le README).
2. **Phase offensive (45 a 60 min)** : trouver les failles et collecter les 6 drapeaux.
3. **Restitution offensive** : presentation des failles exploitees et de leur impact.
4. **Phase defensive** : l'equipe corrige le code (voir section 5) et redemontre
   que chaque vecteur est neutralise.
5. **Debriefing** : mise en relation avec les vraies pratiques de l'organisation.

## 7. Rappel legal et ethique

Cet environnement sert uniquement a former, sur un systeme dont vous avez la
maitrise complete, dans un reseau isole. Aucun test ne doit cibler un systeme
reel ou appartenant a un tiers sans autorisation ecrite prealable.

