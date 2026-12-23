/**
 * GeStock Pro — Module Achats, Bons de Commande Fournisseurs (BCF) & Réception IAS 2
 */
(function (global) {
  'use strict';

  let activeTab = 'orders'; // 'orders' | 'suppliers'

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const orders = state.purchaseOrders || [];
    const suppliers = state.suppliers || [];
    const pendingOrders = orders.filter(o => o.status === 'sent');
    const receivedTotal = orders.filter(o => o.status === 'received').reduce((s, o) => s + Number(o.totalTTC || 0), 0);
    const pendingTotal = pendingOrders.reduce((s, o) => s + Number(o.totalTTC || 0), 0);

    let tabHtml = '';

    if (activeTab === 'orders') {
      tabHtml = `
        <div class="stack-md">
          <div class="row-between">
            <div class="card-title">Bons de Commande Fournisseurs (${orders.length})</div>
            <div class="row-wrap">
              <button class="btn btn-secondary btn-sm" id="btn-exp-po-csv">Exporter CSV</button>
              <button class="btn btn-soft-primary" id="btn-auto-po">Commande par Critères</button>
              <button class="btn btn-primary" id="btn-new-po">+ Nouveau Bon de Commande</button>
            </div>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Commande</th>
                    <th>Date</th>
                    <th>Fournisseur</th>
                    <th>Livraison prévue</th>
                    <th class="text-right">Lignes</th>
                    <th class="text-right">Total HT</th>
                    <th class="text-right">Total TTC</th>
                    <th>Statut</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${orders.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:32px;">Aucun bon de commande fournisseur.</td></tr>' : orders.map(po => {
                    const stBadge = po.status === 'received'
                      ? '<span class="badge badge-success">Réceptionnée</span>'
                      : (po.status === 'cancelled' ? '<span class="badge badge-neutral">Annulée</span>' : '<span class="badge badge-warning">En attente</span>');
                    return `
                      <tr>
                        <td>
                          <div class="mono font-bold">${F.esc(po.number)}</div>
                          ${po.updatedAt ? `<div class="text-primary" style="font-size:10.5px;">Modifié le ${F.formatDate(po.updatedAt.slice(0, 10))}</div>` : ''}
                        </td>
                        <td>${F.formatDate(po.date)}</td>
                        <td class="font-semibold">${F.esc(po.supplierName)}</td>
                        <td>${F.formatDate(po.expectedDate)}</td>
                        <td class="text-right num">${po.items.length}</td>
                        <td class="text-right money">${fmt(po.totalHT)}</td>
                        <td class="text-right money font-semibold">${fmt(po.totalTTC)}</td>
                        <td>${stBadge}</td>
                        <td class="text-right" style="white-space:nowrap;">
                          <button class="btn btn-soft-primary btn-sm" data-edit-po="${F.esc(po.id)}">Modifier</button>
                          <button class="btn btn-ghost btn-sm" data-print-po="${F.esc(po.id)}">A4</button>
                          ${po.status === 'sent' ? `<button class="btn btn-success btn-sm" data-receive-po="${F.esc(po.id)}">Réceptionner</button>` : ''}
                          ${po.status === 'sent' ? `<button class="btn btn-soft-danger btn-sm" data-cancel-po="${F.esc(po.id)}">Annuler</button>` : ''}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else {
      tabHtml = `
        <div class="stack-md">
          <div class="row-between">
            <div class="card-title">Répertoire des Fournisseurs (${suppliers.length})</div>
            <button class="btn btn-primary" id="btn-new-sup">+ Nouveau Fournisseur</button>
          </div>
          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Raison Sociale</th>
                    <th>Contact</th>
                    <th>ID Fiscal</th>
                    <th>Délai</th>
                    <th class="text-right">Commandes</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${suppliers.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:32px;">Aucun fournisseur enregistré.</td></tr>' : suppliers.map(s => {
                    const count = orders.filter(o => o.supplierId === s.id).length;
                    return `
                      <tr>
                        <td class="mono font-semibold">${F.esc(s.code)}</td>
                        <td><strong>${F.esc(s.name)}</strong><div class="text-muted" style="font-size:11.5px;">${F.esc(s.address || '')}</div></td>
                        <td>${F.esc(s.phone || '—')}<div class="text-muted" style="font-size:11.5px;">${F.esc(s.email || '')}</div></td>
                        <td class="mono">${F.esc(s.taxId || '—')}</td>
                        <td>${s.paymentTermDays}j</td>
                        <td class="text-right num font-semibold">${count}</td>
                        <td class="text-right"><button class="btn btn-soft-primary btn-sm" data-edit-sup="${F.esc(s.id)}">Modifier</button></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Commandes en attente</div>
            <div class="kpi-value text-warning">${pendingOrders.length}</div>
            <div class="kpi-sub">Montant : <strong class="money">${fmt(pendingTotal)}</strong></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Achats réceptionnés TTC</div>
            <div class="kpi-value money text-success">${fmt(receivedTotal)}</div>
            <div class="kpi-sub">Intégrés en stock IAS 2</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Fournisseurs actifs</div>
            <div class="kpi-value">${suppliers.length}</div>
            <div class="kpi-sub">Base fournisseurs centralisée</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Bons de Commande</div>
            <div class="kpi-value">${orders.length}</div>
            <div class="kpi-sub">Numérotation ${F.esc(state.settings.numbering.poPrefix || 'BCF-2026-')}</div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${activeTab === 'orders' ? 'active' : ''}" data-ptab="orders">Bons de Commande (${orders.length})</button>
          <button class="tab-btn ${activeTab === 'suppliers' ? 'active' : ''}" data-ptab="suppliers">Fournisseurs (${suppliers.length})</button>
        </div>
        <div>${tabHtml}</div>
      </div>
    `;

    container.querySelectorAll('[data-ptab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.ptab; render(container); }));

    const newPo = container.querySelector('#btn-new-po');
    if (newPo) newPo.addEventListener('click', () => openPurchaseOrderModal());
    const autoPo = container.querySelector('#btn-auto-po');
    if (autoPo) autoPo.addEventListener('click', () => openCriteriaOrderModal());
    const newSup = container.querySelector('#btn-new-sup');
    if (newSup) newSup.addEventListener('click', () => openSupplierForm(null));

    container.querySelectorAll('[data-edit-sup]').forEach(b => b.addEventListener('click', () => openSupplierForm(b.dataset.editSup)));
    container.querySelectorAll('[data-edit-po]').forEach(b => b.addEventListener('click', () => {
      const po = orders.find(o => o.id === b.dataset.editPo);
      if (po) openPurchaseOrderModal(po);
    }));
    container.querySelectorAll('[data-print-po]').forEach(b => b.addEventListener('click', () => {
      const po = orders.find(o => o.id === b.dataset.printPo);
      const sup = po && suppliers.find(s => s.id === po.supplierId);
      if (po) global.Gestock.Print.printPurchaseOrderA4(po, sup, state.settings);
    }));
    container.querySelectorAll('[data-receive-po]').forEach(b => b.addEventListener('click', () => openReceiveModal(b.dataset.receivePo)));
    container.querySelectorAll('[data-cancel-po]').forEach(b => b.addEventListener('click', () => {
      const po = orders.find(o => o.id === b.dataset.cancelPo);
      global.Gestock.App.doubleConfirmDelete({
        title: 'Annuler un bon de commande',
        itemName: po ? `${po.number} (${po.supplierName})` : 'ce bon de commande',
        impactText: 'Cette commande passera au statut Annulée et ne pourra plus être réceptionnée.',
        onConfirm: () => {
          Store.cancelPurchaseOrder(b.dataset.cancelPo);
          global.Gestock.App.toast('Commande fournisseur annulée.', 'info');
          render(container);
        }
      });
    }));

    const expBtn = container.querySelector('#btn-exp-po-csv');
    if (expBtn) expBtn.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `commandes-fournisseurs-${F.todayISO()}.csv`,
        ['Numero', 'Date', 'Fournisseur', 'LivraisonPrevue', 'Statut', 'TotalHT', 'TVA', 'TotalTTC'],
        orders.map(o => [o.number, o.date, o.supplierName, o.expectedDate, o.status, o.totalHT, o.totalVAT, o.totalTTC])
      );
      global.Gestock.App.toast('Commandes exportées en CSV.', 'success');
    });
  }

  function openPurchaseOrderModal(existingPo = null, prefillDraft = null) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const suppliers = state.suppliers || [];
    const warehouses = state.settings.referentials.warehouses || [];
    const activeProducts = Store.getActiveProducts();
    const products = existingPo ? (state.products || []) : activeProducts;
    const isEdit = Boolean(existingPo);

    if (suppliers.length === 0) {
      global.Gestock.App.toast('Créez d\'abord un fournisseur dans l\'onglet Fournisseurs.', 'warning');
      return;
    }

    const draft = {
      supplierId: existingPo ? existingPo.supplierId : ((prefillDraft && prefillDraft.supplierId) || (suppliers[0] ? suppliers[0].id : '')),
      warehouseId: existingPo ? existingPo.warehouseId : ((prefillDraft && prefillDraft.warehouseId) || (warehouses[0] ? warehouses[0].id : '')),
      date: existingPo ? existingPo.date : F.todayISO(),
      expectedDate: existingPo ? existingPo.expectedDate : F.addDaysISO(F.todayISO(), 5),
      notes: existingPo ? (existingPo.notes || '') : ((prefillDraft && prefillDraft.notes) || ''),
      reactivate: false,
      lines: existingPo
        ? (existingPo.items || []).map(it => ({
            productId: it.productId,
            qty: Number(it.qty || 1),
            unitCostHT: Number(it.unitCostHT || 0),
            vatRate: Number(it.vatRate != null ? it.vatRate : state.settings.finance.defaultVatRate)
          }))
        : (prefillDraft && Array.isArray(prefillDraft.lines) && prefillDraft.lines.length > 0
          ? prefillDraft.lines.map(l => ({ ...l }))
          : [
              {
                productId: '',
                qty: 1,
                unitCostHT: 0,
                vatRate: state.settings.finance.defaultVatRate
              }
            ])
    };

    let focusPoLineIdx = -1;

    function computePoTotals() {
      const V = global.Gestock.Valuation;
      const dec = state.settings.finance.decimals;
      let totHT = 0, totVAT = 0, totTTC = 0;
      const detailed = draft.lines.map((l, idx) => {
        const calc = l.productId
          ? V.computeLineAmounts(l.unitCostHT, l.qty, 0, l.vatRate, dec)
          : { netHT: 0, vatAmount: 0, totalTTC: 0 };
        totHT += calc.netHT;
        totVAT += calc.vatAmount;
        totTTC += calc.totalTTC;
        return { idx, ...l, ...calc };
      });
      return {
        detailed,
        totHT: V.roundMoney(totHT, dec),
        totVAT: V.roundMoney(totVAT, dec),
        totTTC: V.roundMoney(totTTC, dec)
      };
    }

    function buildModalContent() {
      const fmt = (v) => F.formatMoney(v, state.settings);
      const totals = computePoTotals();

      const linesRows = totals.detailed.map((l) => `
        <tr>
          <td style="min-width:210px;">
            <select class="select po-line-prod" data-idx="${l.idx}" style="padding:5px 8px;font-size:12.5px;">
              <option value="" ${!l.productId ? 'selected' : ''}>-- Choisir un produit --</option>
              ${products.map(p => `<option value="${F.esc(p.id)}" ${p.id === l.productId ? 'selected' : ''}>${F.esc(p.name)} (${F.esc(p.sku)})</option>`).join('')}
            </select>
          </td>
          <td style="width:96px;"><input type="number" min="1" step="any" inputmode="numeric" class="input num po-line-qty" data-idx="${l.idx}" value="${l.qty}" style="width:86px;min-width:86px;padding:5px 6px;text-align:center;" /></td>
          <td style="width:130px;"><input type="number" min="0" step="any" inputmode="decimal" class="input num po-line-cost" data-idx="${l.idx}" value="${l.unitCostHT}" style="padding:5px 7px;text-align:right;" /></td>
          <td style="width:82px;"><input type="number" min="0" max="100" step="any" inputmode="decimal" class="input num po-line-vat" data-idx="${l.idx}" value="${l.vatRate}" style="padding:5px 7px;text-align:center;" /></td>
          <td class="text-right money font-semibold" data-po-ltot="${l.idx}">${fmt(l.totalTTC)}</td>
          <td class="text-right">${draft.lines.length > 1 ? `<button type="button" class="btn-icon text-danger po-rm-line" data-idx="${l.idx}">×</button>` : ''}</td>
        </tr>
      `).join('');

      return `
        <form id="po-create-form" class="stack-md">
          ${isEdit && existingPo.status === 'received' ? `
            <div style="padding:10px 12px;border-radius:8px;background:var(--warning-soft);border:1px solid var(--warning-border);font-size:12.5px;color:#92400e;">
              <strong>Commande déjà réceptionnée :</strong> vous pouvez modifier les articles, quantités, coûts ou fournisseur à tout moment. Les écarts de quantités seront automatiquement régularisés en stock IAS 2 et sur la facture fournisseur associée.
            </div>
          ` : ''}
          ${isEdit && existingPo.status === 'cancelled' ? `
            <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--primary-border);font-size:12.5px;">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:var(--primary);">
                <input type="checkbox" id="po-reactivate" ${draft.reactivate ? 'checked' : ''} />
                Réactiver ce bon de commande annulé (repasser en statut « En attente »)
              </label>
            </div>
          ` : ''}

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Fournisseur *</label>
              <select class="select" name="supplierId" id="po-sup" required>
                ${suppliers.map(s => `<option value="${F.esc(s.id)}" ${draft.supplierId === s.id ? 'selected' : ''}>${F.esc(s.name)} (${F.esc(s.code)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Entrepôt de réception</label>
              <select class="select" name="warehouseId" id="po-wh">
                ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${draft.warehouseId === w.id ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">${isEdit ? 'Date cmd / Livraison prévue' : 'Date livraison prévue'}</label>
              ${isEdit ? `
                <div class="row" style="gap:6px;">
                  <input type="date" class="input" name="date" id="po-date" value="${F.esc(draft.date)}" title="Date du bon de commande" />
                  <input type="date" class="input" name="expectedDate" id="po-exp-date" value="${F.esc(draft.expectedDate)}" title="Date livraison prévue" />
                </div>
              ` : `
                <input type="date" class="input" name="expectedDate" id="po-exp-date" value="${F.esc(draft.expectedDate)}" />
              `}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Articles commandés (${draft.lines.length})</div>
              <button type="button" class="btn btn-soft-primary btn-sm" id="po-add-line">+ Ajouter une ligne</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Produit (Saisie assistée)</th><th>Qté</th><th>P.U. Achat HT</th><th>TVA %</th><th class="text-right">Total TTC</th><th></th></tr></thead>
                <tbody id="po-lines-tbody">${linesRows}</tbody>
              </table>
            </div>
            <div style="padding:10px 16px;background:var(--bg-subtle);border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;font-size:13px;">
              ${isEdit ? `<span class="text-muted">Ancien TTC : <strong>${fmt(existingPo.totalTTC)}</strong></span>` : '<span></span>'}
              <div class="row" style="gap:16px;flex-wrap:wrap;">
                <span>HT : <strong class="money" id="po-tot-ht">${fmt(totals.totHT)}</strong></span>
                <span>TVA : <strong class="money" id="po-tot-vat">${fmt(totals.totVAT)}</strong></span>
                <span>Total TTC : <strong class="money text-primary" id="po-tot-ttc" style="font-size:15px;">${fmt(totals.totTTC)}</strong></span>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Instructions / Notes fournisseur</label>
            <input type="text" class="input" name="notes" id="po-notes" value="${F.esc(draft.notes)}" placeholder="Ex: Livraison quai principal avant 16h" />
          </div>
        </form>
      `;
    }

    function openOrRefresh() {
      const fmt = (v) => F.formatMoney(v, state.settings);
      global.Gestock.App.openModal({
        title: isEdit ? `Modifier le Bon de Commande — ${existingPo.number}` : 'Nouveau Bon de Commande Fournisseur (BCF)',
        size: 'modal-lg',
        body: buildModalContent(),
        footer: `
          <button type="button" class="btn btn-secondary" id="po-cancel">Annuler</button>
          <button type="submit" form="po-create-form" class="btn btn-primary">${isEdit ? 'Enregistrer les modifications' : 'Créer le Bon de Commande'}</button>
        `,
        onMount(modalEl) {
          const syncDraftFields = () => {
            const supEl = modalEl.querySelector('#po-sup');
            const whEl = modalEl.querySelector('#po-wh');
            const dEl = modalEl.querySelector('#po-date');
            const expEl = modalEl.querySelector('#po-exp-date');
            const nEl = modalEl.querySelector('#po-notes');
            const reEl = modalEl.querySelector('#po-reactivate');
            if (supEl) draft.supplierId = supEl.value;
            if (whEl) draft.warehouseId = whEl.value;
            if (dEl) draft.date = dEl.value;
            if (expEl) draft.expectedDate = expEl.value;
            if (nEl) draft.notes = nEl.value;
            if (reEl) draft.reactivate = reEl.checked;
          };

          const refreshTotalsInPlace = () => {
            const t = computePoTotals();
            t.detailed.forEach(dl => {
              const cell = modalEl.querySelector(`[data-po-ltot="${dl.idx}"]`);
              if (cell) cell.textContent = fmt(dl.totalTTC);
            });
            const ht = modalEl.querySelector('#po-tot-ht');
            const vat = modalEl.querySelector('#po-tot-vat');
            const ttc = modalEl.querySelector('#po-tot-ttc');
            if (ht) ht.textContent = fmt(t.totHT);
            if (vat) vat.textContent = fmt(t.totVAT);
            if (ttc) ttc.textContent = fmt(t.totTTC);
          };

          modalEl.querySelector('#po-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#po-add-line').addEventListener('click', () => {
            syncDraftFields();
            draft.lines.push({
              productId: '',
              qty: 1,
              unitCostHT: 0,
              vatRate: state.settings.finance.defaultVatRate
            });
            focusPoLineIdx = draft.lines.length - 1;
            openOrRefresh();
          });
          let poPickerToFocus = null;
          modalEl.querySelectorAll('.po-line-prod').forEach(sel => {
            const picker = global.Gestock.App.enhanceProductSelect(sel, {
              products,
              includeDormant: isEdit,
              allowEmpty: true,
              priceMode: 'cost',
              compact: true,
              placeholder: 'Taper nom, SKU ou code-barres...'
            });
            if (picker && Number(sel.dataset.idx) === focusPoLineIdx) {
              poPickerToFocus = picker;
            }
            sel.addEventListener('change', () => {
              syncDraftFields();
              const i = Number(sel.dataset.idx);
              const p = products.find(x => x.id === sel.value);
              if (p) {
                draft.lines[i].productId = p.id;
                draft.lines[i].unitCostHT = p.purchasePriceHT;
                draft.lines[i].vatRate = p.vatRate;
              } else {
                draft.lines[i].productId = '';
                draft.lines[i].unitCostHT = 0;
              }
              focusPoLineIdx = -1;
              openOrRefresh();
            });
          });
          if (poPickerToFocus) {
            focusPoLineIdx = -1;
            setTimeout(() => poPickerToFocus.focus(), 30);
          }
          modalEl.querySelectorAll('.po-line-qty').forEach(inp => {
            inp.addEventListener('input', () => { draft.lines[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value || 1)); refreshTotalsInPlace(); });
            inp.addEventListener('change', () => { syncDraftFields(); draft.lines[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value || 1)); openOrRefresh(); });
          });
          modalEl.querySelectorAll('.po-line-cost').forEach(inp => {
            inp.addEventListener('input', () => { draft.lines[Number(inp.dataset.idx)].unitCostHT = Math.max(0, Number(inp.value || 0)); refreshTotalsInPlace(); });
            inp.addEventListener('change', () => { syncDraftFields(); draft.lines[Number(inp.dataset.idx)].unitCostHT = Math.max(0, Number(inp.value || 0)); openOrRefresh(); });
          });
          modalEl.querySelectorAll('.po-line-vat').forEach(inp => {
            inp.addEventListener('input', () => { draft.lines[Number(inp.dataset.idx)].vatRate = Math.max(0, Number(inp.value || 0)); refreshTotalsInPlace(); });
            inp.addEventListener('change', () => { syncDraftFields(); draft.lines[Number(inp.dataset.idx)].vatRate = Math.max(0, Number(inp.value || 0)); openOrRefresh(); });
          });
          modalEl.querySelectorAll('.po-rm-line').forEach(btn => btn.addEventListener('click', () => {
            syncDraftFields();
            draft.lines.splice(Number(btn.dataset.idx), 1);
            openOrRefresh();
          }));

          modalEl.querySelector('#po-create-form').addEventListener('submit', (e) => {
            e.preventDefault();
            syncDraftFields();
            if (draft.lines.some(l => !l.productId)) {
              global.Gestock.App.toast('Veuillez choisir un produit sur chaque ligne ajoutée (ou supprimer la ligne vide).', 'warning');
              return;
            }
            const t = computePoTotals();
            const supObj = suppliers.find(s => s.id === draft.supplierId);

            const executeSave = () => {
              try {
                if (isEdit) {
                  const updated = Store.updatePurchaseOrder(existingPo.id, {
                    supplierId: draft.supplierId,
                    warehouseId: draft.warehouseId,
                    date: draft.date,
                    expectedDate: draft.expectedDate,
                    notes: draft.notes,
                    reactivate: draft.reactivate,
                    items: draft.lines
                  });
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Bon de commande ${updated.number} modifié avec succès.`, 'success');
                } else {
                  const po = Store.createPurchaseOrder({
                    supplierId: draft.supplierId,
                    warehouseId: draft.warehouseId,
                    expectedDate: draft.expectedDate,
                    notes: draft.notes,
                    items: draft.lines
                  });
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Bon de commande ${po.number} créé.`, 'success');
                }
                global.Gestock.App.renderCurrentView();
              } catch (err) {
                global.Gestock.App.toast(err.message, 'error');
              }
            };

            global.Gestock.App.confirmAction({
              title: isEdit ? `Confirmer la modification de ${existingPo.number}` : 'Confirmer la création du Bon de Commande',
              message: isEdit && existingPo.status === 'received'
                ? `Ce bon de commande est déjà réceptionné. Les écarts de quantités seront automatiquement ajustés en stock IAS 2 et sur la facture fournisseur.`
                : `Voulez-vous enregistrer ce bon de commande (${draft.lines.length} article(s)) ?`,
              details: isEdit ? [
                { label: 'Fournisseur', value: supObj ? supObj.name : '—' },
                { label: 'Ancien Total TTC', value: fmt(existingPo.totalTTC) },
                { label: 'Nouveau Total TTC', value: fmt(t.totTTC) }
              ] : [
                { label: 'Fournisseur', value: supObj ? supObj.name : '—' },
                { label: 'Articles', value: `${draft.lines.length} ligne(s)` },
                { label: 'Total TTC', value: fmt(t.totTTC) }
              ],
              confirmLabel: isEdit ? 'Confirmer la modification' : 'Créer le Bon de Commande',
              onConfirm: executeSave
            });
          });
        }
      });
    }

    openOrRefresh();
  }

  function openReceiveModal(poId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const po = (state.purchaseOrders || []).find(o => o.id === poId);
    if (!po) return;
    const warehouses = state.settings.referentials.warehouses || [];

    const body = `
      <form id="po-rec-form" class="stack-md">
        <div class="spec-item">
          <div class="spec-label">Réception de la commande ${F.esc(po.number)} — ${F.esc(po.supplierName)}</div>
          <div class="text-secondary" style="font-size:12.5px;margin-top:4px;">
            La validation va générer <strong>${po.items.length} entrée(s) en stock</strong>, recalculer automatiquement le <strong>CUMP</strong> et créer les nouvelles <strong>couches FIFO (IAS 2)</strong>.
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Entrepôt de stockage</label>
            <select class="select" name="warehouseId">
              ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${w.id === po.warehouseId ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Préfixe N° de Lot</label>
            <input type="text" class="input mono" name="lotPrefix" value="LOT-${F.todayISO().replace(/-/g, '').slice(2)}" />
          </div>
          <div class="form-group span-2">
            <label class="form-label">Date de péremption DLC / DLUO (optionnel)</label>
            <input type="date" class="input" name="expiryDate" />
          </div>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: `Réceptionner ${po.number}`,
      size: 'modal-sm',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="rec-cancel">Annuler</button>
        <button type="submit" form="po-rec-form" class="btn btn-success">Confirmer la réception en stock</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#rec-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#po-rec-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          global.Gestock.App.confirmAction({
            title: `Confirmer la réception de ${po.number}`,
            message: `Intégrer les ${po.items.length} ligne(s) en stock et recalculer automatiquement le CUMP & les couches FIFO ?`,
            confirmLabel: 'Confirmer la réception',
            confirmClass: 'btn-success',
            onConfirm: () => {
              try {
                Store.receivePurchaseOrder(po.id, {
                  warehouseId: fd.get('warehouseId'),
                  lotPrefix: fd.get('lotPrefix'),
                  expiryDate: fd.get('expiryDate')
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Commande ${po.number} réceptionnée — Stock & CUMP mis à jour !`, 'success');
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

  function openSupplierForm(supplierId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const sup = supplierId ? (state.suppliers || []).find(s => s.id === supplierId) : null;

    const body = `
      <form id="sup-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Raison sociale du fournisseur *</label>
          <input type="text" class="input" name="name" value="${F.esc(sup ? sup.name : '')}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Téléphone</label>
          <input type="text" class="input" name="phone" value="${F.esc(sup ? sup.phone : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" class="input" name="email" value="${F.esc(sup ? sup.email : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">ID Fiscal (NINEA / IFU)</label>
          <input type="text" class="input mono" name="taxId" value="${F.esc(sup ? sup.taxId : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Délai de paiement (jours)</label>
          <input type="number" min="0" class="input num" name="paymentTermDays" value="${sup ? sup.paymentTermDays : 30}" />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Adresse</label>
          <input type="text" class="input" name="address" value="${F.esc(sup ? sup.address : '')}" />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Notes / Conditions</label>
          <textarea class="textarea" name="notes">${F.esc(sup ? sup.notes : '')}</textarea>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: sup ? `Modifier Fournisseur — ${sup.name}` : 'Nouveau Fournisseur',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="sup-cancel">Annuler</button>
        <button type="submit" form="sup-form" class="btn btn-primary">${sup ? 'Enregistrer' : 'Créer le fournisseur'}</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#sup-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#sup-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const payload = Object.fromEntries(new FormData(e.target).entries());
          if (sup) payload.id = sup.id;
          Store.saveSupplier(payload);
          global.Gestock.App.closeModal();
          global.Gestock.App.toast(sup ? 'Fournisseur mis à jour.' : 'Fournisseur ajouté.', 'success');
          global.Gestock.App.renderCurrentView();
        });
      }
    });
  }

  /**
   * MOTEUR DE CALCUL DE COMMANDE MULTI-CRITÈRES (Règles de gestion de stock IAS 2)
   * Permet de combiner : Produits vendus sur période, Seuil Min atteint -> Stock Max,
   * Fournisseur, Niveau de stock (Rupture, Critique, Bas, Sous Max, Stock <= X), Catégorie, Famille, Emplacement.
   */
  function computeCriteriaSuggestions(state, criteria) {
    const V = global.Gestock.Valuation;
    const dec = state.settings.finance.decimals;
    const activeProducts = (state.products || []).filter(p => !p.dormant && p.active !== false);

    // 1. Calcul des quantités déjà en commande (BCF en attente 'sent') par produit
    const onOrderMap = {};
    (state.purchaseOrders || [])
      .filter(po => po.status === 'sent')
      .forEach(po => {
        (po.items || []).forEach(it => {
          onOrderMap[it.productId] = (onOrderMap[it.productId] || 0) + Number(it.qty || 0);
        });
      });

    // 2. Calcul des quantités vendues sur la période sélectionnée
    const soldMap = {};
    (state.invoices || []).forEach(inv => {
      const d = String(inv.date || '').slice(0, 10);
      if (criteria.soldFrom && d < criteria.soldFrom) return;
      if (criteria.soldTo && d > criteria.soldTo) return;
      (inv.items || []).forEach(it => {
        soldMap[it.productId] = (soldMap[it.productId] || 0) + Number(it.qty || 0);
      });
    });

    // Fournisseur sélectionné (résolu par nom pour matcher product.supplier)
    const selectedSup = criteria.supplierFilter && criteria.supplierFilter !== 'ALL'
      ? (state.suppliers || []).find(s => s.id === criteria.supplierFilter)
      : null;

    const results = [];
    activeProducts.forEach(p => {
      // Filtres périmètre (Fournisseur, Catégorie, Famille, Emplacement)
      if (selectedSup) {
        const pSup = String(p.supplier || '').trim().toLowerCase();
        const sName = String(selectedSup.name || '').trim().toLowerCase();
        if (pSup !== sName) return;
      }
      if (criteria.category && criteria.category !== 'ALL' && p.category !== criteria.category) return;
      if (criteria.family && criteria.family !== 'ALL' && (p.family || '') !== criteria.family) return;
      if (criteria.location && criteria.location !== 'ALL' && (p.location || '') !== criteria.location) return;

      const stockQty = Number(p.stockQty || 0);
      const pendingQty = Number(onOrderMap[p.id] || 0);
      const effStock = criteria.deductPendingOrders ? (stockQty + pendingQty) : stockQty;
      const minStock = Number(p.minStock || 0);
      const maxStock = Number(p.maxStock || 0);
      const soldQty = Number(soldMap[p.id] || 0);

      // Évaluation des déclencheurs combinables (ET / OU)
      const triggers = [];
      const reasons = [];

      if (criteria.useMinMax) {
        const hit = effStock <= minStock;
        triggers.push(hit);
        if (hit) reasons.push(`Seuil min atteint (${effStock} ≤ ${minStock})`);
      }

      if (criteria.useSoldPeriod) {
        const minSold = Math.max(1, Number(criteria.minSoldQty || 1));
        const hit = soldQty >= minSold;
        triggers.push(hit);
        if (hit) reasons.push(`Vendu : ${soldQty} u.`);
      }

      if (criteria.useStockLevel) {
        let hit = false;
        const lvl = criteria.stockLevelMode || 'out';
        if (lvl === 'out') { hit = effStock <= 0; if (hit) reasons.push('Rupture (= 0)'); }
        else if (lvl === 'low') { hit = effStock <= minStock; if (hit) reasons.push(`Critique (≤ ${minStock})`); }
        else if (lvl === 'warning') { hit = effStock <= Math.ceil(minStock * 1.25); if (hit) reasons.push('Stock bas (≤ Min+25%)'); }
        else if (lvl === 'below_max') { hit = maxStock > 0 && effStock < maxStock; if (hit) reasons.push(`Sous max (${effStock} < ${maxStock})`); }
        else if (lvl === 'lte_custom') {
          const thr = Math.max(0, Number(criteria.customStockMaxThreshold || 0));
          hit = effStock <= thr;
          if (hit) reasons.push(`Stock ≤ ${thr}`);
        }
        triggers.push(hit);
      }

      // Si au moins un critère déclencheur est coché, appliquer la logique combinée AND / OR
      if (triggers.length > 0) {
        const passed = criteria.combineMode === 'OR'
          ? triggers.some(Boolean)
          : triggers.every(Boolean);
        if (!passed) return;
      }

      // Calcul de la quantité recommandée selon la règle de gestion de stock
      const coef = Math.max(0.1, Number(criteria.safetyCoef || 1));
      const toMaxQty = maxStock > 0 ? Math.max(0, maxStock - effStock) : Math.max(1, (minStock > 0 ? minStock * 2 : 10) - effStock);
      const soldReplQty = soldQty > 0 ? Math.ceil(soldQty * coef) : 0;

      let suggestedQty = 0;
      if (criteria.qtyRule === 'sold_repl') {
        suggestedQty = soldReplQty > 0 ? soldReplQty : toMaxQty;
      } else if (criteria.qtyRule === 'max_both') {
        suggestedQty = Math.max(toMaxQty, soldReplQty);
      } else {
        // 'fill_to_max' par défaut : ramener exactement au stock maximum
        suggestedQty = toMaxQty;
      }

      // Règle stricte de gestion de stock : ne pas dépasser le stock max si plafonnement actif
      if (criteria.capAtMaxStock && maxStock > 0) {
        const headroom = Math.max(0, maxStock - effStock);
        suggestedQty = Math.min(suggestedQty, headroom);
      }

      suggestedQty = Math.round(suggestedQty);
      if (suggestedQty <= 0) return;

      const unitCostHT = Number(p.purchasePriceHT || p.cump || 0);
      const vatRate = Number(p.vatRate != null ? p.vatRate : state.settings.finance.defaultVatRate);
      const calc = V.computeLineAmounts(unitCostHT, suggestedQty, 0, vatRate, dec);

      results.push({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        supplier: p.supplier || '—',
        unit: p.unit || 'PCE',
        stockQty,
        pendingQty,
        effStock,
        minStock,
        maxStock,
        soldQty,
        reasons,
        qty: suggestedQty,
        unitCostHT,
        vatRate,
        totalTTC: calc.totalTTC,
        selected: true
      });
    });

    return results.sort((a, b) => (a.effStock - b.effStock) || (b.soldQty - a.soldQty));
  }

  /**
   * MODALE ASSISTANT BON DE COMMANDE MULTI-CRITÈRES COMBINABLES
   */
  function openCriteriaOrderModal() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const suppliers = state.suppliers || [];
    const warehouses = state.settings.referentials.warehouses || [];
    const ref = state.settings.referentials;
    const today = F.todayISO();

    if (suppliers.length === 0) {
      global.Gestock.App.toast('Créez d\'abord un fournisseur dans l\'onglet Fournisseurs.', 'warning');
      return;
    }

    const criteria = {
      targetSupplierId: suppliers[0].id,
      warehouseId: warehouses[0] ? warehouses[0].id : '',
      supplierFilter: 'ALL',
      category: 'ALL',
      family: 'ALL',
      location: 'ALL',
      useMinMax: true,
      useSoldPeriod: false,
      soldFrom: F.addDaysISO(today, -30),
      soldTo: today,
      minSoldQty: 1,
      useStockLevel: false,
      stockLevelMode: 'out', // 'out' | 'low' | 'warning' | 'below_max' | 'lte_custom'
      customStockMaxThreshold: 10,
      combineMode: 'AND', // 'AND' | 'OR'
      qtyRule: 'fill_to_max', // 'fill_to_max' | 'sold_repl' | 'max_both'
      safetyCoef: 1,
      deductPendingOrders: true,
      capAtMaxStock: true
    };

    let currentRows = [];

    function recalcRows() {
      const prevMap = {};
      currentRows.forEach(r => { prevMap[r.productId] = { selected: r.selected, qty: r.qty, qtyEdited: r.qtyEdited }; });
      currentRows = computeCriteriaSuggestions(Store.getState(), criteria).map(r => {
        const prev = prevMap[r.productId];
        if (prev) {
          if (prev.selected === false) r.selected = false;
          if (prev.qtyEdited) {
            r.qty = prev.qty;
            r.qtyEdited = true;
            const V = global.Gestock.Valuation;
            r.totalTTC = V.computeLineAmounts(r.unitCostHT, r.qty, 0, r.vatRate, Store.getState().settings.finance.decimals).totalTTC;
          }
        }
        return r;
      });
    }

    function drawModal() {
      const stNow = Store.getState();
      const fmt = (v) => F.formatMoney(v, stNow.settings);
      recalcRows();
      const selectedRows = currentRows.filter(r => r.selected && r.qty > 0);
      const totalTTC = selectedRows.reduce((s, r) => s + Number(r.totalTTC || 0), 0);
      const totalUnits = selectedRows.reduce((s, r) => s + Number(r.qty || 0), 0);

      global.Gestock.App.openModal({
        title: 'Générer un Bon de Commande par Critères de Stock',
        size: 'modal-xl',
        body: `
          <div class="stack-md">
            <!-- Périmètre & Fournisseur -->
            <div class="pf-section">
              <div class="pf-section-title">1. Périmètre &amp; Destinataire de la Commande</div>
              <div class="form-grid-3">
                <div class="form-group">
                  <label class="form-label">Fournisseur du Bon de Commande *</label>
                  <select class="select" id="crit-target-sup">
                    ${suppliers.map(s => `<option value="${F.esc(s.id)}" ${criteria.targetSupplierId === s.id ? 'selected' : ''}>${F.esc(s.name)} (${F.esc(s.code)})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Filtrer sur les produits du fournisseur</label>
                  <select class="select" id="crit-sup-filter">
                    <option value="ALL" ${criteria.supplierFilter === 'ALL' ? 'selected' : ''}>Tous les fournisseurs du catalogue</option>
                    ${suppliers.map(s => `<option value="${F.esc(s.id)}" ${criteria.supplierFilter === s.id ? 'selected' : ''}>Uniquement : ${F.esc(s.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Entrepôt de réception</label>
                  <select class="select" id="crit-wh">
                    ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${criteria.warehouseId === w.id ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Catégorie</label>
                  <select class="select" id="crit-cat">
                    <option value="ALL">Toutes catégories</option>
                    ${(ref.categories || []).map(c => `<option value="${F.esc(c)}" ${criteria.category === c ? 'selected' : ''}>${F.esc(c)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Famille</label>
                  <select class="select" id="crit-fam">
                    <option value="ALL">Toutes familles</option>
                    ${(ref.families || []).map(f => `<option value="${F.esc(f)}" ${criteria.family === f ? 'selected' : ''}>${F.esc(f)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Emplacement Rayon</label>
                  <select class="select" id="crit-loc">
                    <option value="ALL">Tous emplacements</option>
                    ${(ref.locations || []).map(l => `<option value="${F.esc(l)}" ${criteria.location === l ? 'selected' : ''}>${F.esc(l)}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>

            <!-- Critères combinables & Règles de gestion de stock -->
            <div class="pf-section">
              <div class="row-between" style="flex-wrap:wrap;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                <div class="pf-section-title" style="border:none;padding:0;">2. Critères Combinables &amp; Règles de Gestion de Stock</div>
                <div class="row" style="gap:6px;font-size:12px;">
                  <span class="text-muted">Combinaison :</span>
                  <button type="button" class="pill ${criteria.combineMode === 'AND' ? 'active' : ''}" data-crit-comb="AND">ET (Tous les critères cochés)</button>
                  <button type="button" class="pill ${criteria.combineMode === 'OR' ? 'active' : ''}" data-crit-comb="OR">OU (Au moins un critère)</button>
                </div>
              </div>

              <div class="grid-3" style="gap:10px;">
                <!-- Critère A : Seuil Min -> Stock Max -->
                <div style="padding:10px 12px;border-radius:8px;border:1px solid ${criteria.useMinMax ? 'var(--primary)' : 'var(--border)'};background:${criteria.useMinMax ? 'var(--primary-soft)' : 'var(--bg-subtle)'};">
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13px;">
                    <input type="checkbox" id="crit-use-minmax" ${criteria.useMinMax ? 'checked' : ''} />
                    Seuil Mini atteint → Stock Maxi
                  </label>
                  <div class="text-muted" style="font-size:11.5px;margin-top:4px;">Retient les produits dont le stock effectif ≤ seuil minimum pour les ramener au stock maximum.</div>
                </div>

                <!-- Critère B : Produits vendus sur une période -->
                <div style="padding:10px 12px;border-radius:8px;border:1px solid ${criteria.useSoldPeriod ? 'var(--primary)' : 'var(--border)'};background:${criteria.useSoldPeriod ? 'var(--primary-soft)' : 'var(--bg-subtle)'};">
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13px;">
                    <input type="checkbox" id="crit-use-sold" ${criteria.useSoldPeriod ? 'checked' : ''} />
                    Produits vendus sur une période
                  </label>
                  ${criteria.useSoldPeriod ? `
                    <div class="stack-sm" style="margin-top:8px;">
                      <div class="row" style="gap:5px;">
                        <input type="date" class="input" id="crit-sfrom" value="${F.esc(criteria.soldFrom)}" style="padding:4px 6px;font-size:12px;" />
                        <input type="date" class="input" id="crit-sto" value="${F.esc(criteria.soldTo)}" style="padding:4px 6px;font-size:12px;" />
                      </div>
                      <div class="row" style="gap:6px;font-size:11.5px;">
                        <span>Qté min vendue :</span>
                        <input type="number" min="1" class="input num" id="crit-minsold" value="${criteria.minSoldQty}" style="width:70px;padding:3px 6px;font-size:12px;" />
                      </div>
                    </div>
                  ` : '<div class="text-muted" style="font-size:11.5px;margin-top:4px;">Réapprovisionne les articles ayant enregistré des ventes sur une période donnée.</div>'}
                </div>

                <!-- Critère C : Niveau de stock -->
                <div style="padding:10px 12px;border-radius:8px;border:1px solid ${criteria.useStockLevel ? 'var(--primary)' : 'var(--border)'};background:${criteria.useStockLevel ? 'var(--primary-soft)' : 'var(--bg-subtle)'};">
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13px;">
                    <input type="checkbox" id="crit-use-level" ${criteria.useStockLevel ? 'checked' : ''} />
                    Agir sur le niveau de stock
                  </label>
                  ${criteria.useStockLevel ? `
                    <div class="stack-sm" style="margin-top:8px;">
                      <select class="select" id="crit-lvl-mode" data-no-assist="1" style="padding:4px 7px;font-size:12px;">
                        <option value="out" ${criteria.stockLevelMode === 'out' ? 'selected' : ''}>Rupture totale (Stock = 0)</option>
                        <option value="low" ${criteria.stockLevelMode === 'low' ? 'selected' : ''}>Stock critique (≤ Seuil Min)</option>
                        <option value="warning" ${criteria.stockLevelMode === 'warning' ? 'selected' : ''}>Stock bas (≤ Min + 25%)</option>
                        <option value="below_max" ${criteria.stockLevelMode === 'below_max' ? 'selected' : ''}>Tout stock sous le Max (&lt; Max)</option>
                        <option value="lte_custom" ${criteria.stockLevelMode === 'lte_custom' ? 'selected' : ''}>Stock ≤ seuil personnalisé</option>
                      </select>
                      ${criteria.stockLevelMode === 'lte_custom' ? `
                        <div class="row" style="gap:6px;font-size:11.5px;">
                          <span>Stock ≤</span>
                          <input type="number" min="0" class="input num" id="crit-custom-thr" value="${criteria.customStockMaxThreshold}" style="width:76px;padding:3px 6px;font-size:12px;" />
                        </div>
                      ` : ''}
                    </div>
                  ` : '<div class="text-muted" style="font-size:11.5px;margin-top:4px;">Cible rupture, stock critique, stock bas, sous le max ou seuil personnalisé.</div>'}
                </div>
              </div>

              <!-- Règles de calcul des quantités -->
              <div class="form-grid-3" style="padding-top:6px;border-top:1px dashed var(--border);">
                <div class="form-group">
                  <label class="form-label">Règle de calcul des quantités</label>
                  <select class="select" id="crit-qty-rule" data-no-assist="1">
                    <option value="fill_to_max" ${criteria.qtyRule === 'fill_to_max' ? 'selected' : ''}>Ramener au Stock Maximum (Max − Stock eff.)</option>
                    <option value="sold_repl" ${criteria.qtyRule === 'sold_repl' ? 'selected' : ''}>Remplacer les ventes de la période (× coef.)</option>
                    <option value="max_both" ${criteria.qtyRule === 'max_both' ? 'selected' : ''}>Optimal : Max(Complément Max, Ventes période)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Coefficient de sécurité (ventes)</label>
                  <input type="number" min="0.5" max="5" step="0.1" class="input num" id="crit-coef" value="${criteria.safetyCoef}" />
                </div>
                <div class="form-group" style="justify-content:center;gap:6px;">
                  <label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;">
                    <input type="checkbox" id="crit-deduct-pending" ${criteria.deductPendingOrders ? 'checked' : ''} />
                    Déduire les commandes déjà en attente (BCF)
                  </label>
                  <label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;">
                    <input type="checkbox" id="crit-cap-max" ${criteria.capAtMaxStock ? 'checked' : ''} />
                    Plafonner strictement au Stock Maximum
                  </label>
                </div>
              </div>
            </div>

            <!-- Aperçu des articles proposés -->
            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Produits proposés à la commande (${selectedRows.length} / ${currentRows.length} sélectionné(s))</div>
                  <div class="text-muted" style="font-size:12px;">Total : <strong>${totalUnits}</strong> unité(s) · Montant estimé TTC : <strong class="money text-primary">${fmt(totalTTC)}</strong></div>
                </div>
                <div class="row" style="gap:6px;">
                  <button type="button" class="btn btn-ghost btn-sm" id="crit-sel-all">Tout cocher</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="crit-sel-none">Tout décocher</button>
                </div>
              </div>
              <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
                <table class="table">
                  <thead>
                    <tr>
                      <th style="width:34px;"></th>
                      <th>Produit &amp; Critères déclenchés</th>
                      <th>Fournisseur</th>
                      <th class="text-right">Stock + En cmd</th>
                      <th class="text-center">Min / Max</th>
                      <th class="text-right">Vendus</th>
                      <th style="width:95px;">Qté à cmd</th>
                      <th class="text-right">P.U. Achat HT</th>
                      <th class="text-right">Total TTC</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${currentRows.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:26px;">Aucun produit ne correspond à cette combinaison de critères (ou tous les stocks sont déjà au maximum).</td></tr>' : currentRows.map((r, idx) => `
                      <tr style="${!r.selected ? 'opacity:0.5;' : ''}">
                        <td><input type="checkbox" class="crit-row-chk" data-idx="${idx}" ${r.selected ? 'checked' : ''} /></td>
                        <td>
                          <div class="font-semibold">${F.esc(r.name)} <span class="mono text-muted" style="font-size:11px;">(${F.esc(r.sku)})</span></div>
                          <div class="text-primary" style="font-size:11px;">${F.esc(r.reasons.join(' · ') || 'Périmètre sélectionné')}</div>
                        </td>
                        <td class="text-secondary" style="font-size:12px;">${F.esc(r.supplier)}</td>
                        <td class="text-right num">
                          <strong>${r.stockQty}</strong>${r.pendingQty > 0 ? ` <span class="text-info">(+${r.pendingQty})</span>` : ''}
                        </td>
                        <td class="text-center num text-muted">${r.minStock} / ${r.maxStock || '—'}</td>
                        <td class="text-right num font-semibold">${r.soldQty}</td>
                        <td><input type="number" min="1" class="input num crit-row-qty" data-idx="${idx}" value="${r.qty}" style="padding:4px 6px;" /></td>
                        <td class="text-right money">${fmt(r.unitCostHT)}</td>
                        <td class="text-right money font-semibold">${fmt(r.totalTTC)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        `,
        footer: `
          <button type="button" class="btn btn-secondary" id="crit-cancel">Annuler</button>
          <button type="button" class="btn btn-primary" id="crit-generate" ${selectedRows.length === 0 ? 'disabled' : ''}>Préparer le Bon de Commande (${selectedRows.length} art. · ${fmt(totalTTC)}) →</button>
        `,
        onMount(modalEl) {
          const bindVal = (sel, key, transform) => {
            const el = modalEl.querySelector(sel);
            if (!el) return;
            el.addEventListener('change', () => {
              criteria[key] = transform ? transform(el) : el.value;
              if (key === 'supplierFilter' && criteria.supplierFilter !== 'ALL') {
                criteria.targetSupplierId = criteria.supplierFilter;
              }
              drawModal();
            });
          };
          bindVal('#crit-target-sup', 'targetSupplierId');
          bindVal('#crit-sup-filter', 'supplierFilter');
          bindVal('#crit-wh', 'warehouseId');
          bindVal('#crit-cat', 'category');
          bindVal('#crit-fam', 'family');
          bindVal('#crit-loc', 'location');
          bindVal('#crit-use-minmax', 'useMinMax', el => el.checked);
          bindVal('#crit-use-sold', 'useSoldPeriod', el => el.checked);
          bindVal('#crit-sfrom', 'soldFrom');
          bindVal('#crit-sto', 'soldTo');
          bindVal('#crit-minsold', 'minSoldQty', el => Math.max(1, Number(el.value || 1)));
          bindVal('#crit-use-level', 'useStockLevel', el => el.checked);
          bindVal('#crit-lvl-mode', 'stockLevelMode');
          bindVal('#crit-custom-thr', 'customStockMaxThreshold', el => Math.max(0, Number(el.value || 0)));
          bindVal('#crit-qty-rule', 'qtyRule');
          bindVal('#crit-coef', 'safetyCoef', el => Math.max(0.1, Number(el.value || 1)));
          bindVal('#crit-deduct-pending', 'deductPendingOrders', el => el.checked);
          bindVal('#crit-cap-max', 'capAtMaxStock', el => el.checked);

          modalEl.querySelectorAll('[data-crit-comb]').forEach(btn => {
            btn.addEventListener('click', () => { criteria.combineMode = btn.dataset.critComb; drawModal(); });
          });
          modalEl.querySelector('#crit-sel-all').addEventListener('click', () => { currentRows.forEach(r => { r.selected = true; }); drawModal(); });
          modalEl.querySelector('#crit-sel-none').addEventListener('click', () => { currentRows.forEach(r => { r.selected = false; }); drawModal(); });

          modalEl.querySelectorAll('.crit-row-chk').forEach(chk => {
            chk.addEventListener('change', () => {
              currentRows[Number(chk.dataset.idx)].selected = chk.checked;
              drawModal();
            });
          });
          modalEl.querySelectorAll('.crit-row-qty').forEach(inp => {
            inp.addEventListener('change', () => {
              const r = currentRows[Number(inp.dataset.idx)];
              if (r) {
                r.qty = Math.max(1, Number(inp.value || 1));
                r.qtyEdited = true;
                const V = global.Gestock.Valuation;
                r.totalTTC = V.computeLineAmounts(r.unitCostHT, r.qty, 0, r.vatRate, stNow.settings.finance.decimals).totalTTC;
              }
              drawModal();
            });
          });

          modalEl.querySelector('#crit-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#crit-generate').addEventListener('click', () => {
            const chosen = currentRows.filter(r => r.selected && r.qty > 0);
            if (chosen.length === 0) return;
            const summaryParts = [];
            if (criteria.useMinMax) summaryParts.push('Seuil Min → Stock Max');
            if (criteria.useSoldPeriod) summaryParts.push(`Vendus du ${F.formatDate(criteria.soldFrom)} au ${F.formatDate(criteria.soldTo)}`);
            if (criteria.useStockLevel) summaryParts.push(`Niveau stock (${criteria.stockLevelMode})`);
            const autoNotes = `Commande générée par critères (${criteria.combineMode}) : ${summaryParts.join(' + ') || 'Réapprovisionnement ciblé'}`;

            openPurchaseOrderModal(null, {
              supplierId: criteria.targetSupplierId,
              warehouseId: criteria.warehouseId,
              notes: autoNotes,
              lines: chosen.map(r => ({
                productId: r.productId,
                qty: r.qty,
                unitCostHT: r.unitCostHT,
                vatRate: r.vatRate
              }))
            });
          });
        }
      });
    }

    drawModal();
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Purchases = { render, openPurchaseOrderModal, openCriteriaOrderModal, computeCriteriaSuggestions };
})(window);
