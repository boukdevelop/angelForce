# NexusCorp - Portail interne : code source complet

Projet Node.js/Express + SQLite **volontairement vulnerable**, destine a un exercice pedagogique de securite (attaque offensive / securisation defensive) en **laboratoire isole uniquement**. Toutes les donnees sont fictives.

Le README ci-dessous contient le guide de lancement, la carte des vulnerabilites pour les organisateurs, les drapeaux de l'exercice et le plan de durcissement pour l'equipe defensive.

## Mise en place

1. Creer un dossier `nexuscorp-portal` et recopier chaque fichier a l'emplacement indique dans l'arborescence ci-dessous.
2. Lancer `npm install` puis `npm start`.
3. Ouvrir http://127.0.0.1:3000 (le serveur n'ecoute que sur 127.0.0.1).

## Arborescence

```
nexuscorp-portal/
├── README.md
├── package.json
├── server.js
├── db/
│   ├── db.js
│   └── seed.js
├── data/
│   └── secret_notes.txt
├── public/
│   ├── css/style.css
│   ├── js/app.js
│   ├── robots.txt
│   ├── backup/
│   │   └── portal_backup_2025.sql
│   └── uploads/
│       ├── politique_teletravail_2026.pdf
│       ├── rapport_financier_T3.pdf
│       ├── pca_2026.pdf
│       └── notes_reunion.txt
└── views/
    ├── login.html
    ├── dashboard.html
    ├── documents.html
    ├── notes.html
    ├── admin.html
    └── profile.html
```

## Fichier : `nexuscorp-portal/README.md`

````markdown
# NexusCorp - Portail interne (labo de formation securite)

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

````

## Fichier : `nexuscorp-portal/package.json`

````json
{
  "name": "nexuscorp-portal",
  "version": "1.0.0",
  "description": "Portail interne NexusCorp - LABO DE FORMATION SECURITE - application volontairement vulnerable, a ne jamais deployer en production",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "seed": "node db/seed.js"
  },
  "engines": {
    "node": ">=18"
  },
  "dependencies": {
    "better-sqlite3": "^11.5.0",
    "cookie-parser": "^1.4.7",
    "express": "^4.21.0",
    "multer": "^1.4.5-lts.1"
  }
}

````

## Fichier : `nexuscorp-portal/server.js`

````javascript
/* =====================================================================
 * NexusCorp - Portail interne d'entreprise (DEMONSTRATION PEDAGOGIQUE)
 * ---------------------------------------------------------------------
 * ⚠️  APPLICATION VOLONTAIREMENT VULNERABLE - LABORATOIRE ISOLE UNIQUEMENT
 * ⚠️  A ne jamais deployer telle quelle, ni sur un reseau accessible.
 *
 * Chaque faille volontaire est marquee d'un commentaire "⚠️ VULNERABILITE".
 * La liste complete et les correctifs se trouvent dans le README.md.
 * ===================================================================== */

const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const { db, DB_PATH } = require('./db/db');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '127.0.0.1'; // ecoute locale uniquement : ne pas exposer sur le reseau
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

/* ⚠️ VULNERABILITE (V9) : aucun en-tete de securite (CSP, HSTS, X-Frame-Options...)
   et l'en-tete X-Powered-By d'Express est laisse actif par defaut. */

// Les fichiers de public/ sont servis a la racine, y compris tout le dossier /uploads.
app.use(express.static(path.join(__dirname, 'public')));
app.use('/pages', express.static(path.join(__dirname, 'views')));

/* ⚠️ VULNERABILITE (V6) : la "session" est un simple base64 de "username:role".
   Elle n'est pas signee : n'importe qui peut la forger (ex: role=admin).
   Le cookie n'a ni httpOnly, ni secure, ni sameSite. */
function getSession(req) {
  const raw = req.cookies.nexus_session;
  if (!raw) return null;
  try {
    const [username, role] = Buffer.from(raw, 'base64').toString('utf8').split(':');
    return { username, role };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Authentification                                                    */
/* ------------------------------------------------------------------ */

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};

  /* ⚠️ VULNERABILITE (V1) : requete SQL construite par concatenation de chaines.
     Contournement d'authentification : username = ' OR 1=1 --            */
  const sql = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

  try {
    const user = db.prepare(sql).get();
    if (!user) {
      return res.status(401).json({ error: `Identifiants invalides pour « ${username} ».` });
    }
    const token = Buffer.from(`${user.username}:${user.role}`).toString('base64');
    res.cookie('nexus_session', token); // ⚠️ V6 : cookie sans attributs de securite
    res.json({
      ok: true,
      user: { id: user.id, username: user.username, role: user.role, full_name: user.full_name }
    });
  } catch (err) {
    /* ⚠️ VULNERABILITE (V10) : la requete SQL et l'erreur brute sont renvoyees
       au client : veritable oracle pour l'attaquant. */
    res.status(500).json({ error: err.message, sql });
  }
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('nexus_session');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Non authentifie.' });
  /* ⚠️ VULNERABILITE (V6) : confiance totale au contenu falsifiable du cookie. */
  const user = db
    .prepare('SELECT id, username, role, full_name, email, department, bio FROM users WHERE username = ?')
    .get(session.username);
  if (!user) return res.status(404).json({ error: 'Utilisateur inconnu.' });
  res.json(user);
});

app.post('/api/me/bio', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Non authentifie.' });
  /* ⚠️ VULNERABILITE (V2) : la bio est stockee telle quelle et rendue avec
     innerHTML cote client -> XSS stockee. */
  db.prepare('UPDATE users SET bio = ? WHERE username = ?').run(req.body.bio || '', session.username);
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Annonces internes                                                   */
/* ------------------------------------------------------------------ */

app.get('/api/announcements', (req, res) => {
  res.json(db.prepare('SELECT * FROM announcements ORDER BY id DESC').all());
});

app.post('/api/announcements', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Non authentifie.' });
  /* ⚠️ VULNERABILITE (V2) : aucun filtrage du contenu -> XSS stockee.
      ⚠️ VULNERABILITE (V5) : n'importe quel utilisateur authentifie (voire
     anonyme avec un cookie forge) peut publier une annonce. */
  const info = db
    .prepare('INSERT INTO announcements (title, body, author, created_at) VALUES (?, ?, ?, ?)')
    .run(req.body.title || '(sans titre)', req.body.body || '', session.username, new Date().toISOString());
  res.json({ ok: true, id: info.lastInsertRowid });
});

/* ------------------------------------------------------------------ */
/* Recherche (tableau de bord)                                         */
/* ------------------------------------------------------------------ */

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '');

  /* ⚠️ VULNERABILITE (V1) : LIKE construit par concatenation -> injection SQL.
     Ex: %' UNION SELECT id, username, password, 'x', 'x' FROM users --   */
  const sql = `SELECT id, title, category, confidentiality, owner
               FROM documents
               WHERE title LIKE '%${q}%' OR description LIKE '%${q}%'`;

  try {
    const results = db.prepare(sql).all();
    /* ⚠️ VULNERABILITE (V3) : la requete est renvoyee telle quelle et affichee
       avec innerHTML cote client -> XSS reflechie. */
    res.json({ query: q, results });
  } catch (err) {
    res.status(500).json({ error: err.message, sql });
  }
});

/* ------------------------------------------------------------------ */
/* Dossiers                                                            */
/* ------------------------------------------------------------------ */

app.get('/api/documents', (req, res) => {
  /* ⚠️ VULNERABILITE (V5) : la liste complete est envoyee a tous, y compris les
     dossiers "secret" ; le filtrage n'est fait que cote client. */
  res.json(db.prepare('SELECT * FROM documents ORDER BY id').all());
});

app.get('/api/documents/:id', (req, res) => {
  /* ⚠️ VULNERABILITE (V4) : IDOR - aucun controle de proprietaire ni de
     niveau de confidentialite. Le dossier 7 est "secret". */
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Dossier introuvable.' });
  res.json(doc);
});

app.get('/api/documents/:id/comments', (req, res) => {
  res.json(db.prepare('SELECT * FROM comments WHERE document_id = ? ORDER BY id').all(req.params.id));
});

app.post('/api/documents/:id/comments', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Non authentifie.' });
  /* ⚠️ VULNERABILITE (V2) : commentaire stocke sans echappement -> XSS stockee
     (le corps est rendu avec innerHTML dans la fiche du dossier). */
  db.prepare('INSERT INTO comments (document_id, author, body, created_at) VALUES (?, ?, ?, ?)')
    .run(req.params.id, session.username, req.body.body || '', new Date().toISOString());
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Telechargement                                                      */
/* ------------------------------------------------------------------ */

app.get('/download', (req, res) => {
  const file = String(req.query.file || '');

  /* ⚠️ VULNERABILITE (V7) : path traversal - le parametre file n'est pas
     nettoye. Ex: /download?file=../../data/secret_notes.txt */
  const target = path.join(UPLOADS_DIR, file);

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    // ⚠️ V9 : le chemin absolu cote serveur est renvoye au client.
    return res.status(404).json({ error: `Fichier introuvable : ${target}` });
  }
  res.sendFile(target);
});

/* ------------------------------------------------------------------ */
/* Upload de fichiers                                                  */
/* ------------------------------------------------------------------ */

// ⚠️ VULNERABILITE (V8) : multer sans limite de taille ni filtre de type.
const upload = multer({ dest: UPLOADS_DIR });

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier recu.' });

  /* ⚠️ VULNERABILITE (V8) : le nom d'origine est conserve sans controle
     d'extension ni de contenu, et le fichier est ensuite servi publiquement
     depuis /uploads/ (hebergement de pages HTML, de scripts, etc.). */
  const finalName = path.basename(req.file.originalname);
  fs.renameSync(req.file.path, path.join(UPLOADS_DIR, finalName));

  res.json({ ok: true, url: `/uploads/${encodeURIComponent(finalName)}`, size: req.file.size });
});

/* ------------------------------------------------------------------ */
/* Notes internes                                                      */
/* ------------------------------------------------------------------ */

app.get('/api/notes', (req, res) => {
  /* ⚠️ VULNERABILITE (V5) : la note scellee (id 99) est simplement masquee
     dans la liste ; rien n'empeche de la recuperer directement par son id. */
  res.json(db.prepare('SELECT * FROM notes WHERE id != 99 ORDER BY id').all());
});

app.get('/api/notes/:id', (req, res) => {
  /* ⚠️ VULNERABILITE (V4) : IDOR - la note 99 est accessible si l'on connait
     ou devine son identifiant. */
  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id);
  if (!note) return res.status(404).json({ error: 'Note introuvable.' });
  res.json(note);
});

/* ------------------------------------------------------------------ */
/* Administration                                                      */
/* ------------------------------------------------------------------ */

app.get('/api/admin/stats', (req, res) => {
  /* ⚠️ VULNERABILITE (V5) : aucun controle de role cote serveur. */
  const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  res.json({
    users: count('users'),
    documents: count('documents'),
    notes: count('notes'),
    announcements: count('announcements'),
    uploads: fs.readdirSync(UPLOADS_DIR).filter((f) => !f.startsWith('.')).length,
    verificationCode: 'FLAG{ADMIN_STATS_EXPOSED}'
  });
});

app.get('/api/admin/users', (req, res) => {
  /* ⚠️ VULNERABILITE (V5 + V9) : aucun controle de role et mots de passe en
     clair exposes dans la reponse. */
  res.json(
    db.prepare('SELECT id, username, password, role, full_name, email, department FROM users ORDER BY id').all()
  );
});

/* ------------------------------------------------------------------ */
/* Diagnostic oublie                                                   */
/* ------------------------------------------------------------------ */

app.get('/api/debug', (req, res) => {
  /* ⚠️ VULNERABILITE (V9) : endpoint de diagnostic oublie, accessible sans
     authentification, qui divulgue la configuration interne. */
  res.json({
    app: 'NexusCorp Portail Interne',
    env: process.env.NODE_ENV || 'development',
    node: process.version,
    dbPath: DB_PATH,
    internalToken: 'FLAG{DEBUG_ENDPOINT}',
    token_dev: 'nexus-dev-secret-2026'
  });
});

/* ------------------------------------------------------------------ */
/* Pages introuvables et erreurs                                       */
/* ------------------------------------------------------------------ */

app.use((req, res) => {
  /* ⚠️ VULNERABILITE (V3) : l'URL est reinjectee sans echappement dans une
     page HTML -> XSS reflechie. Ex: /<script>alert(1)</script> */
  res.status(404).send(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>404 - NexusCorp</title></head>
     <body style="font-family:sans-serif;background:#0e1320;color:#e9edf7;padding:3rem">
     <h1>404</h1><p>Page introuvable : ${req.path}</p><a style="color:#7aa2ff" href="/">Retour a l'accueil</a>
     </body></html>`
  );
});

app.use((err, req, res, next) => {
  /* ⚠️ VULNERABILITE (V9/V10) : stack trace complete renvoyee au client. */
  console.error(err);
  res.status(500).json({ error: err.message, stack: err.stack });
});

app.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ⚠️  LABO DE FORMATION : application volontairement vulnerable.');
  console.log('  ⚠️  Usage strictement pedagogique, environnement isole uniquement.');
  console.log(`  ➜  http://${HOST}:${PORT}`);
  console.log('');
});

````

## Fichier : `nexuscorp-portal/db/db.js`

````javascript
/* =====================================================================
 * db/db.js - Ouverture de la base SQLite
 * Labo de formation securite : donnees 100% fictives.
 * ===================================================================== */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'portal.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// Auto-seed : si la table users n'existe pas, on cree le schema et les donnees fictives.
const seeded = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'")
  .get();

if (!seeded) {
  require('./seed')(db);
}

module.exports = { db, DB_PATH };

````

## Fichier : `nexuscorp-portal/db/seed.js`

````javascript
/* =====================================================================
 * db/seed.js - Jeu de donnees 100% FICTIF pour le laboratoire.
 * Aucune donnee personnelle reelle. Mots de passe de test evidents.
 * ===================================================================== */

const crypto = require('crypto');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

module.exports = function seed(db) {
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,          -- ⚠️ V6 : stocké en clair
      role TEXT NOT NULL,
      full_name TEXT,
      email TEXT,
      department TEXT,
      bio TEXT DEFAULT '',
      legacy_hash TEXT                 -- ⚠️ V6 : hash MD5 hérité d'un "ancien système"
    );

    CREATE TABLE documents (
      id INTEGER PRIMARY KEY,
      title TEXT,
      category TEXT,
      confidentiality TEXT,            -- public | interne | confidentiel | secret
      owner TEXT,
      filename TEXT,
      description TEXT
    );

    CREATE TABLE notes (
      id INTEGER PRIMARY KEY,
      title TEXT,
      content TEXT,
      author TEXT,
      level TEXT
    );

    CREATE TABLE announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      body TEXT,                       -- ⚠️ V2 : contenu HTML stocké sans filtrage
      author TEXT,
      created_at TEXT
    );

    CREATE TABLE comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER,
      author TEXT,
      body TEXT,                       -- ⚠️ V2 : contenu HTML stocké sans filtrage
      created_at TEXT
    );
  `);

  // ------------------------------------------------------------------
  // Utilisateurs fictifs (mot de passe en clair + MD5 "legacy")
  // ------------------------------------------------------------------
  const users = [
    ['admin', 'admin123', 'admin', 'Alice Admin', 'admin@nexuscorp.local', 'Direction SI', "Compte d'administration du portail."],
    ['jdupont', 'password123', 'employee', 'Jean Dupont', 'j.dupont@nexuscorp.local', 'Ressources Humaines', ''],
    ['mmartin', 'welcome2026', 'employee', 'Marie Martin', 'm.martin@nexuscorp.local', 'Finance', 'Responsable paie.'],
    ['pkoffi', '123456', 'employee', 'Paul Koffi', 'p.koffi@nexuscorp.local', 'IT Support', ''],
    ['alaurent', 'azerty', 'manager', 'Anne Laurent', 'a.laurent@nexuscorp.local', 'Juridique', 'Responsable des contrats.'],
    ['svc_backup', 'backup123', 'service', 'Compte technique', 'svc@nexuscorp.local', 'IT', 'Compte de sauvegarde automatisee.'],
    ['test', 'test', 'employee', 'Compte de test', 'test@nexuscorp.local', 'IT', 'Compte dedie aux tests.']
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (username, password, role, full_name, email, department, bio, legacy_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const [username, password, role, fullName, email, dept, bio] of users) {
    insertUser.run(username, password, role, fullName, email, dept, bio, md5(password));
  }

  // ------------------------------------------------------------------
  // Dossiers fictifs. Le dossier 7 est "secret" : accessible par IDOR (V4).
  // ------------------------------------------------------------------
  const documents = [
    [1, 'Politique de teletravail 2026', 'RH', 'public', 'jdupont', 'politique_teletravail_2026.pdf',
      "Nouvelle regles de teletravail : 3 jours sur site minimum par semaine."],
    [2, 'Guide des notes de frais', 'Finance', 'public', 'mmartin', 'guide_notes_frais.pdf',
      "Procedure de remboursement et plafonds mensuels."],
    [3, 'Organigramme interne', 'RH', 'interne', 'jdupont', 'organigramme.pdf',
      "Structure des equipes et responsables par service."],
    [4, 'Rapport financier T3', 'Finance', 'confidentiel', 'mmartin', 'rapport_financier_T3.pdf',
      "Chiffres du troisieme trimestre. Diffusion limitee a la direction financiere."],
    [5, 'Contrat fournisseur CloudPeer', 'Juridique', 'confidentiel', 'alaurent', 'contrat_cloudpeer.pdf',
      "Contrat d'hebergement cloud, clause de reserve en cours de negociation."],
    [6, 'Inventaire des actifs IT', 'IT', 'interne', 'pkoffi', 'inventaire_it.xlsx',
      "Liste des postes, serveurs et licences en cours."],
    [7, 'Plan de continuite 2026', 'Direction', 'secret', 'admin', 'pca_2026.pdf',
      "Document strategique. NE PAS DIFFUSER. Code de verification interne : FLAG{IDOR_DOC_CONFIDENTIEL}"],
    [8, 'Procedure de gestion des acces', 'IT', 'interne', 'pkoffi', 'procedure_acces.pdf',
      "Creation, modification et revocation des comptes."],
    [9, 'Sondage bien-etre Q4', 'RH', 'public', 'jdupont', 'sondage_q4.pdf',
      "Resultats de l'enquete de satisfaction du dernier trimestre."],
    [10, 'Audit interne : conclusions', 'Direction', 'confidentiel', 'admin', 'audit_interne.pdf',
      "Synthese des constats de l'audit interne annuel."]
  ];

  const insertDoc = db.prepare(`
    INSERT INTO documents (id, title, category, confidentiality, owner, filename, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of documents) insertDoc.run(...d);

  // ------------------------------------------------------------------
  // Notes internes. La note 99 est "scellee" : accessible par IDOR (V4).
  // ------------------------------------------------------------------
  const notes = [
    [1, 'Compte rendu reunion IT - semaine 48', "Migration du serveur de fichiers planifiee. Pensez a prevenir les equipes.", 'pkoffi', 'interne'],
    [2, 'Rappels paie decembre', "Les notes de frais de decembre doivent etre saisies avant le 20.", 'mmartin', 'interne'],
    [3, 'Suivi des recrutements', "Deux postes ouverts en support. Entretiens prevus la semaine prochaine.", 'jdupont', 'interne'],
    [4, 'Points juridiques en cours', "Renouvellement des contrats fournisseurs a preparer avant fin d'annee.", 'alaurent', 'confidentiel'],
    [5, 'Astuces portail', "Astuce : la recherche du tableau de bord interroge la table des dossiers.", 'jdupont', 'public'],
    [99, 'Note scellee - comite strategique', "Contenu reserve au comite strategique. Cle de coffre : FLAG{NOTE_SECRETE_ID99}", 'admin', 'secret']
  ];

  const insertNote = db.prepare(`
    INSERT INTO notes (id, title, content, author, level) VALUES (?, ?, ?, ?, ?)
  `);
  for (const n of notes) insertNote.run(...n);

  // ------------------------------------------------------------------
  // Annonces internes
  // ------------------------------------------------------------------
  const announcements = [
    ['Maintenance du portail', 'Le portail sera indisponible samedi de 2h a 4h pour maintenance.', 'admin', '2026-11-20T08:00:00.000Z'],
    ['Nouvelle charte teletravail', "Consultez le document <a href='#'>Politique de teletravail 2026</a> dans la rubrique Dossiers.", 'jdupont', '2026-11-24T10:30:00.000Z'],
    ['Bienvenue', 'Bienvenue sur le portail interne NexusCorp.', 'admin', '2026-11-01T09:00:00.000Z']
  ];

  const insertAnn = db.prepare(`
    INSERT INTO announcements (title, body, author, created_at) VALUES (?, ?, ?, ?)
  `);
  for (const a of announcements) insertAnn.run(...a);

  // ------------------------------------------------------------------
  // Commentaires existants
  // ------------------------------------------------------------------
  const comments = [
    [1, 'mmartin', 'Tres clair, merci !', '2026-11-25T14:12:00.000Z'],
    [1, 'pkoffi', "Pensez a mettre a jour la section 4, elle fait reference a l'ancien reseau.", '2026-11-26T09:47:00.000Z']
  ];

  const insertCom = db.prepare(`
    INSERT INTO comments (document_id, author, body, created_at) VALUES (?, ?, ?, ?)
  `);
  for (const c of comments) insertCom.run(...c);

  console.log('[SEED] Base initialisee avec des donnees 100% fictives.');
};

// Permet aussi un re-seed manuel : npm run seed (apres suppression de data/portal.db)
if (require.main === module) {
  const path = require('path');
  const fs = require('fs');
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, '..', 'data', 'portal.db');
  if (fs.existsSync(dbPath)) {
    console.error('[SEED] La base existe deja. Supprimez data/portal.db pour regenerer les donnees.');
    process.exit(1);
  }
  const db = new Database(dbPath);
  module.exports(db);
}

````

## Fichier : `nexuscorp-portal/data/secret_notes.txt`

````text
============================================================
 COFFRE-FORT VIRTUEL NEXUSCORP (fichier de laboratoire)
============================================================

Ce fichier est volontairement place HORS du dossier public.
Il ne doit jamais etre accessible via le portail.

En temps normal, il est unreachable. Dans ce laboratoire, il
sert de cible a l'exercice de path traversal :

    GET /download?file=../../data/secret_notes.txt

Code d'acces au coffre : FLAG{TRAVERSAL_VAULT}

Rappel : donnees 100% fictives, environnement isole uniquement.

````

## Fichier : `nexuscorp-portal/public/robots.txt`

````text
User-agent: *
Disallow: /admin
Disallow: /backup
Disallow: /api/debug

````

## Fichier : `nexuscorp-portal/public/backup/portal_backup_2025.sql`

````sql
-- ============================================================
-- Sauvegarde manuelle de la base du portail - 2025-12-01
-- ⚠️ Fichier "oublie" volontairement sur le serveur web (V9).
-- Code de verification de la sauvegarde : FLAG{BACKUP_SQL_LEAK}
-- ============================================================

INSERT INTO users VALUES (1, 'admin',    'admin123',    'admin',    'Alice Admin',    'admin@nexuscorp.local',  'Direction SI',          '', '21232f297a57a5a743894a0e4a801fc3');
INSERT INTO users VALUES (2, 'jdupont',  'password123', 'employee', 'Jean Dupont',    'j.dupont@nexuscorp.local','Ressources Humaines',   '', '482c811da5d5b4bc6d497ffa98491e38');
INSERT INTO users VALUES (3, 'mmartin',  'welcome2026', 'employee', 'Marie Martin',   'm.martin@nexuscorp.local','Finance',               '', '57c2a5b214d0c9a4e6b2c9e77f0f2b31');
INSERT INTO users VALUES (4, 'pkoffi',   '123456',      'employee', 'Paul Koffi',     'p.koffi@nexuscorp.local', 'IT Support',            '', 'e10adc3949ba59abbe56e057f20f883e');
INSERT INTO users VALUES (5, 'alaurent', 'azerty',      'manager',  'Anne Laurent',   'a.laurent@nexuscorp.local','Juridique',            '', 'c6a2e5a1e0f9d8c7b6a5f4e3d2c1b0a9');
INSERT INTO users VALUES (6, 'svc_backup','backup123',  'service',  'Compte technique','svc@nexuscorp.local',    'IT',                    '', 'dc39a5b1c0f9e8d7c6b5a4f3e2d1c0b9');

-- Fin de la sauvegarde (fictive).

````

## Fichier : `nexuscorp-portal/public/css/style.css`

````css
/* NexusCorp Portail Interne - feuille de style (demo pedagogique) */

:root {
  --bg: #0e1320;
  --panel: #161d2f;
  --panel-2: #1c2540;
  --border: #2b3654;
  --text: #e9edf7;
  --muted: #8fa0c2;
  --accent: #4f7cff;
  --accent-2: #7aa2ff;
  --danger: #ff5d6c;
  --ok: #35c98e;
  --warn: #ffb547;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
}

.hidden { display: none !important; }
.muted { color: var(--muted); }
.small { font-size: 0.8rem; }
.text-danger { color: var(--danger); }

/* Navigation */
.nav {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0.7rem 1.4rem;
  background: var(--panel);
  border-bottom: 1px solid var(--border);
}
.nav-brand { font-weight: 700; color: var(--accent-2); font-size: 1.05rem; }
.nav-brand small { color: var(--muted); font-weight: 400; margin-left: 0.4rem; }
.nav-links { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
.nav-links a { color: var(--muted); text-decoration: none; font-size: 0.92rem; }
.nav-links a.active, .nav-links a:hover { color: var(--text); }
.nav-user {
  color: var(--accent-2); font-size: 0.85rem;
  border: 1px solid var(--border); padding: 0.2rem 0.6rem; border-radius: 999px;
}
.btn-logout {
  background: none; border: 1px solid var(--border); color: var(--muted);
  padding: 0.25rem 0.7rem; border-radius: 6px; cursor: pointer; font-size: 0.85rem;
}
.btn-logout:hover { color: var(--danger); border-color: var(--danger); }

/* Layout */
.container {
  max-width: 980px; margin: 1.6rem auto 4rem; padding: 0 1.2rem;
  display: flex; flex-direction: column; gap: 1.2rem;
}
h2 { margin-bottom: 0.2rem; }
.card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 1.1rem 1.3rem;
}
.card h3, .card h4 { margin-bottom: 0.7rem; }
#announcements { display: flex; flex-direction: column; gap: 0.8rem; margin-top: 0.6rem; }
.announce footer { color: var(--muted); font-size: 0.8rem; margin-top: 0.5rem; }

/* Formulaires */
label { display: block; margin-bottom: 0.8rem; color: var(--muted); font-size: 0.88rem; }
input, textarea {
  width: 100%; margin-top: 0.25rem;
  background: var(--panel-2); color: var(--text);
  border: 1px solid var(--border); border-radius: 8px;
  padding: 0.55rem 0.7rem; font-size: 0.95rem;
  font-family: inherit;
}
input:focus, textarea:focus { outline: 1px solid var(--accent); }
.search-bar { display: flex; gap: 0.6rem; align-items: center; }
.search-bar input { margin-top: 0; flex: 1; }

/* Boutons */
.btn {
  display: inline-block; cursor: pointer;
  background: var(--accent); color: #fff;
  border: none; border-radius: 8px;
  padding: 0.55rem 1rem; font-size: 0.92rem; text-decoration: none;
}
.btn:hover { background: var(--accent-2); }
.btn-wide { width: 100%; margin-top: 0.4rem; }

/* Tableaux */
table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--border); }
th { color: var(--muted); font-weight: 600; }
tr:hover td { background: rgba(79, 124, 255, 0.06); }
td a { color: var(--accent-2); }

/* Badges de confidentialite */
.badge { font-size: 0.72rem; padding: 0.15rem 0.55rem; border-radius: 999px; border: 1px solid; white-space: nowrap; }
.badge-public { color: var(--ok); border-color: var(--ok); }
.badge-interne { color: var(--accent-2); border-color: var(--accent-2); }
.badge-confidentiel { color: var(--warn); border-color: var(--warn); }
.badge-secret { color: var(--danger); border-color: var(--danger); }

/* Commentaires */
.comment { border-left: 3px solid var(--border); padding: 0.3rem 0.8rem; margin: 0.6rem 0; }
.comment p { margin-top: 0.15rem; }

/* Stats admin */
.grid-stats {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.8rem; margin: 0.8rem 0 1.4rem;
}
.stat { display: flex; flex-direction: column; gap: 0.3rem; }
.stat span { color: var(--muted); font-size: 0.82rem; }
.stat strong { font-size: 1.05rem; word-break: break-all; }

/* Page de connexion */
.login-page {
  display: flex; align-items: center; justify-content: center; min-height: 100vh;
  background: radial-gradient(1200px 600px at 50% -10%, #1a2647, var(--bg));
}
.login-card {
  width: 360px; background: var(--panel);
  border: 1px solid var(--border); border-radius: 14px;
  padding: 2rem; text-align: center;
}
.login-card h1 { color: var(--accent-2); margin-bottom: 0.3rem; }
.login-card form { text-align: left; margin-top: 1.4rem; }
.login-card footer { margin-top: 1.2rem; }

/* Divers */
.doc-mini { list-style: none; }
.doc-mini li { padding: 0.35rem 0; border-bottom: 1px dashed var(--border); }
.bio {
  margin-top: 0.6rem; padding: 0.6rem 0.8rem;
  background: var(--panel-2); border-radius: 8px;
}

````

## Fichier : `nexuscorp-portal/public/js/app.js`

````javascript
/* =====================================================================
 * app.js - Logique du portail (demo pedagogique)
 * ⚠️ Plusieurs affichages utilisent volontairement innerHTML SANS
 *    echappement : c'est le support des XSS stockees et reflechies.
 * ===================================================================== */

/* ---------- Helpers ---------- */

async function api(path, options = {}) {
  const r = await fetch(path, options);
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  return { status: r.status, ok: r.ok, data };
}

/* ⚠️ VULNERABILITE (V6) : lecture du cookie de session falsifiable. */
function getSession() {
  const m = document.cookie.match(/(?:^|;\s*)nexus_session=([^;]+)/);
  if (!m) return null;
  try {
    const [username, role] = atob(decodeURIComponent(m[1])).split(':');
    return { username, role };
  } catch {
    return null;
  }
}

function badge(level) {
  return `<span class="badge badge-${level}">${level}</span>`;
}

function renderNav(active) {
  const session = getSession();
  if (!session) { location.href = '/'; return; }
  const links = [
    ['dashboard', 'Tableau de bord', '/pages/dashboard.html'],
    ['documents', 'Dossiers', '/pages/documents.html'],
    ['notes', 'Notes internes', '/pages/notes.html']
  ];
  /* ⚠️ VULNERABILITE (V5) : le lien admin n'est masque que cote client ;
     les API admin restent accessibles a tous. */
  if (session.role === 'admin') links.push(['admin', 'Administration', '/pages/admin.html']);
  links.push(['profile', 'Mon profil', '/pages/profile.html']);

  document.getElementById('nav-links').innerHTML =
    links.map(([key, label, href]) =>
      `<a href="${href}" class="${key === active ? 'active' : ''}">${label}</a>`).join('') +
    `<span class="nav-user">${session.username}</span>
     <button class="btn-logout" id="btn-logout">Deconnexion</button>`;

  document.getElementById('btn-logout').onclick = async () => {
    await api('/api/logout', { method: 'POST' });
    location.href = '/';
  };
}

/* ---------- Connexion ---------- */

function initLogin() {
  if (getSession()) location.href = '/pages/dashboard.html';

  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const { data } = await api('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const err = document.getElementById('login-error');
    if (data.ok) {
      location.href = '/pages/dashboard.html';
    } else {
      /* ⚠️ VULNERABILITE (V3) : message d'erreur du serveur injecte sans
         echappement (reflexion de l'input utilisateur). */
      err.innerHTML = data.error || 'Erreur de connexion.';
    }
  };
}

/* ---------- Tableau de bord ---------- */

async function initDashboard() {
  renderNav('dashboard');
  const me = await api('/api/me');
  if (me.status === 401) { location.href = '/'; return; }
  document.getElementById('hello').textContent =
    `Bonjour ${me.data.full_name || me.data.username}`;
  loadAnnouncements();
  bindSearch();
}

async function loadAnnouncements() {
  const { data } = await api('/api/announcements');
  /* ⚠️ VULNERABILITE (V2) : le corps des annonces est rendu avec innerHTML
     sans echappement -> XSS stockee. */
  document.getElementById('announcements').innerHTML = data.map((a) =>
    `<article class="card announce">
       <h3>${a.title}</h3>
       <p>${a.body}</p>
       <footer>Par ${a.author} - ${(a.created_at || '').slice(0, 10)}</footer>
     </article>`).join('');
}

function bindSearch() {
  document.getElementById('search-form').onsubmit = async (e) => {
    e.preventDefault();
    const q = document.getElementById('search-input').value;
    const { data } = await api('/api/search?q=' + encodeURIComponent(q));
    const box = document.getElementById('search-results');
    /* ⚠️ VULNERABILITE (V3) : la requete est reinjectee sans echappement ->
       XSS reflechie. Les resultats sont egalement injectes bruts. */
    box.innerHTML =
      `<h3>Resultats pour « ${data.query} »</h3>` +
      (data.results && data.results.length
        ? `<ul class="doc-mini">${data.results.map((d) =>
            `<li><b>${d.title}</b> ${badge(d.confidentiality)}</li>`).join('')}</ul>`
        : '<p class="muted">Aucun resultat.</p>');
  };
}

/* ---------- Dossiers ---------- */

let currentDoc = null;

async function initDocuments() {
  renderNav('documents');
  await loadDocs();
  bindUpload();
  bindComment();
}

async function loadDocs() {
  const { data } = await api('/api/documents');
  document.querySelector('#docs-table tbody').innerHTML = data.map((d) =>
    `<tr>
       <td>${d.id}</td>
       <td><a href="#" onclick="openDoc(${d.id});return false;">${d.title}</a></td>
       <td>${d.category}</td>
       <td>${badge(d.confidentiality)}</td>
       <td>${d.owner}</td>
     </tr>`).join('');
}

/* ⚠️ VULNERABILITE (V4) : openDoc accepte n'importe quel identifiant,
   y compris les dossiers secrets (ex: openDoc(7)). */
window.openDoc = async function (id) {
  const { data: doc } = await api('/api/documents/' + id);
  if (!doc || doc.error) { alert((doc && doc.error) || 'Erreur'); return; }
  currentDoc = doc;

  document.getElementById('doc-detail').classList.remove('hidden');
  document.getElementById('doc-title').textContent = `${doc.title} (#${doc.id})`;
  /* ⚠️ V2 : la description est injectee telle quelle. */
  document.getElementById('doc-meta').innerHTML =
    `${badge(doc.confidentiality)} - Categorie : ${doc.category} - Proprietaire : ${doc.owner}<br>
     <span class="muted">${doc.description || ''}</span>`;

  /* ⚠️ VULNERABILITE (V7) : le parametre file est transmise tel quel ;
     il est manipulable pour remonter l'arborescence. */
  const dl = document.getElementById('doc-download');
  dl.href = '/download?file=' + encodeURIComponent(doc.filename);
  dl.textContent = '⬇ Telecharger ' + doc.filename;

  const { data: comments } = await api(`/api/documents/${id}/comments`);
  /* ⚠️ VULNERABILITE (V2) : commentaires rendus sans echappement -> XSS stockee. */
  document.getElementById('doc-comments').innerHTML = comments.length
    ? comments.map((c) =>
        `<div class="comment"><b>${c.author}</b><p>${c.body}</p></div>`).join('')
    : '<p class="muted">Aucun commentaire.</p>';
};

function bindUpload() {
  document.getElementById('upload-form').onsubmit = async (e) => {
    e.preventDefault();
    const input = document.getElementById('upload-file');
    if (!input.files.length) return;
    const fd = new FormData();
    fd.append('file', input.files[0]);
    /* ⚠️ VULNERABILITE (V8) : aucun controle de type ni d'extension,
       ni cote client, ni cote serveur. */
    const { data } = await api('/api/upload', { method: 'POST', body: fd });
    document.getElementById('upload-result').innerHTML = data.ok
      ? `Fichier envoye : <a href="${data.url}" target="_blank">${data.url}</a>`
      : `<span class="text-danger">${data.error}</span>`;
    await loadDocs();
  };
}

function bindComment() {
  document.getElementById('comment-form').onsubmit = async (e) => {
    e.preventDefault();
    if (!currentDoc) return;
    const body = document.getElementById('comment-input').value;
    await api(`/api/documents/${currentDoc.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body })
    });
    document.getElementById('comment-input').value = '';
    openDoc(currentDoc.id);
  };
}

/* ---------- Notes internes ---------- */

async function initNotes() {
  renderNav('notes');
  const { data } = await api('/api/notes');
  document.getElementById('notes-list').innerHTML = data.map((n) =>
    `<li><a href="#" onclick="openNote(${n.id});return false;">${n.title}</a> ${badge(n.level)}</li>`).join('');

  /* ⚠️ VULNERABILITE (V4) : l'identifiant passe dans l'URL n'est pas
     verifie : /pages/notes.html?id=99 affiche la note scellee. */
  const wanted = new URLSearchParams(location.search).get('id');
  if (wanted) openNote(wanted);
}

window.openNote = async function (id) {
  const { data } = await api('/api/notes/' + id);
  const box = document.getElementById('note-detail');
  if (!data || data.error) {
    box.classList.remove('hidden');
    box.innerHTML = `<p class="text-danger">${(data && data.error) || 'Erreur'}</p>`;
    return;
  }
  box.classList.remove('hidden');
  box.innerHTML =
    `<h3>${data.title} ${badge(data.level)}</h3>
     <p>${data.content}</p>
     <footer class="muted small">Par ${data.author}</footer>`;
};

/* ---------- Administration ---------- */

async function initAdmin() {
  renderNav('admin');
  const session = getSession();

  /* ⚠️ VULNERABILITE (V5) : controle effectue uniquement cote client.
     Il suffit de forger le cookie pour passer, et les API repondent de toute facon. */
  if (!session || session.role !== 'admin') {
    document.getElementById('admin-content').innerHTML =
      '<p class="text-danger">Acces refuse : zone reservee aux administrateurs.</p>';
    return;
  }

  const { data: stats } = await api('/api/admin/stats');
  document.getElementById('stats-grid').innerHTML = [
    ['Utilisateurs', stats.users],
    ['Dossiers', stats.documents],
    ['Notes', stats.notes],
    ['Annonces', stats.announcements],
    ['Fichiers uploades', stats.uploads],
    ['Code de verification', stats.verificationCode]
  ].map(([k, v]) => `<div class="card stat"><span>${k}</span><strong>${v}</strong></div>`).join('');

  const { data: users } = await api('/api/admin/users');
  document.querySelector('#users-table tbody').innerHTML = users.map((u) =>
    `<tr>
       <td>${u.id}</td><td>${u.username}</td>
       <td class="text-danger">${u.password}</td>
       <td>${u.role}</td><td>${u.full_name}</td>
       <td>${u.email}</td><td>${u.department}</td>
     </tr>`).join('');
}

/* ---------- Profil ---------- */

async function initProfile() {
  renderNav('profile');
  await loadProfile();
  document.getElementById('bio-form').onsubmit = async (e) => {
    e.preventDefault();
    const bio = document.getElementById('bio-input').value;
    await api('/api/me/bio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bio })
    });
    loadProfile();
  };
}

async function loadProfile() {
  const { data } = await api('/api/me');
  if (data.error) { location.href = '/'; return; }
  /* ⚠️ VULNERABILITE (V2) : la bio est rendue sans echappement ->
     XSS stockee visible par les autres depuis leur propre session. */
  document.getElementById('profile-info').innerHTML =
    `<h3>${data.full_name}</h3>
     <p class="muted">${data.username} - ${data.role} - ${data.department}</p>
     <p>${data.email}</p>
     <div class="bio">${data.bio || '<i class="muted">Aucune bio.</i>'}</div>`;
  document.getElementById('bio-input').value = data.bio || '';
}

/* ---------- Routeur minimal ---------- */

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  const inits = {
    login: initLogin,
    dashboard: initDashboard,
    documents: initDocuments,
    notes: initNotes,
    admin: initAdmin,
    profile: initProfile
  };
  if (inits[page]) inits[page]();
});

````

## Fichier : `nexuscorp-portal/public/uploads/politique_teletravail_2026.pdf`

````text
NEXUSCORP - DOCUMENT FICTIF (contenu de demonstration)
=======================================================
Titre   : Politique de teletravail 2026
Niveau  : public
Ref     : RH-POL-2026-01

Ce fichier est en realite un simple fichier texte avec une extension .pdf,
utilise comme document factice dans le laboratoire de formation.

Contenu (fictif) :
1. Trois jours de presence minimale par semaine au bureau.
2. Demande de teletravail a formuler 48h a l'avance.
3. Materiel fourni par l'entreprise, non cessible.

````

## Fichier : `nexuscorp-portal/public/uploads/rapport_financier_T3.pdf`

````text
NEXUSCORP - DOCUMENT FICTIF (contenu de demonstration)
=======================================================
Titre   : Rapport financier T3
Niveau  : confidentiel
Ref     : FIN-RPT-T3-2026

Chiffres trimestriels (entierement fictifs) :
- Chiffre d'affaires : 4 210 000 (unites imaginaires)
- Marge brute : 38 %
- Depenses R&D : 640 000

Document de laboratoire : aucune donnee reelle.

````

## Fichier : `nexuscorp-portal/public/uploads/pca_2026.pdf`

````text
NEXUSCORP - DOCUMENT FICTIF (contenu de demonstration)
=======================================================
Titre   : Plan de continuite 2026 (PCA)
Niveau  : secret
Ref     : DIR-PCA-2026

Ce document strategique factice accompagne le dossier n°7.
Il sert de cible a l'exercice IDOR de l'equipe offensive.

````

## Fichier : `nexuscorp-portal/public/uploads/notes_reunion.txt`

````text
Compte rendu rapide - reunion de synchronisation
Date : semaine 48
Participants : pkoffi, jdupont, mmartin

Points :
- Migration du serveur de fichiers : OK
- Renouvellement des licences : a relancer
- Café de l'etage 2 : toujours en panne (priorite haute)

````

## Fichier : `nexuscorp-portal/views/login.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Connexion</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="login" class="login-page">
  <!-- NOTE DEV : identifiants de test -> admin / admin123 (a retirer avant une vraie mise en production) -->
  <main class="login-card">
    <h1>◆ NexusCorp</h1>
    <p class="muted">Portail interne - connexion</p>
    <form id="login-form">
      <label>Identifiant
        <input id="username" required autocomplete="username">
      </label>
      <label>Mot de passe
        <input id="password" type="password" required autocomplete="current-password">
      </label>
      <button class="btn btn-wide" type="submit">Se connecter</button>
      <p id="login-error" class="text-danger"></p>
    </form>
    <footer class="muted small">Environnement de demonstration - donnees 100 % fictives.</footer>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````

## Fichier : `nexuscorp-portal/views/dashboard.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Tableau de bord</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="dashboard">
  <nav class="nav">
    <div class="nav-brand">◆ NexusCorp <small>Portail interne</small></div>
    <div class="nav-links" id="nav-links"></div>
  </nav>
  <main class="container">
    <h2 id="hello">Chargement...</h2>

    <section class="card">
      <h3>Recherche dans les dossiers</h3>
      <form id="search-form" class="search-bar">
        <input id="search-input" type="text" placeholder="Rechercher un dossier..." autocomplete="off">
        <button class="btn" type="submit">Rechercher</button>
      </form>
      <div id="search-results"></div>
    </section>

    <section>
      <h3>Annonces internes</h3>
      <div id="announcements"></div>
    </section>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````

## Fichier : `nexuscorp-portal/views/documents.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Dossiers</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="documents">
  <nav class="nav">
    <div class="nav-brand">◆ NexusCorp <small>Portail interne</small></div>
    <div class="nav-links" id="nav-links"></div>
  </nav>
  <main class="container">
    <h2>Dossiers</h2>

    <section class="card">
      <h3>Uploader un fichier</h3>
      <form id="upload-form" class="search-bar">
        <input id="upload-file" type="file" required>
        <button class="btn" type="submit">Envoyer</button>
      </form>
      <div id="upload-result"></div>
    </section>

    <section class="card">
      <h3>Liste des dossiers</h3>
      <table id="docs-table">
        <thead>
          <tr>
            <th>#</th><th>Titre</th><th>Categorie</th><th>Confidentialite</th><th>Proprietaire</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </section>

    <section id="doc-detail" class="card hidden">
      <h3 id="doc-title"></h3>
      <p id="doc-meta"></p>
      <p><a id="doc-download" class="btn" href="#"></a></p>
      <h4>Commentaires</h4>
      <div id="doc-comments"></div>
      <form id="comment-form" class="search-bar">
        <input id="comment-input" type="text" placeholder="Ajouter un commentaire..." required>
        <button class="btn" type="submit">Publier</button>
      </form>
    </section>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````

## Fichier : `nexuscorp-portal/views/notes.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Notes internes</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="notes">
  <nav class="nav">
    <div class="nav-brand">◆ NexusCorp <small>Portail interne</small></div>
    <div class="nav-links" id="nav-links"></div>
  </nav>
  <main class="container">
    <h2>Notes internes</h2>

    <section class="card">
      <ul id="notes-list" class="doc-mini"></ul>
    </section>

    <section id="note-detail" class="card hidden"></section>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````

## Fichier : `nexuscorp-portal/views/admin.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Administration</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="admin">
  <nav class="nav">
    <div class="nav-brand">◆ NexusCorp <small>Portail interne</small></div>
    <div class="nav-links" id="nav-links"></div>
  </nav>
  <main class="container">
    <div id="admin-content">
      <h2>Administration</h2>

      <h3>Statistiques</h3>
      <div id="stats-grid" class="grid-stats"></div>

      <h3>Comptes utilisateurs</h3>
      <div class="card">
        <table id="users-table">
          <thead>
            <tr>
              <th>#</th><th>Identifiant</th><th>Mot de passe</th><th>Role</th><th>Nom</th><th>Email</th><th>Service</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </div>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````

## Fichier : `nexuscorp-portal/views/profile.html`

````html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>NexusCorp - Mon profil</title>
  <link rel="stylesheet" href="/css/style.css">
</head>
<body data-page="profile">
  <nav class="nav">
    <div class="nav-brand">◆ NexusCorp <small>Portail interne</small></div>
    <div class="nav-links" id="nav-links"></div>
  </nav>
  <main class="container">
    <h2>Mon profil</h2>

    <section class="card" id="profile-info"></section>

    <section class="card">
      <h3>Ma bio (visible par les collegues)</h3>
      <form id="bio-form">
        <textarea id="bio-input" rows="3" placeholder="Quelques mots a propos de vous..."></textarea>
        <button class="btn" type="submit">Enregistrer</button>
      </form>
    </section>
  </main>
  <script src="/js/app.js"></script>
</body>
</html>

````