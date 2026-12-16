/**
 * GeStock Pro — Module Gestion des Stocks IAS 2
 * Onglets : Journal des Mouvements, Transferts Inter-Sites (dès > 1 site), Valorisation IAS 2 (CUMP / FIFO)
 */
(function (global) {
  'use strict';

  let activeTab = 'movements';
  let typeFilter = 'ALL';

  const transferDraft = {
    fromWarehouseId: '',
    toWarehouseId: '',
    reason: '',
    lines: []
  };

  function render(container) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const method = state.settings.finance.valuationMethod || 'CUMP';
    const fmt = (v) => F.formatMoney(v, state.settings);

    const activeProducts = Store.getActiveProducts();
    const warehouses = state.settings.referentials.warehouses || [];
    const hasMultiSites = warehouses.length > 1;
    const transfers = state.stockTransfers || [];

    if (activeTab === 'transfers' && !hasMultiSites) activeTab = 'movements';

    const totalCump = activeProducts.reduce((s, p) => s + V.getProductStockValue(p, 'CUMP'), 0);
    const totalFifo = activeProducts.reduce((s, p) => s + V.getProductStockValue(p, 'FIFO'), 0);

    let bodyHtml = '';

    if (activeTab === 'movements') {
      const mvts = state.stockMovements.filter(m => typeFilter === 'ALL' || m.type === typeFilter);
      bodyHtml = `
        <div class="stack-md">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="pill-bar">
              <button class="pill ${typeFilter === 'ALL' ? 'active' : ''}" data-mtype="ALL">Tous (${state.stockMovements.length})</button>
              <button class="pill ${typeFilter === 'IN' ? 'active' : ''}" data-mtype="IN">Entrées (Achats)</button>
              <button class="pill ${typeFilter === 'OUT' ? 'active' : ''}" data-mtype="OUT">Sorties (Ventes/Pertes)</button>
              <button class="pill ${typeFilter === 'ADJUST' ? 'active' : ''}" data-mtype="ADJUST">Ajustements</button>
              <button class="pill ${typeFilter === 'TRANSFER' ? 'active' : ''}" data-mtype="TRANSFER">Transferts</button>
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-export-mvts">Exporter CSV</button>
              ${Store.hasPermission('stock:create') ? '<button class="btn btn-success btn-sm" id="btn-stock-in">+ Entrée en stock</button>' : ''}
              ${Store.hasPermission('stock:create') ? '<button class="btn btn-soft-danger btn-sm" id="btn-stock-out">− Sortie / Perte</button>' : ''}
            </div>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Mouvement</th>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Produit</th>
                    <th>Motif / Pièce</th>
                    <th>Opérateur</th>
                    <th class="text-right">Quantité</th>
                    <th class="text-right">Coût Unit. HT</th>
                    <th class="text-right">Valeur HT</th>
                    <th class="text-right">Stock Après</th>
                  </tr>
                </thead>
                <tbody>
                  ${mvts.length === 0 ? '<tr><td colspan="10" class="text-center text-muted" style="padding:32px;">Aucun mouvement enregistré.</td></tr>' : mvts.map(m => {
                    const b = m.type === 'IN' ? 'badge-success' : (m.type === 'OUT' ? 'badge-danger' : (m.type === 'TRANSFER' ? 'badge-purple' : 'badge-info'));
                    return `
                      <tr>
                        <td class="mono font-semibold">${F.esc(m.number)}</td>
                        <td>${F.formatDate(m.date)}</td>
                        <td><span class="badge ${b}">${F.esc(m.type)}</span></td>
                        <td><strong>${F.esc(m.productName)}</strong><div class="text-muted mono" style="font-size:11px;">${F.esc(m.sku)}</div></td>
                        <td>${F.esc(m.reason)} ${m.refDoc ? '<span class="mono text-muted">(' + F.esc(m.refDoc) + ')</span>' : ''}</td>
                        <td class="text-secondary">${F.esc(m.user || '—')}</td>
                        <td class="text-right num font-bold ${m.qty >= 0 ? 'text-success' : 'text-danger'}">${m.qty > 0 ? '+' + m.qty : m.qty}</td>
                        <td class="text-right money">${fmt(m.unitCostHT)}</td>
                        <td class="text-right money font-semibold">${fmt(m.totalCostHT)}</td>
                        <td class="text-right num">${m.stockAfter}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'transfers' && hasMultiSites) {
      if (!transferDraft.fromWarehouseId || !warehouses.find(w => w.id === transferDraft.fromWarehouseId)) {
        const storage = warehouses.find(w => w.type === 'storage') || warehouses[0];
        transferDraft.fromWarehouseId = storage.id;
      }
      if (!transferDraft.toWarehouseId || transferDraft.toWarehouseId === transferDraft.fromWarehouseId) {
        const other = warehouses.find(w => w.id !== transferDraft.fromWarehouseId) || warehouses[0];
        transferDraft.toWarehouseId = other.id;
      }
      if (transferDraft.lines.length === 0 && activeProducts.length > 0) {
        transferDraft.lines.push({ productId: activeProducts[0].id, qty: 1 });
      }

      bodyHtml = `
        <div class="stack-lg">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Nouveau Bon de Transfert Inter-Sites (${warehouses.length} sites actifs)</div>
                <div class="text-muted" style="font-size:12px;">Transférez un ou plusieurs produits d'un site de stockage vers le site de vente (ou entre dépôts) avec traçabilité complète.</div>
              </div>
              <span class="badge badge-purple mono">${F.esc(state.settings.numbering.transferPrefix || 'TRF-2026-')}${String(state.settings.numbering.nextTransferNumber || 1).padStart(4, '0')}</span>
            </div>
            <div class="card-body stack-md">
              <div class="form-grid-3">
                <div class="form-group">
                  <label class="form-label">Site Source *</label>
                  <select class="select" id="trf-from">
                    ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${w.id === transferDraft.fromWarehouseId ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)} (${w.type === 'sale' ? 'Vente' : 'Stockage'})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Site Destination *</label>
                  <select class="select" id="trf-to">
                    ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${w.id === transferDraft.toWarehouseId ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)} (${w.type === 'sale' ? 'Vente' : 'Stockage'})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Motif du transfert *</label>
                  <input type="text" class="input" id="trf-reason" value="${F.esc(transferDraft.reason)}" placeholder="Ex: Réapprovisionnement magasin vente" />
                </div>
              </div>

              <div class="card">
                <div class="card-header">
                  <div class="card-title">Produits à transférer (${transferDraft.lines.length})</div>
                  <button type="button" class="btn btn-soft-primary btn-sm" id="trf-add-line">+ Ajouter produit</button>
                </div>
                <div class="table-wrap">
                  <table class="table">
                    <thead><tr><th>Produit</th><th class="text-right">Dispo Site Source</th><th style="width:120px;">Qté à transférer</th><th class="text-right">Valeur IAS 2</th><th></th></tr></thead>
                    <tbody>
                      ${transferDraft.lines.map((l, idx) => {
                        const p = activeProducts.find(x => x.id === l.productId) || activeProducts[0];
                        const avail = p && p.warehouseStock ? Number(p.warehouseStock[transferDraft.fromWarehouseId] || 0) : 0;
                        const val = p ? Math.round(Number(l.qty || 0) * Number(p.cump || 0)) : 0;
                        return `
                          <tr>
                            <td>
                              <select class="select trf-prod" data-idx="${idx}" style="padding:5px 8px;">
                                ${activeProducts.map(ap => `<option value="${F.esc(ap.id)}" ${p && ap.id === p.id ? 'selected' : ''}>${F.esc(ap.name)} (${F.esc(ap.sku)})</option>`).join('')}
                              </select>
                            </td>
                            <td class="text-right num font-semibold ${avail < Number(l.qty) ? 'text-danger' : 'text-success'}">${avail} ${p ? F.esc(p.unit) : ''}</td>
                            <td><input type="number" min="1" class="input num trf-qty" data-idx="${idx}" value="${l.qty}" style="padding:5px 8px;" /></td>
                            <td class="text-right money">${fmt(val)}</td>
                            <td class="text-right">${transferDraft.lines.length > 1 ? `<button type="button" class="btn-icon text-danger trf-rm" data-idx="${idx}">×</button>` : ''}</td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
                <div style="padding:10px 16px;background:var(--bg-subtle);border-top:1px solid var(--border);display:flex;justify-content:flex-end;">
                  <button type="button" class="btn btn-primary" id="trf-submit">Valider le Transfert Inter-Sites</button>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Historique Complet des Transferts Inter-Sites (${transfers.length})</div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>N° Bon</th><th>Date</th><th>Source → Destination</th><th>Motif</th><th>Opérateur</th><th class="text-right">Produits / Qté</th><th class="text-right">Valeur IAS 2</th><th class="text-right">Bon A4</th></tr></thead>
                <tbody>
                  ${transfers.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:24px;">Aucun transfert inter-sites enregistré.</td></tr>' : transfers.map(t => `
                    <tr>
                      <td class="mono font-bold">${F.esc(t.number)}</td>
                      <td>${F.formatDate(t.date)}</td>
                      <td><strong>${F.esc(t.fromWarehouseName)}</strong> → <strong class="text-primary">${F.esc(t.toWarehouseName)}</strong></td>
                      <td>${F.esc(t.reason)}</td>
                      <td>${F.esc(t.user || '—')}</td>
                      <td class="text-right num">${(t.lines || []).length} art. · <strong>${t.totalQty}</strong> u.</td>
                      <td class="text-right money font-semibold">${fmt(t.totalValueHT)}</td>
                      <td class="text-right"><button class="btn btn-soft-primary btn-sm" data-print-trf="${F.esc(t.id)}">Imprimer A4</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'valuation') {
      bodyHtml = `
        <div class="stack-md">
          <div class="grid-3">
            <div class="kpi-card"><div class="kpi-label">Méthode active (Norme IAS 2)</div><div class="kpi-value text-primary">${F.esc(method)}</div><div class="kpi-sub">Configurable dans Paramètres Généraux</div></div>
            <div class="kpi-card"><div class="kpi-label">Valorisation Totale CUMP</div><div class="kpi-value money">${fmt(totalCump)}</div><div class="kpi-sub">Coût Unitaire Moyen Pondéré (produits actifs)</div></div>
            <div class="kpi-card"><div class="kpi-label">Valorisation Totale FIFO</div><div class="kpi-value money">${fmt(totalFifo)}</div><div class="kpi-sub">Premier Entré, Premier Sorti (PEPS)</div></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">État de Valorisation des Stocks Actifs (IAS 2 / SYSCOHADA)</div>
              <button class="btn btn-secondary btn-sm" id="btn-export-val">Exporter CSV</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr><th>SKU</th><th>Produit</th><th class="text-right">Stock</th><th class="text-right">CUMP HT</th><th class="text-right">Valeur CUMP</th><th class="text-right">Valeur FIFO</th><th class="text-right">Valeur Vente HT</th><th class="text-right">Marge Potentielle</th></tr>
                </thead>
                <tbody>
                  ${activeProducts.map(p => {
                    const vc = V.getProductStockValue(p, 'CUMP');
                    const vf = V.getProductStockValue(p, 'FIFO');
                    const vnr = Math.round(p.stockQty * p.salePriceHT);
                    const activeVal = method === 'FIFO' ? vf : vc;
                    return `
                      <tr>
                        <td class="mono">${F.esc(p.sku)}</td>
                        <td class="font-semibold">${F.esc(p.name)}</td>
                        <td class="text-right num">${p.stockQty} ${F.esc(p.unit)}</td>
                        <td class="text-right money">${fmt(p.cump)}</td>
                        <td class="text-right money ${method === 'CUMP' ? 'font-bold text-primary' : ''}">${fmt(vc)}</td>
                        <td class="text-right money ${method === 'FIFO' ? 'font-bold text-primary' : ''}">${fmt(vf)}</td>
                        <td class="text-right money">${fmt(vnr)}</td>
                        <td class="text-right money text-success font-semibold">${fmt(vnr - activeVal)}</td>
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
        <div class="tabs">
          <button class="tab-btn ${activeTab === 'movements' ? 'active' : ''}" data-stab="movements">Journal des Mouvements</button>
          ${hasMultiSites ? `<button class="tab-btn ${activeTab === 'transfers' ? 'active' : ''}" data-stab="transfers">Transferts Inter-Sites (${transfers.length})</button>` : ''}
          <button class="tab-btn ${activeTab === 'valuation' ? 'active' : ''}" data-stab="valuation">Valorisation IAS 2 (CUMP / FIFO)</button>
        </div>
        <div>${bodyHtml}</div>
      </div>
    `;

    container.querySelectorAll('[data-stab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.stab; render(container); }));
    container.querySelectorAll('[data-mtype]').forEach(b => b.addEventListener('click', () => { typeFilter = b.dataset.mtype; render(container); }));

    const btnIn = container.querySelector('#btn-stock-in'); if (btnIn) btnIn.addEventListener('click', () => openMovementModal('IN'));
    const btnOut = container.querySelector('#btn-stock-out'); if (btnOut) btnOut.addEventListener('click', () => openMovementModal('OUT'));

    const expMvt = container.querySelector('#btn-export-mvts');
    if (expMvt) expMvt.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `mouvements-stock-${F.todayISO()}.csv`,
        ['Numero', 'Date', 'Type', 'SKU', 'Produit', 'Motif', 'RefDoc', 'Operateur', 'Quantite', 'CoutUnitaireHT', 'ValeurHT', 'StockApres'],
        state.stockMovements.map(m => [m.number, m.date, m.type, m.sku, m.productName, m.reason, m.refDoc, m.user || '', m.qty, m.unitCostHT, m.totalCostHT, m.stockAfter])
      );
      global.Gestock.App.toast('Journal des mouvements exporté.', 'success');
    });

    const expVal = container.querySelector('#btn-export-val');
    if (expVal) expVal.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `valorisation-ias2-${F.todayISO()}.csv`,
        ['SKU', 'Produit', 'Stock', 'Unite', 'CUMP_HT', 'Valeur_CUMP', 'Valeur_FIFO', 'Valeur_Vente_HT'],
        activeProducts.map(p => [p.sku, p.name, p.stockQty, p.unit, p.cump, V.getProductStockValue(p, 'CUMP'), V.getProductStockValue(p, 'FIFO'), Math.round(p.stockQty * p.salePriceHT)])
      );
      global.Gestock.App.toast('État de valorisation IAS 2 exporté.', 'success');
    });

    // Transferts inter-sites handlers
    const trfFrom = container.querySelector('#trf-from');
    if (trfFrom) trfFrom.addEventListener('change', (e) => { transferDraft.fromWarehouseId = e.target.value; render(container); });
    const trfTo = container.querySelector('#trf-to');
    if (trfTo) trfTo.addEventListener('change', (e) => { transferDraft.toWarehouseId = e.target.value; render(container); });
    const trfReas = container.querySelector('#trf-reason');
    if (trfReas) trfReas.addEventListener('input', (e) => { transferDraft.reason = e.target.value; });
    const trfAdd = container.querySelector('#trf-add-line');
    if (trfAdd) trfAdd.addEventListener('click', () => {
      if (activeProducts.length > 0) transferDraft.lines.push({ productId: activeProducts[0].id, qty: 1 });
      render(container);
    });
    container.querySelectorAll('.trf-prod').forEach(sel => {
      global.Gestock.App.enhanceProductSelect(sel, {
        products: activeProducts,
        priceMode: 'cost',
        compact: true,
        placeholder: 'Rechercher un produit (nom, SKU)...'
      });
      sel.addEventListener('change', () => { transferDraft.lines[Number(sel.dataset.idx)].productId = sel.value; render(container); });
    });
    container.querySelectorAll('.trf-qty').forEach(inp => inp.addEventListener('change', () => { transferDraft.lines[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value || 1)); render(container); }));
    container.querySelectorAll('.trf-rm').forEach(btn => btn.addEventListener('click', () => { transferDraft.lines.splice(Number(btn.dataset.idx), 1); render(container); }));

    const trfSub = container.querySelector('#trf-submit');
    if (trfSub) {
      trfSub.addEventListener('click', () => {
        const w1 = warehouses.find(w => w.id === transferDraft.fromWarehouseId);
        const w2 = warehouses.find(w => w.id === transferDraft.toWarehouseId);
        global.Gestock.App.confirmAction({
          title: 'Confirmer le transfert de stock inter-sites',
          message: `Transférer ${transferDraft.lines.length} produit(s) de "${w1 ? w1.name : ''}" vers "${w2 ? w2.name : ''}" ?`,
          confirmLabel: 'Valider le transfert',
          onConfirm: () => {
            try {
              const trf = Store.createStockTransfer({
                fromWarehouseId: transferDraft.fromWarehouseId,
                toWarehouseId: transferDraft.toWarehouseId,
                lines: transferDraft.lines,
                reason: transferDraft.reason || 'Transfert inter-sites'
              });
              transferDraft.reason = '';
              transferDraft.lines = [];
              global.Gestock.App.toast(`Transfert ${trf.number} enregistré avec succès.`, 'success');
              render(container);
            } catch (err) {
              global.Gestock.App.toast(err.message, 'error');
            }
          }
        });
      });
    }

    container.querySelectorAll('[data-print-trf]').forEach(btn => btn.addEventListener('click', () => {
      const trf = transfers.find(t => t.id === btn.dataset.printTrf);
      if (trf) printTransferA4(trf, state.settings);
    }));
  }

  function printTransferA4(trf, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'BON DE TRANSFERT INTER-SITES',
          number: trf.number,
          accentColor: '#7c3aed',
          metaHtml: `Date : <strong>${F.formatDate(trf.date)}</strong>`
        })}
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px;margin-bottom:14px;">
          <div><strong>Site Source :</strong> ${F.esc(trf.fromWarehouseName)} → <strong>Site Destination :</strong> ${F.esc(trf.toWarehouseName)}</div>
          <div><strong>Motif :</strong> ${F.esc(trf.reason)}</div>
        </div>
        <table class="print-table">
          <thead><tr><th>SKU</th><th>Produit</th><th style="text-align:right;">Quantité Transférée</th><th style="text-align:right;">CUMP HT</th><th style="text-align:right;">Valeur IAS 2</th></tr></thead>
          <tbody>
            ${(trf.lines || []).map(l => `<tr><td>${F.esc(l.sku)}</td><td><strong>${F.esc(l.productName)}</strong></td><td style="text-align:right;"><strong>${l.qty}</strong></td><td style="text-align:right;">${fmt(l.unitCostHT)}</td><td style="text-align:right;">${fmt(l.totalValueHT)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:11.5px;">
          <div>Visa Site Expéditeur (${F.esc(trf.fromWarehouseName)})</div>
          <div>Visa Site Récepteur (${F.esc(trf.toWarehouseName)})</div>
        </div>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: trf.user, operationDateTime: trf.timestamp || trf.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function openMovementModal(type = 'IN', preselectedProductId = null) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const activeProducts = Store.getActiveProducts();
    const isIn = type === 'IN';
    const warehouses = state.settings.referentials.warehouses || [];
    const firstProd = (preselectedProductId && activeProducts.find(p => p.id === preselectedProductId)) || activeProducts[0];

    const body = `
      <form id="mvt-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Produit actif *</label>
          <select class="select" name="productId" id="mvt-prod" required>
            ${activeProducts.map(p => `<option value="${F.esc(p.id)}" data-cost="${p.purchasePriceHT}" ${firstProd && p.id === firstProd.id ? 'selected' : ''}>${F.esc(p.name)} (${F.esc(p.sku)}) — Stock : ${p.stockQty}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Quantité *</label><input type="number" class="input num" name="qty" min="1" value="10" required /></div>
        <div class="form-group"><label class="form-label">${isIn ? 'Coût unitaire d\'achat HT (' + F.esc(state.settings.finance.currencySymbol) + ') *' : 'Coût valorisé (Auto IAS 2)'}</label><input type="number" step="any" class="input num" id="mvt-cost" name="unitCostHT" value="${firstProd ? firstProd.purchasePriceHT : 0}" ${isIn ? 'required' : 'disabled'} /></div>
        <div class="form-group"><label class="form-label">Site / Entrepôt</label><select class="select" name="warehouseId">${warehouses.map(w => `<option value="${F.esc(w.id)}">${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Référence bon / facture</label><input type="text" class="input mono" name="refDoc" placeholder="${isIn ? 'Ex: BL-FOUR-2026-09' : 'Ex: PERTE-01'}" /></div>
        ${isIn ? `<div class="form-group"><label class="form-label">Numéro de Lot</label><input type="text" class="input mono" name="lotNumber" /></div><div class="form-group"><label class="form-label">Date de péremption DLC</label><input type="date" class="input" name="expiryDate" /></div>` : ''}
        <div class="form-group span-2"><label class="form-label">Motif</label><input type="text" class="input" name="reason" value="${isIn ? 'Réapprovisionnement fournisseur' : 'Sortie manuelle / Casse / Perte'}" required /></div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: isIn ? 'Nouvelle Entrée en Stock (Recalcul CUMP & FIFO)' : 'Nouvelle Sortie de Stock',
      body,
      footer: `<button type="button" class="btn btn-secondary" id="mvt-cancel">Annuler</button><button type="submit" form="mvt-form" class="btn ${isIn ? 'btn-success' : 'btn-danger'}">${isIn ? 'Valider l\'entrée' : 'Valider la sortie'}</button>`,
      onMount(modalEl) {
        const prodSel = modalEl.querySelector('#mvt-prod');
        const costInp = modalEl.querySelector('#mvt-cost');
        if (prodSel) {
          global.Gestock.App.enhanceProductSelect(prodSel, {
            products: activeProducts,
            priceMode: isIn ? 'cost' : 'sale',
            placeholder: 'Rechercher un produit (nom, SKU, code-barres)...'
          });
        }
        if (prodSel && costInp) {
          prodSel.addEventListener('change', () => { costInp.value = prodSel.options[prodSel.selectedIndex].dataset.cost || 0; });
        }
        modalEl.querySelector('#mvt-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#mvt-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          global.Gestock.App.confirmAction({
            title: isIn ? 'Confirmer l\'entrée en stock' : 'Confirmer la sortie de stock',
            message: `Valider ce mouvement de ${fd.get('qty')} unité(s) (${fd.get('reason')}) ?`,
            confirmLabel: isIn ? 'Confirmer l\'entrée' : 'Confirmer la sortie',
            confirmClass: isIn ? 'btn-success' : 'btn-danger',
            onConfirm: () => {
              try {
                Store.recordStockMovement({
                  productId: fd.get('productId'),
                  type,
                  qty: Number(fd.get('qty')),
                  unitCostHT: isIn ? Number(fd.get('unitCostHT')) : undefined,
                  warehouseId: fd.get('warehouseId'),
                  refDoc: fd.get('refDoc'),
                  lotNumber: fd.get('lotNumber') || '',
                  expiryDate: fd.get('expiryDate') || '',
                  reason: fd.get('reason'),
                  user: Store.getCurrentUser().name
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(isIn ? 'Entrée en stock enregistrée (IAS 2 mis à jour).' : 'Sortie de stock enregistrée.', 'success');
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

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Stock = { render, openMovementModal, printTransferA4 };
})(window);
