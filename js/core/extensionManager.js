/**
 * GeStock Pro — Gestionnaire d'Extensions & SDK Développeur
 * Permet d'enregistrer, activer, désactiver et configurer des modules métier à chaud
 * via des hooks UI, routes dédiées et abonnements au bus d'événements.
 */
(function (global) {
  'use strict';

  const registry = new Map();
  const activeDisposers = new Map();

  const ExtensionManager = {
    /**
     * Enregistre une extension dans le registre global
     * @param {Object} ext - { id, name, version, category, author, description, defaultEnabled, hooks, onEnable, onDisable, renderView, renderConfig }
     */
    register(ext) {
      if (!ext || !ext.id || !ext.name) {
        throw new Error('Une extension doit définir au minimum "id" et "name".');
      }
      registry.set(ext.id, ext);
    },

    initAll() {
      const state = global.Gestock.Store.getState();
      const extSettings = state.settings.extensions || {};

      registry.forEach((ext, id) => {
        const cfg = extSettings[id];
        const shouldEnable = cfg ? Boolean(cfg.enabled) : Boolean(ext.defaultEnabled);
        if (shouldEnable) {
          this._activate(ext);
        }
      });
    },

    _activate(ext) {
      if (activeDisposers.has(ext.id)) return;
      const disposers = [];
      const sdk = this.createSDK(ext.id, disposers);
      if (typeof ext.onEnable === 'function') {
        try {
          ext.onEnable(sdk);
        } catch (err) {
          console.error('[Extension onEnable]', ext.id, err);
        }
      }
      activeDisposers.set(ext.id, disposers);
    },

    _deactivate(ext) {
      const disposers = activeDisposers.get(ext.id);
      if (disposers) {
        disposers.forEach((fn) => { try { fn(); } catch (e) {} });
        activeDisposers.delete(ext.id);
      }
      if (typeof ext.onDisable === 'function') {
        try { ext.onDisable(); } catch (err) { console.error('[Extension onDisable]', ext.id, err); }
      }
    },

    createSDK(extId, disposers) {
      return {
        id: extId,
        store: global.Gestock.Store,
        format: global.Gestock.Format,
        valuation: global.Gestock.Valuation,
        csv: global.Gestock.CsvExport,
        print: global.Gestock.Print,
        getConfig: () => this.getConfig(extId),
        updateConfig: (partial) => this.updateConfig(extId, partial),
        on: (eventName, handler) => {
          const off = global.Gestock.EventBus.on(eventName, handler);
          if (disposers) disposers.push(off);
          return off;
        },
        emit: (eventName, payload) => global.Gestock.EventBus.emit(eventName, payload),
        toast: (msg, type) => global.Gestock.App && global.Gestock.App.toast(msg, type)
      };
    },

    isEnabled(id) {
      const state = global.Gestock.Store.getState();
      const cfg = state.settings.extensions && state.settings.extensions[id];
      if (cfg) return Boolean(cfg.enabled);
      const ext = registry.get(id);
      return ext ? Boolean(ext.defaultEnabled) : false;
    },

    toggle(id, enabled) {
      const ext = registry.get(id);
      if (!ext) return false;
      const state = global.Gestock.Store.getState();
      state.settings.extensions = state.settings.extensions || {};
      const prev = state.settings.extensions[id] || { config: {} };
      state.settings.extensions[id] = { ...prev, enabled: Boolean(enabled) };

      if (enabled) {
        this._activate(ext);
      } else {
        this._deactivate(ext);
      }

      global.Gestock.Store.updateSettings('extensions', state.settings.extensions);
      global.Gestock.EventBus.emit('extension:toggled', { id, enabled: Boolean(enabled) });
      return true;
    },

    getConfig(id) {
      const state = global.Gestock.Store.getState();
      return (state.settings.extensions && state.settings.extensions[id] && state.settings.extensions[id].config) || {};
    },

    updateConfig(id, partial) {
      const state = global.Gestock.Store.getState();
      state.settings.extensions = state.settings.extensions || {};
      const prev = state.settings.extensions[id] || { enabled: this.isEnabled(id), config: {} };
      state.settings.extensions[id] = {
        ...prev,
        config: Object.assign({}, prev.config || {}, partial)
      };
      global.Gestock.Store.updateSettings('extensions', state.settings.extensions);
    },

    getAll() {
      return Array.from(registry.values()).map((ext) => ({
        ...ext,
        enabled: this.isEnabled(ext.id),
        config: this.getConfig(ext.id)
      }));
    },

    getEnabled() {
      return this.getAll().filter(e => e.enabled);
    },

    getById(id) {
      return registry.get(id) || null;
    },

    /**
     * Collecte les widgets injectés par les extensions actives (ex: 'dashboard', 'productSheet')
     */
    collectHook(hookName, context) {
      const results = [];
      this.getEnabled().forEach((ext) => {
        if (ext.hooks && typeof ext.hooks[hookName] === 'function') {
          try {
            const out = ext.hooks[hookName](context, this.createSDK(ext.id));
            if (out) results.push({ extId: ext.id, extName: ext.name, data: out });
          } catch (err) {
            console.error(`[Extension hook ${hookName}]`, ext.id, err);
          }
        }
      });
      return results;
    }
  };

  global.Gestock = global.Gestock || {};
  global.Gestock.Extensions = ExtensionManager;
})(window);
