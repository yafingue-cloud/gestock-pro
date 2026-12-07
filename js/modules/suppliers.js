/**
 * GeStock Pro — Module Comptes Fournisseurs (Compte 401), Règlements, Soldes & Relances sur Échéances
 */
(function (global) {
  'use strict';

  let mainTab = 'accounts'; // 'accounts' | 'due_reminders' | 'payments'
  let selectedSupplierId = null;
  let supplierSubTab = 'invoices'; // 'invoices' | 'payments' | 'ledger'
  let searchQuery = '';

  function getSupplierInvStatus(inv) {
    const F = global.Gestock.Format;
    if (inv.balanceDue <= 0 || inv.status === 'paid') {
      return { key: 'paid', label: 'Payée', badge: 'badge-success', lateDays: 0 };
    }
    const today = F.todayISO();
    if (inv.dueDate && inv.dueDate < today) {
      const late = F.daysBetween(inv.dueDate, today);
      return { key: 'overdue', label: `Échue · Retard ${late}j`, badge: 'badge-danger', lateDays: late };
    }
    if (inv.dueDate) {
      const left = F.daysBetween(today, inv.dueDate);
      if (left <= 7) {
        return { key: 'soon', label: `Échéance dans ${left}j`, badge: 'badge-warning', lateDays: -left };
      }
    }
    if (inv.amountPaid > 0) return { key: 'partial', label: 'Partielle', badge: 'badge-warning', lateDays: 0 };
    return { key: 'unpaid', label: 'À payer', badge: 'badge-info', lateDays: 0 };
  }

  function render(container) {
    if (selectedSupplierId) {
      renderSupplierDetail(container, selectedSupplierId);
      return;
    }

    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const suppliers = state.suppliers || [];
    const invoices = state.supplierInvoices || [];
    const payments = state.supplierPayments || [];
    const reminders = state.supplierReminders || [];
    const today = F.todayISO();
    const soonLimit = F.addDaysISO(today, 7);

    const totalDebt = invoices.reduce((s, i) => s + Math.max(0, Number(i.balanceDue || 0)), 0);
    const overdueInvs = invoices.filter(i => i.balanceDue > 0 && i.dueDate && i.dueDate < today);
    const overdueTotal = overdueInvs.reduce((s, i) => s + Number(i.balanceDue || 0), 0);
    const soonInvs = invoices.filter(i => i.balanceDue > 0 && i.dueDate && i.dueDate >= today && i.dueDate <= soonLimit);
    const totalPaid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

    const canCreate = Store.hasPermission('suppliers:create');
    const canPay = Store.hasPermission('suppliers:payment');
    const canRemind = Store.hasPermission('suppliers:remind');
    const canDelete = Store.hasPermission('suppliers:delete');

    let tabBody = '';

    if (mainTab === 'accounts') {
      const q = searchQuery.toLowerCase();
      const filtered = suppliers.filter(s => !q || `${s.name} ${s.code} ${s.phone} ${s.taxId}`.toLowerCase().includes(q));

      tabBody = `
        <div class="stack-md">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="search-box" style="flex:1;max-width:360px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" class="input" id="sup-acc-search" placeholder="Rechercher un fournisseur (nom, code, tél)..." value="${F.esc(searchQuery)}" />
            </div>
            <div class="row">
              ${canCreate ? '<button class="btn btn-secondary btn-sm" id="btn-new-sup-inv">+ Saisir Facture Fournisseur</button>' : ''}
              ${canPay ? '<button class="btn btn-success btn-sm" id="btn-new-sup-pay">+ Enregistrer Règlement</button>' : ''}
            </div>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Fournisseur & Contact</th>
                    <th class="text-right">Total Facturé</th>
                    <th class="text-right">Total Réglé</th>
                    <th class="text-right">Solde Dû (401)</th>
                    <th class="text-right">Dont Échu</th>
                    <th>Statut Échéances</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:32px;">Aucun fournisseur trouvé.</td></tr>' : filtered.map(sup => {
                    const s = Store.getSupplierSummary(sup.id);
                    const stBadge = s.overdueCount > 0
                      ? `<span class="badge badge-danger">${s.overdueCount} échue(s)</span>`
                      : (s.dueSoonCount > 0 ? `<span class="badge badge-warning">${s.dueSoonCount} proche(s)</span>`
                        : (s.balanceDue > 0 ? `<span class="badge badge-info">${s.unpaidCount} en cours</span>` : '<span class="badge badge-success">Soldé</span>'));
                    return `
                      <tr class="clickable" data-open-sup="${F.esc(sup.id)}">
                        <td>
                          <div class="font-semibold">${F.esc(sup.name)}</div>
                          <div class="text-muted" style="font-size:11.5px;"><span class="mono">${F.esc(sup.code)}</span> ${sup.phone ? '· ' + F.esc(sup.phone) : ''} · Délai ${sup.paymentTermDays}j</div>
                        </td>
                        <td class="text-right money">${fmt(s.totalInvoiced)}</td>
                        <td class="text-right money text-success">${fmt(s.totalPaid)}</td>
                        <td class="text-right money font-bold ${s.balanceDue > 0 ? 'text-danger' : 'text-success'}">${fmt(s.balanceDue)}</td>
                        <td class="text-right money ${s.overdueAmount > 0 ? 'text-danger font-bold' : 'text-muted'}">${s.overdueAmount > 0 ? fmt(s.overdueAmount) : '0'}</td>
                        <td>${stBadge}</td>
                        <td class="text-right" data-stop-prop="1">
                          <button class="btn btn-soft-primary btn-sm" data-open-sup-btn="${F.esc(sup.id)}">Dossier</button>
                          ${s.balanceDue > 0 && canPay ? `<button class="btn btn-success btn-sm" data-pay-sup="${F.esc(sup.id)}">Régler</button>` : ''}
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
    } else if (mainTab === 'due_reminders') {
      const openInvoices = invoices
        .filter(i => i.balanceDue > 0)
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

      tabBody = `
        <div class="stack-lg">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Échéancier des Factures Fournisseurs Ouvertes & Relances (${openInvoices.length})</div>
                <div class="text-muted" style="font-size:12px;">Classées par urgence de date d'échéance. Lancez une relance interne, WhatsApp ou Email, ou reportez une échéance convenue.</div>
              </div>
              ${canCreate ? '<button class="btn btn-primary btn-sm" id="btn-new-sup-inv-2">+ Nouvelle Facture Fournisseur</button>' : ''}
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Interne / Réf.</th>
                    <th>Fournisseur</th>
                    <th>Date Facture</th>
                    <th>Date Échéance</th>
                    <th class="text-right">Total TTC</th>
                    <th class="text-right">Reste à Payer</th>
                    <th>État Échéance</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${openInvoices.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:28px;">Aucune facture fournisseur ouverte — toutes les échéances sont réglées !</td></tr>' : openInvoices.map(inv => {
                    const st = getSupplierInvStatus(inv);
                    const remCount = reminders.filter(r => r.invoiceId === inv.id).length;
                    return `
                      <tr>
                        <td><div class="mono font-bold">${F.esc(inv.number)}</div><div class="text-muted mono" style="font-size:11px;">${F.esc(inv.supplierRef || inv.poNumber || '—')}</div></td>
                        <td class="font-semibold">${F.esc(inv.supplierName)}</td>
                        <td>${F.formatDate(inv.date)}</td>
                        <td class="${st.key === 'overdue' ? 'text-danger font-bold' : ''}">${F.formatDate(inv.dueDate)}</td>
                        <td class="text-right money">${fmt(inv.totalTTC)}</td>
                        <td class="text-right money font-bold text-danger">${fmt(inv.balanceDue)}</td>
                        <td>
                          <span class="badge ${st.badge}">${F.esc(st.label)}</span>
                          ${remCount > 0 ? `<span class="badge badge-neutral" style="margin-left:4px;">${remCount} relance(s)</span>` : ''}
                        </td>
                        <td class="text-right">
                          ${canRemind ? `<button class="btn btn-sm" data-rem-inv="${F.esc(inv.id)}" style="background:var(--warning-soft);color:var(--warning);border:1px solid var(--warning-border);">Relancer</button>` : ''}
                          ${canPay ? `<button class="btn btn-success btn-sm" data-pay-sinv="${F.esc(inv.id)}">Régler</button>` : ''}
                          ${canDelete ? `<button class="btn btn-soft-danger btn-sm" data-del-sinv="${F.esc(inv.id)}">Suppr.</button>` : ''}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Historique des relances sur échéances -->
          <div class="card">
            <div class="card-header"><div class="card-title">Historique des Relances & Suivis d'Échéances (${reminders.length})</div></div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Date</th><th>Facture</th><th>Fournisseur</th><th>Canal</th><th>Note / Décision</th><th>Opérateur</th></tr></thead>
                <tbody>
                  ${reminders.length === 0 ? '<tr><td colspan="6" class="text-center text-muted" style="padding:24px;">Aucune relance enregistrée.</td></tr>' : reminders.map(r => `
                    <tr>
                      <td>${F.formatDate(r.date)}</td>
                      <td class="mono font-bold">${F.esc(r.invoiceNumber)}</td>
                      <td class="font-semibold">${F.esc(r.supplierName)}</td>
                      <td><span class="badge badge-info">${F.esc(r.channel)}</span></td>
                      <td>${F.esc(r.note)}</td>
                      <td class="text-secondary">${F.esc(r.user || '—')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else {
      tabBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Journal des Règlements Fournisseurs (${payments.length})</div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-exp-spay-csv">Exporter CSV</button>
              ${canPay ? '<button class="btn btn-success btn-sm" id="btn-new-sup-pay-2">+ Enregistrer un Règlement</button>' : ''}
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Pièce</th>
                  <th>Date</th>
                  <th>Fournisseur</th>
                  <th>Mode</th>
                  <th>Référence</th>
                  <th>Factures imputées</th>
                  <th class="text-right">Montant Réglé</th>
                  <th class="text-right">Avis</th>
                </tr>
              </thead>
              <tbody>
                ${payments.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:28px;">Aucun règlement fournisseur enregistré.</td></tr>' : payments.map(p => `
                  <tr>
                    <td class="mono font-bold">${F.esc(p.receiptNumber)}</td>
                    <td>${F.formatDate(p.date)}</td>
                    <td class="font-semibold">${F.esc(p.supplierName)}</td>
                    <td><span class="badge badge-neutral">${F.esc(p.methodLabel)}</span></td>
                    <td class="mono text-muted">${F.esc(p.reference || '—')}</td>
                    <td class="mono" style="font-size:12px;">${(p.allocations || []).map(a => `${F.esc(a.invoiceNumber)} (${fmt(a.amount)})`).join(', ') || '—'}</td>
                    <td class="text-right money font-bold text-success">${fmt(p.amount)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${canPay ? `<button class="btn btn-secondary btn-sm" data-edit-spay="${F.esc(p.id)}">Modifier</button>` : ''}
                      <button class="btn btn-soft-primary btn-sm" data-print-spay="${F.esc(p.id)}">A4</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Dettes Fournisseurs (401)</div>
            <div class="kpi-value money text-primary">${fmt(totalDebt)}</div>
            <div class="kpi-sub">${invoices.filter(i => i.balanceDue > 0).length} facture(s) ouverte(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Factures Échues (En retard)</div>
            <div class="kpi-value money ${overdueTotal > 0 ? 'text-danger' : 'text-success'}">${fmt(overdueTotal)}</div>
            <div class="kpi-sub">${overdueInvs.length} facture(s) à relancer/régler</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Échéances Imminentes (≤ 7j)</div>
            <div class="kpi-value ${soonInvs.length > 0 ? 'text-warning' : 'text-muted'}">${soonInvs.length}</div>
            <div class="kpi-sub">Montant : ${fmt(soonInvs.reduce((s, i) => s + Number(i.balanceDue || 0), 0))}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Règlements Fournisseurs</div>
            <div class="kpi-value money text-success">${fmt(totalPaid)}</div>
            <div class="kpi-sub">${payments.length} décaissement(s) tracé(s)</div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${mainTab === 'accounts' ? 'active' : ''}" data-suptab="accounts">Comptes Fournisseurs (${suppliers.length})</button>
          <button class="tab-btn ${mainTab === 'due_reminders' ? 'active' : ''}" data-suptab="due_reminders">
            Échéancier & Relances ${overdueInvs.length > 0 ? `<span class="badge badge-danger" style="margin-left:4px;">${overdueInvs.length}</span>` : ''}
          </button>
          <button class="tab-btn ${mainTab === 'payments' ? 'active' : ''}" data-suptab="payments">Règlements Effectués (${payments.length})</button>
        </div>

        <div>${tabBody}</div>
      </div>
    `;

    container.querySelectorAll('[data-suptab]').forEach(b => b.addEventListener('click', () => { mainTab = b.dataset.suptab; render(container); }));
    const sInp = container.querySelector('#sup-acc-search');
    if (sInp) sInp.addEventListener('input', (e) => { searchQuery = e.target.value; render(container); const el = container.querySelector('#sup-acc-search'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });

    const b1 = container.querySelector('#btn-new-sup-inv'); if (b1) b1.addEventListener('click', () => openSupplierInvoiceModal(null));
    const b2 = container.querySelector('#btn-new-sup-inv-2'); if (b2) b2.addEventListener('click', () => openSupplierInvoiceModal(null));
    const p1 = container.querySelector('#btn-new-sup-pay'); if (p1) p1.addEventListener('click', () => openSupplierPaymentModal(null, null));
    const p2 = container.querySelector('#btn-new-sup-pay-2'); if (p2) p2.addEventListener('click', () => openSupplierPaymentModal(null, null));

    container.querySelectorAll('[data-open-sup], [data-open-sup-btn]').forEach(el => {
      el.addEventListener('click', () => { selectedSupplierId = el.dataset.openSup || el.dataset.openSupBtn; supplierSubTab = 'invoices'; render(container); });
    });
    container.querySelectorAll('[data-pay-sup]').forEach(btn => btn.addEventListener('click', () => openSupplierPaymentModal(btn.dataset.paySup, null)));
    container.querySelectorAll('[data-pay-sinv]').forEach(btn => btn.addEventListener('click', () => {
      const inv = invoices.find(i => i.id === btn.dataset.paySinv);
      if (inv) openSupplierPaymentModal(inv.supplierId, inv.id);
    }));
    container.querySelectorAll('[data-rem-inv]').forEach(btn => btn.addEventListener('click', () => openReminderModal(btn.dataset.remInv)));
    container.querySelectorAll('[data-del-sinv]').forEach(btn => btn.addEventListener('click', () => {
      const inv = invoices.find(i => i.id === btn.dataset.delSinv);
      if (!inv) return;
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une facture fournisseur',
        itemName: `${inv.number} (${inv.supplierName} — ${fmt(inv.totalTTC)})`,
        impactText: 'Cette facture et ses imputations de règlement associées seront supprimées du compte 401.',
        onConfirm: () => {
          Store.deleteSupplierInvoice(inv.id);
          global.Gestock.App.toast(`Facture fournisseur ${inv.number} supprimée.`, 'info');
          render(container);
        }
      });
    }));
    container.querySelectorAll('[data-edit-spay]').forEach(btn => btn.addEventListener('click', () => openEditSupplierPaymentModal(btn.dataset.editSpay)));
    container.querySelectorAll('[data-print-spay]').forEach(btn => btn.addEventListener('click', () => {
      const pay = payments.find(p => p.id === btn.dataset.printSpay);
      const sup = pay && suppliers.find(s => s.id === pay.supplierId);
      if (pay) printSupplierPaymentA4(pay, sup, state.settings);
    }));

    const expPay = container.querySelector('#btn-exp-spay-csv');
    if (expPay) expPay.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `reglements-fournisseurs-${F.todayISO()}.csv`,
        ['Piece', 'Date', 'Fournisseur', 'Mode', 'Reference', 'Montant', 'Factures'],
        payments.map(p => [p.receiptNumber, p.date, p.supplierName, p.methodLabel, p.reference, p.amount, (p.allocations || []).map(a => a.invoiceNumber).join(' / ')])
      );
      global.Gestock.App.toast('Règlements fournisseurs exportés en CSV.', 'success');
    });
  }

  function renderSupplierDetail(container, supplierId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const s = Store.getSupplierSummary(supplierId);
    if (!s.supplier) { selectedSupplierId = null; render(container); return; }

    const sup = s.supplier;
    const ledger = Store.getSupplierLedger(supplierId);
    const fmt = (v) => F.formatMoney(v, state.settings);

    let subBody = '';
    if (supplierSubTab === 'invoices') {
      subBody = `
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr><th>N° Facture</th><th>Réf. Fournisseur</th><th>Date</th><th>Échéance</th><th class="text-right">Total TTC</th><th class="text-right">Réglé</th><th class="text-right">Reste Dû</th><th>Statut</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${s.invoices.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucune facture enregistrée pour ce fournisseur.</td></tr>' : s.invoices.map(inv => {
                  const st = getSupplierInvStatus(inv);
                  return `
                    <tr>
                      <td class="mono font-bold">${F.esc(inv.number)}</td>
                      <td class="mono text-muted">${F.esc(inv.supplierRef || '—')}</td>
                      <td>${F.formatDate(inv.date)}</td>
                      <td class="${st.key === 'overdue' ? 'text-danger font-bold' : ''}">${F.formatDate(inv.dueDate)}</td>
                      <td class="text-right money font-semibold">${fmt(inv.totalTTC)}</td>
                      <td class="text-right money text-success">${fmt(inv.amountPaid)}</td>
                      <td class="text-right money font-bold ${inv.balanceDue > 0 ? 'text-danger' : 'text-muted'}">${fmt(inv.balanceDue)}</td>
                      <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                      <td class="text-right">
                        ${inv.balanceDue > 0 ? `<button class="btn btn-sm" data-sd-rem="${F.esc(inv.id)}" style="background:var(--warning-soft);color:var(--warning);">Relancer</button>` : ''}
                        ${inv.balanceDue > 0 ? `<button class="btn btn-success btn-sm" data-sd-pay="${F.esc(inv.id)}">Régler</button>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (supplierSubTab === 'payments') {
      subBody = `
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>N° Pièce</th><th>Date</th><th>Mode</th><th>Référence</th><th>Factures imputées</th><th class="text-right">Montant</th><th class="text-right">Avis</th></tr></thead>
              <tbody>
                ${s.payments.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">Aucun règlement effectué pour ce fournisseur.</td></tr>' : s.payments.map(p => `
                  <tr>
                    <td class="mono font-bold">${F.esc(p.receiptNumber)}</td>
                    <td>${F.formatDate(p.date)}</td>
                    <td><span class="badge badge-neutral">${F.esc(p.methodLabel)}</span></td>
                    <td class="mono text-muted">${F.esc(p.reference || '—')}</td>
                    <td class="mono" style="font-size:12px;">${(p.allocations || []).map(a => `${F.esc(a.invoiceNumber)} (${fmt(a.amount)})`).join(', ') || '—'}</td>
                    <td class="text-right money font-bold text-success">${fmt(p.amount)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${Store.hasPermission('suppliers:payment') ? `<button class="btn btn-secondary btn-sm" data-sd-edit-pay="${F.esc(p.id)}">Modifier</button>` : ''}
                      <button class="btn btn-soft-primary btn-sm" data-sd-print-pay="${F.esc(p.id)}">A4</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      subBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Relevé / Grand-Livre Fournisseur (Compte 401)</div>
            <button class="btn btn-primary btn-sm" id="sd-print-ledger">Imprimer Relevé A4</button>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Date</th><th>Pièce</th><th>Libellé</th><th class="text-right">Débit (Règlements)</th><th class="text-right">Crédit (Factures)</th><th class="text-right">Solde Dû Progressif</th></tr></thead>
              <tbody>
                ${ledger.length === 0 ? '<tr><td colspan="6" class="text-center text-muted" style="padding:28px;">Aucune écriture.</td></tr>' : ledger.map(l => `
                  <tr>
                    <td>${F.formatDate(l.date)}</td>
                    <td class="mono font-semibold">${F.esc(l.ref)}</td>
                    <td>${F.esc(l.label)}</td>
                    <td class="text-right money text-success">${l.debit ? fmt(l.debit) : ''}</td>
                    <td class="text-right money">${l.credit ? fmt(l.credit) : ''}</td>
                    <td class="text-right money font-bold ${l.balance > 0 ? 'text-danger' : 'text-success'}">${fmt(l.balance)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <button class="btn btn-secondary btn-sm" id="sd-back">← Retour aux comptes fournisseurs</button>
          <div class="row">
            <button class="btn btn-secondary btn-sm" id="sd-add-inv">+ Saisir Facture</button>
            <button class="btn btn-success" id="sd-pay-now">+ Enregistrer un Règlement</button>
          </div>
        </div>

        <div class="card card-body">
          <div class="row-between" style="flex-wrap:wrap;gap:12px;">
            <div>
              <div class="row"><h2 style="font-size:19px;font-weight:800;">${F.esc(sup.name)}</h2><span class="badge badge-neutral mono">${F.esc(sup.code)}</span><span class="badge badge-info">Délai ${sup.paymentTermDays}j</span></div>
              <div class="text-secondary" style="font-size:12.5px;margin-top:4px;">${sup.taxId ? F.esc(sup.taxId) + ' · ' : ''}${sup.phone ? 'Tél: ' + F.esc(sup.phone) + ' · ' : ''}${sup.email ? F.esc(sup.email) + ' · ' : ''}${F.esc(sup.address || '')}</div>
            </div>
            <div class="text-right">
              <div class="text-muted" style="font-size:12px;">Solde Dû Fournisseur (401)</div>
              <div class="money font-bold ${s.balanceDue > 0 ? 'text-danger' : 'text-success'}" style="font-size:22px;">${fmt(s.balanceDue)}</div>
              ${s.overdueAmount > 0 ? `<div class="text-danger" style="font-size:12px;">Dont <strong>${fmt(s.overdueAmount)}</strong> échu(s)</div>` : ''}
            </div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${supplierSubTab === 'invoices' ? 'active' : ''}" data-sdtab="invoices">Factures (${s.invoices.length})</button>
          <button class="tab-btn ${supplierSubTab === 'payments' ? 'active' : ''}" data-sdtab="payments">Règlements (${s.payments.length})</button>
          <button class="tab-btn ${supplierSubTab === 'ledger' ? 'active' : ''}" data-sdtab="ledger">Relevé Compte 401 (${ledger.length})</button>
        </div>
        <div>${subBody}</div>
      </div>
    `;

    container.querySelector('#sd-back').addEventListener('click', () => { selectedSupplierId = null; render(container); });
    container.querySelector('#sd-add-inv').addEventListener('click', () => openSupplierInvoiceModal(sup.id));
    container.querySelector('#sd-pay-now').addEventListener('click', () => openSupplierPaymentModal(sup.id, null));
    container.querySelectorAll('[data-sdtab]').forEach(b => b.addEventListener('click', () => { supplierSubTab = b.dataset.sdtab; render(container); }));
    container.querySelectorAll('[data-sd-rem]').forEach(b => b.addEventListener('click', () => openReminderModal(b.dataset.sdRem)));
    container.querySelectorAll('[data-sd-pay]').forEach(b => b.addEventListener('click', () => openSupplierPaymentModal(sup.id, b.dataset.sdPay)));
    container.querySelectorAll('[data-sd-edit-pay]').forEach(b => b.addEventListener('click', () => openEditSupplierPaymentModal(b.dataset.sdEditPay)));
    container.querySelectorAll('[data-sd-print-pay]').forEach(b => b.addEventListener('click', () => {
      const p = s.payments.find(x => x.id === b.dataset.sdPrintPay);
      if (p) printSupplierPaymentA4(p, sup, state.settings);
    }));
    const pl = container.querySelector('#sd-print-ledger');
    if (pl) pl.addEventListener('click', () => printSupplierLedgerA4(sup, ledger, s, state.settings));
  }

  function openSupplierInvoiceModal(preselectedSupplierId) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const suppliers = state.suppliers || [];
    const defVat = state.settings.finance.defaultVatRate;
    const dec = state.settings.finance.decimals;
    const firstSup = suppliers.find(s => s.id === preselectedSupplierId) || suppliers[0];

    const body = `
      <form id="sinv-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Fournisseur *</label>
          <select class="select" name="supplierId" id="sinv-sup" required>
            ${suppliers.map(s => `<option value="${F.esc(s.id)}" data-term="${s.paymentTermDays}" ${firstSup && s.id === firstSup.id ? 'selected' : ''}>${F.esc(s.name)} (${F.esc(s.code)}) — Délai ${s.paymentTermDays}j</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">N° Facture du fournisseur *</label>
          <input type="text" class="input mono" name="supplierRef" required placeholder="Ex: FA-2026-884" />
        </div>
        <div class="form-group">
          <label class="form-label">N° Bon de commande (optionnel)</label>
          <input type="text" class="input mono" name="poNumber" placeholder="Ex: BCF-2026-0002" />
        </div>
        <div class="form-group">
          <label class="form-label">Date facture *</label>
          <input type="date" class="input" name="date" id="sinv-date" value="${F.todayISO()}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Date d'échéance *</label>
          <input type="date" class="input" name="dueDate" id="sinv-due" value="${F.addDaysISO(F.todayISO(), firstSup ? firstSup.paymentTermDays : 30)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Montant HT (${F.esc(state.settings.finance.currencySymbol)}) *</label>
          <input type="number" step="any" min="0" class="input num" name="totalHT" id="sinv-ht" required />
        </div>
        <div class="form-group">
          <label class="form-label">TVA (%)</label>
          <select class="select" name="vatRate" id="sinv-vat">
            ${state.settings.finance.vatRates.map(v => `<option value="${v.rate}" ${v.rate === defVat ? 'selected' : ''}>${F.esc(v.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group span-2">
          <label class="form-label">Montant Total TTC (${F.esc(state.settings.finance.currencySymbol)}) *</label>
          <input type="number" step="any" min="1" class="input num font-bold" name="totalTTC" id="sinv-ttc" required />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Notes / Libellé</label>
          <input type="text" class="input" name="notes" placeholder="Ex: Approvisionnement stock magasin" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: 'Enregistrer une Facture Fournisseur',
      body,
      footer: `<button type="button" class="btn btn-secondary" id="sinv-cancel">Annuler</button><button type="submit" form="sinv-form" class="btn btn-primary">Enregistrer la facture</button>`,
      onMount(modalEl) {
        const supSel = modalEl.querySelector('#sinv-sup');
        const dateEl = modalEl.querySelector('#sinv-date');
        const dueEl = modalEl.querySelector('#sinv-due');
        const htEl = modalEl.querySelector('#sinv-ht');
        const vatEl = modalEl.querySelector('#sinv-vat');
        const ttcEl = modalEl.querySelector('#sinv-ttc');

        function syncDue() {
          const term = Number(supSel.options[supSel.selectedIndex].dataset.term || 30);
          dueEl.value = F.addDaysISO(dateEl.value, term);
        }
        supSel.addEventListener('change', syncDue);
        dateEl.addEventListener('change', syncDue);
        htEl.addEventListener('input', () => { ttcEl.value = V.ttcFromHt(htEl.value, vatEl.value, dec); });
        ttcEl.addEventListener('input', () => { htEl.value = V.htFromTtc(ttcEl.value, vatEl.value, 2); });
        vatEl.addEventListener('change', () => { ttcEl.value = V.ttcFromHt(htEl.value, vatEl.value, dec); });

        modalEl.querySelector('#sinv-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#sinv-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          global.Gestock.App.confirmAction({
            title: 'Confirmer la facture fournisseur',
            message: `Enregistrer la facture ${fd.get('supplierRef')} d'un montant TTC de ${F.formatMoney(fd.get('totalTTC'))} (Échéance : ${F.formatDate(fd.get('dueDate'))}) ?`,
            confirmLabel: 'Confirmer',
            onConfirm: () => {
              try {
                const inv = Store.createSupplierInvoice(Object.fromEntries(fd.entries()));
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Facture fournisseur ${inv.number} enregistrée.`, 'success');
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

  function openSupplierPaymentModal(supplierId, invoiceId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const suppliers = state.suppliers || [];
    const initSupId = supplierId || (suppliers[0] && suppliers[0].id) || '';
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);

    function buildOpenOpts(sid, preInv) {
      const open = (state.supplierInvoices || []).filter(i => i.supplierId === sid && i.balanceDue > 0);
      if (open.length === 0) return '<option value="AUTO">Aucune facture ouverte (Avance fournisseur)</option>';
      return `<option value="AUTO" ${!preInv ? 'selected' : ''}>Imputation automatique FIFO (échéances les plus anciennes d'abord)</option>` +
        open.map(i => `<option value="${F.esc(i.id)}" data-due="${i.balanceDue}" ${preInv === i.id ? 'selected' : ''}>${F.esc(i.number)} (${F.esc(i.supplierRef || '—')}) — Reste : ${fmt(i.balanceDue)} · Éch. ${F.formatDate(i.dueDate)}</option>`).join('');
    }

    const preInvObj = invoiceId ? (state.supplierInvoices || []).find(i => i.id === invoiceId) : null;
    const initSum = initSupId ? Store.getSupplierSummary(initSupId) : { balanceDue: 0 };
    const defAmt = preInvObj ? preInvObj.balanceDue : initSum.balanceDue;

    const body = `
      <form id="spay-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Fournisseur *</label>
          <select class="select" name="supplierId" id="spay-sup" required>
            ${suppliers.map(s => `<option value="${F.esc(s.id)}" ${s.id === initSupId ? 'selected' : ''}>${F.esc(s.name)} — Solde dû : ${fmt(Store.getSupplierSummary(s.id).balanceDue)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group span-2">
          <label class="form-label">Imputation sur facture(s)</label>
          <select class="select" name="targetInvoice" id="spay-inv">${buildOpenOpts(initSupId, invoiceId)}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Montant réglé (${F.esc(state.settings.finance.currencySymbol)}) *</label>
          <input type="number" min="1" step="any" class="input num font-bold" name="amount" id="spay-amt" value="${defAmt || ''}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Date du règlement *</label>
          <input type="date" class="input" name="date" value="${F.todayISO()}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Mode de règlement</label>
          <select class="select" name="method">
            ${methods.map(m => `<option value="${F.esc(m.id)}">${F.esc(m.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Référence virement / chèque</label>
          <input type="text" class="input mono" name="reference" placeholder="Ex: VIR-88412 / CHQ-0019" />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Observation</label>
          <input type="text" class="input" name="notes" placeholder="Ex: Règlement facture échue" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: 'Enregistrer un Règlement Fournisseur',
      body,
      footer: `<button type="button" class="btn btn-secondary" id="spay-cancel">Annuler</button><button type="submit" form="spay-form" class="btn btn-success">Valider le règlement</button>`,
      onMount(modalEl) {
        const supSel = modalEl.querySelector('#spay-sup');
        const invSel = modalEl.querySelector('#spay-inv');
        const amtEl = modalEl.querySelector('#spay-amt');

        supSel.addEventListener('change', () => {
          invSel.innerHTML = buildOpenOpts(supSel.value, null);
          amtEl.value = Store.getSupplierSummary(supSel.value).balanceDue || '';
        });
        invSel.addEventListener('change', () => {
          const opt = invSel.options[invSel.selectedIndex];
          amtEl.value = (opt && opt.dataset.due) ? opt.dataset.due : (Store.getSupplierSummary(supSel.value).balanceDue || '');
        });
        modalEl.querySelector('#spay-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#spay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amt = Number(fd.get('amount'));
          const target = fd.get('targetInvoice');
          global.Gestock.App.confirmAction({
            title: 'Confirmer le règlement fournisseur',
            message: `Enregistrer un règlement fournisseur de ${fmt(amt)} ?`,
            confirmLabel: 'Confirmer le règlement',
            confirmClass: 'btn-success',
            onConfirm: () => {
              try {
                const pay = Store.recordSupplierPayment({
                  supplierId: fd.get('supplierId'),
                  amount: amt,
                  method: fd.get('method'),
                  reference: fd.get('reference'),
                  date: fd.get('date'),
                  notes: fd.get('notes'),
                  allocations: target && target !== 'AUTO' ? [{ invoiceId: target, amount: amt }] : null
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Règlement fournisseur ${pay.receiptNumber} enregistré.`, 'success');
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
   * MODALE RELANCE & SUIVI D'ÉCHÉANCE FACTURE FOURNISSEUR (Interne / WhatsApp / Email + Report d'échéance)
   */
  function openReminderModal(invoiceId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const inv = (state.supplierInvoices || []).find(i => i.id === invoiceId);
    if (!inv) return;

    const sup = (state.suppliers || []).find(s => s.id === inv.supplierId);
    const st = getSupplierInvStatus(inv);
    const fmt = (v) => F.formatMoney(v, state.settings);
    const comp = state.settings.company;

    const defaultMsg = `Bonjour ${inv.supplierName},\nConcernant la facture ${inv.supplierRef || inv.number} (échéance du ${F.formatDate(inv.dueDate)}) d'un reste à payer de ${fmt(inv.balanceDue)}, nous vous confirmons que le suivi du règlement est en cours auprès de notre comptabilité (${comp.name}).`;

    const body = `
      <form id="srem-form" class="stack-md">
        <div class="spec-grid">
          <div class="spec-item"><div class="spec-label">Facture</div><div class="spec-value mono">${F.esc(inv.number)} (${F.esc(inv.supplierRef || '—')})</div></div>
          <div class="spec-item"><div class="spec-label">Statut échéance</div><div class="spec-value"><span class="badge ${st.badge}">${F.esc(st.label)}</span></div></div>
          <div class="spec-item"><div class="spec-label">Fournisseur</div><div class="spec-value">${F.esc(inv.supplierName)}</div></div>
          <div class="spec-item"><div class="spec-label">Reste à payer</div><div class="spec-value money text-danger">${fmt(inv.balanceDue)}</div></div>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Canal de relance *</label>
            <select class="select" name="channel" id="srem-channel">
              <option value="Relance interne / Trésorerie">Relance interne / Trésorerie</option>
              <option value="WhatsApp Fournisseur">WhatsApp Fournisseur (${F.esc(sup && sup.phone ? sup.phone : 'N° à saisir')})</option>
              <option value="Email Fournisseur">Email Fournisseur (${F.esc(sup && sup.email ? sup.email : '—')})</option>
              <option value="Appel Téléphonique">Appel Téléphonique</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Nouvelle date d'échéance (si report convenu)</label>
            <input type="date" class="input" name="newDueDate" value="${F.esc(inv.dueDate)}" />
          </div>
          <div class="form-group span-2">
            <label class="form-label">Message / Compte-rendu de relance *</label>
            <textarea class="textarea" name="note" id="srem-note" style="min-height:110px;" required>${F.esc(defaultMsg)}</textarea>
          </div>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: `Relance Échéance — ${inv.number}`,
      body,
      footer: `<button type="button" class="btn btn-secondary" id="srem-cancel">Fermer</button><button type="submit" form="srem-form" class="btn btn-primary">Enregistrer la relance</button>`,
      onMount(modalEl) {
        modalEl.querySelector('#srem-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#srem-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const channel = fd.get('channel');
          const note = fd.get('note');
          const newDueDate = fd.get('newDueDate');

          Store.recordSupplierReminder({ invoiceId: inv.id, channel, note, newDueDate });

          if (channel === 'WhatsApp Fournisseur' && sup && sup.phone) {
            const digits = sup.phone.replace(/\D/g, '');
            if (digits.length >= 8) global.open(`https://wa.me/${digits}?text=${encodeURIComponent(note)}`, '_blank', 'noopener,noreferrer');
          } else if (channel === 'Email Fournisseur' && sup && sup.email) {
            global.open(`mailto:${encodeURIComponent(sup.email)}?subject=${encodeURIComponent('Suivi échéance facture ' + (inv.supplierRef || inv.number))}&body=${encodeURIComponent(note)}`, '_blank');
          }

          global.Gestock.App.closeModal();
          global.Gestock.App.toast(`Relance enregistrée sur ${inv.number}.`, 'success');
          global.Gestock.App.renderCurrentView();
        });
      }
    });
  }

  function printSupplierPaymentA4(pay, sup, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'AVIS DE RÈGLEMENT FOURNISSEUR',
          number: pay.receiptNumber,
          accentColor: '#059669',
          metaHtml: `Date : <strong>${F.formatDate(pay.date)}</strong>`
        })}
        <table class="print-table">
          <tbody>
            <tr><th>Bénéficiaire (Fournisseur)</th><td><strong>${F.esc(sup ? sup.name : pay.supplierName)}</strong></td></tr>
            <tr><th>Mode de règlement</th><td>${F.esc(pay.methodLabel)} ${pay.reference ? '· Réf : ' + F.esc(pay.reference) : ''}</td></tr>
            <tr><th>Montant réglé</th><td style="text-align:right;font-size:16px;font-weight:800;color:#059669;">${fmt(pay.amount)}</td></tr>
            <tr><th>Factures imputées</th><td>${(pay.allocations || []).map(a => `${F.esc(a.invoiceNumber)} (${fmt(a.amount)})`).join(', ') || 'Avance fournisseur'}</td></tr>
            <tr><th>Observation</th><td>${F.esc(pay.notes || '—')}</td></tr>
          </tbody>
        </table>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: pay.user, operationDateTime: pay.timestamp || pay.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function printSupplierLedgerA4(sup, ledger, summary, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'RELEVÉ DE COMPTE FOURNISSEUR (401)',
          metaHtml: `${F.esc(sup.name)} (${F.esc(sup.code)}) · Le ${F.formatDate(F.todayISO())}`
        })}
        <table class="print-table">
          <thead><tr><th>Date</th><th>Pièce</th><th>Libellé</th><th style="text-align:right;">Débit (Règlements)</th><th style="text-align:right;">Crédit (Factures)</th><th style="text-align:right;">Solde Dû</th></tr></thead>
          <tbody>
            ${ledger.map(l => `<tr><td>${F.formatDate(l.date)}</td><td>${F.esc(l.ref)}</td><td>${F.esc(l.label)}</td><td style="text-align:right;">${l.debit ? fmt(l.debit) : ''}</td><td style="text-align:right;">${l.credit ? fmt(l.credit) : ''}</td><td style="text-align:right;"><strong>${fmt(l.balance)}</strong></td></tr>`).join('')}
          </tbody>
          <tfoot><tr style="font-weight:700;background:#f1f5f9;"><td colspan="3">TOTAUX</td><td style="text-align:right;">${fmt(summary.totalPaid)}</td><td style="text-align:right;">${fmt(summary.totalInvoiced)}</td><td style="text-align:right;">${fmt(summary.balanceDue)}</td></tr></tfoot>
        </table>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function openEditSupplierPaymentModal(paymentId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const pay = (state.supplierPayments || []).find(p => p.id === paymentId);
    if (!pay) return;
    const fmt = (v) => F.formatMoney(v, state.settings);
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);
    const supInvoices = (state.supplierInvoices || [])
      .filter(i => i.supplierId === pay.supplierId)
      .sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const currentTargetInv = (pay.allocations && pay.allocations.length === 1) ? pay.allocations[0].invoiceId : 'AUTO_FIFO';

    global.Gestock.App.openModal({
      title: `Modifier le Règlement Fournisseur — ${pay.receiptNumber}`,
      body: `
        <form id="edit-spay-form" class="stack-md">
          <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;">
            <strong>Fournisseur :</strong> ${F.esc(pay.supplierName)} · <strong>Montant actuel :</strong> <span class="money font-bold">${fmt(pay.amount)}</span>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Date du règlement *</label>
              <input type="date" class="input" name="date" value="${F.esc(pay.date)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Montant réglé (${F.esc(state.settings.finance.currencySymbol)}) *</label>
              <input type="number" step="any" min="1" class="input num" name="amount" value="${pay.amount}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Mode de règlement *</label>
              <select class="select" name="method">
                ${methods.map(m => `<option value="${F.esc(m.id)}" ${pay.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Référence (Virement / Chèque / Reçu)</label>
              <input type="text" class="input mono" name="reference" value="${F.esc(pay.reference || '')}" />
            </div>
            <div class="form-group span-2">
              <label class="form-label">Imputation sur facture fournisseur</label>
              <select class="select" name="targetInvoiceId">
                <option value="AUTO_FIFO" ${currentTargetInv === 'AUTO_FIFO' ? 'selected' : ''}>Imputation automatique FIFO (échéances les plus proches d'abord)</option>
                ${supInvoices.map(i => `<option value="${F.esc(i.id)}" ${currentTargetInv === i.id ? 'selected' : ''}>${F.esc(i.number)} — Total ${fmt(i.totalTTC)} (Reste actuel : ${fmt(i.balanceDue)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group span-2">
              <label class="form-label">Notes / Motif de modification</label>
              <textarea class="textarea" name="notes">${F.esc(pay.notes || '')}</textarea>
            </div>
          </div>
        </form>
      `,
      footer: `
        <button type="button" class="btn btn-secondary" id="esp-cancel">Annuler</button>
        <button type="submit" form="edit-spay-form" class="btn btn-primary">Enregistrer la modification</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#esp-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#edit-spay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const nextAmt = Number(fd.get('amount') || 0);
          const methodObj = methods.find(m => m.id === fd.get('method'));
          global.Gestock.App.confirmAction({
            title: 'Confirmer la modification du règlement fournisseur',
            message: `Voulez-vous modifier le règlement ${pay.receiptNumber} (${pay.supplierName}) ? Les soldes des factures du compte 401 seront recalculés automatiquement.`,
            details: [
              { label: 'Ancien montant', value: fmt(pay.amount) },
              { label: 'Nouveau montant', value: fmt(nextAmt) },
              { label: 'Nouveau mode', value: methodObj ? methodObj.label : fd.get('method') },
              { label: 'Date', value: F.formatDate(fd.get('date')) }
            ],
            confirmLabel: 'Confirmer la modification',
            onConfirm: () => {
              try {
                Store.updateSupplierPayment(pay.id, {
                  date: fd.get('date'),
                  amount: nextAmt,
                  method: fd.get('method'),
                  reference: fd.get('reference'),
                  targetInvoiceId: fd.get('targetInvoiceId'),
                  notes: fd.get('notes')
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Règlement fournisseur ${pay.receiptNumber} modifié et soldes recalculés.`, 'success');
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
  global.Gestock.Modules.Suppliers = { render, openSupplierInvoiceModal, openSupplierPaymentModal, openEditSupplierPaymentModal, openReminderModal };
})(window);
