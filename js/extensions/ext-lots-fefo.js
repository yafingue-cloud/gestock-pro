/**
 * Extension 1 : Lots, Traçabilité & Péremptions FEFO (First Expired, First Out)
 */
(function (global) {
  'use strict';

  function getExpiringLots(state, warningDays) {
    const F = global.Gestock.Format;
    const today = F.todayISO();
    const list = [];

    state.products.filter(p => !p.dormant).forEach((p) => {
      (p.lots || []).forEach((lot) => {
        if (!lot.expiryDate || Number(lot.qty) <= 0) return;
        const daysLeft = F.daysBetween(today, lot.expiryDate);
        if (daysLeft <= warningDays) {
          list.push({
            productId: p.id,
            productName: p.name,
            sku: p.sku,
            lotNumber: lot.lotNumber,
            qty: lot.qty,
            expiryDate: lot.expiryDate,
            daysLeft,
            status: daysLeft < 0 ? 'expired' : 'warning'
          });
        }
      });
    });

    return list.sort((a, b) => a.daysLeft - b.daysLeft);
  }

  global.Gestock.Extensions.register({
    id: 'ext-lots-fefo',
    name: 'Lots & Péremptions FEFO',
    version: '1.0.0',
    category: 'Normes & Traçabilité',
    author: 'GeStock Core',
    description: 'Suivi des numéros de lot, DLC/DLUO, alertes de péremption imminente et sortie prioritaire FEFO.',
    defaultEnabled: true,

    hooks: {
      dashboardWidget(ctx, sdk) {
        const cfg = sdk.getConfig();
        const warningDays = Number(cfg.warningDays || 45);
        const alerts = getExpiringLots(ctx.state, warningDays);
        const F = sdk.format;

        return {
          title: `Suivi Lots & Péremptions (≤ ${warningDays}j)`,
          badge: alerts.length > 0 ? `<span class="badge badge-warning">${alerts.length} alerte(s)</span>` : '<span class="badge badge-success">RAS</span>',
          html: alerts.length === 0
            ? `<div class="text-muted" style="font-size:13px;">Aucun lot proche de la date de péremption dans les ${warningDays} prochains jours.</div>`
            : `<div class="stack-sm">${alerts.slice(0, 5).map(a => `
                <div class="row-between" style="padding:7px 10px;border-radius:6px;background:var(--bg-subtle);border:1px solid var(--border);">
                  <div style="min-width:0;">
                    <div class="font-semibold truncate" style="font-size:13px;">${F.esc(a.productName)}</div>
                    <div class="text-muted" style="font-size:11.5px;">Lot <span class="mono">${F.esc(a.lotNumber)}</span> · Qté : <strong>${a.qty}</strong> · DLC : ${F.formatDate(a.expiryDate)}</div>
                  </div>
                  <span class="badge ${a.status === 'expired' ? 'badge-danger' : 'badge-warning'}">
                    ${a.daysLeft < 0 ? `Expiré (${Math.abs(a.daysLeft)}j)` : `Dans ${a.daysLeft}j`}
                  </span>
                </div>
              `).join('')}</div>`
        };
      }
    },

    renderWorkspace(container, sdk) {
      const state = sdk.store.getState();
      const F = sdk.format;
      const today = F.todayISO();
      const cfg = sdk.getConfig();
      const warningDays = Number(cfg.warningDays || 45);

      const allLots = [];
      state.products.filter(p => !p.dormant).forEach((p) => {
        (p.lots || []).forEach((lot) => {
          const daysLeft = lot.expiryDate ? F.daysBetween(today, lot.expiryDate) : null;
          allLots.push({ product: p, lot, daysLeft });
        });
      });
      allLots.sort((a, b) => (a.daysLeft != null ? a.daysLeft : 99999) - (b.daysLeft != null ? b.daysLeft : 99999));

      container.innerHTML = `
        <div class="stack-md">
          <div class="row-between">
            <div>
              <div class="card-title">Registre Complet des Lots & Péremptions (FEFO)</div>
              <div class="text-muted" style="font-size:12.5px;">Lors de chaque vente ou sortie de stock, les lots les plus proches de péremption sont automatiquement consommés en premier.</div>
            </div>
            <div class="row">
              <label class="form-label" style="margin:0;">Seuil d'alerte (jours) :</label>
              <input type="number" id="fefo-warning-days" class="input" style="width:90px;" value="${warningDays}" min="1" max="365" />
              <button class="btn btn-primary btn-sm" id="fefo-save-days">Appliquer</button>
            </div>
          </div>

          <div class="table-wrap card">
            <table class="table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>N° Lot</th>
                  <th>Fabrication</th>
                  <th>Péremption (DLC/DLUO)</th>
                  <th class="text-right">Quantité</th>
                  <th>Statut FEFO</th>
                </tr>
              </thead>
              <tbody>
                ${allLots.length === 0 ? '<tr><td colspan="6" class="text-center text-muted" style="padding:24px;">Aucun lot enregistré. Ajoutez un numéro de lot lors d\'une entrée en stock.</td></tr>' : allLots.map(row => {
                  let badge = '<span class="badge badge-success">Conforme</span>';
                  if (row.daysLeft != null && row.daysLeft < 0) badge = `<span class="badge badge-danger">Expiré (${Math.abs(row.daysLeft)}j)</span>`;
                  else if (row.daysLeft != null && row.daysLeft <= warningDays) badge = `<span class="badge badge-warning">Expire dans ${row.daysLeft}j</span>`;
                  return `
                    <tr>
                      <td><strong>${F.esc(row.product.name)}</strong><div class="text-muted mono" style="font-size:11px;">${F.esc(row.product.sku)}</div></td>
                      <td class="mono font-semibold">${F.esc(row.lot.lotNumber)}</td>
                      <td>${F.formatDate(row.lot.mfgDate)}</td>
                      <td>${F.formatDate(row.lot.expiryDate)}</td>
                      <td class="text-right num font-semibold">${row.lot.qty} ${F.esc(row.product.unit)}</td>
                      <td>${badge}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      const btn = container.querySelector('#fefo-save-days');
      if (btn) {
        btn.addEventListener('click', () => {
          const val = Math.max(1, Number(container.querySelector('#fefo-warning-days').value || 45));
          sdk.updateConfig({ warningDays: val });
          sdk.toast(`Seuil d'alerte FEFO mis à jour (${val} jours).`, 'success');
          this.renderWorkspace(container, sdk);
        });
      }
    }
  });
})(window);
