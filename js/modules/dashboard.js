/**
 * GeStock Pro — Module Tableau de Bord Exécutif
 * Inclut : Filtre par intervalle de dates, Chiffre d'Affaires de la journée en cours,
 * Chiffre d'Affaires de la période sélectionnée, Stock IAS 2, Balance âgée et Widgets Extensions.
 */
(function (global) {
  'use strict';

  const dashFilter = {
    preset: 'month', // 'today' | '7d' | 'month' | '30d' | 'all' | 'custom'
    dateFrom: '',
    dateTo: ''
  };

  function applyPreset(preset) {
    const F = global.Gestock.Format;
    const today = F.todayISO();
    dashFilter.preset = preset;
    if (preset === 'today') {
      dashFilter.dateFrom = today;
      dashFilter.dateTo = today;
    } else if (preset === '7d') {
      dashFilter.dateFrom = F.addDaysISO(today, -6);
      dashFilter.dateTo = today;
    } else if (preset === '30d') {
      dashFilter.dateFrom = F.addDaysISO(today, -29);
      dashFilter.dateTo = today;
    } else if (preset === 'month') {
      dashFilter.dateFrom = today.slice(0, 8) + '01';
      dashFilter.dateTo = today;
    } else if (preset === 'all') {
      dashFilter.dateFrom = '';
      dashFilter.dateTo = '';
    }
  }

  function inDashPeriod(dateStr) {
    if (!dateStr) return false;
    const d = dateStr.slice(0, 10);
    if (dashFilter.dateFrom && d < dashFilter.dateFrom) return false;
    if (dashFilter.dateTo && d > dashFilter.dateTo) return false;
    return true;
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const method = state.settings.finance.valuationMethod || 'CUMP';
    const fmt = (v) => F.formatMoney(v, state.settings);
    const today = F.todayISO();

    // Initialiser la période par défaut sur les 30 derniers jours au premier affichage
    if (!dashFilter.dateFrom && !dashFilter.dateTo && dashFilter.preset !== 'all') {
      applyPreset('30d');
    }

    // 1. CA de la journée en cours (Aujourd'hui)
    const todayInvoices = state.invoices.filter(i => (i.date || '').slice(0, 10) === today);
    const todayPayments = state.payments.filter(p => (p.date || '').slice(0, 10) === today);
    const todayRevenueTTC = todayInvoices.reduce((s, i) => s + Number(i.totalTTC || 0), 0);
    const todayRevenueHT = todayInvoices.reduce((s, i) => s + Number(i.totalHT || 0), 0);
    const todayCollected = todayPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

    // 2. CA de la période sélectionnée
    const periodInvoices = state.invoices.filter(i => inDashPeriod(i.date));
    const periodPayments = state.payments.filter(p => inDashPeriod(p.date));
    const periodRevenueTTC = periodInvoices.reduce((s, i) => s + Number(i.totalTTC || 0), 0);
    const periodRevenueHT = periodInvoices.reduce((s, i) => s + Number(i.totalHT || 0), 0);
    const periodVAT = periodInvoices.reduce((s, i) => s + Number(i.totalVAT || 0), 0);
    const periodCollected = periodPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

    // 3. Stock & Créances globaux (hors produits en veille)
    const activeProducts = Store.getActiveProducts();
    const totalStockValue = activeProducts.reduce((s, p) => s + V.getProductStockValue(p, method), 0);
    const totalUnits = activeProducts.reduce((s, p) => s + Math.max(0, Number(p.stockQty || 0)), 0);
    const lowStockProducts = activeProducts.filter(p => p.active && p.stockQty <= p.minStock);

    const aging = Store.getAgingReport();
    const overdueAmount = aging.buckets.d1_30.amount + aging.buckets.d31_60.amount + aging.buckets.d61_90.amount + aging.buckets.d90plus.amount;

    // 4. Écarts de caisse par personne & Factures fournisseurs échues
    const cashierRecon = Store.getCashierReconciliation({
      dateFrom: dashFilter.dateFrom,
      dateTo: dashFilter.dateTo
    });
    const overdueSupInvoices = (state.supplierInvoices || []).filter(i => i.balanceDue > 0 && i.dueDate && i.dueDate < today);
    const overdueSupTotal = overdueSupInvoices.reduce((s, i) => s + Number(i.balanceDue || 0), 0);

    const periodLabel = (dashFilter.dateFrom || dashFilter.dateTo)
      ? `${dashFilter.dateFrom ? F.formatDate(dashFilter.dateFrom) : 'Début'} → ${dashFilter.dateTo ? F.formatDate(dashFilter.dateTo) : 'Aujourd\'hui'}`
      : 'Toutes périodes confondues';

    const agingBars = [
      { label: 'Non échues', val: aging.buckets.current.amount, color: '#2563eb' },
      { label: '1–30j', val: aging.buckets.d1_30.amount, color: '#f59e0b' },
      { label: '31–60j', val: aging.buckets.d31_60.amount, color: '#ea580c' },
      { label: '61–90j', val: aging.buckets.d61_90.amount, color: '#dc2626' },
      { label: '+90j', val: aging.buckets.d90plus.amount, color: '#991b1b' }
    ];
    const maxBar = Math.max(1, ...agingBars.map(b => b.val));
    const extWidgets = global.Gestock.Extensions.collectHook('dashboardWidget', { state });

    container.innerHTML = `
      <div class="stack-lg">
        <!-- Barre de filtre Intervalle de Dates -->
        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="row" style="flex-wrap:wrap;gap:8px;">
              <span class="font-semibold" style="font-size:13px;">Période d'analyse :</span>
              <input type="date" class="input" id="dash-from" value="${F.esc(dashFilter.dateFrom)}" style="width:146px;padding:6px 8px;" title="Date de début" />
              <span class="text-muted">au</span>
              <input type="date" class="input" id="dash-to" value="${F.esc(dashFilter.dateTo)}" style="width:146px;padding:6px 8px;" title="Date de fin" />
            </div>
            <div class="pill-bar">
              <button class="pill ${dashFilter.preset === 'today' ? 'active' : ''}" data-dpreset="today">Aujourd'hui</button>
              <button class="pill ${dashFilter.preset === '7d' ? 'active' : ''}" data-dpreset="7d">7 jours</button>
              <button class="pill ${dashFilter.preset === 'month' ? 'active' : ''}" data-dpreset="month">Ce mois</button>
              <button class="pill ${dashFilter.preset === '30d' ? 'active' : ''}" data-dpreset="30d">30 jours</button>
              <button class="pill ${dashFilter.preset === 'all' ? 'active' : ''}" data-dpreset="all">Tout</button>
            </div>
          </div>
        </div>

        <!-- KPIs Principaux : CA Journée en cours + CA Période + Stock IAS 2 + Créances -->
        <div class="grid-4">
          <div class="kpi-card" style="border-left:4px solid var(--success);">
            <div class="kpi-top">
              <span class="kpi-label">CA Journée en Cours (${F.formatDate(today)})</span>
              <div class="kpi-icon green">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
            </div>
            <div class="kpi-value money text-success">${fmt(todayRevenueTTC)}</div>
            <div class="kpi-sub">${todayInvoices.length} vente(s) · HT : ${fmt(todayRevenueHT)} · Encaissé : <strong>${fmt(todayCollected)}</strong></div>
          </div>

          <div class="kpi-card" style="border-left:4px solid var(--primary);">
            <div class="kpi-top">
              <span class="kpi-label">CA de la Période Sélectionnée</span>
              <div class="kpi-icon blue">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
              </div>
            </div>
            <div class="kpi-value money text-primary">${fmt(periodRevenueTTC)}</div>
            <div class="kpi-sub">${F.esc(periodLabel)} · ${periodInvoices.length} vente(s) · Encaissé : <strong>${fmt(periodCollected)}</strong></div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Valeur du Stock (${F.esc(method)})</span>
              <div class="kpi-icon purple">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
              </div>
            </div>
            <div class="kpi-value money">${fmt(totalStockValue)}</div>
            <div class="kpi-sub">${state.products.length} réf. · ${F.formatNumber(totalUnits)} unités · Alertes min : <strong>${lowStockProducts.length}</strong></div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Créances Clients (Crédit)</span>
              <div class="kpi-icon ${overdueAmount > 0 ? 'red' : 'amber'}">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
            </div>
            <div class="kpi-value money ${overdueAmount > 0 ? 'text-danger' : ''}">${fmt(aging.totalReceivables)}</div>
            <div class="kpi-sub">${overdueAmount > 0 ? `Dont <strong class="text-danger">${fmt(overdueAmount)}</strong> échu(s)` : 'Aucune créance en retard'} · TVA période : ${fmt(periodVAT)}</div>
          </div>
        </div>

        <!-- Ligne centrale : Balance âgée + Alertes Stock -->
        <div class="grid-12">
          <div class="card col-7">
            <div class="card-header">
              <div>
                <div class="card-title">Balance Âgée des Comptes Clients</div>
                <div class="text-muted" style="font-size:12px;">Répartition des créances ouvertes par ancienneté de retard</div>
              </div>
              <button class="btn btn-soft-primary btn-sm" data-nav="customers">Gérer les créances →</button>
            </div>
            <div class="card-body">
              <div class="bar-chart">
                ${agingBars.map(b => {
                  const pct = aging.totalReceivables > 0 ? Math.max(b.val > 0 ? 10 : 0, Math.round((b.val / maxBar) * 100)) : 0;
                  return `
                    <div class="bar-col">
                      <div class="bar-val money">${b.val > 0 ? fmt(b.val) : '—'}</div>
                      <div class="bar-track">
                        <div class="bar-fill" style="height:${pct}%;background:${b.color};"></div>
                      </div>
                      <div class="bar-label">${F.esc(b.label)}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <div class="card col-5">
            <div class="card-header">
              <div class="card-title">Alertes Stock Minimum (${lowStockProducts.length})</div>
              <button class="btn btn-ghost btn-sm" data-nav="stock">Réapprovisionner →</button>
            </div>
            <div class="card-body">
              ${lowStockProducts.length === 0
                ? '<div class="text-muted" style="padding:20px 0;text-align:center;">Tous les produits sont au-dessus de leur seuil minimum.</div>'
                : `<div class="stack-sm">
                    ${lowStockProducts.slice(0, 5).map(p => `
                      <div class="row-between" style="padding:8px 10px;border-radius:6px;background:var(--bg-subtle);border:1px solid var(--border);cursor:pointer;" data-open-product="${F.esc(p.id)}">
                        <div style="min-width:0;">
                          <div class="font-semibold truncate" style="font-size:13px;">${F.esc(p.name)}</div>
                          <div class="text-muted" style="font-size:11.5px;">SKU ${F.esc(p.sku)} · Seuil min : ${p.minStock}</div>
                        </div>
                        <span class="badge ${p.stockQty <= 0 ? 'badge-danger' : 'badge-warning'}">${p.stockQty} ${F.esc(p.unit)}</span>
                      </div>
                    `).join('')}
                  </div>`
              }
            </div>
          </div>
        </div>

        <!-- Arrêtés & Écarts de Caisse par Personne + Échéances Fournisseurs -->
        <div class="grid-12">
          <div class="card col-7">
            <div class="card-header">
              <div>
                <div class="card-title">Versements & Écarts de Caisse par Personne</div>
                <div class="text-muted" style="font-size:12px;">
                  Encaissé : <strong>${fmt(cashierRecon.totalCollected)}</strong> · Versé : <strong class="text-success">${fmt(cashierRecon.totalDeposited)}</strong> · Écart net : <strong class="${cashierRecon.netVariance < 0 ? 'text-danger' : (cashierRecon.netVariance > 0 ? 'text-info' : 'text-success')}">${cashierRecon.netVariance > 0 ? '+' : ''}${fmt(cashierRecon.netVariance)}</strong>
                </div>
              </div>
              <button class="btn btn-soft-primary btn-sm" data-nav="cash_deposits">Saisir versement →</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Opérateur</th>
                    <th class="text-right">Encaissé</th>
                    <th class="text-right">Versé</th>
                    <th class="text-right">Écart</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  ${cashierRecon.rows.length === 0
                    ? '<tr><td colspan="5" class="text-center text-muted" style="padding:20px;">Aucune opération caisse sur la période.</td></tr>'
                    : cashierRecon.rows.map(r => {
                        const vc = r.variance < 0 ? 'text-danger' : (r.variance > 0 ? 'text-info' : 'text-success');
                        const b = r.variance < 0 ? '<span class="badge badge-danger">Manquant</span>' : (r.variance > 0 ? '<span class="badge badge-info">Excédent</span>' : '<span class="badge badge-success">Conforme</span>');
                        return `
                          <tr>
                            <td class="font-semibold">${F.esc(r.user)} <span class="text-muted" style="font-size:11px;">(${F.esc(r.roleLabel)})</span></td>
                            <td class="text-right money">${fmt(r.collectedTotal)}</td>
                            <td class="text-right money text-success">${fmt(r.depositedTotal)}</td>
                            <td class="text-right money font-bold ${vc}">${r.variance > 0 ? '+' : ''}${fmt(r.variance)}</td>
                            <td>${b}</td>
                          </tr>
                        `;
                      }).join('')
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="card col-5">
            <div class="card-header">
              <div>
                <div class="card-title">Factures Fournisseurs Échues (${overdueSupInvoices.length})</div>
                <div class="text-muted" style="font-size:12px;">Total échu à relancer / régler : <strong class="${overdueSupTotal > 0 ? 'text-danger' : 'text-success'}">${fmt(overdueSupTotal)}</strong></div>
              </div>
              <button class="btn btn-ghost btn-sm" data-nav="suppliers">Comptes 401 →</button>
            </div>
            <div class="card-body">
              ${overdueSupInvoices.length === 0
                ? '<div class="text-muted" style="padding:18px 0;text-align:center;">Aucune facture fournisseur en retard d\'échéance.</div>'
                : `<div class="stack-sm">
                    ${overdueSupInvoices.slice(0, 4).map(inv => {
                      const late = F.daysBetween(inv.dueDate, today);
                      return `
                        <div class="row-between" style="padding:8px 10px;border-radius:6px;background:var(--danger-soft);border:1px solid var(--danger-border);">
                          <div style="min-width:0;">
                            <div class="font-semibold truncate" style="font-size:13px;">${F.esc(inv.supplierName)}</div>
                            <div class="text-muted mono" style="font-size:11px;">${F.esc(inv.number)} · Éch. ${F.formatDate(inv.dueDate)} (Retard ${late}j)</div>
                          </div>
                          <strong class="money text-danger">${fmt(inv.balanceDue)}</strong>
                        </div>
                      `;
                    }).join('')}
                  </div>`
              }
            </div>
          </div>
        </div>

        <!-- Ventes sur la période + Widgets Extensions -->
        <div class="grid-12">
          <div class="card ${extWidgets.length > 0 ? 'col-7' : 'col-12'}" style="${extWidgets.length === 0 ? 'grid-column:span 12;' : ''}">
            <div class="card-header">
              <div>
                <div class="card-title">Ventes sur la période (${periodInvoices.length})</div>
                <div class="text-muted" style="font-size:12px;">HT : ${fmt(periodRevenueHT)} · TVA : ${fmt(periodVAT)} · TTC : ${fmt(periodRevenueTTC)}</div>
              </div>
              <button class="btn btn-ghost btn-sm" data-nav="sales">Liste des ventes →</button>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>N° Pièce</th>
                    <th>Client</th>
                    <th>Date</th>
                    <th class="text-right">Total TTC</th>
                    <th class="text-right">Reste dû</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  ${periodInvoices.length === 0
                    ? '<tr><td colspan="6" class="text-center text-muted" style="padding:24px;">Aucune vente enregistrée sur cet intervalle de dates.</td></tr>'
                    : periodInvoices.slice(0, 8).map(inv => {
                        const st = F.getInvoiceStatusInfo(inv);
                        return `
                          <tr>
                            <td class="mono font-semibold">${F.esc(inv.number)}</td>
                            <td>${F.esc(inv.customerName)}</td>
                            <td>${F.formatDate(inv.date)}</td>
                            <td class="text-right money font-semibold">${fmt(inv.totalTTC)}</td>
                            <td class="text-right money ${inv.balanceDue > 0 ? 'text-danger font-semibold' : 'text-muted'}">${inv.balanceDue > 0 ? fmt(inv.balanceDue) : '0'}</td>
                            <td><span class="badge ${st.badge}">${F.esc(st.label)}</span></td>
                          </tr>
                        `;
                      }).join('')
                  }
                </tbody>
              </table>
            </div>
          </div>

          ${extWidgets.length > 0 ? `
            <div class="col-5 stack-md">
              ${extWidgets.map(w => `
                <div class="card">
                  <div class="card-header">
                    <div class="card-title">${F.esc(w.data.title)}</div>
                    ${w.data.badge || ''}
                  </div>
                  <div class="card-body">${w.data.html}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;

    container.querySelector('#dash-from').addEventListener('change', (e) => {
      dashFilter.dateFrom = e.target.value;
      dashFilter.preset = 'custom';
      render(container);
    });
    container.querySelector('#dash-to').addEventListener('change', (e) => {
      dashFilter.dateTo = e.target.value;
      dashFilter.preset = 'custom';
      render(container);
    });
    container.querySelectorAll('[data-dpreset]').forEach(btn => {
      btn.addEventListener('click', () => {
        applyPreset(btn.dataset.dpreset);
        render(container);
      });
    });

    container.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => global.Gestock.App.navigate(btn.dataset.nav));
    });

    container.querySelectorAll('[data-open-product]').forEach(el => {
      el.addEventListener('click', () => global.Gestock.Modules.Products.openProductSheet(el.dataset.openProduct));
    });
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Dashboard = { render };
})(window);
