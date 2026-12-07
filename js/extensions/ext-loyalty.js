/**
 * Extension 6 : Programme de Fidélité Client (Cumul automatique de points)
 */
(function (global) {
  'use strict';

  global.Gestock.Extensions.register({
    id: 'ext-loyalty',
    name: 'Programme Fidélité Client',
    version: '1.0.0',
    category: 'Relation Client',
    author: 'GeStock Core',
    description: 'Attribue automatiquement des points de fidélité sur chaque vente client (ex: 1 point par 1 000 FCFA) convertibles en remise.',
    defaultEnabled: true,

    onEnable(sdk) {
      sdk.on('sale:created', ({ invoice, customer }) => {
        if (!customer || customer.isWalkIn) return;
        const cfg = sdk.getConfig();
        const perAmount = Math.max(1, Number(cfg.pointsPerAmount || 1000));
        const earned = Math.floor(Number(invoice.totalTTC || 0) / perAmount);
        if (earned > 0) {
          customer.loyaltyPoints = Number(customer.loyaltyPoints || 0) + earned;
          sdk.store.saveCustomer(customer);
        }
      });
    },

    renderWorkspace(container, sdk) {
      const state = sdk.store.getState();
      const cfg = sdk.getConfig();
      const F = sdk.format;
      const perAmount = Number(cfg.pointsPerAmount || 1000);
      const pointValue = Number(cfg.pointValue || 10);
      const clients = state.customers.filter(c => !c.isWalkIn);

      container.innerHTML = `
        <div class="stack-md">
          <div class="card">
            <div class="card-header"><div class="card-title">Règles de Fidélité</div></div>
            <div class="card-body">
              <form id="loyalty-cfg-form" class="form-grid-3">
                <div class="form-group">
                  <label class="form-label">Montant pour 1 point (${F.esc(state.settings.finance.currencySymbol)})</label>
                  <input type="number" class="input" name="pointsPerAmount" value="${perAmount}" min="1" />
                </div>
                <div class="form-group">
                  <label class="form-label">Valeur d'1 point (${F.esc(state.settings.finance.currencySymbol)})</label>
                  <input type="number" class="input" name="pointValue" value="${pointValue}" min="1" />
                </div>
                <div class="form-group" style="justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary">Mettre à jour</button>
                </div>
              </form>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Solde de Points Clients</div></div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Client</th><th class="text-right">Points Cumulés</th><th class="text-right">Valeur Remise</th></tr></thead>
                <tbody>
                  ${clients.map(c => `
                    <tr>
                      <td><strong>${F.esc(c.name)}</strong> <span class="text-muted mono" style="font-size:11px;">${F.esc(c.code)}</span></td>
                      <td class="text-right num font-bold">${Number(c.loyaltyPoints || 0)} pts</td>
                      <td class="text-right num text-success font-semibold">${F.formatMoney(Number(c.loyaltyPoints || 0) * pointValue)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#loyalty-cfg-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        sdk.updateConfig({
          pointsPerAmount: Number(fd.get('pointsPerAmount') || 1000),
          pointValue: Number(fd.get('pointValue') || 10)
        });
        sdk.toast('Barème fidélité mis à jour.', 'success');
        this.renderWorkspace(container, sdk);
      });
    }
  });
})(window);
