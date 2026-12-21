/**
 * GeStock Pro — Module Caisse (POS) Zéro-Clignotement & Ergonomie Mobile 2 Vues
 * - Mises à jour DOM partielles ciblées : zéro clignotement à la saisie ou lors de l'ajout/modification d'articles
 * - Ergonomie téléphone dédiée : bascule Comptant / À Crédit en haut + onglets Produits / Panier & Encaissement + barre flottante
 * - Saisie assistée (autocomplete clavier ↑/↓/Entrée + clic)
 * - Paiement Multi-Modes, blocage strict vente comptant < total + calcul monnaie à rendre
 * - Vente à crédit : aucun client choisi par défaut, contrôle plafond client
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
    walkInName: '',
    walkInPhone: '',
    mobileTab: 'catalog', // 'catalog' | 'cart'
    paymentSplits: [
      { id: 'sp_1', method: 'cash', amount: '', reference: '' }
    ],
    notes: '',
    cart: [] // [{ productId, qty, discountPct }]
  };

  let activeContainer = null;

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
      const uTTC = (c.unitPriceTTC != null && !isNaN(Number(c.unitPriceTTC))) ? Math.max(0, Number(c.unitPriceTTC)) : Number(p.salePriceTTC || 0);
      const uHT = V.htFromTtc(uTTC, p.vatRate, 2);
      const calc = V.computeLineAmounts(uHT, c.qty, c.discountPct, p.vatRate, dec, uTTC);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return { ...c, product: p, unitPriceTTC: uTTC, unitPriceHT: uHT, ...calc };
    }).filter(Boolean);

    return {
      lines: detailed,
      totalQty: posState.cart.reduce((s, c) => s + Number(c.qty || 0), 0),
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

  function getCartQtyMap() {
    const m = {};
    posState.cart.forEach(c => { m[c.productId] = (m[c.productId] || 0) + Number(c.qty || 0); });
    return m;
  }

  function renderGridCardsHtml(products, state) {
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, state.settings);
    const qtyMap = getCartQtyMap();
    if (products.length === 0) {
      return '<div class="empty-state" style="grid-column:1/-1;">Aucun produit ne correspond à votre recherche.</div>';
    }
    return products.map(p => {
      const out = p.stockQty <= 0 && !state.settings.pos.allowNegativeStock;
      const inCart = qtyMap[p.id] || 0;
      const remAfter = p.stockQty - inCart;
      const stockClass = p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success');
      return `
        <div class="pos-card ${out ? 'out-of-stock' : ''} ${inCart > 0 ? 'in-cart' : ''}" data-add-prod="${F.esc(p.id)}">
          <span class="pos-card-qty-badge" data-card-qty="${F.esc(p.id)}" style="display:${inCart > 0 ? 'inline-flex' : 'none'};">×${inCart}</span>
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
            <span class="badge ${stockClass}" data-card-stock="${F.esc(p.id)}" title="Stock disponible en magasin">Stock : ${p.stockQty}${inCart > 0 ? ' (' + remAfter + ')' : ''}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ===================== MISES À JOUR PARTIELLES ZÉRO-CLIGNOTEMENT ===================== */

  function refreshCardBadgesInPlace() {
    if (!activeContainer) return;
    const state = global.Gestock.Store.getState();
    const qtyMap = getCartQtyMap();
    activeContainer.querySelectorAll('.pos-card[data-add-prod]').forEach(card => {
      const pid = card.dataset.addProd;
      const q = qtyMap[pid] || 0;
      card.classList.toggle('in-cart', q > 0);
      const badge = card.querySelector('[data-card-qty]');
      if (badge) {
        badge.style.display = q > 0 ? 'inline-flex' : 'none';
        if (q > 0) badge.textContent = '×' + q;
      }
      const stBadge = card.querySelector('[data-card-stock]');
      if (stBadge) {
        const prod = state.products.find(x => x.id === pid);
        if (prod) stBadge.textContent = `Stock : ${prod.stockQty}${q > 0 ? ' (' + (prod.stockQty - q) + ')' : ''}`;
      }
    });
  }

  function refreshHeldBadgesInPlace() {
    if (!activeContainer) return;
    const Store = global.Gestock.Store;
    const canRecall = Store.hasPermission('pos:recall');
    const heldCount = canRecall ? Store.getHeldSales().length : 0;
    activeContainer.querySelectorAll('[data-held-count-badge]').forEach(el => {
      el.textContent = String(heldCount);
      el.style.display = heldCount > 0 ? 'inline-flex' : 'none';
    });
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

  function refreshMobileBarAndTabs() {
    if (!activeContainer) return;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const totals = computeCartTotals();
    const creditCustomers = state.customers.filter(c => !c.isWalkIn);

    const layoutEl = activeContainer.querySelector('#pos-layout');
    if (layoutEl) {
      layoutEl.classList.toggle('mob-show-cart', posState.mobileTab === 'cart');
      layoutEl.classList.toggle('mob-show-catalog', posState.mobileTab !== 'cart');
    }

    const mobBar = activeContainer.querySelector('#pos-mobile-quickbar');
    if (mobBar) {
      const selectedCust = posState.customerId ? state.customers.find(c => c.id === posState.customerId) : null;
      const custSum = selectedCust && !selectedCust.isWalkIn ? Store.getCustomerSummary(selectedCust.id) : null;
      mobBar.innerHTML = `
        <div class="pos-mob-row">
          <div class="pos-mob-switch">
            <button type="button" class="btn btn-sm ${posState.saleType === 'cash' ? 'btn-success' : 'btn-ghost'}" id="mob-mode-cash">Comptant</button>
            <button type="button" class="btn btn-sm ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="mob-mode-credit">À Crédit</button>
          </div>
          <div class="pos-mob-tabs">
            <button type="button" class="pos-mob-tab ${posState.mobileTab === 'catalog' ? 'active' : ''}" id="mob-tab-catalog">Produits</button>
            <button type="button" class="pos-mob-tab ${posState.mobileTab === 'cart' ? 'active' : ''}" id="mob-tab-cart">
              Panier <span class="pos-mob-tab-badge">${totals.totalQty}</span>
            </button>
          </div>
        </div>
        ${posState.saleType === 'credit' ? `
          <div style="width:100%;display:flex;flex-direction:column;gap:4px;">
            <select class="select" id="mob-pos-customer" style="padding:6px 10px;font-size:14px;min-height:38px;${!posState.customerId ? 'border-color:var(--warning);background:var(--warning-soft);' : ''}">
              <option value="" ${!posState.customerId ? 'selected' : ''}>-- Choisir le client à crédit (obligatoire) --</option>
              ${creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')}
            </select>
            ${custSum ? `<div class="row-between" style="font-size:11px;padding:0 2px;"><span class="text-muted">Encours : <strong class="money">${fmt(custSum.balanceDue)}</strong></span><span class="text-success font-semibold">Dispo : ${fmt(custSum.availableCredit)}</span></div>` : ''}
          </div>
        ` : ''}
      `;

      mobBar.querySelector('#mob-mode-cash').addEventListener('click', () => setSaleType('cash'));
      mobBar.querySelector('#mob-mode-credit').addEventListener('click', () => setSaleType('credit'));
      mobBar.querySelector('#mob-tab-catalog').addEventListener('click', () => setMobileTab('catalog'));
      mobBar.querySelector('#mob-tab-cart').addEventListener('click', () => setMobileTab('cart'));
      const mobCust = mobBar.querySelector('#mob-pos-customer');
      if (mobCust) mobCust.addEventListener('change', (e) => setCustomer(e.target.value));
    }

    // Barre flottante d'encaissement en bas (visible sur mobile uniquement dans l'onglet Produits quand panier > 0)
    const floatBar = activeContainer.querySelector('#pos-mobile-float-bar');
    if (floatBar) {
      const showFloat = posState.mobileTab === 'catalog' && totals.totalQty > 0;
      floatBar.style.display = showFloat ? 'flex' : 'none';
      if (showFloat) {
        floatBar.innerHTML = `
          <button type="button" class="btn ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-success'}" id="mob-float-go-cart" style="width:100%;min-height:46px;justify-content:space-between;padding:0 16px;border-radius:12px;box-shadow:0 8px 20px rgba(15,23,42,0.22);">
            <span>Panier · <strong>${totals.totalQty} art.</strong> (${posState.saleType === 'credit' ? 'Crédit' : 'Comptant'})</span>
            <span class="money" style="font-size:15px;font-weight:800;">${fmt(totals.totalTTC)} →</span>
          </button>
        `;
        floatBar.querySelector('#mob-float-go-cart').addEventListener('click', () => setMobileTab('cart'));
      }
    }
  }

  function refreshCatalogGrid() {
    if (!activeContainer) return;
    const state = global.Gestock.Store.getState();
    const products = filterProducts(state, posState.search, posState.category);
    const gridEl = activeContainer.querySelector('#pos-grid');
    const countEl = activeContainer.querySelector('#pos-prod-count');
    if (countEl) countEl.textContent = `${products.length} articles`;
    if (gridEl) {
      const prevScroll = gridEl.scrollTop;
      gridEl.innerHTML = renderGridCardsHtml(products, state);
      gridEl.scrollTop = prevScroll;
      bindGridCards(gridEl);
    }
    activeContainer.querySelectorAll('[data-pos-cat]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.posCat === posState.category);
    });
  }

  function bindGridCards(gridEl) {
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

  function refreshCartPanel() {
    if (!activeContainer) return;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    ensurePaymentSplits();
    const enabledMethods = getEnabledMethods();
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

    const cartHost = activeContainer.querySelector('#pos-cart-section');
    if (!cartHost) return;
    const prevCartScroll = (cartHost.querySelector('.cart-items') || {}).scrollTop || 0;
    const canHold = Store.hasPermission('pos:hold');
    const canRecall = Store.hasPermission('pos:recall');
    const heldList = canRecall ? Store.getHeldSales() : [];

    cartHost.innerHTML = `
      <div style="padding:11px 14px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
        <div class="row-between" style="flex-wrap:wrap;gap:6px;">
          <div class="row" style="gap:8px;">
            <button type="button" class="btn btn-ghost btn-sm pos-mob-back-btn" id="pos-back-catalog" style="padding:4px 8px;">← Produits</button>
            <div class="font-bold" style="font-size:14.5px;">Panier <span class="badge badge-primary" style="margin-left:4px;">${totals.totalQty}</span></div>
          </div>
          <div class="row" style="gap:5px;">
            ${canRecall ? `
              <button type="button" class="btn btn-soft-primary btn-sm" id="pos-open-held" title="Voir et reprendre les ventes en attente" style="padding:4px 8px;font-size:11.5px;">
                En attente <span class="badge badge-primary" data-held-count-badge style="margin-left:3px;padding:0 5px;font-size:10px;${heldList.length > 0 ? '' : 'display:none;'}">${heldList.length}</span>
              </button>
            ` : ''}
            ${canHold && posState.cart.length > 0 ? '<button type="button" class="btn btn-secondary btn-sm" id="pos-hold-sale" title="Mettre cette vente en attente" style="padding:4px 8px;font-size:11.5px;">Mettre en attente</button>' : ''}
            ${posState.cart.length > 0 ? '<button type="button" class="btn btn-ghost btn-sm text-danger" id="pos-clear" style="padding:4px 7px;font-size:11.5px;">Vider</button>' : ''}
          </div>
        </div>

        <div class="pos-desktop-mode-switch" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg-subtle);padding:3px;border-radius:8px;border:1px solid var(--border);">
          <button type="button" class="btn btn-sm ${posState.saleType === 'cash' ? 'btn-success' : 'btn-ghost'}" id="mode-cash">Vente Comptant</button>
          <button type="button" class="btn btn-sm ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-ghost'}" id="mode-credit">Vente à Crédit</button>
        </div>

        <div>
          <select class="select" id="pos-customer" style="padding:6px 10px;font-size:13px;${posState.saleType === 'credit' && !posState.customerId ? 'border-color:var(--warning);' : ''}">
            ${posState.saleType === 'cash'
              ? state.customers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)}${!c.isWalkIn ? ' (' + F.esc(c.code) + ')' : ''}</option>`).join('')
              : `<option value="" ${!posState.customerId ? 'selected' : ''}>-- Choisir un client à crédit (obligatoire) --</option>` +
                creditCustomers.map(c => `<option value="${F.esc(c.id)}" ${posState.customerId === c.id ? 'selected' : ''}>${F.esc(c.name)} (${F.esc(c.code)})</option>`).join('')
            }
          </select>

          ${posState.saleType === 'cash' && posState.customerId === 'cust_walkin' ? `
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:5px;padding:7px 8px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                <div style="position:relative;">
                  <input type="tel" inputmode="tel" class="input mono" id="pos-walkin-phone" value="${F.esc(posState.walkInPhone)}" placeholder="Tél. client (recherche)" autocomplete="off" style="padding:5px 8px;font-size:12.5px;" />
                  <div class="pos-autocomplete" id="pos-phone-ac" style="top:calc(100% + 2px);z-index:85;"></div>
                </div>
                <input type="text" class="input" id="pos-walkin-name" value="${F.esc(posState.walkInName)}" placeholder="Nom du client" autocomplete="off" style="padding:5px 8px;font-size:12.5px;" />
              </div>
              <div id="pos-phone-match-box"></div>
            </div>
          ` : ''}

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
          <div class="empty-state" style="padding:28px 12px;">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.45;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            <div style="font-size:12.5px;">Saisissez un nom dans la recherche assistée, scannez ou touchez un produit.</div>
            <button type="button" class="btn btn-soft-primary btn-sm pos-mob-back-btn" id="pos-empty-go-cat" style="margin-top:4px;">+ Parcourir les produits</button>
          </div>
        ` : totals.lines.map(l => {
          const isCustomPrice = Math.round(Number(l.unitPriceTTC)) !== Math.round(Number(l.product.salePriceTTC));
          const stockAfter = Number(l.product.stockQty || 0) - Number(l.qty || 0);
          const stockBadge = stockAfter < 0 ? 'badge-danger' : (stockAfter <= Number(l.product.minStock || 0) ? 'badge-warning' : 'badge-success');
          return `
          <div class="cart-item">
            <div class="row-between" style="align-items:flex-start;">
              <div style="min-width:0;flex:1;">
                <div class="font-semibold truncate" style="font-size:13px;">${F.esc(l.product.name)}</div>
                <div class="row-wrap" style="gap:5px;margin-top:2px;">
                  <span class="badge ${stockBadge}" style="font-size:10px;padding:1px 6px;">Stock : ${l.product.stockQty} ${F.esc(l.product.unit)} (reste ${stockAfter})</span>
                  <span class="text-muted" style="font-size:10.5px;">
                    ${isCustomPrice ? `<span style="color:var(--primary);font-weight:600;">Prix modifié</span> (cat. ${fmt(l.product.salePriceTTC)})` : `TVA ${l.product.vatRate}%`}
                  </span>
                </div>
              </div>
              <button type="button" class="btn-icon text-danger" data-rm-line="${F.esc(l.productId)}" title="Retirer">×</button>
            </div>
            <div class="row-between" style="flex-wrap:wrap;gap:6px;">
              <div class="row" style="gap:5px;flex-wrap:wrap;">
                <div class="qty-stepper">
                  <button type="button" data-dec="${F.esc(l.productId)}">−</button>
                  <input type="number" min="1" value="${l.qty}" data-qty-input="${F.esc(l.productId)}" />
                  <button type="button" data-inc="${F.esc(l.productId)}">+</button>
                </div>
                <div style="display:inline-flex;align-items:center;gap:4px;" title="Prix de vente unitaire TTC (modifiable)">
                  <span class="text-muted" style="font-size:11px;font-weight:600;">PU</span>
                  <input type="text" inputmode="numeric" value="${l.unitPriceTTC}" data-price-input="${F.esc(l.productId)}" class="input num pos-cart-price-inp" style="${isCustomPrice ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}" autocomplete="off" />
                </div>
                ${canDiscount ? `<input type="number" min="0" max="${state.settings.pos.maxDiscountPercent}" inputmode="decimal" value="${l.discountPct || ''}" placeholder="Rem%" title="Remise ligne (%)" data-disc-input="${F.esc(l.productId)}" class="input pos-cart-disc-inp" />` : ''}
              </div>
              <div class="font-bold money" style="font-size:13.5px;" data-line-total="${F.esc(l.productId)}">${fmt(l.totalTTC)}</div>
            </div>
          </div>
        `;
        }).join('')}
      </div>

      <!-- Totaux & Règlement Multi-Modes -->
      <div style="padding:11px 14px;border-top:1px solid var(--border);background:var(--bg-subtle);display:flex;flex-direction:column;gap:8px;">
        <div class="stack-sm" style="gap:2px;font-size:12px;">
          <div class="row-between"><span class="text-muted">Total Hors Taxes</span><span class="money" id="pos-tot-ht">${fmt(totals.totalHT)}</span></div>
          <div class="row-between"><span class="text-muted">TVA</span><span class="money" id="pos-tot-vat">${fmt(totals.totalVAT)}</span></div>
          <div class="row-between" style="font-size:16.5px;font-weight:800;padding-top:4px;border-top:1px solid var(--border);">
            <span>TOTAL TTC</span>
            <span class="money text-primary" id="pos-tot-ttc">${fmt(totals.totalTTC)}</span>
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

          <div class="stack-sm" style="gap:5px;max-height:130px;overflow-y:auto;">
            ${posState.paymentSplits.map((sp, idx) => `
              <div style="display:flex;flex-direction:column;gap:4px;">
                <div class="pay-split-row ${posState.paymentSplits.length === 1 ? 'single' : ''}">
                  <select class="select pos-sp-method" data-idx="${idx}" style="padding:5px 7px;font-size:12.5px;">
                    ${enabledMethods.map(m => `<option value="${F.esc(m.id)}" ${sp.method === m.id ? 'selected' : ''}>${F.esc(m.label)}</option>`).join('')}
                  </select>
                  <input type="text" inputmode="numeric" class="input num pos-sp-amount" data-idx="${idx}" value="${F.esc(sp.amount)}" placeholder="Montant" style="padding:5px 8px;font-size:13px;text-align:right;font-weight:600;" autocomplete="off" />
                  ${posState.paymentSplits.length > 1 ? `<button type="button" class="btn-icon text-danger pos-sp-rm" data-idx="${idx}" title="Supprimer ce mode">×</button>` : ''}
                </div>
                ${sp.method !== 'cash' ? `
                  <input type="text" class="input pos-sp-ref" data-idx="${idx}" value="${F.esc(sp.reference)}" placeholder="Réf. ${F.esc((enabledMethods.find(m => m.id === sp.method) || {}).label || '')} (optionnel)" style="padding:4px 8px;font-size:11.5px;" />
                ` : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <div id="pos-pay-status-box"></div>

        <button type="button" class="btn ${posState.saleType === 'credit' ? 'btn-primary' : 'btn-success'} btn-lg" id="pos-checkout" style="width:100%;">
          ${posState.saleType === 'credit' ? 'Valider la Facture à Crédit (F4)' : 'Encaisser la Vente (F4)'}
        </button>
      </div>
    `;

    const newCartList = cartHost.querySelector('.cart-items');
    if (newCartList) newCartList.scrollTop = prevCartScroll;

    updatePaymentSummaryDOM(activeContainer, totals, state);

    // Liaisons du panneau Panier
    const backBtn = cartHost.querySelector('#pos-back-catalog');
    if (backBtn) backBtn.addEventListener('click', () => setMobileTab('catalog'));
    const emptyGo = cartHost.querySelector('#pos-empty-go-cat');
    if (emptyGo) emptyGo.addEventListener('click', () => setMobileTab('catalog'));

    const clearBtn = cartHost.querySelector('#pos-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        posState.cart = [];
        posState.walkInName = '';
        posState.walkInPhone = '';
        posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
        refreshCardBadgesInPlace();
        refreshCartPanel();
        refreshMobileBarAndTabs();
      });
    }

    const holdBtn = cartHost.querySelector('#pos-hold-sale');
    if (holdBtn && canHold) {
      holdBtn.addEventListener('click', () => openHoldSalePrompt());
    }
    const openHeldBtn = cartHost.querySelector('#pos-open-held');
    if (openHeldBtn && canRecall) {
      openHeldBtn.addEventListener('click', () => openHeldSalesModal());
    }

    // Saisie Nom & Téléphone client avec reconnaissance instantanée par numéro
    const wPhoneInp = cartHost.querySelector('#pos-walkin-phone');
    const wNameInp = cartHost.querySelector('#pos-walkin-name');
    const phoneAcBox = cartHost.querySelector('#pos-phone-ac');
    const phoneMatchBox = cartHost.querySelector('#pos-phone-match-box');

    function updatePhoneRecognition(autoFillName = false) {
      if (!phoneMatchBox) return;
      const pk = Store.normalizePhoneKey(posState.walkInPhone);
      if (!pk || pk.length < 6) {
        phoneMatchBox.innerHTML = '';
        return;
      }
      const profile = Store.getClientProfileByPhone(posState.walkInPhone);
      if (!profile) {
        phoneMatchBox.innerHTML = '<div class="text-muted" style="font-size:11px;">Nouveau contact — sera enregistré sur cette vente pour le suivi des passages.</div>';
        return;
      }
      if (autoFillName && wNameInp && !posState.walkInName.trim() && profile.displayName) {
        posState.walkInName = profile.displayName;
        wNameInp.value = profile.displayName;
      }
      phoneMatchBox.innerHTML = `
        <div class="row-between" style="padding:5px 8px;border-radius:6px;background:var(--success-soft);border:1px solid var(--success-border);font-size:11.5px;gap:6px;">
          <div style="min-width:0;">
            <strong class="text-success">Client reconnu : ${F.esc(profile.displayName)}</strong>
            <div class="text-secondary" style="font-size:11px;">${profile.totalVisitsAllTime} passage(s) · CA : <strong class="money">${fmt(profile.totalCA_TTC)}</strong></div>
          </div>
          <button type="button" class="btn btn-soft-primary btn-sm" id="pos-view-phone-hist" style="padding:3px 8px;font-size:11px;min-height:28px;flex-shrink:0;">Historique</button>
        </div>
      `;
      const histBtn = phoneMatchBox.querySelector('#pos-view-phone-hist');
      if (histBtn) {
        histBtn.addEventListener('click', () => {
          if (global.Gestock.Modules.Customers && global.Gestock.Modules.Customers.openPhoneClientModal) {
            global.Gestock.Modules.Customers.openPhoneClientModal(profile.phoneKey);
          }
        });
      }
    }

    if (wPhoneInp) {
      updatePhoneRecognition(false);
      wPhoneInp.addEventListener('input', (e) => {
        posState.walkInPhone = e.target.value;
        updatePhoneRecognition(true);
        if (phoneAcBox) {
          const matches = Store.searchClientsByPhone(posState.walkInPhone, 6);
          if (posState.walkInPhone.trim().length >= 3 && matches.length > 0) {
            phoneAcBox.innerHTML = matches.map((m, i) => `
              <button type="button" class="pos-ac-item" data-ph-pick="${i}" style="padding:7px 10px;">
                <div style="min-width:0;flex:1;">
                  <div class="font-semibold truncate" style="font-size:12.5px;">${F.esc(m.displayName)}</div>
                  <div class="mono text-muted" style="font-size:11px;">${F.esc(m.displayPhone)} · ${m.totalVisitsAllTime} passage(s)</div>
                </div>
                <div class="text-right money font-bold text-primary" style="font-size:12px;">${fmt(m.totalCA_TTC)}</div>
              </button>
            `).join('');
            phoneAcBox.classList.add('open');
            phoneAcBox.querySelectorAll('[data-ph-pick]').forEach(btn => {
              btn.addEventListener('mousedown', (ev) => {
                ev.preventDefault();
                const picked = matches[Number(btn.dataset.phPick)];
                if (picked) {
                  posState.walkInPhone = picked.displayPhone;
                  posState.walkInName = picked.displayName;
                  wPhoneInp.value = picked.displayPhone;
                  if (wNameInp) wNameInp.value = picked.displayName;
                  phoneAcBox.classList.remove('open');
                  updatePhoneRecognition(false);
                }
              });
            });
          } else {
            phoneAcBox.classList.remove('open');
            phoneAcBox.innerHTML = '';
          }
        }
      });
      wPhoneInp.addEventListener('blur', () => {
        setTimeout(() => { if (phoneAcBox) phoneAcBox.classList.remove('open'); }, 150);
      });
    }
    if (wNameInp) {
      wNameInp.addEventListener('input', (e) => { posState.walkInName = e.target.value; });
    }

    cartHost.querySelector('#mode-cash').addEventListener('click', () => setSaleType('cash'));
    cartHost.querySelector('#mode-credit').addEventListener('click', () => setSaleType('credit'));
    cartHost.querySelector('#pos-customer').addEventListener('change', (e) => setCustomer(e.target.value));

    cartHost.querySelectorAll('[data-dec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const line = posState.cart.find(c => c.productId === btn.dataset.dec);
        if (line) updateQty(line.productId, line.qty - 1);
      });
    });
    cartHost.querySelectorAll('[data-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const line = posState.cart.find(c => c.productId === btn.dataset.inc);
        if (line) updateQty(line.productId, line.qty + 1);
      });
    });
    cartHost.querySelectorAll('[data-rm-line]').forEach(btn => {
      btn.addEventListener('click', () => updateQty(btn.dataset.rmLine, 0));
    });
    cartHost.querySelectorAll('[data-qty-input]').forEach(inp => {
      inp.addEventListener('change', () => updateQty(inp.dataset.qtyInput, inp.value));
    });
    cartHost.querySelectorAll('[data-price-input]').forEach(inp => {
      inp.addEventListener('input', (e) => {
        const pid = inp.dataset.priceInput;
        const clean = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.');
        const num = Number(clean);
        if (clean !== '' && !isNaN(num)) {
          const line = posState.cart.find(c => c.productId === pid);
          if (line) {
            line.unitPriceTTC = Math.max(0, num);
            const t = computeCartTotals();
            const dLine = t.lines.find(x => x.productId === pid);
            const ltEl = cartHost.querySelector(`[data-line-total="${pid}"]`);
            if (ltEl && dLine) ltEl.textContent = fmt(dLine.totalTTC);
            const htEl = cartHost.querySelector('#pos-tot-ht');
            const vatEl = cartHost.querySelector('#pos-tot-vat');
            const ttcEl = cartHost.querySelector('#pos-tot-ttc');
            if (htEl) htEl.textContent = fmt(t.totalHT);
            if (vatEl) vatEl.textContent = fmt(t.totalVAT);
            if (ttcEl) ttcEl.textContent = fmt(t.totalTTC);
            updatePaymentSummaryDOM(activeContainer, t, global.Gestock.Store.getState());
          }
        }
      });
      inp.addEventListener('change', () => {
        const pid = inp.dataset.priceInput;
        const clean = String(inp.value || '').replace(/[^\d.,]/g, '').replace(',', '.');
        const line = posState.cart.find(c => c.productId === pid);
        if (line) {
          const prod = state.products.find(x => x.id === pid);
          const fallback = prod ? Number(prod.salePriceTTC || 0) : 0;
          line.unitPriceTTC = (clean !== '' && !isNaN(Number(clean))) ? Math.max(0, Number(clean)) : fallback;
        }
        refreshCartPanel();
        refreshMobileBarAndTabs();
      });
    });
    cartHost.querySelectorAll('[data-disc-input]').forEach(inp => {
      inp.addEventListener('change', () => updateDiscount(inp.dataset.discInput, inp.value));
    });

    cartHost.querySelector('#pos-fill-exact').addEventListener('click', () => {
      const others = posState.paymentSplits.slice(0, -1).reduce((s, sp) => s + Number(sp.amount || 0), 0);
      const remain = Math.max(0, totals.totalTTC - others);
      posState.paymentSplits[posState.paymentSplits.length - 1].amount = String(remain);
      refreshCartPanel();
    });

    cartHost.querySelector('#pos-add-split').addEventListener('click', () => {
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
      refreshCartPanel();
    });

    cartHost.querySelectorAll('.pos-sp-method').forEach(sel => {
      sel.addEventListener('change', () => {
        posState.paymentSplits[Number(sel.dataset.idx)].method = sel.value;
        refreshCartPanel();
      });
    });

    cartHost.querySelectorAll('.pos-sp-amount').forEach(inp => {
      inp.addEventListener('input', (e) => {
        const clean = e.target.value.replace(/[^\d.,]/g, '').replace(',', '.');
        posState.paymentSplits[Number(inp.dataset.idx)].amount = clean;
        updatePaymentSummaryDOM(activeContainer, computeCartTotals(), global.Gestock.Store.getState());
      });
    });

    cartHost.querySelectorAll('.pos-sp-ref').forEach(inp => {
      inp.addEventListener('input', (e) => {
        posState.paymentSplits[Number(inp.dataset.idx)].reference = e.target.value;
      });
    });

    cartHost.querySelectorAll('.pos-sp-rm').forEach(btn => {
      btn.addEventListener('click', () => {
        posState.paymentSplits.splice(Number(btn.dataset.idx), 1);
        refreshCartPanel();
      });
    });

    cartHost.querySelector('#pos-checkout').addEventListener('click', () => submitSale());
  }

  /* ===================== ACTIONS METIER ZÉRO-CLIGNOTEMENT ===================== */

  function setSaleType(nextType) {
    const state = global.Gestock.Store.getState();
    const creditCustomers = state.customers.filter(c => !c.isWalkIn);
    posState.saleType = nextType === 'credit' ? 'credit' : 'cash';
    if (posState.saleType === 'credit') {
      if (posState.customerId === 'cust_walkin' || !creditCustomers.find(c => c.id === posState.customerId)) {
        posState.customerId = '';
      }
    } else if (!posState.customerId) {
      posState.customerId = 'cust_walkin';
    }
    refreshMobileBarAndTabs();
    refreshCartPanel();
  }

  function setCustomer(cid) {
    posState.customerId = cid;
    refreshMobileBarAndTabs();
    refreshCartPanel();
  }

  function setMobileTab(tab) {
    posState.mobileTab = tab === 'cart' ? 'cart' : 'catalog';
    refreshMobileBarAndTabs();
    const mc = document.getElementById('main-content');
    if (mc && global.innerWidth <= 860) mc.scrollTop = 0;
  }

  function addToCart(productId) {
    const state = global.Gestock.Store.getState();
    const p = state.products.find(x => x.id === productId);
    if (!p) return;

    const existing = posState.cart.find(c => c.productId === productId);
    const nextQty = existing ? existing.qty + 1 : 1;

    if (!state.settings.pos.allowNegativeStock && nextQty > p.stockQty) {
      global.Gestock.App.toast(`Stock maximum atteint pour ${p.name} (${p.stockQty} dispo).`, 'warning');
      return;
    }

    if (existing) existing.qty = nextQty;
    else posState.cart.push({ productId: p.id, qty: 1, discountPct: 0, unitPriceTTC: Number(p.salePriceTTC || 0) });

    // Mise à jour chirurgicale SANS re-rendre toute la caisse !
    refreshCardBadgesInPlace();
    refreshCartPanel();
    refreshMobileBarAndTabs();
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
    refreshCardBadgesInPlace();
    refreshCartPanel();
    refreshMobileBarAndTabs();
  }

  function updateDiscount(productId, disc) {
    const maxDisc = global.Gestock.Store.getState().settings.pos.maxDiscountPercent || 25;
    const clamped = Math.min(maxDisc, Math.max(0, Number(disc || 0)));
    const line = posState.cart.find(c => c.productId === productId);
    if (line) line.discountPct = clamped;
    refreshCartPanel();
    refreshMobileBarAndTabs();
  }

  /* ===================== RENDU INITIAL UNIQUE DE LA STRUCTURE POS ===================== */

  function render(container) {
    activeContainer = container;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    ensurePaymentSplits();
    const products = filterProducts(state, posState.search, posState.category);

    container.innerHTML = `
      <!-- En-tête mobile collé en haut : bascule Comptant / À Crédit + onglets Produits / Panier -->
      <div class="pos-mobile-quickbar" id="pos-mobile-quickbar"></div>

      <div class="pos-layout ${posState.mobileTab === 'cart' ? 'mob-show-cart' : 'mob-show-catalog'}" id="pos-layout">
        <!-- COLONNE GAUCHE : Saisie assistée & Catalogue fluide -->
        <div class="pos-catalog" id="pos-catalog-section">
          <div class="row" style="gap:8px;">
            <div class="pos-search-wrap">
              <div class="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="input" id="pos-search" placeholder="Rechercher un produit, SKU ou code-barres (F2)..." value="${F.esc(posState.search)}" autocomplete="off" />
              </div>
              <div class="pos-autocomplete" id="pos-autocomplete"></div>
            </div>
            ${Store.hasPermission('pos:recall') ? `
              <button type="button" class="btn btn-soft-primary btn-sm" id="pos-top-held" title="Ventes en attente" style="flex-shrink:0;">
                Attente <span class="badge badge-primary" data-held-count-badge style="margin-left:3px;padding:0 5px;font-size:10px;${Store.getHeldSales().length > 0 ? '' : 'display:none;'}">${Store.getHeldSales().length}</span>
              </button>
            ` : ''}
            <span class="badge badge-neutral" id="pos-prod-count">${products.length} articles</span>
          </div>

          <div class="pill-bar" id="pos-cats">
            <button type="button" class="pill ${posState.category === 'ALL' ? 'active' : ''}" data-pos-cat="ALL">Tous</button>
            ${state.settings.referentials.categories.map(cat => `
              <button type="button" class="pill ${posState.category === cat ? 'active' : ''}" data-pos-cat="${F.esc(cat)}">${F.esc(cat)}</button>
            `).join('')}
          </div>

          <div class="pos-grid" id="pos-grid">
            ${renderGridCardsHtml(products, state)}
          </div>
        </div>

        <!-- COLONNE DROITE : Panier & Règlement Multi-Modes -->
        <aside class="pos-cart" id="pos-cart-section"></aside>
      </div>

      <!-- Barre flottante mobile d'accès rapide à l'encaissement -->
      <div class="pos-mobile-float-bar" id="pos-mobile-float-bar" style="display:none;"></div>
    `;

    bindGridCards(container.querySelector('#pos-grid'));
    refreshMobileBarAndTabs();
    refreshCartPanel();

    const topHeldBtn = container.querySelector('#pos-top-held');
    if (topHeldBtn && Store.hasPermission('pos:recall')) {
      topHeldBtn.addEventListener('click', () => openHeldSalesModal());
    }

    // Saisie assistée (Autocomplete 100% fluide, zéro clignotement)
    const searchInput = container.querySelector('#pos-search');
    const acBox = container.querySelector('#pos-autocomplete');
    let currentSuggestions = [];

    function refreshAutocomplete() {
      const stNow = Store.getState();
      const q = posState.search.trim();
      if (!q) {
        acBox.classList.remove('open');
        acBox.innerHTML = '';
        currentSuggestions = [];
        return;
      }
      currentSuggestions = filterProducts(stNow, q, 'ALL').slice(0, 8);
      if (posState.acIndex >= currentSuggestions.length) posState.acIndex = 0;

      if (currentSuggestions.length === 0) {
        acBox.innerHTML = '<div style="padding:10px 12px;font-size:12.5px;color:var(--text-muted);">Aucun produit correspondant.</div>';
        acBox.classList.add('open');
        return;
      }

      const qtyMap = getCartQtyMap();
      acBox.innerHTML = currentSuggestions.map((p, idx) => {
        const out = p.stockQty <= 0 && !stNow.settings.pos.allowNegativeStock;
        const inCart = qtyMap[p.id] || 0;
        return `
          <button type="button" class="pos-ac-item ${idx === posState.acIndex ? 'active' : ''}" data-ac-pick="${F.esc(p.id)}" ${out ? 'style="opacity:0.55;"' : ''}>
            <div style="min-width:0;flex:1;">
              <div class="prod-picker-item-name">${highlightMatch(p.name, q)}</div>
              <div class="prod-picker-item-meta mono truncate">${highlightMatch(p.sku, q)} · ${F.esc(p.category)}${p.barcode ? ' · ' + highlightMatch(p.barcode, q) : ''}</div>
            </div>
            <div class="text-right" style="flex-shrink:0;">
              <div class="font-bold money text-primary" style="font-size:13.5px;">${fmt(p.salePriceTTC)}</div>
              <span class="badge ${p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success')}" style="font-size:10.5px;padding:2px 7px;margin-top:2px;">Stock : ${p.stockQty} ${F.esc(p.unit)}${inCart > 0 ? ' (reste ' + (p.stockQty - inCart) + ')' : ''}</span>
            </div>
          </button>
        `;
      }).join('');
      acBox.classList.add('open');

      acBox.querySelectorAll('[data-ac-pick]').forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          posState.search = '';
          posState.acIndex = 0;
          searchInput.value = '';
          acBox.classList.remove('open');
          addToCart(btn.dataset.acPick);
          refreshCatalogGrid();
        });
      });
    }

    searchInput.addEventListener('input', (e) => {
      posState.search = e.target.value;
      posState.acIndex = 0;
      refreshCatalogGrid();
      refreshAutocomplete();
    });

    searchInput.addEventListener('focus', () => {
      if (posState.search.trim()) refreshAutocomplete();
    });

    searchInput.addEventListener('blur', () => {
      setTimeout(() => { if (acBox) acBox.classList.remove('open'); }, 150);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        if (currentSuggestions.length > 0) {
          e.preventDefault();
          posState.acIndex = (posState.acIndex + 1) % currentSuggestions.length;
          refreshAutocomplete();
        }
      } else if (e.key === 'ArrowUp') {
        if (currentSuggestions.length > 0) {
          e.preventDefault();
          posState.acIndex = (posState.acIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
          refreshAutocomplete();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const stNow = Store.getState();
        const code = posState.search.trim().toLowerCase();
        const exact = stNow.products.find(p => !p.dormant && p.active && (p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code));
        const chosen = exact || currentSuggestions[posState.acIndex] || currentSuggestions[0];
        if (chosen) {
          posState.search = '';
          posState.acIndex = 0;
          searchInput.value = '';
          acBox.classList.remove('open');
          addToCart(chosen.id);
          refreshCatalogGrid();
          searchInput.focus();
        }
      } else if (e.key === 'Escape') {
        acBox.classList.remove('open');
      }
    });

    container.querySelectorAll('[data-pos-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        posState.category = btn.dataset.posCat;
        refreshCatalogGrid();
      });
    });
  }

  /* ===================== VENTES EN ATTENTE (DROITS pos:hold / pos:recall) ===================== */

  function openHoldSalePrompt() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    if (!Store.hasPermission('pos:hold')) {
      global.Gestock.App.toast('Vous ne disposez pas du droit de mettre une vente en attente.', 'error');
      return;
    }
    if (posState.cart.length === 0) return;

    const state = Store.getState();
    const totals = computeCartTotals();
    const fmt = (v) => F.formatMoney(v, state.settings);
    const cust = state.customers.find(c => c.id === posState.customerId);
    const custLabel = (cust && !cust.isWalkIn)
      ? cust.name
      : (posState.walkInName.trim() || (posState.walkInPhone.trim() ? `Client ${posState.walkInPhone.trim()}` : 'Client Comptoir'));

    global.Gestock.App.openModal({
      title: 'Mettre la vente en attente',
      size: 'modal-sm',
      body: `
        <form id="hold-sale-form" class="stack-md">
          <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--primary-border);font-size:12.5px;">
            <div class="row-between"><span>Client : <strong>${F.esc(custLabel)}</strong></span><strong class="money text-primary">${fmt(totals.totalTTC)}</strong></div>
            <div class="text-muted" style="font-size:11.5px;margin-top:3px;">${totals.totalQty} article(s) · ${posState.saleType === 'credit' ? 'À Crédit' : 'Comptant'} · Aucun stock déduit tant que non encaissée.</div>
          </div>
          <div class="form-group">
            <label class="form-label">Repère / Note d'attente (optionnel)</label>
            <input type="text" class="input" name="label" id="hold-label" placeholder="Ex : Client parti retirer des espèces / Commande téléphone" />
          </div>
        </form>
      `,
      footer: `
        <button type="button" class="btn btn-secondary" id="hold-cancel">Annuler</button>
        <button type="submit" form="hold-sale-form" class="btn btn-primary">Mettre en attente</button>
      `,
      onMount(modalEl) {
        const lbl = modalEl.querySelector('#hold-label');
        if (lbl && global.innerWidth > 760) lbl.focus();
        modalEl.querySelector('#hold-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#hold-sale-form').addEventListener('submit', (e) => {
          e.preventDefault();
          try {
            const label = lbl ? lbl.value : '';
            const held = Store.holdSale({
              saleType: posState.saleType,
              customerId: posState.customerId,
              walkInName: posState.walkInName,
              walkInPhone: posState.walkInPhone,
              items: posState.cart.map(c => ({ ...c })),
              paymentSplits: posState.paymentSplits.map(s => ({ ...s })),
              notes: posState.notes,
              label
            });
            const enabledMethods = getEnabledMethods();
            posState.cart = [];
            posState.walkInName = '';
            posState.walkInPhone = '';
            posState.notes = '';
            posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
            posState.mobileTab = 'catalog';
            global.Gestock.App.closeModal();
            refreshCardBadgesInPlace();
            refreshCartPanel();
            refreshMobileBarAndTabs();
            refreshHeldBadgesInPlace();
            global.Gestock.App.toast(`Vente ${held.number} mise en attente.`, 'info');
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        });
      }
    });
  }

  function openHeldSalesModal() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    if (!Store.hasPermission('pos:recall')) {
      global.Gestock.App.toast('Vous ne disposez pas du droit de reprendre les ventes en attente.', 'error');
      return;
    }
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    function drawHeldList() {
      const list = Store.getHeldSales();
      global.Gestock.App.openModal({
        title: `Ventes en Attente (${list.length})`,
        size: 'modal-lg',
        body: list.length === 0
          ? '<div class="empty-state" style="padding:32px 16px;"><div>Aucune vente en attente actuellement.</div><div class="text-muted" style="font-size:12px;">Utilisez « Mettre en attente » depuis le panier pour suspendre une vente et la reprendre plus tard.</div></div>'
          : `
            <div class="stack-sm">
              ${list.map(h => {
                const preview = (h.items || []).slice(0, 3).map(it => `${it.qty}× ${it.name}`).join(', ') + ((h.items || []).length > 3 ? ` (+${h.items.length - 3})` : '');
                const timeStr = h.timestamp ? new Date(h.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
                return `
                  <div class="card card-body-tight" style="border-color:var(--border-strong);">
                    <div class="row-between" style="flex-wrap:wrap;gap:10px;align-items:flex-start;">
                      <div style="min-width:0;flex:1;">
                        <div class="row-wrap" style="gap:6px;">
                          <span class="mono font-bold text-primary">${F.esc(h.number)}</span>
                          <span class="badge ${h.saleType === 'credit' ? 'badge-purple' : 'badge-info'}">${h.saleType === 'credit' ? 'À Crédit' : 'Comptant'}</span>
                          <span class="text-muted" style="font-size:11.5px;">${F.formatDate(h.date)} ${timeStr}</span>
                        </div>
                        <div class="font-semibold" style="margin-top:4px;">${F.esc(h.customerDisplay)}${h.walkInPhone ? ` <span class="mono text-muted" style="font-size:11.5px;">(${F.esc(h.walkInPhone)})</span>` : ''}</div>
                        ${h.label ? `<div class="text-primary" style="font-size:12px;margin-top:2px;">Note : ${F.esc(h.label)}</div>` : ''}
                        <div class="text-secondary" style="font-size:12px;margin-top:3px;">${F.esc(preview)}</div>
                      </div>
                      <div class="text-right" style="flex-shrink:0;">
                        <div class="money font-bold text-primary" style="font-size:16px;">${fmt(h.totalTTC)}</div>
                        <div class="text-muted" style="font-size:11px;margin-bottom:6px;">${h.totalQty} unité(s)</div>
                        <div class="row" style="gap:6px;justify-content:flex-end;">
                          <button type="button" class="btn btn-success btn-sm" data-recall-held="${F.esc(h.id)}">Rappeler</button>
                          <button type="button" class="btn btn-soft-danger btn-sm" data-del-held="${F.esc(h.id)}">Suppr.</button>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `,
        footer: '<button type="button" class="btn btn-secondary" id="held-close">Fermer</button>',
        onMount(modalEl) {
          modalEl.querySelector('#held-close').addEventListener('click', () => global.Gestock.App.closeModal());

          modalEl.querySelectorAll('[data-recall-held]').forEach(btn => {
            btn.addEventListener('click', () => {
              const doRecall = () => {
                try {
                  const held = Store.recallHeldSale(btn.dataset.recallHeld);
                  const enabledMethods = getEnabledMethods();
                  posState.saleType = held.saleType || 'cash';
                  posState.customerId = held.customerId || (posState.saleType === 'credit' ? '' : 'cust_walkin');
                  posState.walkInName = held.walkInName || '';
                  posState.walkInPhone = held.walkInPhone || '';
                  posState.notes = held.notes || '';
                  posState.cart = (held.items || []).map(it => ({
                    productId: it.productId,
                    qty: Number(it.qty || 1),
                    discountPct: Number(it.discountPct || 0),
                    unitPriceTTC: Number(it.unitPriceTTC || 0)
                  }));
                  posState.paymentSplits = (held.paymentSplits && held.paymentSplits.length > 0)
                    ? held.paymentSplits.map(s => ({ ...s }))
                    : [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
                  posState.mobileTab = 'cart';

                  global.Gestock.App.closeModal();
                  refreshCardBadgesInPlace();
                  refreshCartPanel();
                  refreshMobileBarAndTabs();
                  refreshHeldBadgesInPlace();
                  global.Gestock.App.toast(`Vente ${held.number} rappelée dans le panier.`, 'success');
                } catch (err) {
                  global.Gestock.App.toast(err.message, 'error');
                }
              };

              if (posState.cart.length > 0) {
                global.Gestock.App.confirmAction({
                  title: 'Remplacer le panier actuel ?',
                  message: `Le panier actuel contient déjà ${posState.cart.length} article(s). Voulez-vous le remplacer par la vente en attente ?`,
                  confirmLabel: 'Remplacer et rappeler',
                  confirmClass: 'btn-primary',
                  onConfirm: doRecall
                });
              } else {
                doRecall();
              }
            });
          });

          modalEl.querySelectorAll('[data-del-held]').forEach(btn => {
            btn.addEventListener('click', () => {
              const h = list.find(x => x.id === btn.dataset.delHeld);
              if (!h) return;
              global.Gestock.App.doubleConfirmDelete({
                title: 'Supprimer une vente en attente',
                itemName: `${h.number} — ${h.customerDisplay} (${fmt(h.totalTTC)})`,
                impactText: 'Cette vente suspendue sera définitivement effacée.',
                onConfirm: () => {
                  try {
                    Store.deleteHeldSale(h.id);
                    refreshHeldBadgesInPlace();
                    global.Gestock.App.toast(`Vente en attente ${h.number} supprimée.`, 'info');
                    drawHeldList();
                  } catch (err) {
                    global.Gestock.App.toast(err.message, 'error');
                  }
                }
              });
            });
          });
        }
      });
    }

    drawHeldList();
  }

  /* ===================== VALIDATION DE LA VENTE ===================== */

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

    if (posState.saleType === 'credit' && (!posState.customerId || posState.customerId === 'cust_walkin')) {
      global.Gestock.App.toast('Veuillez sélectionner un client avant de valider une vente à crédit.', 'error');
      return;
    }

    if (posState.saleType === 'cash' && totalTendered < totals.totalTTC) {
      global.Gestock.App.toast(
        `Vente au comptant bloquée : montant encaissé (${fmt(totalTendered)}) inférieur au montant de la vente (${fmt(totals.totalTTC)}). Manque ${fmt(totals.totalTTC - totalTendered)}.`,
        'error'
      );
      return;
    }

    const cust = state.customers.find(c => c.id === posState.customerId) || state.customers[0];
    const custDisplayName = (cust && cust.isWalkIn && posState.walkInName.trim())
      ? `${posState.walkInName.trim()}${posState.walkInPhone.trim() ? ' (' + posState.walkInPhone.trim() + ')' : ''}`
      : (cust ? `${cust.name}${posState.walkInPhone.trim() ? ' (' + posState.walkInPhone.trim() + ')' : ''}` : 'Client Comptoir');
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
        { label: 'Client', value: custDisplayName },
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
        walkInName: posState.walkInName,
        walkInPhone: posState.walkInPhone,
        items: posState.cart.map(c => ({
          productId: c.productId,
          qty: c.qty,
          discountPct: c.discountPct,
          unitPriceTTC: c.unitPriceTTC
        })),
        paymentSplits: activeSplits,
        docType: posState.saleType === 'credit' ? 'invoice' : 'ticket',
        notes: posState.notes
      });

      const customer = state.customers.find(c => c.id === invoice.customerId);
      const fmt = (v) => F.formatMoney(v, state.settings);

      posState.cart = [];
      posState.walkInName = '';
      posState.walkInPhone = '';
      posState.notes = '';
      posState.paymentSplits = [{ id: 'sp_' + Date.now(), method: enabledMethods[0].id, amount: '', reference: '' }];
      if (posState.saleType === 'credit') posState.customerId = '';
      posState.mobileTab = 'catalog';

      refreshCatalogGrid();
      refreshCartPanel();
      refreshMobileBarAndTabs();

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
          <button class="btn btn-secondary" id="sale-print-bl">Bon Livraison</button>
          <button class="btn btn-primary" id="sale-done">Nouvelle vente</button>
        `,
        onMount(modalEl) {
          modalEl.querySelector('#sale-print-ticket').addEventListener('click', () => global.Gestock.Print.printTicket80mm(invoice, Store.getState().settings));
          modalEl.querySelector('#sale-print-a4').addEventListener('click', () => global.Gestock.Print.printInvoiceA4(invoice, customer, Store.getState().settings));
          modalEl.querySelector('#sale-print-bl').addEventListener('click', () => global.Gestock.Print.printDeliveryNoteA4(invoice, customer, Store.getState().settings));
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
