/**
 * GeStock Pro — Couche de persistance locale isolée par Tenant (LocalStorage + Export JSON)
 */
(function (global) {
  'use strict';

  const BASE_STORAGE_KEY = 'gestock_pro_state_v1';
  let currentNamespace = '';

  function activeKey() {
    return currentNamespace ? `${BASE_STORAGE_KEY}::${currentNamespace}` : BASE_STORAGE_KEY;
  }

  const Storage = {
    setNamespace(ns) {
      currentNamespace = ns ? String(ns).trim() : '';
    },

    getNamespace() {
      return currentNamespace;
    },

    load(overrideNamespace) {
      try {
        const key = overrideNamespace !== undefined
          ? (overrideNamespace ? `${BASE_STORAGE_KEY}::${overrideNamespace}` : BASE_STORAGE_KEY)
          : activeKey();
        const raw = global.localStorage.getItem(key);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (err) {
        console.error('[Storage.load]', err);
        return null;
      }
    },

    save(state) {
      try {
        global.localStorage.setItem(activeKey(), JSON.stringify(state));
        return true;
      } catch (err) {
        console.error('[Storage.save]', err);
        return false;
      }
    },

    clear(allTenants = false) {
      try {
        if (allTenants) {
          Object.keys(global.localStorage).forEach((k) => {
            if (k === BASE_STORAGE_KEY || k.startsWith(BASE_STORAGE_KEY + '::')) {
              global.localStorage.removeItem(k);
            }
          });
        } else {
          global.localStorage.removeItem(activeKey());
        }
      } catch (err) {
        console.error('[Storage.clear]', err);
      }
    },

    exportJSON(state, filename) {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `gestock-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  global.Gestock = global.Gestock || {};
  global.Gestock.Storage = Storage;
})(window);
