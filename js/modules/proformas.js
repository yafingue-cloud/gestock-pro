/**
 * GeStock Pro — Module Factures Proforma / Devis
 * - Création pour client au comptant (nom libre ou enregistré) ou client à crédit (sans sélection par défaut)
 * - Sans impact stock ni compte client tant que non convertie
 * - Impression professionnelle A4 avec Logo de la structure + pied de page traçabilité
 * - Modification, Suppression (double confirmation) et Transformation en Vente réelle (Comptant multi-modes ou Crédit)
 */
(function (global) {
  'use strict';

  let filterStatus = 'ALL'; // 'ALL' | 'open' | 'converted' | 'cash' | 'credit'
  let searchQuery = '';

  function getProformaStatusBadge(prf, today) {
    if (prf.status === 'converted') {
      return { label: `Convertie (${prf.convertedInvoiceNumber || 'Vente'})`, badge: 'badge-success' };
    }
    if (prf.validUntil && prf.validUntil < today) {
      return { label: 'Expirée', badge: 'badge-warning' };
    }
    return { label: 'En cours', badge: 'badge-primary' };
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const today = F.todayISO();

    const all = (state.proformas || []).slice().sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const openList = all.filter(p => p.status !== 'converted');
    const convertedList = all.filter(p => p.status === 'converted');
    const openTotal = openList.reduce((s, p) => s + Number(p.totalTTC || 0), 0);
    const convertedTotal = convertedList.reduce((s, p) => s + Number(p.totalTTC || 0), 0);
    const convRate = all.length > 0 ? Math.round((convertedList.length / all.length) * 100) : 0;

    const canCreate = Store.hasPermission('proformas:create');
    const canEdit = Store.hasPermission('proformas:edit');
    const canConvert = Store.hasPermission('proformas:convert');
    const canDelete = Store.hasPermission('proformas:delete');

    const q = searchQuery.trim().toLowerCase();
    const filtered = all.filter(p => {
      if (filterStatus === 'open' && p.status === 'converted') return false;
      if (filterStatus === 'converted' && p.status !== 'converted') return false;
      if (filterStatus === 'cash' && p.saleType !== 'cash') return false;
      if (filterStatus === 'credit' && p.saleType !== 'credit') return false;
      if (q) {
        const hay = `${p.number} ${p.customerName} ${p.customerPhone || ''} ${p.convertedInvoiceNumber || ''} ${p.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="stack-md">
        <!-- KPIs Proformas -->
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Proformas en cours</div>
            <div class="kpi-value money text-primary">${fmt(openTotal)}</div>
            <div class="kpi-sub">${openList.length} proforma(s) ouverte(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Converties en ventes</div>
            <div class="kpi-value money text-success">${fmt(convertedTotal)}</div>
            <div class="kpi-sub">${convertedList.length} transformée(s) · Taux ${convRate}%</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Proformas Comptant</div>
            <div class="kpi-value">${all.filter(p => p.saleType === 'cash').length}</div>
            <div class="kpi-sub">Clients comptoir / espèces</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Proformas à Crédit</div>
            <div class="kpi-value">${all.filter(p => p.saleType === 'credit').length}</div>
            <div class="kpi-sub">Clients en compte</div>
          </div>
        </div>

        <!-- Barre d'actions et filtres -->
        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="row-wrap" style="flex:1;min-width:240px;">
              <div class="search-box" style="flex:1;min-width:200px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="input" id="prf-search" placeholder="Rechercher n° proforma, client, facture..." value="${F.esc(searchQuery)}" />
              </div>
              <div class="pill-bar">
                <button class="pill ${filterStatus === 'ALL' ? 'active' : ''}" data-prf-filt="ALL">Toutes (${all.length})</button>
                <button class="pill ${filterStatus === 'open' ? 'active' : ''}" data-prf-filt="open">En cours (${openList.length})</button>
                <button class="pill ${filterStatus === 'converted' ? 'active' : ''}" data-prf-filt="converted">Converties (${convertedList.length})</button>
                <button class="pill ${filterStatus === 'cash' ? 'active' : ''}" data-prf-filt="cash">Comptant</button>
                <button class="pill ${filterStatus === 'credit' ? 'active' : ''}" data-prf-filt="credit">À Crédit</button>
              </div>
            </div>
            <div class="row">
              ${canCreate ? '<button class="btn btn-primary" id="btn-new-proforma">+ Nouvelle Proforma</button>' : ''}
            </div>
          </div>
        </div>

        <!-- Liste des Proformas -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">Registre des Factures Proforma (${filtered.length})</div>
            <span class="text-muted" style="font-size:12px;">Une proforma n'impacte ni le stock ni le compte client tant qu'elle n'est pas transformée en vente.</span>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Proforma</th>
                  <th>Date</th>
                  <th>Validité</th>
                  <th>Type</th>
                  <th>Client</th>
                  <th class="text-center">Articles</th>
                  <th class="text-right">Total TTC</th>
                  <th>Statut</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:36px;">Aucune facture proforma trouvée.</td></tr>' : filtered.map(prf => {
                  const st = getProformaStatusBadge(prf, today);
                  const isConv = prf.status === 'converted';
                  return `
                    <tr>
                      <td class="mono font-bold">${F.esc(prf.number)}</td>
                      <td>${F.formatDate(prf.date)}</td>
                      <td class="${!isConv && prf.validUntil && prf.validUntil < today ? 'text-danger font-semibold' : 'text-secondary'}">${F.formatDate(prf.validUntil)}</td>
                      <td><span class="badge ${prf.saleType === 'credit' ? 'badge-warning' : 'badge-info'}">${prf.saleType === 'credit' ? 'À Crédit' : 'Comptant'}</span></td>
                      <td>
                        <div class="font-semibold">${F.esc(prf.customerName)}</div>
                        ${prf.customerPhone ? `<div class="text-muted" style="font-size:11px;">${F.esc(prf.customerPhone)}</div>` : ''}
                      </td>
                      <td class="text-center"><span class="badge badge-neutral">${(prf.items || []).reduce((s, l) => s + Number(l.qty || 0), 0)} u.</span></td>
                      <td class="text-right money font-bold">${fmt(prf.totalTTC)}</td>
                      <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                      <td class="text-right" style="white-space:nowrap;">
                        <button class="btn btn-soft-primary btn-sm" data-prf-print="${F.esc(prf.id)}">A4</button>
                        ${!isConv && canConvert ? `<button class="btn btn-success btn-sm" data-prf-convert="${F.esc(prf.id)}">Transformer en vente</button>` : ''}
                        ${!isConv && canEdit ? `<button class="btn btn-secondary btn-sm" data-prf-edit="${F.esc(prf.id)}">Modifier</button>` : ''}
                        ${!isConv && canDelete ? `<button class="btn btn-soft-danger btn-sm" data-prf-del="${F.esc(prf.id)}">Suppr.</button>` : ''}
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

    const sInp = container.querySelector('#prf-search');
    global.Gestock.App.bindLiveTableSearch(sInp, container, (v) => { searchQuery = v; });

    container.querySelectorAll('[data-prf-filt]').forEach(btn => {
      btn.addEventListener('click', () => { filterStatus = btn.dataset.prfFilt; render(container); });
    });

    const btnNew = container.querySelector('#btn-new-proforma');
    if (btnNew) btnNew.addEventListener('click', () => openProformaModal(null));

    container.querySelectorAll('[data-prf-print]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prf = (Store.getState().proformas || []).find(p => p.id === btn.dataset.prfPrint);
        if (prf) printProformaA4(prf, Store.getState().settings);
      });
    });

    container.querySelectorAll('[data-prf-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prf = (Store.getState().proformas || []).find(p => p.id === btn.dataset.prfEdit);
        if (prf) openProformaModal(prf);
      });
    });

    container.querySelectorAll('[data-prf-convert]').forEach(btn => {
      btn.addEventListener('click', () => openConvertModal(btn.dataset.prfConvert));
    });

    container.querySelectorAll('[data-prf-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prf = (Store.getState().proformas || []).find(p => p.id === btn.dataset.prfDel);
        if (!prf) return;
        global.Gestock.App.doubleConfirmDelete({
          title: 'Supprimer une Facture Proforma',
          itemName: `${prf.number} — ${prf.customerName} (${fmt(prf.totalTTC)})`,
          impactText: 'Cette proforma sera définitivement effacée du registre (sans impact sur les stocks).',
          onConfirm: () => {
            try {
              Store.deleteProforma(prf.id);
              global.Gestock.App.toast(`Proforma ${prf.number} supprimée.`, 'info');
              render(container);
            } catch (err) {
              global.Gestock.App.toast(err.message, 'error');
            }
          }
        });
      });
    });
  }

  /* ===================== MODALE CRÉATION / MODIFICATION PROFORMA ===================== */

  function openProformaModal(existing) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const dec = state.settings.finance.decimals;
    const activeProducts = Store.getActiveProducts();
    const creditCustomers = state.customers.filter(c => !c.isWalkIn);
    const isEdit = Boolean(existing);

    const draft = {
      saleType: existing ? existing.saleType : 'cash',
      customerId: existing ? existing.customerId : 'cust_walkin',
      walkInName: (existing && existing.saleType === 'cash' && existing.customerId === 'cust_walkin' && existing.customerName !== 'Client Comptoir') ? existing.customerName : '',
      walkInPhone: (existing && existing.saleType === 'cash' && existing.customerId === 'cust_walkin') ? (existing.customerPhone || '') : '',
      date: existing ? existing.date : F.todayISO(),
      validUntil: existing ? existing.validUntil : F.addDaysISO(F.todayISO(), 15),
      notes: existing ? (existing.notes || '') : 'Offre valable 15 jours à compter de la date d\'émission.',
      lines: existing
        ? existing.items.map(l => {
          const p = state.products.find(x => x.id === l.productId);
          const uTTC = l.unitPriceTTC != null ? Number(l.unitPriceTTC) : (p ? Number(p.salePriceTTC) : V.ttcFromHt(l.unitPriceHT || 0, l.vatRate || 0, dec));
          return { productId: l.productId, qty: l.qty, discountPct: l.discountPct || 0, unitPriceTTC: uTTC };
        })
        : []
    };

    function computeDraftTotals() {
      let totalHT = 0, totalVAT = 0, totalTTC = 0;
      const detailed = draft.lines.map((l, idx) => {
        const p = state.products.find(x => x.id === l.productId);
        if (!p) return null;
        const uTTC = l.unitPriceTTC != null && !isNaN(Number(l.unitPriceTTC)) ? Math.max(0, Number(l.unitPriceTTC)) : Number(p.salePriceTTC || 0);
        const uHT = V.htFromTtc(uTTC, p.vatRate, 2);
        const calc = V.computeLineAmounts(uHT, l.qty, l.discountPct, p.vatRate, dec, uTTC);
        totalHT += calc.netHT;
        totalVAT += calc.vatAmount;
        totalTTC += calc.totalTTC;
        return { idx, product: p, ...l, unitPriceTTC: uTTC, unitPriceHT: uHT, ...calc };
      }).filter(Boolean);
      return {
        detailed,
        totalHT: V.roundMoney(totalHT, dec),
        totalVAT: V.roundMoney(totalVAT, dec),
        totalTTC: V.roundMoney(totalTTC, dec)
      };
    }

    function drawModal() {
      const totals = computeDraftTotals();
      global.Gestock.App.openModal({
        title: isEdit ? `Modifier la Proforma ${existing.number}` : 'Nouvelle Facture Proforma / Devis',
        size: 'modal-lg',
        body: `
          <div class="stack-md">
            <!-- Type client : Comptant ou Crédit -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-subtle);padding:4px;border-radius:10px;border:1px solid var(--border);">
              <button type="button" class="btn btn-sm ${draft.saleType === 'cash' ? 'btn-primary' : 'btn-ghost'}" id="prfm-type-cash">Client au Comptant</button>
              <button type="button" class="btn btn-sm ${draft.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="prfm-type-credit">Client à Crédit</button>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">${draft.saleType === 'credit' ? 'Client à crédit *' : 'Client (enregistré ou comptoir)'}</label>
                <select class="select" id="prfm-cust">
                  ${draft.saleType === 'credit'
                    ? `<option value="" ${!draft.customerId ? 'selected' : ''}>-- Choisir un client à crédit (obligatoire) --</option>` +
                      creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${draft.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')
                    : state.customers.map(c => `<option value="${F.esc(c.id)}" ${draft.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)}${!c.isWalkIn ? ' (' + F.esc(c.code) + ')' : ''}</option>`).join('')
                  }
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Date d'émission / Validité *</label>
                <div class="row" style="gap:6px;">
                  <input type="date" class="input" id="prfm-date" value="${F.esc(draft.date)}" />
                  <input type="date" class="input" id="prfm-valid" value="${F.esc(draft.validUntil)}" title="Valable jusqu'au" />
                </div>
              </div>

              ${draft.saleType === 'cash' && draft.customerId === 'cust_walkin' ? `
                <div class="form-group">
                  <label class="form-label">Nom du client / Société (optionnel sur la proforma)</label>
                  <input type="text" class="input" id="prfm-wname" value="${F.esc(draft.walkInName)}" placeholder="Ex : M. Kouadio / Éts Espoir" />
                </div>
                <div class="form-group">
                  <label class="form-label">Téléphone client (optionnel)</label>
                  <input type="text" class="input" id="prfm-wphone" value="${F.esc(draft.walkInPhone)}" placeholder="Ex : +225 07..." />
                </div>
              ` : ''}
            </div>

            <!-- Ajout de lignes produits avec saisie assistée + prix de vente personnalisable -->
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);" class="stack-sm">
              <div class="font-semibold" style="font-size:13px;">Ajouter un produit à la proforma (Saisie assistée &amp; Prix de vente)</div>
              <div class="row" style="flex-wrap:wrap;gap:8px;align-items:flex-end;">
                <div class="form-group" style="flex:3;min-width:220px;margin:0;">
                  <label class="form-label">Produit (rechercher par nom, SKU ou code-barres)</label>
                  <select class="select" id="prfm-add-prod">
                    <option value="">-- Sélectionner un produit --</option>
                    ${activeProducts.map(p => `<option value="${F.esc(p.id)}">${F.esc(p.name)} (${F.esc(p.sku)}) — ${fmt(p.salePriceTTC)} [Stock: ${p.stockQty}]</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="width:130px;margin:0;">
                  <label class="form-label">Prix Vente TTC (${F.esc(state.settings.finance.currencySymbol)})</label>
                  <input type="text" inputmode="numeric" class="input num font-semibold" id="prfm-add-price" value="" placeholder="Auto" style="text-align:right;" />
                </div>
                <div class="form-group" style="width:94px;margin:0;">
                  <label class="form-label">Qté</label>
                  <input type="number" min="1" step="1" inputmode="numeric" class="input num" id="prfm-add-qty" value="1" style="text-align:center;" />
                </div>
                <div class="form-group" style="width:78px;margin:0;">
                  <label class="form-label">Rem. %</label>
                  <input type="number" min="0" max="${state.settings.pos.maxDiscountPercent || 25}" step="0.5" class="input num" id="prfm-add-disc" value="0" />
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="prfm-add-btn">+ Ajouter</button>
              </div>
            </div>

            <!-- Tableau des lignes -->
            <div class="table-wrap" style="border:1px solid var(--border);border-radius:8px;">
              <table class="table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th class="text-right" style="width:135px;">Prix Vente TTC</th>
                    <th class="text-center" style="width:96px;">Qté</th>
                    <th class="text-center" style="width:76px;">Rem %</th>
                    <th class="text-right">Total TTC</th>
                    <th style="width:36px;"></th>
                  </tr>
                </thead>
                <tbody>
                  ${totals.detailed.length === 0
                    ? '<tr><td colspan="6" class="text-center text-muted" style="padding:20px;">Ajoutez au moins un article ci-dessus.</td></tr>'
                    : totals.detailed.map(l => {
                      const isCustomPrice = Math.round(Number(l.unitPriceTTC)) !== Math.round(Number(l.product.salePriceTTC));
                      return `
                      <tr>
                        <td>
                          <div class="font-semibold">${F.esc(l.product.name)}</div>
                          <div class="text-muted mono" style="font-size:11px;">${F.esc(l.product.sku)} · TVA ${l.product.vatRate}% · Stock : ${l.product.stockQty}${isCustomPrice ? ' · Tarif cat. ' + fmt(l.product.salePriceTTC) : ''}</div>
                        </td>
                        <td class="text-right">
                          <input type="text" inputmode="numeric" class="input num font-semibold prfm-l-price" data-idx="${l.idx}" value="${l.unitPriceTTC}" style="width:120px;text-align:right;padding:4px 7px;${isCustomPrice ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}" title="Prix de vente unitaire TTC modifiable" />
                        </td>
                        <td class="text-center"><input type="number" min="1" inputmode="numeric" class="input num prfm-l-qty" data-idx="${l.idx}" value="${l.qty}" style="width:84px;min-width:84px;text-align:center;padding:4px 6px;" /></td>
                        <td class="text-center"><input type="number" min="0" max="${state.settings.pos.maxDiscountPercent || 25}" class="input num prfm-l-disc" data-idx="${l.idx}" value="${l.discountPct}" style="width:60px;text-align:center;padding:4px 6px;" /></td>
                        <td class="text-right money font-bold" data-prfm-ltot="${l.idx}">${fmt(l.totalTTC)}</td>
                        <td class="text-right"><button type="button" class="btn-icon text-danger prfm-l-rm" data-idx="${l.idx}">×</button></td>
                      </tr>
                    `;
                    }).join('')
                  }
                </tbody>
              </table>
            </div>

            <!-- Récapitulatif montants + Notes -->
            <div class="grid-2" style="align-items:start;">
              <div class="form-group">
                <label class="form-label">Conditions / Observations sur la Proforma</label>
                <textarea class="textarea" id="prfm-notes" placeholder="Délai de livraison, validité de l'offre...">${F.esc(draft.notes)}</textarea>
              </div>
              <div style="padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);" class="stack-sm">
                <div class="row-between"><span class="text-muted">Total Hors Taxes</span><strong class="money" id="prfm-tot-ht">${fmt(totals.totalHT)}</strong></div>
                <div class="row-between"><span class="text-muted">Total TVA</span><strong class="money" id="prfm-tot-vat">${fmt(totals.totalVAT)}</strong></div>
                <div class="row-between" style="border-top:1px solid var(--border);padding-top:8px;font-size:16px;">
                  <span class="font-bold">TOTAL PROFORMA TTC</span>
                  <strong class="money text-primary" id="prfm-tot-ttc">${fmt(totals.totalTTC)}</strong>
                </div>
              </div>
            </div>
          </div>
        `,
        footer: `
          <button type="button" class="btn btn-secondary" id="prfm-cancel">Annuler</button>
          <button type="button" class="btn btn-primary" id="prfm-save" ${totals.detailed.length === 0 ? 'disabled' : ''}>${isEdit ? 'Enregistrer les modifications' : 'Créer la Facture Proforma'}</button>
        `,
        onMount(modalEl) {
          const syncInputs = () => {
            const dEl = modalEl.querySelector('#prfm-date');
            const vEl = modalEl.querySelector('#prfm-valid');
            const nEl = modalEl.querySelector('#prfm-notes');
            const wnEl = modalEl.querySelector('#prfm-wname');
            const wpEl = modalEl.querySelector('#prfm-wphone');
            if (dEl) draft.date = dEl.value;
            if (vEl) draft.validUntil = vEl.value;
            if (nEl) draft.notes = nEl.value;
            if (wnEl) draft.walkInName = wnEl.value;
            if (wpEl) draft.walkInPhone = wpEl.value;
          };

          modalEl.querySelector('#prfm-type-cash').addEventListener('click', () => {
            syncInputs();
            draft.saleType = 'cash';
            if (!draft.customerId) draft.customerId = 'cust_walkin';
            drawModal();
          });
          modalEl.querySelector('#prfm-type-credit').addEventListener('click', () => {
            syncInputs();
            draft.saleType = 'credit';
            if (draft.customerId === 'cust_walkin' || !creditCustomers.find(c => c.id === draft.customerId)) {
              draft.customerId = '';
            }
            drawModal();
          });
          modalEl.querySelector('#prfm-cust').addEventListener('change', (e) => {
            syncInputs();
            draft.customerId = e.target.value;
            drawModal();
          });

          const addProdSel = modalEl.querySelector('#prfm-add-prod');
          const addPriceInp = modalEl.querySelector('#prfm-add-price');
          const addQtyInp = modalEl.querySelector('#prfm-add-qty');
          const addDiscInp = modalEl.querySelector('#prfm-add-disc');

          if (addProdSel) {
            global.Gestock.App.enhanceProductSelect(addProdSel, {
              products: activeProducts,
              allowEmpty: true,
              priceMode: 'sale',
              placeholder: 'Taper nom, SKU ou code-barres du produit...',
              onSelect(prod) {
                if (addPriceInp && prod) {
                  addPriceInp.value = String(prod.salePriceTTC != null ? prod.salePriceTTC : 0);
                }
              }
            });
          }

          const doAddLine = () => {
            syncInputs();
            const pid = addProdSel ? addProdSel.value : '';
            const prod = activeProducts.find(p => p.id === pid);
            const qty = Math.max(1, Number((addQtyInp && addQtyInp.value) || 1));
            const disc = Math.max(0, Number((addDiscInp && addDiscInp.value) || 0));
            const rawPrice = addPriceInp ? String(addPriceInp.value || '').replace(/[^\d.,]/g, '').replace(',', '.') : '';
            const customPriceTTC = rawPrice !== '' && !isNaN(Number(rawPrice)) ? Math.max(0, Number(rawPrice)) : (prod ? Number(prod.salePriceTTC || 0) : 0);
            if (!pid || !prod) {
              global.Gestock.App.toast('Veuillez sélectionner un produit.', 'warning');
              return;
            }
            const ex = draft.lines.find(l => l.productId === pid && Math.round(Number(l.unitPriceTTC)) === Math.round(customPriceTTC));
            if (ex) {
              ex.qty += qty;
              ex.discountPct = disc;
            } else {
              draft.lines.push({ productId: pid, qty, discountPct: disc, unitPriceTTC: customPriceTTC });
            }
            drawModal();
          };

          modalEl.querySelector('#prfm-add-btn').addEventListener('click', doAddLine);
          if (addPriceInp) {
            addPriceInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doAddLine(); } });
          }

          const refreshLineTotalsInPlace = () => {
            const t = computeDraftTotals();
            t.detailed.forEach(dl => {
              const cell = modalEl.querySelector(`[data-prfm-ltot="${dl.idx}"]`);
              if (cell) cell.textContent = fmt(dl.totalTTC);
            });
            const htEl = modalEl.querySelector('#prfm-tot-ht');
            const vatEl = modalEl.querySelector('#prfm-tot-vat');
            const ttcEl = modalEl.querySelector('#prfm-tot-ttc');
            if (htEl) htEl.textContent = fmt(t.totalHT);
            if (vatEl) vatEl.textContent = fmt(t.totalVAT);
            if (ttcEl) ttcEl.textContent = fmt(t.totalTTC);
          };

          modalEl.querySelectorAll('.prfm-l-price').forEach(inp => {
            inp.addEventListener('input', (e) => {
              const idx = Number(inp.dataset.idx);
              const clean = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.');
              const num = Number(clean);
              if (!isNaN(num) && clean !== '') {
                draft.lines[idx].unitPriceTTC = Math.max(0, num);
                refreshLineTotalsInPlace();
              }
            });
            inp.addEventListener('change', () => {
              syncInputs();
              const idx = Number(inp.dataset.idx);
              const clean = String(inp.value || '').replace(/[^\d.,]/g, '').replace(',', '.');
              draft.lines[idx].unitPriceTTC = Math.max(0, Number(clean || 0));
              drawModal();
            });
          });

          modalEl.querySelectorAll('.prfm-l-qty').forEach(inp => {
            inp.addEventListener('change', () => {
              syncInputs();
              const idx = Number(inp.dataset.idx);
              draft.lines[idx].qty = Math.max(1, Number(inp.value || 1));
              drawModal();
            });
          });
          modalEl.querySelectorAll('.prfm-l-disc').forEach(inp => {
            inp.addEventListener('change', () => {
              syncInputs();
              const idx = Number(inp.dataset.idx);
              draft.lines[idx].discountPct = Math.max(0, Number(inp.value || 0));
              drawModal();
            });
          });
          modalEl.querySelectorAll('.prfm-l-rm').forEach(btn => {
            btn.addEventListener('click', () => {
              syncInputs();
              draft.lines.splice(Number(btn.dataset.idx), 1);
              drawModal();
            });
          });

          modalEl.querySelector('#prfm-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#prfm-save').addEventListener('click', () => {
            syncInputs();
            if (draft.saleType === 'credit' && (!draft.customerId || draft.customerId === 'cust_walkin')) {
              global.Gestock.App.toast('Veuillez sélectionner un client à crédit.', 'error');
              return;
            }
            const t = computeDraftTotals();
            const cObj = state.customers.find(c => c.id === draft.customerId);
            const cLabel = (draft.saleType === 'cash' && draft.walkInName.trim()) ? draft.walkInName.trim() : (cObj ? cObj.name : 'Client Comptoir');
            global.Gestock.App.confirmAction({
              title: isEdit ? 'Confirmer la modification de la proforma' : 'Confirmer la création de la proforma',
              message: `Voulez-vous enregistrer cette facture proforma (${draft.saleType === 'credit' ? 'Client à Crédit' : 'Client au Comptant'}) ?`,
              details: [
                { label: 'Client', value: cLabel },
                { label: 'Articles', value: `${draft.lines.length} ligne(s)` },
                { label: 'Total TTC', value: fmt(t.totalTTC) },
                { label: 'Valable jusqu\'au', value: F.formatDate(draft.validUntil) }
              ],
              confirmLabel: isEdit ? 'Enregistrer' : 'Créer la Proforma',
              onConfirm: () => {
                try {
                  const saved = Store.saveProforma({
                    id: existing ? existing.id : null,
                    date: draft.date,
                    validUntil: draft.validUntil,
                    saleType: draft.saleType,
                    customerId: draft.customerId,
                    walkInName: draft.walkInName,
                    walkInPhone: draft.walkInPhone,
                    items: draft.lines,
                    notes: draft.notes
                  });
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Proforma ${saved.number} enregistrée.`, 'success');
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

    drawModal();
  }

  /* ===================== TRANSFORMATION PROFORMA -> VENTE RÉELLE ===================== */

  function openConvertModal(proformaId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const prf = (state.proformas || []).find(p => p.id === proformaId);
    if (!prf || prf.status === 'converted') return;

    const fmt = (v) => F.formatMoney(v, state.settings);
    const enabledMethods = state.settings.pos.paymentMethods.filter(m => m.enabled);
    const methods = enabledMethods.length ? enabledMethods : [{ id: 'cash', label: 'Espèces' }];
    const creditCustomers = state.customers.filter(c => !c.isWalkIn);

    const conv = {
      saleType: prf.saleType || 'cash',
      customerId: prf.saleType === 'credit' ? (creditCustomers.find(c => c.id === prf.customerId) ? prf.customerId : '') : (prf.customerId || 'cust_walkin'),
      splits: [{ method: methods[0].id, amount: prf.saleType === 'cash' ? String(prf.totalTTC) : '', reference: '' }],
      notes: prf.notes || ''
    };

    function getTotalTendered() {
      return conv.splits.reduce((s, sp) => {
        const n = Number(String(sp.amount || '').replace(/[^\d.]/g, ''));
        return s + (isNaN(n) ? 0 : Math.max(0, n));
      }, 0);
    }

    function updateStatusBox(modalEl) {
      const box = modalEl.querySelector('#conv-status-box');
      const btn = modalEl.querySelector('#conv-submit');
      const tendered = getTotalTendered();
      if (conv.saleType === 'cash') {
        const diff = tendered - prf.totalTTC;
        if (box) {
          box.innerHTML = diff < 0
            ? `<div style="padding:8px 10px;border-radius:8px;background:var(--danger-soft);border:1px solid var(--danger-border);font-size:12.5px;" class="row-between"><span class="text-danger font-semibold">Encaissement insuffisant</span><strong class="money text-danger">Manque : ${fmt(Math.abs(diff))}</strong></div>`
            : `<div style="padding:8px 10px;border-radius:8px;background:var(--success-soft);border:1px solid var(--success-border);font-size:12.5px;" class="row-between"><span class="text-success font-semibold">Monnaie à rendre au client :</span><strong class="money text-success">${fmt(diff)}</strong></div>`;
        }
        if (btn) btn.disabled = diff < 0;
      } else {
        const paidNow = Math.min(prf.totalTTC, tendered);
        const rem = Math.max(0, prf.totalTTC - paidNow);
        const hasCust = Boolean(conv.customerId && conv.customerId !== 'cust_walkin');
        if (box) {
          box.innerHTML = `
            <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;">
              <div class="row-between"><span>Acompte encaissé maintenant :</span><strong class="money text-success">${fmt(paidNow)}</strong></div>
              <div class="row-between" style="margin-top:3px;"><span>Reste porté à crédit :</span><strong class="money text-danger">${fmt(rem)}</strong></div>
            </div>
          `;
        }
        if (btn) btn.disabled = !hasCust;
      }
    }

    // Vérifier disponibilité stock avant conversion
    const stockIssues = prf.items.map(l => {
      const p = state.products.find(x => x.id === l.productId);
      if (!p) return `${l.productName} : produit introuvable`;
      if (p.dormant) return `${p.name} : produit en veille`;
      if (!state.settings.pos.allowNegativeStock && p.stockQty < l.qty) {
        return `${p.name} : stock disponible ${p.stockQty}, demandé ${l.qty}`;
      }
      return null;
    }).filter(Boolean);

    function drawConvert() {
      global.Gestock.App.openModal({
        title: `Transformer en Vente — ${prf.number}`,
        body: `
          <div class="stack-md">
            <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--primary-border);font-size:12.5px;">
              <div class="row-between">
                <span>Proforma <strong>${F.esc(prf.number)}</strong> · ${F.esc(prf.customerName)} (${prf.items.length} ligne(s))</span>
                <strong class="money text-primary" style="font-size:15px;">${fmt(prf.totalTTC)}</strong>
              </div>
            </div>

            ${stockIssues.length > 0 ? `
              <div style="padding:10px 12px;border-radius:8px;background:var(--danger-soft);border:1px solid var(--danger-border);font-size:12px;color:#991b1b;">
                <strong>Alerte Stock :</strong>
                <ul style="margin:4px 0 0 16px;">${stockIssues.map(i => `<li>${F.esc(i)}</li>`).join('')}</ul>
              </div>
            ` : ''}

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-subtle);padding:4px;border-radius:10px;border:1px solid var(--border);">
              <button type="button" class="btn btn-sm ${conv.saleType === 'cash' ? 'btn-success' : 'btn-ghost'}" id="conv-cash">Vente au Comptant</button>
              <button type="button" class="btn btn-sm ${conv.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="conv-credit">Vente à Crédit</button>
            </div>

            <div class="form-group">
              <label class="form-label">${conv.saleType === 'credit' ? 'Client à crédit *' : 'Client'}</label>
              <select class="select" id="conv-cust">
                ${conv.saleType === 'credit'
                  ? `<option value="" ${!conv.customerId ? 'selected' : ''}>-- Choisir un client à crédit (obligatoire) --</option>` +
                    creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${conv.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')
                  : state.customers.map(c => `<option value="${F.esc(c.id)}" ${conv.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)}${!c.isWalkIn ? ' (' + F.esc(c.code) + ')' : ''}</option>`).join('')
                }
              </select>
            </div>

            <div class="stack-sm">
              <div class="row-between">
                <span class="form-label" style="margin:0;">${conv.saleType === 'cash' ? 'Règlement(s) encaissé(s) *' : 'Acompte immédiat (optionnel)'}</span>
                <div class="row" style="gap:6px;">
                  <button type="button" class="btn btn-ghost btn-sm" id="conv-exact" style="color:var(--primary);">Montant exact</button>
                  <button type="button" class="btn btn-soft-primary btn-sm" id="conv-add-sp">+ Mode</button>
                </div>
              </div>
              ${conv.splits.map((sp, idx) => `
                <div class="pay-split-row ${conv.splits.length === 1 ? 'single' : ''}">
                  <select class="select conv-sp-m" data-idx="${idx}">
                    ${methods.map(m => `<option value="${F.esc(m.id)}" ${sp.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
                  </select>
                  <input type="text" inputmode="numeric" class="input num conv-sp-a" data-idx="${idx}" value="${F.esc(sp.amount)}" placeholder="Montant" style="text-align:right;font-weight:600;" />
                  ${conv.splits.length > 1 ? `<button type="button" class="btn-icon text-danger conv-sp-rm" data-idx="${idx}">×</button>` : ''}
                </div>
              `).join('')}
            </div>

            <div id="conv-status-box"></div>
          </div>
        `,
        footer: `
          <button type="button" class="btn btn-secondary" id="conv-cancel">Annuler</button>
          <button type="button" class="btn ${conv.saleType === 'credit' ? 'btn-primary' : 'btn-success'}" id="conv-submit">Valider la transformation en vente</button>
        `,
        onMount(modalEl) {
          updateStatusBox(modalEl);

          modalEl.querySelector('#conv-cash').addEventListener('click', () => {
            conv.saleType = 'cash';
            if (!conv.customerId) conv.customerId = 'cust_walkin';
            if (getTotalTendered() === 0) conv.splits[0].amount = String(prf.totalTTC);
            drawConvert();
          });
          modalEl.querySelector('#conv-credit').addEventListener('click', () => {
            conv.saleType = 'credit';
            if (conv.customerId === 'cust_walkin' || !creditCustomers.find(c => c.id === conv.customerId)) {
              conv.customerId = '';
            }
            conv.splits = [{ method: methods[0].id, amount: '', reference: '' }];
            drawConvert();
          });
          modalEl.querySelector('#conv-cust').addEventListener('change', (e) => {
            conv.customerId = e.target.value;
            updateStatusBox(modalEl);
          });
          modalEl.querySelector('#conv-exact').addEventListener('click', () => {
            const others = conv.splits.slice(0, -1).reduce((s, sp) => s + Number(sp.amount || 0), 0);
            conv.splits[conv.splits.length - 1].amount = String(Math.max(0, prf.totalTTC - others));
            drawConvert();
          });
          modalEl.querySelector('#conv-add-sp').addEventListener('click', () => {
            const remain = Math.max(0, prf.totalTTC - getTotalTendered());
            conv.splits.push({ method: methods[0].id, amount: remain > 0 ? String(remain) : '', reference: '' });
            drawConvert();
          });
          modalEl.querySelectorAll('.conv-sp-m').forEach(sel => {
            sel.addEventListener('change', () => { conv.splits[Number(sel.dataset.idx)].method = sel.value; });
          });
          modalEl.querySelectorAll('.conv-sp-a').forEach(inp => {
            inp.addEventListener('input', (e) => {
              conv.splits[Number(inp.dataset.idx)].amount = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.');
              updateStatusBox(modalEl);
            });
          });
          modalEl.querySelectorAll('.conv-sp-rm').forEach(btn => {
            btn.addEventListener('click', () => { conv.splits.splice(Number(btn.dataset.idx), 1); drawConvert(); });
          });

          modalEl.querySelector('#conv-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#conv-submit').addEventListener('click', () => {
            const activeSplits = conv.splits.map(s => ({ method: s.method, amount: Number(s.amount || 0), reference: s.reference || '' })).filter(s => s.amount > 0);
            const cObj = state.customers.find(c => c.id === conv.customerId);
            global.Gestock.App.confirmAction({
              title: 'Confirmer la transformation en vente définitive',
              message: `Transformer la proforma ${prf.number} en vente réelle (${conv.saleType === 'credit' ? 'À Crédit' : 'Au Comptant'}) ? Les stocks seront immédiatement déduits (IAS 2).`,
              details: [
                { label: 'Client', value: cObj ? cObj.name : prf.customerName },
                { label: 'Total TTC', value: fmt(prf.totalTTC) },
                { label: 'Montant versé', value: fmt(getTotalTendered()) }
              ],
              confirmLabel: 'Transformer en Vente',
              confirmClass: conv.saleType === 'credit' ? 'btn-primary' : 'btn-success',
              onConfirm: () => {
                try {
                  const { invoice } = Store.convertProformaToSale(prf.id, {
                    saleType: conv.saleType,
                    customerId: conv.customerId,
                    paymentSplits: activeSplits,
                    notes: conv.notes
                  });
                  const invCustomer = Store.getState().customers.find(c => c.id === invoice.customerId);
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Proforma ${prf.number} transformée en vente ${invoice.number} !`, 'success');
                  global.Gestock.App.renderCurrentView();

                  global.Gestock.App.openModal({
                    title: `Vente créée — ${invoice.number}`,
                    size: 'modal-sm',
                    body: `<p style="font-size:13.5px;">La proforma <strong>${F.esc(prf.number)}</strong> a été transformée avec succès en facture définitive <strong>${F.esc(invoice.number)}</strong> (${fmt(invoice.totalTTC)}).</p>`,
                    footer: `
                      <button class="btn btn-secondary" id="cv-tkt">Ticket 80mm</button>
                      <button class="btn btn-soft-primary" id="cv-a4">Facture A4</button>
                      <button class="btn btn-secondary" id="cv-bl">Bon Livraison</button>
                      <button class="btn btn-primary" id="cv-ok">Fermer</button>
                    `,
                    onMount(m2) {
                      m2.querySelector('#cv-tkt').addEventListener('click', () => global.Gestock.Print.printTicket80mm(invoice, Store.getState().settings));
                      m2.querySelector('#cv-a4').addEventListener('click', () => global.Gestock.Print.printInvoiceA4(invoice, invCustomer, Store.getState().settings));
                      m2.querySelector('#cv-bl').addEventListener('click', () => global.Gestock.Print.printDeliveryNoteA4(invoice, invCustomer, Store.getState().settings));
                      m2.querySelector('#cv-ok').addEventListener('click', () => global.Gestock.App.closeModal());
                    }
                  });
                } catch (err) {
                  global.Gestock.App.toast(err.message, 'error');
                }
              }
            });
          });
        }
      });
    }

    drawConvert();
  }

  /* ===================== IMPRESSION FACTURE PROFORMA A4 (AVEC LOGO) ===================== */

  function printProformaA4(prf, settings) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'FACTURE PROFORMA / DEVIS',
          metaHtml: `N° <strong>${F.esc(prf.number)}</strong><br/>Émise le ${F.formatDate(prf.date)}<br/>Valable jusqu'au <strong>${F.formatDate(prf.validUntil)}</strong>`
        })}

        <div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:14px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;">
          <div>
            <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Destinataire</div>
            <div style="font-size:14px;font-weight:800;margin-top:2px;">${F.esc(prf.customerName)}</div>
            ${prf.customerPhone ? `<div style="font-size:11.5px;color:#475569;">Tél : ${F.esc(prf.customerPhone)}</div>` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Condition de règlement envisagée</div>
            <div style="font-size:13px;font-weight:700;margin-top:2px;">${prf.saleType === 'credit' ? 'Vente à Crédit (En compte)' : 'Vente au Comptant'}</div>
            ${prf.status === 'converted' ? `<div style="font-size:11px;color:#059669;font-weight:700;margin-top:2px;">Transformée en ${F.esc(prf.convertedInvoiceNumber)}</div>` : ''}
          </div>
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th>Réf.</th>
              <th>Désignation</th>
              <th style="text-align:center;">Qté</th>
              <th style="text-align:right;">PU HT</th>
              <th style="text-align:center;">Rem.</th>
              <th style="text-align:center;">TVA</th>
              <th style="text-align:right;">Montant TTC</th>
            </tr>
          </thead>
          <tbody>
            ${(prf.items || []).map(l => `
              <tr>
                <td style="font-family:monospace;font-size:11px;">${F.esc(l.sku)}</td>
                <td>${F.esc(l.productName)}</td>
                <td style="text-align:center;">${l.qty} ${F.esc(l.unit || '')}</td>
                <td style="text-align:right;">${fmt(l.unitPriceHT)}</td>
                <td style="text-align:center;">${l.discountPct ? l.discountPct + '%' : '—'}</td>
                <td style="text-align:center;">${l.vatRate}%</td>
                <td style="text-align:right;"><strong>${fmt(l.totalTTC)}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <table class="print-table" style="width:300px;margin:0;">
            <tr><td>Total Hors Taxes</td><td style="text-align:right;">${fmt(prf.totalHT)}</td></tr>
            <tr><td>Total TVA</td><td style="text-align:right;">${fmt(prf.totalVAT)}</td></tr>
            <tr style="background:#f1f5f9;font-size:14px;"><td><strong>NET À PAYER TTC</strong></td><td style="text-align:right;"><strong>${fmt(prf.totalTTC)}</strong></td></tr>
          </table>
        </div>

        ${prf.notes ? `<div style="margin-top:14px;padding:8px 10px;border-left:3px solid #2563eb;background:#f8fafc;font-size:11.5px;"><strong>Conditions / Notes :</strong> ${F.esc(prf.notes)}</div>` : ''}

        <div style="margin-top:14px;font-size:10.5px;color:#64748b;text-align:center;font-style:italic;">
          Document à titre de devis / facture proforma — Ne constitue pas une facture définitive et n'entraîne aucun mouvement de stock.
        </div>

        ${global.Gestock.Print.renderPrintFooter({ operatorName: prf.user, operationDateTime: prf.timestamp || prf.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Proformas = { render, openProformaModal, openConvertModal, printProformaA4 };
})(window);
