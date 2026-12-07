/**
 * GeStock Pro — Module Versements & Écarts de Caisse par Personne
 * Permet d'enregistrer les versements des opérateurs ayant tenu la caisse
 * (montant inférieur, égal ou supérieur à l'encaissé) et fait ressortir les écarts par personne.
 */
(function (global) {
  'use strict';

  const filterState = {
    dateFrom: '',
    dateTo: ''
  };

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const canCreate = Store.hasPermission('cash_deposits:create');
    const canDelete = Store.hasPermission('cash_deposits:delete');

    const recon = Store.getCashierReconciliation({
      dateFrom: filterState.dateFrom,
      dateTo: filterState.dateTo
    });

    const deposits = (state.cashDeposits || []).filter(d => {
      if (filterState.dateFrom && d.date < filterState.dateFrom) return false;
      if (filterState.dateTo && d.date > filterState.dateTo) return false;
      return true;
    });

    container.innerHTML = `
      <div class="stack-lg">
        <!-- KPIs Globaux Caisse vs Versements -->
        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Encaissé (Caisses)</div>
            <div class="kpi-value money text-primary">${fmt(recon.totalCollected)}</div>
            <div class="kpi-sub">Ventes comptant, acomptes & règlements</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Versé par les Opérateurs</div>
            <div class="kpi-value money text-success">${fmt(recon.totalDeposited)}</div>
            <div class="kpi-sub">${deposits.length} versement(s) enregistré(s)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Manquants de Caisse (−)</div>
            <div class="kpi-value money ${recon.totalShortage > 0 ? 'text-danger' : 'text-muted'}">${recon.totalShortage > 0 ? '−' + fmt(recon.totalShortage) : fmt(0)}</div>
            <div class="kpi-sub">Versements inférieurs aux encaissements</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Excédents (+) · Écart Net Global</div>
            <div class="kpi-value money ${recon.netVariance < 0 ? 'text-danger' : (recon.netVariance > 0 ? 'text-info' : 'text-success')}">${recon.netVariance > 0 ? '+' : ''}${fmt(recon.netVariance)}</div>
            <div class="kpi-sub">Excédents cumulés : <strong class="text-info">+${fmt(recon.totalSurplus)}</strong></div>
          </div>
        </div>

        <!-- Filtre période & Actions -->
        <div class="card card-body-tight">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div class="row" style="flex-wrap:wrap;gap:8px;">
              <span class="font-semibold" style="font-size:13px;">Période :</span>
              <input type="date" class="input" id="cd-from" value="${F.esc(filterState.dateFrom)}" style="width:146px;padding:6px 8px;" />
              <span class="text-muted">au</span>
              <input type="date" class="input" id="cd-to" value="${F.esc(filterState.dateTo)}" style="width:146px;padding:6px 8px;" />
              <button class="btn btn-ghost btn-sm" id="cd-reset-period">Toutes dates</button>
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="cd-export-csv">Exporter CSV</button>
              ${canCreate ? '<button class="btn btn-primary" id="cd-new-deposit">+ Enregistrer un Versement de Caisse</button>' : ''}
            </div>
          </div>
        </div>

        <!-- Tableau Synthèse des Écarts par Personne -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Situation & Écarts de Caisse par Personne</div>
              <div class="text-muted" style="font-size:12px;">Comparaison entre les montants encaissés et les montants effectivement versés par chaque opérateur (Écart = Versé − Encaissé).</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Personne (Caissier / Opérateur)</th>
                  <th>Rôle</th>
                  <th class="text-right">Encaissé Espèces</th>
                  <th class="text-right">Autres Modes</th>
                  <th class="text-right">Total Encaissé</th>
                  <th class="text-right">Total Versé</th>
                  <th class="text-right">Écart Constaté</th>
                  <th>Statut</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${recon.rows.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucune activité caisse sur la période.</td></tr>' : recon.rows.map(r => {
                  const statusBadge = r.variance < 0
                    ? '<span class="badge badge-danger">Manquant</span>'
                    : (r.variance > 0 ? '<span class="badge badge-info">Excédent</span>' : '<span class="badge badge-success">Conforme (0)</span>');
                  const varClass = r.variance < 0 ? 'text-danger' : (r.variance > 0 ? 'text-info' : 'text-success');
                  return `
                    <tr>
                      <td class="font-bold">${F.esc(r.user)}</td>
                      <td><span class="badge badge-neutral">${F.esc(r.roleLabel)}</span></td>
                      <td class="text-right money">${fmt(r.collectedCash)}</td>
                      <td class="text-right money text-secondary">${fmt(r.collectedOther)}</td>
                      <td class="text-right money font-semibold">${fmt(r.collectedTotal)}</td>
                      <td class="text-right money font-semibold text-success">${fmt(r.depositedTotal)}</td>
                      <td class="text-right money font-bold ${varClass}" style="font-size:14px;">${r.variance > 0 ? '+' : ''}${fmt(r.variance)}</td>
                      <td>${statusBadge}</td>
                      <td class="text-right">
                        ${canCreate ? `<button class="btn btn-soft-primary btn-sm" data-dep-user="${F.esc(r.user)}">+ Verser</button>` : '—'}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot>
                <tr style="background:var(--bg-subtle);font-weight:700;">
                  <td colspan="4">TOTAUX GLOBAUX</td>
                  <td class="text-right money">${fmt(recon.totalCollected)}</td>
                  <td class="text-right money text-success">${fmt(recon.totalDeposited)}</td>
                  <td class="text-right money ${recon.netVariance < 0 ? 'text-danger' : (recon.netVariance > 0 ? 'text-info' : 'text-success')}">${recon.netVariance > 0 ? '+' : ''}${fmt(recon.netVariance)}</td>
                  <td colspan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Journal détaillé des Versements Enregistrés -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">Journal des Versements de Caisse (${deposits.length})</div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>N° Bordereau</th>
                  <th>Date</th>
                  <th>Opérateur Caisse</th>
                  <th>Mode de Remise</th>
                  <th>Référence</th>
                  <th class="text-right">Montant Versé</th>
                  <th class="text-right">Écart à la Remise</th>
                  <th>Observations</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${deposits.length === 0 ? '<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">Aucun versement enregistré sur cette période.</td></tr>' : deposits.map(d => {
                  const vc = d.variance < 0 ? 'text-danger' : (d.variance > 0 ? 'text-info' : 'text-success');
                  return `
                    <tr>
                      <td class="mono font-bold">${F.esc(d.number)}</td>
                      <td>${F.formatDate(d.date)}</td>
                      <td class="font-semibold">${F.esc(d.user)}</td>
                      <td><span class="badge badge-neutral">${F.esc(d.method)}</span></td>
                      <td class="mono text-muted">${F.esc(d.reference || '—')}</td>
                      <td class="text-right money font-bold text-success">${fmt(d.amountDeposited)}</td>
                      <td class="text-right money font-bold ${vc}">${d.variance > 0 ? '+' : ''}${fmt(d.variance)}</td>
                      <td class="text-muted" style="max-width:220px;">${F.esc(d.notes || '—')}</td>
                      <td class="text-right">
                        <button class="btn btn-soft-primary btn-sm" data-print-dep="${F.esc(d.id)}">A4</button>
                        ${canDelete ? `<button class="btn btn-soft-danger btn-sm" data-del-dep="${F.esc(d.id)}">Supprimer</button>` : ''}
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

    container.querySelector('#cd-from').addEventListener('change', (e) => { filterState.dateFrom = e.target.value; render(container); });
    container.querySelector('#cd-to').addEventListener('change', (e) => { filterState.dateTo = e.target.value; render(container); });
    container.querySelector('#cd-reset-period').addEventListener('click', () => { filterState.dateFrom = ''; filterState.dateTo = ''; render(container); });

    const newBtn = container.querySelector('#cd-new-deposit');
    if (newBtn) newBtn.addEventListener('click', () => openDepositModal(null));
    container.querySelectorAll('[data-dep-user]').forEach(btn => btn.addEventListener('click', () => openDepositModal(btn.dataset.depUser)));

    container.querySelectorAll('[data-print-dep]').forEach(btn => btn.addEventListener('click', () => {
      const d = (state.cashDeposits || []).find(x => x.id === btn.dataset.printDep);
      if (d) printCashDepositA4(d, state.settings);
    }));

    container.querySelectorAll('[data-del-dep]').forEach(btn => btn.addEventListener('click', () => {
      const d = (state.cashDeposits || []).find(x => x.id === btn.dataset.delDep);
      if (!d) return;
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer un versement de caisse',
        itemName: `${d.number} (${d.user} — ${fmt(d.amountDeposited)})`,
        impactText: 'Ce versement sera retiré et l\'écart de caisse de cet opérateur sera recalculé automatiquement.',
        onConfirm: () => {
          Store.deleteCashDeposit(d.id);
          global.Gestock.App.toast(`Versement ${d.number} supprimé.`, 'info');
          render(container);
        }
      });
    }));

    container.querySelector('#cd-export-csv').addEventListener('click', () => {
      global.Gestock.CsvExport.downloadCSV(
        `ecarts-versements-caisse-${F.todayISO()}.csv`,
        ['Personne', 'Role', 'EncaisseEspeces', 'AutresModes', 'TotalEncaisse', 'TotalVerse', 'Ecart'],
        recon.rows.map(r => [r.user, r.roleLabel, r.collectedCash, r.collectedOther, r.collectedTotal, r.depositedTotal, r.variance])
      );
      global.Gestock.App.toast('Synthèse des écarts de caisse exportée en CSV.', 'success');
    });
  }

  function openDepositModal(preselectedUser) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const recon = Store.getCashierReconciliation({});
    const userNames = Array.from(new Set([
      ...(state.users || []).map(u => u.name),
      ...recon.rows.map(r => r.user)
    ]));
    const selected = preselectedUser || userNames[0] || '';

    function getExpectedFor(uName) {
      const row = recon.rows.find(r => r.user === uName) || { collectedTotal: 0, depositedTotal: 0 };
      return {
        collected: row.collectedTotal,
        deposited: row.depositedTotal,
        remaining: row.collectedTotal - row.depositedTotal
      };
    }

    const initExp = getExpectedFor(selected);

    const body = `
      <form id="cash-dep-form" class="stack-md">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Personne ayant tenu la caisse *</label>
            <select class="select" name="user" id="dep-user-sel" required>
              ${userNames.map(u => `<option value="${F.esc(u)}" ${u === selected ? 'selected' : ''}>${F.esc(u)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date du versement *</label>
            <input type="date" class="input" name="date" value="${F.todayISO()}" required />
          </div>
        </div>

        <!-- Synthèse en direct de l'opérateur -->
        <div class="grid-3" id="dep-person-stats">
          <div class="spec-item"><div class="spec-label">Total encaissé</div><div class="spec-value money" id="dep-stat-col">${fmt(initExp.collected)}</div></div>
          <div class="spec-item"><div class="spec-label">Déjà versé</div><div class="spec-value money text-success" id="dep-stat-dep">${fmt(initExp.deposited)}</div></div>
          <div class="spec-item"><div class="spec-label">Attendu en caisse</div><div class="spec-value money text-primary" id="dep-stat-rem">${fmt(initExp.remaining)}</div></div>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Montant effectivement versé (${F.esc(state.settings.finance.currencySymbol)}) *</label>
            <input type="text" inputmode="numeric" class="input num font-bold" name="amountDeposited" id="dep-amount-inp" value="${initExp.remaining > 0 ? initExp.remaining : ''}" placeholder="Saisir le montant versé..." required autocomplete="off" />
            <div class="form-hint">Peut être inférieur (manquant), égal ou supérieur (excédent) au montant attendu.</div>
          </div>
          <div class="form-group">
            <label class="form-label">Mode de remise / dépôt</label>
            <select class="select" name="method">
              <option value="Remise Coffre Espèces">Remise Coffre Espèces</option>
              <option value="Dépôt Banque">Dépôt Banque</option>
              <option value="Transfert Mobile Money (Wave / OM)">Transfert Mobile Money (Wave / OM)</option>
              <option value="Remise Mixte (Espèces + Mobile)">Remise Mixte (Espèces + Mobile)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Référence bordereau</label>
            <input type="text" class="input mono" name="reference" placeholder="Ex: BRD-2026-012" />
          </div>
          <div class="form-group">
            <label class="form-label">Écart calculé en direct</label>
            <div class="input font-bold" id="dep-live-variance" style="background:var(--bg-subtle);">0 FCFA (Conforme)</div>
          </div>
          <div class="form-group span-2">
            <label class="form-label">Observations / Justification de l'écart</label>
            <input type="text" class="input" name="notes" placeholder="Ex: Comptage contradictoire fin de journée..." />
          </div>
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: 'Enregistrer un Versement de Caisse',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="dep-cancel">Annuler</button>
        <button type="submit" form="cash-dep-form" class="btn btn-primary">Valider le versement</button>
      `,
      onMount(modalEl) {
        const uSel = modalEl.querySelector('#dep-user-sel');
        const amtInp = modalEl.querySelector('#dep-amount-inp');
        const varBox = modalEl.querySelector('#dep-live-variance');
        const colEl = modalEl.querySelector('#dep-stat-col');
        const depEl = modalEl.querySelector('#dep-stat-dep');
        const remEl = modalEl.querySelector('#dep-stat-rem');

        function updateLiveVariance() {
          const exp = getExpectedFor(uSel.value);
          colEl.textContent = fmt(exp.collected);
          depEl.textContent = fmt(exp.deposited);
          remEl.textContent = fmt(exp.remaining);
          const entered = Number(String(amtInp.value || '').replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
          const diff = entered - exp.remaining;
          if (diff < 0) {
            varBox.textContent = `Manquant : ${fmt(diff)}`;
            varBox.style.color = 'var(--danger)';
            varBox.style.background = 'var(--danger-soft)';
          } else if (diff > 0) {
            varBox.textContent = `Excédent : +${fmt(diff)}`;
            varBox.style.color = 'var(--info)';
            varBox.style.background = 'var(--info-soft)';
          } else {
            varBox.textContent = `Conforme : ${fmt(0)}`;
            varBox.style.color = 'var(--success)';
            varBox.style.background = 'var(--success-soft)';
          }
        }

        uSel.addEventListener('change', () => {
          const exp = getExpectedFor(uSel.value);
          amtInp.value = exp.remaining > 0 ? String(exp.remaining) : '';
          updateLiveVariance();
        });
        amtInp.addEventListener('input', updateLiveVariance);
        updateLiveVariance();

        modalEl.querySelector('#dep-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#cash-dep-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const cleanAmt = Number(String(fd.get('amountDeposited') || '').replace(/[^\d.,]/g, '').replace(',', '.'));
          const exp = getExpectedFor(fd.get('user'));
          const diff = cleanAmt - exp.remaining;

          global.Gestock.App.confirmAction({
            title: 'Confirmer le versement de caisse',
            message: `Enregistrer ce versement pour ${fd.get('user')} ?`,
            details: [
              { label: 'Opérateur', value: fd.get('user') },
              { label: 'Attendu en caisse', value: fmt(exp.remaining) },
              { label: 'Montant versé', value: fmt(cleanAmt) },
              { label: 'Écart constaté', value: diff < 0 ? `Manquant (${fmt(diff)})` : (diff > 0 ? `Excédent (+${fmt(diff)})` : 'Conforme (0)') }
            ],
            confirmLabel: 'Confirmer le versement',
            onConfirm: () => {
              try {
                const dep = Store.recordCashDeposit({
                  user: fd.get('user'),
                  date: fd.get('date'),
                  amountDeposited: cleanAmt,
                  method: fd.get('method'),
                  reference: fd.get('reference'),
                  notes: fd.get('notes')
                });
                global.Gestock.App.closeModal();
                global.Gestock.App.toast(`Versement ${dep.number} enregistré.`, 'success');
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

  function printCashDepositA4(dep, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const statusTxt = dep.variance < 0 ? 'MANQUANT DE CAISSE' : (dep.variance > 0 ? 'EXCÉDENT DE CAISSE' : 'CONFORME');
    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: 'BORDEREAU DE VERSEMENT DE CAISSE',
          number: dep.number,
          metaHtml: `Date : <strong>${F.formatDate(dep.date)}</strong>`
        })}
        <table class="print-table">
          <tbody>
            <tr><th>Opérateur ayant tenu la caisse</th><td><strong>${F.esc(dep.user)}</strong></td></tr>
            <tr><th>Mode de remise</th><td>${F.esc(dep.method)} ${dep.reference ? '(Réf: ' + F.esc(dep.reference) + ')' : ''}</td></tr>
            <tr><th>Montant attendu en caisse</th><td style="text-align:right;">${fmt(dep.expectedAtDate)}</td></tr>
            <tr><th>Montant effectivement versé</th><td style="text-align:right;font-size:15px;"><strong>${fmt(dep.amountDeposited)}</strong></td></tr>
            <tr><th>Écart constaté (${statusTxt})</th><td style="text-align:right;font-weight:800;color:${dep.variance < 0 ? '#dc2626' : (dep.variance > 0 ? '#0284c7' : '#059669')};">${dep.variance > 0 ? '+' : ''}${fmt(dep.variance)}</td></tr>
            <tr><th>Observations</th><td>${F.esc(dep.notes || '—')}</td></tr>
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:48px;font-size:11.5px;">
          <div>Signature Caissier (${F.esc(dep.user)})</div>
          <div>Visa Contrôleur / Direction (${F.esc(dep.recordedBy || '')})</div>
        </div>
        ${global.Gestock.Print.renderPrintFooter({ operatorName: dep.recordedBy || dep.user, operationDateTime: dep.timestamp || dep.date, settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.CashDeposits = { render, openDepositModal, printCashDepositA4 };
})(window);
