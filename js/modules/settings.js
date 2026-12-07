/**
 * GeStock Pro — Paramètres Généraux de la Société (Centralisation de toute la configuration)
 */
(function (global) {
  'use strict';

  let activeTab = 'company';

  const CURRENCY_PRESETS = [
    { code: 'XOF', symbol: 'FCFA', position: 'after', decimals: 0, label: 'Franc CFA UEMOA (FCFA / XOF)' },
    { code: 'XAF', symbol: 'FCFA', position: 'after', decimals: 0, label: 'Franc CFA CEMAC (FCFA / XAF)' },
    { code: 'EUR', symbol: '€', position: 'after', decimals: 2, label: 'Euro (€ / EUR)' },
    { code: 'USD', symbol: '$', position: 'before', decimals: 2, label: 'Dollar US ($ / USD)' },
    { code: 'MAD', symbol: 'DH', position: 'after', decimals: 2, label: 'Dirham Marocain (DH / MAD)' },
    { code: 'GNF', symbol: 'GNF', position: 'after', decimals: 0, label: 'Franc Guinéen (GNF)' }
  ];

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const s = state.settings;

    let tabHtml = '';

    if (activeTab === 'company') {
      const c = s.company;
      const currentLogo = global.Gestock.Print.getCompanyLogoUrl(s);
      tabHtml = `
        <form id="set-company-form" class="card card-body stack-md">
          <div class="card-title">Identité, Logo & Mentions Légales de la Société</div>

          <!-- Bloc Logo de la structure (affiché sur l'app & TOUS les états A4) -->
          <div style="display:flex;align-items:center;gap:16px;padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);flex-wrap:wrap;">
            <img id="set-logo-preview" src="${currentLogo}" alt="Logo société" style="width:68px;height:68px;object-fit:contain;border-radius:10px;border:1px solid var(--border-strong);background:#fff;padding:4px;" />
            <div style="flex:1;min-width:220px;">
              <div class="font-semibold" style="font-size:13.5px;">Logo officiel de la structure</div>
              <div class="text-muted" style="font-size:12px;">Ce logo apparaît automatiquement dans la barre latérale et en en-tête de <strong>tous les états imprimés en A4</strong> (factures, reçus, relevés, inventaires, rapports).</div>
              <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap;">
                <label class="btn btn-soft-primary btn-sm" style="cursor:pointer;">
                  Importer mon logo (PNG / JPG / SVG)
                  <input type="file" id="set-logo-file" accept="image/*" style="display:none;" />
                </label>
                <button type="button" class="btn btn-ghost btn-sm" id="set-logo-reset">Logo par défaut</button>
              </div>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Raison sociale *</label>
              <input type="text" class="input" name="name" value="${F.esc(c.name)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Nom commercial / Enseigne (Barre latérale)</label>
              <input type="text" class="input" name="tradeName" value="${F.esc(c.tradeName)}" />
            </div>
            <div class="form-group span-2">
              <label class="form-label">Activité / Slogan</label>
              <input type="text" class="input" name="tagline" value="${F.esc(c.tagline)}" />
            </div>
            <div class="form-group span-2">
              <label class="form-label">Adresse complète</label>
              <input type="text" class="input" name="address" value="${F.esc(c.address)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Ville</label>
              <input type="text" class="input" name="city" value="${F.esc(c.city)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Pays / Zone</label>
              <input type="text" class="input" name="country" value="${F.esc(c.country)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Téléphone</label>
              <input type="text" class="input" name="phone" value="${F.esc(c.phone)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Email</label>
              <input type="email" class="input" name="email" value="${F.esc(c.email)}" />
            </div>
            <div class="form-group">
              <label class="form-label">N° RCCM / Registre de Commerce</label>
              <input type="text" class="input mono" name="rccm" value="${F.esc(c.rccm)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Identifiant Fiscal (NINEA / IFU / NIF / SIRET)</label>
              <input type="text" class="input mono" name="taxId" value="${F.esc(c.taxId)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Capital social</label>
              <input type="text" class="input" name="capital" value="${F.esc(c.capital)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Site web</label>
              <input type="text" class="input" name="website" value="${F.esc(c.website)}" />
            </div>
            <div class="form-group span-2">
              <label class="form-label">Pied de page des Factures A4</label>
              <textarea class="textarea" name="invoiceFooter">${F.esc(c.invoiceFooter)}</textarea>
            </div>
            <div class="form-group span-2">
              <label class="form-label">Pied de page des Tickets de Caisse 80mm</label>
              <textarea class="textarea" name="ticketFooter" style="min-height:56px;">${F.esc(c.ticketFooter)}</textarea>
            </div>
          </div>
          <div class="row" style="justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">Enregistrer l'identité société</button>
          </div>
        </form>
      `;
    } else if (activeTab === 'finance') {
      const f = s.finance;
      tabHtml = `
        <div class="stack-md">
          <form id="set-finance-form" class="card card-body stack-md">
            <div class="row-between">
              <div class="card-title">Devise (ISO 4217) & Norme Internationale IAS 2</div>
              <div class="row">
                <span class="text-muted" style="font-size:12px;">Préréglage :</span>
                <select class="select" id="currency-preset" style="width:240px;padding:5px 8px;font-size:12.5px;">
                  <option value="">Choisir une devise...</option>
                  ${CURRENCY_PRESETS.map(cp => `<option value="${cp.code}">${F.esc(cp.label)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Code Devise ISO 4217</label>
                <input type="text" class="input mono" id="fin-code" name="currencyCode" value="${F.esc(f.currencyCode)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Symbole affiché</label>
                <input type="text" class="input" id="fin-symbol" name="currencySymbol" value="${F.esc(f.currencySymbol)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Position du symbole</label>
                <select class="select" id="fin-pos" name="currencyPosition">
                  <option value="after" ${f.currencyPosition === 'after' ? 'selected' : ''}>Après le montant (10 000 FCFA)</option>
                  <option value="before" ${f.currencyPosition === 'before' ? 'selected' : ''}>Avant le montant ($ 10 000)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Décimales</label>
                <select class="select" id="fin-dec" name="decimals">
                  <option value="0" ${Number(f.decimals) === 0 ? 'selected' : ''}>0 décimale (recommandé FCFA)</option>
                  <option value="2" ${Number(f.decimals) === 2 ? 'selected' : ''}>2 décimales (EUR / USD / MAD)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Méthode de Valorisation Stock (IAS 2)</label>
                <select class="select" name="valuationMethod">
                  <option value="CUMP" ${f.valuationMethod === 'CUMP' ? 'selected' : ''}>CUMP — Coût Unitaire Moyen Pondéré</option>
                  <option value="FIFO" ${f.valuationMethod === 'FIFO' ? 'selected' : ''}>FIFO (PEPS) — Premier Entré, Premier Sorti</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Référentiel comptable</label>
                <input type="text" class="input" name="accountingStandard" value="${F.esc(f.accountingStandard)}" />
              </div>
            </div>

            <div class="row" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Enregistrer Finance & Normes</button>
            </div>
          </form>

          <!-- Table des Taux de TVA -->
          <div class="card card-body stack-md">
            <div class="card-title">Grille des Taux de TVA (Défaut actuel : ${f.defaultVatRate}%)</div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Libellé</th><th class="text-right">Taux (%)</th><th>Par défaut</th><th class="text-right">Action</th></tr></thead>
                <tbody>
                  ${f.vatRates.map(v => `
                    <tr>
                      <td class="font-semibold">${F.esc(v.label)}</td>
                      <td class="text-right num font-bold">${v.rate}%</td>
                      <td>${v.rate === f.defaultVatRate ? '<span class="badge badge-success">Taux par défaut</span>' : `<button class="btn btn-ghost btn-sm" data-def-vat="${v.rate}">Définir par défaut</button>`}</td>
                      <td class="text-right">${f.vatRates.length > 1 ? `<button class="btn btn-soft-danger btn-sm" data-del-vat="${F.esc(v.id)}">Supprimer</button>` : ''}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <form id="add-vat-form" class="row" style="gap:10px;">
              <input type="text" class="input" name="label" placeholder="Ex: TVA Intermédiaire (10%)" required style="flex:1;" />
              <input type="number" step="0.1" min="0" max="100" class="input num" name="rate" placeholder="Taux %" required style="width:120px;" />
              <button type="submit" class="btn btn-secondary">Ajouter un taux</button>
            </form>
          </div>
        </div>
      `;
    } else if (activeTab === 'numbering') {
      const n = s.numbering;
      tabHtml = `
        <form id="set-num-form" class="card card-body stack-md">
          <div class="card-title">Numérotation Séquentielle des Documents Officiels</div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Préfixe Factures</label>
              <input type="text" class="input mono" name="invoicePrefix" value="${F.esc(n.invoicePrefix)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Facture</label>
              <input type="number" min="1" class="input num" name="nextInvoiceNumber" value="${n.nextInvoiceNumber}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Tickets de Caisse</label>
              <input type="text" class="input mono" name="ticketPrefix" value="${F.esc(n.ticketPrefix)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Ticket</label>
              <input type="number" min="1" class="input num" name="nextTicketNumber" value="${n.nextTicketNumber}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Reçus de Règlement</label>
              <input type="text" class="input mono" name="paymentPrefix" value="${F.esc(n.paymentPrefix)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Reçu</label>
              <input type="number" min="1" class="input num" name="nextPaymentNumber" value="${n.nextPaymentNumber}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Mouvements de Stock</label>
              <input type="text" class="input mono" name="movementPrefix" value="${F.esc(n.movementPrefix)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Mouvement</label>
              <input type="number" min="1" class="input num" name="nextMovementNumber" value="${n.nextMovementNumber}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Bons de Commande (Achats)</label>
              <input type="text" class="input mono" name="poPrefix" value="${F.esc(n.poPrefix || 'BCF-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Bon de Commande</label>
              <input type="number" min="1" class="input num" name="nextPoNumber" value="${n.nextPoNumber || 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Avoirs Clients</label>
              <input type="text" class="input mono" name="creditNotePrefix" value="${F.esc(n.creditNotePrefix || 'AVR-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Avoir</label>
              <input type="number" min="1" class="input num" name="nextCreditNoteNumber" value="${n.nextCreditNoteNumber || 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Corrections de Stock</label>
              <input type="text" class="input mono" name="correctionPrefix" value="${F.esc(n.correctionPrefix || 'COR-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Correction</label>
              <input type="number" min="1" class="input num" name="nextCorrectionNumber" value="${n.nextCorrectionNumber || 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Versements de Caisse</label>
              <input type="text" class="input mono" name="cashDepositPrefix" value="${F.esc(n.cashDepositPrefix || 'VRS-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Versement</label>
              <input type="number" min="1" class="input num" name="nextCashDepositNumber" value="${n.nextCashDepositNumber || 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Factures Fournisseurs</label>
              <input type="text" class="input mono" name="supplierInvPrefix" value="${F.esc(n.supplierInvPrefix || 'FFR-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Facture Fournisseur</label>
              <input type="number" min="1" class="input num" name="nextSupplierInvNumber" value="${n.nextSupplierInvNumber || 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Préfixe Règlements Fournisseurs</label>
              <input type="text" class="input mono" name="supplierPayPrefix" value="${F.esc(n.supplierPayPrefix || 'RGF-2026-')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Prochain n° Règlement Fournisseur</label>
              <input type="number" min="1" class="input num" name="nextSupplierPayNumber" value="${n.nextSupplierPayNumber || 1}" />
            </div>
          </div>
          <div class="row" style="justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">Enregistrer la numérotation</button>
          </div>
        </form>
      `;
    } else if (activeTab === 'pos') {
      const p = s.pos;
      tabHtml = `
        <div class="stack-md">
          <form id="set-pos-form" class="card card-body stack-md">
            <div class="card-title">Règles de Caisse & Politique de Vente à Crédit</div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Plafond de crédit par défaut (${F.esc(s.finance.currencySymbol)})</label>
                <input type="number" min="0" class="input num" name="defaultCreditLimit" value="${p.defaultCreditLimit}" />
              </div>
              <div class="form-group">
                <label class="form-label">Délai de paiement par défaut (jours)</label>
                <input type="number" min="0" class="input num" name="defaultPaymentTermDays" value="${p.defaultPaymentTermDays}" />
              </div>
              <div class="form-group">
                <label class="form-label">Remise maximale autorisée en caisse (%)</label>
                <input type="number" min="0" max="100" class="input num" name="maxDiscountPercent" value="${p.maxDiscountPercent}" />
              </div>
              <div class="form-group">
                <label class="form-label">Entrepôt par défaut de la caisse</label>
                <select class="select" name="defaultWarehouseId">
                  ${s.referentials.warehouses.map(w => `<option value="${F.esc(w.id)}" ${p.defaultWarehouseId === w.id ? 'selected' : ''}>${F.esc(w.code)} — ${F.esc(w.name)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="stack-sm" style="padding-top:6px;">
              <label class="switch">
                <input type="checkbox" name="strictCreditLimit" ${p.strictCreditLimit ? 'checked' : ''} />
                <span class="switch-track"></span>
                <span><strong>Contrôle strict du plafond de crédit</strong> — Bloquer une vente à crédit si le solde dépasse le plafond client</span>
              </label>
              <label class="switch">
                <input type="checkbox" name="allowNegativeStock" ${p.allowNegativeStock ? 'checked' : ''} />
                <span class="switch-track"></span>
                <span><strong>Autoriser le stock négatif</strong> — Permettre la vente même si le stock informatique est à 0</span>
              </label>
              <label class="switch">
                <input type="checkbox" name="autoPrintReceipt" ${p.autoPrintReceipt ? 'checked' : ''} />
                <span class="switch-track"></span>
                <span><strong>Impression automatique</strong> — Ouvrir l'impression du ticket immédiatement après validation</span>
              </label>
            </div>

            <div class="row" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Enregistrer règles Caisse & Crédit</button>
            </div>
          </form>

          <div class="card card-body stack-md">
            <div class="card-title">Modes de Règlement Actifs & Comptes Comptables</div>
            <div class="stack-sm">
              ${p.paymentMethods.map(m => `
                <div class="row-between" style="padding:8px 12px;border:1px solid var(--border);border-radius:8px;">
                  <label class="switch">
                    <input type="checkbox" data-toggle-pm="${F.esc(m.id)}" ${m.enabled ? 'checked' : ''} />
                    <span class="switch-track"></span>
                    <span class="font-semibold">${F.esc(m.label)}</span>
                  </label>
                  <span class="badge badge-neutral mono">Compte ${F.esc(m.accountCode || '571')}</span>
                </div>
              `).join('')}
            </div>
            <form id="add-pm-form" class="row" style="gap:10px;">
              <input type="text" class="input" name="label" placeholder="Nouveau mode (ex: Orange Money Pro)" required style="flex:1;" />
              <input type="text" class="input mono" name="accountCode" placeholder="Compte (ex: 5213)" value="521" style="width:140px;" />
              <button type="submit" class="btn btn-secondary">Ajouter</button>
            </form>
          </div>
        </div>
      `;
    } else if (activeTab === 'referentials') {
      const r = s.referentials;
      const saleSite = (r.warehouses || []).find(w => w.type === 'sale');
      tabHtml = `
        <div class="stack-md">
          <!-- Gestion des Sites : 1 seul Site de Vente autorisé + Sites de Stockage -->
          <div class="card card-body stack-md">
            <div class="row-between" style="flex-wrap:wrap;gap:8px;">
              <div>
                <div class="card-title">Sites : Site de Vente (Unique) & Sites de Stockage (${r.warehouses.length})</div>
                <div class="text-muted" style="font-size:12px;">Règle métier : un seul <strong>Site de Vente</strong> est autorisé. Dès que vous créez plus d'un site, les <strong>Transferts de Stock Inter-Sites</strong> sont automatiquement activés.</div>
              </div>
              ${saleSite ? `<span class="badge badge-primary">Site de Vente actif : ${F.esc(saleSite.name)}</span>` : ''}
            </div>

            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Code</th><th>Nom du Site</th><th>Localisation</th><th>Rôle du Site</th><th class="text-right">Actions</th></tr></thead>
                <tbody>
                  ${r.warehouses.map(w => `
                    <tr>
                      <td class="mono font-bold">${F.esc(w.code)}</td>
                      <td class="font-semibold">${F.esc(w.name)}</td>
                      <td class="text-muted">${F.esc(w.location || '—')}</td>
                      <td>
                        <span class="badge ${w.type === 'sale' ? 'badge-primary' : 'badge-neutral'}">${w.type === 'sale' ? 'Site de Vente (Unique)' : 'Site de Stockage'}</span>
                      </td>
                      <td class="text-right">
                        ${w.type !== 'sale' ? `<button class="btn btn-soft-primary btn-sm" data-set-sale-wh="${F.esc(w.id)}">Définir Site de Vente</button>` : ''}
                        ${r.warehouses.length > 1 && w.type !== 'sale' ? `<button class="btn btn-soft-danger btn-sm" data-del-wh="${F.esc(w.id)}">Supprimer</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>

            <form id="add-wh-form" class="form-grid-3" style="align-items:end;">
              <div class="form-group">
                <label class="form-label">Code & Nom du site *</label>
                <div class="row" style="gap:6px;">
                  <input type="text" class="input mono" name="code" placeholder="ENT-03" required style="width:92px;" />
                  <input type="text" class="input" name="name" placeholder="Ex: Entrepôt Nord" required />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Type de site *</label>
                <select class="select" name="type">
                  <option value="storage" selected>Site de Stockage</option>
                  <option value="sale" ${saleSite ? 'disabled' : ''}>Site de Vente ${saleSite ? '(déjà attribué à ' + F.esc(saleSite.code) + ')' : ''}</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Adresse / Localisation</label>
                <div class="row" style="gap:6px;">
                  <input type="text" class="input" name="location" placeholder="Adresse / Zone" />
                  <button type="submit" class="btn btn-primary">Ajouter site</button>
                </div>
              </div>
            </form>
          </div>

          <div class="grid-2">
            <!-- Emplacements Rayon -->
            <div class="card card-body stack-md">
              <div class="card-title">Emplacements Rayon (${(r.locations || []).length})</div>
              <div class="text-muted" style="font-size:12px;">Liés directement aux Fiches Produits et aux Inventaires par emplacement.</div>
              <div class="stack-sm" style="max-height:220px;overflow-y:auto;">
                ${(r.locations || []).map(loc => `
                  <div class="row-between" style="padding:6px 10px;background:var(--bg-subtle);border-radius:6px;">
                    <span>${F.esc(loc)}</span>
                    <button class="btn-icon text-danger" data-del-loc="${F.esc(loc)}">×</button>
                  </div>
                `).join('')}
              </div>
              <form id="add-loc-form" class="row" style="gap:6px;">
                <input type="text" class="input" name="name" placeholder="Ex: Allée E · Rayon 02" required />
                <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
              </form>
            </div>

            <!-- Familles Produits -->
            <div class="card card-body stack-md">
              <div class="card-title">Familles Produits (${(r.families || []).length})</div>
              <div class="text-muted" style="font-size:12px;">Utilisées dans la fiche produit et l'affectation groupée.</div>
              <div class="stack-sm" style="max-height:220px;overflow-y:auto;">
                ${(r.families || []).map(fam => `
                  <div class="row-between" style="padding:6px 10px;background:var(--bg-subtle);border-radius:6px;">
                    <span>${F.esc(fam)}</span>
                    <button class="btn-icon text-danger" data-del-fam="${F.esc(fam)}">×</button>
                  </div>
                `).join('')}
              </div>
              <form id="add-fam-form" class="row" style="gap:6px;">
                <input type="text" class="input" name="name" placeholder="Ex: Conserves & Sauces" required />
                <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
              </form>
            </div>

            <!-- Catégories -->
            <div class="card card-body stack-md">
              <div class="card-title">Catégories Produits (${r.categories.length})</div>
              <div class="stack-sm" style="max-height:220px;overflow-y:auto;">
                ${r.categories.map(cat => `
                  <div class="row-between" style="padding:6px 10px;background:var(--bg-subtle);border-radius:6px;">
                    <span>${F.esc(cat)}</span>
                    ${r.categories.length > 1 ? `<button class="btn-icon text-danger" data-del-cat="${F.esc(cat)}">×</button>` : ''}
                  </div>
                `).join('')}
              </div>
              <form id="add-cat-form" class="row" style="gap:6px;">
                <input type="text" class="input" name="name" placeholder="Nouvelle catégorie..." required />
                <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
              </form>
            </div>

            <!-- Unités de mesure -->
            <div class="card card-body stack-md">
              <div class="card-title">Unités de Mesure ISO (${r.units.length})</div>
              <div class="stack-sm" style="max-height:220px;overflow-y:auto;">
                ${r.units.map(u => `
                  <div class="row-between" style="padding:6px 10px;background:var(--bg-subtle);border-radius:6px;">
                    <span><strong class="mono">${F.esc(u.code)}</strong> — ${F.esc(u.label)}</span>
                    ${r.units.length > 1 ? `<button class="btn-icon text-danger" data-del-unit="${F.esc(u.code)}">×</button>` : ''}
                  </div>
                `).join('')}
              </div>
              <form id="add-unit-form" class="row" style="gap:6px;">
                <input type="text" class="input mono" name="code" placeholder="Code" required style="width:80px;" />
                <input type="text" class="input" name="label" placeholder="Libellé" required />
                <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
              </form>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'users') {
      tabHtml = '<div id="settings-users-host"></div>';
    } else if (activeTab === 'sync') {
      const Sync = global.Gestock.Sync;
      const st = Sync ? Sync.getStatus() : { mode: 'local', state: 'idle', version: 0 };
      const savedCfg = Sync ? Sync.getSavedCloudConfig() : { enabled: false, url: '', anonKey: '', workspaceId: 'principal' };
      const effCfg = Sync ? Sync.getEffectiveCloudConfig() : savedCfg;
      const lanUrls = (st.lanInfo && Array.isArray(st.lanInfo.lanUrls)) ? st.lanInfo.lanUrls : [];
      const modeBadge = st.mode === 'supabase'
        ? '<span class="badge badge-success">Cloud Supabase Actif</span>'
        : (st.mode === 'lan'
          ? '<span class="badge badge-primary">Serveur Réseau Local (LAN) Partagé</span>'
          : '<span class="badge badge-neutral">Mode Local Hors-Ligne (Navigateur)</span>');

      tabHtml = `
        <div class="stack-md">
          <!-- Bannière d'état temps réel -->
          <div class="card card-body">
            <div class="row-between" style="flex-wrap:wrap;gap:12px;">
              <div>
                <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;">
                  <div class="card-title" style="margin:0;">État de la Base de Données Partagée</div>
                  ${modeBadge}
                </div>
                <div class="text-muted" style="font-size:12.5px;margin-top:4px;">
                  ${st.mode === 'supabase'
                    ? `Base Cloud Supabase connectée · Espace : <strong class="mono">${F.esc(effCfg.workspaceId || 'principal')}</strong>`
                    : (st.mode === 'lan'
                      ? `Serveur LAN détecté : <strong class="mono">${F.esc(st.lanInfo.serverName || 'Serveur local')}</strong> · Fichier partagé : <code class="mono">${F.esc(st.lanInfo.dbFile || 'data\\gestock-db.json')}</code>`
                      : 'Les données sont actuellement stockées dans ce navigateur. Connectez Supabase ci-dessous ou démarrez le serveur LAN.')}
                </div>
                ${st.lastSyncAt ? `<div class="text-muted" style="font-size:11.5px;margin-top:2px;">Dernière synchro : <strong>${F.dateTime(st.lastSyncAt)}</strong> (v${st.version || 0})${st.lastUpdatedBy ? ' · Par : ' + F.esc(st.lastUpdatedBy) : ''}</div>` : ''}
                ${st.error ? `<div class="text-danger" style="font-size:12px;margin-top:6px;"><strong>Erreur synchro :</strong> ${F.esc(st.error)}</div>` : ''}
              </div>
              <div class="row" style="gap:8px;flex-wrap:wrap;">
                ${st.mode === 'supabase' ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-sb-snapshot">Sauvegarde SQL (Snapshot)</button>` : ''}
                ${st.mode !== 'local' ? `
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-sync-pull">Actualiser</button>
                  <button type="button" class="btn btn-soft-primary btn-sm" id="btn-sync-push">Synchroniser</button>
                ` : ''}
              </div>
            </div>
          </div>

          <div class="grid-2">
            <!-- Carte 1 : Installation Réseau Local (LAN) -->
            <div class="card card-body stack-md">
              <div class="card-title">1. Installation Locale Réseau (LAN Multi-Postes)</div>
              <p class="text-secondary" style="font-size:12.5px;margin:0;">
                Permet à plusieurs caisses et bureaux sur le même Wi-Fi / réseau local de travailler <strong>en temps réel sur la même base de données</strong> hébergée sur le PC principal, sans Internet.
              </p>

              ${lanUrls.length > 0 ? `
                <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--border-strong);">
                  <div class="font-semibold" style="font-size:12px;color:var(--primary-dark);">Adresse(s) à ouvrir dans le navigateur des autres PC clients :</div>
                  ${lanUrls.map(u => `
                    <div class="row-between" style="margin-top:6px;gap:8px;">
                      <code class="mono font-semibold" style="font-size:13px;">${F.esc(u)}</code>
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-url="${F.esc(u)}">Copier</button>
                    </div>
                  `).join('')}
                </div>
              ` : `
                <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12px;">
                  Lancez <code>Lancer_Serveur_Reseau_LAN.bat</code> sur le PC serveur pour afficher ici l'adresse IP réseau à communiquer aux postes clients.
                </div>
              `}

              <ol style="font-size:12.5px;color:var(--text-secondary);padding-left:18px;margin:0;line-height:1.6;">
                <li>Sur le <strong>PC Serveur</strong> (1 seule fois) : exécutez <code>Ouvrir_Parefeu_Port_8765.bat</code> en tant qu'Administrateur.</li>
                <li>Lancez <code>Lancer_Serveur_Reseau_LAN.bat</code> : base partagée dans <code>data\\gestock-db.json</code> + sauvegarde journalière dans <code>data\\backups\\</code>.</li>
                <li>Sur chaque <strong>PC client</strong> : ouvrez l'adresse IP ci-dessus dans Chrome / Edge.</li>
              </ol>
            </div>

            <!-- Carte 2 : Base de Données Cloud Supabase -->
            <div class="card card-body stack-md">
              <div class="card-title">2. Base de Données en Ligne (Supabase)</div>
              <p class="text-secondary" style="font-size:12.5px;margin:0;">
                Synchronise automatiquement votre catalogue, vos stocks IAS 2, vos ventes, vos clients et vos fournisseurs dans votre base <strong>Supabase PostgreSQL</strong>.
              </p>

              ${effCfg.source === 'host-config' ? `
                <div style="padding:10px 12px;border-radius:8px;background:var(--success-soft);border:1px solid #a7f3d0;font-size:12px;color:#065f46;">
                  <strong>Connexion Cloud automatique active :</strong> Ce déploiement en ligne est directement relié à votre base Supabase (<code>${F.esc(effCfg.url)}</code>).
                </div>
              ` : ''}

              <form id="set-supabase-form" class="stack-sm">
                <div class="form-group">
                  <label class="form-label">URL du Projet Supabase (Project URL)</label>
                  <input type="url" class="input mono" id="sb-url" name="url" placeholder="https://xxxxxxxxxxxx.supabase.co" value="${F.esc(savedCfg.url || effCfg.url || 'https://mtzuzncwkurtsoncftmz.supabase.co')}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Clé Publique Supabase (anon key)</label>
                  <input type="password" class="input mono" id="sb-key" name="anonKey" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..." value="${F.esc(savedCfg.anonKey || effCfg.anonKey || '')}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Identifiant de Base (workspace_id)</label>
                  <input type="text" class="input mono" id="sb-ws" name="workspaceId" placeholder="principal" value="${F.esc(savedCfg.workspaceId || effCfg.workspaceId || 'principal')}" required />
                </div>

                <div id="sb-test-feedback" style="font-size:12px;display:none;padding:8px 10px;border-radius:8px;"></div>

                <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:4px;">
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-sb-test">Tester la connexion</button>
                  <button type="submit" class="btn btn-primary btn-sm" id="btn-sb-migrate">Migrer mes données vers Supabase & Activer</button>
                  ${savedCfg.enabled ? `<button type="button" class="btn btn-soft-danger btn-sm" id="btn-sb-disable">Désactiver Cloud</button>` : ''}
                </div>
              </form>

              <div class="text-muted" style="font-size:11.5px;border-top:1px solid var(--border);padding-top:8px;">
                Prérequis Supabase : exécuter <code>supabase/schema.sql</code> dans le <em>SQL Editor</em> (<strong>sans traduction Chrome</strong>).
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'data') {
      tabHtml = `
        <div class="grid-2">
          <div class="card card-body stack-md">
            <div class="card-title">Sauvegarde & Restauration des Données</div>
            <p class="text-secondary" style="font-size:13px;">Exportez l'intégralité de votre base (paramètres, catalogue, stocks IAS 2, clients, factures et règlements) dans un fichier JSON portable.</p>
            <div class="row">
              <button class="btn btn-primary" id="btn-backup-json">Télécharger Sauvegarde (.json)</button>
              <label class="btn btn-secondary" style="cursor:pointer;">
                Restaurer un fichier (.json)
                <input type="file" id="inp-restore-json" accept=".json" style="display:none;" />
              </label>
            </div>
          </div>

          <div class="card card-body stack-md">
            <div class="card-title">Environnement & Réinitialisation</div>
            <p class="text-secondary" style="font-size:13px;">Vous pouvez revenir aux données de démonstration ou démarrer avec une base vierge prête pour votre exploitation réelle.</p>
            <div class="row">
              <button class="btn btn-secondary" id="btn-reset-demo">Recharger Données Démo</button>
              <button class="btn btn-soft-danger" id="btn-reset-empty">Démarrer Base Vierge</button>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="tabs">
          <button class="tab-btn ${activeTab === 'company' ? 'active' : ''}" data-settab="company">Identité Société</button>
          <button class="tab-btn ${activeTab === 'finance' ? 'active' : ''}" data-settab="finance">Devise, TVA (18%) & IAS 2</button>
          <button class="tab-btn ${activeTab === 'numbering' ? 'active' : ''}" data-settab="numbering">Numérotation</button>
          <button class="tab-btn ${activeTab === 'pos' ? 'active' : ''}" data-settab="pos">Caisse & Crédit</button>
          <button class="tab-btn ${activeTab === 'referentials' ? 'active' : ''}" data-settab="referentials">Catégories, Unités & Sites</button>
          ${Store.hasPermission('users') ? `<button class="tab-btn ${activeTab === 'users' ? 'active' : ''}" data-settab="users">Utilisateurs, Rôles & Audit</button>` : ''}
          <button class="tab-btn ${activeTab === 'sync' ? 'active' : ''}" data-settab="sync">Réseau LAN & Cloud (Supabase)</button>
          <button class="tab-btn ${activeTab === 'data' ? 'active' : ''}" data-settab="data">Sauvegarde & Données</button>
        </div>
        <div>${tabHtml}</div>
      </div>
    `;

    const usersHost = container.querySelector('#settings-users-host');
    if (usersHost && global.Gestock.Modules.Users) {
      global.Gestock.Modules.Users.renderUsersSection(usersHost);
    }

    container.querySelectorAll('[data-settab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.settab; render(container); }));

    // Handlers par onglet
    const compForm = container.querySelector('#set-company-form');
    if (compForm) {
      const logoFileInp = container.querySelector('#set-logo-file');
      if (logoFileInp) {
        logoFileInp.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (!file) return;
          if (file.size > 1500000) {
            global.Gestock.App.toast('Image trop lourde (max 1,5 Mo). Utilisez un PNG/JPG/SVG léger.', 'error');
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            Store.updateSettings('company', { logoDataUrl: reader.result });
            const prev = container.querySelector('#set-logo-preview');
            if (prev) prev.src = reader.result;
            global.Gestock.App.refreshChrome();
            global.Gestock.App.toast('Logo de la structure mis à jour sur l\'application et tous les états A4.', 'success');
          };
          reader.readAsDataURL(file);
        });
      }
      const logoReset = container.querySelector('#set-logo-reset');
      if (logoReset) {
        logoReset.addEventListener('click', () => {
          const defLogo = global.Gestock.Defaults.DEFAULT_COMPANY_LOGO;
          Store.updateSettings('company', { logoDataUrl: defLogo });
          const prev = container.querySelector('#set-logo-preview');
          if (prev) prev.src = defLogo;
          global.Gestock.App.refreshChrome();
          global.Gestock.App.toast('Logo par défaut restauré.', 'info');
        });
      }
      compForm.addEventListener('submit', (e) => {
        e.preventDefault();
        Store.updateSettings('company', Object.fromEntries(new FormData(compForm).entries()));
        global.Gestock.App.refreshChrome();
        global.Gestock.App.toast('Paramètres de la société enregistrés.', 'success');
      });
    }

    const finForm = container.querySelector('#set-finance-form');
    if (finForm) {
      const preset = container.querySelector('#currency-preset');
      preset.addEventListener('change', () => {
        const found = CURRENCY_PRESETS.find(x => x.code === preset.value);
        if (found) {
          container.querySelector('#fin-code').value = found.code;
          container.querySelector('#fin-symbol').value = found.symbol;
          container.querySelector('#fin-pos').value = found.position;
          container.querySelector('#fin-dec').value = String(found.decimals);
        }
      });
      finForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(finForm);
        Store.updateSettings('finance', {
          currencyCode: fd.get('currencyCode').trim().toUpperCase(),
          currencySymbol: fd.get('currencySymbol').trim(),
          currencyPosition: fd.get('currencyPosition'),
          decimals: Number(fd.get('decimals')),
          valuationMethod: fd.get('valuationMethod'),
          accountingStandard: fd.get('accountingStandard').trim()
        });
        global.Gestock.App.refreshChrome();
        global.Gestock.App.toast('Paramètres financiers & IAS 2 appliqués.', 'success');
        render(container);
      });
    }

    container.querySelectorAll('[data-def-vat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rate = Number(btn.dataset.defVat);
        Store.updateSettings('finance', { defaultVatRate: rate });
        global.Gestock.App.refreshChrome();
        global.Gestock.App.toast(`Taux de TVA par défaut fixé à ${rate}%.`, 'success');
        render(container);
      });
    });

    container.querySelectorAll('[data-del-vat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = s.finance.vatRates.find(v => v.id === btn.dataset.delVat);
        global.Gestock.App.doubleConfirmDelete({
          title: 'Supprimer un taux de TVA',
          itemName: target ? target.label : 'ce taux',
          impactText: 'Ce taux ne sera plus proposé lors de la création de nouveaux produits.',
          onConfirm: () => {
            const nextRates = s.finance.vatRates.filter(v => v.id !== btn.dataset.delVat);
            Store.updateSettings('finance', { vatRates: nextRates });
            render(container);
          }
        });
      });
    });

    const addVat = container.querySelector('#add-vat-form');
    if (addVat) {
      addVat.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(addVat);
        const nextRates = [...s.finance.vatRates, { id: 'vat_' + Date.now(), label: fd.get('label').trim(), rate: Number(fd.get('rate')), isDefault: false }];
        Store.updateSettings('finance', { vatRates: nextRates });
        global.Gestock.App.toast('Nouveau taux de TVA ajouté.', 'success');
        render(container);
      });
    }

    const numForm = container.querySelector('#set-num-form');
    if (numForm) {
      numForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(numForm);
        Store.updateSettings('numbering', {
          invoicePrefix: fd.get('invoicePrefix'),
          nextInvoiceNumber: Math.max(1, Number(fd.get('nextInvoiceNumber'))),
          ticketPrefix: fd.get('ticketPrefix'),
          nextTicketNumber: Math.max(1, Number(fd.get('nextTicketNumber'))),
          paymentPrefix: fd.get('paymentPrefix'),
          nextPaymentNumber: Math.max(1, Number(fd.get('nextPaymentNumber'))),
          movementPrefix: fd.get('movementPrefix'),
          nextMovementNumber: Math.max(1, Number(fd.get('nextMovementNumber'))),
          poPrefix: fd.get('poPrefix'),
          nextPoNumber: Math.max(1, Number(fd.get('nextPoNumber'))),
          creditNotePrefix: fd.get('creditNotePrefix'),
          nextCreditNoteNumber: Math.max(1, Number(fd.get('nextCreditNoteNumber'))),
          correctionPrefix: fd.get('correctionPrefix'),
          nextCorrectionNumber: Math.max(1, Number(fd.get('nextCorrectionNumber'))),
          cashDepositPrefix: fd.get('cashDepositPrefix'),
          nextCashDepositNumber: Math.max(1, Number(fd.get('nextCashDepositNumber'))),
          supplierInvPrefix: fd.get('supplierInvPrefix'),
          nextSupplierInvNumber: Math.max(1, Number(fd.get('nextSupplierInvNumber'))),
          supplierPayPrefix: fd.get('supplierPayPrefix'),
          nextSupplierPayNumber: Math.max(1, Number(fd.get('nextSupplierPayNumber')))
        });
        global.Gestock.App.toast('Séquences de numérotation enregistrées.', 'success');
      });
    }

    const posForm = container.querySelector('#set-pos-form');
    if (posForm) {
      posForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(posForm);
        Store.updateSettings('pos', {
          defaultCreditLimit: Math.max(0, Number(fd.get('defaultCreditLimit'))),
          defaultPaymentTermDays: Math.max(0, Number(fd.get('defaultPaymentTermDays'))),
          maxDiscountPercent: Math.min(100, Math.max(0, Number(fd.get('maxDiscountPercent')))),
          defaultWarehouseId: fd.get('defaultWarehouseId'),
          strictCreditLimit: posForm.querySelector('[name="strictCreditLimit"]').checked,
          allowNegativeStock: posForm.querySelector('[name="allowNegativeStock"]').checked,
          autoPrintReceipt: posForm.querySelector('[name="autoPrintReceipt"]').checked
        });
        global.Gestock.App.toast('Paramètres Caisse & Crédit enregistrés.', 'success');
      });
    }

    container.querySelectorAll('[data-toggle-pm]').forEach(chk => {
      chk.addEventListener('change', () => {
        const updated = s.pos.paymentMethods.map(m => m.id === chk.dataset.togglePm ? { ...m, enabled: chk.checked } : m);
        Store.updateSettings('pos', { paymentMethods: updated });
        global.Gestock.App.toast('Modes de règlement mis à jour.', 'info');
      });
    });

    const addPm = container.querySelector('#add-pm-form');
    if (addPm) {
      addPm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(addPm);
        const updated = [...s.pos.paymentMethods, { id: 'pm_' + Date.now(), label: fd.get('label').trim(), enabled: true, accountCode: fd.get('accountCode').trim() || '521' }];
        Store.updateSettings('pos', { paymentMethods: updated });
        global.Gestock.App.toast('Mode de règlement ajouté.', 'success');
        render(container);
      });
    }

    // Référentiels
    const addCat = container.querySelector('#add-cat-form');
    if (addCat) addCat.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = new FormData(addCat).get('name').trim();
      if (name && !s.referentials.categories.includes(name)) {
        Store.updateSettings('referentials', { categories: [...s.referentials.categories, name] });
        render(container);
      }
    });
    container.querySelectorAll('[data-del-cat]').forEach(b => b.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une catégorie',
        itemName: b.dataset.delCat,
        impactText: 'Cette catégorie ne sera plus proposée pour les nouveaux articles.',
        onConfirm: () => {
          Store.updateSettings('referentials', { categories: s.referentials.categories.filter(c => c !== b.dataset.delCat) });
          render(container);
        }
      });
    }));

    const addUnit = container.querySelector('#add-unit-form');
    if (addUnit) addUnit.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addUnit);
      const code = fd.get('code').trim().toUpperCase();
      const label = fd.get('label').trim();
      if (code && label) {
        Store.updateSettings('referentials', { units: [...s.referentials.units, { code, label }] });
        render(container);
      }
    });
    container.querySelectorAll('[data-del-unit]').forEach(b => b.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une unité de mesure',
        itemName: b.dataset.delUnit,
        impactText: 'Cette unité ne sera plus disponible dans les listes de sélection.',
        onConfirm: () => {
          Store.updateSettings('referentials', { units: s.referentials.units.filter(u => u.code !== b.dataset.delUnit) });
          render(container);
        }
      });
    }));

    const addLoc = container.querySelector('#add-loc-form');
    if (addLoc) addLoc.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = new FormData(addLoc).get('name').trim();
      const locs = s.referentials.locations || [];
      if (name && !locs.includes(name)) {
        Store.updateSettings('referentials', { locations: [...locs, name] });
        global.Gestock.App.toast('Emplacement rayon ajouté.', 'success');
        render(container);
      }
    });
    container.querySelectorAll('[data-del-loc]').forEach(b => b.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer un emplacement rayon',
        itemName: b.dataset.delLoc,
        impactText: 'Cet emplacement ne sera plus proposé pour les nouvelles affectations.',
        onConfirm: () => {
          Store.updateSettings('referentials', { locations: (s.referentials.locations || []).filter(l => l !== b.dataset.delLoc) });
          render(container);
        }
      });
    }));

    const addFam = container.querySelector('#add-fam-form');
    if (addFam) addFam.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = new FormData(addFam).get('name').trim();
      const fams = s.referentials.families || [];
      if (name && !fams.includes(name)) {
        Store.updateSettings('referentials', { families: [...fams, name] });
        global.Gestock.App.toast('Famille produit ajoutée.', 'success');
        render(container);
      }
    });
    container.querySelectorAll('[data-del-fam]').forEach(b => b.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer une famille produit',
        itemName: b.dataset.delFam,
        impactText: 'Cette famille ne sera plus proposée pour les nouveaux articles.',
        onConfirm: () => {
          Store.updateSettings('referentials', { families: (s.referentials.families || []).filter(f => f !== b.dataset.delFam) });
          render(container);
        }
      });
    }));

    const addWh = container.querySelector('#add-wh-form');
    if (addWh) addWh.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addWh);
      try {
        Store.saveWarehouse({
          code: fd.get('code'),
          name: fd.get('name'),
          location: fd.get('location'),
          type: fd.get('type')
        });
        global.Gestock.App.toast('Nouveau site ajouté.', 'success');
        render(container);
      } catch (err) {
        global.Gestock.App.toast(err.message, 'error');
      }
    });
    container.querySelectorAll('[data-set-sale-wh]').forEach(b => b.addEventListener('click', () => {
      const target = s.referentials.warehouses.find(w => w.id === b.dataset.setSaleWh);
      global.Gestock.App.confirmAction({
        title: 'Changer le Site de Vente unique',
        message: `Définir "${target ? target.name : ''}" comme l'unique Site de Vente ? L'ancien site de vente deviendra automatiquement un Site de Stockage.`,
        confirmLabel: 'Confirmer le basculement',
        onConfirm: () => {
          Store.setSaleWarehouse(b.dataset.setSaleWh);
          global.Gestock.App.toast(`"${target ? target.name : ''}" est désormais le Site de Vente unique.`, 'success');
          render(container);
        }
      });
    }));
    container.querySelectorAll('[data-del-wh]').forEach(b => b.addEventListener('click', () => {
      const target = s.referentials.warehouses.find(w => w.id === b.dataset.delWh);
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer un entrepôt',
        itemName: target ? `${target.code} — ${target.name}` : 'cet entrepôt',
        impactText: 'L\'entrepôt sera retiré des sites actifs.',
        onConfirm: () => {
          Store.updateSettings('referentials', { warehouses: s.referentials.warehouses.filter(w => w.id !== b.dataset.delWh) });
          render(container);
        }
      });
    }));

    // Réseau LAN & Cloud Supabase
    container.querySelectorAll('[data-copy-url]').forEach(btn => {
      btn.addEventListener('click', () => {
        const txt = btn.dataset.copyUrl;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => global.Gestock.App.toast('Adresse copiée : ' + txt, 'success'));
        } else {
          global.Gestock.App.toast('Adresse : ' + txt, 'info');
        }
      });
    });

    const btnPull = container.querySelector('#btn-sync-pull');
    if (btnPull && global.Gestock.Sync) {
      btnPull.addEventListener('click', async () => {
        const ok = await global.Gestock.Sync.pullNow(false);
        global.Gestock.App.toast(ok ? 'Base actualisée depuis le serveur partagé.' : 'Aucune donnée distante plus récente trouvée.', ok ? 'success' : 'info');
        render(container);
      });
    }

    const btnPush = container.querySelector('#btn-sync-push');
    if (btnPush && global.Gestock.Sync) {
      btnPush.addEventListener('click', async () => {
        const ok = await global.Gestock.Sync.pushNow();
        global.Gestock.App.toast(ok ? 'Base envoyée sur le serveur partagé.' : 'Échec de l\'envoi vers le serveur.', ok ? 'success' : 'error');
        render(container);
      });
    }

    const btnSnap = container.querySelector('#btn-sb-snapshot');
    if (btnSnap && global.Gestock.Sync) {
      btnSnap.addEventListener('click', async () => {
        try {
          const snapId = await global.Gestock.Sync.saveSupabaseSnapshot();
          global.Gestock.App.toast(`Sauvegarde SQL enregistrée dans Supabase (#${snapId}).`, 'success');
        } catch (err) {
          global.Gestock.App.toast('Erreur sauvegarde SQL : ' + err.message, 'error');
        }
      });
    }

    const sbForm = container.querySelector('#set-supabase-form');
    if (sbForm && global.Gestock.Sync) {
      const fb = container.querySelector('#sb-test-feedback');
      const showFb = (msg, ok) => {
        if (!fb) return;
        fb.style.display = 'block';
        fb.style.background = ok ? 'var(--success-soft)' : 'var(--danger-soft)';
        fb.style.color = ok ? '#065f46' : '#991b1b';
        fb.style.border = ok ? '1px solid #a7f3d0' : '1px solid #fecaca';
        fb.textContent = msg;
      };
      const readSbForm = () => ({
        url: (container.querySelector('#sb-url').value || '').trim(),
        anonKey: (container.querySelector('#sb-key').value || '').trim(),
        workspaceId: (container.querySelector('#sb-ws').value || 'principal').trim() || 'principal'
      });

      const btnTest = container.querySelector('#btn-sb-test');
      if (btnTest) {
        btnTest.addEventListener('click', async () => {
          showFb('Test de connexion à Supabase en cours...', true);
          const res = await global.Gestock.Sync.testSupabaseConnection(readSbForm());
          if (res.ok) {
            showFb(
              res.exists
                ? `Connexion réussie ! Base GeStock trouvée dans Supabase (version ${res.version}).`
                : 'Connexion réussie ! La table gestock_state est prête à recevoir vos données.',
              true
            );
          } else {
            showFb(res.error || 'Connexion impossible.', false);
          }
        });
      }

      sbForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cfg = readSbForm();
        global.Gestock.App.confirmAction({
          title: 'Migrer les données vers Supabase',
          message: `Envoyer l'intégralité de la base actuelle (logo, paramètres, produits, stocks, ventes, clients, fournisseurs) vers Supabase (${cfg.url} · espace "${cfg.workspaceId}") et activer la synchronisation en ligne ?`,
          confirmLabel: 'Migrer & Activer Supabase',
          onConfirm: async () => {
            showFb('Migration en cours vers Supabase...', true);
            const res = await global.Gestock.Sync.migrateLocalToSupabase(cfg);
            if (res.ok) {
              global.Gestock.App.toast('Migration vers Supabase réussie ! Synchronisation Cloud active.', 'success');
              render(container);
            } else {
              showFb(res.error || 'Erreur lors de la migration.', false);
              global.Gestock.App.toast('Erreur migration Supabase : ' + (res.error || ''), 'error');
            }
          }
        });
      });

      const btnDis = container.querySelector('#btn-sb-disable');
      if (btnDis) {
        btnDis.addEventListener('click', () => {
          global.Gestock.App.confirmAction({
            title: 'Désactiver la synchronisation Cloud Supabase',
            message: 'Revenir en mode Réseau Local (LAN) ou Local navigateur ? Vos données sur Supabase restent intactes.',
            confirmLabel: 'Désactiver le Cloud',
            onConfirm: async () => {
              global.Gestock.Sync.clearCloudConfig();
              await global.Gestock.Sync.bootstrap();
              global.Gestock.App.toast('Synchronisation Supabase désactivée.', 'info');
              render(container);
            }
          });
        });
      }
    }

    // Données & Sauvegarde
    const bkp = container.querySelector('#btn-backup-json');
    if (bkp) bkp.addEventListener('click', () => {
      global.Gestock.Storage.exportJSON(Store.getState());
      global.Gestock.App.toast('Sauvegarde JSON téléchargée.', 'success');
    });

    const restore = container.querySelector('#inp-restore-json');
    if (restore) restore.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          Store.replaceState(parsed);
          global.Gestock.App.refreshChrome();
          global.Gestock.App.toast('Sauvegarde restaurée avec succès.', 'success');
          render(container);
        } catch (err) {
          global.Gestock.App.toast('Erreur : ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    const rDemo = container.querySelector('#btn-reset-demo');
    if (rDemo) rDemo.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Recharger les données de démonstration',
        itemName: 'la base actuelle',
        impactText: 'Toutes vos saisies actuelles seront remplacées par le jeu de données de démonstration.',
        onConfirm: () => {
          Store.resetToDemo();
          global.Gestock.App.refreshChrome();
          global.Gestock.App.toast('Données de démonstration rechargées.', 'info');
          render(container);
        }
      });
    });

    const rEmpty = container.querySelector('#btn-reset-empty');
    if (rEmpty) rEmpty.addEventListener('click', () => {
      global.Gestock.App.doubleConfirmDelete({
        title: 'Passer en Base Production Vierge',
        itemName: 'toutes les données (produits, stocks, ventes, clients)',
        impactText: 'Toutes les données commerciales seront effacées pour démarrer une nouvelle exploitation à zéro.',
        onConfirm: () => {
          Store.resetToEmpty();
          global.Gestock.App.refreshChrome();
          global.Gestock.App.toast('Base réinitialisée en mode production vierge.', 'warning');
          render(container);
        }
      });
    });
  }

  function setActiveTab(tab) {
    if (tab) activeTab = tab;
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Settings = { render, setActiveTab };
})(window);
