/**
 * GeStock Pro — Module Dépenses & Charges
 * - Dépenses liées à un achat (fret, transport, douane, manutention, emballage, liaison BCF / Facture Fournisseur)
 * - Dépenses d'ordre général (loyer, électricité/eau, salaires, carburant, internet, entretien, impôts, divers)
 * - Filtrage par période & type, Export CSV et État A4 imprimable avec Logo
 */
(function (global) {
  'use strict';

  const PURCHASE_EXPENSE_CATS = [
    { label: 'Transport & Fret Achat', account: '611' },
    { label: 'Douane, Transit & Déchargement', account: '6015' },
    { label: 'Manutention & Portefaix', account: '618' },
    { label: 'Emballage & Conditionnement', account: '608' },
    { label: 'Assurance Transport Marchandises', account: '625' },
    { label: 'Commission sur Achat', account: '632' },
    { label: 'Autres Frais Accessoires d\'Achat', account: '6019' }
  ];

  const GENERAL_EXPENSE_CATS = [
    { label: 'Loyer & Charges Locatives', account: '622' },
    { label: 'Électricité, Eau & Énergie', account: '6051' },
    { label: 'Salaires, Primes & Personnel', account: '661' },
    { label: 'Carburant & Déplacements', account: '6181' },
    { label: 'Téléphone, Internet & Logiciels', account: '628' },
    { label: 'Entretien, Réparations & Nettoyage', account: '624' },
    { label: 'Fournitures de Bureau & Papeterie', account: '6047' },
    { label: 'Publicité, Marketing & Communication', account: '627' },
    { label: 'Impôts, Taxes & Patente', account: '641' },
    { label: 'Frais Bancaires & Mobile Money', account: '631' },
    { label: 'Autres Charges Générales', account: '658' }
  ];

  let filterType = 'ALL'; // 'ALL' | 'purchase' | 'general'
  let searchQuery = '';
  let dateFrom = '';
  let dateTo = '';

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const canCreate = Store.hasPermission('expenses:create');
    const canEdit = Store.hasPermission('expenses:edit');
    const canDelete = Store.hasPermission('expenses:delete');

    const all = (state.expenses || []).slice().sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const inPeriod = all.filter(e => {
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      return true;
    });

    const totalAll = inPeriod.reduce((s, e) => s + Number(e.amount || 0), 0);
    const purchList = inPeriod.filter(e => e.type === 'purchase');
    const genList = inPeriod.filter(e => e.type !== 'purchase');
    const totalPurch = purchList.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalGen = genList.reduce((s, e) => s + Number(e.amount || 0), 0);

    const q = searchQuery.trim().toLowerCase();
    const filtered = inPeriod.filter(e => {
      if (filterType !== 'ALL' && e.type !== filterType) return false;
      if (q) {
        const hay = `${e.number} ${e.label} ${e.category} ${e.beneficiary || ''} ${e.supplierName || ''} ${e.linkedDocNumber || ''} ${e.reference || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="stack-md">
        <!-- KPIs Dépenses -->
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Dépenses (Période)</div>
            <div class="kpi-value money text-danger">${fmt(totalAll)}</div>
            <div class="kpi-sub">${inPeriod.length} dépense(s) enregistrée(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Dépenses liées aux Achats</div>
            <div class="kpi-value money text-warning">${fmt(totalPurch)}</div>
            <div class="kpi-sub">${purchList.length} frais accessoires (fret, douane…)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Dépenses Générales</div>
            <div class="kpi-value money text-primary">${fmt(totalGen)}</div>
            <div class="kpi-sub">${genList.length} frais de fonctionnement</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Part Dépenses Générales</div>
            <div class="kpi-value">${totalAll > 0 ? Math.round((totalGen / totalAll) * 100) : 0}%</div>
            <div class="kpi-sub">vs ${totalAll > 0 ? Math.round((totalPurch / totalAll) * 100) : 0}% frais d'achats</div>
          </div>
        </div>

        <!-- Filtres & Actions -->
        <div class="card card-body-tight">
          <div class="stack-sm">
            <div class="row-between" style="flex-wrap:wrap;gap:8px;">
              <div class="row-wrap" style="flex:1;min-width:220px;">
                <div class="search-box" style="flex:1;min-width:190px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  <input type="text" class="input" id="exp-search" placeholder="Rechercher libellé, catégorie, BCF, bénéficiaire..." value="${F.esc(searchQuery)}" />
                </div>
                <input type="date" class="input" id="exp-from" value="${F.esc(dateFrom)}" title="Du" style="width:auto;" />
                <input type="date" class="input" id="exp-to" value="${F.esc(dateTo)}" title="Au" style="width:auto;" />
                ${(dateFrom || dateTo) ? '<button class="btn btn-ghost btn-sm" id="exp-clear-dates">Toutes dates</button>' : ''}
              </div>
              <div class="row-wrap">
                <button class="btn btn-secondary btn-sm" id="btn-exp-csv">CSV</button>
                <button class="btn btn-soft-primary btn-sm" id="btn-exp-print">Imprimer État A4</button>
                ${canCreate ? '<button class="btn btn-primary btn-sm" id="btn-new-expense">+ Nouvelle Dépense</button>' : ''}
              </div>
            </div>
            <div class="pill-bar">
              <button class="pill ${filterType === 'ALL' ? 'active' : ''}" data-exp-type="ALL">Toutes (${inPeriod.length})</button>
              <button class="pill ${filterType === 'purchase' ? 'active' : ''}" data-exp-type="purchase">Liées aux Achats (${purchList.length})</button>
              <button class="pill ${filterType === 'general' ? 'active' : ''}" data-exp-type="general">Dépenses Générales (${genList.length})</button>
            </div>
          </div>
        </div>

        <!-- Tableau des dépenses -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">Journal des Dépenses & Charges (${filtered.length})</div>
            <strong class="money text-danger">Total affiché : ${fmt(filtered.reduce((s, e) => s + Number(e.amount || 0), 0))}</strong>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Pièce</th>
                  <th>Date</th>
                  <th>Nature</th>
                  <th>Catégorie / Cpte</th>
                  <th>Libellé & Lien Achat</th>
                  <th>Bénéficiaire</th>
                  <th>Mode</th>
                  <th class="text-right">Montant</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:36px;">Aucune dépense enregistrée sur cette période.</td></tr>' : filtered.map(e => `
                  <tr>
                    <td class="mono font-bold">${F.esc(e.number)}</td>
                    <td>${F.formatDate(e.date)}</td>
                    <td>
                      <span class="badge ${e.type === 'purchase' ? 'badge-warning' : 'badge-info'}">
                        ${e.type === 'purchase' ? 'Liée Achat' : 'Générale'}
                      </span>
                    </td>
                    <td>
                      <div class="font-semibold" style="font-size:12.5px;">${F.esc(e.category)}</div>
                      <div class="text-muted mono" style="font-size:11px;">Cpte ${F.esc(e.accountCode || '62')}</div>
                    </td>
                    <td>
                      <div class="font-semibold">${F.esc(e.label)}</div>
                      ${e.linkedDocNumber || e.supplierName ? `<div class="text-muted" style="font-size:11px;">${e.linkedDocNumber ? 'Pièce : <strong class="mono">' + F.esc(e.linkedDocNumber) + '</strong>' : ''}${e.supplierName ? ' · ' + F.esc(e.supplierName) : ''}</div>` : ''}
                    </td>
                    <td class="text-secondary">${F.esc(e.beneficiary || '—')}</td>
                    <td><span class="badge badge-neutral">${F.esc(e.methodLabel || 'Espèces')}</span></td>
                    <td class="text-right money font-bold text-danger">${fmt(e.amount)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${canEdit ? `<button class="btn btn-secondary btn-sm" data-exp-edit="${F.esc(e.id)}">Modifier</button>` : ''}
                      ${canDelete ? `<button class="btn btn-soft-danger btn-sm" data-exp-del="${F.esc(e.id)}">Suppr.</button>` : ''}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#exp-search').addEventListener('input', (e) => { searchQuery = e.target.value; render(container); });
    container.querySelector('#exp-from').addEventListener('change', (e) => { dateFrom = e.target.value; render(container); });
    container.querySelector('#exp-to').addEventListener('change', (e) => { dateTo = e.target.value; render(container); });
    const clrBtn = container.querySelector('#exp-clear-dates');
    if (clrBtn) clrBtn.addEventListener('click', () => { dateFrom = ''; dateTo = ''; render(container); });

    container.querySelectorAll('[data-exp-type]').forEach(btn => {
      btn.addEventListener('click', () => { filterType = btn.dataset.expType; render(container); });
    });

    const btnNew = container.querySelector('#btn-new-expense');
    if (btnNew) btnNew.addEventListener('click', () => openExpenseModal(null));

    container.querySelectorAll('[data-exp-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exp = (Store.getState().expenses || []).find(x => x.id === btn.dataset.expEdit);
        if (exp) openExpenseModal(exp);
      });
    });

    container.querySelectorAll('[data-exp-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exp = (Store.getState().expenses || []).find(x => x.id === btn.dataset.expDel);
        if (!exp) return;
        global.Gestock.App.doubleConfirmDelete({
          title: 'Supprimer une Dépense',
          itemName: `${exp.number} — ${exp.label} (${fmt(exp.amount)})`,
          impactText: 'Cette dépense sera définitivement retirée du journal des charges et des états de rentabilité.',
          onConfirm: () => {
            Store.deleteExpense(exp.id);
            global.Gestock.App.toast(`Dépense ${exp.number} supprimée.`, 'info');
            render(container);
          }
        });
      });
    });

    container.querySelector('#btn-exp-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `depenses-${F.todayISO()}.csv`,
        ['Piece', 'Date', 'Nature', 'Categorie', 'Compte', 'Libelle', 'PieceAchat', 'Fournisseur', 'Beneficiaire', 'Mode', 'Reference', 'Montant', 'Operateur'],
        filtered.map(e => [e.number, e.date, e.type === 'purchase' ? 'Liee Achat' : 'Generale', e.category, e.accountCode, e.label, e.linkedDocNumber, e.supplierName, e.beneficiary, e.methodLabel, e.reference, e.amount, e.user])
      );
      global.Gestock.App.toast('Dépenses exportées en CSV.', 'success');
    });

    container.querySelector('#btn-exp-print').addEventListener('click', () => {
      printExpensesA4(filtered, { dateFrom, dateTo, filterType }, state.settings);
    });
  }

  function openExpenseModal(existing) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);
    const suppliers = state.suppliers || [];
    const pos = state.purchaseOrders || [];
    const supInvs = state.supplierInvoices || [];
    const isEdit = Boolean(existing);

    const draft = {
      type: existing ? existing.type : 'general',
      date: existing ? existing.date : F.todayISO(),
      category: existing ? existing.category : GENERAL_EXPENSE_CATS[0].label,
      accountCode: existing ? existing.accountCode : GENERAL_EXPENSE_CATS[0].account,
      label: existing ? existing.label : '',
      amount: existing ? String(existing.amount) : '',
      method: existing ? existing.method : (methods[0] ? methods[0].id : 'cash'),
      reference: existing ? (existing.reference || '') : '',
      supplierId: existing ? (existing.supplierId || '') : '',
      linkedDocType: existing ? (existing.linkedDocType || '') : '',
      linkedDocId: existing ? (existing.linkedDocId || '') : '',
      beneficiary: existing ? (existing.beneficiary || '') : '',
      notes: existing ? (existing.notes || '') : ''
    };

    function drawModal() {
      const catList = draft.type === 'purchase' ? PURCHASE_EXPENSE_CATS : GENERAL_EXPENSE_CATS;
      if (!catList.some(c => c.label === draft.category)) {
        draft.category = catList[0].label;
        draft.accountCode = catList[0].account;
      }

      global.Gestock.App.openModal({
        title: isEdit ? `Modifier la Dépense — ${existing.number}` : 'Enregistrer une Dépense / Charge',
        body: `
          <form id="exp-form" class="stack-md">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-subtle);padding:4px;border-radius:10px;border:1px solid var(--border);">
              <button type="button" class="btn btn-sm ${draft.type === 'general' ? 'btn-primary' : 'btn-ghost'}" id="exp-t-gen">Dépense Générale</button>
              <button type="button" class="btn btn-sm ${draft.type === 'purchase' ? 'btn-primary' : 'btn-ghost'}" id="exp-t-pur">Dépense liée à un Achat</button>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Date *</label>
                <input type="date" class="input" name="date" id="expf-date" value="${F.esc(draft.date)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Montant (${F.esc(state.settings.finance.currencySymbol)}) *</label>
                <input type="number" step="any" min="1" class="input num" name="amount" id="expf-amount" value="${F.esc(draft.amount)}" placeholder="Ex : 50000" required />
              </div>
              <div class="form-group">
                <label class="form-label">Catégorie de dépense *</label>
                <select class="select" name="category" id="expf-cat">
                  ${catList.map(c => `<option value="${F.esc(c.label)}" data-acc="${F.esc(c.account)}" ${draft.category === c.label ? 'selected' : ''}>${F.esc(c.label)} (${F.esc(c.account)})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Mode de règlement *</label>
                <select class="select" name="method" id="expf-method">
                  ${methods.map(m => `<option value="${F.esc(m.id)}" ${draft.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group span-2">
                <label class="form-label">Libellé / Objet de la dépense *</label>
                <input type="text" class="input" name="label" id="expf-label" value="${F.esc(draft.label)}" placeholder="${draft.type === 'purchase' ? 'Ex : Fret maritime / Manutention commande Riz' : 'Ex : Facture électricité CIE / Loyer boutique'}" required />
              </div>

              ${draft.type === 'purchase' ? `
                <div class="form-group">
                  <label class="form-label">Fournisseur concerné (optionnel)</label>
                  <select class="select" name="supplierId" id="expf-sup">
                    <option value="">-- Aucun / Non précisé --</option>
                    ${suppliers.map(s => `<option value="${F.esc(s.id)}" ${draft.supplierId === s.id ? 'selected' : ''}>${F.esc(s.name)} (${F.esc(s.code)})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Lier à un Bon de Commande / Facture Achat</label>
                  <select class="select" name="linkedCombined" id="expf-link">
                    <option value="">-- Sans document lié --</option>
                    ${pos.length > 0 ? `<optgroup label="Bons de Commande (BCF)">${pos.map(p => `<option value="po:${F.esc(p.id)}" ${draft.linkedDocType === 'po' && draft.linkedDocId === p.id ? 'selected' : ''}>${F.esc(p.number)} — ${F.esc(p.supplierName)} (${fmt(p.totalTTC)})</option>`).join('')}</optgroup>` : ''}
                    ${supInvs.length > 0 ? `<optgroup label="Factures Fournisseurs (FFR)">${supInvs.map(i => `<option value="supplier_invoice:${F.esc(i.id)}" ${draft.linkedDocType === 'supplier_invoice' && draft.linkedDocId === i.id ? 'selected' : ''}>${F.esc(i.number)} — ${F.esc(i.supplierName)} (${fmt(i.totalTTC)})</option>`).join('')}</optgroup>` : ''}
                  </select>
                </div>
              ` : ''}

              <div class="form-group">
                <label class="form-label">Bénéficiaire / Prestataire</label>
                <input type="text" class="input" name="beneficiary" id="expf-ben" value="${F.esc(draft.beneficiary)}" placeholder="Ex : Transporteur, Bailleur, CIE..." />
              </div>
              <div class="form-group">
                <label class="form-label">N° Pièce / Justificatif</label>
                <input type="text" class="input mono" name="reference" id="expf-ref" value="${F.esc(draft.reference)}" placeholder="N° reçu ou facture" />
              </div>
              <div class="form-group span-2">
                <label class="form-label">Observations / Notes</label>
                <textarea class="textarea" name="notes" id="expf-notes">${F.esc(draft.notes)}</textarea>
              </div>
            </div>
          </form>
        `,
        footer: `
          <button type="button" class="btn btn-secondary" id="expf-cancel">Annuler</button>
          <button type="submit" form="exp-form" class="btn btn-primary">${isEdit ? 'Enregistrer la modification' : 'Enregistrer la dépense'}</button>
        `,
        onMount(modalEl) {
          const sync = () => {
            draft.date = modalEl.querySelector('#expf-date').value;
            draft.amount = modalEl.querySelector('#expf-amount').value;
            draft.category = modalEl.querySelector('#expf-cat').value;
            const opt = modalEl.querySelector('#expf-cat').selectedOptions[0];
            if (opt && opt.dataset.acc) draft.accountCode = opt.dataset.acc;
            draft.method = modalEl.querySelector('#expf-method').value;
            draft.label = modalEl.querySelector('#expf-label').value;
            draft.beneficiary = modalEl.querySelector('#expf-ben').value;
            draft.reference = modalEl.querySelector('#expf-ref').value;
            draft.notes = modalEl.querySelector('#expf-notes').value;
            const supEl = modalEl.querySelector('#expf-sup');
            const lnkEl = modalEl.querySelector('#expf-link');
            if (supEl) draft.supplierId = supEl.value;
            if (lnkEl) {
              const parts = (lnkEl.value || '').split(':');
              draft.linkedDocType = parts[0] || '';
              draft.linkedDocId = parts[1] || '';
            }
          };

          modalEl.querySelector('#exp-t-gen').addEventListener('click', () => { sync(); draft.type = 'general'; drawModal(); });
          modalEl.querySelector('#exp-t-pur').addEventListener('click', () => { sync(); draft.type = 'purchase'; drawModal(); });
          modalEl.querySelector('#expf-cancel').addEventListener('click', () => global.Gestock.App.closeModal());

          modalEl.querySelector('#exp-form').addEventListener('submit', (e) => {
            e.preventDefault();
            sync();
            const amt = Number(draft.amount || 0);
            global.Gestock.App.confirmAction({
              title: isEdit ? 'Confirmer la modification de la dépense' : 'Confirmer l\'enregistrement de la dépense',
              message: `Voulez-vous enregistrer cette dépense ${draft.type === 'purchase' ? 'liée à un achat' : 'générale'} ?`,
              details: [
                { label: 'Nature', value: draft.type === 'purchase' ? 'Dépense liée à un Achat' : 'Dépense Générale' },
                { label: 'Catégorie', value: draft.category },
                { label: 'Libellé', value: draft.label },
                { label: 'Montant', value: fmt(amt) }
              ],
              confirmLabel: isEdit ? 'Confirmer' : 'Enregistrer',
              onConfirm: () => {
                try {
                  const saved = Store.saveExpense({
                    id: existing ? existing.id : null,
                    ...draft,
                    amount: amt
                  });
                  global.Gestock.App.closeModal();
                  global.Gestock.App.toast(`Dépense ${saved.number} enregistrée.`, 'success');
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

  function printExpensesA4(list, filterInfo, settings) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, settings);
    const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totPurch = list.filter(e => e.type === 'purchase').reduce((s, e) => s + Number(e.amount || 0), 0);
    const totGen = list.filter(e => e.type !== 'purchase').reduce((s, e) => s + Number(e.amount || 0), 0);
    const pLabel = (filterInfo.dateFrom || filterInfo.dateTo)
      ? `Période : ${filterInfo.dateFrom ? F.formatDate(filterInfo.dateFrom) : 'Début'} au ${filterInfo.dateTo ? F.formatDate(filterInfo.dateTo) : 'Aujourd\'hui'}`
      : 'Période : Toutes dates';

    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'ÉTAT DES DÉPENSES & CHARGES',
          metaHtml: `${F.esc(pLabel)}<br/>Total : <strong>${fmt(total)}</strong>`
        })}
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px;">
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;"><div style="font-size:10px;color:#64748b;text-transform:uppercase;">Total Dépenses</div><div style="font-size:14px;font-weight:800;color:#dc2626;">${fmt(total)}</div></div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;"><div style="font-size:10px;color:#64748b;text-transform:uppercase;">Dépenses liées aux Achats</div><div style="font-size:14px;font-weight:800;">${fmt(totPurch)}</div></div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;"><div style="font-size:10px;color:#64748b;text-transform:uppercase;">Dépenses Générales</div><div style="font-size:14px;font-weight:800;">${fmt(totGen)}</div></div>
        </div>
        <table class="print-table">
          <thead>
            <tr><th>N° Pièce</th><th>Date</th><th>Nature</th><th>Catégorie</th><th>Libellé / Lien Achat</th><th>Mode</th><th style="text-align:right;">Montant</th></tr>
          </thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:#64748b;">Aucune dépense sur cette période.</td></tr>' : list.map(e => `
              <tr>
                <td style="font-family:monospace;">${F.esc(e.number)}</td>
                <td>${F.formatDate(e.date)}</td>
                <td>${e.type === 'purchase' ? 'Liée Achat' : 'Générale'}</td>
                <td>${F.esc(e.category)}</td>
                <td>${F.esc(e.label)}${e.linkedDocNumber ? ' [' + F.esc(e.linkedDocNumber) + ']' : ''}</td>
                <td>${F.esc(e.methodLabel || '')}</td>
                <td style="text-align:right;font-weight:700;">${fmt(e.amount)}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:800;"><td colspan="6">TOTAL GÉNÉRAL DES DÉPENSES</td><td style="text-align:right;">${fmt(total)}</td></tr>
          </tfoot>
        </table>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Expenses = { render, openExpenseModal, printExpensesA4 };
})(window);
