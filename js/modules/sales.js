/**
 * GeStock Pro — Module Liste des Ventes (Consultation, Modification avec confirmation, Suppression avec double confirmation)
 */
(function (global) {
  'use strict';

  let activeTab = 'sales_list'; // 'sales_list' | 'sold_products'
  let searchQuery = '';
  let typeFilter = 'ALL'; // ALL | cash | credit
  let dateFrom = '';
  let dateTo = '';
  let spSupplierFilter = 'ALL';
  let spStockLevelFilter = 'ALL'; // ALL | OUT | LOW | NORMAL | OVER
  let spGroupBy = 'supplier'; // 'supplier' | 'stock_level' | 'qty_desc' | 'rev_desc'

  function getStockLevelInfo(prod) {
    if (!prod) return { key: 'UNKNOWN', label: 'Supprimé/Inconnu', badge: 'badge-neutral', order: 9 };
    if (prod.dormant) return { key: 'DORMANT', label: 'En veille', badge: 'badge-neutral', order: 5 };
    if (Number(prod.stockQty) <= 0) return { key: 'OUT', label: 'Rupture (0)', badge: 'badge-danger', order: 1 };
    if (Number(prod.stockQty) <= Number(prod.minStock || 0)) return { key: 'LOW', label: 'Stock bas / Alerte', badge: 'badge-warning', order: 2 };
    if (Number(prod.maxStock || 0) > 0 && Number(prod.stockQty) >= Number(prod.maxStock)) return { key: 'OVER', label: 'Surstock', badge: 'badge-info', order: 4 };
    return { key: 'NORMAL', label: 'Stock normal', badge: 'badge-success', order: 3 };
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const canEdit = Store.hasPermission('sales:edit');
    const canDelete = Store.hasPermission('sales:delete');

    const filtered = state.invoices.filter((inv) => {
      if (typeFilter !== 'ALL' && inv.saleType !== typeFilter) return false;
      if (dateFrom && inv.date < dateFrom) return false;
      if (dateTo && inv.date > dateTo) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${inv.number} ${inv.customerName} ${inv.customerPhone || ''} ${inv.user || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (activeTab === 'sold_products') {
      renderSoldProductsTab(container, filtered, state, fmt);
      return;
    }

    const sumTTC = filtered.reduce((s, i) => s + Number(i.totalTTC || 0), 0);
    const sumPaid = filtered.reduce((s, i) => s + Number(i.amountPaid || 0), 0);
    const sumDue = filtered.reduce((s, i) => s + Number(i.balanceDue || 0), 0);

    container.innerHTML = `
      <div class="stack-md">
        <div class="tabs">
          <button class="tab-btn active" data-saletab="sales_list">Liste des Ventes (${filtered.length})</button>
          <button class="tab-btn" data-saletab="sold_products">Produits Vendus (par Fournisseur & Niveau de Stock)</button>
        </div>

        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Nombre de Ventes</div>
            <div class="kpi-value">${filtered.length}</div>
            <div class="kpi-sub">Comptant : ${filtered.filter(i => i.saleType === 'cash').length} · Crédit : ${filtered.filter(i => i.saleType === 'credit').length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Ventes TTC</div>
            <div class="kpi-value money text-primary">${fmt(sumTTC)}</div>
            <div class="kpi-sub">HT : ${fmt(filtered.reduce((s, i) => s + Number(i.totalHT || 0), 0))}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Montant Encaissé</div>
            <div class="kpi-value money text-success">${fmt(sumPaid)}</div>
            <div class="kpi-sub">Sur la sélection affichée</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Reste à Recouvrer</div>
            <div class="kpi-value money ${sumDue > 0 ? 'text-danger' : 'text-muted'}">${fmt(sumDue)}</div>
            <div class="kpi-sub">Créances ouvertes</div>
          </div>
        </div>

        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="row" style="flex-wrap:wrap;flex:1;">
              <div class="search-box" style="width:280px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="input" id="sales-search" placeholder="N° vente, client ou opérateur..." value="${F.esc(searchQuery)}" />
              </div>
              <select class="select" id="sales-type-filter" style="width:160px;">
                <option value="ALL" ${typeFilter === 'ALL' ? 'selected' : ''}>Tous les types</option>
                <option value="cash" ${typeFilter === 'cash' ? 'selected' : ''}>Comptant</option>
                <option value="credit" ${typeFilter === 'credit' ? 'selected' : ''}>Vente à Crédit</option>
              </select>
              <input type="date" class="input" id="sales-from" value="${F.esc(dateFrom)}" style="width:145px;" title="Date début" />
              <input type="date" class="input" id="sales-to" value="${F.esc(dateTo)}" style="width:145px;" title="Date fin" />
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-sales-csv">Exporter CSV</button>
              <button class="btn btn-primary btn-sm" id="btn-sales-new">+ Nouvelle Vente (Caisse)</button>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Vente</th>
                  <th>Date</th>
                  <th>Client</th>
                  <th>Opérateur</th>
                  <th>Mode</th>
                  <th class="text-right">Art.</th>
                  <th class="text-right">Total TTC</th>
                  <th class="text-right">Reste dû</th>
                  <th>Statut</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length === 0 ? '<tr><td colspan="10" class="text-center text-muted" style="padding:32px;">Aucune vente trouvée.</td></tr>' : filtered.map(inv => {
                  const st = F.getInvoiceStatusInfo(inv);
                  return `
                    <tr>
                      <td class="mono font-bold">${F.esc(inv.number)}</td>
                      <td>${F.formatDate(inv.date)}</td>
                      <td class="font-semibold">
                        <div>${F.esc(inv.customerName)}</div>
                        ${inv.customerPhone ? `<div class="mono text-muted" style="font-size:11px;">${F.esc(inv.customerPhone)}</div>` : ''}
                      </td>
                      <td class="text-secondary">${F.esc(inv.user || '—')}</td>
                      <td><span class="badge ${inv.saleType === 'credit' ? 'badge-purple' : 'badge-neutral'}">${inv.saleType === 'credit' ? 'Crédit' : 'Comptant'}</span></td>
                      <td class="text-right num">${inv.items.reduce((s, it) => s + Number(it.qty || 0), 0)}</td>
                      <td class="text-right money font-semibold">${fmt(inv.totalTTC)}</td>
                      <td class="text-right money ${inv.balanceDue > 0 ? 'text-danger font-bold' : 'text-muted'}">${fmt(inv.balanceDue)}</td>
                      <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                      <td class="text-right">
                        <div class="row" style="justify-content:flex-end;gap:4px;flex-wrap:nowrap;">
                          <button class="btn btn-ghost btn-sm" data-s-view="${F.esc(inv.id)}">Détail</button>
                          <button class="btn btn-secondary btn-sm" data-s-bl="${F.esc(inv.id)}" title="Imprimer le Bon de Livraison A4">BL</button>
                          ${canEdit ? `<button class="btn btn-soft-primary btn-sm" data-s-edit="${F.esc(inv.id)}">Modifier</button>` : ''}
                          ${canDelete ? `<button class="btn btn-soft-danger btn-sm" data-s-del="${F.esc(inv.id)}">Supprimer</button>` : ''}
                        </div>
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

    container.querySelectorAll('[data-saletab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.saletab; render(container); }));

    global.Gestock.App.bindLiveTableSearch(container.querySelector('#sales-search'), container, (v) => { searchQuery = v; });
    container.querySelector('#sales-type-filter').addEventListener('change', (e) => { typeFilter = e.target.value; render(container); });
    container.querySelector('#sales-from').addEventListener('change', (e) => { dateFrom = e.target.value; render(container); });
    container.querySelector('#sales-to').addEventListener('change', (e) => { dateTo = e.target.value; render(container); });
    container.querySelector('#btn-sales-new').addEventListener('click', () => global.Gestock.App.navigate('pos'));

    container.querySelector('#btn-sales-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `liste-ventes-${F.todayISO()}.csv`,
        ['Numero', 'Date', 'Client', 'Operateur', 'Mode', 'TotalHT', 'TVA', 'TotalTTC', 'Regle', 'ResteDu', 'Statut'],
        filtered.map(i => [i.number, i.date, i.customerName, i.user || '', i.saleType, i.totalHT, i.totalVAT, i.totalTTC, i.amountPaid, i.balanceDue, F.getInvoiceStatusInfo(i).label])
      );
      global.Gestock.App.toast('Liste des ventes exportée en CSV.', 'success');
    });

    container.querySelectorAll('[data-s-view]').forEach(b => b.addEventListener('click', () => {
      global.Gestock.Modules.Customers.openInvoiceDetailModal(b.dataset.sView);
    }));

    container.querySelectorAll('[data-s-bl]').forEach(b => b.addEventListener('click', () => {
      const inv = state.invoices.find(i => i.id === b.dataset.sBl);
      if (!inv) return;
      const cust = state.customers.find(c => c.id === inv.customerId);
      global.Gestock.Print.printDeliveryNoteA4(inv, cust, state.settings);
    }));

    container.querySelectorAll('[data-s-edit]').forEach(b => b.addEventListener('click', () => {
      openEditSaleModal(b.dataset.sEdit);
    }));

    container.querySelectorAll('[data-s-del]').forEach(b => b.addEventListener('click', () => {
      const inv = state.invoices.find(i => i.id === b.dataset.sDel);
      if (!inv) return;
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une vente',
        itemName: `${inv.number} (${inv.customerName} — ${fmt(inv.totalTTC)})`,
        impactText: `Les ${inv.items.length} ligne(s) d'articles seront réintégrées en stock IAS 2 et les règlements exclusivement liés à cette vente seront annulés.`,
        onConfirm: () => {
          try {
            Store.deleteSale(inv.id);
            global.Gestock.App.toast(`Vente ${inv.number} supprimée et stock réintégré.`, 'info');
            render(container);
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        }
      });
    }));
  }

  /**
   * MODALE DE MODIFICATION D'UNE VENTE (avec confirmation obligatoire avant application)
   */
  function openEditSaleModal(invoiceId) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const inv = state.invoices.find(i => i.id === invoiceId);
    if (!inv) return;

    const dec = state.settings.finance.decimals;
    const fmt = (v) => F.formatMoney(v, state.settings);

    const draft = {
      customerId: inv.customerId,
      saleType: inv.saleType,
      notes: inv.notes || '',
      items: inv.items.map(it => {
        const uTTC = it.unitPriceTTC != null ? Number(it.unitPriceTTC) : V.ttcFromHt(it.unitPriceHT, it.vatRate, dec);
        return {
          productId: it.productId,
          qty: it.qty,
          unitPriceHT: it.unitPriceHT,
          unitPriceTTC: uTTC,
          discountPct: it.discountPct || 0,
          vatRate: it.vatRate
        };
      })
    };

    let focusLineIdx = -1;

    function renderEditModal() {
      let totHT = 0, totVAT = 0, totTTC = 0;
      const rowsHtml = draft.items.map((line, idx) => {
        const hasProd = Boolean(line.productId);
        const uTTC = hasProd ? (line.unitPriceTTC != null ? Number(line.unitPriceTTC) : V.ttcFromHt(line.unitPriceHT, line.vatRate, dec)) : 0;
        const calc = hasProd
          ? V.computeLineAmounts(V.htFromTtc(uTTC, line.vatRate, 2), line.qty, line.discountPct, line.vatRate, dec, uTTC)
          : { netHT: 0, vatAmount: 0, totalTTC: 0 };
        totHT += calc.netHT; totVAT += calc.vatAmount; totTTC += calc.totalTTC;
        return `
          <tr>
            <td style="min-width:210px;">
              <select class="select es-prod" data-idx="${idx}" style="padding:5px 7px;font-size:12.5px;">
                <option value="" ${!line.productId ? 'selected' : ''}>-- Choisir un produit --</option>
                ${state.products.map(p => `<option value="${F.esc(p.id)}" ${p.id === line.productId ? 'selected' : ''}>${F.esc(p.name)} (Stock: ${p.stockQty})</option>`).join('')}
              </select>
            </td>
            <td style="width:96px;"><input type="number" min="1" inputmode="numeric" class="input num es-qty" data-idx="${idx}" value="${line.qty}" style="width:86px;min-width:86px;padding:5px 6px;text-align:center;" /></td>
            <td style="width:126px;"><input type="number" min="0" step="any" inputmode="decimal" class="input num es-price" data-idx="${idx}" value="${uTTC}" style="padding:5px 6px;text-align:right;" /></td>
            <td style="width:74px;"><input type="number" min="0" max="${state.settings.pos.maxDiscountPercent}" inputmode="decimal" class="input num es-disc" data-idx="${idx}" value="${line.discountPct}" style="padding:5px 6px;text-align:center;" /></td>
            <td class="text-right money font-semibold">${fmt(calc.totalTTC)}</td>
            <td class="text-right">${draft.items.length > 1 ? `<button type="button" class="btn-icon text-danger es-rm" data-idx="${idx}">×</button>` : ''}</td>
          </tr>
        `;
      }).join('');

      const body = `
        <div class="stack-md">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Client</label>
              <select class="select" id="es-customer">
                ${state.customers.map(c => `<option value="${F.esc(c.id)}" ${c.id === draft.customerId ? 'selected' : ''}>${F.esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Mode de vente</label>
              <select class="select" id="es-type">
                <option value="cash" ${draft.saleType === 'cash' ? 'selected' : ''}>Comptant</option>
                <option value="credit" ${draft.saleType === 'credit' ? 'selected' : ''}>Vente à Crédit</option>
              </select>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Lignes de la vente ${F.esc(inv.number)}</div>
              <button type="button" class="btn btn-soft-primary btn-sm" id="es-add">+ Ajouter article</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Produit (Saisie assistée)</th><th>Qté</th><th>P.U. Vente TTC</th><th>Rem %</th><th class="text-right">Total TTC</th><th></th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div style="padding:10px 16px;background:var(--bg-subtle);border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;font-size:13px;">
              <span class="text-muted">Ancien TTC : <strong>${fmt(inv.totalTTC)}</strong></span>
              <div class="row" style="gap:16px;">
                <span>HT : <strong class="money">${fmt(totHT)}</strong></span>
                <span>TVA : <strong class="money">${fmt(totVAT)}</strong></span>
                <span>Nouveau TTC : <strong class="money text-primary" style="font-size:15px;">${fmt(totTTC)}</strong></span>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Notes / Motif de modification</label>
            <input type="text" class="input" id="es-notes" value="${F.esc(draft.notes)}" placeholder="Ex: Correction quantité suite erreur de saisie" />
          </div>
        </div>
      `;

      global.Gestock.App.openModal({
        title: `Modifier la vente — ${inv.number}`,
        size: 'modal-lg',
        body,
        footer: `
          <button type="button" class="btn btn-secondary" id="es-cancel">Annuler</button>
          <button type="button" class="btn btn-primary" id="es-save">Enregistrer les modifications</button>
        `,
        onMount(modalEl) {
          modalEl.querySelector('#es-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#es-customer').addEventListener('change', (e) => { draft.customerId = e.target.value; });
          modalEl.querySelector('#es-type').addEventListener('change', (e) => { draft.saleType = e.target.value; });
          modalEl.querySelector('#es-notes').addEventListener('input', (e) => { draft.notes = e.target.value; });

          modalEl.querySelector('#es-add').addEventListener('click', () => {
            draft.items.push({
              productId: '',
              qty: 1,
              unitPriceHT: 0,
              unitPriceTTC: 0,
              discountPct: 0,
              vatRate: state.settings.finance.defaultVatRate || 18
            });
            focusLineIdx = draft.items.length - 1;
            renderEditModal();
          });
          let pickerToFocus = null;
          modalEl.querySelectorAll('.es-prod').forEach(sel => {
            const picker = global.Gestock.App.enhanceProductSelect(sel, {
              products: state.products,
              includeDormant: true,
              allowEmpty: true,
              priceMode: 'sale',
              compact: true,
              placeholder: 'Taper nom, SKU ou code-barres...'
            });
            if (picker && Number(sel.dataset.idx) === focusLineIdx) {
              pickerToFocus = picker;
            }
            sel.addEventListener('change', () => {
              const i = Number(sel.dataset.idx);
              const p = state.products.find(x => x.id === sel.value);
              if (p) {
                draft.items[i].productId = p.id;
                draft.items[i].unitPriceHT = p.salePriceHT;
                draft.items[i].unitPriceTTC = p.salePriceTTC;
                draft.items[i].vatRate = p.vatRate;
              } else {
                draft.items[i].productId = '';
                draft.items[i].unitPriceHT = 0;
                draft.items[i].unitPriceTTC = 0;
              }
              focusLineIdx = -1;
              renderEditModal();
            });
          });
          if (pickerToFocus) {
            focusLineIdx = -1;
            setTimeout(() => pickerToFocus.focus(), 30);
          }
          modalEl.querySelectorAll('.es-qty').forEach(inp => inp.addEventListener('change', () => { draft.items[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value)); renderEditModal(); }));
          modalEl.querySelectorAll('.es-price').forEach(inp => inp.addEventListener('change', () => {
            const i = Number(inp.dataset.idx);
            const uTTC = Math.max(0, Number(inp.value || 0));
            draft.items[i].unitPriceTTC = uTTC;
            draft.items[i].unitPriceHT = V.htFromTtc(uTTC, draft.items[i].vatRate, 2);
            renderEditModal();
          }));
          modalEl.querySelectorAll('.es-disc').forEach(inp => inp.addEventListener('change', () => { draft.items[Number(inp.dataset.idx)].discountPct = Math.max(0, Number(inp.value)); renderEditModal(); }));
          modalEl.querySelectorAll('.es-rm').forEach(btn => btn.addEventListener('click', () => { draft.items.splice(Number(btn.dataset.idx), 1); renderEditModal(); }));

          modalEl.querySelector('#es-save').addEventListener('click', () => {
            if (draft.items.some(l => !l.productId)) {
              global.Gestock.App.toast('Veuillez choisir un produit sur chaque ligne ajoutée (ou supprimer la ligne vide).', 'warning');
              return;
            }
            global.Gestock.App.confirmAction({
              title: `Confirmer la modification de ${inv.number}`,
              message: 'Les écarts de quantités seront automatiquement régularisés dans le stock IAS 2 et le solde client sera recalculé.',
              details: [
                { label: 'Ancien Total TTC', value: fmt(inv.totalTTC) },
                { label: 'Nouveau Total TTC', value: fmt(totTTC) }
              ],
              confirmLabel: 'Confirmer la modification',
              onConfirm: () => {
                try {
                  Store.updateSale(inv.id, draft);
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Vente ${inv.number} modifiée avec succès.`, 'success');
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

    renderEditModal();
  }

  function renderSoldProductsTab(container, filteredInvoices, state, fmt) {
    const F = global.Gestock.Format;
    const map = {};
    filteredInvoices.forEach(inv => {
      (inv.items || []).forEach(it => {
        const prod = state.products.find(p => p.id === it.productId);
        if (!map[it.productId]) {
          const lvl = getStockLevelInfo(prod);
          map[it.productId] = {
            productId: it.productId,
            sku: prod ? prod.sku : it.sku,
            name: prod ? prod.name : it.name,
            supplier: (prod && prod.supplier) || 'Sans fournisseur',
            stockQty: prod ? Number(prod.stockQty || 0) : 0,
            minStock: prod ? Number(prod.minStock || 0) : 0,
            unit: prod ? prod.unit : 'PCE',
            level: lvl,
            qtySold: 0,
            revHT: 0,
            revTTC: 0,
            costHT: 0
          };
        }
        map[it.productId].qtySold += Number(it.qty || 0);
        map[it.productId].revHT += Number(it.netHT || 0);
        map[it.productId].revTTC += Number(it.totalTTC || 0);
        map[it.productId].costHT += Math.round(Number(it.qty || 0) * Number(it.unitCostHT || 0));
      });
    });

    const allSold = Object.values(map);
    const suppliers = Array.from(new Set(allSold.map(x => x.supplier))).sort();

    let list = allSold.filter(x => {
      if (spSupplierFilter !== 'ALL' && x.supplier !== spSupplierFilter) return false;
      if (spStockLevelFilter !== 'ALL' && x.level.key !== spStockLevelFilter) return false;
      return true;
    });

    if (spGroupBy === 'supplier') list.sort((a, b) => a.supplier.localeCompare(b.supplier) || b.qtySold - a.qtySold);
    else if (spGroupBy === 'stock_level') list.sort((a, b) => a.level.order - b.level.order || a.stockQty - b.stockQty);
    else if (spGroupBy === 'qty_desc') list.sort((a, b) => b.qtySold - a.qtySold);
    else list.sort((a, b) => b.revTTC - a.revTTC);

    const totalQty = list.reduce((s, r) => s + r.qtySold, 0);
    const totalTTC = list.reduce((s, r) => s + r.revTTC, 0);

    // Grouper si tri par fournisseur ou niveau de stock
    const grouped = new Map();
    if (spGroupBy === 'supplier' || spGroupBy === 'stock_level') {
      list.forEach(r => {
        const key = spGroupBy === 'supplier' ? r.supplier : r.level.label;
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(r);
      });
    } else {
      grouped.set('Tous les produits vendus', list);
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="tabs">
          <button class="tab-btn" data-saletab="sales_list">Liste des Ventes (${filteredInvoices.length})</button>
          <button class="tab-btn active" data-saletab="sold_products">Produits Vendus (par Fournisseur & Niveau de Stock)</button>
        </div>

        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="row" style="flex-wrap:wrap;gap:8px;">
              <select class="select" id="sp-group" style="width:215px;">
                <option value="supplier" ${spGroupBy === 'supplier' ? 'selected' : ''}>Ranger par : Fournisseur</option>
                <option value="stock_level" ${spGroupBy === 'stock_level' ? 'selected' : ''}>Ranger par : Niveau de Stock</option>
                <option value="qty_desc" ${spGroupBy === 'qty_desc' ? 'selected' : ''}>Trier par : Quantité vendue</option>
                <option value="rev_desc" ${spGroupBy === 'rev_desc' ? 'selected' : ''}>Trier par : Chiffre d'affaires</option>
              </select>
              <select class="select" id="sp-sup-f" style="width:195px;">
                <option value="ALL">Tous les fournisseurs</option>
                ${suppliers.map(s => `<option value="${F.esc(s)}" ${spSupplierFilter === s ? 'selected' : ''}>${F.esc(s)}</option>`).join('')}
              </select>
              <select class="select" id="sp-lvl-f" style="width:175px;">
                <option value="ALL" ${spStockLevelFilter === 'ALL' ? 'selected' : ''}>Tous niveaux stock</option>
                <option value="OUT" ${spStockLevelFilter === 'OUT' ? 'selected' : ''}>Rupture (0)</option>
                <option value="LOW" ${spStockLevelFilter === 'LOW' ? 'selected' : ''}>Stock bas / Alerte</option>
                <option value="NORMAL" ${spStockLevelFilter === 'NORMAL' ? 'selected' : ''}>Stock normal</option>
                <option value="OVER" ${spStockLevelFilter === 'OVER' ? 'selected' : ''}>Surstock</option>
              </select>
              <input type="date" class="input" id="sp-from" value="${F.esc(dateFrom)}" style="width:138px;" />
              <input type="date" class="input" id="sp-to" value="${F.esc(dateTo)}" style="width:138px;" />
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="sp-csv">CSV</button>
              <button class="btn btn-primary btn-sm" id="sp-print-a4">Imprimer A4</button>
            </div>
          </div>
        </div>

        <div class="stack-md">
          ${list.length === 0 ? '<div class="card card-body text-center text-muted">Aucun produit vendu pour ces critères.</div>' : Array.from(grouped.entries()).map(([gName, rows]) => {
            const gQty = rows.reduce((s, r) => s + r.qtySold, 0);
            const gTTC = rows.reduce((s, r) => s + r.revTTC, 0);
            return `
              <div class="card">
                <div class="card-header" style="background:var(--bg-subtle);padding:10px 14px;">
                  <div class="font-bold">${F.esc(gName)} <span class="badge badge-neutral" style="margin-left:6px;">${rows.length} réf.</span></div>
                  <div class="row" style="gap:14px;font-size:12.5px;">
                    <span>Qté vendue : <strong>${gQty}</strong></span>
                    <span>CA TTC : <strong class="money text-primary">${fmt(gTTC)}</strong></span>
                  </div>
                </div>
                <div class="table-wrap">
                  <table class="table">
                    <thead>
                      <tr><th>SKU</th><th>Produit</th><th>Fournisseur</th><th class="text-right">Qté Vendue</th><th class="text-right">CA TTC</th><th class="text-right">Marge HT</th><th class="text-right">Stock Actuel</th><th>Niveau Stock</th></tr>
                    </thead>
                    <tbody>
                      ${rows.map(r => `
                        <tr>
                          <td class="mono">${F.esc(r.sku)}</td>
                          <td class="font-semibold">${F.esc(r.name)}</td>
                          <td>${F.esc(r.supplier)}</td>
                          <td class="text-right num font-bold">${r.qtySold} ${F.esc(r.unit)}</td>
                          <td class="text-right money font-semibold">${fmt(r.revTTC)}</td>
                          <td class="text-right money text-success">${fmt(r.revHT - r.costHT)}</td>
                          <td class="text-right num font-semibold">${r.stockQty} (min: ${r.minStock})</td>
                          <td><span class="badge ${r.level.badge}">${F.esc(r.level.label)}</span></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-saletab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.saletab; render(container); }));
    container.querySelector('#sp-group').addEventListener('change', (e) => { spGroupBy = e.target.value; render(container); });
    container.querySelector('#sp-sup-f').addEventListener('change', (e) => { spSupplierFilter = e.target.value; render(container); });
    container.querySelector('#sp-lvl-f').addEventListener('change', (e) => { spStockLevelFilter = e.target.value; render(container); });
    container.querySelector('#sp-from').addEventListener('change', (e) => { dateFrom = e.target.value; render(container); });
    container.querySelector('#sp-to').addEventListener('change', (e) => { dateTo = e.target.value; render(container); });

    container.querySelector('#sp-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `produits-vendus-${F.todayISO()}.csv`,
        ['SKU', 'Produit', 'Fournisseur', 'QteVendue', 'CA_TTC', 'Marge_HT', 'StockActuel', 'NiveauStock'],
        list.map(r => [r.sku, r.name, r.supplier, r.qtySold, r.revTTC, r.revHT - r.costHT, r.stockQty, r.level.label])
      );
      global.Gestock.App.toast('Liste des produits vendus exportée en CSV.', 'success');
    });

    container.querySelector('#sp-print-a4').addEventListener('click', () => {
      const c = state.settings.company;
      const html = `
        <div class="print-doc">
          ${global.Gestock.Print.renderCompanyHeader(state.settings, {
            title: 'ÉTAT DES PRODUITS VENDUS',
            metaHtml: `Classé par : ${spGroupBy === 'supplier' ? 'Fournisseur' : (spGroupBy === 'stock_level' ? 'Niveau de Stock' : 'Performance')} · Total Qté : ${totalQty} · CA : ${fmt(totalTTC)}`
          })}
          <table class="print-table">
            <thead><tr><th>SKU</th><th>Produit</th><th>Fournisseur</th><th style="text-align:right;">Qté Vendue</th><th style="text-align:right;">CA TTC</th><th style="text-align:right;">Stock</th><th>Niveau</th></tr></thead>
            <tbody>
              ${list.map(r => `<tr><td>${F.esc(r.sku)}</td><td><strong>${F.esc(r.name)}</strong></td><td>${F.esc(r.supplier)}</td><td style="text-align:right;">${r.qtySold}</td><td style="text-align:right;">${fmt(r.revTTC)}</td><td style="text-align:right;">${r.stockQty}</td><td>${F.esc(r.level.label)}</td></tr>`).join('')}
            </tbody>
          </table>
          ${global.Gestock.Print.renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings: state.settings })}
        </div>
      `;
      global.Gestock.Print.triggerPrint(html);
    });
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Sales = { render, openEditSaleModal };
})(window);
