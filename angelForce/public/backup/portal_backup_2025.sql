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

