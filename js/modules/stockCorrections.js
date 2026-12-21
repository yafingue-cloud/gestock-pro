/**
 * GeStock Pro — Module Corrections de Stock Multi-Produits
 * Sens obligatoire : En Entrée (+), En Sortie (−), ou En Entrée et Sortie (+ / −)
 * Motif obligatoire, confirmation avant validation, double confirmation avant suppression.
 */
(function (global) {
  'use strict';

  const QUICK_REASONS = [
    'Casse / Avarie en magasin',
    'Erreur de saisie réception fournisseur',
    'Régularisation écart contrôle rayon',
    'Échantillon / Don / Dégustation',
    'Vol / Démarque inconnue',
    'Reclassement / Reconditionnement produit'
  ];

  const formDraft = {
    direction: 'MIXED', // 'IN' | 'OUT' | 'MIXED'
    reason: '',
    warehouseId: '',
    date: '',
    notes: '',
    lines: []
  };

  function ensureDraftInitialized(state) {
    if (!formDraft.date) formDraft.date = global.Gestock.Format.todayISO();
    if (!formDraft.warehouseId) formDraft.warehouseId = state.settings.pos.defaultWarehouseId || 'wh_main';
    if (formDraft.lines.length === 0 && state.products.length > 0) {
      const p = state.products[0];
      formDraft.lines.push({ productId: p.id, direction: formDraft.direction === 'OUT' ? 'OUT' : 'IN', qty: 1, unitCostHT: p.cump || p.purchasePriceHT || 0 });
    }
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const warehouses = state.settings.referentials.warehouses || [];
    const corrections = state.stockCorrections || [];
    const activeProducts = Store.getActiveProducts();
    ensureDraftInitialized(state);

    let totalIn = 0, totalOut = 0, netVal = 0;

    const linesRows = formDraft.lines.map((line, idx) => {
      const prod = activeProducts.find(p => p.id === line.productId) || activeProducts[0];
      const effDir = formDraft.direction === 'MIXED' ? line.direction : formDraft.direction;
      const qty = Math.max(0, Number(line.qty || 0));
      const cost = Number(line.unitCostHT != null ? line.unitCostHT : (prod ? prod.cump : 0));
      const stockBefore = prod ? Number(prod.stockQty || 0) : 0;
      const stockAfter = effDir === 'IN' ? stockBefore + qty : stockBefore - qty;
      const lineVal = effDir === 'IN' ? Math.round(qty * cost) : -Math.round(qty * cost);
      if (effDir === 'IN') totalIn += qty; else totalOut += qty;
      netVal += lineVal;

      return `
        <tr>
          <td>
            <select class="select cor-prod" data-idx="${idx}" style="padding:6px 8px;font-size:12.5px;">
              ${activeProducts.map(p => `<option value="${F.esc(p.id)}" ${prod && p.id === prod.id ? 'selected' : ''}>${F.esc(p.name)} (${F.esc(p.sku)}) — Stock: ${p.stockQty}</option>`).join('')}
            </select>
          </td>
          <td style="width:140px;">
            ${formDraft.direction === 'MIXED' ? `
              <select class="select cor-line-dir" data-idx="${idx}" style="padding:6px 8px;font-size:12.5px;font-weight:600;color:${effDir === 'IN' ? 'var(--success)' : 'var(--danger)'};">
                <option value="IN" ${effDir === 'IN' ? 'selected' : ''}>+ Entrée</option>
                <option value="OUT" ${effDir === 'OUT' ? 'selected' : ''}>− Sortie</option>
              </select>
            ` : `
              <span class="badge ${effDir === 'IN' ? 'badge-success' : 'badge-danger'}">${effDir === 'IN' ? '+ Entrée' : '− Sortie'}</span>
            `}
          </td>
          <td style="width:95px;"><input type="number" min="1" class="input num cor-qty" data-idx="${idx}" value="${qty}" style="padding:6px 8px;" /></td>
          <td style="width:130px;"><input type="number" min="0" step="any" class="input num cor-cost" data-idx="${idx}" value="${cost}" style="padding:6px 8px;" ${effDir === 'OUT' ? 'disabled title="Valorisé au coût IAS 2"' : ''} /></td>
          <td class="text-right num">${stockBefore} → <strong class="${stockAfter < 0 ? 'text-danger' : 'text-primary'}">${stockAfter}</strong></td>
          <td class="text-right money font-semibold ${lineVal >= 0 ? 'text-success' : 'text-danger'}">${lineVal >= 0 ? '+' : ''}${fmt(lineVal)}</td>
          <td class="text-right">${formDraft.lines.length > 1 ? `<button type="button" class="btn-icon text-danger cor-rm" data-idx="${idx}">×</button>` : ''}</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="stack-lg">
        <!-- Formulaire Nouveau Bon de Correction Multi-Produits -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Nouveau Bon de Correction de Stock (Multi-Produits)</div>
              <div class="text-muted" style="font-size:12px;">Le sens (Entrée, Sortie ou Entrée & Sortie) et le motif sont obligatoires. Chaque ligne met à jour l'historique produit et la valorisation IAS 2.</div>
            </div>
            <span class="badge badge-primary mono">${F.esc(state.settings.numbering.correctionPrefix || 'COR-2026-')}${String(state.settings.numbering.nextCorrectionNumber || 1).padStart(4, '0')}</span>
          </div>

          <div class="card-body stack-md">
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Sens de la correction *</label>
                <select class="select font-semibold" id="cor-direction">
                  <option value="IN" ${formDraft.direction === 'IN' ? 'selected' : ''}>En Entrée uniquement (+)</option>
                  <option value="OUT" ${formDraft.direction === 'OUT' ? 'selected' : ''}>En Sortie uniquement (−)</option>
                  <option value="MIXED" ${formDraft.direction === 'MIXED' ? 'selected' : ''}>En Entrée et Sortie (+ / −)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Entrepôt concerné</label>
                <select class="select" id="cor-warehouse">
                  ${warehouses.map(w => `<option value="${F.esc(w.id)}" ${w.id === formDraft.warehouseId ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Date de correction *</label>
                <input type="date" class="input" id="cor-date" value="${F.esc(formDraft.date)}" />
              </div>

              <div class="form-group span-2">
                <label class="form-label">Motif de la correction * (Obligatoire — cliquez sur ▾ ou choisissez directement un autre motif)</label>
                <div class="prod-picker" id="cor-reason-wrap">
                  <input type="text" class="input prod-picker-input" id="cor-reason" value="${F.esc(formDraft.reason)}" placeholder="Saisir un motif ou cliquer sur ▾ pour choisir..." autocomplete="off" required />
                  <button type="button" class="prod-picker-toggle" id="cor-reason-toggle" tabindex="-1" title="Afficher tous les motifs prédéfinis">▾</button>
                </div>
                <div class="pill-bar" style="margin-top:4px;gap:5px;">
                  ${QUICK_REASONS.map((r, ri) => `<button type="button" class="pill ${formDraft.reason === r ? 'active' : ''}" data-cor-qreason="${ri}" style="font-size:11px;padding:3px 9px;min-height:26px;">${F.esc(r)}</button>`).join('')}
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Observations complémentaires</label>
                <input type="text" class="input" id="cor-notes" value="${F.esc(formDraft.notes)}" placeholder="Réf. PV, témoin..." />
              </div>
            </div>

            <!-- Lignes Multi-Produits -->
            <div class="card">
              <div class="card-header">
                <div class="card-title">Produits inclus dans la correction (${formDraft.lines.length})</div>
                <button type="button" class="btn btn-soft-primary btn-sm" id="cor-add-line">+ Ajouter un produit</button>
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Sens ligne</th>
                      <th>Quantité</th>
                      <th>Coût Unit. HT</th>
                      <th class="text-right">Stock Avant → Après</th>
                      <th class="text-right">Impact Valeur</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>${linesRows}</tbody>
                </table>
              </div>
              <div style="padding:12px 16px;background:var(--bg-subtle);border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                <div class="row" style="gap:16px;font-size:13px;">
                  <span>Total Entrées : <strong class="text-success">+${totalIn}</strong></span>
                  <span>Total Sorties : <strong class="text-danger">−${totalOut}</strong></span>
                  <span>Impact Valeur Net : <strong class="money ${netVal >= 0 ? 'text-success' : 'text-danger'}">${netVal >= 0 ? '+' : ''}${fmt(netVal)}</strong></span>
                </div>
                <button type="button" class="btn btn-primary" id="cor-submit">Valider la Correction de Stock</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Historique des Bons de Correction -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">Historique des Corrections de Stock (${corrections.length})</div>
            <button class="btn btn-secondary btn-sm" id="cor-exp-csv">Exporter CSV</button>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Bon</th>
                  <th>Date</th>
                  <th>Sens</th>
                  <th>Motif</th>
                  <th>Opérateur</th>
                  <th class="text-right">Produits</th>
                  <th class="text-right">Entrées / Sorties</th>
                  <th class="text-right">Impact Valeur</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${corrections.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucune correction enregistrée.</td></tr>' : corrections.map(c => {
                  const dirBadge = c.direction === 'IN' ? '<span class="badge badge-success">Entrée (+)</span>'
                    : (c.direction === 'OUT' ? '<span class="badge badge-danger">Sortie (−)</span>' : '<span class="badge badge-purple">Entrée & Sortie</span>');
                  return `
                    <tr>
                      <td class="mono font-bold">${F.esc(c.number)}</td>
                      <td>${F.formatDate(c.date)}</td>
                      <td>${dirBadge}</td>
                      <td><strong>${F.esc(c.reason)}</strong>${c.notes ? '<div class="text-muted" style="font-size:11.5px;">' + F.esc(c.notes) + '</div>' : ''}</td>
                      <td>${F.esc(c.user || '—')}</td>
                      <td class="text-right num">${c.lines.length}</td>
                      <td class="text-right num"><span class="text-success">+${c.totalInQty}</span> / <span class="text-danger">−${c.totalOutQty}</span></td>
                      <td class="text-right money font-semibold ${c.netValueHT >= 0 ? 'text-success' : 'text-danger'}">${c.netValueHT >= 0 ? '+' : ''}${fmt(c.netValueHT)}</td>
                      <td class="text-right">
                        <button class="btn btn-ghost btn-sm" data-cor-view="${F.esc(c.id)}">Détail</button>
                        <button class="btn btn-soft-primary btn-sm" data-cor-print="${F.esc(c.id)}">A4</button>
                        ${Store.hasPermission('corrections:delete') ? `<button class="btn btn-soft-danger btn-sm" data-cor-del="${F.esc(c.id)}">Supprimer</button>` : ''}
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

    // Events
    container.querySelector('#cor-direction').addEventListener('change', (e) => {
      formDraft.direction = e.target.value;
      if (formDraft.direction === 'IN' || formDraft.direction === 'OUT') {
        formDraft.lines.forEach(l => { l.direction = formDraft.direction; });
      }
      render(container);
    });
    container.querySelector('#cor-warehouse').addEventListener('change', (e) => { formDraft.warehouseId = e.target.value; });
    container.querySelector('#cor-date').addEventListener('change', (e) => { formDraft.date = e.target.value; });
    const reasonInp = container.querySelector('#cor-reason');
    const reasonToggle = container.querySelector('#cor-reason-toggle');
    const reasonWrap = container.querySelector('#cor-reason-wrap');

    const syncReasonPills = () => {
      container.querySelectorAll('[data-cor-qreason]').forEach(btn => {
        const txt = QUICK_REASONS[Number(btn.dataset.corQreason)];
        btn.classList.toggle('active', formDraft.reason === txt);
      });
    };

    const openReasonDropdown = (filterTxt = '') => {
      const menu = document.getElementById('global-prod-picker-menu') || (() => {
        const m = document.createElement('div');
        m.id = 'global-prod-picker-menu';
        m.className = 'prod-picker-menu';
        document.body.appendChild(m);
        return m;
      })();
      const q = String(filterTxt || '').trim().toLowerCase();
      // Toujours afficher TOUS les motifs si le texte actuel correspond déjà exactement à un motif prédéfini ou si vide
      const isExactPreset = QUICK_REASONS.some(r => r.toLowerCase() === q);
      const list = (!q || isExactPreset) ? QUICK_REASONS : QUICK_REASONS.filter(r => r.toLowerCase().includes(q));
      const shown = list.length > 0 ? list : QUICK_REASONS;

      menu.innerHTML = shown.map((r, i) => `
        <button type="button" class="prod-picker-item ${formDraft.reason === r ? 'active' : ''}" data-cor-dd-pick="${i}">
          <div class="prod-picker-item-name" style="flex:1;">${F.esc(r)}</div>
          ${formDraft.reason === r ? '<span class="badge badge-primary" style="font-size:10px;padding:1px 6px;">Sélectionné</span>' : ''}
        </button>
      `).join('');

      const rect = reasonInp.getBoundingClientRect();
      const vw = global.innerWidth || 1024;
      const w = Math.min(vw - 20, Math.max(rect.width, 280));
      menu.style.width = Math.round(w) + 'px';
      menu.style.left = Math.round(Math.max(10, Math.min(rect.left, vw - w - 10))) + 'px';
      menu.style.top = Math.round(rect.bottom + 4) + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = '260px';
      menu.classList.add('open');

      menu.querySelectorAll('[data-cor-dd-pick]').forEach(btn => {
        btn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          const chosen = shown[Number(btn.dataset.corDdPick)];
          if (chosen) {
            formDraft.reason = chosen;
            reasonInp.value = chosen;
            syncReasonPills();
          }
          menu.classList.remove('open');
        });
      });

      const onDocClick = (ev) => {
        if (!reasonWrap.contains(ev.target) && !menu.contains(ev.target)) {
          menu.classList.remove('open');
          document.removeEventListener('mousedown', onDocClick);
        }
      };
      document.addEventListener('mousedown', onDocClick);
    };

    if (reasonInp) {
      reasonInp.addEventListener('input', (e) => {
        formDraft.reason = e.target.value;
        syncReasonPills();
        openReasonDropdown(formDraft.reason);
      });
      reasonInp.addEventListener('focus', () => {
        openReasonDropdown('');
      });
      reasonInp.addEventListener('blur', () => {
        setTimeout(() => {
          const menu = document.getElementById('global-prod-picker-menu');
          if (menu && document.activeElement !== reasonInp) menu.classList.remove('open');
        }, 150);
      });
    }
    if (reasonToggle) {
      reasonToggle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const menu = document.getElementById('global-prod-picker-menu');
        if (menu && menu.classList.contains('open')) {
          menu.classList.remove('open');
        } else {
          if (reasonInp) reasonInp.focus();
          openReasonDropdown('');
        }
      });
    }
    container.querySelectorAll('[data-cor-qreason]').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = QUICK_REASONS[Number(btn.dataset.corQreason)];
        if (chosen) {
          formDraft.reason = chosen;
          if (reasonInp) reasonInp.value = chosen;
          syncReasonPills();
        }
      });
    });

    container.querySelector('#cor-notes').addEventListener('input', (e) => { formDraft.notes = e.target.value; });

    container.querySelector('#cor-add-line').addEventListener('click', () => {
      const usedIds = new Set(formDraft.lines.map(l => l.productId));
      const nextProd = state.products.find(p => !usedIds.has(p.id)) || state.products[0];
      if (!nextProd) return;
      formDraft.lines.push({
        productId: nextProd.id,
        direction: formDraft.direction === 'OUT' ? 'OUT' : 'IN',
        qty: 1,
        unitCostHT: nextProd.cump || nextProd.purchasePriceHT || 0
      });
      render(container);
    });

    container.querySelectorAll('.cor-prod').forEach(sel => {
      global.Gestock.App.enhanceProductSelect(sel, {
        products: activeProducts,
        priceMode: 'cost',
        compact: true,
        placeholder: 'Rechercher un produit (nom, SKU, code-barres)...'
      });
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.idx);
        const p = state.products.find(x => x.id === sel.value);
        if (p) { formDraft.lines[i].productId = p.id; formDraft.lines[i].unitCostHT = p.cump || p.purchasePriceHT || 0; }
        render(container);
      });
    });
    container.querySelectorAll('.cor-line-dir').forEach(sel => sel.addEventListener('change', () => {
      formDraft.lines[Number(sel.dataset.idx)].direction = sel.value;
      render(container);
    }));
    container.querySelectorAll('.cor-qty').forEach(inp => inp.addEventListener('change', () => {
      formDraft.lines[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value || 1));
      render(container);
    }));
    container.querySelectorAll('.cor-cost').forEach(inp => inp.addEventListener('change', () => {
      formDraft.lines[Number(inp.dataset.idx)].unitCostHT = Math.max(0, Number(inp.value || 0));
      render(container);
    }));
    container.querySelectorAll('.cor-rm').forEach(btn => btn.addEventListener('click', () => {
      formDraft.lines.splice(Number(btn.dataset.idx), 1);
      render(container);
    }));

    container.querySelector('#cor-submit').addEventListener('click', () => {
      if (!formDraft.reason.trim()) {
        global.Gestock.App.toast('Le motif de la correction est obligatoire.', 'error');
        container.querySelector('#cor-reason').focus();
        return;
      }
      const dirLabel = formDraft.direction === 'IN' ? 'En Entrée (+)' : (formDraft.direction === 'OUT' ? 'En Sortie (−)' : 'En Entrée et Sortie (+ / −)');
      global.Gestock.App.confirmAction({
        title: 'Confirmer la correction de stock',
        message: `Voulez-vous valider cette correction multi-produits (${formDraft.lines.length} article(s)) ?`,
        details: [
          { label: 'Sens', value: dirLabel },
          { label: 'Motif', value: formDraft.reason.trim() },
          { label: 'Entrées / Sorties', value: `+${totalIn} / −${totalOut}` },
          { label: 'Impact Valeur Net', value: `${netVal >= 0 ? '+' : ''}${fmt(netVal)}` }
        ],
        confirmLabel: 'Valider la correction',
        onConfirm: () => {
          try {
            const cor = Store.createStockCorrection({
              direction: formDraft.direction,
              reason: formDraft.reason,
              warehouseId: formDraft.warehouseId,
              date: formDraft.date,
              notes: formDraft.notes,
              lines: formDraft.lines
            });
            formDraft.reason = '';
            formDraft.notes = '';
            formDraft.lines = [];
            global.Gestock.App.toast(`Correction ${cor.number} validée (${cor.lines.length} produit(s) mis à jour).`, 'success');
            render(container);
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        }
      });
    });

    container.querySelectorAll('[data-cor-view]').forEach(btn => btn.addEventListener('click', () => {
      const c = corrections.find(x => x.id === btn.dataset.corView);
      if (!c) return;
      global.Gestock.App.openModal({
        title: `Détail Bon de Correction — ${c.number}`,
        size: 'modal-lg',
        body: `
          <div class="stack-md">
            <div class="spec-grid">
              <div class="spec-item"><div class="spec-label">Date</div><div class="spec-value">${F.formatDate(c.date)}</div></div>
              <div class="spec-item"><div class="spec-label">Opérateur</div><div class="spec-value">${F.esc(c.user || '—')}</div></div>
              <div class="spec-item"><div class="spec-label">Motif obligatoire</div><div class="spec-value">${F.esc(c.reason)}</div></div>
              <div class="spec-item"><div class="spec-label">Impact Valeur Net</div><div class="spec-value money">${fmt(c.netValueHT)}</div></div>
            </div>
            <div class="table-wrap card">
              <table class="table">
                <thead><tr><th>Produit</th><th>Sens</th><th class="text-right">Qté</th><th class="text-right">Avant → Après</th><th class="text-right">Valeur HT</th></tr></thead>
                <tbody>
                  ${c.lines.map(l => `
                    <tr>
                      <td><strong>${F.esc(l.productName)}</strong> <span class="mono text-muted">(${F.esc(l.sku)})</span></td>
                      <td><span class="badge ${l.direction === 'IN' ? 'badge-success' : 'badge-danger'}">${l.direction === 'IN' ? 'Entrée (+)' : 'Sortie (−)'}</span></td>
                      <td class="text-right num font-bold">${l.qty}</td>
                      <td class="text-right num">${l.stockBefore} → <strong>${l.stockAfter}</strong></td>
                      <td class="text-right money">${fmt(l.totalValueHT)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `,
        footer: `<button class="btn btn-secondary" id="cd-close">Fermer</button><button class="btn btn-primary" id="cd-print">Imprimer Bon A4</button>`,
        onMount(m) {
          m.querySelector('#cd-close').addEventListener('click', () => global.Gestock.App.closeModal());
          m.querySelector('#cd-print').addEventListener('click', () => printCorrectionA4(c, state.settings));
        }
      });
    }));

    container.querySelectorAll('[data-cor-print]').forEach(btn => btn.addEventListener('click', () => {
      const c = corrections.find(x => x.id === btn.dataset.corPrint);
      if (c) printCorrectionA4(c, state.settings);
    }));

    container.querySelectorAll('[data-cor-del]').forEach(btn => btn.addEventListener('click', () => {
      const c = corrections.find(x => x.id === btn.dataset.corDel);
      if (!c) return;
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une correction de stock',
        itemName: `${c.number} (${c.reason})`,
        impactText: `Toutes les lignes (${c.lines.length} produit(s)) seront contre-passées automatiquement pour restaurer les stocks antérieurs.`,
        onConfirm: () => {
          try {
            Store.deleteStockCorrection(c.id);
            global.Gestock.App.toast(`Correction ${c.number} annulée et stocks restaurés.`, 'info');
            render(container);
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        }
      });
    }));

    container.querySelector('#cor-exp-csv').addEventListener('click', () => {
      const flat = [];
      corrections.forEach(c => c.lines.forEach(l => flat.push([c.number, c.date, c.direction, c.reason, c.user || '', l.sku, l.productName, l.direction, l.qty, l.stockBefore, l.stockAfter, l.totalValueHT])));
      global.Gestock.CsvExport.downloadCSV(
        `corrections-stock-${F.todayISO()}.csv`,
        ['NumeroBon', 'Date', 'SensGlobal', 'Motif', 'Operateur', 'SKU', 'Produit', 'SensLigne', 'Quantite', 'StockAvant', 'StockApres', 'ValeurHT'],
        flat
      );
      global.Gestock.App.toast('Corrections de stock exportées en CSV.', 'success');
    });
  }

  function printCorrectionA4(cor, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'BON DE CORRECTION DE STOCK',
          number: cor.number,
          metaHtml: `Date : <strong>${F.formatDate(cor.date)}</strong> · Opérateur : ${F.esc(cor.user || '—')}`
        })}
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px;margin-bottom:14px;">
          <div><strong>Sens :</strong> ${cor.direction === 'IN' ? 'Entrée (+)' : (cor.direction === 'OUT' ? 'Sortie (−)' : 'Entrée et Sortie (+ / −)')}</div>
          <div><strong>Motif :</strong> ${F.esc(cor.reason)}</div>
          ${cor.notes ? `<div><strong>Notes :</strong> ${F.esc(cor.notes)}</div>` : ''}
        </div>
        <table class="print-table">
          <thead><tr><th>SKU</th><th>Produit</th><th>Sens</th><th style="text-align:right;">Qté</th><th style="text-align:right;">Stock Avant</th><th style="text-align:right;">Stock Après</th><th style="text-align:right;">Impact Valeur</th></tr></thead>
          <tbody>
            ${cor.lines.map(l => `
              <tr>
                <td>${F.esc(l.sku)}</td>
                <td><strong>${F.esc(l.productName)}</strong></td>
                <td>${l.direction === 'IN' ? 'Entrée (+)' : 'Sortie (−)'}</td>
                <td style="text-align:right;">${l.qty}</td>
                <td style="text-align:right;">${l.stockBefore}</td>
                <td style="text-align:right;"><strong>${l.stockAfter}</strong></td>
                <td style="text-align:right;">${fmt(l.totalValueHT)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:42px;font-size:11.5px;">
          <div>Visa Magasinier / Opérateur</div>
          <div>Validation Direction / Contrôle</div>
        </div>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: cor.user, operationDateTime: cor.timestamp || cor.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.StockCorrections = { render, printCorrectionA4 };
})(window);
