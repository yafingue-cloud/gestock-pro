/**
 * GeStock Pro — Contrôleur Principal, Routeur, Modales, Toasts & Raccourcis Clavier
 */
(function (global) {
  'use strict';

  const ROUTES = [
    {
      id: 'dashboard',
      section: 'Pilotage',
      label: 'Tableau de bord',
      subtitle: 'Indicateurs clés, stocks IAS 2 et suivi des créances',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>'
    },
    {
      id: 'pos',
      section: 'Exploitation',
      label: 'Caisse (POS)',
      subtitle: 'Encaissement rapide comptant & ventes à crédit',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M6 12h.01M10 12h.01M14 12h.01M6 16h8"/></svg>'
    },
    {
      id: 'sales',
      section: 'Exploitation',
      label: 'Liste des Ventes',
      subtitle: 'Historique complet des ventes, modification et suppression sécurisée',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>'
    },
    {
      id: 'proformas',
      section: 'Exploitation',
      label: 'Factures Proforma',
      subtitle: 'Devis & proformas clients comptant ou crédit, impression A4 et transformation en vente',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>'
    },
    {
      id: 'cash_deposits',
      section: 'Exploitation',
      label: 'Versements Caisse',
      subtitle: 'Saisie des versements des caissiers et suivi des écarts (manquants / excédents) par personne',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>'
    },
    {
      id: 'products',
      section: 'Exploitation',
      label: 'Produits & Fiches',
      subtitle: 'Catalogue complet, tarifs HT/TTC, codes EAN-13 et historique produit',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>'
    },
    {
      id: 'stock',
      section: 'Exploitation',
      label: 'Stocks & IAS 2',
      subtitle: 'Entrées/Sorties tracées, transferts inter-sites et valorisation CUMP/FIFO',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'
    },
    {
      id: 'inventories',
      section: 'Exploitation',
      label: 'Inventaires',
      subtitle: 'Inventaire général (catégorie ou emplacement rayon) et inventaire partiel ciblé',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>'
    },
    {
      id: 'corrections',
      section: 'Exploitation',
      label: 'Corrections de Stock',
      subtitle: 'Corrections multi-produits en entrée, sortie ou mixte avec motif obligatoire',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>'
    },
    {
      id: 'purchases',
      section: 'Fournisseurs & Achats',
      label: 'Achats & Commandes',
      subtitle: 'Bons de commande fournisseurs (BCF) et réceptions automatiques IAS 2',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>'
    },
    {
      id: 'suppliers',
      section: 'Fournisseurs & Achats',
      label: 'Comptes Fournisseurs',
      subtitle: 'Soldes fournisseurs (401), règlements, échéancier et relances sur factures échues',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9h.01M9 12h.01M9 15h.01"/></svg>'
    },
    {
      id: 'expenses',
      section: 'Fournisseurs & Achats',
      label: 'Dépenses & Charges',
      subtitle: 'Dépenses liées aux achats (fret, douane, transport) et frais généraux de fonctionnement',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
    },
    {
      id: 'customers',
      section: 'Clients & Crédit',
      label: 'Comptes Clients',
      subtitle: 'Ventes à crédit, factures détaillées, règlements et relevés Grand-Livre',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
    },
    {
      id: 'returns',
      section: 'Clients & Crédit',
      label: 'Avoirs & Retours',
      subtitle: 'Notes de crédit clients, retours marchandises et réintégration en stock',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>'
    },
    {
      id: 'reports',
      section: 'États & Pilotage',
      label: 'États & Impressions A4',
      subtitle: 'Tous les états A4 : Stock IAS 2, Comptabilité SYSCOHADA et Performance Opérateurs',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>'
    },
    {
      id: 'extensions',
      section: 'Système',
      label: 'Extensions & SDK',
      subtitle: 'Modules complémentaires activables et architecture d\'extension',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6z"/></svg>'
    },
    {
      id: 'settings',
      section: 'Système',
      label: 'Paramètres Généraux',
      subtitle: 'Configuration complète de la société, devise, TVA, IAS 2 et règles métier',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
    }
  ];

  let currentRoute = 'dashboard';

  function openSidebar() {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.add('open');
    if (bd) bd.classList.add('open');
  }

  function closeSidebar() {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
  }

  function renderMobileBottomNav(alertsCount) {
    const host = document.getElementById('mobile-bottom-nav');
    if (!host) return;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;

    const candidates = [
      { id: 'dashboard', short: 'Accueil' },
      { id: 'pos', short: 'Caisse' },
      { id: 'products', short: 'Produits' },
      { id: 'customers', short: 'Clients' }
    ].filter(item => Store.hasPermission(item.id));

    // Si moins de 4 onglets autorisés (ex. magasinier), compléter avec Stocks / Ventes
    ['stock', 'sales', 'reports'].forEach(fallbackId => {
      if (candidates.length < 4 && Store.hasPermission(fallbackId) && !candidates.some(c => c.id === fallbackId)) {
        const r = ROUTES.find(x => x.id === fallbackId);
        if (r) candidates.push({ id: r.id, short: fallbackId === 'stock' ? 'Stocks' : (fallbackId === 'sales' ? 'Ventes' : 'États') });
      }
    });

    const isSecondaryRoute = !candidates.some(c => c.id === currentRoute);

    host.innerHTML = candidates.map(item => {
      const r = ROUTES.find(x => x.id === item.id);
      const isActive = currentRoute === item.id;
      return `
        <button type="button" class="mob-nav-btn ${isActive ? 'active' : ''} ${item.id === 'pos' ? 'is-pos' : ''}" data-mob-route="${item.id}">
          ${r ? r.icon : ''}
          <span>${F.esc(item.short)}</span>
        </button>
      `;
    }).join('') + `
      <button type="button" class="mob-nav-btn ${isSecondaryRoute ? 'active' : ''}" id="mob-nav-more">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        <span>Menu</span>
        ${alertsCount > 0 ? `<span class="mob-nav-dot">${alertsCount > 9 ? '9+' : alertsCount}</span>` : ''}
      </button>
    `;

    host.querySelectorAll('[data-mob-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeSidebar();
        navigate(btn.dataset.mobRoute);
      });
    });
    const moreBtn = host.querySelector('#mob-nav-more');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        if (sb && sb.classList.contains('open')) closeSidebar();
        else openSidebar();
      });
    }
  }

  function refreshChrome() {
    const state = global.Gestock.Store.getState();
    const s = state.settings;
    const F = global.Gestock.Format;

    // Identité sidebar + Logo de la structure (ne pas recréer l'<img> si inchangé -> zéro clignotement)
    const title = s.company.tradeName || s.company.name || 'GeStock Pro';
    const initials = title.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const brandMarkEl = document.getElementById('brand-mark');
    const logoUrl = global.Gestock.Print && global.Gestock.Print.getCompanyLogoUrl(s);
    if (brandMarkEl) {
      if (logoUrl) {
        if (brandMarkEl.dataset.logoSrc !== logoUrl) {
          brandMarkEl.dataset.logoSrc = logoUrl;
          brandMarkEl.innerHTML = `<img src="${logoUrl}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;" />`;
          brandMarkEl.style.padding = '0';
          brandMarkEl.style.background = '#fff';
        }
      } else if (brandMarkEl.dataset.logoSrc !== 'initials:' + initials) {
        brandMarkEl.dataset.logoSrc = 'initials:' + initials;
        brandMarkEl.textContent = initials || 'GS';
      }
    }
    document.getElementById('sidebar-company-name').textContent = title;
    document.getElementById('sidebar-company-sub').textContent = s.company.name;

    // Badges normes & devise
    document.getElementById('sidebar-norm-badge').textContent =
      `IAS 2 (${s.finance.valuationMethod}) · ${s.finance.currencyCode} · TVA ${s.finance.defaultVatRate}%`;
    document.getElementById('chip-method').textContent = s.finance.valuationMethod;
    document.getElementById('chip-currency').textContent = s.finance.currencySymbol;
    document.getElementById('chip-vat').textContent = s.finance.defaultVatRate + '%';
    document.getElementById('sidebar-ext-count').textContent = `${global.Gestock.Extensions.getEnabled().length} ext.`;

    // Utilisateur connecté & rôle (RBAC)
    const Store = global.Gestock.Store;
    const curUser = Store.getCurrentUser();
    const roleDef = Store.ROLE_DEFINITIONS[curUser.role] || Store.ROLE_DEFINITIONS.admin;
    const uNameEl = document.getElementById('chip-user-name');
    const uRoleEl = document.getElementById('chip-user-role');
    if (uNameEl) uNameEl.textContent = curUser.name.split(' ')[0];
    if (uRoleEl) {
      uRoleEl.textContent = roleDef.label;
      uRoleEl.className = 'badge ' + roleDef.badge;
    }
    const quickPosBtn = document.getElementById('topbar-quick-pos');
    if (quickPosBtn) quickPosBtn.style.display = Store.hasPermission('pos') ? '' : 'none';

    // Alertes badges nav
    const lowCount = state.products.filter(p => p.active && p.stockQty <= p.minStock).length;
    const today = F.todayISO();
    const overdueCount = state.invoices.filter(i => i.balanceDue > 0 && i.dueDate && i.dueDate < today).length;
    const pendingPoCount = (state.purchaseOrders || []).filter(po => po.status === 'sent').length;
    const overdueSupCount = (state.supplierInvoices || []).filter(i => i.balanceDue > 0 && i.dueDate && i.dueDate < today).length;
    const cashierRecon = Store.getCashierReconciliation({});
    const shortagePeopleCount = cashierRecon.rows.filter(r => r.variance < 0).length;

    const allowedRoutes = ROUTES.filter(r => Store.hasPermission(r.id));

    const navEl = document.getElementById('sidebar-nav');
    let lastSection = '';
    navEl.innerHTML = allowedRoutes.map(r => {
      let sectionHtml = '';
      if (r.section !== lastSection) {
        sectionHtml = `<div class="nav-section-label">${F.esc(r.section)}</div>`;
        lastSection = r.section;
      }
      let badge = '';
      if (r.id === 'stock' && lowCount > 0) badge = `<span class="nav-badge warning">${lowCount}</span>`;
      if (r.id === 'customers' && overdueCount > 0) badge = `<span class="nav-badge danger">${overdueCount}</span>`;
      if (r.id === 'purchases' && pendingPoCount > 0) badge = `<span class="nav-badge warning">${pendingPoCount}</span>`;
      if (r.id === 'suppliers' && overdueSupCount > 0) badge = `<span class="nav-badge danger">${overdueSupCount}</span>`;
      if (r.id === 'cash_deposits' && shortagePeopleCount > 0) badge = `<span class="nav-badge danger">${shortagePeopleCount}</span>`;

      return `
        ${sectionHtml}
        <button class="nav-item ${currentRoute === r.id ? 'active' : ''}" data-route="${r.id}">
          ${r.icon}
          <span>${F.esc(r.label)}</span>
          ${badge}
        </button>
      `;
    }).join('');

    navEl.querySelectorAll('[data-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigate(btn.dataset.route);
        closeSidebar();
      });
    });

    const totalAlerts = lowCount + overdueCount + overdueSupCount + shortagePeopleCount;
    renderMobileBottomNav(totalAlerts);
  }

  function navigate(routeId) {
    if (!global.Gestock.Store.hasPermission(routeId)) {
      toast('Accès non autorisé pour votre rôle actuel.', 'warning');
      routeId = 'dashboard';
    }
    const route = ROUTES.find(r => r.id === routeId) || ROUTES[0];
    currentRoute = route.id;
    closeGlobalPickerMenu();

    document.getElementById('topbar-title').textContent = route.label;
    document.getElementById('topbar-subtitle').textContent = route.subtitle;

    const mainEl = document.getElementById('main-content');
    mainEl.classList.toggle('pos-mode', route.id === 'pos');

    refreshChrome();
    renderCurrentView();
  }

  function renderCurrentView() {
    const mainEl = document.getElementById('main-content');
    const M = global.Gestock.Modules;
    if (currentRoute === 'dashboard') M.Dashboard.render(mainEl);
    else if (currentRoute === 'pos') M.POS.render(mainEl);
    else if (currentRoute === 'sales') M.Sales.render(mainEl);
    else if (currentRoute === 'proformas') M.Proformas.render(mainEl);
    else if (currentRoute === 'cash_deposits') M.CashDeposits.render(mainEl);
    else if (currentRoute === 'products') M.Products.render(mainEl);
    else if (currentRoute === 'stock') M.Stock.render(mainEl);
    else if (currentRoute === 'inventories') M.Inventories.render(mainEl);
    else if (currentRoute === 'corrections') M.StockCorrections.render(mainEl);
    else if (currentRoute === 'purchases') M.Purchases.render(mainEl);
    else if (currentRoute === 'suppliers') M.Suppliers.render(mainEl);
    else if (currentRoute === 'expenses') M.Expenses.render(mainEl);
    else if (currentRoute === 'customers') M.Customers.render(mainEl);
    else if (currentRoute === 'returns') M.Returns.render(mainEl);
    else if (currentRoute === 'reports') M.Reports.render(mainEl);
    else if (currentRoute === 'extensions') M.ExtensionsUI.render(mainEl);
    else if (currentRoute === 'settings') M.Settings.render(mainEl);
  }

  function openModal({ title, body, footer = '', size = '', onMount }) {
    const root = document.getElementById('modal-root');
    const F = global.Gestock.Format;
    const existingBackdrop = root.querySelector('#active-modal-backdrop');

    // Si une modale est déjà ouverte, mettre à jour son contenu EN PLACE sans recréer le fond ni rejouer l'animation (zéro clignotement !)
    if (existingBackdrop) {
      const modalBox = existingBackdrop.querySelector('.modal');
      const prevBody = existingBackdrop.querySelector('.modal-body');
      const prevScroll = prevBody ? prevBody.scrollTop : 0;

      if (modalBox) {
        modalBox.className = `modal ${size}`.trim();
        modalBox.style.animation = 'none';
      }
      const titleEl = existingBackdrop.querySelector('.modal-title');
      if (titleEl) titleEl.textContent = title;
      if (prevBody) {
        prevBody.innerHTML = body;
        prevBody.scrollTop = prevScroll;
      }
      let footerEl = existingBackdrop.querySelector('.modal-footer');
      if (footer) {
        if (!footerEl && modalBox) {
          footerEl = document.createElement('div');
          footerEl.className = 'modal-footer';
          modalBox.appendChild(footerEl);
        }
        if (footerEl) footerEl.innerHTML = footer;
      } else if (footerEl) {
        footerEl.remove();
      }

      if (typeof onMount === 'function') {
        onMount(existingBackdrop);
      }
      autoEnhanceSelects(existingBackdrop);
      return;
    }

    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal ${size}" role="dialog" aria-modal="true">
          <div class="modal-header">
            <div class="modal-title">${F.esc(title)}</div>
            <button class="btn-icon" id="modal-x-close" aria-label="Fermer" style="font-size:20px;line-height:1;">×</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        </div>
      </div>
    `;

    const backdrop = root.querySelector('#active-modal-backdrop');
    root.querySelector('#modal-x-close').addEventListener('click', closeModal);
    let mouseDownOnBackdrop = false;
    backdrop.addEventListener('mousedown', (e) => {
      mouseDownOnBackdrop = (e.target === backdrop);
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && mouseDownOnBackdrop) closeModal();
      mouseDownOnBackdrop = false;
    });

    if (typeof onMount === 'function') {
      onMount(backdrop);
    }
    autoEnhanceSelects(backdrop);
  }

  function closeModal() {
    closeGlobalPickerMenu();
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function closeConfirmModal() {
    const root = document.getElementById('confirm-modal-root');
    if (root) root.innerHTML = '';
  }

  /**
   * Confirmation obligatoire pour toute opération métier
   */
  function confirmAction({ title = 'Confirmer l\'opération', message = 'Voulez-vous confirmer cette opération ?', details = [], confirmLabel = 'Confirmer', confirmClass = 'btn-primary', onConfirm }) {
    const root = document.getElementById('confirm-modal-root');
    const F = global.Gestock.Format;
    if (!root) return;

    const detailsHtml = details.length > 0 ? `
      <div class="spec-grid" style="margin-top:12px;">
        ${details.map(d => `<div class="spec-item"><div class="spec-label">${F.esc(d.label)}</div><div class="spec-value">${F.esc(d.value)}</div></div>`).join('')}
      </div>
    ` : '';

    root.innerHTML = `
      <div class="modal-backdrop" id="confirm-backdrop" style="z-index:160;">
        <div class="modal modal-sm" role="dialog" aria-modal="true">
          <div class="modal-header">
            <div class="modal-title">${F.esc(title)}</div>
            <button class="btn-icon" id="cfm-x" style="font-size:20px;line-height:1;">×</button>
          </div>
          <div class="modal-body">
            <p style="font-size:13.5px;color:var(--text-secondary);">${F.esc(message)}</p>
            ${detailsHtml}
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="cfm-cancel">Annuler</button>
            <button type="button" class="btn ${F.esc(confirmClass)}" id="cfm-ok">${F.esc(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;

    const close = () => closeConfirmModal();
    root.querySelector('#cfm-x').addEventListener('click', close);
    root.querySelector('#cfm-cancel').addEventListener('click', close);
    const cfmBackdrop = root.querySelector('#confirm-backdrop');
    let cfmMouseDownOnBackdrop = false;
    cfmBackdrop.addEventListener('mousedown', (e) => {
      cfmMouseDownOnBackdrop = (e.target === cfmBackdrop);
    });
    cfmBackdrop.addEventListener('click', (e) => {
      if (e.target === cfmBackdrop && cfmMouseDownOnBackdrop) close();
      cfmMouseDownOnBackdrop = false;
    });
    root.querySelector('#cfm-ok').addEventListener('click', () => {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  /**
   * Double confirmation obligatoire en 2 étapes pour toute suppression
   */
  function doubleConfirmDelete({ title = 'Suppression sécurisée', itemName = 'cet élément', impactText = 'Cette action est irréversible.', onConfirm }) {
    const root = document.getElementById('confirm-modal-root');
    const F = global.Gestock.Format;
    if (!root) return;

    function renderStep1() {
      root.innerHTML = `
        <div class="modal-backdrop" id="confirm-backdrop" style="z-index:160;">
          <div class="modal modal-sm" role="dialog" aria-modal="true">
            <div class="modal-header" style="background:var(--danger-soft);">
              <div class="modal-title text-danger">${F.esc(title)} — Étape 1 / 2</div>
              <button class="btn-icon" id="dcfm-x" style="font-size:20px;line-height:1;">×</button>
            </div>
            <div class="modal-body stack-md">
              <div style="font-size:13.5px;">Vous êtes sur le point de supprimer : <strong>${F.esc(itemName)}</strong></div>
              <div style="padding:10px 12px;border-radius:8px;background:var(--warning-soft);border:1px solid var(--warning-border);font-size:12.5px;color:#92400e;">
                <strong>Impact :</strong> ${F.esc(impactText)}
              </div>
              <div class="text-muted" style="font-size:12px;">Une seconde confirmation explicite vous sera demandée à l'étape suivante.</div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="dcfm-cancel">Annuler</button>
              <button type="button" class="btn btn-danger" id="dcfm-next">Continuer (Étape 1/2) →</button>
            </div>
          </div>
        </div>
      `;
      root.querySelector('#dcfm-x').addEventListener('click', closeConfirmModal);
      root.querySelector('#dcfm-cancel').addEventListener('click', closeConfirmModal);
      root.querySelector('#dcfm-next').addEventListener('click', renderStep2);
    }

    function renderStep2() {
      root.innerHTML = `
        <div class="modal-backdrop" id="confirm-backdrop" style="z-index:160;">
          <div class="modal modal-sm" role="dialog" aria-modal="true">
            <div class="modal-header" style="background:var(--danger-soft);">
              <div class="modal-title text-danger">Double Confirmation Finale — Étape 2 / 2</div>
              <button class="btn-icon" id="dcfm-x2" style="font-size:20px;line-height:1;">×</button>
            </div>
            <div class="modal-body stack-md">
              <div style="font-size:13px;">Pour confirmer définitivement la suppression de <strong>${F.esc(itemName)}</strong>, saisissez <strong class="mono text-danger">SUPPRIMER</strong> ci-dessous :</div>
              <input type="text" class="input mono" id="dcfm-keyword" placeholder="Tapez SUPPRIMER" autocomplete="off" />
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="dcfm-back">← Retour</button>
              <button type="button" class="btn btn-danger" id="dcfm-final" disabled>Supprimer définitivement</button>
            </div>
          </div>
        </div>
      `;
      const kw = root.querySelector('#dcfm-keyword');
      const finalBtn = root.querySelector('#dcfm-final');
      kw.focus();
      kw.addEventListener('input', () => {
        finalBtn.disabled = kw.value.trim().toUpperCase() !== 'SUPPRIMER';
      });
      root.querySelector('#dcfm-x2').addEventListener('click', closeConfirmModal);
      root.querySelector('#dcfm-back').addEventListener('click', renderStep1);
      finalBtn.addEventListener('click', () => {
        if (kw.value.trim().toUpperCase() !== 'SUPPRIMER') return;
        closeConfirmModal();
        if (typeof onConfirm === 'function') onConfirm();
      });
    }

    renderStep1();
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 200ms ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function updateSyncChip(st) {
    const dot = document.getElementById('chip-sync-dot');
    const lbl = document.getElementById('chip-sync-label');
    const btn = document.getElementById('topbar-sync-chip');
    if (!dot || !lbl || !st) return;

    if (st.mode === 'supabase') {
      lbl.textContent = st.state === 'syncing' ? 'Cloud · Sync...' : (st.state === 'error' || st.state === 'offline' ? 'Cloud · Hors-ligne' : 'Cloud Supabase');
      dot.style.background = st.state === 'error' || st.state === 'offline' ? '#dc2626' : (st.state === 'syncing' ? '#d97706' : '#059669');
      if (btn) btn.title = st.error ? ('Supabase : ' + st.error) : (`Base Cloud Supabase connectée (v${st.version || 0})`);
    } else if (st.mode === 'lan') {
      lbl.textContent = st.state === 'syncing' ? 'LAN · Sync...' : (st.state === 'error' || st.state === 'offline' ? 'LAN · Hors-ligne' : 'Réseau LAN');
      dot.style.background = st.state === 'error' || st.state === 'offline' ? '#dc2626' : (st.state === 'syncing' ? '#d97706' : '#2563eb');
      const urls = (st.lanInfo && st.lanInfo.lanUrls && st.lanInfo.lanUrls.length) ? st.lanInfo.lanUrls.join(', ') : '';
      if (btn) btn.title = st.error ? ('LAN : ' + st.error) : (`Base partagée Réseau Local active${urls ? ' — ' + urls : ''}`);
    } else {
      lbl.textContent = 'Local';
      dot.style.background = '#94a3b8';
      if (btn) btn.title = 'Stockage navigateur local — Cliquer pour configurer le Réseau LAN ou Supabase';
    }
  }

  function isUserEditing() {
    const modalRoot = document.getElementById('modal-root');
    const cfmRoot = document.getElementById('confirm-modal-root');
    if ((modalRoot && modalRoot.children.length > 0) || (cfmRoot && cfmRoot.children.length > 0)) return true;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return true;
    return false;
  }

  function openSettingsTab(tabName) {
    if (global.Gestock.Modules.Settings && typeof global.Gestock.Modules.Settings.setActiveTab === 'function') {
      global.Gestock.Modules.Settings.setActiveTab(tabName);
    }
    navigate('settings');
  }

  const PIN_UNLOCK_KEY = 'gestock_pin_unlocked_v1';
  let deferredInstallPrompt = null;

  function setupPwaInstall() {
    if ('serviceWorker' in navigator && (global.location.protocol === 'https:' || global.location.hostname === '127.0.0.1' || global.location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const topBtn = document.getElementById('topbar-install-pwa');
    const sideBtn = document.getElementById('sidebar-install-pwa');

    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (topBtn) topBtn.style.display = 'inline-flex';
    });

    global.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (topBtn) topBtn.style.display = 'none';
      toast('GeStock Pro installé sur votre appareil !', 'success');
    });

    const triggerInstall = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          if (topBtn) topBtn.style.display = 'none';
        }
        return;
      }

      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      openModal({
        title: 'Installer GeStock Pro (Icône Bureau / Téléphone)',
        size: 'modal-sm',
        body: `
          <div class="stack-md" style="font-size:13px;line-height:1.55;">
            <p class="text-secondary" style="margin:0;">Installez <strong>GeStock Pro</strong> comme une véritable application avec son icône directement sur votre écran d'accueil ou votre Bureau Windows :</p>
            ${isIos ? `
              <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--primary-border);">
                <strong>Sur iPhone / iPad (Safari) :</strong>
                <ol style="margin:6px 0 0 18px;padding:0;">
                  <li>Appuyez sur le bouton <strong>Partager</strong> (carré avec flèche vers le haut) en bas de Safari.</li>
                  <li>Choisissez <strong>« Sur l'écran d'accueil »</strong> puis <strong>Ajouter</strong>.</li>
                </ol>
              </div>
            ` : `
              <div style="padding:10px 12px;border-radius:8px;background:var(--primary-soft);border:1px solid var(--primary-border);">
                <strong>Sur Téléphone Android (Chrome / Edge) :</strong>
                <ol style="margin:6px 0 0 18px;padding:0;">
                  <li>Appuyez sur le menu <strong>⋮</strong> en haut à droite du navigateur.</li>
                  <li>Appuyez sur <strong>« Installer l'application »</strong> ou <strong>« Ajouter à l'écran d'accueil »</strong>.</li>
                </ol>
              </div>
              <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);">
                <strong>Sur Ordinateur PC (Chrome / Edge) :</strong>
                <ol style="margin:6px 0 0 18px;padding:0;">
                  <li>Cliquez sur l'icône <strong>Installer</strong> (écran avec flèche) à droite de la barre d'adresse (ou menu <strong>⋮ → Caster, enregistrer et partager → Installer GeStock Pro</strong>).</li>
                  <li>Cochez <strong>« Créer un raccourci sur le Bureau »</strong>.</li>
                </ol>
              </div>
            `}
          </div>
        `,
        footer: '<button type="button" class="btn btn-primary" id="pwa-help-ok">Compris</button>',
        onMount(m) {
          m.querySelector('#pwa-help-ok').addEventListener('click', closeModal);
        }
      });
    };

    if (topBtn) topBtn.addEventListener('click', triggerInstall);
    if (sideBtn) sideBtn.addEventListener('click', () => { closeSidebar(); triggerInstall(); });
  }

  function isPinUnlocked() {
    try { return Boolean(global.sessionStorage.getItem(PIN_UNLOCK_KEY)); } catch { return false; }
  }

  function lockAppSession() {
    try { global.sessionStorage.removeItem(PIN_UNLOCK_KEY); } catch { /* ignore */ }
    showPinLockScreen();
  }

  function showPinLockScreen() {
    const root = document.getElementById('pin-lock-root');
    if (!root) return;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const s = state.settings;
    const activeUsers = (state.users || []).filter(u => u.active !== false);
    const currentU = Store.getCurrentUser();
    const logoUrl = global.Gestock.Print && global.Gestock.Print.getCompanyLogoUrl(s);

    let selectedUserId = (currentU && activeUsers.some(u => u.id === currentU.id)) ? currentU.id : (activeUsers[0] ? activeUsers[0].id : '');
    let pinValue = '';
    let errMsg = '';
    let showHint = false;

    // Construire la fenêtre PIN UNE SEULE FOIS (zéro reconstruction DOM -> zéro clignotement !)
    root.innerHTML = `
      <div class="modal-backdrop" style="z-index:250;background:linear-gradient(145deg,#0f172a 0%,#1e3a8a 100%);padding:16px;align-items:center;animation:none;backdrop-filter:none;">
        <div class="modal modal-sm" style="max-width:400px;border-radius:18px;max-height:94dvh;animation:none;" role="dialog" aria-modal="true">
          <div class="modal-body stack-md" style="padding:22px 20px;">
            <div class="text-center stack-sm" style="align-items:center;">
              ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="width:62px;height:62px;object-fit:contain;border-radius:14px;background:#fff;border:1px solid var(--border);padding:4px;box-shadow:var(--shadow-sm);" />` : ''}
              <div>
                <div style="font-size:18px;font-weight:800;color:var(--text-main);">${F.esc(s.company.tradeName || s.company.name || 'GeStock Pro')}</div>
                <div class="text-muted" style="font-size:12px;">Saisissez votre code d'accès (PIN) pour ouvrir le logiciel</div>
              </div>
            </div>

            <div class="form-group" style="margin:0;">
              <label class="form-label" style="font-size:12px;">Utilisateur / Poste</label>
              <select class="select" id="pin-user-sel">
                ${activeUsers.map(u => {
                  const rDef = Store.ROLE_DEFINITIONS[u.role] || { label: u.role };
                  return `<option value="${F.esc(u.id)}" ${selectedUserId === u.id ? 'selected' : ''}>${F.esc(u.name)} — ${F.esc(rDef.label)}</option>`;
                }).join('')}
              </select>
            </div>

            <form id="pin-login-form" class="stack-sm">
              <div id="pin-dots" style="display:flex;justify-content:center;gap:10px;padding:8px 0;"></div>
              <input type="password" inputmode="numeric" pattern="[0-9]*" id="pin-code-input" class="input mono text-center" placeholder="Code PIN" value="" autocomplete="off" style="font-size:20px;letter-spacing:0.35em;font-weight:700;" />
              <div id="pin-err-msg" class="text-danger text-center" style="font-size:12px;font-weight:600;min-height:18px;"></div>

              <!-- Pavé numérique tactile -->
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:2px;">
                ${['1','2','3','4','5','6','7','8','9'].map(d => `<button type="button" class="btn btn-secondary" data-pin-digit="${d}" style="min-height:46px;font-size:18px;font-weight:700;">${d}</button>`).join('')}
                <button type="button" class="btn btn-ghost" id="pin-clear" style="min-height:46px;font-size:13px;">Effacer</button>
                <button type="button" class="btn btn-secondary" data-pin-digit="0" style="min-height:46px;font-size:18px;font-weight:700;">0</button>
                <button type="button" class="btn btn-ghost" id="pin-back" style="min-height:46px;font-size:18px;">⌫</button>
              </div>

              <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:6px;">Accéder au logiciel</button>
            </form>

            <div class="text-center">
              <button type="button" class="btn btn-ghost btn-sm" id="pin-toggle-hint" style="font-size:11.5px;color:var(--text-muted);">Besoin des codes par défaut ?</button>
              <div id="pin-hint-box" style="display:none;margin-top:6px;padding:8px 10px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:11.5px;color:var(--text-secondary);">
                Admin : <strong class="mono">1234</strong> · Gérant : <strong class="mono">2222</strong> · Caissier : <strong class="mono">1111</strong> · Magasinier : <strong class="mono">3333</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const dotsEl = root.querySelector('#pin-dots');
    const inpEl = root.querySelector('#pin-code-input');
    const errEl = root.querySelector('#pin-err-msg');
    const hintBtn = root.querySelector('#pin-toggle-hint');
    const hintBox = root.querySelector('#pin-hint-box');

    function updatePinUI(syncInput = true) {
      if (dotsEl) {
        const count = Math.max(4, pinValue.length);
        let html = '';
        for (let i = 0; i < count; i++) {
          html += `<span style="width:13px;height:13px;border-radius:50%;display:inline-block;background:${i < pinValue.length ? 'var(--primary)' : '#cbd5e1'};"></span>`;
        }
        dotsEl.innerHTML = html;
      }
      if (syncInput && inpEl && inpEl.value !== pinValue) {
        inpEl.value = pinValue;
      }
      if (errEl) errEl.textContent = errMsg;
    }

    function tryUnlock() {
      const entered = String(pinValue || '').trim();
      if (!entered) {
        errMsg = 'Veuillez saisir votre code PIN.';
        updatePinUI(false);
        return;
      }

      const selected = activeUsers.find(u => u.id === selectedUserId);
      let matched = null;
      if (selected && String(selected.pin || '') === entered) {
        matched = selected;
      } else {
        const byPin = activeUsers.filter(u => u.pin && String(u.pin) === entered);
        if (byPin.length === 1) matched = byPin[0];
      }

      if (!matched) {
        pinValue = '';
        errMsg = 'Code PIN incorrect. Veuillez réessayer.';
        updatePinUI(true);
        return;
      }

      try {
        Store.switchUser(matched.id, entered);
        try { global.sessionStorage.setItem(PIN_UNLOCK_KEY, matched.id); } catch { /* ignore */ }
        root.innerHTML = '';
        refreshChrome();
        const firstAllowed = ROUTES.find(r => Store.hasPermission(r.id));
        navigate(Store.hasPermission(currentRoute) ? currentRoute : (firstAllowed ? firstAllowed.id : 'dashboard'));
        toast(`Bienvenue ${matched.name} !`, 'success');
      } catch (e) {
        pinValue = '';
        errMsg = e.message || 'Code PIN incorrect.';
        updatePinUI(true);
      }
    }

    updatePinUI(true);
    if (inpEl && global.innerWidth > 860) inpEl.focus();

    const sel = root.querySelector('#pin-user-sel');
    if (sel) sel.addEventListener('change', (e) => { selectedUserId = e.target.value; errMsg = ''; updatePinUI(false); });

    if (inpEl) {
      inpEl.addEventListener('input', (e) => {
        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 8);
        pinValue = cleaned;
        if (e.target.value !== cleaned) e.target.value = cleaned;
        errMsg = '';
        updatePinUI(false);
      });
    }

    root.querySelectorAll('[data-pin-digit]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (pinValue.length < 8) {
          pinValue += btn.dataset.pinDigit;
          errMsg = '';
          updatePinUI(true);
        }
      });
    });

    root.querySelector('#pin-clear').addEventListener('click', () => { pinValue = ''; errMsg = ''; updatePinUI(true); });
    root.querySelector('#pin-back').addEventListener('click', () => { pinValue = pinValue.slice(0, -1); errMsg = ''; updatePinUI(true); });
    hintBtn.addEventListener('click', () => {
      showHint = !showHint;
      hintBox.style.display = showHint ? 'block' : 'none';
      hintBtn.textContent = showHint ? 'Masquer les codes par défaut' : 'Besoin des codes par défaut ?';
    });

    root.querySelector('#pin-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      tryUnlock();
    });
  }

  function bootstrap() {
    global.Gestock.Store.init();
    global.Gestock.Extensions.initAll();
    setupPwaInstall();

    // Synchroniser badges sidebar & rafraîchir si mise à jour distante (LAN / Supabase)
    global.Gestock.Store.subscribe((_, reason) => {
      refreshChrome();
      if (reason === 'state:remote_sync' && !isUserEditing()) {
        renderCurrentView();
      }
    });

    const syncChip = document.getElementById('topbar-sync-chip');
    if (syncChip) {
      syncChip.addEventListener('click', () => openSettingsTab('sync'));
    }
    const lockBtn = document.getElementById('topbar-lock-btn');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => lockAppSession());
    }

    const tenantChip = document.getElementById('topbar-tenant-chip');
    if (tenantChip) {
      tenantChip.addEventListener('click', () => {
        if (global.Gestock.Auth) global.Gestock.Auth.openTenantSwitcherModal();
      });
    }

    // Délégation CSP-compatible + centrage fluide de l'onglet actif sur mobile
    const enhanceMainDom = (rootEl) => {
      if (!rootEl || !rootEl.querySelectorAll) return;
      rootEl.querySelectorAll('[data-stop-prop]').forEach((el) => {
        if (el.dataset.stopPropBound) return;
        el.dataset.stopPropBound = '1';
        el.addEventListener('click', (e) => e.stopPropagation());
      });
      if (global.innerWidth <= 860) {
        rootEl.querySelectorAll('.tabs .tab-btn.active').forEach((tabBtn) => {
          if (tabBtn.dataset.scrolledIntoView) return;
          tabBtn.dataset.scrolledIntoView = '1';
          try {
            tabBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          } catch { /* ignore */ }
        });
      }
      autoEnhanceSelects(rootEl);
    };
    const mainContentEl = document.getElementById('main-content');
    if (mainContentEl && typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => enhanceMainDom(mainContentEl)).observe(mainContentEl, { childList: true, subtree: true });
    }

    if (global.Gestock.Sync) {
      global.Gestock.Sync.onStatusChange(updateSyncChip);
      global.Gestock.Sync.bootstrap().then((st) => {
        updateSyncChip(st);
        refreshChrome();
      });
    }

    document.getElementById('topbar-quick-pos').addEventListener('click', () => navigate('pos'));
    const userBtn = document.getElementById('topbar-user-btn');
    if (userBtn) userBtn.addEventListener('click', () => global.Gestock.Modules.Users.openSwitchUserModal());

    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      const sb = document.getElementById('sidebar');
      if (sb && sb.classList.contains('open')) closeSidebar();
      else openSidebar();
    });
    const sbClose = document.getElementById('sidebar-close-btn');
    if (sbClose) sbClose.addEventListener('click', closeSidebar);
    const sbBackdrop = document.getElementById('sidebar-backdrop');
    if (sbBackdrop) sbBackdrop.addEventListener('click', closeSidebar);

    // Geste tactile "glisser vers la gauche" pour fermer le menu tiroir sur mobile
    const sidebarEl = document.getElementById('sidebar');
    if (sidebarEl) {
      let touchStartX = 0;
      sidebarEl.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
      }, { passive: true });
      sidebarEl.addEventListener('touchend', (e) => {
        if (e.changedTouches && e.changedTouches[0] && (touchStartX - e.changedTouches[0].clientX > 55)) {
          closeSidebar();
        }
      }, { passive: true });
    }

    // Raccourcis clavier globaux + navigation fluide entre champs par Entrée / Maj+Entrée (et Tabulation)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        closeSidebar();
      } else if (e.key === 'F2' && currentRoute === 'pos') {
        e.preventDefault();
        global.Gestock.Modules.POS.focusSearch();
      } else if (e.key === 'F4' && currentRoute === 'pos') {
        e.preventDefault();
        global.Gestock.Modules.POS.submitSale();
      } else if (e.key === 'Enter' && !e.defaultPrevented && !e.ctrlKey && !e.altKey && !e.metaKey) {
        handleEnterFieldNavigation(e);
      }
    });

    navigate('dashboard');
    if (!isPinUnlocked()) {
      showPinLockScreen();
    }
  }

  /* ===================== SAISIE ASSISTÉE GLOBALE PRODUITS ===================== */

  let activePickerCleanup = null;

  function normalizeSearchText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function highlightAssistMatch(text, query) {
    const F = global.Gestock.Format;
    const safe = F.esc(text || '');
    const q = (query || '').trim();
    if (!q) return safe;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(`(${escaped})`, 'ig'), '<span class="pos-ac-mark">$1</span>');
  }

  function getGlobalPickerMenu() {
    let menu = document.getElementById('global-prod-picker-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'global-prod-picker-menu';
      menu.className = 'prod-picker-menu';
      document.body.appendChild(menu);
    }
    return menu;
  }

  function closeGlobalPickerMenu() {
    const menu = document.getElementById('global-prod-picker-menu');
    if (menu) {
      menu.classList.remove('open');
      menu.innerHTML = '';
    }
    if (typeof activePickerCleanup === 'function') {
      activePickerCleanup();
      activePickerCleanup = null;
    }
  }

  function positionPickerMenu(inputEl, menu) {
    const rect = inputEl.getBoundingClientRect();
    const vv = global.visualViewport;
    const vw = vv ? vv.width : (global.innerWidth || 1024);
    const vh = vv ? vv.height : (global.innerHeight || 768);
    const vTop = vv ? vv.offsetTop : 0;
    const isMobile = vw <= 760;

    const minW = isMobile ? (vw - 20) : Math.min(vw - 16, Math.max(rect.width, 320));
    const left = isMobile ? 10 : Math.max(8, Math.min(rect.left, vw - minW - 8));
    const inputBottomInVp = rect.bottom - vTop;
    const inputTopInVp = rect.top - vTop;
    const spaceBelow = vh - inputBottomInVp - 10;
    const spaceAbove = inputTopInVp - 10;

    menu.style.width = Math.round(minW) + 'px';
    menu.style.left = Math.round(left) + 'px';

    if (spaceBelow >= 150 || spaceBelow >= spaceAbove) {
      menu.style.top = Math.round(rect.bottom + 4) + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = Math.round(Math.min(300, Math.max(120, spaceBelow))) + 'px';
    } else {
      const bottomDist = Math.max(8, (global.innerHeight - rect.top) + 4);
      menu.style.top = 'auto';
      menu.style.bottom = Math.round(bottomDist) + 'px';
      menu.style.maxHeight = Math.round(Math.min(300, Math.max(120, spaceAbove))) + 'px';
    }
  }

  /**
   * Transforme un <select> contenant des produits en champ de saisie assistée (recherche nom, SKU, code-barres, marque, catégorie)
   * tout en conservant le <select> natif synchronisé (FormData, événement change, validation).
   */
  function enhanceProductSelect(selectEl, options = {}) {
    if (!selectEl || selectEl.dataset.prodAssisted === '1') return null;
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const fmt = (v) => F.formatMoney(v, state.settings);

    const allProducts = Array.isArray(options.products)
      ? options.products
      : (options.includeDormant ? (state.products || []) : Store.getActiveProducts());

    const priceMode = options.priceMode || 'sale'; // 'sale' | 'cost' | 'none'
    const placeholder = options.placeholder || 'Taper nom, SKU ou code-barres...';
    const allowEmpty = Boolean(options.allowEmpty);
    const clearOnSelect = Boolean(options.clearOnSelect);
    const compact = Boolean(options.compact);

    const productMap = new Map();
    allProducts.forEach(p => productMap.set(p.id, p));

    // Filtrer uniquement les produits présents dans les <option> si options.restrictToSelectOptions
    let pool = allProducts;
    if (options.restrictToSelectOptions) {
      const optIds = new Set(Array.from(selectEl.options).map(o => o.value).filter(Boolean));
      pool = allProducts.filter(p => optIds.has(p.id));
    }

    selectEl.dataset.prodAssisted = '1';
    selectEl.tabIndex = -1;
    selectEl.style.display = 'none';

    const wrap = document.createElement('div');
    wrap.className = 'prod-picker';
    if (selectEl.style.width) wrap.style.width = selectEl.style.width;
    if (selectEl.style.minWidth) wrap.style.minWidth = selectEl.style.minWidth;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'input prod-picker-input' + (compact ? ' is-compact' : '');
    input.autocomplete = 'off';
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('spellcheck', 'false');
    input.placeholder = placeholder;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'prod-picker-toggle';
    toggleBtn.tabIndex = -1;
    toggleBtn.title = 'Afficher la liste des produits';
    toggleBtn.innerHTML = '▾';

    wrap.appendChild(input);
    wrap.appendChild(toggleBtn);
    selectEl.parentNode.insertBefore(wrap, selectEl.nextSibling);

    function formatLabel(p) {
      if (!p) return '';
      return `${p.name} (${p.sku})`;
    }

    function syncInputFromSelect() {
      const curId = selectEl.value;
      const p = productMap.get(curId);
      input.value = (!clearOnSelect && p) ? formatLabel(p) : '';
    }
    syncInputFromSelect();

    let acIndex = 0;
    let currentMatches = [];
    let isOpen = false;

    function filterList(query) {
      const nq = normalizeSearchText(query).trim();
      if (!nq) return pool.slice(0, 30);
      const tokens = nq.split(/\s+/).filter(Boolean);
      const matches = [];
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        const hay = normalizeSearchText(`${p.name} ${p.sku} ${p.barcode || ''} ${p.brand || ''} ${p.category || ''} ${p.family || ''}`);
        let ok = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!hay.includes(tokens[t])) { ok = false; break; }
        }
        if (ok) matches.push(p);
        if (matches.length >= 25) break;
      }
      return matches;
    }

    function renderMenu(query) {
      const menu = getGlobalPickerMenu();
      currentMatches = filterList(query);
      if (acIndex >= currentMatches.length) acIndex = 0;

      if (currentMatches.length === 0) {
        menu.innerHTML = '<div class="prod-picker-empty">Aucun produit trouvé pour cette recherche.</div>';
      } else {
        menu.innerHTML = currentMatches.map((p, idx) => {
          const stockBadgeClass = p.stockQty <= 0 ? 'badge-danger' : (p.stockQty <= p.minStock ? 'badge-warning' : 'badge-success');
          const priceHtml = priceMode === 'cost'
            ? `<div class="font-bold money text-primary" style="font-size:12px;">${fmt(p.purchasePriceHT || p.cump || 0)} HT</div>`
            : (priceMode === 'sale'
              ? `<div class="font-bold money text-primary" style="font-size:12px;">${fmt(p.salePriceTTC)}</div>`
              : '');
          return `
            <button type="button" class="prod-picker-item ${idx === acIndex ? 'active' : ''}" data-pp-idx="${idx}">
              <div style="min-width:0;flex:1;">
                <div class="prod-picker-item-name">${highlightAssistMatch(p.name, query)}</div>
                <div class="prod-picker-item-meta mono truncate">${highlightAssistMatch(p.sku, query)}${p.category ? ' · ' + F.esc(p.category) : ''}${p.barcode ? ' · ' + highlightAssistMatch(p.barcode, query) : ''}</div>
              </div>
              <div class="text-right" style="flex-shrink:0;">
                ${priceHtml}
                <span class="badge ${stockBadgeClass}" style="font-size:10.5px;padding:2px 7px;margin-top:2px;">Stock : ${p.stockQty}</span>
              </div>
            </button>
          `;
        }).join('');

        menu.querySelectorAll('[data-pp-idx]').forEach(btn => {
          btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            const picked = currentMatches[Number(btn.dataset.ppIdx)];
            if (picked) pickProduct(picked);
          });
        });
      }

      positionPickerMenu(input, menu);
      menu.classList.add('open');
      isOpen = true;
    }

    function openMenu(query) {
      closeGlobalPickerMenu();
      acIndex = 0;
      renderMenu(query);

      const onReposition = () => {
        if (!document.body.contains(input)) {
          closeGlobalPickerMenu();
          return;
        }
        const menu = document.getElementById('global-prod-picker-menu');
        if (menu && menu.classList.contains('open')) positionPickerMenu(input, menu);
      };
      const onDocMouseDown = (e) => {
        const menu = document.getElementById('global-prod-picker-menu');
        if (!wrap.contains(e.target) && (!menu || !menu.contains(e.target))) {
          closeGlobalPickerMenu();
          isOpen = false;
          syncInputFromSelect();
        }
      };
      global.addEventListener('resize', onReposition);
      global.addEventListener('scroll', onReposition, true);
      document.addEventListener('mousedown', onDocMouseDown);
      if (global.visualViewport) {
        global.visualViewport.addEventListener('resize', onReposition);
        global.visualViewport.addEventListener('scroll', onReposition);
      }
      activePickerCleanup = () => {
        isOpen = false;
        global.removeEventListener('resize', onReposition);
        global.removeEventListener('scroll', onReposition, true);
        document.removeEventListener('mousedown', onDocMouseDown);
        if (global.visualViewport) {
          global.visualViewport.removeEventListener('resize', onReposition);
          global.visualViewport.removeEventListener('scroll', onReposition);
        }
      };
    }

    function pickProduct(prod) {
      if (!prod) return;
      selectEl.value = prod.id;
      input.value = clearOnSelect ? '' : formatLabel(prod);
      closeGlobalPickerMenu();
      isOpen = false;
      if (typeof options.onSelect === 'function') {
        options.onSelect(prod);
      }
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    input.addEventListener('focus', () => {
      if (!clearOnSelect && input.value) {
        input.select();
      }
      openMenu('');
    });

    input.addEventListener('input', () => {
      acIndex = 0;
      if (allowEmpty && !input.value.trim()) {
        selectEl.value = '';
      }
      if (!isOpen) openMenu(input.value);
      else renderMenu(input.value);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen) { openMenu(input.value); return; }
        if (currentMatches.length > 0) {
          acIndex = (acIndex + 1) % currentMatches.length;
          renderMenu(input.value);
          const menu = getGlobalPickerMenu();
          const act = menu.querySelector('.prod-picker-item.active');
          if (act) act.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isOpen && currentMatches.length > 0) {
          acIndex = (acIndex - 1 + currentMatches.length) % currentMatches.length;
          renderMenu(input.value);
          const menu = getGlobalPickerMenu();
          const act = menu.querySelector('.prod-picker-item.active');
          if (act) act.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        if (isOpen && currentMatches.length > 0) {
          e.preventDefault();
          const code = input.value.trim().toLowerCase();
          const exact = pool.find(p => (p.barcode && p.barcode.toLowerCase() === code) || (p.sku && p.sku.toLowerCase() === code));
          pickProduct(exact || currentMatches[acIndex] || currentMatches[0]);
        }
      } else if (e.key === 'Escape') {
        if (isOpen) {
          e.preventDefault();
          e.stopPropagation();
          closeGlobalPickerMenu();
          syncInputFromSelect();
        }
      }
    });

    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement !== input) {
          closeGlobalPickerMenu();
          if (!allowEmpty || selectEl.value) syncInputFromSelect();
        }
      }, 140);
    });

    toggleBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (isOpen) {
        closeGlobalPickerMenu();
        syncInputFromSelect();
      } else {
        input.focus();
        openMenu('');
      }
    });

    return {
      input,
      wrap,
      sync: syncInputFromSelect,
      clear() {
        selectEl.value = '';
        input.value = '';
      },
      focus() {
        input.focus();
      }
    };
  }

  /* ===================== SAISIE ASSISTÉE UNIVERSELLE (CLIENTS, FOURNISSEURS, ETC.) ===================== */

  function shouldAutoAssistSelect(selectEl) {
    if (!selectEl || selectEl.tagName !== 'SELECT') return false;
    if (selectEl.dataset.prodAssisted === '1' || selectEl.dataset.selectAssisted === '1' || selectEl.dataset.noAssist === '1') return false;
    if (selectEl.disabled || selectEl.multiple) return false;
    if (selectEl.id === 'pin-user-sel') return false;
    if (selectEl.closest('#pin-lock-root')) return false;
    const idName = `${selectEl.id || ''} ${selectEl.name || ''} ${selectEl.className || ''}`.toLowerCase();
    // Toujours activer la saisie assistée pour clients, fournisseurs, produits, catégories, familles, emplacements, entrepôts, factures, utilisateurs
    if (/(cust|client|sup|fourn|prod|cat|fam|loc|wh|ware|inv|user|link|target|method|unit|role)/.test(idName)) {
      return true;
    }
    return selectEl.options.length >= 4;
  }

  function enhanceSearchableSelect(selectEl, options = {}) {
    if (!selectEl || selectEl.dataset.prodAssisted === '1' || selectEl.dataset.selectAssisted === '1') return null;
    const F = global.Gestock.Format;

    selectEl.dataset.selectAssisted = '1';
    selectEl.tabIndex = -1;
    selectEl.style.display = 'none';

    const wrap = document.createElement('div');
    wrap.className = 'prod-picker';
    if (selectEl.style.width) {
      wrap.style.width = selectEl.style.width;
      wrap.style.minWidth = '140px';
    }
    if (selectEl.style.flex) wrap.style.flex = selectEl.style.flex;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'input prod-picker-input' + (options.compact ? ' is-compact' : '');
    input.autocomplete = 'off';
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('spellcheck', 'false');
    input.placeholder = options.placeholder || 'Rechercher ou sélectionner...';
    if (selectEl.style.borderColor) input.style.borderColor = selectEl.style.borderColor;
    if (selectEl.style.background) input.style.background = selectEl.style.background;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'prod-picker-toggle';
    toggleBtn.tabIndex = -1;
    toggleBtn.title = 'Ouvrir la liste';
    toggleBtn.innerHTML = '▾';

    wrap.appendChild(input);
    wrap.appendChild(toggleBtn);
    selectEl.parentNode.insertBefore(wrap, selectEl.nextSibling);

    function readOptions() {
      const items = [];
      Array.from(selectEl.options).forEach((opt) => {
        if (opt.disabled) return;
        const parent = opt.parentElement;
        const groupLabel = (parent && parent.tagName === 'OPTGROUP') ? (parent.label || '') : '';
        items.push({
          value: opt.value,
          label: (opt.textContent || '').trim(),
          group: groupLabel
        });
      });
      return items;
    }

    function syncInputFromSelect() {
      const selOpt = selectEl.options[selectEl.selectedIndex];
      input.value = selOpt ? (selOpt.textContent || '').trim() : '';
    }
    syncInputFromSelect();

    if (typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => {
        if (document.activeElement !== input) syncInputFromSelect();
      });
      mo.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['value'] });
    }

    let acIndex = 0;
    let currentMatches = [];
    let isOpen = false;

    function filterOptions(query) {
      const all = readOptions();
      const nq = normalizeSearchText(query).trim();
      if (!nq) return all.slice(0, 60);
      const tokens = nq.split(/\s+/).filter(Boolean);
      return all.filter(it => {
        const hay = normalizeSearchText(`${it.label} ${it.group}`);
        return tokens.every(t => hay.includes(t));
      }).slice(0, 40);
    }

    function renderMenu(query) {
      const menu = getGlobalPickerMenu();
      currentMatches = filterOptions(query);
      if (acIndex >= currentMatches.length) acIndex = 0;

      if (currentMatches.length === 0) {
        menu.innerHTML = '<div class="prod-picker-empty">Aucun élément correspondant.</div>';
      } else {
        let lastGroup = '';
        menu.innerHTML = currentMatches.map((it, idx) => {
          let groupHtml = '';
          if (it.group && it.group !== lastGroup) {
            lastGroup = it.group;
            groupHtml = `<div style="padding:4px 11px;font-size:10.5px;font-weight:700;text-transform:uppercase;color:var(--text-muted);background:var(--bg-subtle);border-bottom:1px solid var(--border);">${F.esc(it.group)}</div>`;
          }
          const isSelected = it.value === selectEl.value;
          return `${groupHtml}<button type="button" class="prod-picker-item ${idx === acIndex ? 'active' : ''}" data-sp-idx="${idx}">
            <div class="prod-picker-item-name" style="flex:1;${isSelected ? 'color:var(--primary);' : ''}">${highlightAssistMatch(it.label, query)}</div>
            ${isSelected ? '<span class="badge badge-primary" style="font-size:10px;padding:1px 6px;flex-shrink:0;">Actif</span>' : ''}
          </button>`;
        }).join('');

        menu.querySelectorAll('[data-sp-idx]').forEach(btn => {
          btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            const picked = currentMatches[Number(btn.dataset.spIdx)];
            if (picked) pickOption(picked);
          });
        });
      }

      positionPickerMenu(input, menu);
      menu.classList.add('open');
      isOpen = true;
    }

    function openMenu(query) {
      closeGlobalPickerMenu();
      acIndex = 0;
      renderMenu(query);

      const onReposition = () => {
        if (!document.body.contains(input)) { closeGlobalPickerMenu(); return; }
        const menu = document.getElementById('global-prod-picker-menu');
        if (menu && menu.classList.contains('open')) positionPickerMenu(input, menu);
      };
      const onDocMouseDown = (e) => {
        const menu = document.getElementById('global-prod-picker-menu');
        if (!wrap.contains(e.target) && (!menu || !menu.contains(e.target))) {
          closeGlobalPickerMenu();
          isOpen = false;
          syncInputFromSelect();
        }
      };
      global.addEventListener('resize', onReposition);
      global.addEventListener('scroll', onReposition, true);
      document.addEventListener('mousedown', onDocMouseDown);
      if (global.visualViewport) {
        global.visualViewport.addEventListener('resize', onReposition);
        global.visualViewport.addEventListener('scroll', onReposition);
      }
      activePickerCleanup = () => {
        isOpen = false;
        global.removeEventListener('resize', onReposition);
        global.removeEventListener('scroll', onReposition, true);
        document.removeEventListener('mousedown', onDocMouseDown);
        if (global.visualViewport) {
          global.visualViewport.removeEventListener('resize', onReposition);
          global.visualViewport.removeEventListener('scroll', onReposition);
        }
      };
    }

    function pickOption(opt) {
      const changed = selectEl.value !== opt.value;
      selectEl.value = opt.value;
      input.value = opt.label;
      closeGlobalPickerMenu();
      isOpen = false;
      if (changed) {
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    input.addEventListener('focus', () => {
      if (input.value) input.select();
      openMenu('');
    });

    input.addEventListener('input', () => {
      acIndex = 0;
      if (!isOpen) openMenu(input.value);
      else renderMenu(input.value);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen) { openMenu(''); return; }
        if (currentMatches.length > 0) {
          acIndex = (acIndex + 1) % currentMatches.length;
          renderMenu(input.value);
          const menu = getGlobalPickerMenu();
          const act = menu.querySelector('.prod-picker-item.active');
          if (act) act.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isOpen && currentMatches.length > 0) {
          acIndex = (acIndex - 1 + currentMatches.length) % currentMatches.length;
          renderMenu(input.value);
          const menu = getGlobalPickerMenu();
          const act = menu.querySelector('.prod-picker-item.active');
          if (act) act.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        if (isOpen && currentMatches.length > 0) {
          e.preventDefault();
          pickOption(currentMatches[acIndex] || currentMatches[0]);
          if (document.body.contains(input)) {
            advanceToNextField(input, e.shiftKey);
          }
        }
      } else if (e.key === 'Escape') {
        if (isOpen) {
          e.preventDefault();
          e.stopPropagation();
          closeGlobalPickerMenu();
          syncInputFromSelect();
        }
      }
    });

    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement !== input) {
          closeGlobalPickerMenu();
          syncInputFromSelect();
        }
      }, 140);
    });

    toggleBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (isOpen) {
        closeGlobalPickerMenu();
        syncInputFromSelect();
      } else {
        input.focus();
        openMenu('');
      }
    });

    return { input, wrap, sync: syncInputFromSelect };
  }

  function autoEnhanceSelects(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    rootEl.querySelectorAll('select').forEach((sel) => {
      if (!shouldAutoAssistSelect(sel)) return;
      const inTable = Boolean(sel.closest('table'));
      enhanceSearchableSelect(sel, { compact: inTable });
    });
  }

  /* ===================== NAVIGATION ENTRE CHAMPS (ENTRÉE & TABULATION) ===================== */

  function getFocusableFields(scopeEl) {
    if (!scopeEl) return [];
    const selector = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';
    return Array.from(scopeEl.querySelectorAll(selector)).filter((el) => {
      if (el.tabIndex < 0) return false;
      if (el.offsetParent === null) return false;
      const st = global.getComputedStyle ? global.getComputedStyle(el) : null;
      if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
      return true;
    });
  }

  function advanceToNextField(currentEl, backwards = false) {
    if (!currentEl) return false;
    const scope = currentEl.closest('form') || currentEl.closest('.modal-body') || currentEl.closest('.card') || document.getElementById('main-content');
    const fields = getFocusableFields(scope);
    const idx = fields.indexOf(currentEl);
    if (idx === -1) return false;

    const targetIdx = backwards ? idx - 1 : idx + 1;
    if (targetIdx >= 0 && targetIdx < fields.length) {
      const next = fields[targetIdx];
      next.focus();
      if (next.tagName === 'INPUT' && typeof next.select === 'function' && ['text', 'number', 'tel', 'email'].includes(next.type)) {
        next.select();
      }
      return true;
    }

    // Sur le dernier champ d'un formulaire : focaliser le bouton de validation pour permettre un 2e Entrée sûr
    if (!backwards && scope && scope.tagName === 'FORM') {
      const formId = scope.id;
      const submitBtn = scope.querySelector('button[type="submit"]:not([disabled])') ||
        (formId ? document.querySelector(`button[type="submit"][form="${formId}"]:not([disabled])`) : null);
      if (submitBtn) {
        submitBtn.focus();
        return true;
      }
    }
    return false;
  }

  function handleEnterFieldNavigation(e) {
    const el = e.target;
    if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'SELECT')) return;
    if (el.tagName === 'INPUT' && ['submit', 'button', 'reset', 'file'].includes(el.type)) return;
    // Laisser les champs dédiés gérer Entrée eux-mêmes (PIN, suppression, recherche caisse, recherche tableau)
    if (el.id === 'pin-code-input' || el.id === 'dcfm-keyword' || el.id === 'pos-search' || el.id === 'prfm-add-price') return;
    if (el.closest('.search-box')) return;

    const moved = advanceToNextField(el, e.shiftKey);
    if (moved) {
      e.preventDefault();
    }
  }

  function bindLiveTableSearch(inputEl, container, onChange) {
    if (!inputEl) return;
    inputEl.addEventListener('input', (e) => {
      const val = e.target.value;
      if (typeof onChange === 'function') onChange(val);
      const q = val.trim().toLowerCase();
      const tbody = container.querySelector('tbody');
      if (!tbody) return;
      const rows = tbody.querySelectorAll('tr');
      let shown = 0;
      rows.forEach((tr) => {
        if (tr.classList.contains('live-search-empty')) return;
        const txt = (tr.textContent || '').toLowerCase();
        const ok = !q || txt.includes(q);
        tr.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      let emptyRow = tbody.querySelector('.live-search-empty');
      if (shown === 0 && rows.length > 0) {
        if (!emptyRow) {
          emptyRow = document.createElement('tr');
          emptyRow.className = 'live-search-empty';
          emptyRow.innerHTML = '<td colspan="12" class="text-center text-muted" style="padding:28px;">Aucun résultat pour cette recherche.</td>';
          tbody.appendChild(emptyRow);
        }
        emptyRow.style.display = '';
      } else if (emptyRow) {
        emptyRow.style.display = 'none';
      }
    });
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.App = {
    navigate,
    openSettingsTab,
    renderCurrentView,
    refreshChrome,
    openModal,
    closeModal,
    confirmAction,
    doubleConfirmDelete,
    lockAppSession,
    showPinLockScreen,
    bindLiveTableSearch,
    enhanceProductSelect,
    enhanceSearchableSelect,
    autoEnhanceSelects,
    closeGlobalPickerMenu,
    toast
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
