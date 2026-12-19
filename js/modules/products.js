/**
 * GeStock Pro — Module Catalogue Produits & Fiche Produit Complète
 * - Import Excel (.xlsx / .csv) pour constituer la base produits
 * - Sélection multiple : Fusion (tracée en opération sensible) & Affectation groupée (Emplacement, Famille, Catégorie)
 * - Protection stricte suppression (interdite si opération existante)
 * - Mise en veille uniquement si stock = 0 (masqué partout + état dédié avec date de mise en veille)
 */
(function (global) {
  'use strict';

  let catalogView = 'active'; // 'active' | 'dormant'
  let searchQuery = '';
  let categoryFilter = 'ALL';
  let locationFilter = 'ALL';
  let statusFilter = 'ALL';
  const selectedIds = new Set();

  function render(container) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const method = state.settings.finance.valuationMethod || 'CUMP';
    const fmt = (v) => F.formatMoney(v, state.settings);

    const activeProducts = Store.getActiveProducts();
    const dormantProducts = Store.getDormantProducts();

    // Nettoyer sélections obsolètes
    const activeSet = new Set(activeProducts.map(p => p.id));
    Array.from(selectedIds).forEach(id => { if (!activeSet.has(id)) selectedIds.delete(id); });

    const sourceList = catalogView === 'dormant' ? dormantProducts : activeProducts;
    const filtered = sourceList.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (locationFilter !== 'ALL' && (p.location || '') !== locationFilter) return false;
      if (catalogView === 'active') {
        if (statusFilter === 'LOW' && p.stockQty > p.minStock) return false;
        if (statusFilter === 'OUT' && p.stockQty > 0) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${p.supplier} ${p.category} ${p.family || ''} ${p.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const locations = state.settings.referentials.locations || [];
    const canCreate = Store.hasPermission('products:create');
    const canImport = Store.hasPermission('products:import');
    const canEdit = Store.hasPermission('products:edit');
    const canMerge = Store.hasPermission('products:merge');
    const canDormant = Store.hasPermission('products:dormant');

    container.innerHTML = `
      <div class="stack-md">
        <!-- Onglets Actifs vs Produits en Veille -->
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <div class="tabs" style="border-bottom:none;">
            <button class="tab-btn ${catalogView === 'active' ? 'active' : ''}" data-cview="active">Produits Actifs (${activeProducts.length})</button>
            <button class="tab-btn ${catalogView === 'dormant' ? 'active' : ''}" data-cview="dormant">Produits en Veille (${dormantProducts.length})</button>
          </div>
          <div class="row" style="flex-wrap:wrap;">
            ${catalogView === 'dormant' ? '<button class="btn btn-soft-primary btn-sm" id="btn-print-dormant-a4">Imprimer État Produits en Veille (A4)</button>' : ''}
            <button class="btn btn-soft-primary btn-sm" id="btn-print-custom-listing">Listing A4 Multi-Critères</button>
            ${canImport && catalogView === 'active' ? '<button class="btn btn-secondary btn-sm" id="btn-import-excel">Importer Excel (.xlsx / .csv)</button>' : ''}
            <button class="btn btn-secondary btn-sm" id="btn-export-products-csv">Exporter CSV</button>
            ${canCreate && catalogView === 'active' ? `<button class="btn btn-primary" id="btn-new-product">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau Produit
            </button>` : ''}
          </div>
        </div>

        <!-- Barre d'outils & Filtres -->
        <div class="card card-body-tight">
          <div class="row" style="flex-wrap:wrap;gap:10px;">
            <div class="search-box" style="flex:1;min-width:240px;max-width:360px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" class="input" id="prod-search" placeholder="Nom, SKU, code-barres, famille, emplacement..." value="${F.esc(searchQuery)}" />
            </div>
            <select class="select" id="prod-cat-filter" style="width:190px;">
              <option value="ALL">Toutes catégories</option>
              ${state.settings.referentials.categories.map(c => `<option value="${F.esc(c)}" ${categoryFilter === c ? 'selected' : ''}>${F.esc(c)}</option>`).join('')}
            </select>
            <select class="select" id="prod-loc-filter" style="width:190px;">
              <option value="ALL">Tous emplacements rayon</option>
              ${locations.map(l => `<option value="${F.esc(l)}" ${locationFilter === l ? 'selected' : ''}>${F.esc(l)}</option>`).join('')}
            </select>
            ${catalogView === 'active' ? `
              <select class="select" id="prod-status-filter" style="width:155px;">
                <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>Tous les stocks</option>
                <option value="LOW" ${statusFilter === 'LOW' ? 'selected' : ''}>Stock bas / alerte</option>
                <option value="OUT" ${statusFilter === 'OUT' ? 'selected' : ''}>Stock = 0 (Veille possible)</option>
              </select>
            ` : ''}
          </div>
        </div>

        <!-- Barre d'Actions Groupées (Sélection multiple : Affectation & Fusion) -->
        ${catalogView === 'active' && selectedIds.size > 0 ? `
          <div class="card card-body-tight" style="background:var(--primary-soft);border-color:var(--primary-border);">
            <div class="row-between" style="flex-wrap:wrap;gap:10px;">
              <div class="row">
                <span class="badge badge-primary">${selectedIds.size} produit(s) sélectionné(s)</span>
                <button class="btn btn-ghost btn-sm" id="btn-clear-sel">Tout désélectionner</button>
              </div>
              <div class="row">
                ${canEdit ? '<button class="btn btn-primary btn-sm" id="btn-bulk-assign">Affecter Emplacement / Famille / Catégorie</button>' : ''}
                ${canMerge ? `<button class="btn btn-sm" id="btn-merge-prods" ${selectedIds.size < 2 ? 'disabled title="Sélectionnez au moins 2 produits"' : ''} style="background:var(--purple);color:#fff;">Fusionner (${selectedIds.size} produits)</button>` : ''}
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Tableau Produits -->
        <div class="card">
          <div class="table-wrap">
            ${catalogView === 'active' ? `
              <table class="table">
                <thead>
                  <tr>
                    <th style="width:36px;"><input type="checkbox" id="prod-check-all" ${filtered.length > 0 && filtered.every(p => selectedIds.has(p.id)) ? 'checked' : ''} /></th>
                    <th>Produit & Codes</th>
                    <th>Catégorie / Famille</th>
                    <th>Emplacement</th>
                    <th class="text-right">CUMP HT</th>
                    <th class="text-right">Prix TTC</th>
                    <th class="text-right">Stock</th>
                    <th class="text-right">Valeur (${F.esc(method)})</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:36px;">Aucun produit actif trouvé.</td></tr>' : filtered.map(p => {
                    const val = V.getProductStockValue(p, method);
                    const stockBadge = p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success');
                    return `
                      <tr class="clickable" data-sheet="${F.esc(p.id)}">
                        <td data-stop-prop="1"><input type="checkbox" class="prod-row-chk" value="${F.esc(p.id)}" ${selectedIds.has(p.id) ? 'checked' : ''} /></td>
                        <td>
                          <div class="font-semibold">${F.esc(p.name)}</div>
                          <div class="text-muted mono" style="font-size:11.5px;">${F.esc(p.sku)} · EAN ${F.esc(p.barcode)}${p.supplier ? ' · ' + F.esc(p.supplier) : ''}</div>
                        </td>
                        <td>
                          <span class="badge badge-neutral">${F.esc(p.category)}</span>
                          ${p.family ? `<div class="text-muted" style="font-size:11px;margin-top:2px;">${F.esc(p.family)}</div>` : ''}
                        </td>
                        <td class="text-secondary" style="font-size:12px;">${F.esc(p.location || '—')}</td>
                        <td class="text-right money text-secondary">${fmt(p.cump)}</td>
                        <td class="text-right money font-bold text-primary">${fmt(p.salePriceTTC)}</td>
                        <td class="text-right"><span class="badge ${stockBadge}">${p.stockQty} ${F.esc(p.unit)}</span></td>
                        <td class="text-right money font-semibold">${fmt(val)}</td>
                        <td class="text-right" data-stop-prop="1">
                          <button class="btn btn-soft-primary btn-sm" data-sheet-btn="${F.esc(p.id)}">Fiche</button>
                          ${canEdit ? `<button class="btn btn-ghost btn-sm" data-edit-btn="${F.esc(p.id)}">Modifier</button>` : ''}
                          ${canDormant && Number(p.stockQty) === 0 ? `<button class="btn btn-sm" data-dormant-btn="${F.esc(p.id)}" style="background:var(--warning-soft);color:var(--warning);" title="Mettre ce produit en veille (stock = 0)">Veille</button>` : ''}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            ` : `
              <table class="table">
                <thead>
                  <tr>
                    <th>Produit & SKU</th>
                    <th>Catégorie / Famille</th>
                    <th>Emplacement</th>
                    <th>Date Mise en Veille</th>
                    <th>Opérateur</th>
                    <th>Motif</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:36px;">Aucun produit en veille. Seuls les produits dont le stock est égal à 0 peuvent être mis en veille.</td></tr>' : filtered.map(p => `
                    <tr>
                      <td><div class="font-semibold">${F.esc(p.name)}</div><div class="text-muted mono" style="font-size:11.5px;">${F.esc(p.sku)} · Stock : 0 ${F.esc(p.unit)}</div></td>
                      <td><span class="badge badge-neutral">${F.esc(p.category)}</span>${p.family ? ' · ' + F.esc(p.family) : ''}</td>
                      <td>${F.esc(p.location || '—')}</td>
                      <td class="font-semibold text-warning">${F.formatDate(p.dormantDate)}</td>
                      <td>${F.esc(p.dormantBy || '—')}</td>
                      <td class="text-muted">${F.esc(p.dormantReason || '—')}</td>
                      <td class="text-right">
                        <button class="btn btn-soft-primary btn-sm" data-sheet-btn="${F.esc(p.id)}">Fiche</button>
                        ${canDormant ? `<button class="btn btn-success btn-sm" data-reactivate-btn="${F.esc(p.id)}">Réactiver</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-cview]').forEach(b => b.addEventListener('click', () => { catalogView = b.dataset.cview; render(container); }));
    global.Gestock.App.bindLiveTableSearch(container.querySelector('#prod-search'), container, (v) => { searchQuery = v; });
    container.querySelector('#prod-cat-filter').addEventListener('change', (e) => { categoryFilter = e.target.value; render(container); });
    container.querySelector('#prod-loc-filter').addEventListener('change', (e) => { locationFilter = e.target.value; render(container); });
    const stF = container.querySelector('#prod-status-filter');
    if (stF) stF.addEventListener('change', (e) => { statusFilter = e.target.value; render(container); });

    const newBtn = container.querySelector('#btn-new-product');
    if (newBtn) newBtn.addEventListener('click', () => openProductForm(null));
    const impBtn = container.querySelector('#btn-import-excel');
    if (impBtn) impBtn.addEventListener('click', () => openExcelImportModal());
    const prDorm = container.querySelector('#btn-print-dormant-a4');
    if (prDorm) prDorm.addEventListener('click', () => global.Gestock.Modules.Reports.printDormantProductsA4());
    const prCustLst = container.querySelector('#btn-print-custom-listing');
    if (prCustLst) prCustLst.addEventListener('click', () => global.Gestock.Modules.Reports.openCustomProductListing());

    // Sélection multiple
    const chkAll = container.querySelector('#prod-check-all');
    if (chkAll) {
      chkAll.addEventListener('change', () => {
        if (chkAll.checked) filtered.forEach(p => selectedIds.add(p.id));
        else filtered.forEach(p => selectedIds.delete(p.id));
        render(container);
      });
    }
    container.querySelectorAll('.prod-row-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) selectedIds.add(chk.value);
        else selectedIds.delete(chk.value);
        render(container);
      });
    });

    const clrSel = container.querySelector('#btn-clear-sel');
    if (clrSel) clrSel.addEventListener('click', () => { selectedIds.clear(); render(container); });
    const bulkBtn = container.querySelector('#btn-bulk-assign');
    if (bulkBtn) bulkBtn.addEventListener('click', () => openBulkAssignModal(Array.from(selectedIds)));
    const mergeBtn = container.querySelector('#btn-merge-prods');
    if (mergeBtn) mergeBtn.addEventListener('click', () => openMergeProductsModal(Array.from(selectedIds)));

    container.querySelector('#btn-export-products-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `catalogue-produits-${catalogView}-${F.todayISO()}.csv`,
        ['SKU', 'CodeBarres', 'Nom', 'Categorie', 'Famille', 'Marque', 'Unite', 'CUMP_HT', 'PrixVente_HT', 'TVA_%', 'PrixVente_TTC', 'Stock', 'SeuilMin', 'Emplacement', 'Fournisseur', 'EnVeille', 'DateVeille'],
        filtered.map(p => [p.sku, p.barcode, p.name, p.category, p.family || '', p.brand, p.unit, p.cump, p.salePriceHT, p.vatRate, p.salePriceTTC, p.stockQty, p.minStock, p.location, p.supplier, p.dormant ? 'Oui' : 'Non', p.dormantDate || ''])
      );
      global.Gestock.App.toast('Catalogue exporté en CSV.', 'success');
    });

    container.querySelectorAll('[data-sheet]').forEach(tr => tr.addEventListener('click', () => openProductSheet(tr.dataset.sheet)));
    container.querySelectorAll('[data-sheet-btn]').forEach(btn => btn.addEventListener('click', () => openProductSheet(btn.dataset.sheetBtn)));
    container.querySelectorAll('[data-edit-btn]').forEach(btn => btn.addEventListener('click', () => openProductForm(btn.dataset.editBtn)));
    container.querySelectorAll('[data-dormant-btn]').forEach(btn => btn.addEventListener('click', () => openDormantModal(btn.dataset.dormantBtn)));
    container.querySelectorAll('[data-reactivate-btn]').forEach(btn => btn.addEventListener('click', () => {
      const p = state.products.find(x => x.id === btn.dataset.reactivateBtn);
      if (!p) return;
      global.Gestock.App.confirmAction({
        title: 'Réactiver un produit en veille',
        message: `Remettre "${p.name}" (${p.sku}) dans le catalogue actif et à la caisse ?`,
        confirmLabel: 'Réactiver le produit',
        confirmClass: 'btn-success',
        onConfirm: () => {
          Store.reactivateProduct(p.id);
          global.Gestock.App.toast(`Produit "${p.name}" réactivé.`, 'success');
          render(container);
        }
      });
    }));
  }

  /**
   * MODALE IMPORT FICHIER EXCEL (.xlsx / .csv)
   */
  function openExcelImportModal() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    let parsedRecords = [];

    const body = `
      <div class="stack-md">
        <div class="row-between" style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);flex-wrap:wrap;gap:8px;">
          <div style="font-size:12.5px;">
            Importez un fichier <strong>Excel (.xlsx)</strong> ou <strong>CSV (.csv)</strong> contenant vos produits (Nom, SKU, CodeBarres, Catégorie, Famille, Prix Achat HT, Prix Vente TTC, TVA, Stock, Emplacement, Fournisseur).
          </div>
          <button type="button" class="btn btn-soft-primary btn-sm" id="imp-dl-template">Télécharger le Modèle</button>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Sélectionner le fichier Excel / CSV *</label>
            <input type="file" class="input" id="imp-file" accept=".xlsx,.csv,.txt,.tsv" />
          </div>
          <div class="form-group" style="justify-content:flex-end;">
            <label class="switch">
              <input type="checkbox" id="imp-update-existing" />
              <span class="switch-track"></span>
              <span style="font-size:12.5px;">Mettre à jour si le SKU existe déjà</span>
            </label>
          </div>
        </div>

        <div id="imp-preview-host" class="text-muted" style="font-size:12.5px;text-align:center;padding:18px;border:1px dashed var(--border-strong);border-radius:8px;">
          Choisissez un fichier .xlsx ou .csv pour prévisualiser les produits avant import.
        </div>
      </div>
    `;

    global.Gestock.App.openModal({
      title: 'Importer des Produits depuis Excel (.xlsx / .csv)',
      size: 'modal-lg',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="imp-cancel">Fermer</button>
        <button type="button" class="btn btn-primary" id="imp-confirm" disabled>Importer dans la base produits</button>
      `,
      onMount(modalEl) {
        const previewHost = modalEl.querySelector('#imp-preview-host');
        const confirmBtn = modalEl.querySelector('#imp-confirm');

        modalEl.querySelector('#imp-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#imp-dl-template').addEventListener('click', () => {
          global.Gestock.ExcelImport.downloadTemplate();
          global.Gestock.App.toast('Fichier modèle téléchargé (ouvrable dans Excel).', 'success');
        });

        modalEl.querySelector('#imp-file').addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const res = await global.Gestock.ExcelImport.parseProductFile(file);
            parsedRecords = res.records;
            confirmBtn.disabled = parsedRecords.length === 0;
            previewHost.style.textAlign = 'left';
            previewHost.style.padding = '0';
            previewHost.style.border = 'none';
            previewHost.innerHTML = `
              <div class="stack-sm">
                <div class="row-between">
                  <span class="badge badge-success">${parsedRecords.length} produit(s) détecté(s) dans "${F.esc(file.name)}"</span>
                  <span class="text-muted" style="font-size:11.5px;">Aperçu des 10 premières lignes</span>
                </div>
                <div class="table-wrap card" style="max-height:240px;overflow-y:auto;">
                  <table class="table">
                    <thead><tr><th>SKU</th><th>Nom</th><th>Catégorie</th><th>Emplacement</th><th class="text-right">Achat HT</th><th class="text-right">Vente TTC</th><th class="text-right">Stock</th></tr></thead>
                    <tbody>
                      ${parsedRecords.slice(0, 10).map(r => `
                        <tr>
                          <td class="mono">${F.esc(r.sku || '(auto)')}</td>
                          <td class="font-semibold">${F.esc(r.name)}</td>
                          <td>${F.esc(r.category)}</td>
                          <td>${F.esc(r.location || '—')}</td>
                          <td class="text-right money">${F.formatMoney(r.purchasePriceHT)}</td>
                          <td class="text-right money font-bold">${F.formatMoney(r.salePriceTTC)}</td>
                          <td class="text-right num">${r.stockQty}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `;
          } catch (err) {
            parsedRecords = [];
            confirmBtn.disabled = true;
            previewHost.innerHTML = `<div class="text-danger font-semibold">${F.esc(err.message)}</div>`;
          }
        });

        confirmBtn.addEventListener('click', () => {
          if (parsedRecords.length === 0) return;
          const upd = modalEl.querySelector('#imp-update-existing').checked;
          global.Gestock.App.confirmAction({
            title: 'Confirmer l\'importation de la base produits',
            message: `Importer ${parsedRecords.length} fiche(s) produit dans GeStock Pro ?`,
            confirmLabel: 'Lancer l\'importation',
            onConfirm: () => {
              const stats = Store.importProductsBatch(parsedRecords, { updateExisting: upd });
              global.Gestock.App.closeModal();
              global.Gestock.App.toast(`Import terminé : ${stats.created} créé(s), ${stats.updated} mis à jour, ${stats.skipped} ignoré(s).`, 'success');
              global.Gestock.App.renderCurrentView();
            }
          });
        });
      }
    });
  }

  /**
   * MODALE AFFECTATION GROUPÉE (Emplacement rayon, Famille, Catégorie)
   */
  function openBulkAssignModal(ids) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const ref = Store.getState().settings.referentials;

    const body = `
      <form id="bulk-assign-form" class="stack-md">
        <div class="text-secondary" style="font-size:13px;">
          Affectez en une seule opération les <strong>${ids.length} produit(s) sélectionné(s)</strong> à un emplacement rayon, une famille et/ou une catégorie. Laissez « Ne pas modifier » pour les champs inchangés.
        </div>
        <div class="form-group">
          <label class="form-label">Emplacement Rayon</label>
          <select class="select" name="location">
            <option value="">— Ne pas modifier —</option>
            ${(ref.locations || []).map(l => `<option value="${F.esc(l)}">${F.esc(l)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Famille Produit</label>
          <select class="select" name="family">
            <option value="">— Ne pas modifier —</option>
            ${(ref.families || []).map(f => `<option value="${F.esc(f)}">${F.esc(f)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Catégorie</label>
          <select class="select" name="category">
            <option value="">— Ne pas modifier —</option>
            ${(ref.categories || []).map(c => `<option value="${F.esc(c)}">${F.esc(c)}</option>`).join('')}
          </select>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: `Affectation groupée (${ids.length} produit(s))`,
      size: 'modal-sm',
      body,
      footer: `<button type="button" class="btn btn-secondary" id="ba-cancel">Annuler</button><button type="submit" form="bulk-assign-form" class="btn btn-primary">Appliquer l'affectation</button>`,
      onMount(modalEl) {
        modalEl.querySelector('#ba-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#bulk-assign-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = { location: fd.get('location'), family: fd.get('family'), category: fd.get('category') };
          global.Gestock.App.confirmAction({
            title: 'Confirmer l\'affectation groupée',
            message: `Appliquer ces changements à ${ids.length} produit(s) ?`,
            confirmLabel: 'Confirmer',
            onConfirm: () => {
              try {
                const n = Store.bulkAssignProducts(ids, payload);
                selectedIds.clear();
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`${n} produit(s) mis à jour.`, 'success');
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

  /**
   * MODALE FUSION DE PRODUITS (OPÉRATION SENSIBLE TRACÉE DANS L'AUDIT)
   */
  function openMergeProductsModal(ids) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const prods = ids.map(id => state.products.find(p => p.id === id)).filter(Boolean);
    if (prods.length < 2) return;

    const totalStockAfter = prods.reduce((s, p) => s + Number(p.stockQty || 0), 0);

    const body = `
      <form id="merge-form" class="stack-md">
        <div style="padding:10px 12px;border-radius:8px;background:var(--warning-soft);border:1px solid var(--warning-border);font-size:12.5px;color:#92400e;">
          <strong>Opération sensible tracée :</strong> Les stocks, couches FIFO, lots et historiques de mouvements/ventes de tous les produits sélectionnés seront fusionnés dans le <strong>produit principal choisi ci-dessous</strong>. Cette fusion sera enregistrée dans le Journal d'Audit des opérations sensibles.
        </div>

        <div class="form-group">
          <label class="form-label">Produit principal à conserver (Cible) *</label>
          <select class="select font-semibold" name="targetId" required>
            ${prods.map(p => `<option value="${F.esc(p.id)}">${F.esc(p.name)} (${F.esc(p.sku)}) — Stock : ${p.stockQty} ${F.esc(p.unit)}</option>`).join('')}
          </select>
        </div>

        <div class="spec-item">
          <div class="spec-label">Stock cumulé après fusion</div>
          <div class="spec-value text-primary" style="font-size:16px;">${totalStockAfter} unités (à partir de ${prods.length} fiches produits)</div>
        </div>

        <div class="form-group">
          <label class="form-label">Motif de la fusion (obligatoire) *</label>
          <input type="text" class="input" name="reason" required placeholder="Ex: Suppression doublon suite import catalogue" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: `Fusionner ${prods.length} produits (Opération sensible)`,
      body,
      footer: `<button type="button" class="btn btn-secondary" id="mg-cancel">Annuler</button><button type="submit" form="merge-form" class="btn" style="background:var(--purple);color:#fff;">Exécuter la fusion</button>`,
      onMount(modalEl) {
        const targetSel = modalEl.querySelector('select[name="targetId"]');
        if (targetSel) {
          global.Gestock.App.enhanceProductSelect(targetSel, {
            products: prods,
            priceMode: 'sale',
            placeholder: 'Rechercher le produit cible...'
          });
        }
        modalEl.querySelector('#mg-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#merge-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const targetId = fd.get('targetId');
          const reason = fd.get('reason');
          const target = prods.find(p => p.id === targetId);
          global.Gestock.App.confirmAction({
            title: 'Confirmer la fusion sensible de produits',
            message: `Fusionner définitivement ${prods.length - 1} doublon(s) dans "${target.name}" (${target.sku}) ?`,
            details: [
              { label: 'Produit conservé', value: `${target.name} (${target.sku})` },
              { label: 'Stock cumulé final', value: `${totalStockAfter} ${target.unit}` },
              { label: 'Motif', value: reason }
            ],
            confirmLabel: 'Confirmer la fusion',
            confirmClass: 'btn-danger',
            onConfirm: () => {
              try {
                const merged = Store.mergeProducts(targetId, ids, reason);
                selectedIds.clear();
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Fusion réussie vers "${merged.name}" (tracée en opération sensible).`, 'success');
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

  /**
   * MODALE MISE EN VEILLE (STRICTEMENT SI STOCK = 0)
   */
  function openDormantModal(productId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const p = Store.getState().products.find(x => x.id === productId);
    if (!p) return;

    if (Number(p.stockQty || 0) !== 0) {
      global.Gestock.App.toast(`Impossible : le stock de "${p.name}" est de ${p.stockQty}. Il doit être égal à 0 pour être mis en veille.`, 'error');
      return;
    }

    global.Gestock.App.openModal({
      title: `Mettre en veille — ${p.name}`,
      size: 'modal-sm',
      body: `
        <form id="dormant-form" class="stack-md">
          <div class="text-secondary" style="font-size:13px;">
            Le stock actuel de <strong>${F.esc(p.name)}</strong> est bien de <strong>0 ${F.esc(p.unit)}</strong>.
            Une fois mis en veille, ce produit n'apparaîtra plus à la caisse ni dans les autres modules (mais restera consultable dans l'état des produits en veille).
          </div>
          <div class="form-group">
            <label class="form-label">Motif de mise en veille *</label>
            <input type="text" class="input" name="reason" required value="Arrêt commercialisation / Fin de série" />
          </div>
        </form>
      `,
      footer: `<button type="button" class="btn btn-secondary" id="dm-cancel">Annuler</button><button type="submit" form="dormant-form" class="btn btn-primary">Confirmer la mise en veille</button>`,
      onMount(modalEl) {
        modalEl.querySelector('#dm-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#dormant-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const reason = new FormData(e.target).get('reason');
          try {
            Store.setProductDormant(p.id, reason);
            global.Gestock.App.closeModal();
            global.Gestock.App.toast(`"${p.name}" mis en veille (le ${F.formatDate(F.todayISO())}).`, 'info');
            global.Gestock.App.renderCurrentView();
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        });
      }
    });
  }

  /**
   * FICHE PRODUIT ULTRA-COMPLÈTE (5 Onglets structurés)
   */
  function openProductSheet(productId, activeTab = 'general') {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const p = state.products.find(x => x.id === productId);
    if (!p) return;

    const fmt = (v) => F.formatMoney(v, state.settings);
    const m = V.getMarginMetrics(p);
    const valCump = V.getProductStockValue(p, 'CUMP');
    const valFifo = V.getProductStockValue(p, 'FIFO');
    const movements = state.stockMovements.filter(mv => mv.productId === p.id);
    const warehouses = state.settings.referentials.warehouses || [];
    const stockBadge = p.dormant ? 'badge-neutral' : (p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success'));

    let tabHtml = '';

    if (activeTab === 'general') {
      tabHtml = `
        <div class="grid-12">
          <div class="col-8 stack-md">
            <div class="spec-grid">
              <div class="spec-item"><div class="spec-label">Référence interne (SKU)</div><div class="spec-value mono">${F.esc(p.sku)}</div></div>
              <div class="spec-item"><div class="spec-label">Code-barres EAN-13</div><div class="spec-value mono">${F.esc(p.barcode)}</div></div>
              <div class="spec-item"><div class="spec-label">Catégorie</div><div class="spec-value">${F.esc(p.category)}</div></div>
              <div class="spec-item"><div class="spec-label">Famille</div><div class="spec-value">${F.esc(p.family || '—')}</div></div>
              <div class="spec-item"><div class="spec-label">Marque / Fabricant</div><div class="spec-value">${F.esc(p.brand || '—')}</div></div>
              <div class="spec-item"><div class="spec-label">Unité de mesure (ISO)</div><div class="spec-value">${F.esc(p.unit)}</div></div>
              <div class="spec-item"><div class="spec-label">Emplacement Rayon</div><div class="spec-value">${F.esc(p.location || 'Non défini')}</div></div>
              <div class="spec-item"><div class="spec-label">Fournisseur principal</div><div class="spec-value">${F.esc(p.supplier || '—')}</div></div>
              <div class="spec-item"><div class="spec-label">Poids unitaire</div><div class="spec-value">${p.weightKg ? p.weightKg + ' kg' : '—'}</div></div>
              <div class="spec-item"><div class="spec-label">Dimensions (L × l × H)</div><div class="spec-value">${F.esc(p.dimensions || '—')}</div></div>
            </div>
            <div class="spec-item">
              <div class="spec-label">Description complète</div>
              <div style="font-size:13px;color:var(--text-main);margin-top:3px;">${F.esc(p.description || 'Aucune description renseignée.')}</div>
            </div>
          </div>
          <div class="col-4 stack-md">
            <div class="card card-body-tight text-center">
              <div class="spec-label" style="margin-bottom:6px;">Code-Barres EAN-13</div>
              <div style="display:flex;justify-content:center;">${F.renderBarcodeSVG(p.barcode, 210, 62)}</div>
            </div>
            <div class="card card-body-tight stack-sm">
              <div class="row-between"><span class="text-muted">Prix de vente TTC</span><strong class="money text-primary" style="font-size:16px;">${fmt(p.salePriceTTC)}</strong></div>
              <div class="row-between"><span class="text-muted">Stock disponible</span><span class="badge ${stockBadge}">${p.dormant ? 'En veille (' + F.formatDate(p.dormantDate) + ')' : p.stockQty + ' ' + F.esc(p.unit)}</span></div>
              <div class="row-between"><span class="text-muted">Marge commerciale</span><strong class="text-success">${m.marginPct}%</strong></div>
              <div class="row-between"><span class="text-muted">Créé le</span><span>${F.formatDate(p.createdAt)}</span></div>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'pricing') {
      const tvaUnit = Math.round(p.salePriceTTC - p.salePriceHT);
      tabHtml = `
        <div class="stack-md">
          <div class="grid-3">
            <div class="kpi-card"><div class="kpi-label">Dernier Prix d'Achat HT</div><div class="kpi-value money">${fmt(p.purchasePriceHT)}</div><div class="kpi-sub">CUMP IAS 2 : <strong>${fmt(p.cump)}</strong></div></div>
            <div class="kpi-card"><div class="kpi-label">Prix de Vente TTC (TVA ${p.vatRate}%)</div><div class="kpi-value money text-primary">${fmt(p.salePriceTTC)}</div><div class="kpi-sub">HT : ${fmt(p.salePriceHT)} · TVA : ${fmt(tvaUnit)}</div></div>
            <div class="kpi-card"><div class="kpi-label">Marge Unitaire HT</div><div class="kpi-value money ${m.marginAmount >= 0 ? 'text-success' : 'text-danger'}">${fmt(m.marginAmount)}</div><div class="kpi-sub">Taux marge : <strong>${m.marginPct}%</strong> · Coef : <strong>×${m.coef}</strong></div></div>
          </div>
          <div class="spec-grid">
            <div class="spec-item"><div class="spec-label">Tarif Gros / Revendeur HT</div><div class="spec-value money">${p.wholesalePriceHT ? fmt(p.wholesalePriceHT) : 'Non défini'}</div></div>
            <div class="spec-item"><div class="spec-label">Tarif Gros TTC (TVA ${p.vatRate}%)</div><div class="spec-value money">${p.wholesalePriceHT ? fmt(V.ttcFromHt(p.wholesalePriceHT, p.vatRate, state.settings.finance.decimals)) : '—'}</div></div>
          </div>
        </div>
      `;
    } else if (activeTab === 'stock') {
      tabHtml = `
        <div class="stack-md">
          <div class="grid-4">
            <div class="spec-item"><div class="spec-label">Stock Global</div><div class="spec-value">${p.stockQty} ${F.esc(p.unit)}</div></div>
            <div class="spec-item"><div class="spec-label">Seuil d'alerte (Min)</div><div class="spec-value">${p.minStock} ${F.esc(p.unit)}</div></div>
            <div class="spec-item"><div class="spec-label">Valorisation CUMP</div><div class="spec-value money text-primary">${fmt(valCump)}</div></div>
            <div class="spec-item"><div class="spec-label">Valorisation FIFO</div><div class="spec-value money text-primary">${fmt(valFifo)}</div></div>
          </div>
          <div class="card">
            <div class="card-header"><div class="card-title">Répartition par Site (Vente / Stockage)</div></div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Code</th><th>Site</th><th>Type</th><th class="text-right">Quantité</th></tr></thead>
                <tbody>
                  ${warehouses.map(w => `
                    <tr>
                      <td class="mono">${F.esc(w.code)}</td>
                      <td class="font-semibold">${F.esc(w.name)}</td>
                      <td><span class="badge ${w.type === 'sale' ? 'badge-primary' : 'badge-neutral'}">${w.type === 'sale' ? 'Site de Vente' : 'Site de Stockage'}</span></td>
                      <td class="text-right num font-bold">${(p.warehouseStock && p.warehouseStock[w.id]) || 0} ${F.esc(p.unit)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'lots') {
      const today = F.todayISO();
      tabHtml = `
        <div class="table-wrap card">
          <table class="table">
            <thead><tr><th>N° Lot</th><th>Date Fab.</th><th>Péremption</th><th class="text-right">Quantité</th><th>État</th></tr></thead>
            <tbody>
              ${(p.lots || []).length === 0 ? '<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">Aucun lot enregistré pour cet article.</td></tr>' : p.lots.map(l => {
                const daysLeft = l.expiryDate ? F.daysBetween(today, l.expiryDate) : null;
                const badge = daysLeft == null ? '<span class="badge badge-neutral">Sans DLC</span>'
                  : daysLeft < 0 ? `<span class="badge badge-danger">Expiré (${Math.abs(daysLeft)}j)</span>`
                  : daysLeft <= 45 ? `<span class="badge badge-warning">Dans ${daysLeft}j</span>`
                  : `<span class="badge badge-success">Valide (${daysLeft}j)</span>`;
                return `<tr><td class="mono font-semibold">${F.esc(l.lotNumber)}</td><td>${F.formatDate(l.mfgDate)}</td><td>${F.formatDate(l.expiryDate)}</td><td class="text-right num font-bold">${l.qty} ${F.esc(p.unit)}</td><td>${badge}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'history') {
      const hist = Store.getProductStockHistory(p.id);
      tabHtml = `
        <div class="stack-md">
          <div class="grid-4">
            <div class="spec-item"><div class="spec-label">Total Entrées (+)</div><div class="spec-value text-success">+${hist.totalIn} ${F.esc(p.unit)}</div></div>
            <div class="spec-item"><div class="spec-label">Total Sorties (−)</div><div class="spec-value text-danger">−${hist.totalOut} ${F.esc(p.unit)}</div></div>
            <div class="spec-item"><div class="spec-label">Stock Actuel Réconcilié</div><div class="spec-value text-primary font-bold">${hist.currentStock} ${F.esc(p.unit)}</div></div>
            <div class="spec-item" style="display:flex;align-items:center;justify-content:center;">
              <button class="btn btn-soft-primary btn-sm" id="sheet-print-history-a4">Imprimer Fiche Stock A4</button>
            </div>
          </div>
          <div class="table-wrap card">
            <table class="table">
              <thead>
                <tr><th>Date</th><th>N° Pièce</th><th>Opération & Motif</th><th>Opérateur</th><th class="text-right">Avant</th><th class="text-right">Entrée (+)</th><th class="text-right">Sortie (−)</th><th class="text-right">Stock Cumulé</th><th class="text-right">Coût Unit.</th></tr>
              </thead>
              <tbody>
                ${hist.rows.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:24px;">Aucune opération enregistrée.</td></tr>' : hist.rows.map(r => {
                  const badge = r.type === 'INIT' ? 'badge-neutral' : (r.qtyIn > 0 ? 'badge-success' : (r.qtyOut > 0 ? 'badge-danger' : 'badge-info'));
                  return `
                    <tr>
                      <td>${F.formatDate(r.date)}</td>
                      <td class="mono font-semibold">${F.esc(r.number)}</td>
                      <td><span class="badge ${badge}" style="margin-right:5px;">${F.esc(r.type)}</span>${F.esc(r.reason)}</td>
                      <td class="text-secondary">${F.esc(r.user)}</td>
                      <td class="text-right num text-muted">${r.stockBefore}</td>
                      <td class="text-right num font-bold text-success">${r.qtyIn ? '+' + r.qtyIn : '—'}</td>
                      <td class="text-right num font-bold text-danger">${r.qtyOut ? '−' + r.qtyOut : '—'}</td>
                      <td class="text-right num font-bold text-primary">${r.stockAfter}</td>
                      <td class="text-right money">${fmt(r.unitCostHT)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot>
                <tr style="background:var(--bg-subtle);font-weight:700;">
                  <td colspan="5">SOLDE FINAL RECONCILIÉ (STOCK ACTUEL)</td>
                  <td class="text-right num text-success">+${hist.totalIn}</td>
                  <td class="text-right num text-danger">−${hist.totalOut}</td>
                  <td class="text-right num text-primary">${hist.currentStock} ${F.esc(p.unit)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      `;
    }

    global.Gestock.App.openModal({
      title: `Fiche Produit — ${p.name}`,
      size: 'modal-lg',
      body: `
        <div class="stack-md">
          <div class="tabs" id="product-sheet-tabs">
            <button class="tab-btn ${activeTab === 'general' ? 'active' : ''}" data-tab="general">Général & Codes</button>
            <button class="tab-btn ${activeTab === 'pricing' ? 'active' : ''}" data-tab="pricing">Tarifs & TVA</button>
            <button class="tab-btn ${activeTab === 'stock' ? 'active' : ''}" data-tab="stock">Stock & Sites IAS 2</button>
            <button class="tab-btn ${activeTab === 'lots' ? 'active' : ''}" data-tab="lots">Lots (${(p.lots || []).length})</button>
            <button class="tab-btn ${activeTab === 'history' ? 'active' : ''}" data-tab="history">Historique (${movements.length})</button>
          </div>
          <div>${tabHtml}</div>
        </div>
      `,
      footer: `
        ${!p.dormant && Store.hasPermission('products:dormant') ? `<button class="btn btn-secondary" id="sheet-dormant" style="margin-right:auto;" ${Number(p.stockQty) !== 0 ? 'disabled title="Stock doit être égal à 0 pour mettre en veille"' : ''}>Mettre en veille ${Number(p.stockQty) !== 0 ? '(Stock ≠ 0)' : ''}</button>` : ''}
        <button class="btn btn-secondary" id="sheet-close">Fermer</button>
        ${!p.dormant ? '<button class="btn btn-soft-primary" id="sheet-stock-in">+ Entrée de stock</button>' : ''}
        ${Store.hasPermission('products:edit') ? '<button class="btn btn-primary" id="sheet-edit">Modifier la fiche</button>' : ''}
      `,
      onMount(modalEl) {
        modalEl.querySelectorAll('#product-sheet-tabs .tab-btn').forEach(btn => btn.addEventListener('click', () => openProductSheet(productId, btn.dataset.tab)));
        modalEl.querySelector('#sheet-close').addEventListener('click', () => global.Gestock.App.closeModal());
        const ed = modalEl.querySelector('#sheet-edit'); if (ed) ed.addEventListener('click', () => openProductForm(productId));
        const si = modalEl.querySelector('#sheet-stock-in'); if (si) si.addEventListener('click', () => { global.Gestock.App.closeModal(); global.Gestock.Modules.Stock.openMovementModal('IN', productId); });
        const dm = modalEl.querySelector('#sheet-dormant'); if (dm) dm.addEventListener('click', () => openDormantModal(productId));
        const ph = modalEl.querySelector('#sheet-print-history-a4'); if (ph) ph.addEventListener('click', () => global.Gestock.Modules.Reports.printProductCardA4(productId));
      }
    });
  }

  /**
   * FORMULAIRE CRÉATION / MODIFICATION PRODUIT (Emplacements & Familles liés aux Paramètres)
   */
  function openProductForm(productId) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const p = productId ? state.products.find(x => x.id === productId) : null;
    const defVat = state.settings.finance.defaultVatRate;
    const dec = state.settings.finance.decimals;
    const ref = state.settings.referentials;
    const opsInfo = p ? Store.hasProductOperations(p.id) : { hasOps: false, summary: '' };

    const locations = ref.locations || [];
    const families = ref.families || [];
    const suppliers = state.suppliers || [];

    const formHtml = `
      <form id="product-form" class="stack-md">
        <!-- Section 1 : Identification -->
        <div class="pf-section">
          <div class="pf-section-title">1. Identification du Produit</div>
          <div class="form-grid-3">
            <div class="form-group span-2">
              <label class="form-label">Désignation complète du produit *</label>
              <input type="text" class="input" name="name" value="${F.esc(p ? p.name : '')}" placeholder="Ex : Riz Parfumé Brisé 25 kg" required />
            </div>
            <div class="form-group">
              <label class="form-label">Catégorie *</label>
              <select class="select" name="category">
                ${ref.categories.map(c => `<option value="${F.esc(c)}" ${p && p.category === c ? 'selected' : ''}>${F.esc(c)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Famille</label>
              <select class="select" name="family">
                <option value="">— Aucune —</option>
                ${families.map(f => `<option value="${F.esc(f)}" ${p && p.family === f ? 'selected' : ''}>${F.esc(f)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Référence SKU *</label>
              <input type="text" class="input mono" name="sku" value="${F.esc(p ? p.sku : 'PRD-' + String(state.products.length + 1).padStart(4, '0'))}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Code-barres EAN-13</label>
              <div class="row" style="gap:8px;align-items:stretch;">
                <input type="text" inputmode="numeric" class="input mono" id="pf-barcode" name="barcode" value="${F.esc(p ? p.barcode : F.generateEAN13())}" style="flex:1;min-width:0;" />
                <button type="button" class="btn btn-secondary btn-sm" id="pf-gen-ean" style="flex-shrink:0;">EAN</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Section 2 : Tarification & Fiscalité -->
        <div class="pf-section">
          <div class="pf-section-title">2. Tarification &amp; Fiscalité (${F.esc(state.settings.finance.currencySymbol)})</div>
          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">Prix d'achat HT</label><input type="number" step="any" inputmode="decimal" class="input num" id="pf-buy-ht" name="purchasePriceHT" value="${p ? p.purchasePriceHT : 0}" required /></div>
            <div class="form-group"><label class="form-label">Taux de TVA (%)</label><select class="select" id="pf-vat" name="vatRate">${state.settings.finance.vatRates.map(v => `<option value="${v.rate}" ${(p ? p.vatRate : defVat) === v.rate ? 'selected' : ''}>${F.esc(v.label)}</option>`).join('')}</select></div>
            <div class="form-group"><label class="form-label">Prix de gros HT</label><input type="number" step="any" inputmode="decimal" class="input num" name="wholesalePriceHT" value="${p ? p.wholesalePriceHT : 0}" /></div>
            <div class="form-group"><label class="form-label">Prix de vente HT *</label><input type="number" step="any" inputmode="decimal" class="input num" id="pf-sell-ht" name="salePriceHT" value="${p ? p.salePriceHT : 0}" required /></div>
            <div class="form-group"><label class="form-label">Prix de vente TTC * (Auto)</label><input type="number" step="any" inputmode="decimal" class="input num font-bold" id="pf-sell-ttc" name="salePriceTTC" value="${p ? p.salePriceTTC : 0}" required style="border-color:var(--primary);color:var(--primary);" /></div>
            <div class="form-group"><label class="form-label">Marge calculée</label><div class="input" id="pf-margin-preview" style="background:var(--bg-subtle);font-weight:700;display:flex;align-items:center;">—</div></div>
          </div>
        </div>

        <!-- Section 3 : Stock, Emplacement & Fournisseur -->
        <div class="pf-section">
          <div class="pf-section-title">3. Stock, Emplacement Rayon &amp; Fournisseur</div>
          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">Unité</label><select class="select" name="unit">${ref.units.map(u => `<option value="${F.esc(u.code)}" ${(p ? p.unit : 'PCE') === u.code ? 'selected' : ''}>${F.esc(u.label)}</option>`).join('')}</select></div>
            ${!p ? `<div class="form-group"><label class="form-label">Stock initial</label><input type="number" inputmode="numeric" class="input num" name="stockQty" value="0" min="0" /></div>` : `<div class="form-group"><label class="form-label">Stock actuel</label><input type="text" class="input" value="${p.stockQty} ${F.esc(p.unit)}" disabled /></div>`}
            <div class="form-group"><label class="form-label">Seuil d'alerte (Min)</label><input type="number" inputmode="numeric" class="input num" name="minStock" value="${p ? p.minStock : 10}" min="0" /></div>
            <div class="form-group"><label class="form-label">Stock maximum</label><input type="number" inputmode="numeric" class="input num" name="maxStock" value="${p ? p.maxStock : 100}" min="0" /></div>
            <div class="form-group">
              <label class="form-label">Emplacement Rayon</label>
              <select class="select" name="location">
                <option value="">— Choisir un emplacement —</option>
                ${locations.map(l => `<option value="${F.esc(l)}" ${p && p.location === l ? 'selected' : ''}>${F.esc(l)}</option>`).join('')}
                ${p && p.location && !locations.includes(p.location) ? `<option value="${F.esc(p.location)}" selected>${F.esc(p.location)}</option>` : ''}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Fournisseur principal</label>
              <input type="text" class="input" name="supplier" value="${F.esc(p ? p.supplier : '')}" list="pf-suppliers-list" placeholder="Nom du fournisseur" />
              <datalist id="pf-suppliers-list">${suppliers.map(s => `<option value="${F.esc(s.name)}"></option>`).join('')}</datalist>
            </div>
            <div class="form-group"><label class="form-label">Marque</label><input type="text" class="input" name="brand" value="${F.esc(p ? p.brand : '')}" /></div>
            <div class="form-group"><label class="form-label">Poids (kg)</label><input type="number" step="0.01" inputmode="decimal" class="input" name="weightKg" value="${p ? p.weightKg : 0}" /></div>
            <div class="form-group"><label class="form-label">Dimensions</label><input type="text" class="input" name="dimensions" value="${F.esc(p ? p.dimensions : '')}" placeholder="Ex : 40 × 30 × 20 cm" /></div>
            <div class="form-group span-3"><label class="form-label">Description</label><textarea class="textarea" name="description" placeholder="Détails complémentaires du produit...">${F.esc(p ? p.description : '')}</textarea></div>
          </div>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: p ? `Modifier — ${p.name}` : 'Créer une nouvelle fiche produit',
      size: 'modal-lg',
      body: formHtml,
      footer: `
        ${p && Store.hasPermission('products:delete')
          ? (opsInfo.hasOps
              ? `<span class="badge badge-neutral" style="margin-right:auto;" title="Opérations existantes : ${F.esc(opsInfo.summary)}">Suppression bloquée (opérations existantes)</span>`
              : '<button type="button" class="btn btn-soft-danger" id="pf-delete" style="margin-right:auto;">Supprimer</button>')
          : ''}
        <button type="button" class="btn btn-secondary" id="pf-cancel">Annuler</button>
        <button type="submit" form="product-form" class="btn btn-primary">${p ? 'Enregistrer les modifications' : 'Créer le produit'}</button>
      `,
      onMount(modalEl) {
        const buyHt = modalEl.querySelector('#pf-buy-ht');
        const vatEl = modalEl.querySelector('#pf-vat');
        const sellHt = modalEl.querySelector('#pf-sell-ht');
        const sellTtc = modalEl.querySelector('#pf-sell-ttc');
        const marginPrev = modalEl.querySelector('#pf-margin-preview');

        function updateMargin() {
          const buy = Number(buyHt.value || 0);
          const ht = Number(sellHt.value || 0);
          const diff = ht - buy;
          const pct = ht > 0 ? Math.round((diff / ht) * 1000) / 10 : 0;
          marginPrev.textContent = `${F.formatMoney(diff)} (${pct}%)`;
          marginPrev.style.color = diff >= 0 ? 'var(--success)' : 'var(--danger)';
        }

        sellHt.addEventListener('input', () => { sellTtc.value = V.ttcFromHt(sellHt.value, vatEl.value, dec); updateMargin(); });
        sellTtc.addEventListener('input', () => { sellHt.value = V.htFromTtc(sellTtc.value, vatEl.value, 2); updateMargin(); });
        vatEl.addEventListener('change', () => { sellTtc.value = V.ttcFromHt(sellHt.value, vatEl.value, dec); updateMargin(); });
        buyHt.addEventListener('input', updateMargin);
        updateMargin();

        modalEl.querySelector('#pf-gen-ean').addEventListener('click', () => { modalEl.querySelector('#pf-barcode').value = F.generateEAN13(); });
        modalEl.querySelector('#pf-cancel').addEventListener('click', () => global.Gestock.App.closeModal());

        const delBtn = modalEl.querySelector('#pf-delete');
        if (delBtn && p) {
          delBtn.addEventListener('click', () => {
            global.Gestock.App.doubleConfirmDelete({
              title: 'Supprimer un produit',
              itemName: `${p.name} (${p.sku})`,
              impactText: 'Ce produit n\'a aucune opération enregistrée. Il sera supprimé définitivement du catalogue.',
              onConfirm: () => {
                try {
                  Store.deleteProduct(p.id);
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast('Produit supprimé.', 'info');
                  global.Gestock.App.renderCurrentView();
                } catch (err) {
                  global.Gestock.App.toast(err.message, 'error');
                }
              }
            });
          });
        }

        modalEl.querySelector('#product-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const payload = Object.fromEntries(new FormData(e.target).entries());
          if (p) payload.id = p.id;
          global.Gestock.App.confirmAction({
            title: p ? 'Confirmer la modification du produit' : 'Confirmer la création du produit',
            message: `Enregistrer la fiche "${payload.name}" (Prix TTC : ${F.formatMoney(payload.salePriceTTC)}) ?`,
            confirmLabel: p ? 'Confirmer la modification' : 'Confirmer la création',
            onConfirm: () => {
              Store.saveProduct(payload);
              global.Gestock.App.closeModal();
              global.Gestock.App.toast(p ? 'Fiche produit mise à jour.' : 'Produit ajouté au catalogue.', 'success');
              global.Gestock.App.renderCurrentView();
            }
          });
        });
      }
    });
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Products = { render, openProductSheet, openProductForm };
})(window);
