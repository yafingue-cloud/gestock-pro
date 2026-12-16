/**
 * Extension 2 : Multi-Entrepôts & Transferts Inter-Sites
 */
(function (global) {
  'use strict';

  global.Gestock.Extensions.register({
    id: 'ext-warehouses',
    name: 'Multi-Entrepôts & Transferts',
    version: '1.0.0',
    category: 'Logistique',
    author: 'GeStock Core',
    description: 'Visualisation de la répartition du stock par entrepôt/magasin et bons de transfert inter-sites tracés.',
    defaultEnabled: true,

    renderWorkspace(container, sdk) {
      const state = sdk.store.getState();
      const activeProducts = sdk.store.getActiveProducts();
      const F = sdk.format;
      const warehouses = state.settings.referentials.warehouses || [];

      container.innerHTML = `
        <div class="stack-md">
          <div class="card">
            <div class="card-header">
              <div class="card-title">Effectuer un Transfert Inter-Entrepôts</div>
            </div>
            <div class="card-body">
              <form id="wh-transfer-form" class="form-grid-3">
                <div class="form-group">
                  <label class="form-label">Produit actif</label>
                  <select class="select" name="productId" required>
                    ${activeProducts.map(p => `<option value="${F.esc(p.id)}">${F.esc(p.name)} (Stock global: ${p.stockQty})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Entrepôt Source</label>
                  <select class="select" name="fromWarehouseId" required>
                    ${warehouses.map(w => `<option value="${F.esc(w.id)}">${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Entrepôt Destination</label>
                  <select class="select" name="toWarehouseId" required>
                    ${warehouses.map((w, idx) => `<option value="${F.esc(w.id)}" ${idx === 1 ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Quantité à transférer</label>
                  <input type="number" class="input" name="qty" min="1" value="5" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Motif / Référence bon</label>
                  <input type="text" class="input" name="notes" placeholder="Ex: Réappro boutique" />
                </div>
                <div class="form-group" style="justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary">Valider le transfert</button>
                </div>
              </form>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Répartition du Stock par Site</div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    ${warehouses.map(w => `<th class="text-right">${F.esc(w.name)}</th>`).join('')}
                    <th class="text-right">Total Global</th>
                  </tr>
                </thead>
                <tbody>
                  ${activeProducts.map(p => `
                    <tr>
                      <td><strong>${F.esc(p.name)}</strong><div class="text-muted mono" style="font-size:11px;">${F.esc(p.sku)}</div></td>
                      ${warehouses.map(w => `<td class="text-right num">${(p.warehouseStock && p.warehouseStock[w.id]) || 0}</td>`).join('')}
                      <td class="text-right num font-bold">${p.stockQty} ${F.esc(p.unit)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      const form = container.querySelector('#wh-transfer-form');
      if (form) {
        const prodSel = form.querySelector('select[name="productId"]');
        if (prodSel && global.Gestock.App && global.Gestock.App.enhanceProductSelect) {
          global.Gestock.App.enhanceProductSelect(prodSel, {
            products: activeProducts,
            priceMode: 'cost',
            placeholder: 'Rechercher un produit (nom, SKU)...'
          });
        }
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          try {
            sdk.store.transferStock({
              productId: fd.get('productId'),
              fromWarehouseId: fd.get('fromWarehouseId'),
              toWarehouseId: fd.get('toWarehouseId'),
              qty: Number(fd.get('qty')),
              notes: fd.get('notes')
            });
            sdk.toast('Transfert inter-entrepôts enregistré.', 'success');
            this.renderWorkspace(container, sdk);
          } catch (err) {
            sdk.toast(err.message, 'error');
          }
        });
      }
    }
  });
})(window);
