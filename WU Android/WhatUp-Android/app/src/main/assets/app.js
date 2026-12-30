const $app = document.getElementById('app');
const $layers = document.getElementById('layers');

// Construit un élément. Le texte des utilisateurs passe toujours par des nœuds texte (pas de HTML injecté).
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'class') el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}
const ICONS = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M4 12l5 5L20 6',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  edit: 'M11 4H4v16h16v-7M18 3l3 3-9 9H9v-3z',
  group: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3a4 4 0 010 8M18 15c3 1 4 3 4 6',
  palette: 'M12 3a9 9 0 100 18c2 0 1-3 2-4s7 1 7-5c0-5-4-9-9-9zM7.5 11h.01M10 7h.01M15 7h.01',
  plus: 'M12 5v14M5 12h14', send: 'M3 11l18-8-8 18-2-8z', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z',
  pin: 'M9 3h6l-1 6 3 4H7l3-4zM12 13v8'
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS(s.namespaceURI, 'path');
  p.setAttribute('d', ICONS[name]);
  s.append(p);
  return s;
}
const iconButton = (name, label, onclick, extra = '') =>
  h('button', { class: 'icon ' + extra, 'aria-label': label, onclick }, icon(name));

function avatar(url, name, size) {
  return h('span', { class: 'avatar', style: `width:${size}px;height:${size}px;font-size:${size * .38}px` },
    (name || 'W').charAt(0).toUpperCase(),
    url && h('img', { src: url, alt: '', onerror: e => e.target.remove() }));
}
const time = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
const errorBox = () => h('div', { class: 'error', role: 'alert' });
async function attempt(box, work) {
  try { box.textContent = ''; await work(); }
  catch (e) { box.textContent = e.message; }
}

// --- Fenêtres (feuilles) et choix -------------------------------------------
function sheet(title, { action } = {}) {
  const body = h('div', { class: 'body' });
  const shade = h('div', { class: 'shade', onclick: e => e.target === shade && shade.close() },
    h('div', { class: 'sheet', role: 'dialog', 'aria-label': title },
      h('div', { class: 'bar' }, iconButton('close', 'Fermer', () => shade.close()),
        h('div', { class: 'title' }, title), action || h('span', { style: 'width:40px' })),
      body));
  shade.close = () => shade.remove();
  $layers.append(shade);
  return { body, close: shade.close };
}
function choose(title, options) {
  const s = sheet(title);
  s.body.append(h('div', { class: 'group' }, options.map(([label, run, danger]) =>
    h('button', { class: 'item center' + (danger ? ' danger' : ''), onclick: () => { s.close(); run(); } }, label))));
}
function pickImage(done) {
  const input = h('input', { type: 'file', accept: 'image/*', onchange: () => input.files[0] && done(input.files[0]) });
  input.click();
}
async function jpeg(file, max = 2000, quality = .82) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', quality));
}

// --- Connexion ---------------------------------------------------------------
function showLogin(signup = false) {
  const dark = matchMedia('(prefers-color-scheme:dark)').matches;
  const error = errorBox();
  const name = h('input', { placeholder: 'Nom affiché', autocomplete: 'name' });
  const email = h('input', { placeholder: 'Adresse e-mail', type: 'email', autocomplete: 'email', autocapitalize: 'off' });
  const password = h('input', { placeholder: 'Mot de passe', type: 'password' });
  const submit = h('button', { class: 'button', type: 'submit' }, signup ? 'Créer mon compte' : 'Se connecter');
  const form = h('form', {
    onsubmit: async e => {
      e.preventDefault();
      if (!email.value.trim() || !password.value) return;
      submit.disabled = true;
      await attempt(error, async () => {
        if (signup) await api.signUp(email.value.trim(), password.value, name.value || 'WhatUp User');
        else await api.signIn(email.value.trim(), password.value);
        showHome();
      });
      submit.disabled = false;
    }
  },
    h('h3', {}, signup ? 'Créer votre compte' : 'Ravi de vous revoir'),
    h('div', { class: 'muted small' }, signup ? 'Quelques détails et vous pourrez discuter.' : 'Connectez-vous pour retrouver vos conversations.'),
    signup && name, email, password, error, submit,
    h('button', { class: 'link', type: 'button', onclick: () => showLogin(!signup) },
      signup ? 'Vous avez déjà un compte ? ' : 'Nouveau sur WhatUp ? ', h('b', {}, signup ? 'Se connecter' : 'Créer un compte')));
  $app.replaceChildren(h('div', { class: 'login' }, h('div', {},
    h('img', { class: 'logo', src: dark ? 'splash-dark.png' : 'splash.png', alt: '' }),
    h('h2', {}, 'WhatUp!'), h('div', { class: 'muted' }, 'Reste proche de ceux qui comptent.'),
    form, h('div', { class: 'muted small' }, 'Vos conversations, simplement.'))));
}

// --- Liste des discussions ---------------------------------------------------
let conversations = [];
let current = null; // discussion ouverte : { id, refresh(), header() }
let ui = null;

const pinned = () => JSON.parse(localStorage.getItem('whatup.pinned') || '[]');
function togglePin(id) {
  const p = pinned();
  localStorage.setItem('whatup.pinned', JSON.stringify(p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  renderList();
}

function showHome() {
  const error = errorBox(), rows = h('div', { class: 'scroll' });
  const detail = h('main', { class: 'detail' });
  const home = h('div', { class: 'home' },
    h('nav', { class: 'list' },
      h('div', { class: 'bar' }, iconButton('user', 'Mon profil', showProfile), h('span', { class: 'grow' }),
        iconButton('edit', 'Nouveau message', showNew, 'primary')),
      h('h1', {}, 'WhatUp!'), error, rows),
    detail);
  ui = { home, detail, rows, error };
  $app.replaceChildren(home);
  closeChat();
  rows.append(h('div', { class: 'empty' }, 'Chargement…'));
  api.loadProfile().catch(() => {});
  realtime.connect();
  load();
}

let loadId = 0;
async function load() {
  const id = ++loadId;
  await attempt(ui.error, async () => {
    const list = await api.rpc('get_my_conversations');
    if (id !== loadId || !api.session) return;
    conversations = list;
  });
  if (id === loadId && api.session) renderList();
}

function renderList() {
  const pins = pinned();
  const sorted = [...conversations.filter(c => pins.includes(c.id)), ...conversations.filter(c => !pins.includes(c.id))];
  const unread = sorted.filter(c => c.unread), read = sorted.filter(c => !c.unread);
  ui.rows.replaceChildren(...[
    unread.length && h('div', { class: 'section' }, h('img', { src: 'suggested.png', alt: '' }), 'Suggérés'),
    ...unread.map(row),
    read.length && h('div', { class: 'section' }, 'Messages'),
    ...read.map(row),
    !sorted.length && h('div', { class: 'empty' }, h('b', {}, 'Aucune conversation'), h('br'), 'Commence une conversation avec un contact.')
  ].filter(Boolean));
  if (current) current.header();
}

function row(c) {
  let timer, long = false;
  const cancel = () => clearTimeout(timer);
  const menu = () => {
    long = true; cancel();
    const pin = [pinned().includes(c.id) ? 'Désépingler' : 'Épingler', () => togglePin(c.id)];
    choose(c.title, [pin, ['Supprimer', () => confirmDelete(c), true]]);
  };
  return h('button', {
    class: 'row' + (current?.id === c.id ? ' selected' : ''),
    onpointerdown: () => { long = false; timer = setTimeout(menu, 500); },
    onpointerup: cancel, onpointerleave: cancel, onpointercancel: cancel,
    oncontextmenu: e => { e.preventDefault(); if (!long) menu(); },
    onclick: () => { if (!long) openChat(c.id); }
  },
    avatar(c.avatar_url, c.avatar || c.title, 54),
    h('div', { class: 'grow' },
      h('div', { class: 'line' }, h('b', { class: 'clip' }, c.title), h('span', { class: 'muted small' }, time(c.last_message_at))),
      h('div', { class: 'line' }, h('span', { class: 'clip small' + (c.unread ? '' : ' muted') }, c.last_message || 'Nouvelle conversation'),
        c.unread && h('span', { class: 'dot' }))),
    pins_(c.id));
}
const pins_ = id => pinned().includes(id) ? h('span', { class: 'pin' }, icon('pin')) : null;

function confirmDelete(c) {
  const run = fn => () => attempt(ui.error, async () => {
    await fn();
    if (current?.id === c.id) closeChat();
    await load();
  });
  const id = { p_conversation_id: c.id };
  const options = c.is_group
    ? [['Quitter le groupe', run(() => api.rpc('remove_group_member', { ...id, p_user_id: api.uid })), true],
       c.is_admin && ['Supprimer pour tous', run(() => api.rpc('delete_group', id)), true]]
    : [['Supprimer (pour toi seulement)', run(() => api.rpc('delete_conversation', id)), true]];
  choose(c.is_group ? 'Supprimer ce groupe ?' : 'Supprimer cette discussion ?', [...options.filter(Boolean), ['Annuler', () => {}]]);
}

// --- Discussion ----------------------------------------------------------------
const WALLPAPERS = [['', 'Défaut', ''], ['blue', 'Ciel', '#32ade659,#007aff40'], ['pink', 'Aurore', '#ff2d554d,#ff950040'],
  ['green', 'Menthe', '#00c7be59,#34c75933'], ['purple', 'Lavande', '#af52de4d,#5856d640']];
function paintWallpaper(el, id) {
  const value = localStorage.getItem('whatup.wallpaper.' + id) || '';
  const preset = WALLPAPERS.find(w => w[0] === value);
  el.style.backgroundImage = value.startsWith('data:')
    ? `linear-gradient(color-mix(in srgb,var(--chat) 20%,transparent),color-mix(in srgb,var(--chat) 20%,transparent)),url("${value}")`
    : preset?.[2] ? `linear-gradient(${preset[2]})` : '';
}

function closeChat() {
  current = null;
  ui.home.classList.remove('open');
  ui.detail.replaceChildren(h('div', { class: 'empty' }, h('b', {}, 'WhatUp!'), h('br'), 'Sélectionne une conversation.'));
}

function openChat(id) {
  const c = () => conversations.find(x => x.id === id);
  if (!c()) return;
  const error = errorBox();
  const list = h('div', { class: 'messages' });
  const title = h('div', { class: 'title' });
  const groupButton = iconButton('group', 'Infos du groupe', () => showGroup(c()));
  const input = h('textarea', { rows: 1, placeholder: 'Message…', 'aria-label': 'Message' });
  const send = h('button', { class: 'send', 'aria-label': 'Envoyer', disabled: true }, icon('send'));
  let sending = false, seen = null, requestId = 0;
  const resize = () => {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
    send.disabled = sending || !input.value.trim();
  };
  const bottom = () => { list.scrollTop = list.scrollHeight; };

  const chat = {
    id,
    header() { title.textContent = c()?.title || ''; groupButton.hidden = !c()?.is_group; },
    async refresh() {
      const n = ++requestId;
      await attempt(error, async () => {
        const messages = await api.rpc('get_messages', { p_conversation_id: id });
        if (n !== requestId || current !== chat) return;
        const key = messages.map(m => m.id).join();
        if (key !== seen) {
          const stick = seen === null || list.scrollHeight - list.scrollTop - list.clientHeight < 120
            || messages.at(-1)?.is_mine;
          seen = key;
          list.replaceChildren(...messages.map(m => bubble(m, () => stick && bottom())));
          if (stick) bottom();
        }
        if (!document.hidden) { await api.rpc('mark_read', { p_conversation_id: id }).then(load, () => {}); }
      });
    }
  };

  async function sendText() {
    const value = input.value.trim();
    if (!value || sending) return;
    sending = true; input.value = ''; resize();
    try { await api.message(id, value); await chat.refresh(); }
    catch (e) { error.textContent = e.message; if (!input.value) input.value = value; }
    sending = false; resize();
  }
  const sendPhoto = () => pickImage(file => attempt(error, async () => {
    error.textContent = 'Envoi de la photo…';
    const url = await api.upload(`messages/${id}/${crypto.randomUUID()}.jpg`, await jpeg(file), true);
    await api.message(id, '📷 Photo', 'image', url);
    error.textContent = '';
    await chat.refresh();
  }));
  input.oninput = resize;
  send.onpointerdown = e => e.preventDefault(); // le clavier reste ouvert
  send.onclick = sendText;

  current = chat;
  ui.home.classList.add('open');
  ui.detail.replaceChildren(
    h('div', { class: 'bar' }, iconButton('back', 'Retour', () => { closeChat(); renderList(); }, 'back'), title, groupButton,
      iconButton('palette', "Fond d'écran", () => showWallpapers(id, () => paintWallpaper(list, id)))),
    error, list,
    h('div', { class: 'composer' },
      iconButton('plus', 'Ajouter', () => choose('Envoyer', [
        ['Photo', sendPhoto],
        ['Localisation', () => showLocation(async (lat, lon) => {
          await attempt(error, async () => { await api.message(id, '📍 Position partagée', 'location', null, lat, lon); await chat.refresh(); });
        })],
        ['Appel', () => choose('Les appels ne sont pas encore disponibles', [['OK', () => {}]])]
      ])),
      input, send));
  paintWallpaper(list, id);
  renderList();
  chat.refresh();
}

function bubble(m, loaded) {
  let content;
  if (m.kind === 'image' && m.attachment_url) content = h('img', { class: 'photo', src: m.attachment_url, alt: 'Photo', onload: loaded });
  else if (m.kind === 'location' && m.latitude != null && m.longitude != null) {
    const at = `${(+m.latitude).toFixed(5)},${(+m.longitude).toFixed(5)}`;
    content = h('a', { class: 'location', href: `geo:${at}?q=${at}` }, h('b', {}, '📍 Position partagée'), h('br'),
      h('span', { class: 'muted small' }, at.replace(',', ', ')));
  } else content = h('div', { class: 'bubble' }, m.body);
  return h('div', { class: 'msg' + (m.is_mine ? ' mine' : '') },
    !m.is_mine && h('b', { class: 'muted small' }, m.sender_name), content,
    h('span', { class: 'muted small' }, time(m.created_at)));
}

function showWallpapers(id, repaint) {
  const s = sheet("Fond d'écran"), key = 'whatup.wallpaper.' + id, error = errorBox();
  const value = localStorage.getItem(key) || '';
  const set = v => { localStorage.setItem(key, v); repaint(); s.close(); };
  s.body.append(h('div', { class: 'group' },
    WALLPAPERS.map(([v, name, colors]) => h('button', { class: 'item', onclick: () => set(v) },
      h('span', { class: 'swatch', style: colors ? `background:linear-gradient(${colors})` : 'background:var(--chat)' }),
      h('span', { class: 'grow' }, name), value === v && icon('check'))),
    h('button', { class: 'item', onclick: () => pickImage(f => attempt(error, async () => {
      const blob = await jpeg(f, 1400, .8);
      const reader = new FileReader();
      reader.onload = () => { try { set(reader.result); } catch { error.textContent = 'Photo trop lourde.'; } };
      reader.readAsDataURL(blob);
    })) }, 'Choisir une photo')), error);
}

function showLocation(share) {
  const s = sheet('Partager ma position');
  const status = h('p', { class: 'muted', style: 'text-align:center;margin-bottom:16px' });
  const button = h('button', { class: 'button' });
  const locate = () => {
    status.textContent = 'Localisation…';
    button.textContent = 'Réessayer';
    button.onclick = locate;
    navigator.geolocation.getCurrentPosition(p => {
      const { latitude: lat, longitude: lon } = p.coords;
      status.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      button.textContent = 'Partager';
      button.onclick = () => { s.close(); share(lat, lon); };
    }, () => { status.textContent = 'Position indisponible. Vérifie que la localisation est activée et autorisée.'; },
      { enableHighAccuracy: true, timeout: 20000 });
  };
  s.body.append(status, button);
  locate();
}

// --- Nouveau message / membres ----------------------------------------------
function contactPicker({ selected, exclude = [], onPick, error }) {
  const results = h('div', { class: 'group' });
  const query = h('input', { placeholder: 'Rechercher un nom ou @pseudo', autocapitalize: 'off' });
  let timer, requestId = 0, contacts = [];
  const draw = () => results.replaceChildren(...contacts.filter(c => !exclude.includes(c.id)).map(c =>
    h('button', { class: 'item', onclick: () => {
      if (!onPick || onPick(c) === false) { selected.has(c.id) ? selected.delete(c.id) : selected.add(c.id); }
      draw();
      picker.changed();
    } },
      avatar(c.avatar_url, c.display_name, 42),
      h('div', { class: 'grow' }, h('div', {}, c.display_name), h('div', { class: 'muted small' }, '@' + c.username)),
      selected.has(c.id) && icon('check'))));
  const search = () => attempt(error, async () => {
    const n = ++requestId;
    const list = await api.rpc('search_profiles', { p_query: query.value });
    if (n === requestId) { contacts = list; draw(); }
  });
  query.oninput = () => { clearTimeout(timer); timer = setTimeout(search, 300); };
  const picker = { nodes: [h('div', { class: 'group' }, h('div', { class: 'item' }, query)), results], draw, changed: () => {} };
  search();
  return picker;
}

function showNew() {
  const s = sheet('Nouveau message'), error = errorBox(), selected = new Set();
  let group = false, busy = false;
  const name = h('input', { placeholder: 'Nom du groupe' });
  const nameBox = h('div', { class: 'group', hidden: true }, h('div', { class: 'item' }, name));
  const create = h('button', { class: 'button', disabled: true }, 'Créer le groupe');
  create.hidden = true;
  const start = async work => {
    if (busy) return;
    busy = true;
    await attempt(error, async () => {
      const result = await work();
      s.close();
      await load();
      if (result[0]) openChat(result[0].id);
    });
    busy = false;
  };
  const picker = contactPicker({ selected, error, onPick: c => {
    if (group) return false;
    start(() => api.rpc('get_or_create_direct_conversation', { p_other_user_id: c.id }));
  } });
  const check = () => { create.disabled = !name.value.trim() || !selected.size; };
  picker.changed = name.oninput = check;
  create.onclick = () => start(() => api.rpc('create_group_conversation', { p_name: name.value.trim(), p_member_ids: [...selected] }));
  const tabs = ['Privé', 'Groupe'].map((label, i) => h('button', { onclick: () => {
    group = !!i;
    tabs.forEach((t, j) => t.classList.toggle('on', i === j));
    nameBox.hidden = create.hidden = !group;
    selected.clear(); picker.draw(); check();
  } }, label));
  tabs[0].className = 'on';
  s.body.append(h('div', { class: 'segment' }, tabs), nameBox, ...picker.nodes, create, error);
}

// --- Profil ------------------------------------------------------------------
function showProfile() {
  const error = errorBox();
  const name = h('input', { placeholder: 'Ton nom' });
  const username = h('input', { placeholder: 'pseudo', autocapitalize: 'off', spellcheck: 'false' });
  const save = iconButton('check', 'Enregistrer', () => attempt(error, async () => {
    await api.patchProfile({ display_name: name.value, username: username.value });
    s.close(); load();
  }), 'primary');
  const s = sheet('Profil', { action: save });
  const head = h('div', { class: 'profile' });
  const check = () => { save.disabled = !api.profile || (name.value === api.profile.display_name && username.value === api.profile.username); };
  name.oninput = check;
  username.oninput = () => { username.value = username.value.toLowerCase(); check(); };
  const draw = () => head.replaceChildren(
    h('button', { class: 'camera', 'aria-label': 'Changer la photo', onclick: () => pickImage(f => attempt(error, async () => {
      error.textContent = 'Envoi de la photo…';
      const url = await api.upload(`avatars/${api.uid}.jpg`, await jpeg(f, 800, .84), true);
      await api.patchProfile({ avatar_url: url + '?v=' + Date.now() });
      error.textContent = '';
      draw();
    })) }, avatar(api.profile?.avatar_url, api.profile?.display_name, 108), h('span', {}, icon('camera'))),
    h('h3', {}, api.profile?.display_name || ''), h('div', { class: 'muted small' }, '@' + (api.profile?.username || '')));
  const fill = () => { name.value = api.profile?.display_name || ''; username.value = api.profile?.username || ''; draw(); check(); };
  s.body.append(head,
    h('div', { class: 'group' }, h('label', { class: 'item' }, 'Nom', name), h('label', { class: 'item' }, 'Pseudo', username)),
    error,
    h('div', { class: 'group' }, h('button', { class: 'item center danger', onclick: signOut }, 'Se déconnecter')));
  fill();
  api.loadProfile().then(fill, e => { error.textContent = e.message; });
}

function signOut() {
  realtime.disconnect();
  api.signOut();
  conversations = []; current = null;
  $layers.replaceChildren();
  showLogin();
}

// --- Infos du groupe ---------------------------------------------------------
function showGroup(c) {
  const s = sheet('Infos du groupe'), error = errorBox(), id = { p_conversation_id: c.id };
  let members = [], avatarURL = c.avatar_url, savedName = c.title;
  const head = h('div', { class: 'profile' }), list = h('div', { class: 'group' });
  const name = h('input', { value: c.title, placeholder: 'Nom du groupe' });
  const rename = h('button', { class: 'item', hidden: true }, 'Enregistrer le nom');
  name.oninput = () => { rename.hidden = !name.value.trim() || name.value.trim() === savedName; };
  rename.onclick = () => attempt(error, async () => {
    await api.rpc('update_group', { ...id, p_name: name.value.trim() });
    savedName = name.value.trim(); rename.hidden = true; await load();
  });
  const drawHead = () => head.replaceChildren(h('button', { class: 'camera', 'aria-label': 'Changer la photo du groupe',
    onclick: () => pickImage(f => attempt(error, async () => {
      error.textContent = 'Envoi de la photo…';
      const url = await api.upload(`groups/${c.id}/${crypto.randomUUID()}.jpg`, await jpeg(f, 800, .8));
      await api.rpc('update_group', { ...id, p_avatar_url: url });
      avatarURL = url; error.textContent = ''; drawHead(); await load();
    })) }, avatar(avatarURL, savedName, 108), h('span', {}, icon('camera'))));
  const leave = fn => () => attempt(error, async () => { await fn(); s.close(); closeChat(); await load(); });
  const refresh = () => attempt(error, async () => {
    members = await api.rpc('group_members', id);
    list.replaceChildren(
      h('button', { class: 'item', onclick: addMembers }, icon('plus'), 'Ajouter des membres'),
      ...members.map(m => h('div', { class: 'item' }, avatar(m.avatar_url, m.display_name, 40),
        h('div', { class: 'grow' }, h('div', {}, m.display_name + (m.id === api.uid ? ' (toi)' : '')), h('div', { class: 'muted small' }, '@' + m.username)),
        m.is_admin && h('span', { class: 'muted small' }, 'Admin'),
        c.is_admin && m.id !== api.uid && h('button', { class: 'danger small', onclick: () =>
          choose(`Retirer ${m.display_name} ?`, [['Retirer', () => attempt(error, async () => {
            await api.rpc('remove_group_member', { ...id, p_user_id: m.id }); await refresh(); await load();
          }), true], ['Annuler', () => {}]]) }, 'Retirer'))));
  });
  function addMembers() {
    const selected = new Set(), box = errorBox();
    const ok = iconButton('check', 'Ajouter', () => selected.size && attempt(box, async () => {
      await api.rpc('add_group_members', { ...id, p_member_ids: [...selected] });
      a.close(); await refresh(); await load();
    }), 'primary');
    const a = sheet('Ajouter', { action: ok });
    a.body.append(...contactPicker({ selected, exclude: members.map(m => m.id), error: box }).nodes, box);
  }
  s.body.append(head, h('div', { class: 'group' }, h('div', { class: 'item' }, name), rename), error, list,
    h('div', { class: 'group' },
      h('button', { class: 'item danger', onclick: () => choose('Quitter ce groupe ?', [
        ['Quitter', leave(() => api.rpc('remove_group_member', { ...id, p_user_id: api.uid })), true], ['Annuler', () => {}]]) }, 'Quitter le groupe'),
      c.is_admin && h('button', { class: 'item danger', onclick: () => choose('Supprimer le groupe et ses messages pour tous ?', [
        ['Supprimer pour tous', leave(() => api.rpc('delete_group', id)), true], ['Annuler', () => {}]]) }, 'Supprimer le groupe')));
  drawHead();
  refresh();
}

// --- Démarrage et liens avec Android -----------------------------------------
async function refreshAll() {
  if (!api.session) return;
  await load();
  await current?.refresh();
}
realtime.onReconnect = refreshAll;
realtime.onMessage = async record => {
  await refreshAll();
  // Jamais de notification pour mes propres messages, ni pour la discussion affichée.
  if (!record || record.sender_id?.toLowerCase() === api.uid?.toLowerCase()) return;
  if (!document.hidden && current?.id === record.conversation_id) return;
  const title = conversations.find(c => c.id === record.conversation_id)?.title || 'WhatUp!';
  window.Android?.notify(record.conversation_id || '', title, record.body || 'Nouveau message');
};
window.appResumed = async () => {
  if (!api.session) return;
  await api.refreshIfNeeded().catch(() => {});
  realtime.connect();
  await refreshAll();
};
window.appBack = () => {
  if ($layers.lastChild) { $layers.lastChild.remove(); return true; }
  if (current) { closeChat(); renderList(); return true; }
  return false;
};

if (api.session) showHome(); else showLogin();
