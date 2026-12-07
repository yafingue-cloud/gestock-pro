/**
 * GeStock Pro — Moteur de Synchronisation Directe (Supabase Cloud & Réseau Local LAN)
 * Modes automatiques :
 *   1. Cloud Supabase (automatique en ligne via ./cloud-config.json ou /api/config, ou configuré dans Paramètres)
 *   2. Serveur Réseau Local LAN (automatique sur server.ps1 — base partagée data/gestock-db.json)
 *   3. Mode Local Hors-Ligne (cache navigateur LocalStorage)
 */
(function (global) {
  'use strict';

  const CLOUD_CFG_KEY = 'gestock_cloud_config_v1';
  const statusListeners = new Set();

  let pollTimer = null;
  let pushTimer = null;
  let isPushing = false;
  let isPulling = false;
  let pendingPushPayload = null;
  let runtimeHostConfig = null;

  const syncStatus = {
    mode: 'local',          // 'supabase' | 'lan' | 'local'
    state: 'idle',          // 'idle' | 'syncing' | 'connected' | 'error' | 'offline'
    version: 0,
    lastSyncAt: null,
    lastUpdatedBy: '',
    lanInfo: null,
    configSource: 'none',   // 'host-config' | 'local-storage' | 'lan-auto' | 'none'
    error: null
  };

  function emitStatus() {
    const snap = getStatus();
    statusListeners.forEach((fn) => {
      try { fn(snap); } catch (e) { console.error('[Sync status listener]', e); }
    });
  }

  function getStatus() {
    return Object.assign({}, syncStatus, {
      lanInfo: syncStatus.lanInfo ? Object.assign({}, syncStatus.lanInfo) : null
    });
  }

  function onStatusChange(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  }

  function getSavedCloudConfig() {
    try {
      const raw = global.localStorage.getItem(CLOUD_CFG_KEY);
      if (!raw) return { enabled: false, url: '', anonKey: '', workspaceId: 'principal' };
      const parsed = JSON.parse(raw);
      return {
        enabled: !!parsed.enabled,
        url: String(parsed.url || '').trim().replace(/\/+$/, ''),
        anonKey: String(parsed.anonKey || '').trim(),
        workspaceId: String(parsed.workspaceId || 'principal').trim() || 'principal'
      };
    } catch {
      return { enabled: false, url: '', anonKey: '', workspaceId: 'principal' };
    }
  }

  function getEffectiveCloudConfig() {
    const saved = getSavedCloudConfig();
    if (saved.enabled && saved.url && saved.anonKey) {
      return Object.assign({}, saved, { source: 'local-storage' });
    }
    if (runtimeHostConfig && runtimeHostConfig.configured && runtimeHostConfig.url && runtimeHostConfig.anonKey) {
      return {
        enabled: true,
        url: String(runtimeHostConfig.url).trim().replace(/\/+$/, ''),
        anonKey: String(runtimeHostConfig.anonKey).trim(),
        workspaceId: String(runtimeHostConfig.workspaceId || 'principal').trim() || 'principal',
        source: 'host-config',
        platform: runtimeHostConfig.platform || 'cloud'
      };
    }
    return Object.assign({}, saved, { source: 'none' });
  }

  function saveCloudConfig(cfg) {
    const clean = {
      enabled: !!cfg.enabled,
      url: String(cfg.url || '').trim().replace(/\/+$/, ''),
      anonKey: String(cfg.anonKey || '').trim(),
      workspaceId: String(cfg.workspaceId || 'principal').trim() || 'principal'
    };
    global.localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(clean));
    return clean;
  }

  function clearCloudConfig() {
    global.localStorage.removeItem(CLOUD_CFG_KEY);
  }

  function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const opts = Object.assign({}, options, controller ? { signal: controller.signal } : {});
    return fetch(url, opts).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  function isHttpOrigin() {
    return global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
  }

  // ── API Supabase PostgREST Directe (public.gestock_state) ─────────────────

  function supabaseHeaders(anonKey, extra = {}) {
    return Object.assign({
      'apikey': anonKey,
      'Authorization': 'Bearer ' + anonKey,
      'Content-Type': 'application/json'
    }, extra);
  }

  async function testSupabaseConnection(cfg) {
    const url = String(cfg.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(cfg.anonKey || '').trim();
    const workspaceId = String(cfg.workspaceId || 'principal').trim() || 'principal';

    if (!url || !url.startsWith('https://')) {
      return { ok: false, error: 'URL Supabase invalide (doit commencer par https://...supabase.co).' };
    }
    if (!anonKey || anonKey.length < 20) {
      return { ok: false, error: 'Clé publique Supabase (anon key) manquante ou invalide.' };
    }

    try {
      const endpoint = `${url}/rest/v1/gestock_state?workspace_id=eq.${encodeURIComponent(workspaceId)}&select=workspace_id,version,updated_at,updated_by`;
      const res = await fetchWithTimeout(endpoint, {
        method: 'GET',
        headers: supabaseHeaders(anonKey)
      }, 7000);

      if (!res.ok) {
        const errText = await res.text();
        if (res.status === 404 || errText.includes('gestock_state') || errText.includes('PGRST205')) {
          return {
            ok: false,
            error: 'Connexion au projet réussie, mais la table "gestock_state" n\'est pas encore créée. Exécutez supabase/schema.sql dans le SQL Editor de Supabase (sans traduction Chrome).'
          };
        }
        if (res.status === 401 || res.status === 403 || errText.includes('42501')) {
          return {
            ok: false,
            error: 'Accès refusé (401/403). Exécutez l\'intégralité de supabase/schema.sql pour appliquer les droits GRANT et politiques RLS.'
          };
        }
        return { ok: false, error: `Erreur Supabase HTTP ${res.status} : ${errText.slice(0, 180)}` };
      }

      const rows = await res.json();
      const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      return {
        ok: true,
        exists: !!row,
        version: row ? Number(row.version || 0) : 0,
        updatedAt: row ? row.updated_at : null,
        updatedBy: row ? row.updated_by : ''
      };
    } catch (err) {
      return { ok: false, error: 'Impossible de joindre Supabase : ' + (err.message || err) };
    }
  }

  async function supabasePull(cfg) {
    const endpoint = `${cfg.url}/rest/v1/gestock_state?workspace_id=eq.${encodeURIComponent(cfg.workspaceId)}&select=workspace_id,state,version,updated_at,updated_by`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: supabaseHeaders(cfg.anonKey)
    }, 12000);
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase pull HTTP ${res.status}: ${txt.slice(0, 120)}`);
    }
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return { exists: false, version: 0, state: null };
    }
    const row = rows[0];
    return {
      exists: true,
      version: Number(row.version || 0),
      updatedAt: row.updated_at || null,
      updatedBy: row.updated_by || '',
      state: row.state || null
    };
  }

  async function supabaseVersion(cfg) {
    const endpoint = `${cfg.url}/rest/v1/gestock_state?workspace_id=eq.${encodeURIComponent(cfg.workspaceId)}&select=version,updated_at,updated_by`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: supabaseHeaders(cfg.anonKey)
    }, 5000);
    if (!res.ok) throw new Error('Supabase version HTTP ' + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return { exists: false, version: 0 };
    return {
      exists: true,
      version: Number(rows[0].version || 0),
      updatedAt: rows[0].updated_at || null,
      updatedBy: rows[0].updated_by || ''
    };
  }

  async function supabasePush(cfg, stateObj, updatedBy) {
    const nextVersion = Math.max((Number(syncStatus.version) || 0) + 1, Date.now());
    const endpoint = `${cfg.url}/rest/v1/gestock_state?on_conflict=workspace_id`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: supabaseHeaders(cfg.anonKey, { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        workspace_id: cfg.workspaceId,
        state: stateObj,
        version: nextVersion,
        updated_at: new Date().toISOString(),
        updated_by: updatedBy || ''
      })
    }, 15000);
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase push HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
    return { ok: true, version: nextVersion, updatedAt: new Date().toISOString() };
  }

  async function saveSupabaseSnapshot() {
    const cfg = getEffectiveCloudConfig();
    if (!cfg || !cfg.enabled) throw new Error('Supabase non connecté.');
    const Store = global.Gestock.Store;
    const u = Store && Store.getCurrentUser ? Store.getCurrentUser() : { name: 'Admin' };
    const endpoint = `${cfg.url}/rest/v1/gestock_snapshots`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: supabaseHeaders(cfg.anonKey, { 'Prefer': 'return=representation' }),
      body: JSON.stringify({
        workspace_id: cfg.workspaceId,
        version: Number(syncStatus.version || 1),
        updated_by: u.name || 'Admin',
        state: Store.getState()
      })
    }, 12000);
    if (!res.ok) throw new Error('Erreur snapshot HTTP ' + res.status);
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0].id : true;
  }

  // ── API Serveur Réseau Local LAN (/api/*) ─────────────────────────────────

  async function lanHealth() {
    const res = await fetchWithTimeout('/api/health', { method: 'GET', cache: 'no-store' }, 2500);
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.ok && data.mode === 'lan-server' ? data : null;
  }

  async function lanPull() {
    const res = await fetchWithTimeout('/api/state', { method: 'GET', cache: 'no-store' }, 8000);
    if (!res.ok) throw new Error('LAN pull HTTP ' + res.status);
    return res.json();
  }

  async function lanVersion() {
    const res = await fetchWithTimeout('/api/version', { method: 'GET', cache: 'no-store' }, 3500);
    if (!res.ok) throw new Error('LAN version HTTP ' + res.status);
    return res.json();
  }

  async function lanPush(stateObj, updatedBy) {
    const res = await fetchWithTimeout('/api/state', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Gestock-User': encodeURIComponent(updatedBy || '')
      },
      body: JSON.stringify(stateObj)
    }, 12000);
    if (!res.ok) throw new Error('LAN push HTTP ' + res.status);
    return res.json();
  }

  // ── Orchestrateur de Synchronisation ──────────────────────────────────────

  async function executePush(stateObj, updatedBy) {
    if (syncStatus.mode === 'local') return;
    if (isPushing) {
      pendingPushPayload = { stateObj, updatedBy };
      return;
    }

    isPushing = true;
    syncStatus.state = 'syncing';
    syncStatus.error = null;
    emitStatus();

    try {
      let result;
      if (syncStatus.mode === 'supabase') {
        result = await supabasePush(getEffectiveCloudConfig(), stateObj, updatedBy);
      } else if (syncStatus.mode === 'lan') {
        result = await lanPush(stateObj, updatedBy);
      }
      if (result && result.ok) {
        syncStatus.version = Number(result.version || syncStatus.version);
        syncStatus.lastSyncAt = result.updatedAt || new Date().toISOString();
        syncStatus.lastUpdatedBy = updatedBy || '';
        syncStatus.state = 'connected';
        syncStatus.error = null;
      }
    } catch (err) {
      console.error('[Sync push error]', err);
      syncStatus.state = 'error';
      syncStatus.error = err.message || String(err);
    } finally {
      isPushing = false;
      emitStatus();
      if (pendingPushPayload) {
        const next = pendingPushPayload;
        pendingPushPayload = null;
        executePush(next.stateObj, next.updatedBy);
      }
    }
  }

  function schedulePush(stateObj, updatedBy) {
    if (syncStatus.mode === 'local') return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      executePush(stateObj, updatedBy);
    }, 350);
  }

  async function pullNow(silent = false) {
    if (syncStatus.mode === 'local' || isPulling || isPushing) return false;
    isPulling = true;
    try {
      let remote;
      if (syncStatus.mode === 'supabase') {
        remote = await supabasePull(getEffectiveCloudConfig());
      } else if (syncStatus.mode === 'lan') {
        remote = await lanPull();
      }
      if (remote && remote.exists && remote.state && remote.state.settings && Array.isArray(remote.state.products)) {
        syncStatus.version = Number(remote.version || 0);
        syncStatus.lastSyncAt = remote.updatedAt || new Date().toISOString();
        syncStatus.lastUpdatedBy = remote.updatedBy || '';
        syncStatus.state = 'connected';
        syncStatus.error = null;
        if (global.Gestock.Store && typeof global.Gestock.Store.applyRemoteState === 'function') {
          global.Gestock.Store.applyRemoteState(remote.state, { silent });
        }
        emitStatus();
        return true;
      }
      return false;
    } catch (err) {
      console.error('[Sync pullNow]', err);
      syncStatus.state = 'error';
      syncStatus.error = err.message || String(err);
      emitStatus();
      return false;
    } finally {
      isPulling = false;
    }
  }

  async function pushNow() {
    if (syncStatus.mode === 'local') return false;
    const Store = global.Gestock.Store;
    if (!Store) return false;
    const u = Store.getCurrentUser ? Store.getCurrentUser() : { name: '' };
    await executePush(Store.getState(), u.name || '');
    return syncStatus.state === 'connected';
  }

  async function pollOnce() {
    if (syncStatus.mode === 'local' || isPushing || isPulling) return;
    try {
      let meta;
      if (syncStatus.mode === 'supabase') {
        meta = await supabaseVersion(getEffectiveCloudConfig());
      } else if (syncStatus.mode === 'lan') {
        meta = await lanVersion();
      }
      if (!meta) return;
      const remoteVer = Number(meta.version || 0);
      if (syncStatus.state === 'error' || syncStatus.state === 'offline') {
        syncStatus.state = 'connected';
        syncStatus.error = null;
        emitStatus();
      }
      if (remoteVer > Number(syncStatus.version || 0)) {
        await pullNow(true);
      }
    } catch (err) {
      syncStatus.state = 'offline';
      syncStatus.error = 'Connexion momentanément perdue (' + (err.message || 'réseau') + ')';
      emitStatus();
    }
  }

  function startPolling() {
    stopPolling();
    if (syncStatus.mode === 'local') return;
    const interval = syncStatus.mode === 'lan' ? 3000 : 4500;
    pollTimer = setInterval(pollOnce, interval);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function migrateLocalToSupabase(cfg) {
    const check = await testSupabaseConnection(cfg);
    if (!check.ok) return check;

    saveCloudConfig(Object.assign({}, cfg, { enabled: true }));
    syncStatus.mode = 'supabase';
    syncStatus.configSource = 'local-storage';
    syncStatus.version = Number(check.version || 0);
    emitStatus();

    const Store = global.Gestock.Store;
    const u = Store && Store.getCurrentUser ? Store.getCurrentUser() : { name: 'Admin' };
    try {
      const pushed = await supabasePush(getEffectiveCloudConfig(), Store.getState(), u.name || 'Admin');
      syncStatus.version = pushed.version;
      syncStatus.lastSyncAt = pushed.updatedAt;
      syncStatus.lastUpdatedBy = u.name || 'Admin';
      syncStatus.state = 'connected';
      syncStatus.error = null;
      emitStatus();
      startPolling();
      return { ok: true, version: pushed.version };
    } catch (err) {
      syncStatus.state = 'error';
      syncStatus.error = err.message || String(err);
      emitStatus();
      return { ok: false, error: err.message || String(err) };
    }
  }

  async function bootstrap() {
    stopPolling();
    syncStatus.error = null;
    syncStatus.lanInfo = null;
    if (global.Gestock.Storage) global.Gestock.Storage.setNamespace('');

    // 1. Détecter configuration hébergement Cloud (./cloud-config.json sur GitHub Pages / Firebase, ou /api/config sur Vercel)
    if (isHttpOrigin()) {
      for (const cfgUrl of ['./cloud-config.json', '/api/config']) {
        try {
          const res = await fetchWithTimeout(cfgUrl, { method: 'GET', cache: 'no-store' }, 2500);
          if (res.ok) {
            const cfg = await res.json();
            if (cfg && cfg.configured && cfg.url && cfg.anonKey) {
              runtimeHostConfig = cfg;
              break;
            }
          }
        } catch { /* Continuer */ }
      }
    }

    // 2. Priorité au Cloud Supabase si configuré (hébergement en ligne ou paramétré manuellement)
    const cloudCfg = getEffectiveCloudConfig();
    if (cloudCfg.enabled && cloudCfg.url && cloudCfg.anonKey) {
      syncStatus.mode = 'supabase';
      syncStatus.configSource = cloudCfg.source;
      syncStatus.state = 'syncing';
      emitStatus();

      try {
        const remote = await supabasePull(cloudCfg);
        if (remote.exists && remote.state && remote.state.settings && Array.isArray(remote.state.products)) {
          syncStatus.version = remote.version;
          syncStatus.lastSyncAt = remote.updatedAt;
          syncStatus.lastUpdatedBy = remote.updatedBy;
          syncStatus.state = 'connected';
          global.Gestock.Store.applyRemoteState(remote.state, { silent: true });
        } else {
          // Base Supabase vide : initialiser automatiquement avec l'état courant
          const u = global.Gestock.Store.getCurrentUser();
          const pushed = await supabasePush(cloudCfg, global.Gestock.Store.getState(), u.name || 'Initialisation');
          syncStatus.version = pushed.version;
          syncStatus.lastSyncAt = pushed.updatedAt;
          syncStatus.state = 'connected';
        }
      } catch (err) {
        syncStatus.state = 'error';
        syncStatus.error = err.message || String(err);
      }
      emitStatus();
      startPolling();
      return getStatus();
    }

    // 3. Sinon, détecter automatiquement le serveur Réseau Local LAN (/api/health)
    if (isHttpOrigin()) {
      try {
        const health = await lanHealth();
        if (health) {
          syncStatus.mode = 'lan';
          syncStatus.configSource = 'lan-auto';
          syncStatus.lanInfo = {
            serverName: health.serverName || '',
            port: health.port || 8765,
            lanUrls: Array.isArray(health.lanUrls) ? health.lanUrls : [],
            dbFile: health.dbFile || 'data\\gestock-db.json'
          };
          syncStatus.state = 'syncing';
          emitStatus();

          const remote = await lanPull();
          if (remote && remote.exists && remote.state && remote.state.settings && Array.isArray(remote.state.products)) {
            syncStatus.version = Number(remote.version || 0);
            syncStatus.lastSyncAt = remote.updatedAt || new Date().toISOString();
            syncStatus.lastUpdatedBy = remote.updatedBy || '';
            syncStatus.state = 'connected';
            global.Gestock.Store.applyRemoteState(remote.state, { silent: true });
          } else {
            const u = global.Gestock.Store.getCurrentUser();
            const pushed = await lanPush(global.Gestock.Store.getState(), u.name || 'Serveur');
            syncStatus.version = Number(pushed.version || 1);
            syncStatus.lastSyncAt = pushed.updatedAt || new Date().toISOString();
            syncStatus.state = 'connected';
          }
          emitStatus();
          startPolling();
          return getStatus();
        }
      } catch (err) {
        console.warn('[Sync LAN detect]', err);
      }
    }

    // 4. Fallback : Mode Local navigateur uniquement
    syncStatus.mode = 'local';
    syncStatus.configSource = 'none';
    syncStatus.state = 'idle';
    emitStatus();
    return getStatus();
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Sync = {
    bootstrap,
    getStatus,
    onStatusChange,
    getSavedCloudConfig,
    getEffectiveCloudConfig,
    saveCloudConfig,
    clearCloudConfig,
    testSupabaseConnection,
    migrateLocalToSupabase,
    saveSupabaseSnapshot,
    schedulePush,
    pullNow,
    pushNow,
    stopPolling
  };
})(window);
