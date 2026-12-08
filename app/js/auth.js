/* Login and encrypted storage.
   The password never leaves the device and is never stored. It is turned into an encryption key
   (PBKDF2, 310,000 rounds, SHA-256) that locks all business data with AES-256-GCM.
   Without the password the saved data cannot be read, so a forgotten password cannot be recovered.
   Globals: VAULT (storage), AUTH (screens). */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const VAULT_KEY = 'business-command-centre:vault:v2';
  const LEGACY_KEY = 'business-command-centre:v1';
  const ATTEMPTS_KEY = 'business-command-centre:attempts';
  const ITERATIONS = 310000;
  const enc = new TextEncoder(), dec = new TextDecoder();

  const ls = () => { try { return G.localStorage || null; } catch (e) { return null; } };
  const read = (k) => { try { const s = ls(); return s ? s.getItem(k) : null; } catch (e) { return null; } };
  const write = (k, v) => { const s = ls(); if (!s) throw new Error('This browser is blocking storage, so the app cannot save.'); s.setItem(k, v); };
  const del = (k) => { try { const s = ls(); if (s) s.removeItem(k); } catch (e) { /* ignore */ } };

  function b64(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function deriveKey(password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(key, iv, ct) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
    return JSON.parse(dec.decode(pt));
  }

  let session = null;   // { key, salt, user } while unlocked
  let writing = Promise.resolve();
  let pending = 0;

  const VAULT = {
    supported() { return !!(G.crypto && G.crypto.subtle); },
    exists() { return !!read(VAULT_KEY); },
    meta() { try { const v = JSON.parse(read(VAULT_KEY)); return { user: v.user, created: v.created }; } catch (e) { return null; } },
    legacyData() { try { const raw = read(LEGACY_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
    isUnlocked() { return !!session; },
    user() { return session ? session.user : null; },
    pendingWrites() { return pending; },

    async create(user, password, data) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(password, salt, ITERATIONS);
      session = { key, salt, user: { name: user.name, email: String(user.email).trim().toLowerCase() } };
      await VAULT.write(data, true);
      del(LEGACY_KEY); // the unencrypted copy from version 1 is no longer needed
      del(ATTEMPTS_KEY);
      return data;
    },

    async unlock(email, password) {
      const wait = VAULT.lockoutSeconds();
      if (wait > 0) throw new Error('Too many attempts. Try again in ' + wait + ' seconds.');
      const v = JSON.parse(read(VAULT_KEY));
      const fail = () => {
        const a = JSON.parse(read(ATTEMPTS_KEY) || '{"n":0}');
        a.n += 1; if (a.n >= 5) { a.until = Date.now() + 30000 * Math.pow(2, Math.min(4, a.n - 5)); }
        write(ATTEMPTS_KEY, JSON.stringify(a));
        return new Error('That email or password is not right.');
      };
      if (String(email).trim().toLowerCase() !== v.user.email) throw fail();
      const salt = unb64(v.salt);
      const key = await deriveKey(password, salt, v.iter || ITERATIONS);
      let data;
      try { data = await open(key, v.iv, v.ct); } catch (e) { throw fail(); }
      del(ATTEMPTS_KEY);
      session = { key, salt, user: v.user };
      return data;
    },

    lockoutSeconds() {
      try { const a = JSON.parse(read(ATTEMPTS_KEY) || '{}'); return a.until ? Math.max(0, Math.ceil((a.until - Date.now()) / 1000)) : 0; } catch (e) { return 0; }
    },

    /** Encrypt and save. Writes are queued so they land in order. */
    write(data) {
      if (!session) return Promise.reject(new Error('Locked'));
      const s = session; pending++;
      const job = writing.catch(() => {}).then(async () => {
        const box = await seal(s.key, data);
        write(VAULT_KEY, JSON.stringify({ v: 2, user: s.user, created: (VAULT.meta() || {}).created || new Date().toISOString(), salt: b64(s.salt), iter: ITERATIONS, iv: box.iv, ct: box.ct }));
      }).finally(() => { pending--; });
      writing = job;
      return job;
    },

    async changePassword(current, next, data) {
      const v = JSON.parse(read(VAULT_KEY));
      const key = await deriveKey(current, unb64(v.salt), v.iter || ITERATIONS);
      try { await open(key, v.iv, v.ct); } catch (e) { throw new Error('Your current password is not right.'); }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      session = { key: await deriveKey(next, salt, ITERATIONS), salt, user: session.user };
      await VAULT.write(data, true);
    },

    async updateUser(user, data) { session.user = Object.assign({}, session.user, user); await VAULT.write(data, true); },
    lock() { session = null; },
    erase() { session = null; del(VAULT_KEY); del(LEGACY_KEY); del(ATTEMPTS_KEY); }
  };

  /* ---------------- Screens ---------------- */
  const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let hooks = {};
  let idleTimer = null, lastActive = Date.now();

  function shell(inner) {
    const el = document.getElementById('auth');
    el.innerHTML = '<div class="auth-card"><div class="brand auth-brand"><div class="brand-mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E1A2B" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg></div><div><div class="brand-name">Command Centre</div><div class="brand-sub">Business OS</div></div></div>' + inner + '</div>';
    el.hidden = false;
    document.getElementById('app-root').hidden = true;
    const f = el.querySelector('input'); if (f) f.focus();
    return el;
  }
  const msg = (el, text) => { const m = el.querySelector('.form-error'); m.textContent = text; m.hidden = !text; };
  const busy = (el, on, label) => { const b = el.querySelector('button[type=submit]'); b.disabled = on; if (label) b.textContent = on ? 'Please wait…' : label; };

  function showSetup() {
    const legacy = VAULT.legacyData();
    const el = shell('<h1>Set up your login</h1>' +
      '<p class="sub">Your password locks all of this app\'s data on this device. Nobody, including us, can recover it, so keep it somewhere safe.</p>' +
      (legacy ? '<p class="auth-note">We found data you entered before the login existed. It will be kept and locked with your new password.</p>' : '') +
      '<form id="setup-form" class="auth-form" novalidate>' +
      '<label class="field"><span>Your name</span><input name="name" autocomplete="name" required></label>' +
      '<label class="field"><span>Email (used to sign in)</span><input name="email" type="email" autocomplete="username" required></label>' +
      '<label class="field"><span>Password (at least 10 characters)</span><input name="password" type="password" autocomplete="new-password" minlength="10" required></label>' +
      '<label class="field"><span>Confirm password</span><input name="confirm" type="password" autocomplete="new-password" required></label>' +
      (legacy ? '' : '<label class="check"><input type="checkbox" name="sample" checked> Start with sample data so I can look around</label>') +
      '<p class="form-error" role="alert" hidden></p>' +
      '<button type="submit" class="btn primary wide">Create login</button></form>' +
      (VAULT.supported() ? '' : '<p class="form-error">This browser does not support the encryption the app needs. Use a current version of Chrome, Edge, Safari or Firefox.</p>'));
    el.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target.elements, name = f.name.value.trim(), email = f.email.value.trim(), pw = f.password.value;
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return msg(el, 'Please enter your name and a valid email.');
      if (pw.length < 10) return msg(el, 'Use a password of at least 10 characters.');
      if (pw !== f.confirm.value) return msg(el, 'The two passwords do not match.');
      msg(el, ''); busy(el, true, 'Create login');
      try {
        let data = legacy || (f.sample && f.sample.checked ? SEED.build() : SEED.empty());
        data = STORE.normalise(data);
        if (!legacy && !(f.sample && f.sample.checked)) data.settings.ownerName = name.split(' ')[0];
        await VAULT.create({ name, email }, pw, data);
        unlocked(data, true);
      } catch (err) { msg(el, err.message); busy(el, false, 'Create login'); }
    });
  }

  function showLogin(note) {
    const m = VAULT.meta();
    const el = shell('<h1>Sign in</h1><p class="sub">Welcome back' + (m && m.user && m.user.name ? ', ' + e(m.user.name.split(' ')[0]) : '') + '.</p>' +
      (note ? '<p class="auth-note">' + e(note) + '</p>' : '') +
      '<form id="login-form" class="auth-form" novalidate>' +
      '<label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" value="' + e(m && m.user ? m.user.email : '') + '" required></label>' +
      '<label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>' +
      '<p class="form-error" role="alert" hidden></p>' +
      '<button type="submit" class="btn primary wide">Sign in</button></form>' +
      '<details class="forgot"><summary>Forgotten your password?</summary><p class="sub">Your data is encrypted with your password, so it cannot be recovered without it. You can erase this device\'s copy and start again, then import your latest backup from Settings and data.</p>' +
      '<button type="button" class="btn danger-ghost" id="erase-btn">Erase all data on this device</button></details>');
    if (m && m.user && m.user.email) el.querySelector('[name=password]').focus();
    el.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target.elements;
      msg(el, ''); busy(el, true, 'Sign in');
      try { const data = await VAULT.unlock(f.email.value, f.password.value); unlocked(STORE.normalise(data), false); }
      catch (err) { msg(el, err.message); busy(el, false, 'Sign in'); f.password.select(); }
    });
    el.querySelector('#erase-btn').addEventListener('click', (ev) => {
      const b = ev.target;
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Click again to erase everything permanently'; return; }
      VAULT.erase(); showSetup();
    });
  }

  function unlocked(data, isNew) {
    document.getElementById('auth').hidden = true;
    document.getElementById('auth').innerHTML = '';
    document.getElementById('app-root').hidden = false;
    lastActive = Date.now();
    startIdleWatch();
    if (hooks.onUnlock) hooks.onUnlock(data, isNew);
  }

  function lock(reason) {
    VAULT.lock();
    clearInterval(idleTimer);
    if (hooks.onLock) hooks.onLock();
    showLogin(reason);
  }

  function startIdleWatch() {
    clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      const mins = Number((G.STORE && STORE.get() && STORE.get().settings.autoLockMinutes) || 30);
      if (mins > 0 && Date.now() - lastActive > mins * 60000 && VAULT.pendingWrites() === 0) lock('You were signed out after ' + mins + ' minutes without activity.');
    }, 20000);
  }

  function boot(h) {
    hooks = h || {};
    ['click', 'keydown', 'pointermove', 'scroll', 'touchstart'].forEach((t) => document.addEventListener(t, () => { lastActive = Date.now(); }, { passive: true, capture: true }));
    window.addEventListener('beforeunload', (ev) => { if (VAULT.pendingWrites() > 0) { ev.preventDefault(); ev.returnValue = ''; } });
    if (VAULT.exists()) showLogin(); else showSetup();
  }

  G.VAULT = VAULT;
  G.AUTH = { boot, lock };
})();
