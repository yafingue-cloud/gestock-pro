/**
 * GeStock Pro — Event Bus (Architecture orientée événements pour les extensions)
 */
(function (global) {
  'use strict';

  const listeners = new Map();
  const history = [];
  const MAX_HISTORY = 200;

  const EventBus = {
    on(eventName, handler) {
      if (!listeners.has(eventName)) {
        listeners.set(eventName, new Set());
      }
      listeners.get(eventName).add(handler);
      return () => this.off(eventName, handler);
    },

    off(eventName, handler) {
      if (listeners.has(eventName)) {
        listeners.get(eventName).delete(handler);
      }
    },

    emit(eventName, payload) {
      const record = {
        id: 'evt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        event: eventName,
        timestamp: new Date().toISOString(),
        payload: payload || {}
      };
      history.unshift(record);
      if (history.length > MAX_HISTORY) history.pop();

      const exact = listeners.get(eventName);
      if (exact) {
        exact.forEach((fn) => {
          try { fn(payload, record); } catch (err) { console.error('[EventBus]', eventName, err); }
        });
      }
      const wildcard = listeners.get('*');
      if (wildcard) {
        wildcard.forEach((fn) => {
          try { fn(payload, record); } catch (err) { console.error('[EventBus *]', eventName, err); }
        });
      }
      return record;
    },

    getHistory(limit = 50) {
      return history.slice(0, limit);
    },

    clearHistory() {
      history.length = 0;
    }
  };

  global.Gestock = global.Gestock || {};
  global.Gestock.EventBus = EventBus;
})(window);
