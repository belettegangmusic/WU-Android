// Même base Supabase que la version iPhone. Ne jamais mettre la clé service_role ici.
const URL_ = 'https://nmysgotswpokpuveflzv.supabase.co';
const KEY = 'sb_publishable_2Zq2JzlGqyXD13WlTM_UVQ_fAyT5oXK';
const SESSION = 'whatup.supabase.session';

const api = {
  session: JSON.parse(localStorage.getItem(SESSION) || 'null'),
  profile: null,
  refreshing: null,
  get uid() { return this.session?.user?.id; },

  save(s) {
    this.session = s;
    if (s) localStorage.setItem(SESSION, JSON.stringify(s));
    else localStorage.removeItem(SESSION);
  },
  signOut() { this.save(null); this.profile = null; },

  expiresSoon() {
    try {
      const p = this.session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return Date.now() / 1000 > JSON.parse(atob(p)).exp - 60;
    } catch { return false; }
  },

  async refreshIfNeeded() {
    const refresh = this.session?.refresh_token;
    if (!refresh || !this.expiresSoon()) return;
    if (!this.refreshing) {
      this.refreshing = this.request('/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: refresh }, false)
        // Ne pas reconnecter un utilisateur qui s'est déconnecté entre-temps.
        .then(s => { if (this.session?.refresh_token === refresh) this.save(s); })
        .finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  },

  async send(path, method, headers, body) {
    let res;
    try { res = await fetch(URL_ + path, { method, headers: { apikey: KEY, ...headers }, body }); }
    catch { throw new Error('Connexion impossible. Vérifie ta connexion internet.'); }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (!res.ok) {
      const m = json?.message || json?.msg || json?.error_description || text || 'Erreur serveur.';
      throw new Error(m.includes('profiles_username') ? 'Ce pseudo est déjà pris.' : m);
    }
    return json;
  },

  async request(path, method = 'GET', body, authenticated = true) {
    if (authenticated) await this.refreshIfNeeded();
    const headers = { 'Content-Type': 'application/json' };
    if (authenticated && this.session) headers.Authorization = 'Bearer ' + this.session.access_token;
    return this.send(path, method, headers, body ? JSON.stringify(body) : undefined);
  },

  rpc(name, body = {}) { return this.request('/rest/v1/rpc/' + name, 'POST', body); },

  async signIn(email, password) {
    this.save(await this.request('/auth/v1/token?grant_type=password', 'POST', { email, password }, false));
    await this.loadProfile().catch(() => {});
  },
  async signUp(email, password, name) {
    const s = await this.request('/auth/v1/signup', 'POST', { email, password, data: { display_name: name } }, false);
    if (!s?.access_token) throw new Error('Compte créé. Confirme ton e-mail, puis connecte-toi.');
    this.save(s);
    await this.loadProfile().catch(() => {});
  },

  async loadProfile() {
    const rows = await this.request(`/rest/v1/profiles?id=eq.${this.uid}&select=id,display_name,username,avatar_url`);
    this.profile = rows[0] || null;
  },
  async patchProfile(values) {
    await this.request('/rest/v1/profiles?id=eq.' + this.uid, 'PATCH', values);
    await this.loadProfile();
  },

  // Envoie une image et renvoie son adresse publique.
  async upload(path, blob, upsert) {
    await this.refreshIfNeeded();
    const headers = { Authorization: 'Bearer ' + this.session.access_token, 'Content-Type': 'image/jpeg' };
    if (upsert) headers['x-upsert'] = 'true';
    await this.send('/storage/v1/object/whatup-media/' + path, 'POST', headers, blob);
    return `${URL_}/storage/v1/object/public/whatup-media/${path}`;
  },

  message(conversation, body, kind = 'text', url = null, lat = null, lon = null) {
    return this.rpc('send_message', {
      p_conversation_id: conversation, p_body: body, p_kind: kind,
      p_attachment_url: url, p_latitude: lat, p_longitude: lon
    });
  }
};

// Temps réel (protocole Phoenix de Supabase Realtime).
const realtime = {
  socket: null, timer: null, token: null, onMessage: () => {}, onReconnect: () => {},

  connect() {
    this.disconnect();
    if (!api.session) return;
    this.token = api.session.access_token;
    const ws = new WebSocket(`${URL_.replace('https', 'wss')}/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`);
    this.socket = ws;
    ws.onopen = () => ws.send(JSON.stringify({
      topic: 'realtime:public:messages', event: 'phx_join', ref: '1',
      payload: {
        config: {
          broadcast: { ack: false, self: false }, presence: { key: '' }, private: false,
          postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'messages' }]
        },
        access_token: this.token
      }
    }));
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'postgres_changes') this.onMessage(m.payload?.data?.record);
    };
    // Sans heartbeat, le serveur coupe la connexion au bout d'environ une minute.
    this.timer = setInterval(async () => {
      await api.refreshIfNeeded().catch(() => {});
      if (!api.session) return this.disconnect();
      if (this.socket?.readyState > 1 || this.token !== api.session.access_token) {
        this.connect();
        this.onReconnect();
      } else if (this.socket?.readyState === 1) {
        this.socket.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: 'hb' }));
      }
    }, 25000);
  },

  disconnect() {
    clearInterval(this.timer);
    this.socket?.close();
    this.socket = null;
  }
};
