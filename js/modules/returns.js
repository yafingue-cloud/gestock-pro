/**
 * GeStock Pro — Module Avoirs & Retours Clients (Note de crédit + Réintégration stock IAS 2)
 */
(function (global) {
  'use strict';

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const creditNotes = state.creditNotes || [];
    const totalCredited = creditNotes.reduce((s, c) => s + Number(c.totalTTC || 0), 0);
    const totalVATAdj = creditNotes.reduce((s, c) => s + Number(c.totalVAT || 0), 0);
    const restockedCount = creditNotes.filter(c => c.restock).length;

    container.innerHTML = `
      <div class="stack-md">
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Avoirs Émis TTC</div>
            <div class="kpi-value money text-danger">${fmt(totalCredited)}</div>
            <div class="kpi-sub">${creditNotes.length} avoir(s) enregistré(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">TVA Régularisée</div>
            <div class="kpi-value money">${fmt(totalVATAdj)}</div>
            <div class="kpi-sub">Intégré au journal SYSCOHADA</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Retours Réintégrés en Stock</div>
            <div class="kpi-value text-success">${restockedCount}</div>
            <div class="kpi-sub">Sur ${creditNotes.length} dossier(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Séquence Légale</div>
            <div class="kpi-value mono" style="font-size:18px;">${F.esc(state.settings.numbering.creditNotePrefix || 'AVR-2026-')}</div>
            <div class="kpi-sub">Déduit automatiquement du solde client</div>
          </div>
        </div>

        <div class="row-between">
          <div class="card-title">Registre des Avoirs & Retours Clients</div>
          <div class="row">
            <button class="btn btn-secondary btn-sm" id="btn-exp-cn-csv">Exporter CSV</button>
            <button class="btn btn-primary" id="btn-new-cn">+ Créer un Avoir / Retour</button>
          </div>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Avoir</th>
                  <th>Date</th>
                  <th>Facture d'origine</th>
                  <th>Client</th>
                  <th>Motif</th>
                  <th>Stock</th>
                  <th class="text-right">Avoir HT</th>
                  <th class="text-right">TVA</th>
                  <th class="text-right">Total TTC</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${creditNotes.length === 0 ? '<tr><td colspan="10" class="text-center text-muted" style="padding:32px;">Aucun avoir client émis.</td></tr>' : creditNotes.map(cn => `
                  <tr>
                    <td class="mono font-bold text-danger">${F.esc(cn.number)}</td>
                    <td>${F.formatDate(cn.date)}</td>
                    <td class="mono font-semibold">${F.esc(cn.invoiceNumber)}</td>
                    <td class="font-semibold">${F.esc(cn.customerName)}</td>
                    <td>${F.esc(cn.reason)}</td>
                    <td><span class="badge ${cn.restock ? 'badge-success' : 'badge-neutral'}">${cn.restock ? 'Réintégré' : 'Non stocké'}</span></td>
                    <td class="text-right money">${fmt(cn.totalHT)}</td>
                    <td class="text-right money">${fmt(cn.totalVAT)}</td>
                    <td class="text-right money font-bold text-danger">-${fmt(cn.totalTTC)}</td>
                    <td class="text-right">
                      <button class="btn btn-soft-primary btn-sm" data-print-cn="${F.esc(cn.id)}">Imprimer A4</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-new-cn').addEventListener('click', () => openCreditNoteModal(null));
    container.querySelector('#btn-exp-cn-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `avoirs-clients-${F.todayISO()}.csv`,
        ['NumeroAvoir', 'Date', 'FactureOrigine', 'Client', 'Motif', 'ReintegrationStock', 'TotalHT', 'TVA', 'TotalTTC'],
        creditNotes.map(c => [c.number, c.date, c.invoiceNumber, c.customerName, c.reason, c.restock ? 'Oui' : 'Non', c.totalHT, c.totalVAT, c.totalTTC])
      );
      global.Gestock.App.toast('Registre des avoirs exporté en CSV.', 'success');
    });
    container.querySelectorAll('[data-print-cn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cn = creditNotes.find(c => c.id === btn.dataset.printCn);
        const cust = cn && state.customers.find(x => x.id === cn.customerId);
        if (cn) global.Gestock.Print.printCreditNoteA4(cn, cust, state.settings);
      });
    });
  }

  function openCreditNoteModal(preselectedInvoiceId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const invoices = state.invoices || [];

    if (invoices.length === 0) {
      global.Gestock.App.toast('Aucune facture disponible pour émettre un avoir.', 'warning');
      return;
    }

    let currentInvId = preselectedInvoiceId || invoices[0].id;

    function buildBody(invId) {
      const inv = invoices.find(i => i.id === invId) || invoices[0];
      return `
        <form id="cn-form" class="stack-md">
          <div class="form-grid">
            <div class="form-group span-2">
              <label class="form-label">Facture d'origine *</label>
              <select class="select" name="invoiceId" id="cn-inv-sel">
                ${invoices.map(i => `<option value="${F.esc(i.id)}" ${i.id === inv.id ? 'selected' : ''}>${F.esc(i.number)} — ${F.esc(i.customerName)} (${fmt(i.totalTTC)} · Reste dû: ${fmt(i.balanceDue)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group span-2">
              <label class="form-label">Motif du retour / avoir *</label>
              <input type="text" class="input" name="reason" required value="Retour marchandise client" placeholder="Ex: Produit défectueux, erreur de livraison, geste commercial..." />
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Quantités à créditer (sur ${F.esc(inv.number)})</div></div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Produit</th><th class="text-right">Qté facturée</th><th class="text-right">P.U. HT</th><th class="text-right">TVA</th><th class="text-right" style="width:120px;">Qté retournée</th></tr></thead>
                <tbody>
                  ${inv.items.map(it => `
                    <tr>
                      <td><strong>${F.esc(it.name)}</strong><div class="text-muted mono" style="font-size:11px;">${F.esc(it.sku)}</div></td>
                      <td class="text-right num">${it.qty}</td>
                      <td class="text-right money">${fmt(it.unitPriceHT)}</td>
                      <td class="text-right">${it.vatRate}%</td>
                      <td class="text-right">
                        <input type="number" min="0" max="${it.qty}" value="0" class="input num cn-qty-inp" data-prod="${F.esc(it.productId)}" style="text-align:right;padding:5px 8px;" />
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <label class="switch">
            <input type="checkbox" name="restock" id="cn-restock" checked />
            <span class="switch-track"></span>
            <span><strong>Réintégrer automatiquement les articles retournés en stock (IAS 2)</strong> — décochez si la marchandise est abîmée/impropre à la vente</span>
          </label>
        </form>
      `;
    }

    function open() {
      global.Gestock.App.openModal({
        title: 'Émettre un Avoir / Retour Client',
        size: 'modal-lg',
        body: buildBody(currentInvId),
        footer: `
          <button type="button" class="btn btn-secondary" id="cn-cancel">Annuler</button>
          <button type="submit" form="cn-form" class="btn btn-danger">Valider l'Avoir</button>
        `,
        onMount(modalEl) {
          modalEl.querySelector('#cn-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#cn-inv-sel').addEventListener('change', (e) => {
            currentInvId = e.target.value;
            open();
          });
          modalEl.querySelector('#cn-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const items = Array.from(modalEl.querySelectorAll('.cn-qty-inp'))
              .map(inp => ({ productId: inp.dataset.prod, qty: Number(inp.value || 0) }))
              .filter(x => x.qty > 0);
            if (items.length === 0) {
              global.Gestock.App.toast('Indiquez au moins une quantité retournée (> 0).', 'warning');
              return;
            }
            const restock = modalEl.querySelector('#cn-restock').checked;
            global.Gestock.App.confirmAction({
              title: 'Confirmer l\'émission de l\'avoir client',
              message: `Émettre un avoir sur ${items.length} article(s) (Réintégration stock : ${restock ? 'Oui' : 'Non'}) ?`,
              confirmLabel: 'Valider l\'avoir',
              confirmClass: 'btn-danger',
              onConfirm: () => {
                try {
                  const cn = Store.createCreditNote({
                    invoiceId: fd.get('invoiceId'),
                    reason: fd.get('reason'),
                    restock,
                    items
                  });
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Avoir ${cn.number} émis (-${fmt(cn.totalTTC)}).`, 'success');
                  global.Gestock.App.renderCurrentView();
                } catch (err) {
                  global.Gestock.App.toast(err.message, 'error');
                }
              }
            });
          });
        }
      });
    }

    open();
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Returns = { render, openCreditNoteModal };
})(window);
