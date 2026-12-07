/**
 * Extension 5 : Webhooks & Console API Développeur
 */
(function (global) {
  'use strict';

  const webhookLogs = [];

  global.Gestock.Extensions.register({
    id: 'ext-webhooks',
    name: 'Webhooks & Console API Développeur',
    version: '1.0.0',
    category: 'Développement & Intégrations',
    author: 'GeStock SDK',
    description: 'Observe en temps réel tous les événements du noyau (ventes, règlements, stock), configure des endpoints webhook et inspecte les payloads JSON.',
    defaultEnabled: true,

    onEnable(sdk) {
      sdk.on('*', (payload, record) => {
        const cfg = sdk.getConfig();
        webhookLogs.unshift({
          id: record.id,
          event: record.event,
          timestamp: record.timestamp,
          endpoint: cfg.endpointUrl || '(non configuré)',
          payloadSummary: JSON.stringify(payload).slice(0, 160)
        });
        if (webhookLogs.length > 60) webhookLogs.pop();
      });
    },

    renderWorkspace(container, sdk) {
      const cfg = sdk.getConfig();
      const F = sdk.format;
      const history = global.Gestock.EventBus.getHistory(25);

      container.innerHTML = `
        <div class="stack-md">
          <div class="card">
            <div class="card-header"><div class="card-title">Configuration Endpoint Webhook</div></div>
            <div class="card-body">
              <form id="wh-config-form" class="form-grid">
                <div class="form-group">
                  <label class="form-label">URL cible (POST JSON)</label>
                  <input type="url" class="input" name="endpointUrl" value="${F.esc(cfg.endpointUrl || '')}" placeholder="https://votre-erp.com/webhooks/gestock" />
                </div>
                <div class="form-group">
                  <label class="form-label">Clé secrète HMAC</label>
                  <input type="text" class="input mono" name="secret" value="${F.esc(cfg.secret || '')}" />
                </div>
                <div class="form-group span-2 row">
                  <button type="submit" class="btn btn-primary btn-sm">Enregistrer la configuration</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-test-webhook">Émettre un événement de test</button>
                </div>
              </form>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Flux d'Événements Noyau (EventBus)</div>
              <span class="badge badge-info">${history.length} événement(s) récent(s)</span>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Horodatage</th><th>Événement</th><th>Payload JSON</th></tr></thead>
                <tbody>
                  ${history.length === 0 ? '<tr><td colspan="3" class="text-center text-muted" style="padding:20px;">Effectuez une action (vente, règlement, mouvement) pour voir les événements ici.</td></tr>' : history.map(h => `
                    <tr>
                      <td class="mono" style="font-size:11.5px;">${F.esc(h.timestamp.replace('T', ' ').slice(0, 19))}</td>
                      <td><span class="badge badge-primary mono">${F.esc(h.event)}</span></td>
                      <td class="mono text-muted" style="font-size:11.5px;max-width:480px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${F.esc(JSON.stringify(h.payload).slice(0, 180))}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#wh-config-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        sdk.updateConfig({ endpointUrl: fd.get('endpointUrl'), secret: fd.get('secret') });
        sdk.toast('Configuration Webhook enregistrée.', 'success');
      });

      container.querySelector('#btn-test-webhook').addEventListener('click', () => {
        sdk.emit('webhook:ping', { source: 'GeStock Pro', status: 'ok', time: new Date().toISOString() });
        sdk.toast('Événement webhook:ping émis sur EventBus.', 'info');
        this.renderWorkspace(container, sdk);
      });
    }
  });
})(window);
