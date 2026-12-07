/**
 * GeStock Pro — Menu Dédié aux Inventaires (Général & Partiel)
 * - Inventaire Général : regroupé par Catégorie de produit OU par Emplacement Rayon
 * - Inventaire Partiel : sur une sélection d'Emplacements Rayon OU de Catégories
 * - Feuille de comptage A4 vierge + Procès-Verbal d'Inventaire A4 avec pied de page traçabilité
 */
(function (global) {
  'use strict';

  const invDraft = {
    scopeType: 'general', // 'general' | 'partial'
    groupBy: 'location',  // 'location' | 'category'
    selectedGroups: new Set(),
    warehouseId: '',
    notes: '',
    counts: {} // productId -> countedQty
  };

  function getGroupKey(product, groupBy) {
    return groupBy === 'location'
      ? (product.location || 'Sans emplacement défini')
      : (product.category || 'Sans catégorie');
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const ref = state.settings.referentials;
    const warehouses = ref.warehouses || [];
    if (!invDraft.warehouseId) invDraft.warehouseId = Store.getSaleWarehouse().id;

    // Exclure strictement les produits en veille
    const activeProducts = Store.getActiveProducts();

    // Liste de tous les groupes disponibles (emplacements rayon ou catégories)
    const configuredGroups = invDraft.groupBy === 'location'
      ? Array.from(new Set([...(ref.locations || []), ...activeProducts.map(p => getGroupKey(p, 'location'))]))
      : Array.from(new Set([...(ref.categories || []), ...activeProducts.map(p => getGroupKey(p, 'category'))]));

    // Filtrage des produits selon Général vs Partiel
    const targetProducts = activeProducts.filter(p => {
      if (invDraft.scopeType === 'general') return true;
      const g = getGroupKey(p, invDraft.groupBy);
      return invDraft.selectedGroups.has(g);
    });

    // Regroupement ordonné
    const grouped = new Map();
    targetProducts.forEach(p => {
      const g = getGroupKey(p, invDraft.groupBy);
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(p);
    });

    const canCreate = Store.hasPermission('inventories:create');
    const histories = state.inventories || [];

    // Calcul écart global en direct
    let totalDiffQty = 0;
    let totalDiffVal = 0;
    let adjustedCount = 0;
    targetProducts.forEach(p => {
      const counted = invDraft.counts[p.id] != null ? Number(invDraft.counts[p.id]) : Number(p.stockQty || 0);
      const diff = counted - Number(p.stockQty || 0);
      if (diff !== 0) {
        adjustedCount += 1;
        totalDiffQty += diff;
        totalDiffVal += Math.round(diff * Number(p.cump || p.purchasePriceHT || 0));
      }
    });

    container.innerHTML = `
      <div class="stack-lg">
        <!-- Configuration de la campagne d'inventaire -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Nouvelle Campagne d'Inventaire Physique</div>
              <div class="text-muted" style="font-size:12px;">Choisissez un Inventaire Général (par catégorie ou emplacement rayon) ou un Inventaire Partiel ciblé. Les produits en veille sont exclus automatiquement.</div>
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="inv-print-sheet" ${targetProducts.length === 0 ? 'disabled' : ''}>Imprimer Feuille Comptage A4</button>
              ${canCreate ? `<button class="btn btn-primary" id="inv-validate-btn" ${targetProducts.length === 0 ? 'disabled' : ''}>Valider l'Inventaire (${targetProducts.length} art.)</button>` : ''}
            </div>
          </div>

          <div class="card-body stack-md">
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Type d'inventaire *</label>
                <select class="select font-semibold" id="inv-scope">
                  <option value="general" ${invDraft.scopeType === 'general' ? 'selected' : ''}>Inventaire Général (Tous les produits actifs)</option>
                  <option value="partial" ${invDraft.scopeType === 'partial' ? 'selected' : ''}>Inventaire Partiel (Sélection ciblée)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Organisation / Critère *</label>
                <select class="select font-semibold" id="inv-groupby">
                  <option value="location" ${invDraft.groupBy === 'location' ? 'selected' : ''}>Par Emplacement Rayon</option>
                  <option value="category" ${invDraft.groupBy === 'category' ? 'selected' : ''}>Par Catégorie de Produit</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Site concerné</label>
                <select class="select" id="inv-wh">
                  ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${w.id === invDraft.warehouseId ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                </select>
              </div>
            </div>

            ${invDraft.scopeType === 'partial' ? `
              <div style="padding:12px 14px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);">
                <div class="row-between" style="margin-bottom:8px;">
                  <div class="font-semibold" style="font-size:12.5px;">Sélectionnez les ${invDraft.groupBy === 'location' ? 'Emplacements Rayon' : 'Catégories'} à inclure dans l'inventaire partiel :</div>
                  <div class="row" style="gap:6px;">
                    <button type="button" class="btn btn-ghost btn-sm" id="inv-sel-all-grp">Tout cocher</button>
                    <button type="button" class="btn btn-ghost btn-sm text-muted" id="inv-clr-all-grp">Tout décocher</button>
                  </div>
                </div>
                <div class="row-wrap" style="gap:8px;">
                  ${configuredGroups.map(g => `
                    <label style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:6px;background:#fff;border:1px solid ${invDraft.selectedGroups.has(g) ? 'var(--primary)' : 'var(--border)'};cursor:pointer;font-size:12.5px;">
                      <input type="checkbox" class="inv-grp-chk" value="${F.esc(g)}" ${invDraft.selectedGroups.has(g) ? 'checked' : ''} />
                      <span>${F.esc(g)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div class="row-between" style="gap:12px;flex-wrap:wrap;">
              <input type="text" class="input" id="inv-notes" value="${F.esc(invDraft.notes)}" placeholder="Libellé / Observations de l'inventaire (ex: Inventaire mensuel rayons frais)..." style="flex:1;min-width:260px;" />
              <div class="row" style="gap:14px;font-size:13px;" id="inv-live-summary">
                <span>Produits : <strong>${targetProducts.length}</strong></span>
                <span>Lignes avec écart : <strong class="${adjustedCount > 0 ? 'text-warning' : ''}">${adjustedCount}</strong></span>
                <span>Impact Valeur IAS 2 : <strong class="money ${totalDiffVal < 0 ? 'text-danger' : 'text-success'}">${totalDiffVal >= 0 ? '+' : ''}${fmt(totalDiffVal)}</strong></span>
              </div>
            </div>

            <!-- Tableau de comptage groupé -->
            ${targetProducts.length === 0 ? `
              <div class="empty-state" style="border:1px dashed var(--border-strong);border-radius:8px;">
                ${invDraft.scopeType === 'partial' ? 'Cochez au moins un emplacement rayon ou une catégorie ci-dessus pour afficher les produits à compter.' : 'Aucun produit actif à inventorier.'}
              </div>
            ` : `
              <div class="stack-md">
                ${Array.from(grouped.entries()).map(([groupName, items]) => `
                  <div class="card">
                    <div class="card-header" style="background:var(--bg-subtle);padding:10px 14px;">
                      <div class="row">
                        <span class="badge badge-primary">${invDraft.groupBy === 'location' ? 'Emplacement' : 'Catégorie'}</span>
                        <span class="font-bold">${F.esc(groupName)}</span>
                      </div>
                      <span class="text-muted" style="font-size:12px;">${items.length} produit(s)</span>
                    </div>
                    <div class="table-wrap">
                      <table class="table">
                        <thead>
                          <tr>
                            <th>SKU</th>
                            <th>Produit</th>
                            <th>${invDraft.groupBy === 'location' ? 'Catégorie' : 'Emplacement'}</th>
                            <th class="text-right">Stock Théorique</th>
                            <th class="text-right" style="width:130px;">Quantité Comptée</th>
                            <th class="text-right">Écart Qté</th>
                            <th class="text-right">Impact Valeur</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${items.map(p => {
                            const counted = invDraft.counts[p.id] != null ? Number(invDraft.counts[p.id]) : Number(p.stockQty || 0);
                            const diff = counted - Number(p.stockQty || 0);
                            const valDiff = Math.round(diff * Number(p.cump || p.purchasePriceHT || 0));
                            return `
                              <tr data-inv-pid="${F.esc(p.id)}" data-theo="${p.stockQty}" data-cump="${p.cump}">
                                <td class="mono">${F.esc(p.sku)}</td>
                                <td class="font-semibold">${F.esc(p.name)}</td>
                                <td class="text-muted" style="font-size:12px;">${F.esc(invDraft.groupBy === 'location' ? p.category : (p.location || '—'))}</td>
                                <td class="text-right num font-semibold">${p.stockQty} ${F.esc(p.unit)}</td>
                                <td class="text-right">
                                  <input type="number" min="0" class="input num inv-qty-inp" data-pid="${F.esc(p.id)}" value="${counted}" style="text-align:right;padding:5px 8px;" />
                                </td>
                                <td class="text-right num font-bold inv-diff-td ${diff < 0 ? 'text-danger' : (diff > 0 ? 'text-success' : '')}">${diff > 0 ? '+' + diff : diff}</td>
                                <td class="text-right money inv-val-td ${valDiff < 0 ? 'text-danger' : (valDiff > 0 ? 'text-success' : '')}">${fmt(valDiff)}</td>
                              </tr>
                            `;
                          }).join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Historique des Inventaires Validés -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">Historique des Inventaires Validés (${histories.length})</div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Critère</th>
                  <th>Opérateur</th>
                  <th class="text-right">Produits</th>
                  <th class="text-right">Écarts</th>
                  <th class="text-right">Impact Net IAS 2</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${histories.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucun inventaire validé pour le moment.</td></tr>' : histories.map(inv => `
                  <tr>
                    <td class="mono font-bold">${F.esc(inv.ref)}</td>
                    <td>${F.formatDate(inv.date)}</td>
                    <td><span class="badge ${inv.scopeType === 'partial' ? 'badge-info' : 'badge-primary'}">${inv.scopeType === 'partial' ? 'Partiel' : 'Général'}</span></td>
                    <td>${inv.groupBy === 'location' ? 'Emplacements Rayon' : 'Catégories'}</td>
                    <td>${F.esc(inv.user || '—')}</td>
                    <td class="text-right num">${inv.totalLines}</td>
                    <td class="text-right num font-semibold">${inv.adjustedCount}</td>
                    <td class="text-right money font-bold ${inv.totalVarianceValue < 0 ? 'text-danger' : 'text-success'}">${fmt(inv.totalVarianceValue)}</td>
                    <td class="text-right">
                      <button class="btn btn-soft-primary btn-sm" data-print-inv="${F.esc(inv.id)}">PV A4</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    // Handlers
    container.querySelector('#inv-scope').addEventListener('change', (e) => { invDraft.scopeType = e.target.value; render(container); });
    container.querySelector('#inv-groupby').addEventListener('change', (e) => { invDraft.groupBy = e.target.value; invDraft.selectedGroups.clear(); render(container); });
    container.querySelector('#inv-wh').addEventListener('change', (e) => { invDraft.warehouseId = e.target.value; });
    container.querySelector('#inv-notes').addEventListener('input', (e) => { invDraft.notes = e.target.value; });

    const selAll = container.querySelector('#inv-sel-all-grp');
    if (selAll) selAll.addEventListener('click', () => { configuredGroups.forEach(g => invDraft.selectedGroups.add(g)); render(container); });
    const clrAll = container.querySelector('#inv-clr-all-grp');
    if (clrAll) clrAll.addEventListener('click', () => { invDraft.selectedGroups.clear(); render(container); });

    container.querySelectorAll('.inv-grp-chk').forEach(chk => chk.addEventListener('change', () => {
      if (chk.checked) invDraft.selectedGroups.add(chk.value);
      else invDraft.selectedGroups.delete(chk.value);
      render(container);
    }));

    // Saisie in-place sans perte de focus
    container.querySelectorAll('.inv-qty-inp').forEach(inp => {
      inp.addEventListener('input', () => {
        const pid = inp.dataset.pid;
        const val = Math.max(0, Number(inp.value || 0));
        invDraft.counts[pid] = val;
        const tr = inp.closest('tr');
        const theo = Number(tr.dataset.theo);
        const cump = Number(tr.dataset.cump);
        const diff = val - theo;
        const vDiff = Math.round(diff * cump);
        const dCell = tr.querySelector('.inv-diff-td');
        const vCell = tr.querySelector('.inv-val-td');
        dCell.textContent = diff > 0 ? '+' + diff : String(diff);
        dCell.className = 'text-right num font-bold inv-diff-td ' + (diff < 0 ? 'text-danger' : (diff > 0 ? 'text-success' : ''));
        vCell.textContent = fmt(vDiff);
        vCell.className = 'text-right money inv-val-td ' + (vDiff < 0 ? 'text-danger' : (vDiff > 0 ? 'text-success' : ''));
      });
    });

    container.querySelector('#inv-print-sheet').addEventListener('click', () => {
      printBlankCountingSheetA4(grouped, invDraft, state.settings);
    });

    const valBtn = container.querySelector('#inv-validate-btn');
    if (valBtn) {
      valBtn.addEventListener('click', () => {
        const counts = targetProducts.map(p => ({
          productId: p.id,
          countedQty: invDraft.counts[p.id] != null ? Number(invDraft.counts[p.id]) : Number(p.stockQty || 0)
        }));
        global.Gestock.App.confirmAction({
          title: `Confirmer l'inventaire ${invDraft.scopeType === 'partial' ? 'partiel' : 'général'}`,
          message: `Valider cet inventaire sur ${counts.length} produit(s) et enregistrer automatiquement les ajustements IAS 2 ?`,
          details: [
            { label: 'Type', value: invDraft.scopeType === 'partial' ? 'Inventaire Partiel' : 'Inventaire Général' },
            { label: 'Organisation', value: invDraft.groupBy === 'location' ? 'Par Emplacement Rayon' : 'Par Catégorie' },
            { label: 'Produits contrôlés', value: String(counts.length) }
          ],
          confirmLabel: 'Valider l\'inventaire',
          onConfirm: () => {
            const rec = Store.validateInventory(counts, {
              scopeType: invDraft.scopeType,
              groupBy: invDraft.groupBy,
              selectedGroups: Array.from(invDraft.selectedGroups),
              warehouseId: invDraft.warehouseId,
              notes: invDraft.notes
            });
            invDraft.counts = {};
            invDraft.notes = '';
            global.Gestock.App.toast(`Inventaire ${rec.ref} validé (${rec.adjustedCount} écart(s) ajusté(s)).`, 'success');
            render(container);
          }
        });
      });
    }

    container.querySelectorAll('[data-print-inv]').forEach(btn => btn.addEventListener('click', () => {
      const inv = histories.find(h => h.id === btn.dataset.printInv);
      if (inv) printInventoryReportA4(inv, state.settings);
    }));
  }

  function printBlankCountingSheetA4(groupedMap, draft, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const op = global.Gestock.Store.getCurrentUser().name;
    let sections = '';
    groupedMap.forEach((items, groupName) => {
      sections += `
        <h3 style="margin:14px 0 6px;font-size:13px;background:#f1f5f9;padding:6px 10px;border-left:4px solid #1d4ed8;">${F.esc(groupName)} (${items.length} produits)</h3>
        <table class="print-table" style="margin-top:0;">
          <thead><tr><th>SKU</th><th>Désignation</th><th style="text-align:right;">Stock Informatique</th><th style="width:110px;text-align:center;">Qté Comptée</th><th style="width:120px;">Observations</th></tr></thead>
          <tbody>
            ${items.map(p => `<tr><td>${F.esc(p.sku)}</td><td><strong>${F.esc(p.name)}</strong></td><td style="text-align:right;">${p.stockQty} ${F.esc(p.unit)}</td><td></td><td></td></tr>`).join('')}
          </tbody>
        </table>
      `;
    });

    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: `FEUILLE DE COMPTAGE D'INVENTAIRE (${draft.scopeType === 'partial' ? 'PARTIEL' : 'GÉNÉRAL'})`,
          metaHtml: `Classé par ${draft.groupBy === 'location' ? 'Emplacement Rayon' : 'Catégorie'} · Date : ${F.formatDate(F.todayISO())}`
        })}
        ${sections}
        ${global.Gestock.Print.renderPrintFooter({ operatorName: op, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function printInventoryReportA4(inv, settings) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: `PROCÈS-VERBAL D'INVENTAIRE (${inv.scopeType === 'partial' ? 'PARTIEL' : 'GÉNÉRAL'})`,
          number: inv.ref,
          metaHtml: `Date : ${F.formatDate(inv.date)} · Critère : ${inv.groupBy === 'location' ? 'Emplacements Rayon' : 'Catégories'}`
        })}
        <table class="print-table">
          <thead><tr><th>SKU</th><th>Produit</th><th>Groupe</th><th style="text-align:right;">Théorique</th><th style="text-align:right;">Compté</th><th style="text-align:right;">Écart</th><th style="text-align:right;">Impact Valeur</th></tr></thead>
          <tbody>
            ${(inv.lines || []).map(l => `
              <tr>
                <td>${F.esc(l.sku)}</td>
                <td><strong>${F.esc(l.name)}</strong></td>
                <td>${F.esc(inv.groupBy === 'location' ? (l.location || '—') : (l.category || '—'))}</td>
                <td style="text-align:right;">${l.theoretical}</td>
                <td style="text-align:right;">${l.counted}</td>
                <td style="text-align:right;font-weight:700;">${l.diff > 0 ? '+' + l.diff : l.diff}</td>
                <td style="text-align:right;">${fmt(l.varianceValue)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="text-align:right;font-weight:700;margin-top:8px;">Impact Net Valorisation IAS 2 : ${fmt(inv.totalVarianceValue)}</div>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: inv.user, operationDateTime: inv.timestamp || inv.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Inventories = { render, printInventoryReportA4 };
})(window);
