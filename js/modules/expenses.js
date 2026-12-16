/**
 * GeStock Pro — Module Dépenses & Charges (Achats, Liées Clients, Générales)
 * - Liaison possible à un client (obligatoire sur nature "Liée Client", optionnelle sur Achat / Générale)
 * - Récapitulatif détaillé par Client, par Nature & Catégorie, et Matrice Croisée Client × Nature
 * - Filtrage par période, nature & client, Export CSV et États A4 imprimables avec Logo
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

  const CLIENT_EXPENSE_CATS = [
    { label: 'Livraison & Transport Client', account: '612' },
    { label: 'Manutention & Déchargement Client', account: '6182' },
    { label: 'Commission & Apporteur Client', account: '6322' },
    { label: 'Frais de Réception & Cadeaux Clients', account: '6274' },
    { label: 'SAV, Installation & Mise en Service', account: '6248' },
    { label: 'Ristourne / Prise en Charge Client', account: '659' },
    { label: 'Autres Dépenses liées au Client', account: '6582' }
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

  let activeTab = 'journal'; // 'journal' | 'summary'
  let filterType = 'ALL'; // 'ALL' | 'purchase' | 'client' | 'general'
  let filterCustomerId = 'ALL'; // 'ALL' | 'WITH_CLIENT' | 'WITHOUT_CLIENT' | <customerId>
  let searchQuery = '';
  let dateFrom = '';
  let dateTo = '';

  function getNatureMeta(type) {
    if (type === 'purchase') return { key: 'purchase', label: 'Liée Achat', longLabel: 'Dépense liée à un Achat', badge: 'badge-warning' };
    if (type === 'client') return { key: 'client', label: 'Liée Client', longLabel: 'Dépense liée à un Client', badge: 'badge-purple' };
    return { key: 'general', label: 'Générale', longLabel: 'Dépense Générale', badge: 'badge-info' };
  }

  function buildRecapData(list) {
    const totalAll = list.reduce((s, e) => s + Number(e.amount || 0), 0);

    // 1. Par Client
    const clientMap = {};
    list.forEach(e => {
      const cid = e.customerId || '__NONE__';
      if (!clientMap[cid]) {
        clientMap[cid] = {
          customerId: e.customerId || '',
          customerName: e.customerName || 'Sans client lié (Charges globales)',
          customerCode: e.customerCode || '',
          count: 0,
          totalPurchase: 0,
          totalClient: 0,
          totalGeneral: 0,
          total: 0,
          categories: {}
        };
      }
      const row = clientMap[cid];
      const amt = Number(e.amount || 0);
      row.count += 1;
      row.total += amt;
      if (e.type === 'purchase') row.totalPurchase += amt;
      else if (e.type === 'client') row.totalClient += amt;
      else row.totalGeneral += amt;
      const cat = e.category || 'Autres';
      row.categories[cat] = (row.categories[cat] || 0) + amt;
    });
    const byClient = Object.values(clientMap).sort((a, b) => {
      if (!a.customerId && b.customerId) return 1;
      if (a.customerId && !b.customerId) return -1;
      return b.total - a.total;
    });

    // 2. Par Nature & Catégorie
    const natureMap = {};
    list.forEach(e => {
      const nm = getNatureMeta(e.type);
      const cat = e.category || 'Autres';
      const key = `${nm.key}__${cat}`;
      if (!natureMap[key]) {
        natureMap[key] = {
          type: nm.key,
          natureLabel: nm.longLabel,
          badge: nm.badge,
          category: cat,
          accountCode: e.accountCode || '62',
          count: 0,
          total: 0,
          linkedClientAmount: 0
        };
      }
      const amt = Number(e.amount || 0);
      natureMap[key].count += 1;
      natureMap[key].total += amt;
      if (e.customerId) natureMap[key].linkedClientAmount += amt;
    });
    const orderMap = { client: 1, purchase: 2, general: 3 };
    const byNature = Object.values(natureMap).sort((a, b) => (orderMap[a.type] - orderMap[b.type]) || (b.total - a.total));

    // 3. Croisé Client × Nature & Catégorie
    const crossMap = {};
    list.forEach(e => {
      const cid = e.customerId || '__NONE__';
      const nm = getNatureMeta(e.type);
      const cat = e.category || 'Autres';
      const key = `${cid}__${nm.key}__${cat}`;
      if (!crossMap[key]) {
        crossMap[key] = {
          customerId: e.customerId || '',
          customerName: e.customerName || 'Sans client lié',
          customerCode: e.customerCode || '',
          type: nm.key,
          natureLabel: nm.label,
          badge: nm.badge,
          category: cat,
          count: 0,
          total: 0
        };
      }
      crossMap[key].count += 1;
      crossMap[key].total += Number(e.amount || 0);
    });
    const crossList = Object.values(crossMap).sort((a, b) => {
      if (!a.customerId && b.customerId) return 1;
      if (a.customerId && !b.customerId) return -1;
      return a.customerName.localeCompare(b.customerName) || (b.total - a.total);
    });

    return { totalAll, byClient, byNature, crossList };
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const canCreate = Store.hasPermission('expenses:create');
    const canEdit = Store.hasPermission('expenses:edit');
    const canDelete = Store.hasPermission('expenses:delete');
    const clients = (state.customers || []).filter(c => !c.isWalkIn);

    const all = (state.expenses || []).slice().sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const inPeriod = all.filter(e => {
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      return true;
    });

    const totalAll = inPeriod.reduce((s, e) => s + Number(e.amount || 0), 0);
    const purchList = inPeriod.filter(e => e.type === 'purchase');
    const clientTypeList = inPeriod.filter(e => e.type === 'client');
    const linkedToAnyClientList = inPeriod.filter(e => Boolean(e.customerId));
    const genList = inPeriod.filter(e => e.type !== 'purchase' && e.type !== 'client');

    const totalPurch = purchList.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalClientLinked = linkedToAnyClientList.reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalGen = genList.reduce((s, e) => s + Number(e.amount || 0), 0);

    const q = searchQuery.trim().toLowerCase();
    const filtered = inPeriod.filter(e => {
      if (filterType !== 'ALL' && (e.type || 'general') !== filterType) return false;
      if (filterCustomerId === 'WITH_CLIENT' && !e.customerId) return false;
      if (filterCustomerId === 'WITHOUT_CLIENT' && e.customerId) return false;
      if (filterCustomerId !== 'ALL' && filterCustomerId !== 'WITH_CLIENT' && filterCustomerId !== 'WITHOUT_CLIENT' && e.customerId !== filterCustomerId) return false;
      if (q) {
        const hay = `${e.number} ${e.label} ${e.category} ${e.beneficiary || ''} ${e.supplierName || ''} ${e.customerName || ''} ${e.customerCode || ''} ${e.linkedDocNumber || ''} ${e.reference || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    let bodyHtml = '';

    if (activeTab === 'journal') {
      bodyHtml = `
        <div class="stack-md">
          <!-- Filtres & Actions -->
          <div class="card card-body-tight">
            <div class="stack-sm">
              <div class="row-between" style="flex-wrap:wrap;gap:8px;">
                <div class="row-wrap" style="flex:1;min-width:220px;">
                  <div class="search-box" style="flex:1;min-width:190px;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" class="input" id="exp-search" placeholder="Rechercher libellé, client, catégorie, BCF..." value="${F.esc(searchQuery)}" />
                  </div>
                  <select class="select" id="exp-cust-filter" style="width:210px;">
                    <option value="ALL" ${filterCustomerId === 'ALL' ? 'selected' : ''}>Tous les clients</option>
                    <option value="WITH_CLIENT" ${filterCustomerId === 'WITH_CLIENT' ? 'selected' : ''}>Uniquement liées à un client</option>
                    <option value="WITHOUT_CLIENT" ${filterCustomerId === 'WITHOUT_CLIENT' ? 'selected' : ''}>Sans client lié</option>
                    ${clients.map(c => `<option value="${F.esc(c.id)}" ${filterCustomerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')}
                  </select>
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
                <button class="pill ${filterType === 'client' ? 'active' : ''}" data-exp-type="client">Liées aux Clients (${clientTypeList.length})</button>
                <button class="pill ${filterType === 'purchase' ? 'active' : ''}" data-exp-type="purchase">Liées aux Achats (${purchList.length})</button>
                <button class="pill ${filterType === 'general' ? 'active' : ''}" data-exp-type="general">Dépenses Générales (${genList.length})</button>
              </div>
            </div>
          </div>

          <!-- Tableau des dépenses -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">Journal des Dépenses &amp; Charges (${filtered.length})</div>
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
                    <th>Libellé &amp; Rattachement</th>
                    <th>Client / Bénéficiaire</th>
                    <th>Mode</th>
                    <th class="text-right">Montant</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:36px;">Aucune dépense enregistrée pour ces critères.</td></tr>' : filtered.map(e => {
                    const nm = getNatureMeta(e.type);
                    return `
                      <tr>
                        <td class="mono font-bold">${F.esc(e.number)}</td>
                        <td>${F.formatDate(e.date)}</td>
                        <td><span class="badge ${nm.badge}">${F.esc(nm.label)}</span></td>
                        <td>
                          <div class="font-semibold" style="font-size:12.5px;">${F.esc(e.category)}</div>
                          <div class="text-muted mono" style="font-size:11px;">Cpte ${F.esc(e.accountCode || '62')}</div>
                        </td>
                        <td>
                          <div class="font-semibold">${F.esc(e.label)}</div>
                          ${e.linkedDocNumber || e.supplierName ? `<div class="text-muted" style="font-size:11px;">${e.linkedDocNumber ? 'Pièce : <strong class="mono">' + F.esc(e.linkedDocNumber) + '</strong>' : ''}${e.supplierName ? ' · ' + F.esc(e.supplierName) : ''}</div>` : ''}
                        </td>
                        <td>
                          ${e.customerName ? `<div><span class="badge badge-purple" style="font-size:11px;">Client : ${F.esc(e.customerName)}</span></div>` : ''}
                          <div class="text-secondary" style="font-size:12px;">${F.esc(e.beneficiary || (e.customerName ? '' : '—'))}</div>
                        </td>
                        <td><span class="badge badge-neutral">${F.esc(e.methodLabel || 'Espèces')}</span></td>
                        <td class="text-right money font-bold text-danger">${fmt(e.amount)}</td>
                        <td class="text-right" style="white-space:nowrap;">
                          ${canEdit ? `<button class="btn btn-secondary btn-sm" data-exp-edit="${F.esc(e.id)}">Modifier</button>` : ''}
                          ${canDelete ? `<button class="btn btn-soft-danger btn-sm" data-exp-del="${F.esc(e.id)}">Suppr.</button>` : ''}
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
      const recap = buildRecapData(filtered);
      bodyHtml = `
        <div class="stack-lg">
          <!-- Filtres période & Impression Récapitulatif -->
          <div class="card card-body-tight">
            <div class="row-between" style="flex-wrap:wrap;gap:10px;">
              <div class="row-wrap" style="gap:8px;align-items:center;">
                <span class="font-semibold" style="font-size:12.5px;">Période :</span>
                <input type="date" class="input" id="exp-from" value="${F.esc(dateFrom)}" style="width:auto;" />
                <span class="text-muted">au</span>
                <input type="date" class="input" id="exp-to" value="${F.esc(dateTo)}" style="width:auto;" />
                ${(dateFrom || dateTo) ? '<button class="btn btn-ghost btn-sm" id="exp-clear-dates">Toutes dates</button>' : ''}
                <select class="select" id="exp-cust-filter" style="width:210px;">
                  <option value="ALL" ${filterCustomerId === 'ALL' ? 'selected' : ''}>Tous les clients</option>
                  <option value="WITH_CLIENT" ${filterCustomerId === 'WITH_CLIENT' ? 'selected' : ''}>Uniquement liées à un client</option>
                  <option value="WITHOUT_CLIENT" ${filterCustomerId === 'WITHOUT_CLIENT' ? 'selected' : ''}>Sans client lié</option>
                  ${clients.map(c => `<option value="${F.esc(c.id)}" ${filterCustomerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')}
                </select>
              </div>
              <div class="row-wrap">
                <button class="btn btn-secondary btn-sm" id="btn-recap-csv">Exporter CSV Récap</button>
                <button class="btn btn-primary btn-sm" id="btn-recap-print">Imprimer Récapitulatif A4</button>
                ${canCreate ? '<button class="btn btn-success btn-sm" id="btn-new-expense">+ Nouvelle Dépense</button>' : ''}
              </div>
            </div>
          </div>

          <!-- 1. Récapitulatif par Client -->
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">1. Récapitulatif des Dépenses par Client (${recap.byClient.length})</div>
                <div class="text-muted" style="font-size:12px;">Cumul des charges affectées à chaque client, ventilé par nature (Client, Achat, Générale).</div>
              </div>
              <strong class="money text-danger">Total : ${fmt(recap.totalAll)}</strong>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th class="text-center">Nb</th>
                    <th class="text-right">Liées Clients</th>
                    <th class="text-right">Liées Achats</th>
                    <th class="text-right">Générales</th>
                    <th class="text-right">Total Dépenses</th>
                    <th class="text-right">Part %</th>
                    <th class="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${recap.byClient.length === 0 ? '<tr><td colspan="8" class="text-center text-muted" style="padding:28px;">Aucune dépense sur cette période.</td></tr>' : recap.byClient.map(r => {
                    const pct = recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0;
                    const topCats = Object.entries(r.categories).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}: ${fmt(v)}`).join(' · ');
                    return `
                      <tr>
                        <td>
                          <div class="font-semibold">${F.esc(r.customerName)} ${r.customerCode ? `<span class="mono text-muted" style="font-size:11px;">(${F.esc(r.customerCode)})</span>` : ''}</div>
                          ${topCats ? `<div class="text-muted" style="font-size:11px;">${F.esc(topCats)}</div>` : ''}
                        </td>
                        <td class="text-center"><span class="badge badge-neutral">${r.count}</span></td>
                        <td class="text-right money">${r.totalClient ? fmt(r.totalClient) : '—'}</td>
                        <td class="text-right money">${r.totalPurchase ? fmt(r.totalPurchase) : '—'}</td>
                        <td class="text-right money">${r.totalGeneral ? fmt(r.totalGeneral) : '—'}</td>
                        <td class="text-right money font-bold text-danger">${fmt(r.total)}</td>
                        <td class="text-right num">${pct}%</td>
                        <td class="text-right">
                          <button class="btn btn-ghost btn-sm" data-recap-drill="${F.esc(r.customerId || 'WITHOUT_CLIENT')}">Détail</button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 2. Récapitulatif par Nature & Catégorie -->
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">2. Récapitulatif des Dépenses par Nature &amp; Catégorie (${recap.byNature.length})</div>
                <div class="text-muted" style="font-size:12px;">Ventilation comptable (SYSCOHADA) par nature de dépense et par poste de charge.</div>
              </div>
              <strong class="money text-danger">Total : ${fmt(recap.totalAll)}</strong>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Nature</th>
                    <th>Catégorie de charge</th>
                    <th>Compte</th>
                    <th class="text-center">Nb</th>
                    <th class="text-right">Dont liées Clients</th>
                    <th class="text-right">Montant Total</th>
                    <th class="text-right">Part %</th>
                  </tr>
                </thead>
                <tbody>
                  ${recap.byNature.length === 0 ? '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">Aucune dépense sur cette période.</td></tr>' : recap.byNature.map(r => {
                    const pct = recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0;
                    return `
                      <tr>
                        <td><span class="badge ${r.badge}">${F.esc(r.natureLabel)}</span></td>
                        <td class="font-semibold">${F.esc(r.category)}</td>
                        <td class="mono text-muted">${F.esc(r.accountCode)}</td>
                        <td class="text-center"><span class="badge badge-neutral">${r.count}</span></td>
                        <td class="text-right money text-secondary">${r.linkedClientAmount ? fmt(r.linkedClientAmount) : '—'}</td>
                        <td class="text-right money font-bold text-danger">${fmt(r.total)}</td>
                        <td class="text-right num">${pct}%</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 3. Ventilation Croisée Client × Nature -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">3. Ventilation Croisée — Client × Nature &amp; Catégorie (${recap.crossList.length})</div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Nature</th>
                    <th>Catégorie</th>
                    <th class="text-center">Nb</th>
                    <th class="text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  ${recap.crossList.length === 0 ? '<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">Aucune donnée.</td></tr>' : recap.crossList.map(r => `
                    <tr>
                      <td class="font-semibold">${F.esc(r.customerName)} ${r.customerCode ? `<span class="mono text-muted" style="font-size:11px;">(${F.esc(r.customerCode)})</span>` : ''}</td>
                      <td><span class="badge ${r.badge}">${F.esc(r.natureLabel)}</span></td>
                      <td>${F.esc(r.category)}</td>
                      <td class="text-center"><span class="badge badge-neutral">${r.count}</span></td>
                      <td class="text-right money font-bold">${fmt(r.total)}</td>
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
        <!-- KPIs Dépenses -->
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Dépenses (Période)</div>
            <div class="kpi-value money text-danger">${fmt(totalAll)}</div>
            <div class="kpi-sub">${inPeriod.length} dépense(s) enregistrée(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Dépenses liées aux Clients</div>
            <div class="kpi-value money" style="color:var(--purple);">${fmt(totalClientLinked)}</div>
            <div class="kpi-sub">${linkedToAnyClientList.length} dépense(s) rattachée(s) à un client</div>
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
        </div>

        <div class="tabs">
          <button class="tab-btn ${activeTab === 'journal' ? 'active' : ''}" data-exptab="journal">Journal des Dépenses (${inPeriod.length})</button>
          <button class="tab-btn ${activeTab === 'summary' ? 'active' : ''}" data-exptab="summary">Récapitulatif par Client &amp; par Nature</button>
        </div>

        <div>${bodyHtml}</div>
      </div>
    `;

    container.querySelectorAll('[data-exptab]').forEach(btn => {
      btn.addEventListener('click', () => { activeTab = btn.dataset.exptab; render(container); });
    });

    const searchEl = container.querySelector('#exp-search');
    if (searchEl) global.Gestock.App.bindLiveTableSearch(searchEl, container, (v) => { searchQuery = v; });
    const custF = container.querySelector('#exp-cust-filter');
    if (custF) custF.addEventListener('change', (e) => { filterCustomerId = e.target.value; render(container); });
    const fromEl = container.querySelector('#exp-from');
    if (fromEl) fromEl.addEventListener('change', (e) => { dateFrom = e.target.value; render(container); });
    const toEl = container.querySelector('#exp-to');
    if (toEl) toEl.addEventListener('change', (e) => { dateTo = e.target.value; render(container); });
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

    container.querySelectorAll('[data-recap-drill]').forEach(btn => {
      btn.addEventListener('click', () => {
        filterCustomerId = btn.dataset.recapDrill;
        activeTab = 'journal';
        render(container);
      });
    });

    const csvBtn = container.querySelector('#btn-exp-csv');
    if (csvBtn) csvBtn.addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `depenses-${F.todayISO()}.csv`,
        ['Piece', 'Date', 'Nature', 'Categorie', 'Compte', 'Libelle', 'Client', 'PieceAchat', 'Fournisseur', 'Beneficiaire', 'Mode', 'Reference', 'Montant', 'Operateur'],
        filtered.map(e => [e.number, e.date, getNatureMeta(e.type).label, e.category, e.accountCode, e.label, e.customerName || '', e.linkedDocNumber, e.supplierName, e.beneficiary, e.methodLabel, e.reference, e.amount, e.user])
      );
      global.Gestock.App.toast('Dépenses exportées en CSV.', 'success');
    });

    const printBtn = container.querySelector('#btn-exp-print');
    if (printBtn) printBtn.addEventListener('click', () => {
      printExpensesA4(filtered, { dateFrom, dateTo, filterType }, state.settings);
    });

    const recapCsv = container.querySelector('#btn-recap-csv');
    if (recapCsv) recapCsv.addEventListener('click', () => {
      const recap = buildRecapData(filtered);
      global.Gestock.CsvExport.downloadCSV(
        `recap-depenses-client-nature-${F.todayISO()}.csv`,
        ['Client', 'CodeClient', 'Nature', 'Categorie', 'NbDepenses', 'Montant'],
        recap.crossList.map(r => [r.customerName, r.customerCode, r.natureLabel, r.category, r.count, r.total])
      );
      global.Gestock.App.toast('Récapitulatif par client et par nature exporté en CSV.', 'success');
    });

    const recapPrint = container.querySelector('#btn-recap-print');
    if (recapPrint) recapPrint.addEventListener('click', () => {
      printExpensesSummaryA4(filtered, { dateFrom, dateTo }, state.settings);
    });
  }

  function openExpenseModal(existing, preset = null) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const methods = state.settings.pos.paymentMethods.filter(m => m.enabled);
    const suppliers = state.suppliers || [];
    const clients = (state.customers || []).filter(c => !c.isWalkIn);
    const pos = state.purchaseOrders || [];
    const supInvs = state.supplierInvoices || [];
    const isEdit = Boolean(existing);

    const initType = existing ? existing.type : ((preset && preset.type) || 'general');
    const initCats = initType === 'purchase' ? PURCHASE_EXPENSE_CATS : (initType === 'client' ? CLIENT_EXPENSE_CATS : GENERAL_EXPENSE_CATS);

    const draft = {
      type: initType,
      date: existing ? existing.date : F.todayISO(),
      category: existing ? existing.category : initCats[0].label,
      accountCode: existing ? existing.accountCode : initCats[0].account,
      label: existing ? existing.label : '',
      amount: existing ? String(existing.amount) : '',
      method: existing ? existing.method : (methods[0] ? methods[0].id : 'cash'),
      reference: existing ? (existing.reference || '') : '',
      supplierId: existing ? (existing.supplierId || '') : '',
      customerId: existing ? (existing.customerId || '') : ((preset && preset.customerId) || ''),
      linkedDocType: existing ? (existing.linkedDocType || '') : '',
      linkedDocId: existing ? (existing.linkedDocId || '') : '',
      beneficiary: existing ? (existing.beneficiary || '') : '',
      notes: existing ? (existing.notes || '') : ''
    };

    function drawModal() {
      const catList = draft.type === 'purchase'
        ? PURCHASE_EXPENSE_CATS
        : (draft.type === 'client' ? CLIENT_EXPENSE_CATS : GENERAL_EXPENSE_CATS);
      if (!catList.some(c => c.label === draft.category)) {
        draft.category = catList[0].label;
        draft.accountCode = catList[0].account;
      }

      global.Gestock.App.openModal({
        title: isEdit ? `Modifier la Dépense — ${existing.number}` : 'Enregistrer une Dépense / Charge',
        body: `
          <form id="exp-form" class="stack-md">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;background:var(--bg-subtle);padding:4px;border-radius:10px;border:1px solid var(--border);">
              <button type="button" class="btn btn-sm ${draft.type === 'general' ? 'btn-primary' : 'btn-ghost'}" id="exp-t-gen">Générale</button>
              <button type="button" class="btn btn-sm ${draft.type === 'purchase' ? 'btn-primary' : 'btn-ghost'}" id="exp-t-pur">Liée Achat</button>
              <button type="button" class="btn btn-sm ${draft.type === 'client' ? 'btn-primary' : 'btn-ghost'}" id="exp-t-cli">Liée Client</button>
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
                <label class="form-label">Catégorie / Nature de dépense *</label>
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
                <label class="form-label">${draft.type === 'client' ? 'Client concerné * (Obligatoire)' : 'Lier à un Client (optionnel)'}</label>
                <select class="select" name="customerId" id="expf-cust" ${draft.type === 'client' ? 'required' : ''} style="${draft.type === 'client' && !draft.customerId ? 'border-color:var(--warning);background:var(--warning-soft);' : ''}">
                  <option value="">${draft.type === 'client' ? '-- Choisir le client concerné --' : '-- Aucun client lié (Charge générale) --'}</option>
                  ${clients.map(c => `<option value="${F.esc(c.id)}" ${draft.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')}
                </select>
              </div>

              <div class="form-group span-2">
                <label class="form-label">Libellé / Objet de la dépense *</label>
                <input type="text" class="input" name="label" id="expf-label" value="${F.esc(draft.label)}" placeholder="${draft.type === 'purchase' ? 'Ex : Fret maritime / Manutention commande Riz' : (draft.type === 'client' ? 'Ex : Livraison marchandises client / Commission commerciale' : 'Ex : Facture électricité CIE / Loyer boutique')}" required />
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
                <input type="text" class="input" name="beneficiary" id="expf-ben" value="${F.esc(draft.beneficiary)}" placeholder="Ex : Transporteur, Livreur, Bailleur..." />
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
            draft.customerId = modalEl.querySelector('#expf-cust').value;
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
          modalEl.querySelector('#exp-t-cli').addEventListener('click', () => { sync(); draft.type = 'client'; drawModal(); });
          modalEl.querySelector('#expf-cancel').addEventListener('click', () => global.Gestock.App.closeModal());

          modalEl.querySelector('#exp-form').addEventListener('submit', (e) => {
            e.preventDefault();
            sync();
            if (draft.type === 'client' && !draft.customerId) {
              global.Gestock.App.toast('Veuillez sélectionner le client lié à cette dépense.', 'error');
              return;
            }
            const amt = Number(draft.amount || 0);
            const nm = getNatureMeta(draft.type);
            const custObj = clients.find(c => c.id === draft.customerId);
            const details = [
              { label: 'Nature', value: nm.longLabel },
              { label: 'Catégorie', value: draft.category },
              { label: 'Libellé', value: draft.label },
              { label: 'Montant', value: fmt(amt) }
            ];
            if (custObj) details.splice(1, 0, { label: 'Client lié', value: `${custObj.name} (${custObj.code})` });

            global.Gestock.App.confirmAction({
              title: isEdit ? 'Confirmer la modification de la dépense' : 'Confirmer l\'enregistrement de la dépense',
              message: `Voulez-vous enregistrer cette dépense (${nm.longLabel}) ?`,
              details,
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
    const totCli = list.filter(e => Boolean(e.customerId)).reduce((s, e) => s + Number(e.amount || 0), 0);
    const totGen = list.filter(e => e.type !== 'purchase' && e.type !== 'client').reduce((s, e) => s + Number(e.amount || 0), 0);
    const pLabel = (filterInfo.dateFrom || filterInfo.dateTo)
      ? `Période : ${filterInfo.dateFrom ? F.formatDate(filterInfo.dateFrom) : 'Début'} au ${filterInfo.dateTo ? F.formatDate(filterInfo.dateTo) : 'Aujourd\'hui'}`
      : 'Période : Toutes dates';

    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'ÉTAT DES DÉPENSES & CHARGES',
          metaHtml: `${F.esc(pLabel)}<br/>Total : <strong>${fmt(total)}</strong>`
        })}
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;"><div style="font-size:9.5px;color:#64748b;text-transform:uppercase;">Total Dépenses</div><div style="font-size:13px;font-weight:800;color:#dc2626;">${fmt(total)}</div></div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;"><div style="font-size:9.5px;color:#64748b;text-transform:uppercase;">Liées Clients</div><div style="font-size:13px;font-weight:800;color:#7c3aed;">${fmt(totCli)}</div></div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;"><div style="font-size:9.5px;color:#64748b;text-transform:uppercase;">Liées Achats</div><div style="font-size:13px;font-weight:800;">${fmt(totPurch)}</div></div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;"><div style="font-size:9.5px;color:#64748b;text-transform:uppercase;">Générales</div><div style="font-size:13px;font-weight:800;">${fmt(totGen)}</div></div>
        </div>
        <table class="print-table">
          <thead>
            <tr><th>N° Pièce</th><th>Date</th><th>Nature</th><th>Catégorie</th><th>Client / Rattachement</th><th>Libellé</th><th>Mode</th><th style="text-align:right;">Montant</th></tr>
          </thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="8" style="text-align:center;color:#64748b;">Aucune dépense sur cette période.</td></tr>' : list.map(e => `
              <tr>
                <td style="font-family:monospace;">${F.esc(e.number)}</td>
                <td>${F.formatDate(e.date)}</td>
                <td>${F.esc(getNatureMeta(e.type).label)}</td>
                <td>${F.esc(e.category)}</td>
                <td>${F.esc(e.customerName || e.supplierName || '—')}${e.linkedDocNumber ? ' [' + F.esc(e.linkedDocNumber) + ']' : ''}</td>
                <td>${F.esc(e.label)}</td>
                <td>${F.esc(e.methodLabel || '')}</td>
                <td style="text-align:right;font-weight:700;">${fmt(e.amount)}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:800;"><td colspan="7">TOTAL GÉNÉRAL DES DÉPENSES</td><td style="text-align:right;">${fmt(total)}</td></tr>
          </tfoot>
        </table>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function printExpensesSummaryA4(list, filterInfo, settings) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, settings);
    const recap = buildRecapData(list);
    const pLabel = (filterInfo.dateFrom || filterInfo.dateTo)
      ? `Période : ${filterInfo.dateFrom ? F.formatDate(filterInfo.dateFrom) : 'Début'} au ${filterInfo.dateTo ? F.formatDate(filterInfo.dateTo) : 'Aujourd\'hui'}`
      : 'Période : Toutes dates';

    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'RÉCAPITULATIF DES DÉPENSES PAR CLIENT ET PAR NATURE',
          metaHtml: `${F.esc(pLabel)}<br/>Total : <strong>${fmt(recap.totalAll)}</strong> (${list.length} pièce(s))`
        })}

        <h3 style="font-size:13px;font-weight:800;margin:8px 0 6px;color:#0f172a;text-transform:uppercase;">1. Synthèse des Dépenses par Client</h3>
        <table class="print-table">
          <thead>
            <tr><th>Client</th><th style="text-align:center;">Nb</th><th style="text-align:right;">Liées Clients</th><th style="text-align:right;">Liées Achats</th><th style="text-align:right;">Générales</th><th style="text-align:right;">Total</th><th style="text-align:right;">Part %</th></tr>
          </thead>
          <tbody>
            ${recap.byClient.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:#64748b;">Aucune dépense.</td></tr>' : recap.byClient.map(r => `
              <tr>
                <td><strong>${F.esc(r.customerName)}</strong>${r.customerCode ? ' (' + F.esc(r.customerCode) + ')' : ''}</td>
                <td style="text-align:center;">${r.count}</td>
                <td style="text-align:right;">${fmt(r.totalClient)}</td>
                <td style="text-align:right;">${fmt(r.totalPurchase)}</td>
                <td style="text-align:right;">${fmt(r.totalGeneral)}</td>
                <td style="text-align:right;font-weight:700;">${fmt(r.total)}</td>
                <td style="text-align:right;">${recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h3 style="font-size:13px;font-weight:800;margin:16px 0 6px;color:#0f172a;text-transform:uppercase;">2. Synthèse des Dépenses par Nature &amp; Catégorie</h3>
        <table class="print-table">
          <thead>
            <tr><th>Nature</th><th>Catégorie de charge</th><th>Cpte</th><th style="text-align:center;">Nb</th><th style="text-align:right;">Dont Clients</th><th style="text-align:right;">Total</th><th style="text-align:right;">Part %</th></tr>
          </thead>
          <tbody>
            ${recap.byNature.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:#64748b;">Aucune dépense.</td></tr>' : recap.byNature.map(r => `
              <tr>
                <td>${F.esc(r.natureLabel)}</td>
                <td><strong>${F.esc(r.category)}</strong></td>
                <td style="font-family:monospace;">${F.esc(r.accountCode)}</td>
                <td style="text-align:center;">${r.count}</td>
                <td style="text-align:right;">${fmt(r.linkedClientAmount)}</td>
                <td style="text-align:right;font-weight:700;">${fmt(r.total)}</td>
                <td style="text-align:right;">${recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h3 style="font-size:13px;font-weight:800;margin:16px 0 6px;color:#0f172a;text-transform:uppercase;">3. Ventilation Croisée — Client × Nature &amp; Catégorie</h3>
        <table class="print-table">
          <thead>
            <tr><th>Client</th><th>Nature</th><th>Catégorie</th><th style="text-align:center;">Nb</th><th style="text-align:right;">Montant</th></tr>
          </thead>
          <tbody>
            ${recap.crossList.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:#64748b;">Aucune donnée.</td></tr>' : recap.crossList.map(r => `
              <tr>
                <td><strong>${F.esc(r.customerName)}</strong></td>
                <td>${F.esc(r.natureLabel)}</td>
                <td>${F.esc(r.category)}</td>
                <td style="text-align:center;">${r.count}</td>
                <td style="text-align:right;font-weight:700;">${fmt(r.total)}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:800;"><td colspan="4">TOTAL GÉNÉRAL</td><td style="text-align:right;">${fmt(recap.totalAll)}</td></tr>
          </tfoot>
        </table>

        ${global.Gestock.Print.renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Expenses = { render, openExpenseModal, printExpensesA4, printExpensesSummaryA4, buildRecapData };
})(window);
