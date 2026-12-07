/**
 * Extension 4 : Étiquettes Codes-Barres EAN-13 Imprimables
 */
(function (global) {
  'use strict';

  global.Gestock.Extensions.register({
    id: 'ext-barcodes',
    name: 'Étiquettes Codes-Barres EAN-13',
    version: '1.0.0',
    category: 'Vente & Étiquetage',
    author: 'GeStock Core',
    description: 'Génération et impression en planche d\'étiquettes rayon / produit avec code-barres EAN-13 SVG et prix TTC.',
    defaultEnabled: true,

    renderWorkspace(container, sdk) {
      const state = sdk.store.getState();
      const activeProducts = sdk.store.getActiveProducts();
      const F = sdk.format;

      container.innerHTML = `
        <div class="stack-md">
          <div class="row-between">
            <div>
              <div class="card-title">Planche d'Étiquettes Codes-Barres EAN-13</div>
              <div class="text-muted" style="font-size:12.5px;">Sélectionnez les produits actifs à étiqueter puis lancez l'impression directe.</div>
            </div>
            <button class="btn btn-primary" id="btn-print-labels">Imprimer les étiquettes sélectionnées</button>
          </div>

          <div class="grid-3">
            ${activeProducts.map(p => `
              <label class="card card-body-tight" style="display:flex;flex-direction:column;gap:8px;cursor:pointer;">
                <div class="row-between">
                  <input type="checkbox" class="barcode-check" value="${F.esc(p.id)}" checked />
                  <span class="badge badge-primary">${F.formatMoney(p.salePriceTTC)}</span>
                </div>
                <div class="font-semibold truncate">${F.esc(p.name)}</div>
                <div style="text-align:center;">${F.renderBarcodeSVG(p.barcode, 190, 50)}</div>
              </label>
            `).join('')}
          </div>
        </div>
      `;

      const btn = container.querySelector('#btn-print-labels');
      if (btn) {
        btn.addEventListener('click', () => {
          const checkedIds = Array.from(container.querySelectorAll('.barcode-check:checked')).map(el => el.value);
          const selected = state.products.filter(p => checkedIds.includes(p.id));
          if (selected.length === 0) {
            sdk.toast('Sélectionnez au moins un produit.', 'warning');
            return;
          }
          const html = `
            <div class="print-doc">
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
                ${selected.map(p => `
                  <div class="no-break" style="border:1px solid #cbd5e1;border-radius:6px;padding:10px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;height:28px;overflow:hidden;">${F.esc(p.name)}</div>
                    <div style="font-size:15px;font-weight:800;margin:4px 0;">${F.formatMoney(p.salePriceTTC)}</div>
                    <div>${F.renderBarcodeSVG(p.barcode, 170, 48)}</div>
                    <div style="font-size:9.5px;color:#64748b;">SKU: ${F.esc(p.sku)} · TVA ${p.vatRate}%</div>
                  </div>
                `).join('')}
              </div>
              ${sdk.print.renderPrintFooter({ operatorName: sdk.store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings: state.settings })}
            </div>
          `;
          sdk.print.triggerPrint(html);
        });
      }
    }
  });
})(window);
