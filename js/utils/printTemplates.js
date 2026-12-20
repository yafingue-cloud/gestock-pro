/**
 * GeStock Pro — Modèles d'impression normalisés (Facture A4, Ticket 80mm, Reçu, Relevé Client)
 */
(function (global) {
  'use strict';

  function formatDateTimeFR(isoOrDate) {
    const d = isoOrDate ? new Date(isoOrDate.length === 10 ? isoOrDate + 'T09:00:00' : isoOrDate) : new Date();
    if (isNaN(d.getTime())) return String(isoOrDate || '');
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  /**
   * Pied de page normalisé obligatoire sur CHAQUE état imprimé :
   * - Personne ayant effectué l'opération + date et heure de l'opération
   * - Personne ayant initié l'impression + date et heure d'impression
   */
  function renderPrintFooter({ operatorName, operationDateTime, settings, compact = false } = {}) {
    const F = global.Gestock.Format;
    const Store = global.Gestock.Store;
    const printerUser = Store ? Store.getCurrentUser().name : 'Utilisateur';
    const opName = operatorName || printerUser;
    const opDT = formatDateTimeFR(operationDateTime);
    const printDT = formatDateTimeFR(new Date().toISOString());
    const st = settings || (Store ? Store.getState().settings : null);
    const compName = st && st.company ? st.company.name : 'GeStock Pro';
    const norm = st && st.finance ? st.finance.accountingStandard : 'IAS 2 / SYSCOHADA';

    if (compact) {
      return `
        <div style="margin-top:10px;padding-top:6px;border-top:1px dashed #000;font-size:9.5px;line-height:1.4;">
          <div>Opération par : <strong>${F.esc(opName)}</strong> (${F.esc(opDT)})</div>
          <div>Imprimé par : <strong>${F.esc(printerUser)}</strong> (${F.esc(printDT)})</div>
        </div>
      `;
    }

    return `
      <div class="no-break" style="margin-top:26px;padding-top:10px;border-top:1.5px solid #cbd5e1;font-size:10.5px;color:#475569;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;">
        <div>
          <div><strong>Opération réalisée par :</strong> ${F.esc(opName)}</div>
          <div><strong>Date &amp; heure de l'opération :</strong> ${F.esc(opDT)}</div>
        </div>
        <div style="text-align:right;">
          <div><strong>Impression initiée par :</strong> ${F.esc(printerUser)}</div>
          <div><strong>Imprimé le :</strong> ${F.esc(printDT)} · ${F.esc(compName)} (${F.esc(norm)})</div>
        </div>
      </div>
    `;
  }

  function getCompanyLogoUrl(settings) {
    const c = settings && settings.company;
    if (c && c.logoDataUrl) return c.logoDataUrl;
    return (global.Gestock.Defaults && global.Gestock.Defaults.DEFAULT_COMPANY_LOGO) || '';
  }

  /**
   * En-tête A4 normalisé avec Logo de la structure (utilisé sur TOUS les états A4)
   */
  function renderCompanyHeader(settings, { title = '', number = '', metaHtml = '', accentColor = '#1d4ed8', borderColor = '#0f172a' } = {}) {
    const F = global.Gestock.Format;
    const c = (settings && settings.company) || {};
    const logo = getCompanyLogoUrl(settings);
    return `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid ${borderColor};padding-bottom:12px;margin-bottom:15px;">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          ${logo ? `<img src="${logo}" alt="Logo" style="width:56px;height:56px;object-fit:contain;border-radius:8px;border:1px solid #e2e8f0;background:#fff;padding:2px;flex-shrink:0;" />` : ''}
          <div>
            <div style="font-size:18px;font-weight:800;color:#0f172a;line-height:1.15;">${F.esc(c.name || 'GeStock Pro')}</div>
            ${c.tagline ? `<div style="color:#475569;font-size:11px;margin-top:2px;">${F.esc(c.tagline)}</div>` : ''}
            <div style="margin-top:4px;font-size:10.5px;color:#334155;line-height:1.35;">
              ${F.esc(c.address || '')}${c.city ? ', ' + F.esc(c.city) : ''}${c.country ? ' — ' + F.esc(c.country) : ''}<br>
              Tél : ${F.esc(c.phone || '—')} ${c.email ? '· Email : ' + F.esc(c.email) : ''}<br>
              ${c.rccm ? 'RCCM : ' + F.esc(c.rccm) : ''} ${c.taxId ? '· ' + F.esc(c.taxId) : ''}
            </div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-size:16px;font-weight:800;color:${accentColor};">${F.esc(title)}</div>
          ${number ? `<div style="font-size:14px;font-weight:700;margin-top:2px;">${F.esc(number)}</div>` : ''}
          ${metaHtml ? `<div style="margin-top:4px;font-size:11px;color:#334155;line-height:1.4;">${metaHtml}</div>` : ''}
        </div>
      </div>
    `;
  }

  function triggerPrint(html) {
    const area = document.getElementById('print-area');
    if (!area) return;
    area.innerHTML = html;
    setTimeout(() => {
      global.print();
    }, 80);
  }

  function renderInvoiceA4(invoice, customer, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const status = F.getInvoiceStatusInfo(invoice);
    const fmt = (v) => F.formatMoney(v, settings);

    // Ventilation TVA par taux (norme fiscale internationale)
    const vatMap = {};
    invoice.items.forEach((it) => {
      const rate = Number(it.vatRate || 0);
      if (!vatMap[rate]) vatMap[rate] = { baseHT: 0, vat: 0 };
      vatMap[rate].baseHT += Number(it.netHT || 0);
      vatMap[rate].vat += Number(it.vatAmount || 0);
    });

    const rowsHtml = invoice.items.map((it) => `
      <tr>
        <td><strong>${F.esc(it.name)}</strong><br><span style="color:#64748b;font-size:10.5px;">SKU: ${F.esc(it.sku)}</span></td>
        <td style="text-align:right;">${it.qty}</td>
        <td style="text-align:right;">${fmt(it.unitPriceHT)}</td>
        <td style="text-align:right;">${it.discountPct ? it.discountPct + '%' : '—'}</td>
        <td style="text-align:right;">${it.vatRate}%</td>
        <td style="text-align:right;">${fmt(it.netHT)}</td>
        <td style="text-align:right;"><strong>${fmt(it.totalTTC)}</strong></td>
      </tr>
    `).join('');

    const vatRows = Object.keys(vatMap).sort((a, b) => b - a).map((rate) => `
      <tr>
        <td>TVA ${rate}%</td>
        <td style="text-align:right;">${fmt(vatMap[rate].baseHT)}</td>
        <td style="text-align:right;">${fmt(vatMap[rate].vat)}</td>
      </tr>
    `).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: invoice.docType === 'ticket' ? 'TICKET / FACTURE' : 'FACTURE',
          number: invoice.number,
          metaHtml: `Date : <strong>${F.formatDate(invoice.date)}</strong><br>Échéance : <strong>${F.formatDate(invoice.dueDate)}</strong><br>Mode : <strong>${invoice.saleType === 'credit' ? 'Vente à Crédit' : 'Comptant'}</strong> · Statut : <strong>${F.esc(status.label)}</strong>`
        })}

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;margin-bottom:14px;">
          <div style="font-size:10.5px;text-transform:uppercase;color:#64748b;font-weight:700;">Facturé à</div>
          <div style="font-size:14px;font-weight:700;margin-top:2px;">${F.esc(customer && !customer.isWalkIn ? customer.name : invoice.customerName)}</div>
          ${customer && !customer.isWalkIn ? `
            <div style="font-size:11.5px;color:#334155;margin-top:2px;">
              Code : ${F.esc(customer.code)} ${customer.taxId ? '· ' + F.esc(customer.taxId) : ''}<br>
              ${F.esc(customer.address || '')} ${customer.phone || invoice.customerPhone ? '· Tél: ' + F.esc(invoice.customerPhone || customer.phone) : ''}
            </div>
          ` : (invoice.customerPhone ? `<div style="font-size:11.5px;color:#334155;margin-top:2px;">Contact / Tél : <strong>${F.esc(invoice.customerPhone)}</strong></div>` : '')}
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th>Désignation</th>
              <th style="text-align:right;">Qté</th>
              <th style="text-align:right;">P.U. HT</th>
              <th style="text-align:right;">Rem.</th>
              <th style="text-align:right;">TVA</th>
              <th style="text-align:right;">Net HT</th>
              <th style="text-align:right;">Total TTC</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div style="display:flex;justify-content:space-between;gap:20px;margin-top:14px;" class="no-break">
          <div style="flex:1;">
            <div style="font-weight:700;font-size:11px;margin-bottom:4px;text-transform:uppercase;color:#475569;">Ventilation fiscale (TVA)</div>
            <table class="print-table" style="margin:0;">
              <thead><tr><th>Taux</th><th style="text-align:right;">Base HT</th><th style="text-align:right;">Montant TVA</th></tr></thead>
              <tbody>${vatRows}</tbody>
            </table>
            ${invoice.notes ? `<div style="margin-top:10px;font-size:11px;color:#475569;"><strong>Notes :</strong> ${F.esc(invoice.notes)}</div>` : ''}
          </div>
          <div style="width:270px;border:1px solid #cbd5e1;border-radius:6px;padding:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>Total Hors Taxes :</span><strong>${fmt(invoice.totalHT)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>Total TVA :</span><strong>${fmt(invoice.totalVAT)}</strong></div>
            <div style="display:flex;justify-content:space-between;padding-top:6px;border-top:2px solid #0f172a;font-size:15px;"><span>TOTAL TTC :</span><strong>${fmt(invoice.totalTTC)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-top:8px;color:#059669;"><span>Déjà réglé :</span><strong>${fmt(invoice.amountPaid)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-top:4px;color:${invoice.balanceDue > 0 ? '#dc2626' : '#059669'};font-size:13.5px;">
              <span>Reste à payer :</span><strong>${fmt(invoice.balanceDue)}</strong>
            </div>
          </div>
        </div>

        <div style="margin-top:18px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:10.5px;color:#64748b;text-align:center;">
          ${F.esc(c.invoiceFooter)}<br>
          ${F.esc(c.name)} — Capital : ${F.esc(c.capital)} — Norme : ${F.esc(settings.finance.accountingStandard)}
        </div>
        ${renderPrintFooter({ operatorName: invoice.user, operationDateTime: invoice.timestamp || invoice.date, settings })}
      </div>
    `;
  }

  function renderDeliveryNoteA4(invoice, customer, settings) {
    const F = global.Gestock.Format;
    const Store = global.Gestock.Store;
    const c = settings.company;
    const state = Store ? Store.getState() : { products: [] };
    const blNumber = 'BL-' + String(invoice.number || '').replace(/^(FAC|TKT|VNT)-?/i, '');
    const totalQty = (invoice.items || []).reduce((s, it) => s + Number(it.qty || 0), 0);

    const rowsHtml = (invoice.items || []).map((it, idx) => {
      const prod = (state.products || []).find(p => p.id === it.productId);
      const unit = it.unit || (prod && prod.unit) || 'PCE';
      const loc = prod && prod.location ? ` · Empl. ${F.esc(prod.location)}` : '';
      return `
        <tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td style="font-family:monospace;font-size:11px;">${F.esc(it.sku)}</td>
          <td><strong>${F.esc(it.name)}</strong>${loc ? `<div style="color:#64748b;font-size:10px;">${loc.slice(3)}</div>` : ''}</td>
          <td style="text-align:center;">${F.esc(unit)}</td>
          <td style="text-align:right;font-weight:700;font-size:13px;">${it.qty}</td>
          <td style="text-align:center;color:#94a3b8;">[ &nbsp;&nbsp; ] Conforme</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: 'BON DE LIVRAISON',
          number: blNumber,
          accentColor: '#0284c7',
          borderColor: '#0284c7',
          metaHtml: `Date livraison : <strong>${F.formatDate(F.todayISO())}</strong><br>Réf. Vente / Facture : <strong>${F.esc(invoice.number)}</strong> (${F.formatDate(invoice.date)})<br>Mode : <strong>${invoice.saleType === 'credit' ? 'Vente à Crédit' : 'Comptant'}</strong>`
        })}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;">
            <div style="font-size:10.5px;text-transform:uppercase;color:#64748b;font-weight:700;">Destinataire / Client Livré</div>
            <div style="font-size:14px;font-weight:800;margin-top:3px;">${F.esc(customer && !customer.isWalkIn ? customer.name : invoice.customerName)}</div>
            ${customer && !customer.isWalkIn ? `
              <div style="font-size:11.5px;color:#334155;margin-top:3px;">
                Code : <strong>${F.esc(customer.code)}</strong>${customer.phone || invoice.customerPhone ? ' · Tél : ' + F.esc(invoice.customerPhone || customer.phone) : ''}<br>
                ${customer.address ? 'Adresse : ' + F.esc(customer.address) : ''}
              </div>
            ` : `<div style="font-size:11.5px;color:#64748b;margin-top:2px;">${invoice.customerPhone ? 'Tél : <strong>' + F.esc(invoice.customerPhone) + '</strong> · ' : ''}Livraison comptoir / directe</div>`}
          </div>
          <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;padding:10px 14px;">
            <div style="font-size:10.5px;text-transform:uppercase;color:#0369a1;font-weight:700;">Récapitulatif Expédition</div>
            <div style="font-size:12.5px;margin-top:4px;line-height:1.55;">
              <div>Nombre de références : <strong>${(invoice.items || []).length} article(s)</strong></div>
              <div>Quantité totale livrée : <strong>${totalQty} unité(s)</strong></div>
              <div>Préparé par : <strong>${F.esc(invoice.user || 'Magasin')}</strong></div>
            </div>
          </div>
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th style="width:36px;text-align:center;">#</th>
              <th>Réf. / SKU</th>
              <th>Désignation du Produit</th>
              <th style="text-align:center;width:72px;">Unité</th>
              <th style="text-align:right;width:110px;">Qté Livrée</th>
              <th style="text-align:center;width:130px;">Contrôle Réception</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:800;">
              <td colspan="4" style="text-align:right;">TOTAL QUANTITÉS LIVRÉES</td>
              <td style="text-align:right;font-size:13.5px;">${totalQty}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        <div class="no-break" style="margin-top:16px;padding:10px 12px;border:1px dashed #94a3b8;border-radius:6px;font-size:11.5px;color:#334155;">
          <div style="font-weight:700;margin-bottom:4px;">Observations / Réserves à la livraison :</div>
          <div>${invoice.notes ? F.esc(invoice.notes) : 'Marchandises reconnues conformes en quantité et en qualité à la réception.'}</div>
          <div style="height:24px;border-bottom:1px dotted #cbd5e1;margin-top:6px;"></div>
        </div>

        <div class="no-break" style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:28px;font-size:11.5px;">
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px 12px;min-height:86px;">
            <div style="font-weight:700;color:#0f172a;">Visa Expéditeur / Magasinier</div>
            <div style="font-size:10.5px;color:#64748b;">${F.esc(c.name)} · Date &amp; Signature</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px 12px;min-height:86px;">
            <div style="font-weight:700;color:#0f172a;">Bon pour Réception Conforme (Client)</div>
            <div style="font-size:10.5px;color:#64748b;">Nom du réceptionnaire, Date, Cachet &amp; Signature</div>
          </div>
        </div>

        ${renderPrintFooter({ operatorName: invoice.user, operationDateTime: invoice.timestamp || invoice.date, settings })}
      </div>
    `;
  }

  function renderTicket80mm(invoice, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);

    const lines = invoice.items.map((it) => `
      <div style="margin-bottom:5px;">
        <div style="font-weight:700;">${F.esc(it.name)}</div>
        <div style="display:flex;justify-content:space-between;">
          <span>${it.qty} × ${fmt(Math.round(it.totalTTC / (it.qty || 1)))} (TVA ${it.vatRate}%)</span>
          <strong>${fmt(it.totalTTC)}</strong>
        </div>
      </div>
    `).join('');

    const logo = getCompanyLogoUrl(settings);
    return `
      <div class="print-ticket">
        <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:8px;margin-bottom:8px;">
          ${logo ? `<img src="${logo}" alt="Logo" style="width:42px;height:42px;object-fit:contain;margin:0 auto 4px;display:block;" />` : ''}
          <div style="font-size:14px;font-weight:800;">${F.esc(c.name)}</div>
          <div>${F.esc(c.address)}</div>
          <div>Tél: ${F.esc(c.phone)}</div>
          <div>${F.esc(c.taxId)}</div>
        </div>
        <div style="margin-bottom:8px;border-bottom:1px dashed #000;padding-bottom:6px;">
          <div>N° : <strong>${F.esc(invoice.number)}</strong></div>
          <div>Date : ${F.formatDate(invoice.date)}</div>
          <div>Client : ${F.esc(invoice.customerName)}</div>
          ${invoice.customerPhone ? `<div>Tél : ${F.esc(invoice.customerPhone)}</div>` : ''}
          <div>Type : ${invoice.saleType === 'credit' ? 'CRÉDIT' : 'COMPTANT'}</div>
        </div>
        <div style="border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:8px;">
          ${lines}
        </div>
        <div style="display:flex;justify-content:space-between;"><span>Total HT :</span><span>${fmt(invoice.totalHT)}</span></div>
        <div style="display:flex;justify-content:space-between;"><span>Total TVA :</span><span>${fmt(invoice.totalVAT)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;margin:4px 0;">
          <span>TOTAL TTC :</span><span>${fmt(invoice.totalTTC)}</span>
        </div>
        ${Array.isArray(invoice.paymentBreakdown) && invoice.paymentBreakdown.length > 0 ? `
          <div style="border-top:1px dashed #000;margin-top:6px;padding-top:6px;">
            <div style="font-weight:700;margin-bottom:2px;">Détail règlements :</div>
            ${invoice.paymentBreakdown.map(b => `<div style="display:flex;justify-content:space-between;"><span>${F.esc(b.methodLabel)}${b.reference ? ' (' + F.esc(b.reference) + ')' : ''}</span><span>${fmt(b.amountTendered)}</span></div>`).join('')}
          </div>
        ` : ''}
        <div style="display:flex;justify-content:space-between;"><span>Total versé :</span><span>${fmt(invoice.amountTendered != null ? invoice.amountTendered : invoice.amountPaid)}</span></div>
        ${invoice.changeDue > 0 ? `<div style="display:flex;justify-content:space-between;font-weight:800;"><span>Monnaie rendue :</span><span>${fmt(invoice.changeDue)}</span></div>` : ''}
        ${invoice.balanceDue > 0 ? `<div style="display:flex;justify-content:space-between;font-weight:700;"><span>Reste à crédit :</span><span>${fmt(invoice.balanceDue)}</span></div>` : ''}
        <div style="text-align:center;margin-top:12px;border-top:1px dashed #000;padding-top:8px;font-size:10px;">
          ${F.esc(c.ticketFooter)}
        </div>
        ${renderPrintFooter({ operatorName: invoice.user, operationDateTime: invoice.timestamp || invoice.date, settings, compact: true })}
      </div>
    `;
  }

  function renderPaymentReceipt(payment, customer, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const allocRows = (payment.allocations || []).map((a) => `
      <tr>
        <td>${F.esc(a.invoiceNumber)}</td>
        <td style="text-align:right;"><strong>${fmt(a.amount)}</strong></td>
      </tr>
    `).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: 'REÇU DE RÈGLEMENT',
          number: payment.receiptNumber,
          accentColor: '#059669',
          metaHtml: `Date : <strong>${F.formatDate(payment.date)}</strong>`
        })}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px;">
            <div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Reçu de</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${F.esc(customer ? customer.name : payment.customerName)}</div>
            ${customer ? `<div style="font-size:11.5px;color:#475569;">${F.esc(customer.code)} · ${F.esc(customer.phone || '')}</div>` : ''}
          </div>
          <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:6px;padding:10px;text-align:right;">
            <div style="font-size:10.5px;color:#059669;text-transform:uppercase;font-weight:700;">Montant encaissé</div>
            <div style="font-size:20px;font-weight:800;color:#059669;margin-top:2px;">${fmt(payment.amount)}</div>
            <div style="font-size:11.5px;color:#065f46;">Mode : ${F.esc(payment.methodLabel)} ${payment.reference ? '· Réf: ' + F.esc(payment.reference) : ''}</div>
          </div>
        </div>

        <div style="font-weight:700;margin-bottom:6px;">Imputation sur factures :</div>
        <table class="print-table">
          <thead><tr><th>N° Facture</th><th style="text-align:right;">Montant imputé</th></tr></thead>
          <tbody>${allocRows || '<tr><td colspan="2">Acompte / Crédit compte client</td></tr>'}</tbody>
        </table>

        ${payment.notes ? `<div style="margin-top:10px;"><strong>Observation :</strong> ${F.esc(payment.notes)}</div>` : ''}

        <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:11.5px;">
          <div>Signature du Client</div>
          <div>Cachet & Signature ${F.esc(c.name)}</div>
        </div>
        ${renderPrintFooter({ operatorName: payment.user, operationDateTime: payment.timestamp || payment.date, settings })}
      </div>
    `;
  }

  function renderCustomerStatement(customer, ledger, summary, settings, periodInfo = null) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, settings);
    const hasPeriod = Boolean(periodInfo && (periodInfo.dateFrom || periodInfo.dateTo));
    const periodLabel = hasPeriod
      ? `Période : ${periodInfo.dateFrom ? F.formatDate(periodInfo.dateFrom) : 'Début'} au ${periodInfo.dateTo ? F.formatDate(periodInfo.dateTo) : F.formatDate(F.todayISO())}`
      : 'Période : Historique complet';
    const openingBal = hasPeriod ? Number(periodInfo.openingBalance || 0) : 0;
    const totDebit = hasPeriod ? Number(periodInfo.periodDebit || 0) : Number(summary.totalInvoiced || 0);
    const totCredit = hasPeriod ? Number(periodInfo.periodCredit || 0) : Number(summary.totalPaid || 0);
    const endBal = hasPeriod ? Number(periodInfo.closingBalance || 0) : Number(summary.balanceDue || 0);

    const openingRow = hasPeriod && periodInfo.dateFrom ? `
      <tr style="background:#f8fafc;font-style:italic;">
        <td>${F.formatDate(periodInfo.dateFrom)}</td>
        <td style="font-family:monospace;">REPORT</td>
        <td>Solde antérieur (report avant période)</td>
        <td style="text-align:right;"></td>
        <td style="text-align:right;"></td>
        <td style="text-align:right;"><strong>${fmt(openingBal)}</strong></td>
      </tr>
    ` : '';

    const rows = ledger.map((line) => `
      <tr>
        <td>${F.formatDate(line.date)}</td>
        <td><strong>${F.esc(line.ref)}</strong></td>
        <td>${F.esc(line.label)}</td>
        <td style="text-align:right;">${line.debit ? fmt(line.debit) : ''}</td>
        <td style="text-align:right;">${line.credit ? fmt(line.credit) : ''}</td>
        <td style="text-align:right;"><strong>${fmt(line.balance)}</strong></td>
      </tr>
    `).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: 'RELEVÉ DE COMPTE CLIENT DÉTAILLÉ',
          metaHtml: `${F.esc(periodLabel)}<br>Édité le <strong>${F.formatDate(F.todayISO())}</strong>`
        })}

        <div style="display:flex;justify-content:space-between;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:14px;font-weight:700;">${F.esc(customer.name)} (${F.esc(customer.code)})</div>
            <div style="font-size:11.5px;color:#475569;">${F.esc(customer.address || '')} · ${F.esc(customer.phone || '')} · ${F.esc(customer.taxId || '')}</div>
            <div style="font-size:11px;color:#64748b;margin-top:3px;">Délai paiement : ${customer.paymentTermDays}j · Plafond autorisé : ${fmt(customer.creditLimit)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#64748b;">Solde dû global actuel</div>
            <div style="font-size:18px;font-weight:800;color:${summary.balanceDue > 0 ? '#dc2626' : '#059669'};">${fmt(summary.balanceDue)}</div>
            ${summary.overdueAmount > 0 ? `<div style="font-size:11px;color:#dc2626;font-weight:700;">Dont échu : ${fmt(summary.overdueAmount)}</div>` : ''}
          </div>
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Pièce</th>
              <th>Libellé</th>
              <th style="text-align:right;">Débit (Factures)</th>
              <th style="text-align:right;">Crédit (Règlements / Avoirs)</th>
              <th style="text-align:right;">Solde Progressif</th>
            </tr>
          </thead>
          <tbody>${openingRow}${rows || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Aucune écriture sur cette période.</td></tr>'}</tbody>
          <tfoot>
            <tr style="font-weight:700;background:#f1f5f9;">
              <td colspan="3">${hasPeriod ? 'TOTAUX DE LA PÉRIODE' : 'TOTAUX DU COMPTE'}</td>
              <td style="text-align:right;">${fmt(totDebit)}</td>
              <td style="text-align:right;">${fmt(totCredit)}</td>
              <td style="text-align:right;">${fmt(endBal)}</td>
            </tr>
          </tfoot>
        </table>
        ${renderPrintFooter({ operatorName: global.Gestock.Store.getCurrentUser().name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
  }

  function renderPurchaseOrderA4(po, supplier, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const rows = po.items.map(it => `
      <tr>
        <td><strong>${F.esc(it.name)}</strong><br><span style="color:#64748b;font-size:10.5px;">SKU: ${F.esc(it.sku)}</span></td>
        <td style="text-align:right;">${it.qty}</td>
        <td style="text-align:right;">${fmt(it.unitCostHT)}</td>
        <td style="text-align:right;">${it.vatRate}%</td>
        <td style="text-align:right;">${fmt(it.netHT)}</td>
        <td style="text-align:right;"><strong>${fmt(it.totalTTC)}</strong></td>
      </tr>
    `).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: 'BON DE COMMANDE FOURNISSEUR',
          number: po.number,
          metaHtml: `Date : ${F.formatDate(po.date)} · Livraison prévue : ${F.formatDate(po.expectedDate)}`
        })}
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;margin-bottom:14px;">
          <div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Fournisseur</div>
          <div style="font-size:14px;font-weight:700;">${F.esc(supplier ? supplier.name : po.supplierName)}</div>
          ${supplier ? `<div style="font-size:11.5px;color:#475569;">${F.esc(supplier.address || '')} · Tél: ${F.esc(supplier.phone || '')} · ${F.esc(supplier.taxId || '')}</div>` : ''}
        </div>
        <table class="print-table">
          <thead><tr><th>Désignation</th><th style="text-align:right;">Qté</th><th style="text-align:right;">P.U. Achat HT</th><th style="text-align:right;">TVA</th><th style="text-align:right;">Total HT</th><th style="text-align:right;">Total TTC</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="display:flex;justify-content:flex-end;margin-top:14px;">
          <div style="width:260px;border:1px solid #cbd5e1;border-radius:6px;padding:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Total HT :</span><strong>${fmt(po.totalHT)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>TVA :</span><strong>${fmt(po.totalVAT)}</strong></div>
            <div style="display:flex;justify-content:space-between;border-top:2px solid #0f172a;padding-top:6px;font-size:14.5px;"><span>TOTAL TTC :</span><strong>${fmt(po.totalTTC)}</strong></div>
          </div>
        </div>
        ${po.notes ? `<div style="margin-top:14px;font-size:11.5px;"><strong>Instructions :</strong> ${F.esc(po.notes)}</div>` : ''}
        <div style="display:flex;justify-content:space-between;margin-top:44px;font-size:11.5px;">
          <div>Visa Achats / Magasin</div>
          <div>Validation Direction ${F.esc(c.name)}</div>
        </div>
        ${renderPrintFooter({ operatorName: po.createdBy || po.receivedBy, operationDateTime: po.timestamp || po.date, settings })}
      </div>
    `;
  }

  function renderCreditNoteA4(cn, customer, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const fmt = (v) => F.formatMoney(v, settings);
    const rows = cn.items.map(it => `
      <tr>
        <td><strong>${F.esc(it.name)}</strong> <span style="color:#64748b;font-size:10.5px;">(${F.esc(it.sku)})</span></td>
        <td style="text-align:right;">${it.qty}</td>
        <td style="text-align:right;">${fmt(it.unitPriceHT)}</td>
        <td style="text-align:right;">${it.vatRate}%</td>
        <td style="text-align:right;">${fmt(it.netHT)}</td>
        <td style="text-align:right;"><strong>-${fmt(it.totalTTC)}</strong></td>
      </tr>
    `).join('');

    return `
      <div class="print-doc">
        ${renderCompanyHeader(settings, {
          title: 'FACTURE D\'AVOIR (NOTE DE CRÉDIT)',
          number: cn.number,
          accentColor: '#dc2626',
          borderColor: '#dc2626',
          metaHtml: `Date : ${F.formatDate(cn.date)} · Réf. Facture : <strong>${F.esc(cn.invoiceNumber)}</strong>`
        })}
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:10px 14px;margin-bottom:14px;">
          <div style="font-size:10.5px;color:#991b1b;text-transform:uppercase;font-weight:700;">Avoir établi en faveur de</div>
          <div style="font-size:14px;font-weight:700;">${F.esc(customer ? customer.name : cn.customerName)}</div>
          <div style="font-size:11.5px;color:#475569;">Motif : ${F.esc(cn.reason)} · Réintégration stock : ${cn.restock ? 'Oui' : 'Non'}</div>
        </div>
        <table class="print-table">
          <thead><tr><th>Produit retourné</th><th style="text-align:right;">Qté</th><th style="text-align:right;">P.U. HT</th><th style="text-align:right;">TVA</th><th style="text-align:right;">Net HT</th><th style="text-align:right;">Crédit TTC</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="display:flex;justify-content:flex-end;margin-top:14px;">
          <div style="width:270px;border:1px solid #fecaca;border-radius:6px;padding:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Avoir HT :</span><strong>-${fmt(cn.totalHT)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>TVA régularisée :</span><strong>-${fmt(cn.totalVAT)}</strong></div>
            <div style="display:flex;justify-content:space-between;border-top:2px solid #dc2626;padding-top:6px;font-size:15px;color:#dc2626;"><span>NET À VOTRE CRÉDIT :</span><strong>-${fmt(cn.totalTTC)}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:11.5px;"><span>Déduit sur facture :</span><span>${fmt(cn.appliedToInvoice)}</span></div>
          </div>
        </div>
        ${renderPrintFooter({ operatorName: cn.user, operationDateTime: cn.timestamp || cn.date, settings })}
      </div>
    `;
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Print = {
    triggerPrint,
    getCompanyLogoUrl,
    renderCompanyHeader,
    renderPrintFooter,
    formatDateTimeFR,
    printInvoiceA4(invoice, customer, settings) {
      triggerPrint(renderInvoiceA4(invoice, customer, settings));
    },
    printDeliveryNoteA4(invoice, customer, settings) {
      triggerPrint(renderDeliveryNoteA4(invoice, customer, settings));
    },
    printTicket80mm(invoice, settings) {
      triggerPrint(renderTicket80mm(invoice, settings));
    },
    printPaymentReceipt(payment, customer, settings) {
      triggerPrint(renderPaymentReceipt(payment, customer, settings));
    },
    printCustomerStatement(customer, ledger, summary, settings, periodInfo = null) {
      triggerPrint(renderCustomerStatement(customer, ledger, summary, settings, periodInfo));
    },
    printPurchaseOrderA4(po, supplier, settings) {
      triggerPrint(renderPurchaseOrderA4(po, supplier, settings));
    },
    printCreditNoteA4(cn, customer, settings) {
      triggerPrint(renderCreditNoteA4(cn, customer, settings));
    }
  };
})(window);
