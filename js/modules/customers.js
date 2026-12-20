/**
 * GeStock Pro — Module Comptes Clients, Ventes à Crédit, Factures, Règlements & Grand-Livre
 */
(function (global) {
  'use strict';

  let mainTab = 'clients'; // 'clients' | 'phone_tracker' | 'invoices' | 'payments'
  let selectedCustomerId = null;
  let customerSubTab = 'invoices'; // 'invoices' | 'payments' | 'products' | 'expenses' | 'ledger'
  let custDateFrom = '';
  let custDateTo = '';
  let phoneDateFrom = '';
  let phoneDateTo = '';
  let phoneQuery = '';
  let searchQuery = '';
  let invoiceFilter = 'ALL'; // ALL | OPEN | OVERDUE | PAID

  function render(container) {
    if (selectedCustomerId) {
      renderCustomerDetail(container, selectedCustomerId);
      return;
    }

    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const clients = state.customers.filter(c => !c.isWalkIn);
    const aging = Store.getAgingReport();
    const overdueTotal = aging.buckets.d1_30.amount + aging.buckets.d31_60.amount + aging.buckets.d61_90.amount + aging.buckets.d90plus.amount;
    const totalCollected = state.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const debtorsCount = clients.filter(c => Store.getCustomerSummary(c.id).balanceDue > 0).length;

    const allPhoneClients = Store.getPhoneClientsDirectory({});
    const today = F.todayISO();

    let tabBody = '';

    if (mainTab === 'clients') {
      const q = searchQuery.toLowerCase();
      const filteredClients = clients.filter(c => {
        if (!q) return true;
        return `${c.name} ${c.code} ${c.phone} ${c.email} ${c.taxId}`.toLowerCase().includes(q);
      });

      tabBody = `
        <div class="stack-md">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="search-box" style="flex:1;max-width:380px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" class="input" id="cust-search" placeholder="Rechercher un client (nom, code, tél, NINEA)..." value="${F.esc(searchQuery)}" />
            </div>
            <div class="row">
              <button class="btn btn-success btn-sm" id="btn-quick-payment">+ Enregistrer un règlement</button>
              <button class="btn btn-primary" id="btn-new-customer">+ Nouveau Client</button>
            </div>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Client & Contact</th>
                    <th class="text-right">Plafond Crédit</th>
                    <th class="text-right">Total Facturé</th>
                    <th class="text-right">Total Réglé</th>
                    <th class="text-right">Solde Dû</th>
                    <th style="width:150px;">Utilisation Crédit</th>
                    <th>Statut</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredClients.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:32px;">Aucun client trouvé.</td></tr>' : filteredClients.map(c => {
                    const s = Store.getCustomerSummary(c.id);
                    const pct = s.creditUsagePct;
                    const barClass = pct >= 90 ? 'danger' : (pct >= 70 ? 'warning' : 'success');
                    const statusBadge = s.overdueCount > 0
                      ? `<span class="badge badge-danger">${s.overdueCount} échue(s)</span>`
                      : (s.balanceDue > 0 ? `<span class="badge badge-warning">${s.unpaidCount} en cours</span>` : '<span class="badge badge-success">Soldé</span>');

                    return `
                      <tr class="clickable" data-open-cust="${F.esc(c.id)}">
                        <td>
                          <div class="font-semibold">${F.esc(c.name)}</div>
                          <div class="text-muted" style="font-size:11.5px;"><span class="mono">${F.esc(c.code)}</span> ${c.phone ? '· ' + F.esc(c.phone) : ''} · Délai ${c.paymentTermDays}j</div>
                        </td>
                        <td class="text-right money">${fmt(c.creditLimit)}</td>
                        <td class="text-right money">${fmt(s.totalInvoiced)}</td>
                        <td class="text-right money text-success">${fmt(s.totalPaid)}</td>
                        <td class="text-right money font-bold ${s.balanceDue > 0 ? 'text-danger' : 'text-success'}">${fmt(s.balanceDue)}</td>
                        <td>
                          <div class="row-between" style="font-size:11px;margin-bottom:3px;">
                            <span class="text-muted">${pct}%</span>
                            <span class="text-muted">Dispo: ${fmt(s.availableCredit)}</span>
                          </div>
                          <div class="progress"><div class="progress-fill ${barClass}" style="width:${pct}%;"></div></div>
                        </td>
                        <td>${statusBadge}</td>
                        <td class="text-right" data-stop-prop="1">
                          <button class="btn btn-soft-primary btn-sm" data-open-cust-btn="${F.esc(c.id)}">Dossier</button>
                          ${Store.hasPermission('customers:whatsapp') ? `<button class="btn btn-sm" data-wa-cust="${F.esc(c.id)}" style="background:#dcfce7;color:#15803d;border:1px solid #86efac;" title="Envoyer la situation du compte par WhatsApp">WhatsApp</button>` : ''}
                          ${s.balanceDue > 0 && Store.hasPermission('customers:payment') ? `<button class="btn btn-success btn-sm" data-pay-cust="${F.esc(c.id)}">Régler</button>` : ''}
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
    } else if (mainTab === 'invoices') {
      const q = searchQuery.toLowerCase();
      const filteredInv = state.invoices.filter(inv => {
        const st = F.getInvoiceStatusInfo(inv);
        if (invoiceFilter === 'OPEN' && inv.balanceDue <= 0) return false;
        if (invoiceFilter === 'OVERDUE' && st.key !== 'overdue') return false;
        if (invoiceFilter === 'PAID' && inv.balanceDue > 0) return false;
        if (q) {
          return `${inv.number} ${inv.customerName}`.toLowerCase().includes(q);
        }
        return true;
      });

      tabBody = `
        <div class="stack-md">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="pill-bar">
              <button class="pill ${invoiceFilter === 'ALL' ? 'active' : ''}" data-ifilt="ALL">Toutes (${state.invoices.length})</button>
              <button class="pill ${invoiceFilter === 'OPEN' ? 'active' : ''}" data-ifilt="OPEN">Non soldées (${state.invoices.filter(i => i.balanceDue > 0).length})</button>
              <button class="pill ${invoiceFilter === 'OVERDUE' ? 'active' : ''}" data-ifilt="OVERDUE">Échues / En retard</button>
              <button class="pill ${invoiceFilter === 'PAID' ? 'active' : ''}" data-ifilt="PAID">Payées</button>
            </div>
            <div class="row">
              <div class="search-box" style="width:260px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="input" id="inv-search" placeholder="N° facture ou client..." value="${F.esc(searchQuery)}" />
              </div>
              <button class="btn btn-secondary btn-sm" id="btn-export-inv-csv">Exporter CSV</button>
            </div>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Facture</th>
                    <th>Client</th>
                    <th>Date</th>
                    <th>Échéance</th>
                    <th>Mode</th>
                    <th class="text-right">Total TTC</th>
                    <th class="text-right">Réglé</th>
                    <th class="text-right">Reste à payer</th>
                    <th>Statut</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredInv.length === 0 ? '<tr><td colspan="10" class="text-center text-muted" style="padding:32px;">Aucune facture trouvée.</td></tr>' : filteredInv.map(inv => {
                    const st = F.getInvoiceStatusInfo(inv);
                    return `
                      <tr class="clickable" data-view-inv="${F.esc(inv.id)}">
                        <td class="mono font-bold">${F.esc(inv.number)}</td>
                        <td class="font-semibold">${F.esc(inv.customerName)}</td>
                        <td>${F.formatDate(inv.date)}</td>
                        <td>${F.formatDate(inv.dueDate)}</td>
                        <td><span class="badge ${inv.saleType === 'credit' ? 'badge-purple' : 'badge-neutral'}">${inv.saleType === 'credit' ? 'Crédit' : 'Comptant'}</span></td>
                        <td class="text-right money font-semibold">${fmt(inv.totalTTC)}</td>
                        <td class="text-right money text-success">${fmt(inv.amountPaid)}</td>
                        <td class="text-right money font-bold ${inv.balanceDue > 0 ? 'text-danger' : 'text-muted'}">${fmt(inv.balanceDue)}</td>
                        <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                        <td class="text-right" data-stop-prop="1">
                          <button class="btn btn-ghost btn-sm" data-view-inv-btn="${F.esc(inv.id)}">Détail</button>
                          ${inv.balanceDue > 0 ? `<button class="btn btn-success btn-sm" data-pay-inv="${F.esc(inv.id)}">Régler</button>` : ''}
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
    } else if (mainTab === 'phone_tracker') {
      const phoneList = Store.getPhoneClientsDirectory({ dateFrom: phoneDateFrom, dateTo: phoneDateTo, query: phoneQuery });
      const activeInPeriod = (phoneDateFrom || phoneDateTo) ? phoneList.filter(p => p.visitsCount > 0) : phoneList;
      const totVisits = activeInPeriod.reduce((s, p) => s + p.visitsCount, 0);
      const totCA = activeInPeriod.reduce((s, p) => s + p.totalCA_TTC, 0);
      const totUnits = activeInPeriod.reduce((s, p) => s + p.totalUnits, 0);
      const walkInOnlyCount = activeInPeriod.filter(p => !p.isRegistered).length;

      tabBody = `
        <div class="stack-md">
          <div class="card card-body-tight">
            <div class="stack-sm">
              <div class="row-between" style="flex-wrap:wrap;gap:8px;">
                <div class="row-wrap" style="flex:1;min-width:240px;">
                  <div class="search-box" style="flex:1;min-width:210px;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" class="input" id="ph-search" placeholder="Rechercher par numéro de téléphone ou nom..." value="${F.esc(phoneQuery)}" />
                  </div>
                  <input type="date" class="input" id="ph-from" value="${F.esc(phoneDateFrom)}" title="Date début" style="width:auto;" />
                  <input type="date" class="input" id="ph-to" value="${F.esc(phoneDateTo)}" title="Date fin" style="width:auto;" />
                </div>
                <div class="row-wrap">
                  <button class="btn btn-secondary btn-sm" id="btn-ph-csv">CSV</button>
                  <button class="btn btn-soft-primary btn-sm" id="btn-ph-print">Imprimer A4</button>
                </div>
              </div>
              <div class="row-between" style="flex-wrap:wrap;gap:8px;">
                <div class="pill-bar">
                  <button type="button" class="pill ${!phoneDateFrom && !phoneDateTo ? 'active' : ''}" data-ph-p="all">Tout l'historique</button>
                  <button type="button" class="pill" data-ph-p="month">Ce mois</button>
                  <button type="button" class="pill" data-ph-p="30d">30 jours</button>
                  <button type="button" class="pill" data-ph-p="90d">Trimestre (90j)</button>
                </div>
                <div class="text-muted" style="font-size:12px;">
                  <strong>${activeInPeriod.length}</strong> client(s) (${walkInOnlyCount} de passage) · <strong>${totVisits}</strong> passage(s) · <strong>${totUnits}</strong> u. · CA : <strong class="money text-primary">${fmt(totCA)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Suivi des Clients par Numéro de Téléphone (${activeInPeriod.length})</div>
                <div class="text-muted" style="font-size:12px;">Inclut automatiquement les clients non enregistrés ayant laissé leur contact à la caisse et les clients enregistrés.</div>
              </div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Téléphone</th>
                    <th>Nom du Client &amp; Statut</th>
                    <th class="text-center">Passages</th>
                    <th class="text-center">Produits achetés</th>
                    <th class="text-right">Chiffre d'Affaires TTC</th>
                    <th class="text-right">Panier Moyen</th>
                    <th>Dernier passage</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${activeInPeriod.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:36px;">Aucun client trouvé pour ce numéro / cette période. Saisissez le contact client à la caisse pour alimenter ce suivi.</td></tr>' : activeInPeriod.map(p => `
                    <tr class="clickable" data-open-phone="${F.esc(p.phoneKey)}">
                      <td class="mono font-bold text-primary">${F.esc(p.displayPhone)}</td>
                      <td>
                        <div class="font-semibold">${F.esc(p.displayName)}</div>
                        <div>${p.isRegistered ? `<span class="badge badge-success" style="font-size:10px;padding:1px 6px;">Enregistré (${F.esc(p.registeredCode)})</span>` : '<span class="badge badge-info" style="font-size:10px;padding:1px 6px;">Client de passage</span>'}</div>
                      </td>
                      <td class="text-center">
                        <span class="badge badge-primary font-bold">${p.visitsCount}</span>
                        ${(phoneDateFrom || phoneDateTo) && p.totalVisitsAllTime !== p.visitsCount ? `<div class="text-muted" style="font-size:10.5px;">Total : ${p.totalVisitsAllTime}</div>` : ''}
                      </td>
                      <td class="text-center">
                        <div class="font-semibold">${p.distinctProductsCount} réf.</div>
                        <div class="text-muted" style="font-size:11px;">${p.totalUnits} unité(s)</div>
                      </td>
                      <td class="text-right money font-bold text-primary">${fmt(p.totalCA_TTC)}</td>
                      <td class="text-right money text-secondary">${fmt(p.avgBasket)}</td>
                      <td>${p.lastVisitDate ? F.formatDate(p.lastVisitDate) : '—'}</td>
                      <td class="text-right" data-stop-prop="1" style="white-space:nowrap;">
                        <button class="btn btn-soft-primary btn-sm" data-open-phone-btn="${F.esc(p.phoneKey)}">Produits &amp; CA</button>
                        ${!p.isRegistered ? `<button class="btn btn-secondary btn-sm" data-reg-phone-name="${F.esc(p.displayName)}" data-reg-phone-num="${F.esc(p.displayPhone)}">Enregistrer</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (mainTab === 'payments') {
      tabBody = `
        <div class="stack-md">
          <!-- Balance âgée détaillée -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">Balance Âgée Synthétique des Créances</div>
              <button class="btn btn-success btn-sm" id="btn-quick-payment-2">+ Enregistrer un règlement</button>
            </div>
            <div class="card-body">
              <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;">
                ${Object.values(aging.buckets).map((b, i) => `
                  <div class="spec-item" style="text-align:center;">
                    <div class="spec-label">${F.esc(b.label)}</div>
                    <div class="spec-value money ${i > 0 && b.amount > 0 ? 'text-danger' : 'text-primary'}" style="font-size:15px;">${fmt(b.amount)}</div>
                    <div class="text-muted" style="font-size:11px;">${b.count} facture(s)</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Journal Complet des Règlements Encaissés</div>
              <button class="btn btn-secondary btn-sm" id="btn-export-pay-csv">Exporter CSV</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Reçu</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Mode de règlement</th>
                    <th>Référence</th>
                    <th>Factures imputées</th>
                    <th class="text-right">Montant encaissé</th>
                    <th class="text-right">Reçu</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.payments.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:32px;">Aucun règlement enregistré.</td></tr>' : state.payments.map(p => `
                    <tr>
                      <td class="mono font-bold">${F.esc(p.receiptNumber)}</td>
                      <td>${F.formatDate(p.date)}</td>
                      <td class="font-semibold">${F.esc(p.customerName)}</td>
                      <td><span class="badge badge-neutral">${F.esc(p.methodLabel)}</span></td>
                      <td class="mono text-muted">${F.esc(p.reference || '—')}</td>
                      <td class="mono" style="font-size:12px;">${(p.allocations || []).map(a => `${F.esc(a.invoiceNumber)} (${fmt(a.amount)})`).join(', ') || '—'}</td>
                      <td class="text-right money font-bold text-success">${fmt(p.amount)}</td>
                      <td class="text-right" style="white-space:nowrap;">
                        ${Store.hasPermission('customers:payment') ? `<button class="btn btn-secondary btn-sm" data-edit-pay="${F.esc(p.id)}">Modifier</button>` : ''}
                        <button class="btn btn-soft-primary btn-sm" data-print-pay="${F.esc(p.id)}">Imprimer</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <!-- KPIs Crédit -->
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Créances Clients</div>
            <div class="kpi-value money text-primary">${fmt(aging.totalReceivables)}</div>
            <div class="kpi-sub">${debtorsCount} compte(s) débiteur(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Créances Échues (En retard)</div>
            <div class="kpi-value money ${overdueTotal > 0 ? 'text-danger' : 'text-success'}">${fmt(overdueTotal)}</div>
            <div class="kpi-sub">${overdueTotal > 0 ? 'Relance client recommandée' : 'Aucune échéance dépassée'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Règlements Encaissés</div>
            <div class="kpi-value money text-success">${fmt(totalCollected)}</div>
            <div class="kpi-sub">${state.payments.length} règlement(s) enregistré(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Clients Enregistrés</div>
            <div class="kpi-value">${clients.length}</div>
            <div class="kpi-sub">Suivi plafond & échéances actif</div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${mainTab === 'clients' ? 'active' : ''}" data-ctab="clients">Comptes Clients (${clients.length})</button>
          <button class="tab-btn ${mainTab === 'phone_tracker' ? 'active' : ''}" data-ctab="phone_tracker">Suivi par Téléphone (${allPhoneClients.length})</button>
          <button class="tab-btn ${mainTab === 'invoices' ? 'active' : ''}" data-ctab="invoices">Factures Détaillées (${state.invoices.length})</button>
          <button class="tab-btn ${mainTab === 'payments' ? 'active' : ''}" data-ctab="payments">Règlements & Balance Âgée (${state.payments.length})</button>
        </div>

        <div>${tabBody}</div>
      </div>
    `;

    // Bindings
    container.querySelectorAll('[data-ctab]').forEach(b => b.addEventListener('click', () => { mainTab = b.dataset.ctab; searchQuery = ''; render(container); }));
    container.querySelectorAll('[data-ifilt]').forEach(b => b.addEventListener('click', () => { invoiceFilter = b.dataset.ifilt; render(container); }));

    const cs = container.querySelector('#cust-search');
    global.Gestock.App.bindLiveTableSearch(cs, container, (v) => { searchQuery = v; });
    const is = container.querySelector('#inv-search');
    global.Gestock.App.bindLiveTableSearch(is, container, (v) => { searchQuery = v; });

    // Bindings onglet Suivi par Téléphone
    const phSearch = container.querySelector('#ph-search');
    if (phSearch) global.Gestock.App.bindLiveTableSearch(phSearch, container, (v) => { phoneQuery = v; });
    const phFrom = container.querySelector('#ph-from');
    if (phFrom) phFrom.addEventListener('change', (e) => { phoneDateFrom = e.target.value; render(container); });
    const phTo = container.querySelector('#ph-to');
    if (phTo) phTo.addEventListener('change', (e) => { phoneDateTo = e.target.value; render(container); });
    container.querySelectorAll('[data-ph-p]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.phP;
        if (p === 'month') { phoneDateFrom = today.slice(0, 8) + '01'; phoneDateTo = today; }
        else if (p === '30d') { phoneDateFrom = F.addDaysISO(today, -30); phoneDateTo = today; }
        else if (p === '90d') { phoneDateFrom = F.addDaysISO(today, -90); phoneDateTo = today; }
        else { phoneDateFrom = ''; phoneDateTo = ''; }
        render(container);
      });
    });
    container.querySelectorAll('[data-open-phone], [data-open-phone-btn]').forEach(el => {
      el.addEventListener('click', () => openPhoneClientModal(el.dataset.openPhone || el.dataset.openPhoneBtn, phoneDateFrom, phoneDateTo));
    });
    container.querySelectorAll('[data-reg-phone-num]').forEach(btn => {
      btn.addEventListener('click', () => openCustomerForm(null, { name: btn.dataset.regPhoneName, phone: btn.dataset.regPhoneNum }));
    });
    const phCsv = container.querySelector('#btn-ph-csv');
    if (phCsv) phCsv.addEventListener('click', () => {
      const list = Store.getPhoneClientsDirectory({ dateFrom: phoneDateFrom, dateTo: phoneDateTo, query: phoneQuery });
      global.Gestock.CsvExport.downloadCSV(
        `suivi-clients-telephone-${F.todayISO()}.csv`,
        ['Telephone', 'Nom', 'Statut', 'PassagesPeriode', 'PassagesTotal', 'ProduitsDistincts', 'UnitesAchetees', 'CA_TTC', 'PanierMoyen', 'DernierPassage'],
        list.map(p => [p.displayPhone, p.displayName, p.isRegistered ? 'Enregistre' : 'Passage', p.visitsCount, p.totalVisitsAllTime, p.distinctProductsCount, p.totalUnits, p.totalCA_TTC, p.avgBasket, p.lastVisitDate])
      );
      global.Gestock.App.toast('Suivi clients par téléphone exporté en CSV.', 'success');
    });
    const phPrint = container.querySelector('#btn-ph-print');
    if (phPrint) phPrint.addEventListener('click', () => {
      const list = Store.getPhoneClientsDirectory({ dateFrom: phoneDateFrom, dateTo: phoneDateTo, query: phoneQuery });
      const activeList = (phoneDateFrom || phoneDateTo) ? list.filter(x => x.visitsCount > 0) : list;
      const totVisits = activeList.reduce((s, x) => s + x.visitsCount, 0);
      const totCA = activeList.reduce((s, x) => s + x.totalCA_TTC, 0);
      const pLbl = (phoneDateFrom || phoneDateTo)
        ? `Période : ${phoneDateFrom ? F.formatDate(phoneDateFrom) : 'Début'} au ${phoneDateTo ? F.formatDate(phoneDateTo) : F.formatDate(today)}`
        : 'Période : Tout l\'historique';
      const html = `
        <div class="print-doc">
          ${global.Gestock.Print.renderCompanyHeader(state.settings, {
            title: 'SUIVI FRÉQUENTATION & CA CLIENTS PAR TÉLÉPHONE',
            metaHtml: `${F.esc(pLbl)}<br/><strong>${activeList.length}</strong> client(s) · <strong>${totVisits}</strong> passage(s) · CA : <strong>${fmt(totCA)}</strong>`
          })}
          <table class="print-table">
            <thead><tr><th>Téléphone</th><th>Nom</th><th>Statut</th><th style="text-align:center;">Passages</th><th style="text-align:center;">Produits</th><th style="text-align:right;">CA TTC</th><th style="text-align:right;">Panier Moyen</th><th>Dernier passage</th></tr></thead>
            <tbody>
              ${activeList.length === 0 ? '<tr><td colspan="8" style="text-align:center;color:#64748b;">Aucune donnée.</td></tr>' : activeList.map(p => `
                <tr>
                  <td style="font-family:monospace;font-weight:700;">${F.esc(p.displayPhone)}</td>
                  <td><strong>${F.esc(p.displayName)}</strong></td>
                  <td>${p.isRegistered ? 'Enregistré' : 'Passage'}</td>
                  <td style="text-align:center;font-weight:700;">${p.visitsCount}</td>
                  <td style="text-align:center;">${p.distinctProductsCount} réf. (${p.totalUnits} u.)</td>
                  <td style="text-align:right;font-weight:700;">${fmt(p.totalCA_TTC)}</td>
                  <td style="text-align:right;">${fmt(p.avgBasket)}</td>
                  <td>${p.lastVisitDate ? F.formatDate(p.lastVisitDate) : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr style="background:#f1f5f9;font-weight:800;"><td colspan="3">TOTAUX</td><td style="text-align:center;">${totVisits}</td><td></td><td style="text-align:right;">${fmt(totCA)}</td><td colspan="2"></td></tr>
            </tfoot>
          </table>
          ${global.Gestock.Print.renderPrintFooter({ operatorName: Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings: state.settings })}
        </div>
      `;
      global.Gestock.Print.triggerPrint(html);
    });

    const newCustBtn = container.querySelector('#btn-new-customer');
    if (newCustBtn) newCustBtn.addEventListener('click', () => openCustomerForm(null));

    const qp1 = container.querySelector('#btn-quick-payment');
    if (qp1) qp1.addEventListener('click', () => openPaymentModal(null, null));
    const qp2 = container.querySelector('#btn-quick-payment-2');
    if (qp2) qp2.addEventListener('click', () => openPaymentModal(null, null));

    container.querySelectorAll('[data-open-cust], [data-open-cust-btn]').forEach(el => {
      el.addEventListener('click', () => {
        selectedCustomerId = el.dataset.openCust || el.dataset.openCustBtn;
        customerSubTab = 'invoices';
        render(container);
      });
    });

    container.querySelectorAll('[data-pay-cust]').forEach(btn => {
      btn.addEventListener('click', () => openPaymentModal(btn.dataset.payCust, null));
    });
    container.querySelectorAll('[data-wa-cust]').forEach(btn => {
      btn.addEventListener('click', () => openWhatsAppStatementModal(btn.dataset.waCust));
    });

    container.querySelectorAll('[data-view-inv], [data-view-inv-btn]').forEach(el => {
      el.addEventListener('click', () => openInvoiceDetailModal(el.dataset.viewInv || el.dataset.viewInvBtn));
    });

    container.querySelectorAll('[data-pay-inv]').forEach(btn => {
      btn.addEventListener('click', () => {
        const inv = state.invoices.find(i => i.id === btn.dataset.payInv);
        if (inv) openPaymentModal(inv.customerId, inv.id);
      });
    });

    container.querySelectorAll('[data-edit-pay]').forEach(btn => {
      btn.addEventListener('click', () => openEditPaymentModal(btn.dataset.editPay));
    });

    container.querySelectorAll('[data-print-pay]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pay = state.payments.find(p => p.id === btn.dataset.printPay);
        const cust = pay && state.customers.find(c => c.id === pay.customerId);
        if (pay) global.Gestock.Print.printPaymentReceipt(pay, cust, state.settings);
      });
    });

    const expInv = container.querySelector('#btn-export-inv-csv');
    if (expInv) expInv.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `factures-clients-${F.todayISO()}.csv`,
        ['Numero', 'Date', 'Echeance', 'Client', 'Type', 'TotalHT', 'TVA', 'TotalTTC', 'MontantRegle', 'ResteAPayer', 'Statut'],
        state.invoices.map(i => [i.number, i.date, i.dueDate, i.customerName, i.saleType, i.totalHT, i.totalVAT, i.totalTTC, i.amountPaid, i.balanceDue, F.getInvoiceStatusInfo(i).label])
      );
      global.Gestock.App.toast('Factures exportées en CSV.', 'success');
    });

    const expPay = container.querySelector('#btn-export-pay-csv');
    if (expPay) expPay.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `reglements-clients-${F.todayISO()}.csv`,
        ['Recu', 'Date', 'Client', 'Mode', 'Reference', 'Montant', 'FacturesImputees'],
        state.payments.map(p => [p.receiptNumber, p.date, p.customerName, p.methodLabel, p.reference, p.amount, (p.allocations || []).map(a => a.invoiceNumber).join(' / ')])
      );
      global.Gestock.App.toast('Journal des règlements exporté en CSV.', 'success');
    });
  }

  /**
   * DOSSIER CLIENT ULTRA-DÉTAILLÉ (Factures, Règlements modifiables, Produits achetés, Dépenses client, Balance âgée & Grand-Livre par période)
   */
  function renderCustomerDetail(container, customerId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const s = Store.getCustomerSummary(customerId);
    if (!s.customer) {
      selectedCustomerId = null;
      render(container);
      return;
    }

    const c = s.customer;
    const fullLedger = Store.getCustomerLedger(customerId);
    const fmt = (v) => F.formatMoney(v, state.settings);
    const today = F.todayISO();
    const canEditPay = Store.hasPermission('customers:payment') || Store.hasPermission('customers:edit');

    const inCustPeriod = (dateStr) => {
      if (!dateStr) return true;
      const d = String(dateStr).slice(0, 10);
      if (custDateFrom && d < custDateFrom) return false;
      if (custDateTo && d > custDateTo) return false;
      return true;
    };

    const periodInvoices = s.invoices.filter(i => inCustPeriod(i.date));
    const periodPayments = s.payments.filter(p => inCustPeriod(p.date));
    const clientExpensesAll = (state.expenses || []).filter(e => e.customerId === customerId).sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const clientExpenses = clientExpensesAll.filter(e => inCustPeriod(e.date));
    const totalClientExpenses = clientExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const creditNotes = (state.creditNotes || []).filter(cn => cn.customerId === customerId && inCustPeriod(cn.date));
    const totalCreditNotes = creditNotes.reduce((sum, cn) => sum + Number(cn.totalTTC || 0), 0);

    // Report antérieur et grand-livre sur période
    const priorLedger = custDateFrom ? fullLedger.filter(e => e.date < custDateFrom) : [];
    const openingBalance = priorLedger.length > 0 ? priorLedger[priorLedger.length - 1].balance : 0;
    const ledger = fullLedger.filter(e => inCustPeriod(e.date));
    const periodDebit = ledger.reduce((sum, e) => sum + Number(e.debit || 0), 0);
    const periodCredit = ledger.reduce((sum, e) => sum + Number(e.credit || 0), 0);
    const closingBalance = ledger.length > 0 ? ledger[ledger.length - 1].balance : openingBalance;

    // Ventilation des règlements par mode de paiement
    const byMethod = {};
    periodPayments.forEach(p => {
      const k = p.methodLabel || 'Autres';
      byMethod[k] = (byMethod[k] || 0) + Number(p.amount || 0);
    });

    // Balance âgée individuelle du client
    const custAging = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
    s.invoices.forEach(inv => {
      const due = Math.max(0, Number(inv.balanceDue || 0));
      if (due <= 0) return;
      if (!inv.dueDate || inv.dueDate >= today) custAging.current += due;
      else {
        const late = F.daysBetween(inv.dueDate, today);
        if (late <= 30) custAging.d1_30 += due;
        else if (late <= 60) custAging.d31_60 += due;
        else if (late <= 90) custAging.d61_90 += due;
        else custAging.d90plus += due;
      }
    });

    // Produits achetés par ce client sur la période
    const boughtMap = {};
    periodInvoices.forEach(inv => {
      (inv.items || []).forEach(it => {
        if (!boughtMap[it.productId]) {
          boughtMap[it.productId] = {
            productId: it.productId,
            sku: it.sku,
            name: it.name,
            unit: it.unit || 'PCE',
            invCount: 0,
            totalQty: 0,
            totalTTC: 0,
            lastDate: inv.date
          };
        }
        boughtMap[it.productId].invCount += 1;
        boughtMap[it.productId].totalQty += Number(it.qty || 0);
        boughtMap[it.productId].totalTTC += Number(it.totalTTC || 0);
        if (inv.date > boughtMap[it.productId].lastDate) boughtMap[it.productId].lastDate = inv.date;
      });
    });
    const boughtList = Object.values(boughtMap).sort((a, b) => b.totalTTC - a.totalTTC);

    const periodInvoicedTTC = periodInvoices.reduce((sum, i) => sum + Number(i.totalTTC || 0), 0);
    const periodPaidTotal = periodPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const cashInvCount = periodInvoices.filter(i => i.saleType === 'cash').length;
    const creditInvCount = periodInvoices.filter(i => i.saleType === 'credit').length;
    const recoveryPct = s.totalInvoiced > 0 ? Math.round((s.totalPaid / s.totalInvoiced) * 100) : 100;

    let subBody = '';
    if (customerSubTab === 'invoices') {
      subBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Factures &amp; Ventes du Client (${periodInvoices.length})</div>
            <span class="text-muted" style="font-size:12px;">Cliquez sur une ligne pour consulter le détail des articles et modifier les règlements imputés.</span>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Facture</th>
                  <th>Date / Éch.</th>
                  <th>Articles achetés</th>
                  <th>Mode</th>
                  <th class="text-right">Total TTC</th>
                  <th class="text-right">Réglé</th>
                  <th class="text-right">Reste dû</th>
                  <th>Statut</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${periodInvoices.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucune facture sur cette période.</td></tr>' : periodInvoices.map(inv => {
                  const st = F.getInvoiceStatusInfo(inv);
                  const previewItems = (inv.items || []).slice(0, 2).map(it => `${it.qty}× ${it.name}`).join(', ') + ((inv.items || []).length > 2 ? ` (+${inv.items.length - 2})` : '');
                  return `
                    <tr class="clickable" data-d-inv="${F.esc(inv.id)}">
                      <td class="mono font-bold">${F.esc(inv.number)}</td>
                      <td>
                        <div>${F.formatDate(inv.date)}</div>
                        <div class="text-muted" style="font-size:11px;">Éch. ${F.formatDate(inv.dueDate)}</div>
                      </td>
                      <td style="max-width:240px;">
                        <div class="truncate" style="font-size:12px;" title="${F.esc(previewItems)}">${F.esc(previewItems || '—')}</div>
                        <div class="text-muted" style="font-size:11px;">${(inv.items || []).reduce((sum, x) => sum + Number(x.qty || 0), 0)} u. · Op. ${F.esc(inv.user || '—')}</div>
                      </td>
                      <td><span class="badge ${inv.saleType === 'credit' ? 'badge-purple' : 'badge-neutral'}">${inv.saleType === 'credit' ? 'Crédit' : 'Comptant'}</span></td>
                      <td class="text-right money font-semibold">${fmt(inv.totalTTC)}</td>
                      <td class="text-right money text-success">${fmt(inv.amountPaid)}</td>
                      <td class="text-right money font-bold ${inv.balanceDue > 0 ? 'text-danger' : 'text-muted'}">${fmt(inv.balanceDue)}</td>
                      <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                      <td class="text-right" data-stop-prop="1" style="white-space:nowrap;">
                        <button class="btn btn-ghost btn-sm" data-d-inv-bl="${F.esc(inv.id)}" title="Imprimer Bon de Livraison A4">BL</button>
                        <button class="btn btn-ghost btn-sm" data-d-inv-print="${F.esc(inv.id)}">A4</button>
                        ${inv.balanceDue > 0 ? `<button class="btn btn-success btn-sm" data-d-inv-pay="${F.esc(inv.id)}">Régler</button>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (customerSubTab === 'payments') {
      subBody = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Détail Complet des Règlements Client (${periodPayments.length})</div>
              <div class="text-muted" style="font-size:12px;">Total encaissé sur la période : <strong class="money text-success">${fmt(periodPaidTotal)}</strong>${Object.keys(byMethod).length ? ' · ' + Object.entries(byMethod).map(([k, v]) => `${k}: ${fmt(v)}`).join(' · ') : ''}</div>
            </div>
            ${canEditPay ? '<button class="btn btn-success btn-sm" id="btn-pay-sub">+ Nouveau règlement</button>' : ''}
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Reçu</th>
                  <th>Date</th>
                  <th>Mode &amp; Réf.</th>
                  <th>Factures imputées</th>
                  <th>Opérateur / Notes</th>
                  <th class="text-right">Montant</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${periodPayments.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">Aucun règlement enregistré sur cette période.</td></tr>' : periodPayments.map(p => `
                  <tr>
                    <td class="mono font-bold">${F.esc(p.receiptNumber)}</td>
                    <td>${F.formatDate(p.date)}</td>
                    <td>
                      <span class="badge badge-neutral">${F.esc(p.methodLabel)}</span>
                      ${p.reference ? `<div class="mono text-muted" style="font-size:11px;margin-top:2px;">${F.esc(p.reference)}</div>` : ''}
                    </td>
                    <td class="mono" style="font-size:11.5px;">${(p.allocations || []).map(a => `${F.esc(a.invoiceNumber)} (${fmt(a.amount)})`).join('<br>') || 'Acompte libre'}</td>
                    <td>
                      <div style="font-size:12px;">${F.esc(p.user || '—')}</div>
                      ${p.notes ? `<div class="text-muted" style="font-size:11px;">${F.esc(p.notes)}</div>` : ''}
                      ${p.updatedAt ? `<div class="text-primary" style="font-size:10.5px;">Modifié par ${F.esc(p.updatedBy || '—')} le ${F.formatDate(p.updatedAt.slice(0, 10))}</div>` : ''}
                    </td>
                    <td class="text-right money font-bold text-success">${fmt(p.amount)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${canEditPay ? `<button class="btn btn-secondary btn-sm" data-d-pay-edit="${F.esc(p.id)}">Modifier</button>` : ''}
                      <button class="btn btn-soft-primary btn-sm" data-d-pay-print="${F.esc(p.id)}">Reçu</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (customerSubTab === 'products') {
      subBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Historique Détaillé des Produits Achetés par ${F.esc(c.name)} (${boughtList.length} réf.)</div>
            <strong class="money text-primary">Total achats TTC : ${fmt(boughtList.reduce((sum, x) => sum + x.totalTTC, 0))}</strong>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Désignation Produit</th>
                  <th class="text-center">Nb Achats</th>
                  <th class="text-right">Quantité Totale</th>
                  <th class="text-right">PU Moyen TTC</th>
                  <th class="text-right">Total TTC</th>
                  <th>Dernier Achat</th>
                </tr>
              </thead>
              <tbody>
                ${boughtList.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">Aucun article acheté sur cette période.</td></tr>' : boughtList.map(b => `
                  <tr>
                    <td class="mono">${F.esc(b.sku)}</td>
                    <td class="font-semibold">${F.esc(b.name)}</td>
                    <td class="text-center"><span class="badge badge-neutral">${b.invCount}</span></td>
                    <td class="text-right num font-bold">${b.totalQty} ${F.esc(b.unit)}</td>
                    <td class="text-right money">${fmt(b.totalQty > 0 ? Math.round(b.totalTTC / b.totalQty) : 0)}</td>
                    <td class="text-right money font-bold text-primary">${fmt(b.totalTTC)}</td>
                    <td>${F.formatDate(b.lastDate)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (customerSubTab === 'expenses') {
      const expByCat = {};
      clientExpenses.forEach(e => {
        const k = `${e.type === 'purchase' ? 'Achat' : (e.type === 'client' ? 'Client' : 'Générale')} · ${e.category}`;
        expByCat[k] = (expByCat[k] || 0) + Number(e.amount || 0);
      });
      subBody = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Dépenses &amp; Charges liées à ${F.esc(c.name)} (${clientExpenses.length})</div>
              <div class="text-muted" style="font-size:12px;">Total sur période : <strong class="money text-danger">${fmt(totalClientExpenses)}</strong>${Object.keys(expByCat).length ? ' · ' + Object.entries(expByCat).map(([k, v]) => `${k}: ${fmt(v)}`).join(' · ') : ''}</div>
            </div>
            ${Store.hasPermission('expenses:create') ? '<button class="btn btn-primary btn-sm" id="btn-cust-new-exp">+ Dépense pour ce client</button>' : ''}
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Pièce</th>
                  <th>Date</th>
                  <th>Nature</th>
                  <th>Catégorie</th>
                  <th>Libellé</th>
                  <th>Mode</th>
                  <th class="text-right">Montant</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${clientExpenses.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:28px;">Aucune dépense liée à ce client sur la période.</td></tr>' : clientExpenses.map(e => `
                  <tr>
                    <td class="mono font-bold">${F.esc(e.number)}</td>
                    <td>${F.formatDate(e.date)}</td>
                    <td><span class="badge ${e.type === 'purchase' ? 'badge-warning' : (e.type === 'client' ? 'badge-purple' : 'badge-info')}">${e.type === 'purchase' ? 'Liée Achat' : (e.type === 'client' ? 'Liée Client' : 'Générale')}</span></td>
                    <td>${F.esc(e.category)}</td>
                    <td class="font-semibold">${F.esc(e.label)}</td>
                    <td><span class="badge badge-neutral">${F.esc(e.methodLabel || 'Espèces')}</span></td>
                    <td class="text-right money font-bold text-danger">${fmt(e.amount)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${Store.hasPermission('expenses:edit') ? `<button class="btn btn-secondary btn-sm" data-d-exp-edit="${F.esc(e.id)}">Modifier</button>` : ''}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (customerSubTab === 'ledger') {
      subBody = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Relevé de Compte Client — Grand-Livre Chronologique (Compte 411)</div>
              <div class="text-muted" style="font-size:12px;">Détail intégral des facturations (Débit), règlements et avoirs (Crédit) avec solde progressif${custDateFrom ? ' (Solde antérieur : ' + fmt(openingBalance) + ')' : ''}.</div>
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-export-ledger-csv">Exporter CSV</button>
              <button class="btn btn-primary btn-sm" id="btn-print-statement">Imprimer Relevé A4</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Pièce</th>
                  <th>Libellé</th>
                  <th class="text-right">Débit (Factures)</th>
                  <th class="text-right">Crédit (Règlements / Avoirs)</th>
                  <th class="text-right">Solde Progressif</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${custDateFrom ? `
                  <tr style="background:var(--bg-subtle);font-style:italic;">
                    <td>${F.formatDate(custDateFrom)}</td>
                    <td class="mono font-semibold">REPORT</td>
                    <td>Solde antérieur avant le ${F.formatDate(custDateFrom)}</td>
                    <td></td>
                    <td></td>
                    <td class="text-right money font-bold ${openingBalance > 0 ? 'text-danger' : 'text-success'}">${fmt(openingBalance)}</td>
                    <td></td>
                  </tr>
                ` : ''}
                ${ledger.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">Aucune écriture sur cette période.</td></tr>' : ledger.map(line => `
                  <tr>
                    <td>${F.formatDate(line.date)}</td>
                    <td class="mono font-semibold">${F.esc(line.ref)}</td>
                    <td>${F.esc(line.label)}</td>
                    <td class="text-right money">${line.debit ? fmt(line.debit) : ''}</td>
                    <td class="text-right money text-success">${line.credit ? fmt(line.credit) : ''}</td>
                    <td class="text-right money font-bold ${line.balance > 0 ? 'text-danger' : 'text-success'}">${fmt(line.balance)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      ${line.type === 'payment' && canEditPay ? `<button class="btn btn-secondary btn-sm" data-d-pay-edit="${F.esc(line.id)}">Modifier</button>` : ''}
                      ${line.type === 'invoice' ? `<button class="btn btn-ghost btn-sm" data-d-inv-open="${F.esc(line.id)}">Détail</button>` : ''}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
              ${ledger.length > 0 ? `
                <tfoot>
                  <tr style="background:var(--bg-subtle);font-weight:700;">
                    <td colspan="3">${(custDateFrom || custDateTo) ? 'TOTAUX DE LA PÉRIODE' : 'TOTAUX DU COMPTE'}</td>
                    <td class="text-right money">${fmt(periodDebit)}</td>
                    <td class="text-right money text-success">${fmt(periodCredit)}</td>
                    <td class="text-right money ${closingBalance > 0 ? 'text-danger' : 'text-success'}">${fmt(closingBalance)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <button class="btn btn-secondary btn-sm" id="btn-back-clients">← Retour aux comptes clients</button>
          <div class="row" style="flex-wrap:wrap;">
            ${Store.hasPermission('customers:edit') ? '<button class="btn btn-secondary btn-sm" id="btn-edit-this-cust">Modifier fiche client</button>' : ''}
            ${Store.hasPermission('customers:whatsapp') ? '<button class="btn btn-sm" id="btn-wa-this-cust" style="background:#16a34a;color:#fff;">WhatsApp Situation</button>' : ''}
            <button class="btn btn-soft-primary btn-sm" id="btn-print-stmt-top">Imprimer Relevé A4</button>
            ${canEditPay ? '<button class="btn btn-success" id="btn-pay-this-cust">+ Encaisser un règlement</button>' : ''}
          </div>
        </div>

        <!-- En-tête fiche client + Plafond -->
        <div class="card card-body">
          <div class="row-between" style="flex-wrap:wrap;gap:16px;">
            <div>
              <div class="row" style="gap:10px;flex-wrap:wrap;">
                <h2 style="font-size:19px;font-weight:800;">${F.esc(c.name)}</h2>
                <span class="badge badge-neutral mono">${F.esc(c.code)}</span>
                <span class="badge badge-info">Délai : ${c.paymentTermDays}j</span>
                ${s.balanceDue <= 0 ? '<span class="badge badge-success">Compte soldé</span>' : (s.overdueCount > 0 ? `<span class="badge badge-danger">${s.overdueCount} échue(s)</span>` : '<span class="badge badge-warning">Encours actif</span>')}
              </div>
              <div class="text-secondary" style="font-size:12.5px;margin-top:4px;">
                ${c.taxId ? F.esc(c.taxId) + ' · ' : ''}${c.phone ? 'Tél: ' + F.esc(c.phone) + ' · ' : ''}${c.email ? F.esc(c.email) + ' · ' : ''}${F.esc(c.address || '')}
              </div>
              ${c.notes ? `<div class="text-muted" style="font-size:12px;margin-top:4px;">Note : ${F.esc(c.notes)}</div>` : ''}
            </div>
            <div style="min-width:260px;">
              <div class="row-between" style="font-size:12px;margin-bottom:4px;">
                <span class="text-muted">Plafond autorisé : <strong>${fmt(c.creditLimit)}</strong></span>
                <span class="font-semibold">${s.creditUsagePct}% utilisé</span>
              </div>
              <div class="progress" style="height:9px;"><div class="progress-fill ${s.creditUsagePct >= 90 ? 'danger' : (s.creditUsagePct >= 70 ? 'warning' : 'success')}" style="width:${s.creditUsagePct}%;"></div></div>
              <div class="row-between" style="font-size:11.5px;margin-top:4px;">
                <span class="text-muted">Crédit disponible : <strong class="text-success">${fmt(s.availableCredit)}</strong></span>
                <span class="text-muted">Recouvrement : <strong>${recoveryPct}%</strong></span>
              </div>
            </div>
          </div>

          <!-- Balance âgée individuelle du client -->
          ${s.balanceDue > 0 ? `
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:grid;grid-template-columns:repeat(5,1fr);gap:8px;">
              <div class="spec-item" style="padding:6px 8px;text-align:center;"><div class="spec-label">Non échues</div><div class="spec-value money text-primary" style="font-size:12.5px;">${fmt(custAging.current)}</div></div>
              <div class="spec-item" style="padding:6px 8px;text-align:center;"><div class="spec-label">1 – 30j</div><div class="spec-value money ${custAging.d1_30 > 0 ? 'text-warning' : ''}" style="font-size:12.5px;">${fmt(custAging.d1_30)}</div></div>
              <div class="spec-item" style="padding:6px 8px;text-align:center;"><div class="spec-label">31 – 60j</div><div class="spec-value money ${custAging.d31_60 > 0 ? 'text-danger' : ''}" style="font-size:12.5px;">${fmt(custAging.d31_60)}</div></div>
              <div class="spec-item" style="padding:6px 8px;text-align:center;"><div class="spec-label">61 – 90j</div><div class="spec-value money ${custAging.d61_90 > 0 ? 'text-danger' : ''}" style="font-size:12.5px;">${fmt(custAging.d61_90)}</div></div>
              <div class="spec-item" style="padding:6px 8px;text-align:center;"><div class="spec-label">+ 90j</div><div class="spec-value money ${custAging.d90plus > 0 ? 'text-danger' : ''}" style="font-size:12.5px;">${fmt(custAging.d90plus)}</div></div>
            </div>
          ` : ''}
        </div>

        <!-- Filtre période détaillé du compte client -->
        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:8px;">
            <div class="row-wrap" style="gap:8px;align-items:center;">
              <span class="font-semibold" style="font-size:12.5px;">Période d'analyse :</span>
              <input type="date" class="input" id="cd-from" value="${F.esc(custDateFrom)}" style="width:auto;padding:5px 8px;" />
              <span class="text-muted">au</span>
              <input type="date" class="input" id="cd-to" value="${F.esc(custDateTo)}" style="width:auto;padding:5px 8px;" />
            </div>
            <div class="pill-bar">
              <button type="button" class="pill ${!custDateFrom && !custDateTo ? 'active' : ''}" data-cd-p="all">Tout</button>
              <button type="button" class="pill" data-cd-p="month">Ce mois</button>
              <button type="button" class="pill" data-cd-p="30d">30 jours</button>
              <button type="button" class="pill" data-cd-p="90d">Trimestre</button>
            </div>
          </div>
        </div>

        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Facturé TTC ${(custDateFrom || custDateTo) ? '(Période)' : '(Global)'}</div>
            <div class="kpi-value money">${fmt(periodInvoicedTTC)}</div>
            <div class="kpi-sub">${periodInvoices.length} fact. (${cashInvCount} compt. · ${creditInvCount} crédit)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Réglé ${(custDateFrom || custDateTo) ? '(Période)' : '(Global)'}</div>
            <div class="kpi-value money text-success">${fmt(periodPaidTotal)}</div>
            <div class="kpi-sub">${periodPayments.length} règlement(s)${totalCreditNotes > 0 ? ' · Avoirs : ' + fmt(totalCreditNotes) : ''}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Solde Dû Actuel</div>
            <div class="kpi-value money ${s.balanceDue > 0 ? 'text-danger' : 'text-success'}">${fmt(s.balanceDue)}</div>
            <div class="kpi-sub">${s.unpaidCount} facture(s) ouverte(s) · Échu : ${fmt(s.overdueAmount)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Dépenses liées au Client</div>
            <div class="kpi-value money ${totalClientExpenses > 0 ? 'text-warning' : 'text-muted'}">${fmt(totalClientExpenses)}</div>
            <div class="kpi-sub">${clientExpenses.length} charge(s) affectée(s)</div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${customerSubTab === 'invoices' ? 'active' : ''}" data-csub="invoices">Factures (${periodInvoices.length})</button>
          <button class="tab-btn ${customerSubTab === 'payments' ? 'active' : ''}" data-csub="payments">Règlements (${periodPayments.length})</button>
          <button class="tab-btn ${customerSubTab === 'products' ? 'active' : ''}" data-csub="products">Produits Achetés (${boughtList.length})</button>
          <button class="tab-btn ${customerSubTab === 'expenses' ? 'active' : ''}" data-csub="expenses">Dépenses Client (${clientExpenses.length})</button>
          <button class="tab-btn ${customerSubTab === 'ledger' ? 'active' : ''}" data-csub="ledger">Relevé / Grand-Livre (${ledger.length})</button>
        </div>

        <div>${subBody}</div>
      </div>
    `;

    const periodInfo = (custDateFrom || custDateTo) ? {
      dateFrom: custDateFrom,
      dateTo: custDateTo,
      openingBalance,
      periodDebit,
      periodCredit,
      closingBalance
    } : null;

    container.querySelector('#btn-back-clients').addEventListener('click', () => { selectedCustomerId = null; custDateFrom = ''; custDateTo = ''; render(container); });
    const editBtnTop = container.querySelector('#btn-edit-this-cust');
    if (editBtnTop) editBtnTop.addEventListener('click', () => openCustomerForm(c.id));
    const waBtnTop = container.querySelector('#btn-wa-this-cust');
    if (waBtnTop) waBtnTop.addEventListener('click', () => openWhatsAppStatementModal(c.id));
    const payBtnTop = container.querySelector('#btn-pay-this-cust');
    if (payBtnTop) payBtnTop.addEventListener('click', () => openPaymentModal(c.id, null));
    const payBtnSub = container.querySelector('#btn-pay-sub');
    if (payBtnSub) payBtnSub.addEventListener('click', () => openPaymentModal(c.id, null));
    container.querySelector('#btn-print-stmt-top').addEventListener('click', () => global.Gestock.Print.printCustomerStatement(c, ledger, s, state.settings, periodInfo));

    container.querySelector('#cd-from').addEventListener('change', (e) => { custDateFrom = e.target.value; render(container); });
    container.querySelector('#cd-to').addEventListener('change', (e) => { custDateTo = e.target.value; render(container); });
    container.querySelectorAll('[data-cd-p]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.cdP;
        if (p === 'month') { custDateFrom = today.slice(0, 8) + '01'; custDateTo = today; }
        else if (p === '30d') { custDateFrom = F.addDaysISO(today, -30); custDateTo = today; }
        else if (p === '90d') { custDateFrom = F.addDaysISO(today, -90); custDateTo = today; }
        else { custDateFrom = ''; custDateTo = ''; }
        render(container);
      });
    });

    container.querySelectorAll('[data-csub]').forEach(b => b.addEventListener('click', () => { customerSubTab = b.dataset.csub; render(container); }));
    container.querySelectorAll('[data-d-inv]').forEach(tr => tr.addEventListener('click', () => openInvoiceDetailModal(tr.dataset.dInv)));
    container.querySelectorAll('[data-d-inv-open]').forEach(btn => btn.addEventListener('click', () => openInvoiceDetailModal(btn.dataset.dInvOpen)));
    container.querySelectorAll('[data-d-inv-print]').forEach(btn => btn.addEventListener('click', () => {
      const inv = s.invoices.find(i => i.id === btn.dataset.dInvPrint);
      if (inv) global.Gestock.Print.printInvoiceA4(inv, c, state.settings);
    }));
    container.querySelectorAll('[data-d-inv-bl]').forEach(btn => btn.addEventListener('click', () => {
      const inv = s.invoices.find(i => i.id === btn.dataset.dInvBl);
      if (inv) global.Gestock.Print.printDeliveryNoteA4(inv, c, state.settings);
    }));
    container.querySelectorAll('[data-d-inv-pay]').forEach(btn => btn.addEventListener('click', () => openPaymentModal(c.id, btn.dataset.dInvPay)));
    container.querySelectorAll('[data-d-pay-edit]').forEach(btn => btn.addEventListener('click', () => openEditPaymentModal(btn.dataset.dPayEdit)));
    container.querySelectorAll('[data-d-pay-print]').forEach(btn => btn.addEventListener('click', () => {
      const pay = s.payments.find(p => p.id === btn.dataset.dPayPrint);
      if (pay) global.Gestock.Print.printPaymentReceipt(pay, c, state.settings);
    }));

    const newExpBtn = container.querySelector('#btn-cust-new-exp');
    if (newExpBtn) newExpBtn.addEventListener('click', () => {
      if (global.Gestock.Modules.Expenses && global.Gestock.Modules.Expenses.openExpenseModal) {
        global.Gestock.Modules.Expenses.openExpenseModal(null, { type: 'client', customerId: c.id });
      }
    });
    container.querySelectorAll('[data-d-exp-edit]').forEach(btn => btn.addEventListener('click', () => {
      const exp = (Store.getState().expenses || []).find(x => x.id === btn.dataset.dExpEdit);
      if (exp && global.Gestock.Modules.Expenses) global.Gestock.Modules.Expenses.openExpenseModal(exp);
    }));

    const ps = container.querySelector('#btn-print-statement');
    if (ps) ps.addEventListener('click', () => global.Gestock.Print.printCustomerStatement(c, ledger, s, state.settings, periodInfo));
    const elcsv = container.querySelector('#btn-export-ledger-csv');
    if (elcsv) elcsv.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `releve-compte-${c.code}-${F.todayISO()}.csv`,
        ['Date', 'Piece', 'Libelle', 'Debit', 'Credit', 'SoldeProgressif'],
        ledger.map(l => [l.date, l.ref, l.label, l.debit, l.credit, l.balance])
      );
      global.Gestock.App.toast('Relevé de compte exporté en CSV.', 'success');
    });
  }

  /**
   * MODALE DÉTAIL D'UNE FACTURE + HISTORIQUE DE SES RÈGLEMENTS
   */
  function openInvoiceDetailModal(invoiceId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const inv = state.invoices.find(i => i.id === invoiceId);
    if (!inv) return;

    const customer = state.customers.find(c => c.id === inv.customerId);
    const st = F.getInvoiceStatusInfo(inv);
    const fmt = (v) => F.formatMoney(v, state.settings);
    const linkedPayments = state.payments.filter(p => (p.allocations || []).some(a => a.invoiceId === inv.id));

    const body = `
      <div class="stack-md">
        <div class="grid-4">
          <div class="spec-item"><div class="spec-label">Client</div><div class="spec-value">${F.esc(inv.customerName)}</div></div>
          <div class="spec-item"><div class="spec-label">Date / Échéance</div><div class="spec-value">${F.formatDate(inv.date)} → ${F.formatDate(inv.dueDate)}</div></div>
          <div class="spec-item"><div class="spec-label">Statut</div><div class="spec-value"><span class="badge ${st.badge}">${F.esc(st.label)}</span></div></div>
          <div class="spec-item"><div class="spec-label">Reste à payer</div><div class="spec-value money ${inv.balanceDue > 0 ? 'text-danger' : 'text-success'}">${fmt(inv.balanceDue)}</div></div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Lignes de la Facture</div></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Produit</th><th class="text-right">Qté</th><th class="text-right">P.U. HT</th><th class="text-right">Rem.</th><th class="text-right">TVA</th><th class="text-right">Total TTC</th></tr></thead>
              <tbody>
                ${inv.items.map(it => `
                  <tr>
                    <td><strong>${F.esc(it.name)}</strong> <span class="mono text-muted" style="font-size:11px;">(${F.esc(it.sku)})</span></td>
                    <td class="text-right num">${it.qty}</td>
                    <td class="text-right money">${fmt(it.unitPriceHT)}</td>
                    <td class="text-right">${it.discountPct ? it.discountPct + '%' : '—'}</td>
                    <td class="text-right">${it.vatRate}%</td>
                    <td class="text-right money font-semibold">${fmt(it.totalTTC)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div style="padding:12px 16px;background:var(--bg-subtle);border-top:1px solid var(--border);display:flex;justify-content:flex-end;gap:24px;font-size:13px;">
            <span>HT : <strong class="money">${fmt(inv.totalHT)}</strong></span>
            <span>TVA : <strong class="money">${fmt(inv.totalVAT)}</strong></span>
            <span>TTC : <strong class="money text-primary" style="font-size:15px;">${fmt(inv.totalTTC)}</strong></span>
            <span>Réglé : <strong class="money text-success">${fmt(inv.amountPaid)}</strong></span>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Règlements imputés sur cette facture (${linkedPayments.length})</div></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Reçu</th><th>Date</th><th>Mode</th><th>Réf.</th><th class="text-right">Montant imputé</th><th class="text-right">Actions</th></tr></thead>
              <tbody>
                ${linkedPayments.length === 0 ? '<tr><td colspan="6" class="text-center text-muted">Aucun règlement encore imputé sur cette facture.</td></tr>' : linkedPayments.map(p => {
                  const alloc = p.allocations.find(a => a.invoiceId === inv.id);
                  const canEditPay = Store.hasPermission('customers:payment') || Store.hasPermission('customers:edit');
                  return `
                    <tr>
                      <td class="mono font-semibold">${F.esc(p.receiptNumber)}</td>
                      <td>${F.formatDate(p.date)}</td>
                      <td>${F.esc(p.methodLabel)}</td>
                      <td class="mono text-muted">${F.esc(p.reference || '—')}</td>
                      <td class="text-right money font-bold text-success">${fmt(alloc ? alloc.amount : p.amount)}</td>
                      <td class="text-right" style="white-space:nowrap;">
                        ${canEditPay ? `<button type="button" class="btn btn-secondary btn-sm" data-invd-edit-pay="${F.esc(p.id)}">Modifier</button>` : ''}
                        <button type="button" class="btn btn-soft-primary btn-sm" data-invd-print-pay="${F.esc(p.id)}">Reçu</button>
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

    global.Gestock.App.openModal({
      title: `Détail Facture — ${inv.number}`,
      size: 'modal-lg',
      body,
      footer: `
        <button class="btn btn-secondary" id="invd-close">Fermer</button>
        <button class="btn btn-soft-danger" id="invd-credit-note">Émettre un Avoir</button>
        <button class="btn btn-secondary" id="invd-ticket">Ticket 80mm</button>
        <button class="btn btn-secondary" id="invd-bl">Bon Livraison A4</button>
        <button class="btn btn-soft-primary" id="invd-a4">Facture A4</button>
        ${inv.balanceDue > 0 ? '<button class="btn btn-success" id="invd-pay">Enregistrer un règlement</button>' : ''}
      `,
      onMount(modalEl) {
        modalEl.querySelector('#invd-close').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#invd-credit-note').addEventListener('click', () => {
          global.Gestock.App.closeModal();
          global.Gestock.Modules.Returns.openCreditNoteModal(inv.id);
        });
        modalEl.querySelector('#invd-ticket').addEventListener('click', () => global.Gestock.Print.printTicket80mm(inv, state.settings));
        modalEl.querySelector('#invd-bl').addEventListener('click', () => global.Gestock.Print.printDeliveryNoteA4(inv, customer, state.settings));
        modalEl.querySelector('#invd-a4').addEventListener('click', () => global.Gestock.Print.printInvoiceA4(inv, customer, state.settings));
        const payBtn = modalEl.querySelector('#invd-pay');
        if (payBtn) payBtn.addEventListener('click', () => openPaymentModal(inv.customerId, inv.id));
        modalEl.querySelectorAll('[data-invd-edit-pay]').forEach(btn => {
          btn.addEventListener('click', () => openEditPaymentModal(btn.dataset.invdEditPay));
        });
        modalEl.querySelectorAll('[data-invd-print-pay]').forEach(btn => {
          btn.addEventListener('click', () => {
            const p = state.payments.find(x => x.id === btn.dataset.invdPrintPay);
            if (p) global.Gestock.Print.printPaymentReceipt(p, customer, state.settings);
          });
        });
      }
    });
  }

  /**
   * MODALE ENREGISTREMENT DE RÈGLEMENT CLIENT (Imputation ciblée ou FIFO)
   */
  function openPaymentModal(customerId, invoiceId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const clients = state.customers.filter(c => !c.isWalkIn);
    const initialCustId = customerId || (clients[0] && clients[0].id) || '';
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);

    function buildOpenInvoicesOptions(cid, preInvId) {
      const open = state.invoices.filter(i => i.customerId === cid && i.balanceDue > 0);
      if (open.length === 0) return '<option value="AUTO">Aucune facture ouverte (Acompte libre)</option>';
      return `
        <option value="AUTO" ${!preInvId ? 'selected' : ''}>Imputation automatique FIFO (plus anciennes factures d'abord)</option>
        ${open.map(i => `<option value="${F.esc(i.id)}" data-due="${i.balanceDue}" ${preInvId === i.id ? 'selected' : ''}>${F.esc(i.number)} — Reste dû : ${fmt(i.balanceDue)} (Éch. ${F.formatDate(i.dueDate)})</option>`).join('')}
      `;
    }

    const preInv = invoiceId ? state.invoices.find(i => i.id === invoiceId) : null;
    const initSummary = initialCustId ? Store.getCustomerSummary(initialCustId) : { balanceDue: 0 };
    const defaultAmt = preInv ? preInv.balanceDue : initSummary.balanceDue;

    const body = `
      <form id="payment-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Client *</label>
          <select class="select" name="customerId" id="pay-cust-sel" required>
            ${clients.map(c => {
              const s = Store.getCustomerSummary(c.id);
              return `<option value="${F.esc(c.id)}" ${c.id === initialCustId ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)}) — Solde dû : ${fmt(s.balanceDue)}</option>`;
            }).join('')}
          </select>
        </div>

        <div class="form-group span-2">
          <label class="form-label">Imputation sur facture(s)</label>
          <select class="select" name="targetInvoice" id="pay-inv-sel">
            ${buildOpenInvoicesOptions(initialCustId, invoiceId)}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Montant encaissé (${F.esc(state.settings.finance.currencySymbol)}) *</label>
          <input type="number" min="1" step="any" class="input num font-bold" name="amount" id="pay-amount" value="${defaultAmt || ''}" required />
          <div class="form-hint">Règlement partiel ou total autorisé.</div>
        </div>

        <div class="form-group">
          <label class="form-label">Date du règlement *</label>
          <input type="date" class="input" name="date" value="${F.todayISO()}" required />
        </div>

        <div class="form-group">
          <label class="form-label">Mode de règlement *</label>
          <select class="select" name="method">
            ${methods.map(m => `<option value="${F.esc(m.id)}">${F.esc(m.label)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Référence pièce / Transaction</label>
          <input type="text" class="input mono" name="reference" placeholder="Ex: WV-99402, CHQ-104, VIR..." />
        </div>

        <div class="form-group span-2">
          <label class="form-label">Observation / Notes</label>
          <input type="text" class="input" name="notes" placeholder="Ex: Règlement partiel convenu avec la comptabilité" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: 'Enregistrer un Règlement Client',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="pay-cancel">Annuler</button>
        <button type="submit" form="payment-form" class="btn btn-success">Valider l'encaissement</button>
      `,
      onMount(modalEl) {
        const custSel = modalEl.querySelector('#pay-cust-sel');
        const invSel = modalEl.querySelector('#pay-inv-sel');
        const amtInp = modalEl.querySelector('#pay-amount');

        custSel.addEventListener('change', () => {
          const cid = custSel.value;
          invSel.innerHTML = buildOpenInvoicesOptions(cid, null);
          const s = Store.getCustomerSummary(cid);
          amtInp.value = s.balanceDue || '';
        });

        invSel.addEventListener('change', () => {
          const opt = invSel.options[invSel.selectedIndex];
          if (opt && opt.dataset.due) {
            amtInp.value = opt.dataset.due;
          } else {
            const s = Store.getCustomerSummary(custSel.value);
            amtInp.value = s.balanceDue || '';
          }
        });

        modalEl.querySelector('#pay-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#payment-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const targetInv = fd.get('targetInvoice');
          const amt = Number(fd.get('amount'));
          const custObj = state.customers.find(c => c.id === fd.get('customerId'));

          global.Gestock.App.confirmAction({
            title: 'Confirmer l\'encaissement du règlement',
            message: `Enregistrer un règlement de ${fmt(amt)} pour ${custObj ? custObj.name : 'ce client'} ?`,
            details: [
              { label: 'Client', value: custObj ? custObj.name : '—' },
              { label: 'Montant encaissé', value: fmt(amt) }
            ],
            confirmLabel: 'Confirmer l\'encaissement',
            confirmClass: 'btn-success',
            onConfirm: () => {
              try {
                const payment = Store.recordPayment({
                  customerId: fd.get('customerId'),
                  amount: amt,
                  method: fd.get('method'),
                  reference: fd.get('reference'),
                  date: fd.get('date'),
                  notes: fd.get('notes'),
                  allocations: targetInv && targetInv !== 'AUTO' ? [{ invoiceId: targetInv, amount: amt }] : null
                });

                const cust = Store.getState().customers.find(c => c.id === payment.customerId);
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Règlement ${payment.receiptNumber} enregistré (${fmt(payment.amount)}).`, 'success');
                global.Gestock.App.renderCurrentView();

                // Proposer impression reçu
                global.Gestock.App.openModal({
                  title: `Reçu enregistré — ${payment.receiptNumber}`,
                  size: 'modal-sm',
                  body: `
                    <div class="stack-sm text-center">
                      <div class="text-muted">Montant encaissé de <strong>${F.esc(payment.customerName)}</strong></div>
                      <div style="font-size:24px;font-weight:800;" class="money text-success">${fmt(payment.amount)}</div>
                      <div class="text-muted" style="font-size:12.5px;">Imputé sur : ${(payment.allocations || []).map(a => a.invoiceNumber).join(', ') || 'Compte client'}</div>
                    </div>
                  `,
                  footer: `
                    <button class="btn btn-secondary" id="rcpt-close">Fermer</button>
                    <button class="btn btn-primary" id="rcpt-print">Imprimer le Reçu</button>
                  `,
                  onMount(m2) {
                    m2.querySelector('#rcpt-close').addEventListener('click', () => global.Gestock.App.closeModal());
                    m2.querySelector('#rcpt-print').addEventListener('click', () => global.Gestock.Print.printPaymentReceipt(payment, cust, Store.getState().settings));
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

  function openCustomerForm(customerId, preset = null) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const c = customerId ? state.customers.find(x => x.id === customerId) : null;
    const preName = c ? c.name : ((preset && preset.name) || '');
    const prePhone = c ? c.phone : ((preset && preset.phone) || '');

    const body = `
      <form id="cust-form" class="form-grid">
        <div class="form-group span-2">
          <label class="form-label">Raison sociale / Nom complet *</label>
          <input type="text" class="input" name="name" value="${F.esc(preName)}" required placeholder="Ex: Établissements Diallo & Frères" />
        </div>
        <div class="form-group">
          <label class="form-label">Type de compte</label>
          <select class="select" name="type">
            <option value="entreprise" ${!c || c.type === 'entreprise' ? 'selected' : ''}>Entreprise / Professionnel</option>
            <option value="particulier" ${c && c.type === 'particulier' ? 'selected' : ''}>Particulier</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Identifiant Fiscal (NINEA / IFU / NIF)</label>
          <input type="text" class="input mono" name="taxId" value="${F.esc(c ? c.taxId : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Téléphone</label>
          <input type="text" class="input" name="phone" value="${F.esc(prePhone)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" class="input" name="email" value="${F.esc(c ? c.email : '')}" />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Adresse</label>
          <input type="text" class="input" name="address" value="${F.esc(c ? c.address : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Plafond de crédit autorisé (${F.esc(state.settings.finance.currencySymbol)})</label>
          <input type="number" min="0" class="input num" name="creditLimit" value="${c ? c.creditLimit : state.settings.pos.defaultCreditLimit}" />
        </div>
        <div class="form-group">
          <label class="form-label">Délai de paiement (jours)</label>
          <input type="number" min="0" class="input num" name="paymentTermDays" value="${c ? c.paymentTermDays : state.settings.pos.defaultPaymentTermDays}" />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Notes internes</label>
          <textarea class="textarea" name="notes">${F.esc(c ? c.notes : '')}</textarea>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: c ? `Modifier le client — ${c.name}` : 'Nouveau Compte Client',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="cf-cancel">Annuler</button>
        <button type="submit" form="cust-form" class="btn btn-primary">${c ? 'Enregistrer' : 'Créer le client'}</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#cf-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#cust-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = Object.fromEntries(fd.entries());
          if (c) payload.id = c.id;
          Store.saveCustomer(payload);
          global.Gestock.App.closeModal();
          global.Gestock.App.toast(c ? 'Fiche client mise à jour.' : 'Nouveau client créé.', 'success');
          global.Gestock.App.renderCurrentView();
        });
      }
    });
  }

  /**
   * MODALE ENVOI WHATSAPP — SITUATION DU COMPTE CLIENT SUR UNE PÉRIODE
   */
  function openWhatsAppStatementModal(customerId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const s = Store.getCustomerSummary(customerId);
    if (!s.customer) return;

    const c = s.customer;
    const ledger = Store.getCustomerLedger(customerId);
    const fmt = (v) => F.formatMoney(v, state.settings);
    const today = F.todayISO();

    let dateFrom = F.addDaysISO(today, -30);
    let dateTo = today;
    let phoneValue = c.phone || '';

    function buildWhatsAppText(fromISO, toISO) {
      const comp = state.settings.company;
      const priorEntries = ledger.filter(e => fromISO && e.date < fromISO);
      const openingBal = priorEntries.length > 0 ? priorEntries[priorEntries.length - 1].balance : 0;

      const periodEntries = ledger.filter(e => {
        if (fromISO && e.date < fromISO) return false;
        if (toISO && e.date > toISO) return false;
        return true;
      });

      const periodDebit = periodEntries.reduce((sum, e) => sum + Number(e.debit || 0), 0);
      const periodCredit = periodEntries.reduce((sum, e) => sum + Number(e.credit || 0), 0);
      const closingBal = periodEntries.length > 0 ? periodEntries[periodEntries.length - 1].balance : openingBal;

      const openInvoices = s.invoices.filter(i => i.balanceDue > 0);
      const periodTxt = (fromISO || toISO)
        ? `du ${fromISO ? F.formatDate(fromISO) : 'début'} au ${toISO ? F.formatDate(toISO) : F.formatDate(today)}`
        : 'depuis l\'ouverture du compte';

      const lines = [
        `*${comp.name}*`,
        `Situation de Compte Client (${periodTxt})`,
        `--------------------------------`,
        `Bonjour *${c.name}* (${c.code}),`,
        `Voici le récapitulatif de votre compte :`,
        ``,
        `• Solde antérieur : ${fmt(openingBal)}`,
        `• Total facturé sur la période : ${fmt(periodDebit)}`,
        `• Total réglé / avoirs sur la période : ${fmt(periodCredit)}`,
        `• *Solde dû à fin de période : ${fmt(closingBal)}*`,
        `• *Solde dû global actuel : ${fmt(s.balanceDue)}*`
      ];

      if (s.overdueAmount > 0) {
        lines.push(`• Dont montant échu / en retard : *${fmt(s.overdueAmount)}*`);
      }

      if (openInvoices.length > 0) {
        lines.push(``);
        lines.push(`*Détail des factures ouvertes :*`);
        openInvoices.slice(0, 8).forEach(inv => {
          const st = F.getInvoiceStatusInfo(inv);
          lines.push(`- ${inv.number} (${F.formatDate(inv.date)}) | Éch. ${F.formatDate(inv.dueDate)} | Reste : *${fmt(inv.balanceDue)}* (${st.label})`);
        });
      }

      lines.push(``);
      lines.push(`Merci pour votre confiance et votre aimable règlement.`);
      lines.push(`${comp.name}${comp.phone ? ' · Tél : ' + comp.phone : ''}`);
      return lines.join('\n');
    }

    function openModalUI() {
      const msgText = buildWhatsAppText(dateFrom, dateTo);
      const body = `
        <div class="stack-md">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Numéro WhatsApp (indicatif international) *</label>
              <input type="text" class="input mono" id="wa-phone" value="${F.esc(phoneValue)}" placeholder="Ex: +221775421890" />
            </div>
            <div class="form-group">
              <label class="form-label">Date début période</label>
              <input type="date" class="input" id="wa-from" value="${F.esc(dateFrom)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Date fin période</label>
              <input type="date" class="input" id="wa-to" value="${F.esc(dateTo)}" />
            </div>
          </div>

          <div class="pill-bar">
            <button type="button" class="pill" data-wa-p="month">Ce mois</button>
            <button type="button" class="pill" data-wa-p="30d">30 derniers jours</button>
            <button type="button" class="pill" data-wa-p="90d">Trimestre (90j)</button>
            <button type="button" class="pill" data-wa-p="all">Tout l'historique</button>
          </div>

          <div class="form-group">
            <label class="form-label">Aperçu du message WhatsApp (modifiable avant envoi)</label>
            <textarea class="textarea" id="wa-message" style="min-height:240px;font-size:12.5px;line-height:1.5;">${F.esc(msgText)}</textarea>
          </div>
        </div>
      `;

      global.Gestock.App.openModal({
        title: `Envoyer Situation Compte via WhatsApp — ${c.name}`,
        size: 'modal-lg',
        body,
        footer: `
          <button type="button" class="btn btn-secondary" id="wa-close">Fermer</button>
          <button type="button" class="btn btn-soft-primary" id="wa-copy">Copier le message</button>
          <button type="button" class="btn" id="wa-send" style="background:#16a34a;color:#fff;">Ouvrir dans WhatsApp →</button>
        `,
        onMount(modalEl) {
          const phoneInp = modalEl.querySelector('#wa-phone');
          const fromInp = modalEl.querySelector('#wa-from');
          const toInp = modalEl.querySelector('#wa-to');
          const msgArea = modalEl.querySelector('#wa-message');

          function refreshMsg() {
            dateFrom = fromInp.value;
            dateTo = toInp.value;
            msgArea.value = buildWhatsAppText(dateFrom, dateTo);
          }

          phoneInp.addEventListener('input', (e) => { phoneValue = e.target.value; });
          fromInp.addEventListener('change', refreshMsg);
          toInp.addEventListener('change', refreshMsg);

          modalEl.querySelectorAll('[data-wa-p]').forEach(btn => {
            btn.addEventListener('click', () => {
              const p = btn.dataset.waP;
              if (p === 'month') { fromInp.value = today.slice(0, 8) + '01'; toInp.value = today; }
              else if (p === '30d') { fromInp.value = F.addDaysISO(today, -30); toInp.value = today; }
              else if (p === '90d') { fromInp.value = F.addDaysISO(today, -90); toInp.value = today; }
              else { fromInp.value = ''; toInp.value = ''; }
              refreshMsg();
            });
          });

          modalEl.querySelector('#wa-close').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#wa-copy').addEventListener('click', () => {
            if (navigator.clipboard) {
              navigator.clipboard.writeText(msgArea.value).then(() => global.Gestock.App.toast('Message copié dans le presse-papiers.', 'success'));
            } else {
              msgArea.select();
              document.execCommand('copy');
              global.Gestock.App.toast('Message copié.', 'success');
            }
          });

          modalEl.querySelector('#wa-send').addEventListener('click', () => {
            const digits = String(phoneInp.value || '').replace(/\D/g, '');
            if (digits.length < 8) {
              global.Gestock.App.toast('Veuillez renseigner un numéro WhatsApp valide avec indicatif pays (ex: +221...).', 'error');
              phoneInp.focus();
              return;
            }
            const url = `https://wa.me/${digits}?text=${encodeURIComponent(msgArea.value)}`;
            Store.logAudit('WHATSAPP_STATEMENT', `Envoi situation compte WhatsApp à ${c.name} (${digits}) période ${dateFrom || 'début'} → ${dateTo || today}`);
            global.open(url, '_blank', 'noopener,noreferrer');
            global.Gestock.App.toast('WhatsApp ouvert avec la situation du compte prête à envoyer.', 'success');
          });
        }
      });
    }

    openModalUI();
  }

  function openEditPaymentModal(paymentId) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const pay = (state.payments || []).find(p => p.id === paymentId);
    if (!pay) return;
    const fmt = (v) => F.formatMoney(v, state.settings);
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);
    const custInvoices = state.invoices
      .filter(i => i.customerId === pay.customerId)
      .sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const currentTargetInv = (pay.allocations && pay.allocations.length === 1) ? pay.allocations[0].invoiceId : 'AUTO_FIFO';

    global.Gestock.App.openModal({
      title: `Modifier le Règlement Client — ${pay.receiptNumber}`,
      body: `
        <form id="edit-pay-form" class="stack-md">
          <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;">
            <strong>Client :</strong> ${F.esc(pay.customerName)} · <strong>Montant actuel :</strong> <span class="money font-bold">${fmt(pay.amount)}</span>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Date du règlement *</label>
              <input type="date" class="input" name="date" value="${F.esc(pay.date)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Montant encaissé (${F.esc(state.settings.finance.currencySymbol)}) *</label>
              <input type="number" step="any" min="1" class="input num" name="amount" value="${pay.amount}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Mode de règlement *</label>
              <select class="select" name="method">
                ${methods.map(m => `<option value="${F.esc(m.id)}" ${pay.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Référence (Chèque / Virement / Mobile Money)</label>
              <input type="text" class="input mono" name="reference" value="${F.esc(pay.reference || '')}" />
            </div>
            <div class="form-group span-2">
              <label class="form-label">Imputation sur facture</label>
              <select class="select" name="targetInvoiceId">
                <option value="AUTO_FIFO" ${currentTargetInv === 'AUTO_FIFO' ? 'selected' : ''}>Imputation automatique FIFO (factures les plus anciennes d'abord)</option>
                ${custInvoices.map(i => `<option value="${F.esc(i.id)}" ${currentTargetInv === i.id ? 'selected' : ''}>${F.esc(i.number)} — Total ${fmt(i.totalTTC)} (Reste actuel : ${fmt(i.balanceDue)})</option>`).join('')}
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
        <button type="button" class="btn btn-secondary" id="ep-cancel">Annuler</button>
        <button type="submit" form="edit-pay-form" class="btn btn-primary">Enregistrer la modification</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#ep-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#edit-pay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const nextAmt = Number(fd.get('amount') || 0);
          const methodObj = methods.find(m => m.id === fd.get('method'));
          global.Gestock.App.confirmAction({
            title: 'Confirmer la modification du règlement client',
            message: `Voulez-vous modifier le règlement ${pay.receiptNumber} (${pay.customerName}) ? Les soldes des factures du client seront recalculés automatiquement.`,
            details: [
              { label: 'Ancien montant', value: fmt(pay.amount) },
              { label: 'Nouveau montant', value: fmt(nextAmt) },
              { label: 'Nouveau mode', value: methodObj ? methodObj.label : fd.get('method') },
              { label: 'Date', value: F.formatDate(fd.get('date')) }
            ],
            confirmLabel: 'Confirmer la modification',
            onConfirm: () => {
              try {
                Store.updatePayment(pay.id, {
                  date: fd.get('date'),
                  amount: nextAmt,
                  method: fd.get('method'),
                  reference: fd.get('reference'),
                  targetInvoiceId: fd.get('targetInvoiceId'),
                  notes: fd.get('notes')
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Règlement ${pay.receiptNumber} modifié et soldes recalculés.`, 'success');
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
   * MODALE SUIVI DÉTAILLÉ D'UN CLIENT PAR NUMÉRO DE TÉLÉPHONE
   * - Nombre de passages (sur la période et au total)
   * - Différents produits achetés sur la période (quantités, PU moyen, CA TTC)
   * - Chiffre d'affaires & historique des passages + Impression A4 / Export CSV
   */
  function openPhoneClientModal(phoneOrKey, initFrom = '', initTo = '') {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const today = F.todayISO();
    let dFrom = initFrom || '';
    let dTo = initTo || '';

    function drawModal() {
      const state = Store.getState();
      const fmt = (v) => F.formatMoney(v, state.settings);
      const profile = Store.getClientProfileByPhone(phoneOrKey, { dateFrom: dFrom, dateTo: dTo });
      if (!profile) {
        global.Gestock.App.toast('Aucun historique trouvé pour ce numéro de téléphone.', 'warning');
        return;
      }

      const periodTxt = (dFrom || dTo)
        ? `Du ${dFrom ? F.formatDate(dFrom) : 'Début'} au ${dTo ? F.formatDate(dTo) : F.formatDate(today)}`
        : 'Tout l\'historique';

      global.Gestock.App.openModal({
        title: `Suivi Client — ${profile.displayName} (${profile.displayPhone})`,
        size: 'modal-xl',
        body: `
          <div class="stack-md">
            <!-- En-tête + Filtre Période -->
            <div class="card card-body-tight" style="background:var(--bg-subtle);">
              <div class="row-between" style="flex-wrap:wrap;gap:8px;">
                <div class="row-wrap" style="gap:8px;align-items:center;">
                  <span class="badge ${profile.isRegistered ? 'badge-success' : 'badge-info'}">${profile.isRegistered ? 'Client Enregistré (' + F.esc(profile.registeredCode) + ')' : 'Client de Passage'}</span>
                  <input type="date" class="input" id="pcm-from" value="${F.esc(dFrom)}" style="width:auto;padding:5px 8px;" />
                  <span class="text-muted">au</span>
                  <input type="date" class="input" id="pcm-to" value="${F.esc(dTo)}" style="width:auto;padding:5px 8px;" />
                </div>
                <div class="pill-bar">
                  <button type="button" class="pill ${!dFrom && !dTo ? 'active' : ''}" data-pcm-p="all">Tout</button>
                  <button type="button" class="pill" data-pcm-p="month">Ce mois</button>
                  <button type="button" class="pill" data-pcm-p="30d">30j</button>
                  <button type="button" class="pill" data-pcm-p="90d">Trimestre</button>
                </div>
              </div>
            </div>

            <!-- KPIs Passages, Produits & CA -->
            <div class="grid-4">
              <div class="kpi-card">
                <div class="kpi-label">Passages dans la structure</div>
                <div class="kpi-value text-primary">${profile.visitsCount}</div>
                <div class="kpi-sub">Total cumulé : ${profile.totalVisitsAllTime} passage(s)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Chiffre d'Affaires TTC</div>
                <div class="kpi-value money text-success">${fmt(profile.totalCA_TTC)}</div>
                <div class="kpi-sub">HT : ${fmt(profile.totalCA_HT)}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Produits Achetés</div>
                <div class="kpi-value">${profile.distinctProductsCount} réf.</div>
                <div class="kpi-sub">${profile.totalUnits} unité(s) sur la période</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Panier Moyen</div>
                <div class="kpi-value money">${fmt(profile.avgBasket)}</div>
                <div class="kpi-sub">Dernier passage : ${profile.lastVisitDate ? F.formatDate(profile.lastVisitDate) : '—'}</div>
              </div>
            </div>

            <!-- Tableau 1 : Différents Produits Achetés sur la Période -->
            <div class="card">
              <div class="card-header">
                <div class="card-title">Différents Produits Achetés (${profile.products.length}) — ${F.esc(periodTxt)}</div>
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Désignation Produit</th>
                      <th class="text-center">Nb Achats</th>
                      <th class="text-right">Quantité Totale</th>
                      <th class="text-right">PU Moyen TTC</th>
                      <th class="text-right">Chiffre d'Affaires TTC</th>
                      <th>Dernier Achat</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${profile.products.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">Aucun produit acheté sur cette période.</td></tr>' : profile.products.map(pr => `
                      <tr>
                        <td class="mono">${F.esc(pr.sku)}</td>
                        <td class="font-semibold">${F.esc(pr.name)}</td>
                        <td class="text-center"><span class="badge badge-neutral">${pr.buyCount}</span></td>
                        <td class="text-right num font-bold">${pr.totalQty} ${F.esc(pr.unit)}</td>
                        <td class="text-right money">${fmt(pr.avgPriceTTC)}</td>
                        <td class="text-right money font-bold text-primary">${fmt(pr.totalTTC)}</td>
                        <td>${F.formatDate(pr.lastDate)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Tableau 2 : Historique des Passages -->
            <div class="card">
              <div class="card-header">
                <div class="card-title">Historique des Passages / Ventes (${profile.invoices.length})</div>
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>N° Vente</th>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Articles</th>
                      <th>Opérateur</th>
                      <th class="text-right">Montant TTC</th>
                      <th class="text-right">Documents</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${profile.invoices.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:22px;">Aucun passage sur cette période.</td></tr>' : profile.invoices.map(inv => `
                      <tr>
                        <td class="mono font-bold">${F.esc(inv.number)}</td>
                        <td>${F.formatDate(inv.date)}</td>
                        <td><span class="badge ${inv.saleType === 'credit' ? 'badge-purple' : 'badge-neutral'}">${inv.saleType === 'credit' ? 'Crédit' : 'Comptant'}</span></td>
                        <td style="font-size:12px;">${(inv.items || []).map(it => `${it.qty}× ${F.esc(it.name)}`).join(', ')}</td>
                        <td class="text-secondary">${F.esc(inv.user || '—')}</td>
                        <td class="text-right money font-bold">${fmt(inv.totalTTC)}</td>
                        <td class="text-right" style="white-space:nowrap;">
                          <button type="button" class="btn btn-ghost btn-sm" data-pcm-a4="${F.esc(inv.id)}">A4</button>
                          <button type="button" class="btn btn-ghost btn-sm" data-pcm-bl="${F.esc(inv.id)}">BL</button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        `,
        footer: `
          ${!profile.isRegistered ? '<button type="button" class="btn btn-secondary" id="pcm-register" style="margin-right:auto;">Enregistrer en compte client</button>' : ''}
          <button type="button" class="btn btn-secondary" id="pcm-close">Fermer</button>
          <button type="button" class="btn btn-secondary" id="pcm-csv">Exporter CSV</button>
          <button type="button" class="btn btn-primary" id="pcm-print">Imprimer Fiche A4</button>
        `,
        onMount(modalEl) {
          modalEl.querySelector('#pcm-from').addEventListener('change', (e) => { dFrom = e.target.value; drawModal(); });
          modalEl.querySelector('#pcm-to').addEventListener('change', (e) => { dTo = e.target.value; drawModal(); });
          modalEl.querySelectorAll('[data-pcm-p]').forEach(btn => {
            btn.addEventListener('click', () => {
              const p = btn.dataset.pcmP;
              if (p === 'month') { dFrom = today.slice(0, 8) + '01'; dTo = today; }
              else if (p === '30d') { dFrom = F.addDaysISO(today, -30); dTo = today; }
              else if (p === '90d') { dFrom = F.addDaysISO(today, -90); dTo = today; }
              else { dFrom = ''; dTo = ''; }
              drawModal();
            });
          });

          const regBtn = modalEl.querySelector('#pcm-register');
          if (regBtn) regBtn.addEventListener('click', () => openCustomerForm(null, { name: profile.displayName, phone: profile.displayPhone }));

          modalEl.querySelectorAll('[data-pcm-a4]').forEach(btn => {
            btn.addEventListener('click', () => {
              const inv = state.invoices.find(i => i.id === btn.dataset.pcmA4);
              const cObj = inv && state.customers.find(c => c.id === inv.customerId);
              if (inv) global.Gestock.Print.printInvoiceA4(inv, cObj, state.settings);
            });
          });
          modalEl.querySelectorAll('[data-pcm-bl]').forEach(btn => {
            btn.addEventListener('click', () => {
              const inv = state.invoices.find(i => i.id === btn.dataset.pcmBl);
              const cObj = inv && state.customers.find(c => c.id === inv.customerId);
              if (inv) global.Gestock.Print.printDeliveryNoteA4(inv, cObj, state.settings);
            });
          });

          modalEl.querySelector('#pcm-close').addEventListener('click', () => global.Gestock.App.closeModal());
          modalEl.querySelector('#pcm-csv').addEventListener('click', () => {
            global.Gestock.CsvExport.downloadCSV(
              `produits-client-${profile.phoneKey}-${F.todayISO()}.csv`,
              ['SKU', 'Produit', 'NbAchats', 'QuantiteTotale', 'Unite', 'PUMoyenTTC', 'CA_TTC', 'DernierAchat'],
              profile.products.map(pr => [pr.sku, pr.name, pr.buyCount, pr.totalQty, pr.unit, pr.avgPriceTTC, pr.totalTTC, pr.lastDate])
            );
            global.Gestock.App.toast('Détail des produits achetés exporté en CSV.', 'success');
          });
          modalEl.querySelector('#pcm-print').addEventListener('click', () => {
            const html = `
              <div class="print-doc">
                ${global.Gestock.Print.renderCompanyHeader(state.settings, {
                  title: 'FICHE SUIVI CLIENT PAR TÉLÉPHONE',
                  metaHtml: `${F.esc(periodTxt)}<br/>Tél : <strong>${F.esc(profile.displayPhone)}</strong>`
                })}
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
                  <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:10px;color:#64748b;">CLIENT</div><div style="font-size:13px;font-weight:800;">${F.esc(profile.displayName)}</div></div>
                  <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:10px;color:#64748b;">PASSAGES</div><div style="font-size:14px;font-weight:800;color:#2563eb;">${profile.visitsCount} (Total: ${profile.totalVisitsAllTime})</div></div>
                  <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:10px;color:#64748b;">CHIFFRE D'AFFAIRES TTC</div><div style="font-size:14px;font-weight:800;color:#059669;">${fmt(profile.totalCA_TTC)}</div></div>
                  <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:10px;color:#64748b;">PRODUITS / PANIER MOY.</div><div style="font-size:13px;font-weight:800;">${profile.distinctProductsCount} réf. · ${fmt(profile.avgBasket)}</div></div>
                </div>
                <h3 style="font-size:12.5px;font-weight:800;margin:8px 0 6px;text-transform:uppercase;">Produits Achetés sur la Période</h3>
                <table class="print-table">
                  <thead><tr><th>SKU</th><th>Désignation</th><th style="text-align:center;">Nb Achats</th><th style="text-align:right;">Qté Totale</th><th style="text-align:right;">PU Moyen</th><th style="text-align:right;">CA TTC</th><th>Dernier Achat</th></tr></thead>
                  <tbody>
                    ${profile.products.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:#64748b;">Aucun produit.</td></tr>' : profile.products.map(pr => `
                      <tr>
                        <td style="font-family:monospace;">${F.esc(pr.sku)}</td>
                        <td><strong>${F.esc(pr.name)}</strong></td>
                        <td style="text-align:center;">${pr.buyCount}</td>
                        <td style="text-align:right;">${pr.totalQty} ${F.esc(pr.unit)}</td>
                        <td style="text-align:right;">${fmt(pr.avgPriceTTC)}</td>
                        <td style="text-align:right;font-weight:700;">${fmt(pr.totalTTC)}</td>
                        <td>${F.formatDate(pr.lastDate)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
                <h3 style="font-size:12.5px;font-weight:800;margin:14px 0 6px;text-transform:uppercase;">Détail des Passages (${profile.invoices.length})</h3>
                <table class="print-table">
                  <thead><tr><th>N° Vente</th><th>Date</th><th>Mode</th><th>Articles</th><th style="text-align:right;">Montant TTC</th></tr></thead>
                  <tbody>
                    ${profile.invoices.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:#64748b;">Aucun passage.</td></tr>' : profile.invoices.map(inv => `
                      <tr>
                        <td style="font-family:monospace;font-weight:700;">${F.esc(inv.number)}</td>
                        <td>${F.formatDate(inv.date)}</td>
                        <td>${inv.saleType === 'credit' ? 'Crédit' : 'Comptant'}</td>
                        <td>${(inv.items || []).map(it => `${it.qty}× ${F.esc(it.name)}`).join(', ')}</td>
                        <td style="text-align:right;font-weight:700;">${fmt(inv.totalTTC)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
                ${global.Gestock.Print.renderPrintFooter({ operatorName: Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings: state.settings })}
              </div>
            `;
            global.Gestock.Print.triggerPrint(html);
          });
        }
      });
    }

    drawModal();
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Customers = { render, openPaymentModal, openEditPaymentModal, openCustomerForm, openInvoiceDetailModal, openWhatsAppStatementModal, openPhoneClientModal };
})(window);
