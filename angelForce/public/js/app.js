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

