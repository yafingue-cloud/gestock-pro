/**
 * GeStock Pro — Module Caisse (POS) Fluide & Épurée
 * - Saisie assistée (autocomplete clavier ↑/↓/Entrée + clic) dans le champ de recherche
 * - Paiement Multi-Modes (Espèces + Mobile Money + Carte + Virement + Chèque)
 * - Blocage strict Vente Comptant si montant versé < total vente + calcul automatique monnaie à remettre
 * - Vente à Crédit avec contrôle du plafond client et acompte multi-modes
 */
(function (global) {
  'use strict';

  const posState = {
    search: '',
    acIndex: 0,
    acOpen: false,
    category: 'ALL',
    saleType: 'cash', // 'cash' | 'credit'
    customerId: 'cust_walkin',
    paymentSplits: [
      { id: 'sp_1', method: 'cash', amount: '', reference: '' }
    ],
    notes: '',
    cart: [] // [{ productId, qty, discountPct }]
  };

  function getEnabledMethods() {
    const methods = global.Gestock.Store.getState().settings.pos.paymentMethods.filter(m => m.enabled);
    return methods.length > 0 ? methods : [{ id: 'cash', label: 'Espèces', enabled: true }];
  }

  function ensurePaymentSplits() {
    const enabled = getEnabledMethods();
    if (!Array.isArray(posState.paymentSplits) || posState.paymentSplits.length === 0) {
      posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabled[0].id, amount: '', reference: '' }];
    }
    posState.paymentSplits.forEach(sp => {
      if (!enabled.find(m => m.id === sp.method)) sp.method = enabled[0].id;
    });
  }

  function getTotalTendered() {
    return posState.paymentSplits.reduce((sum, sp) => {
      const val = Number(String(sp.amount || '').replace(/[^\d.]/g, ''));
      return sum + (isNaN(val) ? 0 : Math.max(0, val));
    }, 0);
  }

  function addToCart(productId) {
    const Store = global.Gestock.Store;
    const state = Store.getState();
    const p = state.products.find(x => x.id === productId);
    if (!p) return;

    const existing = posState.cart.find(c => c.productId === productId);
    const nextQty = existing ? existing.qty + 1 : 1;

    if (!state.settings.pos.allowNegativeStock && nextQty > p.stockQty) {
      global.Gestock.App.toast(`Stock maximum atteint pour ${p.name} (${p.stockQty} dispo).`, 'warning');
      return;
    }

    if (existing) {
      existing.qty = nextQty;
    } else {
      posState.cart.push({ productId: p.id, qty: 1, discountPct: 0 });
    }
    global.Gestock.App.renderCurrentView();
  }

  function updateQty(productId, newQty) {
    const state = global.Gestock.Store.getState();
    const p = state.products.find(x => x.id === productId);
    const q = Number(newQty);
    if (q <= 0) {
      posState.cart = posState.cart.filter(c => c.productId !== productId);
    } else {
      if (p && !state.settings.pos.allowNegativeStock && q > p.stockQty) {
        global.Gestock.App.toast(`Stock disponible : ${p.stockQty}`, 'warning');
        return;
      }
      const line = posState.cart.find(c => c.productId === productId);
      if (line) line.qty = q;
    }
    global.Gestock.App.renderCurrentView();
  }

  function updateDiscount(productId, disc) {
    const maxDisc = global.Gestock.Store.getState().settings.pos.maxDiscountPercent || 25;
    const clamped = Math.min(maxDisc, Math.max(0, Number(disc || 0)));
    const line = posState.cart.find(c => c.productId === productId);
    if (line) line.discountPct = clamped;
    global.Gestock.App.renderCurrentView();
  }

  function computeCartTotals() {
    const state = global.Gestock.Store.getState();
    const V = global.Gestock.Valuation;
    const dec = state.settings.finance.decimals;
    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;

    const detailed = posState.cart.map((c) => {
      const p = state.products.find(x => x.id === c.productId);
      if (!p) return null;
      const calc = V.computeLineAmounts(p.salePriceHT, c.qty, c.discountPct, p.vatRate, dec);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return { ...c, product: p, ...calc };
    }).filter(Boolean);

    return {
      lines: detailed,
      totalHT: V.roundMoney(totalHT, dec),
      totalVAT: V.roundMoney(totalVAT, dec),
      totalTTC: V.roundMoney(totalTTC, dec)
    };
  }

  function filterProducts(state, query, category) {
    const q = (query || '').trim().toLowerCase();
    return state.products.filter((p) => {
      if (p.dormant || !p.active) return false;
      if (category && category !== 'ALL' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function highlightMatch(text, query) {
    const F = global.Gestock.Format;
    const safe = F.esc(text);
    const q = (query || '').trim();
    if (!q) return safe;
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(`(${escapedQ})`, 'ig'), '<span class="pos-ac-mark">$1</span>');
  }

  function renderGridCardsHtml(products, state) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, state.settings);
    if (products.length === 0) {
      return '<div class="empty-state" style="grid-column:1/-1;">Aucun produit ne correspond à votre recherche.</div>';
    }
    return products.map(p => {
      const out = p.stockQty <= 0 && !state.settings.pos.allowNegativeStock;
      const stockClass = p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success');
      return `
        <div class="pos-card ${out ? 'out-of-stock' : ''}" data-add-prod="${F.esc(p.id)}">
          <button type="button" class="pos-card-info-btn" data-info-prod="${F.esc(p.id)}" title="Voir la fiche produit complète">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          </button>
          <div>
            <div class="pos-card-cat">${F.esc(p.category)}</div>
            <div class="pos-card-name" style="margin-top:3px;">${F.esc(p.name)}</div>
            <div class="text-muted mono" style="font-size:11px;margin-top:2px;">${F.esc(p.sku)}</div>
          </div>
          <div class="pos-card-footer">
            <div>
              <div class="pos-card-price money">${fmt(p.salePriceTTC)}</div>
              <div class="text-muted" style="font-size:10.5px;">TVA ${p.vatRate}% · ${F.esc(p.unit)}</div>
            </div>
            <span class="badge ${stockClass}">${p.stockQty}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function updatePaymentSummaryDOM(container, totals, state) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, state.settings);
    const totalTendered = getTotalTendered();
    const statusBox = container.querySelector('#pos-pay-status-box');
    const checkoutBtn = container.querySelector('#pos-checkout');
    const canSell = global.Gestock.Store.hasPermission('pos:create');

    if (posState.saleType === 'cash') {
      const diff = totalTendered - totals.totalTTC;
      const isEnough = totals.lines.length > 0 && totalTendered >= totals.totalTTC;
      if (statusBox) {
        if (totals.lines.length === 0) {
          statusBox.innerHTML = '';
        } else if (diff < 0) {
          statusBox.innerHTML = `
            <div style="padding:7px 10px;border-radius:6px;background:var(--danger-soft);border:1px solid var(--danger-border);font-size:12px;">
              <div class="row-between">
                <span class="text-danger font-semibold">Encaissement insuffisant</span>
                <strong class="money text-danger">Manque : ${fmt(Math.abs(diff))}</strong>
              </div>
              <div class="text-muted" style="font-size:11px;margin-top:2px;">Versé : ${fmt(totalTendered)} / À payer : ${fmt(totals.totalTTC)}</div>
            </div>
          `;
        } else {
          statusBox.innerHTML = `
            <div style="padding:7px 10px;border-radius:6px;background:var(--success-soft);border:1px solid var(--success-border);font-size:12px;">
              <div class="row-between">
                <span class="text-success font-semibold">Monnaie à remettre au client :</span>
                <strong class="money text-success" style="font-size:14px;">${fmt(diff)}</strong>
              </div>
              <div class="text-muted" style="font-size:11px;margin-top:2px;">Total versé : ${fmt(totalTendered)}</div>
            </div>
          `;
        }
      }
      if (checkoutBtn) {
        checkoutBtn.disabled = !canSell || !isEnough;
      }
    } else {
      const paidNow = Math.min(totals.totalTTC, totalTendered);
      const remaining = Math.max(0, totals.totalTTC - paidNow);
      if (statusBox) {
        statusBox.innerHTML = `
          <div style="padding:7px 10px;border-radius:6px;background:#fff;border:1px solid var(--border);font-size:12px;">
            <div class="row-between"><span class="text-secondary">Acompte encaissé :</span><strong class="money text-success">${fmt(paidNow)}</strong></div>
            <div class="row-between" style="margin-top:2px;"><span class="text-secondary">Reste porté à crédit :</span><strong class="money text-danger">${fmt(remaining)}</strong></div>
          </div>
        `;
      }
      if (checkoutBtn) {
        const hasCreditCustomer = Boolean(posState.customerId && posState.customerId !== 'cust_walkin');
        checkoutBtn.disabled = !canSell || totals.lines.length === 0 || !hasCreditCustomer;
      }
    }
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    ensurePaymentSplits();
    const enabledMethods = getEnabledMethods();
    const products = filterProducts(state, posState.search, posState.category);
    const totals = computeCartTotals();
    const creditCustomers = state.customers.filter(c => !c.isWalkIn);
    const canDiscount = Store.hasPermission('pos:discount');

    if (posState.saleType === 'credit') {
      if (posState.customerId === 'cust_walkin' || !creditCustomers.find(c => c.id === posState.customerId)) {
        posState.customerId = '';
      }
    } else if (!state.customers.find(c => c.id === posState.customerId)) {
      posState.customerId = 'cust_walkin';
    }

    const selectedCustomer = posState.customerId ? (state.customers.find(c => c.id === posState.customerId) || null) : null;
    const custSummary = selectedCustomer && !selectedCustomer.isWalkIn ? Store.getCustomerSummary(selectedCustomer.id) : null;
    const totalTendered = getTotalTendered();
    const remainingCredit = posState.saleType === 'credit' ? Math.max(0, totals.totalTTC - Math.min(totals.totalTTC, totalTendered)) : 0;
    const willExceedLimit = custSummary && custSummary.creditLimit > 0 && (custSummary.balanceDue + remainingCredit > custSummary.creditLimit);

    const cartCount = posState.cart.reduce((s, c) => s + c.qty, 0);

    container.innerHTML = `
      <!-- Barre rapide mobile collée en haut : bascule immédiate Comptant / Crédit + client + saut au panier -->
      <div class="pos-mobile-quickbar" id="pos-mobile-quickbar">
        <div class="pos-mob-switch">
          <button type="button" class="btn btn-sm ${posState.saleType === 'cash' ? 'btn-success' : 'btn-ghost'}" id="mob-mode-cash">Comptant</button>
          <button type="button" class="btn btn-sm ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="mob-mode-credit">À Crédit</button>
        </div>
        <button type="button" class="btn btn-sm btn-soft-primary" id="mob-jump-cart" style="flex-shrink:0;">
          Panier (${cartCount}) · <span class="money">${fmt(totals.totalTTC)}</span> ↓
        </button>
        ${posState.saleType === 'credit' ? `
          <div style="grid-column:1 / -1;width:100%;">
            <select class="select" id="mob-pos-customer" style="padding:7px 10px;font-size:14px;min-height:40px;${!posState.customerId ? 'border-color:var(--warning);background:var(--warning-soft);' : ''}">
              <option value="" ${!posState.customerId ? 'selected' : ''}>-- Choisir le client à crédit (obligatoire) --</option>
              ${creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="pos-layout">
        <!-- COLONNE GAUCHE : Saisie assistée & Catalogue fluide -->
        <div class="pos-catalog">
          <div class="row" style="gap:10px;">
            <div class="pos-search-wrap">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="input" id="pos-search" placeholder="Saisie assistée : tapez un nom, SKU ou scannez un code-barres (F2)..." value="${F.esc(posState.search)}" autocomplete="off" />
              </div>
              <div class="pos-autocomplete" id="pos-autocomplete"></div>
            </div>
            <span class="badge badge-neutral" id="pos-prod-count">${products.length} articles</span>
          </div>

          <div class="pill-bar">
            <button class="pill ${posState.category === 'ALL' ? 'active' : ''}" data-pos-cat="ALL">Tous</button>
            ${state.settings.referentials.categories.map(cat => `
              <button class="pill ${posState.category === cat ? 'active' : ''}" data-pos-cat="${F.esc(cat)}">${F.esc(cat)}</button>
            `).join('')}
          </div>

          <div class="pos-grid" id="pos-grid">
            ${renderGridCardsHtml(products, state)}
          </div>
        </div>

        <!-- COLONNE DROITE : Panier & Règlement Multi-Modes -->
        <aside class="pos-cart" id="pos-cart-section">
          <div style="padding:11px 14px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
            <div class="row-between">
              <div class="font-bold" style="font-size:14.5px;">Panier <span class="badge badge-primary" style="margin-left:4px;">${posState.cart.reduce((s, c) => s + c.qty, 0)}</span></div>
              ${posState.cart.length > 0 ? '<button class="btn btn-ghost btn-sm text-danger" id="pos-clear">Vider</button>' : ''}
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg-subtle);padding:3px;border-radius:8px;border:1px solid var(--border);">
              <button class="btn btn-sm ${posState.saleType === 'cash' ? 'btn-primary' : 'btn-ghost'}" id="mode-cash">Vente Comptant</button>
              <button class="btn btn-sm ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="mode-credit">Vente à Crédit</button>
            </div>

            <div>
              <select class="select" id="pos-customer" style="padding:6px 10px;font-size:13px;${posState.saleType === 'credit' && !posState.customerId ? 'border-color:var(--warning);' : ''}">
                ${posState.saleType === 'cash'
                  ? state.customers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)}${!c.isWalkIn ? ' (' + F.esc(c.code) + ')' : ''}</option>`).join('')
                  : `<option value="" ${!posState.customerId ? 'selected' : ''}>-- Choisir un client à crédit (obligatoire) --</option>` +
                    creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')
                }
              </select>
              ${posState.saleType === 'credit' && !posState.customerId ? `
                <div style="margin-top:6px;padding:7px 10px;border-radius:6px;background:var(--warning-soft);border:1px solid var(--warning-border);font-size:11.5px;color:#92400e;">
                  Sélectionnez le client concerné avant de valider la vente à crédit.
                </div>
              ` : ''}
              ${posState.saleType === 'credit' && custSummary ? `
                <div style="margin-top:6px;padding:7px 10px;border-radius:6px;background:${willExceedLimit ? 'var(--danger-soft)' : 'var(--bg-subtle)'};border:1px solid ${willExceedLimit ? 'var(--danger-border)' : 'var(--border)'};font-size:11.5px;">
                  <div class="row-between">
                    <span class="text-secondary">Encours : <strong class="money">${fmt(custSummary.balanceDue)}</strong></span>
                    <span class="${willExceedLimit ? 'text-danger font-bold' : 'text-success font-semibold'}">Dispo : ${fmt(custSummary.availableCredit)}</span>
                  </div>
                  <div class="progress" style="margin-top:4px;">
                    <div class="progress-fill ${willExceedLimit ? 'danger' : (custSummary.creditUsagePct > 75 ? 'warning' : 'success')}" style="width:${Math.min(100, custSummary.creditLimit > 0 ? Math.round(((custSummary.balanceDue + remainingCredit) / custSummary.creditLimit) * 100) : 0)}%;"></div>
                  </div>
                  ${willExceedLimit ? '<div class="text-danger font-semibold" style="margin-top:3px;">Plafond de crédit dépassé !</div>' : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Lignes du panier -->
          <div class="cart-items">
            ${totals.lines.length === 0 ? `
              <div class="empty-state" style="padding:32px 12px;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.45;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                <div style="font-size:12.5px;">Saisissez un nom dans la recherche assistée, scannez ou cliquez sur un produit.</div>
              </div>
            ` : totals.lines.map(l => `
              <div class="cart-item">
                <div class="row-between" style="align-items:flex-start;">
                  <div style="min-width:0;flex:1;">
                    <div class="font-semibold truncate" style="font-size:13px;">${F.esc(l.product.name)}</div>
                    <div class="text-muted" style="font-size:11px;">${fmt(l.product.salePriceTTC)} / ${F.esc(l.product.unit)} · TVA ${l.product.vatRate}%</div>
                  </div>
                  <button class="btn-icon text-danger" data-rm-line="${F.esc(l.productId)}" title="Retirer">×</button>
                </div>
                <div class="row-between">
                  <div class="row" style="gap:6px;">
                    <div class="qty-stepper">
                      <button type="button" data-dec="${F.esc(l.productId)}">−</button>
                      <input type="number" min="1" value="${l.qty}" data-qty-input="${F.esc(l.productId)}" />
                      <button type="button" data-inc="${F.esc(l.productId)}">+</button>
                    </div>
                    ${canDiscount ? `<input type="number" min="0" max="${state.settings.pos.maxDiscountPercent}" value="${l.discountPct || ''}" placeholder="Rem%" title="Remise ligne (%)" data-disc-input="${F.esc(l.productId)}" class="input" style="width:56px;padding:4px 6px;font-size:11.5px;" />` : ''}
                  </div>
                  <div class="font-bold money" style="font-size:13.5px;">${fmt(l.totalTTC)}</div>
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Totaux & Règlement Multi-Modes -->
          <div style="padding:11px 14px;border-top:1px solid var(--border);background:var(--bg-subtle);display:flex;flex-direction:column;gap:8px;">
            <div class="stack-sm" style="gap:2px;font-size:12px;">
              <div class="row-between"><span class="text-muted">Total Hors Taxes</span><span class="money">${fmt(totals.totalHT)}</span></div>
              <div class="row-between"><span class="text-muted">TVA</span><span class="money">${fmt(totals.totalVAT)}</span></div>
              <div class="row-between" style="font-size:16.5px;font-weight:800;padding-top:4px;border-top:1px solid var(--border);">
                <span>TOTAL TTC</span>
                <span class="money text-primary">${fmt(totals.totalTTC)}</span>
              </div>
            </div>

            <!-- Bloc Multi-Paiements -->
            <div style="display:flex;flex-direction:column;gap:6px;">
              <div class="row-between">
                <span class="form-label" style="font-size:11.5px;margin:0;">${posState.saleType === 'cash' ? 'Règlement(s) encaissé(s) *' : 'Acompte(s) immédiat(s) (optionnel)'}</span>
                <div class="row" style="gap:4px;">
                  <button type="button" class="btn btn-ghost btn-sm" id="pos-fill-exact" style="padding:2px 7px;font-size:11px;color:var(--primary);" ${totals.totalTTC <= 0 ? 'disabled' : ''}>Montant exact</button>
                  <button type="button" class="btn btn-soft-primary btn-sm" id="pos-add-split" style="padding:2px 8px;font-size:11px;">+ Mode</button>
                </div>
              </div>

              <div class="stack-sm" style="gap:5px;max-height:115px;overflow-y:auto;">
                ${posState.paymentSplits.map((sp, idx) => `
                  <div style="display:flex;flex-direction:column;gap:4px;">
                    <div class="pay-split-row ${posState.paymentSplits.length === 1 ? 'single' : ''}">
                      <select class="select pos-sp-method" data-idx="${idx}" style="padding:5px 7px;font-size:12px;">
                        ${enabledMethods.map(m => `<option value="${F.esc(m.id)}" ${sp.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
                      </select>
                      <input type="text" inputmode="numeric" class="input num pos-sp-amount" data-idx="${idx}" value="${F.esc(sp.amount)}" placeholder="Montant" style="padding:5px 8px;font-size:12.5px;text-align:right;font-weight:600;" autocomplete="off" />
                      ${posState.paymentSplits.length > 1 ? `<button type="button" class="btn-icon text-danger pos-sp-rm" data-idx="${idx}" title="Supprimer ce mode">×</button>` : ''}
                    </div>
                    ${sp.method !== 'cash' ? `
                      <input type="text" class="input pos-sp-ref" data-idx="${idx}" value="${F.esc(sp.reference)}" placeholder="Réf. ${F.esc((enabledMethods.find(m => m.id === sp.method) || {}).label || '')} (optionnel)" style="padding:4px 8px;font-size:11px;" />
                    ` : ''}
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Indicateur Manque / Monnaie à rendre / Reste à crédit -->
            <div id="pos-pay-status-box"></div>

            <button class="btn ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-success'} btn-lg" id="pos-checkout" style="width:100%;">
              ${posState.saleType === 'credit' ? 'Valider la Facture à Crédit (F4)' : 'Encaisser la Vente (F4)'}
            </button>
          </div>
        </aside>
      </div>
    `;

    // Mise à jour immédiate du bandeau Manque / Monnaie & état du bouton
    updatePaymentSummaryDOM(container, totals, state);

    // Fonction de liaison des clics sur la grille produits
    function bindGridCards() {
      const gridEl = container.querySelector('#pos-grid');
      if (!gridEl) return;
      gridEl.querySelectorAll('[data-add-prod]').forEach(card => {
        card.addEventListener('click', () => addToCart(card.dataset.addProd));
      });
      gridEl.querySelectorAll('[data-info-prod]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          global.Gestock.Modules.Products.openProductSheet(btn.dataset.infoProd);
        });
      });
    }
    bindGridCards();

    // Saisie assistée (Autocomplete fluide sans perdre le focus !)
    const searchInput = container.querySelector('#pos-search');
    const acBox = container.querySelector('#pos-autocomplete');
    let currentSuggestions = [];

    function refreshAutocomplete() {
      const q = posState.search.trim();
      const filteredGrid = filterProducts(state, q, posState.category);
      const gridEl = container.querySelector('#pos-grid');
      const cntEl = container.querySelector('#pos-prod-count');
      if (gridEl) {
        gridEl.innerHTML = renderGridCardsHtml(filteredGrid, state);
        bindGridCards();
      }
      if (cntEl) cntEl.textContent = `${filteredGrid.length} articles`;

      if (!q) {
        acBox.classList.remove('open');
        acBox.innerHTML = '';
        currentSuggestions = [];
        return;
      }

      // Suggestions sur tout le catalogue actif (même hors catégorie filtrée pour assistance maximale)
      currentSuggestions = filterProducts(state, q, 'ALL').slice(0, 8);
      if (posState.acIndex >= currentSuggestions.length) posState.acIndex = 0;

      if (currentSuggestions.length === 0) {
        acBox.innerHTML = '<div style="padding:12px;text-align:center;color:var(--text-muted);font-size:12.5px;">Aucun produit trouvé pour cette recherche.</div>';
        acBox.classList.add('open');
        return;
      }

      acBox.innerHTML = currentSuggestions.map((p, idx) => {
        const stBadge = p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success');
        return `
          <button type="button" class="pos-ac-item ${idx === posState.acIndex ? 'active' : ''}" data-ac-id="${F.esc(p.id)}">
            <div style="min-width:0;flex:1;">
              <div class="font-semibold truncate" style="font-size:13px;">${highlightMatch(p.name, q)}</div>
              <div class="text-muted mono" style="font-size:11px;">${highlightMatch(p.sku, q)} · EAN ${highlightMatch(p.barcode, q)} · ${F.esc(p.category)}</div>
            </div>
            <div class="row" style="gap:8px;flex-shrink:0;">
              <span class="badge ${stBadge}">${p.stockQty} ${F.esc(p.unit)}</span>
              <strong class="money text-primary">${fmt(p.salePriceTTC)}</strong>
            </div>
          </button>
        `;
      }).join('');
      acBox.classList.add('open');

      acBox.querySelectorAll('[data-ac-id]').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          posState.search = '';
          posState.acIndex = 0;
          addToCart(btn.dataset.acId);
          setTimeout(() => { const el = document.getElementById('pos-search'); if (el) el.focus(); }, 20);
        });
      });
    }

    searchInput.addEventListener('input', (e) => {
      posState.search = e.target.value;
      posState.acIndex = 0;
      refreshAutocomplete();
    });

    searchInput.addEventListener('focus', () => {
      if (posState.search.trim()) refreshAutocomplete();
    });

    searchInput.addEventListener('blur', () => {
      setTimeout(() => { if (acBox) acBox.classList.remove('open'); }, 150);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && currentSuggestions.length > 0) {
        e.preventDefault();
        posState.acIndex = (posState.acIndex + 1) % currentSuggestions.length;
        refreshAutocomplete();
      } else if (e.key === 'ArrowUp' && currentSuggestions.length > 0) {
        e.preventDefault();
        posState.acIndex = (posState.acIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
        refreshAutocomplete();
      } else if (e.key === 'Enter' && posState.search.trim()) {
        e.preventDefault();
        const code = posState.search.trim().toLowerCase();
        const exact = state.products.find(p => !p.dormant && p.active && (p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code));
        const chosen = exact || currentSuggestions[posState.acIndex] || currentSuggestions[0];
        if (chosen) {
          posState.search = '';
          posState.acIndex = 0;
          addToCart(chosen.id);
          setTimeout(() => { const el = document.getElementById('pos-search'); if (el) el.focus(); }, 20);
        }
      } else if (e.key === 'Escape') {
        acBox.classList.remove('open');
      }
    });

    container.querySelectorAll('[data-pos-cat]').forEach(btn => {
      btn.addEventListener('click', () => { posState.category = btn.dataset.posCat; render(container); });
    });

    const clearBtn = container.querySelector('#pos-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        posState.cart = [];
        posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
        render(container);
      });
    }

    const switchToCash = () => {
      posState.saleType = 'cash';
      if (!posState.customerId) posState.customerId = 'cust_walkin';
      render(container);
    };
    const switchToCredit = () => {
      posState.saleType = 'credit';
      if (posState.customerId === 'cust_walkin' || !creditCustomers.find(c => c.id === posState.customerId)) {
        posState.customerId = '';
      }
      render(container);
    };

    container.querySelector('#mode-cash').addEventListener('click', switchToCash);
    container.querySelector('#mode-credit').addEventListener('click', switchToCredit);
    const mobCash = container.querySelector('#mob-mode-cash');
    const mobCredit = container.querySelector('#mob-mode-credit');
    if (mobCash) mobCash.addEventListener('click', switchToCash);
    if (mobCredit) mobCredit.addEventListener('click', switchToCredit);
    const mobCust = container.querySelector('#mob-pos-customer');
    if (mobCust) mobCust.addEventListener('change', (e) => { posState.customerId = e.target.value; render(container); });
    const mobJump = container.querySelector('#mob-jump-cart');
    if (mobJump) {
      mobJump.addEventListener('click', () => {
        const cartEl = container.querySelector('#pos-cart-section');
        if (cartEl) cartEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    container.querySelector('#pos-customer').addEventListener('change', (e) => {
      posState.customerId = e.target.value;
      render(container);
    });

    // Panier qté / remise
    container.querySelectorAll('[data-dec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const line = posState.cart.find(c => c.productId === btn.dataset.dec);
        if (line) updateQty(line.productId, line.qty - 1);
      });
    });
    container.querySelectorAll('[data-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const line = posState.cart.find(c => c.productId === btn.dataset.inc);
        if (line) updateQty(line.productId, line.qty + 1);
      });
    });
    container.querySelectorAll('[data-rm-line]').forEach(btn => {
      btn.addEventListener('click', () => updateQty(btn.dataset.rmLine, 0));
    });
    container.querySelectorAll('[data-qty-input]').forEach(inp => {
      inp.addEventListener('change', () => updateQty(inp.dataset.qtyInput, inp.value));
    });
    container.querySelectorAll('[data-disc-input]').forEach(inp => {
      inp.addEventListener('change', () => updateDiscount(inp.dataset.discInput, inp.value));
    });

    // Multi-paiements : ajout, montant exact, saisie in-place sans perte de curseur
    container.querySelector('#pos-fill-exact').addEventListener('click', () => {
      const others = posState.paymentSplits.slice(0, -1).reduce((s, sp) => s + Number(sp.amount || 0), 0);
      const remain = Math.max(0, totals.totalTTC - others);
      posState.paymentSplits[posState.paymentSplits.length - 1].amount = String(remain);
      render(container);
    });

    container.querySelector('#pos-add-split').addEventListener('click', () => {
      const used = new Set(posState.paymentSplits.map(s => s.method));
      const nextMethod = (enabledMethods.find(m => !used.has(m.id)) || enabledMethods[0]).id;
      const already = getTotalTendered();
      const remain = Math.max(0, totals.totalTTC - already);
      posState.paymentSplits.push({
        id: 'sp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        method: nextMethod,
        amount: remain > 0 ? String(remain) : '',
        reference: ''
      });
      render(container);
    });

    container.querySelectorAll('.pos-sp-method').forEach(sel => {
      sel.addEventListener('change', () => {
        posState.paymentSplits[Number(sel.dataset.idx)].method = sel.value;
        render(container);
      });
    });

    container.querySelectorAll('.pos-sp-amount').forEach(inp => {
      inp.addEventListener('input', (e) => {
        const clean = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.');
        posState.paymentSplits[Number(inp.dataset.idx)].amount = clean;
        // Mise à jour en direct SANS re-rendre l'input (curseur naturel gauche -> droite !)
        updatePaymentSummaryDOM(container, totals, state);
      });
    });

    container.querySelectorAll('.pos-sp-ref').forEach(inp => {
      inp.addEventListener('input', (e) => {
        posState.paymentSplits[Number(inp.dataset.idx)].reference = e.target.value;
      });
    });

    container.querySelectorAll('.pos-sp-rm').forEach(btn => {
      btn.addEventListener('click', () => {
        posState.paymentSplits.splice(Number(btn.dataset.idx), 1);
        render(container);
      });
    });

    container.querySelector('#pos-checkout').addEventListener('click', () => submitSale());
  }

  function submitSale() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    if (!Store.hasPermission('pos:create')) {
      global.Gestock.App.toast('Votre rôle ne dispose pas du droit d\'encaisser une vente.', 'error');
      return;
    }
    if (posState.cart.length === 0) return;

    const totals = computeCartTotals();
    const totalTendered = getTotalTendered();
    const fmt = (v) => F.formatMoney(v, state.settings);

    // Contrôle strict : vente à crédit oblige à choisir explicitement un client
    if (posState.saleType === 'credit' && (!posState.customerId || posState.customerId === 'cust_walkin')) {
      global.Gestock.App.toast('Veuillez sélectionner un client avant de valider une vente à crédit.', 'error');
      return;
    }

    // Contrôle strict côté interface : vente comptant impossible si montant versé < totalTTC
    if (posState.saleType === 'cash' && totalTendered < totals.totalTTC) {
      global.Gestock.App.toast(
        `Vente au comptant bloquée : montant encaissé (${fmt(totalTendered)}) inférieur au montant de la vente (${fmt(totals.totalTTC)}). Manque ${fmt(totals.totalTTC - totalTendered)}.`,
        'error'
      );
      return;
    }

    const cust = state.customers.find(c => c.id === posState.customerId) || state.customers[0];
    const enabledMethods = getEnabledMethods();
    const activeSplits = posState.paymentSplits
      .map(s => ({ method: s.method, amount: Number(s.amount || 0), reference: s.reference }))
      .filter(s => s.amount > 0);
    const splitsSummary = activeSplits.length > 0
      ? activeSplits.map(s => `${(enabledMethods.find(m => m.id === s.method) || { label: s.method }).label} : ${fmt(s.amount)}`).join(' · ')
      : 'Aucun acompte (100% crédit)';

    const changeDue = posState.saleType === 'cash' ? Math.max(0, totalTendered - totals.totalTTC) : 0;
    const creditAmt = posState.saleType === 'credit' ? Math.max(0, totals.totalTTC - Math.min(totals.totalTTC, totalTendered)) : 0;

    global.Gestock.App.confirmAction({
      title: posState.saleType === 'credit' ? 'Confirmer la vente à crédit' : 'Confirmer l\'encaissement de la vente',
      message: `Voulez-vous valider cette vente ${posState.saleType === 'credit' ? 'à crédit' : 'au comptant'} (${totals.lines.length} article(s)) ?`,
      details: [
        { label: 'Client', value: cust ? cust.name : 'Client Comptoir' },
        { label: 'Total à payer TTC', value: fmt(totals.totalTTC) },
        { label: 'Règlement(s) versé(s)', value: splitsSummary },
        posState.saleType === 'cash'
          ? { label: 'Monnaie à remettre', value: fmt(changeDue) }
          : { label: 'Reste porté à crédit', value: fmt(creditAmt) }
      ],
      confirmLabel: posState.saleType === 'credit' ? 'Confirmer la facture à crédit' : 'Confirmer l\'encaissement',
      confirmClass: posState.saleType === 'credit' ? 'btn-primary' : 'btn-success',
      onConfirm: () => executeSale(activeSplits)
    });
  }

  function executeSale(activeSplits) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const enabledMethods = getEnabledMethods();
    if (posState.cart.length === 0) return;

    try {
      const { invoice } = Store.createSale({
        customerId: posState.customerId,
        saleType: posState.saleType,
        items: posState.cart.map(c => ({ productId: c.productId, qty: c.qty, discountPct: c.discountPct })),
        paymentSplits: activeSplits,
        docType: posState.saleType === 'credit' ? 'invoice' : 'ticket',
        notes: posState.notes
      });

      const customer = state.customers.find(c => c.id === invoice.customerId);
      const fmt = (v) => F.formatMoney(v, state.settings);

      // Réinitialiser panier & paiements (et ne garder aucun client pré-sélectionné en mode crédit)
      posState.cart = [];
      posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
      if (posState.saleType === 'credit') posState.customerId = '';
      global.Gestock.App.renderCurrentView();

      global.Gestock.App.toast(`Vente ${invoice.number} validée avec succès.`, 'success');

      if (state.settings.pos.autoPrintReceipt) {
        global.Gestock.Print.printTicket80mm(invoice, state.settings);
      }

      global.Gestock.App.openModal({
        title: `Vente enregistrée — ${invoice.number}`,
        size: 'modal-sm',
        body: `
          <div class="stack-md text-center">
            <div style="width:52px;height:52px;border-radius:50%;background:var(--success-soft);color:var(--success);display:flex;align-items:center;justify-content:center;margin:0 auto;">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div>
              <div class="text-muted">Total TTC</div>
              <div style="font-size:24px;font-weight:800;" class="money">${fmt(invoice.totalTTC)}</div>
            </div>
            <div class="spec-grid text-left">
              <div class="spec-item"><div class="spec-label">Client</div><div class="spec-value truncate">${F.esc(invoice.customerName)}</div></div>
              <div class="spec-item"><div class="spec-label">Total versé</div><div class="spec-value money text-success">${fmt(invoice.amountTendered != null ? invoice.amountTendered : invoice.amountPaid)}</div></div>
              ${invoice.saleType === 'cash'
                ? `<div class="spec-item span-2" style="grid-column:span 2;background:var(--success-soft);border-color:var(--success-border);"><div class="spec-label">Monnaie à remettre au client</div><div class="spec-value money text-success" style="font-size:17px;">${fmt(invoice.changeDue || 0)}</div></div>`
                : `<div class="spec-item span-2" style="grid-column:span 2;"><div class="spec-label">Reste porté à crédit</div><div class="spec-value money text-danger">${fmt(invoice.balanceDue)}</div></div>`
              }
            </div>
            ${Array.isArray(invoice.paymentBreakdown) && invoice.paymentBreakdown.length > 0 ? `
              <div class="spec-item text-left">
                <div class="spec-label">Détail des modes de paiement</div>
                ${invoice.paymentBreakdown.map(b => `<div class="row-between" style="font-size:12px;margin-top:3px;"><span>${F.esc(b.methodLabel)}</span><strong class="money">${fmt(b.amountTendered)}</strong></div>`).join('')}
              </div>
            ` : ''}
          </div>
        `,
        footer: `
          <button class="btn btn-secondary" id="sale-print-ticket">Ticket 80mm</button>
          <button class="btn btn-soft-primary" id="sale-print-a4">Facture A4</button>
          <button class="btn btn-primary" id="sale-done">Nouvelle vente</button>
        `,
        onMount(modalEl) {
          modalEl.querySelector('#sale-print-ticket').addEventListener('click', () => global.Gestock.Print.printTicket80mm(invoice, Store.getState().settings));
          modalEl.querySelector('#sale-print-a4').addEventListener('click', () => global.Gestock.Print.printInvoiceA4(invoice, customer, Store.getState().settings));
          modalEl.querySelector('#sale-done').addEventListener('click', () => global.Gestock.App.closeModal());
        }
      });
    } catch (err) {
      global.Gestock.App.toast(err.message, 'error');
    }
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.POS = { render, submitSale, focusSearch() { const el = document.getElementById('pos-search'); if (el) el.focus(); } };
})(window);
