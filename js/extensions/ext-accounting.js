/**
 * Extension 3 : Export Comptable SYSCOHADA / IFRS (Écritures Ventes, TVA 18%, Règlements)
 */
(function (global) {
  'use strict';

  function buildJournalEntries(state, cfg) {
    const salesAcc = cfg.salesAccount || '701';
    const vatAcc = cfg.vatAccount || '4431';
    const clientAcc = cfg.clientAccount || '411';
    const rows = [];

    state.invoices.forEach((inv) => {
      // Débit 411 Client (TTC)
      rows.push({
        date: inv.date,
        journal: 'VT',
        piece: inv.number,
        compte: clientAcc,
        tiers: inv.customerName,
        libelle: `Facture ${inv.number} — ${inv.customerName}`,
        debit: inv.totalTTC,
        credit: 0
      });
      // Crédit 701 Ventes (HT)
      rows.push({
        date: inv.date,
        journal: 'VT',
        piece: inv.number,
        compte: salesAcc,
        tiers: '',
        libelle: `Ventes marchandises ${inv.number}`,
        debit: 0,
        credit: inv.totalHT
      });
      // Crédit 4431 TVA facturée
      if (inv.totalVAT > 0) {
        rows.push({
          date: inv.date,
          journal: 'VT',
          piece: inv.number,
          compte: vatAcc,
          tiers: '',
          libelle: `TVA facturée ${inv.number}`,
          debit: 0,
          credit: inv.totalVAT
        });
      }
    });

    state.payments.forEach((pay) => {
      const pm = state.settings.pos.paymentMethods.find(m => m.id === pay.method);
      const treasAcc = (pm && pm.accountCode) || '571';
      rows.push({
        date: pay.date,
        journal: treasAcc.startsWith('57') ? 'CA' : 'BQ',
        piece: pay.receiptNumber,
        compte: treasAcc,
        tiers: '',
        libelle: `Encaissement ${pay.methodLabel} — ${pay.customerName}`,
        debit: pay.amount,
        credit: 0
      });
      rows.push({
        date: pay.date,
        journal: treasAcc.startsWith('57') ? 'CA' : 'BQ',
        piece: pay.receiptNumber,
        compte: clientAcc,
        tiers: pay.customerName,
        libelle: `Règlement client ${pay.receiptNumber}`,
        debit: 0,
        credit: pay.amount
      });
    });

    (state.creditNotes || []).forEach((cn) => {
      rows.push({
        date: cn.date,
        journal: 'VT',
        piece: cn.number,
        compte: salesAcc,
        tiers: '',
        libelle: `Avoir ventes ${cn.number} (sur ${cn.invoiceNumber})`,
        debit: cn.totalHT,
        credit: 0
      });
      if (cn.totalVAT > 0) {
        rows.push({
          date: cn.date,
          journal: 'VT',
          piece: cn.number,
          compte: vatAcc,
          tiers: '',
          libelle: `Régularisation TVA avoir ${cn.number}`,
          debit: cn.totalVAT,
          credit: 0
        });
      }
      rows.push({
        date: cn.date,
        journal: 'VT',
        piece: cn.number,
        compte: clientAcc,
        tiers: cn.customerName,
        libelle: `Avoir client ${cn.number} — ${cn.customerName}`,
        debit: 0,
        credit: cn.totalTTC
      });
    });

    (state.supplierInvoices || []).forEach((sinv) => {
      rows.push({
        date: sinv.date,
        journal: 'AC',
        piece: sinv.number,
        compte: '601',
        tiers: '',
        libelle: `Achat marchandises ${sinv.supplierRef || sinv.number}`,
        debit: sinv.totalHT,
        credit: 0
      });
      if (sinv.totalVAT > 0) {
        rows.push({
          date: sinv.date,
          journal: 'AC',
          piece: sinv.number,
          compte: '4452',
          tiers: '',
          libelle: `TVA récupérable ${sinv.number}`,
          debit: sinv.totalVAT,
          credit: 0
        });
      }
      rows.push({
        date: sinv.date,
        journal: 'AC',
        piece: sinv.number,
        compte: '401',
        tiers: sinv.supplierName,
        libelle: `Facture fournisseur ${sinv.number} — ${sinv.supplierName}`,
        debit: 0,
        credit: sinv.totalTTC
      });
    });

    (state.supplierPayments || []).forEach((spay) => {
      const pm = state.settings.pos.paymentMethods.find(m => m.id === spay.method);
      const treasAcc = (pm && pm.accountCode) || '521';
      rows.push({
        date: spay.date,
        journal: treasAcc.startsWith('57') ? 'CA' : 'BQ',
        piece: spay.receiptNumber,
        compte: '401',
        tiers: spay.supplierName,
        libelle: `Règlement fournisseur ${spay.receiptNumber}`,
        debit: spay.amount,
        credit: 0
      });
      rows.push({
        date: spay.date,
        journal: treasAcc.startsWith('57') ? 'CA' : 'BQ',
        piece: spay.receiptNumber,
        compte: treasAcc,
        tiers: '',
        libelle: `Décaissement ${spay.methodLabel} — ${spay.supplierName}`,
        debit: 0,
        credit: spay.amount
      });
    });

    return rows.sort((a, b) => a.date.localeCompare(b.date));
  }

  global.Gestock.Extensions.register({
    id: 'ext-accounting',
    name: 'Export Comptable SYSCOHADA / IFRS',
    version: '1.0.0',
    category: 'Finance & Comptabilité',
    author: 'GeStock Core',
    description: 'Génération automatique du brouillard comptable équilibré (411 Clients, 701 Ventes, 4431 TVA, 571/521 Trésorerie) exportable en CSV.',
    defaultEnabled: true,

    renderWorkspace(container, sdk) {
      const state = sdk.store.getState();
      const F = sdk.format;
      const cfg = sdk.getConfig();
      const entries = buildJournalEntries(state, cfg);
      const totalD = entries.reduce((s, e) => s + Number(e.debit || 0), 0);
      const totalC = entries.reduce((s, e) => s + Number(e.credit || 0), 0);

      container.innerHTML = `
        <div class="stack-md">
          <div class="row-between">
            <div>
              <div class="card-title">Brouillard des Écritures Comptables (SYSCOHADA / IFRS)</div>
              <div class="text-muted" style="font-size:12.5px;">Contrôle d'équilibre : Débit <strong>${F.formatMoney(totalD)}</strong> = Crédit <strong>${F.formatMoney(totalC)}</strong> ${totalD === totalC ? '<span class="badge badge-success">Équilibré</span>' : '<span class="badge badge-danger">Écart</span>'}</div>
            </div>
            <button class="btn btn-primary" id="btn-export-syscohada">Exporter CSV (Sage / Excel)</button>
          </div>

          <div class="table-wrap card">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Jnl</th>
                  <th>Pièce</th>
                  <th>Compte</th>
                  <th>Tiers</th>
                  <th>Libellé</th>
                  <th class="text-right">Débit</th>
                  <th class="text-right">Crédit</th>
                </tr>
              </thead>
              <tbody>
                ${entries.map(e => `
                  <tr>
                    <td>${F.formatDate(e.date)}</td>
                    <td><span class="badge badge-neutral">${F.esc(e.journal)}</span></td>
                    <td class="mono">${F.esc(e.piece)}</td>
                    <td class="mono font-bold">${F.esc(e.compte)}</td>
                    <td>${F.esc(e.tiers)}</td>
                    <td>${F.esc(e.libelle)}</td>
                    <td class="text-right num">${e.debit ? F.formatMoney(e.debit) : ''}</td>
                    <td class="text-right num">${e.credit ? F.formatMoney(e.credit) : ''}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      const btn = container.querySelector('#btn-export-syscohada');
      if (btn) {
        btn.addEventListener('click', () => {
          sdk.csv.downloadCSV(
            `journal-comptable-syscohada-${F.todayISO()}.csv`,
            ['Date', 'Journal', 'Piece', 'Compte', 'Tiers', 'Libelle', 'Debit', 'Credit', 'Devise'],
            entries.map(e => [e.date, e.journal, e.piece, e.compte, e.tiers, e.libelle, e.debit, e.credit, state.settings.finance.currencyCode])
          );
          sdk.toast('Export comptable CSV téléchargé.', 'success');
        });
      }
    }
  });
})(window);
