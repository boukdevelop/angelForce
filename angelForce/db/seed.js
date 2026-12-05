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

