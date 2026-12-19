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
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-exp-po-csv">Exporter CSV</button>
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

  function openPurchaseOrderModal(existingPo = null) {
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
      supplierId: existingPo ? existingPo.supplierId : (suppliers[0] ? suppliers[0].id : ''),
      warehouseId: existingPo ? existingPo.warehouseId : (warehouses[0] ? warehouses[0].id : ''),
      date: existingPo ? existingPo.date : F.todayISO(),
      expectedDate: existingPo ? existingPo.expectedDate : F.addDaysISO(F.todayISO(), 5),
      notes: existingPo ? (existingPo.notes || '') : '',
      reactivate: false,
      lines: existingPo
        ? (existingPo.items || []).map(it => ({
            productId: it.productId,
            qty: Number(it.qty || 1),
            unitCostHT: Number(it.unitCostHT || 0),
            vatRate: Number(it.vatRate != null ? it.vatRate : state.settings.finance.defaultVatRate)
          }))
        : [
            {
              productId: activeProducts[0] ? activeProducts[0].id : '',
              qty: 10,
              unitCostHT: activeProducts[0] ? activeProducts[0].purchasePriceHT : 0,
              vatRate: activeProducts[0] ? activeProducts[0].vatRate : state.settings.finance.defaultVatRate
            }
          ]
    };

    function computePoTotals() {
      const V = global.Gestock.Valuation;
      const dec = state.settings.finance.decimals;
      let totHT = 0, totVAT = 0, totTTC = 0;
      const detailed = draft.lines.map((l, idx) => {
        const calc = V.computeLineAmounts(l.unitCostHT, l.qty, 0, l.vatRate, dec);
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
          <td style="min-width:200px;">
            <select class="select po-line-prod" data-idx="${l.idx}" style="padding:5px 8px;font-size:12.5px;">
              ${products.map(p => `<option value="${F.esc(p.id)}" ${p.id === l.productId ? 'selected' : ''}>${F.esc(p.name)} (${F.esc(p.sku)})</option>`).join('')}
            </select>
          </td>
          <td style="width:90px;"><input type="number" min="1" step="any" inputmode="numeric" class="input num po-line-qty" data-idx="${l.idx}" value="${l.qty}" style="padding:5px 7px;" /></td>
          <td style="width:130px;"><input type="number" min="0" step="any" inputmode="decimal" class="input num po-line-cost" data-idx="${l.idx}" value="${l.unitCostHT}" style="padding:5px 7px;" /></td>
          <td style="width:82px;"><input type="number" min="0" max="100" step="any" inputmode="decimal" class="input num po-line-vat" data-idx="${l.idx}" value="${l.vatRate}" style="padding:5px 7px;" /></td>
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
            const p = activeProducts[0] || products[0];
            draft.lines.push({ productId: p ? p.id : '', qty: 5, unitCostHT: p ? p.purchasePriceHT : 0, vatRate: p ? p.vatRate : state.settings.finance.defaultVatRate });
            openOrRefresh();
          });
          modalEl.querySelectorAll('.po-line-prod').forEach(sel => {
            global.Gestock.App.enhanceProductSelect(sel, {
              products,
              includeDormant: isEdit,
              priceMode: 'cost',
              compact: true,
              placeholder: 'Rechercher un produit (nom, SKU, code-barres)...'
            });
            sel.addEventListener('change', () => {
              syncDraftFields();
              const i = Number(sel.dataset.idx);
              const p = products.find(x => x.id === sel.value);
              if (p) { draft.lines[i].productId = p.id; draft.lines[i].unitCostHT = p.purchasePriceHT; draft.lines[i].vatRate = p.vatRate; }
              openOrRefresh();
            });
          });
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

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Purchases = { render, openPurchaseOrderModal };
})(window);
