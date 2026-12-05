/* =====================================================================
 * angelForce - Portail interne d'entreprise (DEMONSTRATION PEDAGOGIQUE)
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

