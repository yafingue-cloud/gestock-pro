/**
 * GeStock Pro — Moteur Métier & État Applicatif Réactif
 * Gère : Produits, Stock IAS 2 (CUMP/FIFO), Inventaire, Ventes Caisse/Crédit,
 * Comptes Clients, Règlements, Grand-Livre, Balance Âgée et Paramètres Généraux.
 */
(function (global) {
  'use strict';

  const subscribers = new Set();
  let state = null;

  function uid(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function formatDocNumber(prefix, num, padding = 4) {
    return String(prefix || '') + String(num).padStart(padding, '0');
  }

  function nextNumber(key) {
    const n = state.settings.numbering;
    const pad = n.padding || 4;
    if (key === 'invoice') {
      const code = formatDocNumber(n.invoicePrefix, n.nextInvoiceNumber, pad);
      n.nextInvoiceNumber += 1;
      return code;
    }
    if (key === 'ticket') {
      const code = formatDocNumber(n.ticketPrefix, n.nextTicketNumber, pad);
      n.nextTicketNumber += 1;
      return code;
    }
    if (key === 'payment') {
      const code = formatDocNumber(n.paymentPrefix, n.nextPaymentNumber, pad);
      n.nextPaymentNumber += 1;
      return code;
    }
    if (key === 'movement') {
      const code = formatDocNumber(n.movementPrefix, n.nextMovementNumber, pad);
      n.nextMovementNumber += 1;
      return code;
    }
    if (key === 'po') {
      const code = formatDocNumber(n.poPrefix || 'BCF-2026-', n.nextPoNumber || 1, pad);
      n.nextPoNumber = (n.nextPoNumber || 1) + 1;
      return code;
    }
    if (key === 'creditNote') {
      const code = formatDocNumber(n.creditNotePrefix || 'AVR-2026-', n.nextCreditNoteNumber || 1, pad);
      n.nextCreditNoteNumber = (n.nextCreditNoteNumber || 1) + 1;
      return code;
    }
    if (key === 'correction') {
      const code = formatDocNumber(n.correctionPrefix || 'COR-2026-', n.nextCorrectionNumber || 1, pad);
      n.nextCorrectionNumber = (n.nextCorrectionNumber || 1) + 1;
      return code;
    }
    if (key === 'cashDeposit') {
      const code = formatDocNumber(n.cashDepositPrefix || 'VRS-2026-', n.nextCashDepositNumber || 1, pad);
      n.nextCashDepositNumber = (n.nextCashDepositNumber || 1) + 1;
      return code;
    }
    if (key === 'supplierInvoice') {
      const code = formatDocNumber(n.supplierInvPrefix || 'FFR-2026-', n.nextSupplierInvNumber || 1, pad);
      n.nextSupplierInvNumber = (n.nextSupplierInvNumber || 1) + 1;
      return code;
    }
    if (key === 'supplierPayment') {
      const code = formatDocNumber(n.supplierPayPrefix || 'RGF-2026-', n.nextSupplierPayNumber || 1, pad);
      n.nextSupplierPayNumber = (n.nextSupplierPayNumber || 1) + 1;
      return code;
    }
    if (key === 'transfer') {
      const code = formatDocNumber(n.transferPrefix || 'TRF-2026-', n.nextTransferNumber || 1, pad);
      n.nextTransferNumber = (n.nextTransferNumber || 1) + 1;
      return code;
    }
    if (key === 'proforma') {
      const code = formatDocNumber(n.proformaPrefix || 'PRF-2026-', n.nextProformaNumber || 1, pad);
      n.nextProformaNumber = (n.nextProformaNumber || 1) + 1;
      return code;
    }
    if (key === 'expense') {
      const code = formatDocNumber(n.expensePrefix || 'DEP-2026-', n.nextExpenseNumber || 1, pad);
      n.nextExpenseNumber = (n.nextExpenseNumber || 1) + 1;
      return code;
    }
    return uid(key);
  }

  /**
   * Catalogue structuré et explicite des droits d'accès par catégorie
   * Couvre : Visibilité du menu, Ajout, Modification, Suppression & Actions métier
   */
  const PERMISSION_CATALOG = [
    {
      category: 'Pilotage & Tableau de bord',
      items: [
        { key: 'dashboard:view', label: 'Visibilité du menu Tableau de bord', type: 'view' },
        { key: 'dashboard:kpi', label: 'Consulter les chiffres d\'affaires et KPI financiers', type: 'view' }
      ]
    },
    {
      category: 'Caisse (POS) & Liste des Ventes',
      items: [
        { key: 'pos:view', label: 'Visibilité du menu Caisse (POS)', type: 'view' },
        { key: 'pos:create', label: 'Ajouter / Encaisser une nouvelle vente', type: 'create' },
        { key: 'pos:discount', label: 'Appliquer des remises en caisse', type: 'edit' },
        { key: 'pos:hold', label: 'Mettre une vente en attente à la caisse', type: 'create' },
        { key: 'pos:recall', label: 'Consulter, reprendre et gérer les ventes en attente', type: 'edit' },
        { key: 'sales:view', label: 'Visibilité du menu Liste des Ventes', type: 'view' },
        { key: 'sales:edit', label: 'Modifier une vente existante', type: 'edit' },
        { key: 'sales:delete', label: 'Supprimer une vente (double confirmation)', type: 'delete' },
        { key: 'proformas:view', label: 'Visibilité du menu Factures Proforma', type: 'view' },
        { key: 'proformas:create', label: 'Créer une facture proforma (comptant ou crédit)', type: 'create' },
        { key: 'proformas:edit', label: 'Modifier une facture proforma en cours', type: 'edit' },
        { key: 'proformas:convert', label: 'Transformer une proforma en vente définitive', type: 'create' },
        { key: 'proformas:delete', label: 'Supprimer une proforma (double confirmation)', type: 'delete' },
        { key: 'cash_deposits:view', label: 'Visibilité du menu Versements & Écarts de Caisse', type: 'view' },
        { key: 'cash_deposits:create', label: 'Enregistrer un versement d\'opérateur de caisse', type: 'create' },
        { key: 'cash_deposits:delete', label: 'Supprimer un versement de caisse', type: 'delete' }
      ]
    },
    {
      category: 'Produits & Fiches Produits',
      items: [
        { key: 'products:view', label: 'Visibilité du menu Produits & Fiches', type: 'view' },
        { key: 'products:create', label: 'Ajouter un nouveau produit', type: 'create' },
        { key: 'products:import', label: 'Importer des produits depuis un fichier Excel / CSV', type: 'create' },
        { key: 'products:edit', label: 'Modifier une fiche produit & affectation groupée', type: 'edit' },
        { key: 'products:merge', label: 'Fusionner plusieurs produits (opération sensible)', type: 'edit' },
        { key: 'products:dormant', label: 'Mettre un produit en veille (stock = 0) / Réactiver', type: 'edit' },
        { key: 'products:delete', label: 'Supprimer un produit (si aucune opération)', type: 'delete' }
      ]
    },
    {
      category: 'Gestion des Stocks, Inventaires, Transferts & Corrections',
      items: [
        { key: 'stock:view', label: 'Visibilité du menu Stocks & IAS 2', type: 'view' },
        { key: 'stock:create', label: 'Ajouter des entrées / sorties de stock manuelles', type: 'create' },
        { key: 'transfers:create', label: 'Effectuer des transferts de stock inter-sites', type: 'create' },
        { key: 'inventories:view', label: 'Visibilité du menu Inventaires (Général & Partiel)', type: 'view' },
        { key: 'inventories:create', label: 'Créer et valider un inventaire physique', type: 'edit' },
        { key: 'corrections:view', label: 'Visibilité du menu Corrections de Stock', type: 'view' },
        { key: 'corrections:create', label: 'Créer une correction de stock multi-produits', type: 'create' },
        { key: 'corrections:delete', label: 'Supprimer / contre-passer une correction de stock', type: 'delete' }
      ]
    },
    {
      category: 'Achats, Comptes Fournisseurs & Relances Échéances',
      items: [
        { key: 'purchases:view', label: 'Visibilité du menu Achats & Commandes BCF', type: 'view' },
        { key: 'purchases:create', label: 'Ajouter un fournisseur ou un bon de commande', type: 'create' },
        { key: 'purchases:receive', label: 'Modifier / Réceptionner une commande en stock', type: 'edit' },
        { key: 'purchases:delete', label: 'Annuler / Supprimer un bon de commande', type: 'delete' },
        { key: 'suppliers:view', label: 'Visibilité du menu Comptes Fournisseurs & Échéances', type: 'view' },
        { key: 'suppliers:create', label: 'Enregistrer une facture fournisseur', type: 'create' },
        { key: 'suppliers:payment', label: 'Enregistrer un règlement fournisseur', type: 'create' },
        { key: 'suppliers:remind', label: 'Effectuer une relance / modifier une échéance fournisseur', type: 'edit' },
        { key: 'suppliers:delete', label: 'Supprimer une facture fournisseur', type: 'delete' },
        { key: 'expenses:view', label: 'Visibilité du menu Dépenses & Charges', type: 'view' },
        { key: 'expenses:create', label: 'Enregistrer une dépense (achat ou frais généraux)', type: 'create' },
        { key: 'expenses:edit', label: 'Modifier une dépense enregistrée', type: 'edit' },
        { key: 'expenses:delete', label: 'Supprimer une dépense (double confirmation)', type: 'delete' }
      ]
    },
    {
      category: 'Comptes Clients, Crédit, WhatsApp & Avoirs',
      items: [
        { key: 'customers:view', label: 'Visibilité du menu Comptes Clients', type: 'view' },
        { key: 'customers:create', label: 'Ajouter un nouveau client', type: 'create' },
        { key: 'customers:edit', label: 'Modifier une fiche client & plafond de crédit', type: 'edit' },
        { key: 'customers:payment', label: 'Encaisser un règlement client', type: 'create' },
        { key: 'customers:whatsapp', label: 'Envoyer la situation de compte via WhatsApp', type: 'view' },
        { key: 'returns:view', label: 'Visibilité du menu Avoirs & Retours Clients', type: 'view' },
        { key: 'returns:create', label: 'Émettre un avoir / retour client', type: 'create' }
      ]
    },
    {
      category: 'États & Impressions A4',
      items: [
        { key: 'reports:view', label: 'Visibilité du menu États & Impressions A4', type: 'view' },
        { key: 'reports:stock', label: 'Imprimer les états de Gestion de Stock', type: 'view' },
        { key: 'reports:accounting', label: 'Imprimer les états Comptables & Financiers', type: 'view' },
        { key: 'reports:operators', label: 'Imprimer les états de Performance Opérateurs', type: 'view' }
      ]
    },
    {
      category: 'Système, Extensions & Administration',
      items: [
        { key: 'extensions:view', label: 'Visibilité du menu Extensions & SDK', type: 'view' },
        { key: 'extensions:edit', label: 'Activer / Configurer des extensions', type: 'edit' },
        { key: 'settings:view', label: 'Visibilité du menu Paramètres Généraux', type: 'view' },
        { key: 'settings:edit', label: 'Modifier les paramètres généraux de la société', type: 'edit' },
        { key: 'users:manage', label: 'Gérer les utilisateurs, rôles et droits d\'accès', type: 'edit' },
        { key: 'settings:delete', label: 'Réinitialiser / Supprimer les données & référentiels', type: 'delete' }
      ]
    }
  ];

  const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.flatMap(g => g.items.map(i => i.key));

  const ROLE_DEFINITIONS = {
    admin: {
      label: 'Administrateur',
      badge: 'badge-primary',
      description: 'Accès intégral à tous les menus, créations, modifications, suppressions et gestion des droits.',
      permissions: ALL_PERMISSION_KEYS.slice()
    },
    manager: {
      label: 'Gérant',
      badge: 'badge-purple',
      description: 'Gestion complète commerciale, stocks, achats, crédit client, avoirs, états A4 et paramètres (hors gestion admin).',
      permissions: ALL_PERMISSION_KEYS.filter(k => k !== 'users:manage' && k !== 'settings:delete' && k !== 'pos:hold' && k !== 'pos:recall')
    },
    cashier: {
      label: 'Caissier',
      badge: 'badge-success',
      description: 'Caisse POS, ventes comptant/crédit, consultation ventes/produits, encaissement règlements et relevés WhatsApp.',
      permissions: [
        'dashboard:view', 'pos:view', 'pos:create', 'sales:view',
        'proformas:view', 'proformas:create', 'proformas:edit', 'proformas:convert',
        'cash_deposits:view', 'expenses:view', 'expenses:create',
        'products:view', 'customers:view', 'customers:create', 'customers:payment', 'customers:whatsapp'
      ]
    },
    warehouse: {
      label: 'Magasinier',
      badge: 'badge-warning',
      description: 'Catalogue produits, gestion de stock IAS 2, corrections multi-produits, achats/réceptions et états stock A4.',
      permissions: [
        'dashboard:view', 'products:view', 'products:create', 'products:import', 'products:edit', 'products:dormant',
        'stock:view', 'stock:create', 'transfers:create',
        'inventories:view', 'inventories:create',
        'corrections:view', 'corrections:create',
        'purchases:view', 'purchases:create', 'purchases:receive',
        'reports:view', 'reports:stock', 'extensions:view'
      ]
    }
  };

  function getRolePermissions(roleKey) {
    const custom = state && state.settings && state.settings.rolePermissions && state.settings.rolePermissions[roleKey];
    if (Array.isArray(custom)) return custom;
    const def = ROLE_DEFINITIONS[roleKey];
    return def ? def.permissions.slice() : [];
  }

  function updateRolePermissions(roleKey, permsArray) {
    if (!ROLE_DEFINITIONS[roleKey]) throw new Error('Rôle inconnu.');
    state.settings.rolePermissions = state.settings.rolePermissions || {};
    // L'administrateur conserve toujours la gestion des utilisateurs et paramètres
    const clean = Array.from(new Set(permsArray));
    if (roleKey === 'admin') {
      ['users:manage', 'settings:view', 'settings:edit', 'dashboard:view'].forEach(k => {
        if (!clean.includes(k)) clean.push(k);
      });
    }
    state.settings.rolePermissions[roleKey] = clean;
    logAudit('ROLE_PERMS_UPDATED', `Mise à jour des droits d'accès du rôle ${ROLE_DEFINITIONS[roleKey].label} (${clean.length} droit(s) actif(s))`);
    notify('role_permissions:updated');
    return clean;
  }

  function getCurrentUser() {
    if (!state) init();
    const list = state.users || [];
    return list.find(u => u.id === state.currentUserId) || list[0] || { id: 'usr_admin', name: 'Administrateur', role: 'admin', login: 'admin' };
  }

  function hasPermission(perm) {
    const user = getCurrentUser();
    const perms = Array.isArray(user.customPermissions)
      ? user.customPermissions
      : getRolePermissions(user.role);

    if (perms.includes(perm)) return true;
    // Compatibilité raccourcis de route (ex: 'pos' -> 'pos:view', 'users' -> 'users:manage')
    if (!perm.includes(':')) {
      if (perm === 'users') return perms.includes('users:manage');
      return perms.includes(perm + ':view');
    }
    return false;
  }

  function logAudit(action, details) {
    if (!state) return;
    const u = getCurrentUser();
    state.auditLogs = state.auditLogs || [];
    state.auditLogs.unshift({
      id: uid('aud'),
      timestamp: new Date().toISOString(),
      user: u.name,
      role: u.role,
      action,
      details
    });
    if (state.auditLogs.length > 300) state.auditLogs.pop();
  }

  const LOCAL_USER_KEY = 'gestock_local_user_id_v1';

  function getLocalUserId() {
    try { return global.localStorage.getItem(LOCAL_USER_KEY) || ''; } catch { return ''; }
  }

  function setLocalUserId(id) {
    try { if (id) global.localStorage.setItem(LOCAL_USER_KEY, id); } catch { /* ignore */ }
  }

  function normalizeState(target) {
    const def = global.Gestock.Defaults.createDefaultSettings();
    const demo = global.Gestock.Defaults.createDemoState();
    target.settings.company = Object.assign({}, def.company, target.settings.company || {});
    target.settings.extensions = Object.assign({}, def.extensions, target.settings.extensions || {});
    target.settings.numbering = Object.assign({}, def.numbering, target.settings.numbering || {});
    target.inventories = target.inventories || [];
    if (!Array.isArray(target.suppliers)) target.suppliers = demo.suppliers;
    if (!Array.isArray(target.purchaseOrders)) target.purchaseOrders = demo.purchaseOrders;
    if (!Array.isArray(target.creditNotes)) target.creditNotes = demo.creditNotes;
    if (!Array.isArray(target.stockCorrections)) target.stockCorrections = demo.stockCorrections;
    if (!Array.isArray(target.cashDeposits)) target.cashDeposits = demo.cashDeposits;
    if (!Array.isArray(target.supplierInvoices)) target.supplierInvoices = demo.supplierInvoices;
    if (!Array.isArray(target.supplierPayments)) target.supplierPayments = demo.supplierPayments;
    if (!Array.isArray(target.supplierReminders)) target.supplierReminders = demo.supplierReminders;
    if (!Array.isArray(target.stockTransfers)) target.stockTransfers = demo.stockTransfers;
    if (!Array.isArray(target.proformas)) target.proformas = demo.proformas || [];
    if (!Array.isArray(target.expenses)) target.expenses = demo.expenses || [];
    if (!Array.isArray(target.heldSales)) target.heldSales = [];
    if (target.settings.rolePermissions && Array.isArray(target.settings.rolePermissions.admin)) {
      ['pos:hold', 'pos:recall'].forEach(k => {
        if (!target.settings.rolePermissions.admin.includes(k)) target.settings.rolePermissions.admin.push(k);
      });
    }
    target.settings.referentials = Object.assign({}, def.referentials, target.settings.referentials || {});
    if (!Array.isArray(target.settings.referentials.locations)) target.settings.referentials.locations = def.referentials.locations;
    if (!Array.isArray(target.settings.referentials.families)) target.settings.referentials.families = def.referentials.families;
    let hasSaleSite = false;
    target.settings.referentials.warehouses = (target.settings.referentials.warehouses || []).map((w, idx) => {
      let t = w.type || (idx === 0 ? 'sale' : 'storage');
      if (t === 'sale') {
        if (hasSaleSite) t = 'storage';
        else hasSaleSite = true;
      }
      return { ...w, type: t };
    });
    if (!hasSaleSite && target.settings.referentials.warehouses.length > 0) {
      target.settings.referentials.warehouses[0].type = 'sale';
    }
    if (!Array.isArray(target.users) || target.users.length === 0) {
      target.users = global.Gestock.Defaults.createDefaultUsers();
      target.currentUserId = 'usr_admin';
    }
    if (!Array.isArray(target.auditLogs)) target.auditLogs = demo.auditLogs;
    if ((target.version || 1) < 5) {
      Object.keys(def.extensions).forEach((k) => {
        target.settings.extensions[k] = Object.assign({}, def.extensions[k], target.settings.extensions[k] || {}, { enabled: true });
      });
      const defUsers = target.users || [];
      target.invoices.forEach((inv, idx) => {
        if (!inv.user) inv.user = (defUsers[idx % defUsers.length] || { name: 'Moussa Coulibaly' }).name;
      });
      target.payments.forEach((pay, idx) => {
        if (!pay.user) pay.user = (defUsers[idx % defUsers.length] || { name: 'Ibrahima Koné' }).name;
      });
      if (target.settings.rolePermissions) {
        ['admin', 'manager'].forEach(rk => {
          if (Array.isArray(target.settings.rolePermissions[rk])) {
            ['products:import', 'products:merge', 'products:dormant', 'inventories:view', 'inventories:create', 'transfers:create'].forEach(p => {
              if (!target.settings.rolePermissions[rk].includes(p)) target.settings.rolePermissions[rk].push(p);
            });
          }
        });
      }
      target.version = 5;
    }
    if ((target.version || 1) < 6) {
      if (target.settings.rolePermissions) {
        ['admin', 'manager', 'cashier'].forEach(rk => {
          if (Array.isArray(target.settings.rolePermissions[rk])) {
            const toAdd = rk === 'cashier'
              ? ['proformas:view', 'proformas:create', 'proformas:edit', 'proformas:convert']
              : ['proformas:view', 'proformas:create', 'proformas:edit', 'proformas:convert', 'proformas:delete'];
            toAdd.forEach(p => {
              if (!target.settings.rolePermissions[rk].includes(p)) target.settings.rolePermissions[rk].push(p);
            });
          }
        });
      }
      target.version = 6;
    }
    if ((target.version || 1) < 7) {
      if (target.settings.rolePermissions) {
        ['admin', 'manager', 'cashier'].forEach(rk => {
          if (Array.isArray(target.settings.rolePermissions[rk])) {
            const toAdd = rk === 'cashier'
              ? ['expenses:view', 'expenses:create']
              : ['expenses:view', 'expenses:create', 'expenses:edit', 'expenses:delete'];
            toAdd.forEach(p => {
              if (!target.settings.rolePermissions[rk].includes(p)) target.settings.rolePermissions[rk].push(p);
            });
          }
        });
      }
      target.version = 7;
    }
    // Conserver la session opérateur propre à ce poste en mode multi-postes
    const localUid = getLocalUserId();
    if (localUid && target.users.some(u => u.id === localUid && u.active !== false)) {
      target.currentUserId = localUid;
    }
    return target;
  }

  function notify(reason) {
    global.Gestock.Storage.save(state);
    if (reason !== 'state:remote_sync' && global.Gestock.Sync && typeof global.Gestock.Sync.schedulePush === 'function') {
      const u = getCurrentUser();
      global.Gestock.Sync.schedulePush(state, u ? u.name : '');
    }
    subscribers.forEach((fn) => {
      try { fn(state, reason); } catch (e) { console.error('[Store subscriber]', e); }
    });
  }

  function applyRemoteState(remoteState, opts = {}) {
    if (!remoteState || !remoteState.settings || !Array.isArray(remoteState.products)) return false;
    const prevUserId = (state && state.currentUserId) || getLocalUserId();
    state = normalizeState(remoteState);
    if (prevUserId && state.users.some(u => u.id === prevUserId && u.active !== false)) {
      state.currentUserId = prevUserId;
    }
    global.Gestock.Storage.save(state);
    subscribers.forEach((fn) => {
      try { fn(state, 'state:remote_sync', opts); } catch (e) { console.error('[Store subscriber]', e); }
    });
    return true;
  }

  function init() {
    const saved = global.Gestock.Storage.load();
    if (saved && saved.settings && Array.isArray(saved.products)) {
      state = normalizeState(saved);
      global.Gestock.Storage.save(state);
    } else {
      state = global.Gestock.Defaults.createDemoState();
      global.Gestock.Storage.save(state);
    }
    return state;
  }

  function getState() {
    if (!state) init();
    return state;
  }

  function subscribe(fn) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  }

  /* ===================== PRODUITS (ACTIFS, VEILLE, FUSION, IMPORT, PROTECTION SUPPR) ===================== */

  function getActiveProducts() {
    return (state.products || []).filter(p => !p.dormant);
  }

  function getDormantProducts() {
    return (state.products || []).filter(p => Boolean(p.dormant));
  }

  function getSaleWarehouse() {
    const whs = (state.settings.referentials && state.settings.referentials.warehouses) || [];
    return whs.find(w => w.type === 'sale') || whs[0] || { id: 'wh_main', code: 'ENT-01', name: 'Magasin Principal', type: 'sale' };
  }

  function hasProductOperations(productId) {
    const mvtCount = (state.stockMovements || []).filter(m => m.productId === productId).length;
    const invCount = (state.invoices || []).filter(i => (i.items || []).some(it => it.productId === productId)).length;
    const poCount = (state.purchaseOrders || []).filter(p => (p.items || []).some(it => it.productId === productId)).length;
    const cnCount = (state.creditNotes || []).filter(c => (c.items || []).some(it => it.productId === productId)).length;
    const corCount = (state.stockCorrections || []).filter(c => (c.lines || []).some(l => l.productId === productId)).length;
    const trfCount = (state.stockTransfers || []).filter(t => (t.lines || []).some(l => l.productId === productId)).length;
    const invtCount = (state.inventories || []).filter(v => (v.lines || []).some(l => l.productId === productId)).length;
    const total = mvtCount + invCount + poCount + cnCount + corCount + trfCount + invtCount;
    return {
      hasOps: total > 0,
      total,
      summary: [
        invCount ? `${invCount} vente(s)` : '',
        mvtCount ? `${mvtCount} mouvement(s)` : '',
        poCount ? `${poCount} commande(s)` : '',
        corCount ? `${corCount} correction(s)` : '',
        trfCount ? `${trfCount} transfert(s)` : '',
        cnCount ? `${cnCount} avoir(s)` : '',
        invtCount ? `${invtCount} inventaire(s)` : ''
      ].filter(Boolean).join(', ')
    };
  }

  function saveProduct(data) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    const isEdit = Boolean(data.id);
    const existing = isEdit ? state.products.find(p => p.id === data.id) : null;

    const purchasePriceHT = Math.max(0, Number(data.purchasePriceHT || 0));
    const vatRate = Number(data.vatRate != null ? data.vatRate : state.settings.finance.defaultVatRate);
    const salePriceHT = Math.max(0, Number(data.salePriceHT || 0));
    const salePriceTTC = data.salePriceTTC != null
      ? V.roundMoney(data.salePriceTTC, dec)
      : V.ttcFromHt(salePriceHT, vatRate, dec);

    if (existing) {
      Object.assign(existing, {
        sku: (data.sku || existing.sku).trim(),
        barcode: (data.barcode || existing.barcode || F.generateEAN13()).trim(),
        name: (data.name || existing.name).trim(),
        category: data.category || existing.category,
        family: (data.family != null ? data.family : (existing.family || '')).trim(),
        brand: (data.brand || '').trim(),
        unit: data.unit || existing.unit || 'PCE',
        description: (data.description || '').trim(),
        purchasePriceHT,
        salePriceHT,
        vatRate,
        salePriceTTC,
        wholesalePriceHT: Math.max(0, Number(data.wholesalePriceHT || 0)),
        minStock: Math.max(0, Number(data.minStock || 0)),
        maxStock: Math.max(0, Number(data.maxStock || 0)),
        location: (data.location || '').trim(),
        supplier: (data.supplier || '').trim(),
        supplierRef: (data.supplierRef || '').trim(),
        weightKg: Number(data.weightKg || 0),
        dimensions: (data.dimensions || '').trim(),
        active: existing.dormant ? false : (data.active !== false)
      });
      global.Gestock.EventBus.emit('product:updated', { product: existing });
      notify('product:updated');
      return existing;
    }

    const initialQty = Math.max(0, Number(data.stockQty || 0));
    const whId = data.warehouseId || getSaleWarehouse().id;
    const warehouseStock = {};
    state.settings.referentials.warehouses.forEach(w => { warehouseStock[w.id] = 0; });
    warehouseStock[whId] = initialQty;

    const product = {
      id: uid('prod'),
      sku: (data.sku || ('PRD-' + String(state.products.length + 1).padStart(4, '0'))).trim(),
      barcode: (data.barcode || F.generateEAN13()).trim(),
      name: (data.name || 'Nouveau produit').trim(),
      category: data.category || state.settings.referentials.categories[0] || 'Général',
      family: (data.family || '').trim(),
      brand: (data.brand || '').trim(),
      unit: data.unit || 'PCE',
      description: (data.description || '').trim(),
      purchasePriceHT,
      cump: purchasePriceHT,
      salePriceHT,
      vatRate,
      salePriceTTC,
      wholesalePriceHT: Math.max(0, Number(data.wholesalePriceHT || 0)),
      stockQty: initialQty,
      minStock: Math.max(0, Number(data.minStock || 5)),
      maxStock: Math.max(0, Number(data.maxStock || 100)),
      warehouseStock,
      location: (data.location || '').trim(),
      supplier: (data.supplier || '').trim(),
      supplierRef: (data.supplierRef || '').trim(),
      weightKg: Number(data.weightKg || 0),
      dimensions: (data.dimensions || '').trim(),
      active: data.active !== false,
      dormant: false,
      dormantDate: '',
      dormantAt: '',
      dormantBy: '',
      dormantReason: '',
      fifoLayers: initialQty > 0 ? [{
        id: uid('lay'),
        date: F.todayISO(),
        qty: initialQty,
        unitCostHT: purchasePriceHT,
        ref: 'STOCK-INIT',
        lotNumber: data.lotNumber || ''
      }] : [],
      lots: (initialQty > 0 && (data.lotNumber || data.expiryDate)) ? [{
        lotNumber: data.lotNumber || ('LOT-' + F.todayISO().replace(/-/g, '')),
        qty: initialQty,
        mfgDate: F.todayISO(),
        expiryDate: data.expiryDate || '',
        warehouseId: whId
      }] : [],
      createdAt: F.todayISO()
    };

    state.products.unshift(product);

    if (initialQty > 0) {
      state.stockMovements.unshift({
        id: uid('mvt'),
        number: nextNumber('movement'),
        date: F.todayISO(),
        type: 'IN',
        reason: 'Stock initial',
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        qty: initialQty,
        unitCostHT: purchasePriceHT,
        totalCostHT: Math.round(initialQty * purchasePriceHT),
        stockBefore: 0,
        stockAfter: initialQty,
        warehouseId: whId,
        refDoc: 'INIT',
        lotNumber: data.lotNumber || '',
        user: getCurrentUser().name
      });
    }

    global.Gestock.EventBus.emit('product:created', { product });
    notify('product:created');
    return product;
  }

  function deleteProduct(productId) {
    const idx = state.products.findIndex(p => p.id === productId);
    if (idx === -1) return false;
    const ops = hasProductOperations(productId);
    if (ops.hasOps) {
      throw new Error(`Suppression interdite : ce produit possède déjà des opérations (${ops.summary}). Lorsque son stock sera à 0, vous pourrez le mettre en veille.`);
    }
    const removed = state.products.splice(idx, 1)[0];
    logAudit('PRODUCT_DELETED', `Suppression produit vierge ${removed.name} (${removed.sku})`);
    global.Gestock.EventBus.emit('product:deleted', { product: removed });
    notify('product:deleted');
    return true;
  }

  function setProductDormant(productId, reason = '') {
    const F = global.Gestock.Format;
    const p = state.products.find(x => x.id === productId);
    if (!p) throw new Error('Produit introuvable.');
    if (Number(p.stockQty || 0) !== 0) {
      throw new Error(`Mise en veille impossible : le stock actuel de "${p.name}" est de ${p.stockQty} ${p.unit}. Le stock doit être exactement égal à 0.`);
    }
    p.dormant = true;
    p.active = false;
    p.dormantDate = F.todayISO();
    p.dormantAt = new Date().toISOString();
    p.dormantBy = getCurrentUser().name;
    p.dormantReason = (reason || 'Produit mis en veille').trim();
    logAudit('PRODUCT_DORMANT', `Mise en veille produit ${p.name} (${p.sku}) — Stock = 0 · Motif : ${p.dormantReason}`);
    global.Gestock.EventBus.emit('product:dormant', { product: p });
    notify('product:dormant');
    return p;
  }

  function reactivateProduct(productId) {
    const p = state.products.find(x => x.id === productId);
    if (!p) throw new Error('Produit introuvable.');
    p.dormant = false;
    p.active = true;
    logAudit('PRODUCT_REACTIVATED', `Réactivation du produit en veille ${p.name} (${p.sku})`);
    notify('product:reactivated');
    return p;
  }

  function bulkAssignProducts(productIds, { category, family, location }) {
    let count = 0;
    const changes = [];
    if (category) changes.push(`Catégorie → ${category}`);
    if (family) changes.push(`Famille → ${family}`);
    if (location) changes.push(`Emplacement → ${location}`);
    if (changes.length === 0) throw new Error('Sélectionnez au moins un attribut (Catégorie, Famille ou Emplacement) à affecter.');

    productIds.forEach(id => {
      const p = state.products.find(x => x.id === id);
      if (!p) return;
      if (category) p.category = category;
      if (family) p.family = family;
      if (location) p.location = location;
      count += 1;
    });

    logAudit('BULK_PRODUCT_ASSIGN', `Affectation groupée sur ${count} produit(s) : ${changes.join(' · ')}`);
    notify('products:bulk_assigned');
    return count;
  }

  /**
   * FUSION DE PRODUITS (Opération Sensible tracée intégralement dans le journal d'audit)
   */
  function mergeProducts(targetId, sourceIds, reason = '') {
    const target = state.products.find(p => p.id === targetId);
    if (!target) throw new Error('Produit cible introuvable.');
    const sources = sourceIds
      .filter(id => id !== targetId)
      .map(id => state.products.find(p => p.id === id))
      .filter(Boolean);
    if (sources.length === 0) throw new Error('Sélectionnez au moins 2 produits à fusionner.');

    const opUser = getCurrentUser();
    let totalMergedQty = 0;
    let totalVal = Number(target.stockQty || 0) * Number(target.cump || target.purchasePriceHT || 0);
    let newQty = Number(target.stockQty || 0);
    const mergedLabels = [];

    target.warehouseStock = target.warehouseStock || {};
    target.fifoLayers = target.fifoLayers || [];
    target.lots = target.lots || [];

    sources.forEach((src) => {
      const sq = Math.max(0, Number(src.stockQty || 0));
      totalMergedQty += sq;
      totalVal += sq * Number(src.cump || src.purchasePriceHT || 0);
      newQty += sq;
      mergedLabels.push(`${src.name} (${src.sku}, stock: ${sq})`);

      // Fusion stocks par entrepôt
      Object.entries(src.warehouseStock || {}).forEach(([whId, q]) => {
        target.warehouseStock[whId] = Number(target.warehouseStock[whId] || 0) + Number(q || 0);
      });
      // Fusion couches FIFO et lots
      (src.fifoLayers || []).forEach(l => target.fifoLayers.push({ ...l }));
      (src.lots || []).forEach(l => target.lots.push({ ...l }));

      // Réaffecter tout l'historique vers le produit cible
      (state.stockMovements || []).forEach(m => {
        if (m.productId === src.id) {
          m.productId = target.id;
          m.productName = target.name;
          m.sku = target.sku;
          m.reason = `${m.reason} [Fusionné depuis ${src.sku}]`;
        }
      });
      (state.invoices || []).forEach(inv => (inv.items || []).forEach(it => {
        if (it.productId === src.id) { it.productId = target.id; }
      }));
      (state.purchaseOrders || []).forEach(po => (po.items || []).forEach(it => {
        if (it.productId === src.id) { it.productId = target.id; }
      }));
      (state.creditNotes || []).forEach(cn => (cn.items || []).forEach(it => {
        if (it.productId === src.id) { it.productId = target.id; }
      }));
      (state.stockCorrections || []).forEach(cor => (cor.lines || []).forEach(l => {
        if (l.productId === src.id) { l.productId = target.id; }
      }));
      (state.stockTransfers || []).forEach(trf => (trf.lines || []).forEach(l => {
        if (l.productId === src.id) { l.productId = target.id; }
      }));
      (state.inventories || []).forEach(invt => (invt.lines || []).forEach(l => {
        if (l.productId === src.id) { l.productId = target.id; }
      }));
    });

    target.stockQty = newQty;
    if (newQty > 0) {
      target.cump = Math.round((totalVal / newQty) * 100) / 100;
    }

    // Supprimer les doublons fusionnés
    const sourceSet = new Set(sources.map(s => s.id));
    state.products = state.products.filter(p => !sourceSet.has(p.id));

    // Journalisation explicite en OPÉRATION SENSIBLE
    state.auditLogs = state.auditLogs || [];
    state.auditLogs.unshift({
      id: uid('aud'),
      timestamp: new Date().toISOString(),
      user: opUser.name,
      role: opUser.role,
      sensitive: true,
      action: 'OPÉRATION SENSIBLE — FUSION PRODUITS',
      details: `Fusion de ${sources.length} produit(s) [${mergedLabels.join(' ; ')}] vers "${target.name}" (${target.sku}). Nouveau stock : ${target.stockQty} ${target.unit}.${reason ? ' Motif : ' + reason : ''}`
    });

    global.Gestock.EventBus.emit('products:merged', { target, sources, reason });
    notify('products:merged');
    return target;
  }

  function importProductsBatch(records, { updateExisting = false } = {}) {
    let created = 0;
    let updated = 0;
    let skipped = 0;

    // Auto-ajouter les nouvelles catégories / familles / emplacements rencontrés dans l'Excel
    const ref = state.settings.referentials;
    records.forEach(r => {
      if (r.category && !ref.categories.includes(r.category)) ref.categories.push(r.category);
      if (r.family && !ref.families.includes(r.family)) ref.families.push(r.family);
      if (r.location && !ref.locations.includes(r.location)) ref.locations.push(r.location);

      const existing = r.sku
        ? state.products.find(p => p.sku.toLowerCase() === r.sku.toLowerCase())
        : null;

      if (existing) {
        if (updateExisting) {
          saveProduct({ ...existing, ...r, id: existing.id });
          updated += 1;
        } else {
          skipped += 1;
        }
      } else {
        saveProduct(r);
        created += 1;
      }
    });

    logAudit('PRODUCTS_IMPORTED', `Import Excel/CSV : ${created} créé(s), ${updated} mis à jour, ${skipped} ignoré(s)`);
    notify('products:imported');
    return { created, updated, skipped };
  }

  /* ===================== SITES (1 SEUL SITE DE VENTE) & TRANSFERTS INTER-SITES ===================== */

  function saveWarehouse({ id, code, name, location, type }) {
    const whs = state.settings.referentials.warehouses || [];
    const desiredType = type === 'sale' ? 'sale' : 'storage';
    const existingSale = whs.find(w => w.type === 'sale' && w.id !== id);

    if (desiredType === 'sale' && existingSale) {
      throw new Error(`Un seul Site de Vente est autorisé. "${existingSale.name}" (${existingSale.code}) est déjà défini comme Site de Vente. Passez-le d'abord en Site de Stockage ou créez ce nouveau site en Site de Stockage.`);
    }

    if (id) {
      const target = whs.find(w => w.id === id);
      if (!target) throw new Error('Site introuvable.');
      if (target.type === 'sale' && desiredType !== 'sale' && !existingSale) {
        throw new Error('Vous devez conserver un Site de Vente actif. Définissez d\'abord un autre site comme Site de Vente ou gardez celui-ci en Site de Vente.');
      }
      Object.assign(target, {
        code: (code || target.code).trim().toUpperCase(),
        name: (name || target.name).trim(),
        location: (location || '').trim(),
        type: desiredType
      });
    } else {
      const newWh = {
        id: 'wh_' + Date.now(),
        code: (code || ('ENT-' + String(whs.length + 1).padStart(2, '0'))).trim().toUpperCase(),
        name: (name || 'Nouveau site').trim(),
        location: (location || '').trim(),
        type: desiredType,
        isDefault: desiredType === 'sale'
      };
      whs.push(newWh);
    }

    const saleSite = whs.find(w => w.type === 'sale');
    if (saleSite) state.settings.pos.defaultWarehouseId = saleSite.id;
    logAudit('SITE_SAVED', `Configuration site "${name}" (${desiredType === 'sale' ? 'Site de Vente' : 'Site de Stockage'})`);
    notify('settings:updated');
    return whs;
  }

  function setSaleWarehouse(warehouseId) {
    const whs = state.settings.referentials.warehouses || [];
    const target = whs.find(w => w.id === warehouseId);
    if (!target) throw new Error('Site introuvable.');
    whs.forEach(w => {
      w.type = w.id === warehouseId ? 'sale' : 'storage';
      w.isDefault = w.id === warehouseId;
    });
    state.settings.pos.defaultWarehouseId = warehouseId;
    logAudit('SALE_SITE_CHANGED', `Site de Vente unique défini sur "${target.name}" (${target.code})`);
    notify('settings:updated');
    return target;
  }

  function createStockTransfer({ fromWarehouseId, toWarehouseId, lines, reason, date }) {
    const F = global.Gestock.Format;
    const whs = state.settings.referentials.warehouses || [];
    if (whs.length < 2) throw new Error('Il faut au moins 2 sites créés pour effectuer un transfert de stock.');
    if (fromWarehouseId === toWarehouseId) throw new Error('Le site source et le site destination doivent être différents.');
    if (!Array.isArray(lines) || lines.length === 0) throw new Error('Ajoutez au moins un produit à transférer.');

    const whFrom = whs.find(w => w.id === fromWarehouseId);
    const whTo = whs.find(w => w.id === toWarehouseId);
    if (!whFrom || !whTo) throw new Error('Site source ou destination introuvable.');

    // Validation atomique préalable
    const prepared = lines.map(l => {
      const p = state.products.find(x => x.id === l.productId && !x.dormant);
      if (!p) throw new Error('Produit introuvable ou en veille.');
      const q = Math.abs(Number(l.qty || 0));
      if (q <= 0) throw new Error(`Quantité invalide pour ${p.name}.`);
      p.warehouseStock = p.warehouseStock || {};
      const avail = Number(p.warehouseStock[fromWarehouseId] || 0);
      if (avail < q) {
        throw new Error(`Stock insuffisant sur ${whFrom.name} pour "${p.name}" (disponible : ${avail}, demandé : ${q}).`);
      }
      return { product: p, qty: q };
    });

    const trfNumber = nextNumber('transfer');
    const opUser = getCurrentUser().name;
    const trfDate = date || F.todayISO();
    const trfTimestamp = new Date().toISOString();
    let totalQty = 0;
    let totalValueHT = 0;
    const savedLines = [];

    prepared.forEach(({ product, qty }) => {
      product.warehouseStock[fromWarehouseId] = Number(product.warehouseStock[fromWarehouseId] || 0) - qty;
      product.warehouseStock[toWarehouseId] = Number(product.warehouseStock[toWarehouseId] || 0) + qty;
      const val = Math.round(qty * Number(product.cump || product.purchasePriceHT || 0));
      totalQty += qty;
      totalValueHT += val;

      savedLines.push({
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        qty,
        unitCostHT: product.cump,
        totalValueHT: val
      });

      state.stockMovements.unshift({
        id: uid('mvt'),
        number: nextNumber('movement'),
        date: trfDate,
        timestamp: trfTimestamp,
        type: 'TRANSFER',
        reason: `Transfert ${whFrom.name} → ${whTo.name}${reason ? ' (' + reason + ')' : ''}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        qty,
        unitCostHT: product.cump,
        totalCostHT: val,
        stockBefore: product.stockQty,
        stockAfter: product.stockQty,
        warehouseId: toWarehouseId,
        fromWarehouseId,
        toWarehouseId,
        refDoc: trfNumber,
        lotNumber: '',
        user: opUser
      });
    });

    const transfer = {
      id: uid('trf'),
      number: trfNumber,
      date: trfDate,
      timestamp: trfTimestamp,
      fromWarehouseId,
      fromWarehouseName: whFrom.name,
      toWarehouseId,
      toWarehouseName: whTo.name,
      reason: (reason || 'Transfert inter-sites').trim(),
      user: opUser,
      lines: savedLines,
      totalQty,
      totalValueHT
    };

    state.stockTransfers = state.stockTransfers || [];
    state.stockTransfers.unshift(transfer);
    logAudit('STOCK_TRANSFER', `Transfert ${trfNumber} : ${whFrom.name} → ${whTo.name} (${savedLines.length} produit(s), ${totalQty} unités)`);
    global.Gestock.EventBus.emit('stock:transferred', { transfer });
    notify('stock:transferred');
    return transfer;
  }

  /* ===================== STOCK & MOUVEMENTS (IAS 2) ===================== */

  function deductWarehouseStock(product, primaryWhId, qtyOut) {
    product.warehouseStock = product.warehouseStock || {};
    let remaining = Math.max(0, Number(qtyOut || 0));
    const takePrimary = Math.min(Number(product.warehouseStock[primaryWhId] || 0), remaining);
    product.warehouseStock[primaryWhId] = Math.max(0, Number(product.warehouseStock[primaryWhId] || 0) - takePrimary);
    remaining -= takePrimary;
    if (remaining > 0) {
      Object.keys(product.warehouseStock).forEach((k) => {
        if (remaining <= 0 || k === primaryWhId) return;
        const take = Math.min(Number(product.warehouseStock[k] || 0), remaining);
        product.warehouseStock[k] = Math.max(0, Number(product.warehouseStock[k] || 0) - take);
        remaining -= take;
      });
    }
  }

  function recordStockMovement({ productId, type, qty, unitCostHT, reason, refDoc, warehouseId, lotNumber, expiryDate, date, user }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const product = state.products.find(p => p.id === productId);
    if (!product) throw new Error('Produit introuvable.');

    const q = Math.abs(Number(qty || 0));
    if (q <= 0) throw new Error('La quantité doit être supérieure à 0.');

    const whId = warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';
    product.warehouseStock = product.warehouseStock || {};
    const stockBefore = Number(product.stockQty || 0);
    const method = state.settings.finance.valuationMethod || 'CUMP';

    let signedQty = q;
    let appliedUnitCost = Number(unitCostHT != null ? unitCostHT : product.cump || product.purchasePriceHT || 0);
    let totalCostHT = 0;

    if (type === 'IN') {
      const res = V.applyInboundValuation(product, q, appliedUnitCost, { date: date || F.todayISO(), ref: refDoc, lotNumber });
      product.stockQty = res.newQty;
      product.cump = res.newCump;
      product.purchasePriceHT = appliedUnitCost;
      product.fifoLayers = res.fifoLayers;
      product.warehouseStock[whId] = Number(product.warehouseStock[whId] || 0) + q;
      totalCostHT = Math.round(res.entryValue);

      if (lotNumber || expiryDate) {
        product.lots = product.lots || [];
        const lotKey = lotNumber || ('LOT-' + F.todayISO().replace(/-/g, ''));
        const existingLot = product.lots.find(l => l.lotNumber === lotKey && l.warehouseId === whId);
        if (existingLot) {
          existingLot.qty += q;
          if (expiryDate) existingLot.expiryDate = expiryDate;
        } else {
          product.lots.push({
            lotNumber: lotKey,
            qty: q,
            mfgDate: date || F.todayISO(),
            expiryDate: expiryDate || '',
            warehouseId: whId
          });
        }
      }
    } else if (type === 'OUT') {
      if (!state.settings.pos.allowNegativeStock && stockBefore < q) {
        throw new Error(`Stock insuffisant pour ${product.name} (disponible : ${stockBefore}).`);
      }
      signedQty = -q;
      const res = V.applyOutboundValuation(product, q, method);
      product.stockQty = res.newQty;
      product.fifoLayers = res.fifoLayers;
      deductWarehouseStock(product, whId, q);
      appliedUnitCost = res.unitCostApplied;
      totalCostHT = Math.round(res.totalCost);

      // Consommation FEFO des lots (plus proche péremption d'abord)
      if (Array.isArray(product.lots) && product.lots.length > 0) {
        product.lots.sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
        let rem = q;
        for (const lot of product.lots) {
          if (rem <= 0) break;
          const take = Math.min(lot.qty, rem);
          lot.qty -= take;
          rem -= take;
        }
        product.lots = product.lots.filter(l => l.qty > 0);
      }
    } else if (type === 'ADJUST') {
      // qty peut être positif ou négatif (ici passé via signed)
      const delta = Number(qty);
      signedQty = delta;
      if (delta > 0) {
        const res = V.applyInboundValuation(product, delta, appliedUnitCost, { date: date || F.todayISO(), ref: refDoc || 'INV' });
        product.stockQty = res.newQty;
        product.cump = res.newCump;
        product.fifoLayers = res.fifoLayers;
        product.warehouseStock[whId] = Number(product.warehouseStock[whId] || 0) + delta;
        totalCostHT = Math.round(res.entryValue);
      } else {
        const absQ = Math.abs(delta);
        const res = V.applyOutboundValuation(product, absQ, method);
        product.stockQty = res.newQty;
        product.fifoLayers = res.fifoLayers;
        deductWarehouseStock(product, whId, absQ);
        appliedUnitCost = res.unitCostApplied;
        totalCostHT = Math.round(res.totalCost);
      }
    }

    const movement = {
      id: uid('mvt'),
      number: nextNumber('movement'),
      date: date || F.todayISO(),
      type,
      reason: reason || (type === 'IN' ? 'Entrée en stock' : type === 'OUT' ? 'Sortie de stock' : 'Ajustement inventaire'),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      qty: signedQty,
      unitCostHT: appliedUnitCost,
      totalCostHT,
      stockBefore,
      stockAfter: product.stockQty,
      warehouseId: whId,
      refDoc: refDoc || '',
      lotNumber: lotNumber || '',
      user: user || 'Admin'
    };

    state.stockMovements.unshift(movement);
    global.Gestock.EventBus.emit('stock:moved', { movement, product });
    notify('stock:moved');
    return movement;
  }

  function transferStock({ productId, fromWarehouseId, toWarehouseId, qty, notes }) {
    const F = global.Gestock.Format;
    const product = state.products.find(p => p.id === productId);
    if (!product) throw new Error('Produit introuvable.');
    if (fromWarehouseId === toWarehouseId) throw new Error('Les entrepôts source et destination doivent être différents.');

    const q = Number(qty || 0);
    if (q <= 0) throw new Error('Quantité invalide.');

    product.warehouseStock = product.warehouseStock || {};
    const avail = Number(product.warehouseStock[fromWarehouseId] || 0);
    if (avail < q) {
      throw new Error(`Stock insuffisant dans l'entrepôt source (disponible : ${avail}).`);
    }

    product.warehouseStock[fromWarehouseId] = avail - q;
    product.warehouseStock[toWarehouseId] = Number(product.warehouseStock[toWarehouseId] || 0) + q;

    const whFrom = state.settings.referentials.warehouses.find(w => w.id === fromWarehouseId);
    const whTo = state.settings.referentials.warehouses.find(w => w.id === toWarehouseId);

    const movement = {
      id: uid('mvt'),
      number: nextNumber('movement'),
      date: F.todayISO(),
      type: 'TRANSFER',
      reason: `Transfert ${whFrom ? whFrom.code : fromWarehouseId} → ${whTo ? whTo.code : toWarehouseId}${notes ? ' (' + notes + ')' : ''}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      qty: q,
      unitCostHT: product.cump,
      totalCostHT: Math.round(q * product.cump),
      stockBefore: product.stockQty,
      stockAfter: product.stockQty,
      warehouseId: toWarehouseId,
      refDoc: 'TRF',
      lotNumber: '',
      user: 'Admin'
    };

    state.stockMovements.unshift(movement);
    global.Gestock.EventBus.emit('stock:transferred', { movement, product, fromWarehouseId, toWarehouseId });
    notify('stock:transferred');
    return movement;
  }

  function validateInventory(counts, meta = {}) {
    const F = global.Gestock.Format;
    const opts = typeof meta === 'string' ? { notes: meta } : (meta || {});
    const ref = 'INV-' + F.todayISO().replace(/-/g, '') + '-' + String(state.inventories.length + 1).padStart(2, '0');
    const opUser = getCurrentUser().name;
    const whId = opts.warehouseId || getSaleWarehouse().id;
    const lines = [];
    let totalVarianceValue = 0;

    counts.forEach(({ productId, countedQty }) => {
      const product = state.products.find(p => p.id === productId && !p.dormant);
      if (!product) return;
      const theoretical = Number(product.stockQty || 0);
      const counted = Math.max(0, Number(countedQty));
      const diff = counted - theoretical;
      const varianceValue = Math.round(diff * Number(product.cump || product.purchasePriceHT || 0));

      lines.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        location: product.location || 'Sans emplacement',
        theoretical,
        counted,
        diff,
        unitCostHT: product.cump,
        varianceValue
      });

      if (diff !== 0) {
        totalVarianceValue += varianceValue;
        recordStockMovement({
          productId: product.id,
          type: 'ADJUST',
          qty: diff,
          unitCostHT: product.cump,
          reason: `Inventaire ${opts.scopeType === 'partial' ? 'partiel' : 'général'} (${ref})`,
          refDoc: ref,
          warehouseId: whId,
          user: opUser
        });
      }
    });

    const record = {
      id: uid('invt'),
      ref,
      date: F.todayISO(),
      timestamp: new Date().toISOString(),
      user: opUser,
      scopeType: opts.scopeType || 'general', // 'general' | 'partial'
      groupBy: opts.groupBy || 'category',    // 'category' | 'location'
      selectedGroups: opts.selectedGroups || [],
      warehouseId: whId,
      notes: opts.notes || '',
      totalLines: lines.length,
      adjustedCount: lines.filter(l => l.diff !== 0).length,
      totalVarianceValue,
      lines
    };
    state.inventories.unshift(record);
    logAudit('INVENTORY_VALIDATED', `Inventaire ${record.scopeType === 'partial' ? 'partiel' : 'général'} ${ref} (${record.groupBy === 'location' ? 'par emplacement' : 'par catégorie'}) — ${record.totalLines} produit(s), ${record.adjustedCount} écart(s)`);
    global.Gestock.EventBus.emit('inventory:validated', { inventory: record });
    notify('inventory:validated');
    return record;
  }

  /* ===================== CLIENTS & CRÉDIT ===================== */

  function saveCustomer(data) {
    const F = global.Gestock.Format;
    const isEdit = Boolean(data.id);
    const existing = isEdit ? state.customers.find(c => c.id === data.id) : null;

    if (existing) {
      Object.assign(existing, {
        name: (data.name || existing.name).trim(),
        type: data.type || existing.type,
        phone: (data.phone || '').trim(),
        email: (data.email || '').trim(),
        address: (data.address || '').trim(),
        taxId: (data.taxId || '').trim(),
        creditLimit: Math.max(0, Number(data.creditLimit != null ? data.creditLimit : existing.creditLimit)),
        paymentTermDays: Math.max(0, Number(data.paymentTermDays != null ? data.paymentTermDays : existing.paymentTermDays)),
        notes: (data.notes || '').trim()
      });
      global.Gestock.EventBus.emit('customer:updated', { customer: existing });
      notify('customer:updated');
      return existing;
    }

    const nextNum = state.customers.filter(c => !c.isWalkIn).length + 1;
    const customer = {
      id: uid('cust'),
      code: (data.code || ('CLI-' + String(nextNum).padStart(4, '0'))).trim(),
      name: (data.name || 'Nouveau client').trim(),
      type: data.type || 'entreprise',
      phone: (data.phone || '').trim(),
      email: (data.email || '').trim(),
      address: (data.address || '').trim(),
      taxId: (data.taxId || '').trim(),
      creditLimit: Math.max(0, Number(data.creditLimit != null ? data.creditLimit : state.settings.pos.defaultCreditLimit)),
      paymentTermDays: Math.max(0, Number(data.paymentTermDays != null ? data.paymentTermDays : state.settings.pos.defaultPaymentTermDays)),
      isWalkIn: false,
      loyaltyPoints: 0,
      notes: (data.notes || '').trim(),
      createdAt: F.todayISO()
    };

    state.customers.push(customer);
    global.Gestock.EventBus.emit('customer:created', { customer });
    notify('customer:created');
    return customer;
  }

  function getCustomerSummary(customerId) {
    const F = global.Gestock.Format;
    const customer = state.customers.find(c => c.id === customerId);
    const invoices = state.invoices
      .filter(inv => inv.customerId === customerId)
      .sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    const payments = state.payments
      .filter(p => p.customerId === customerId)
      .sort((a, b) => (b.date + b.receiptNumber).localeCompare(a.date + a.receiptNumber));

    let totalInvoiced = 0;
    let totalPaid = 0;
    let balanceDue = 0;
    let overdueAmount = 0;
    let overdueCount = 0;
    let unpaidCount = 0;
    const today = F.todayISO();

    invoices.forEach((inv) => {
      totalInvoiced += Number(inv.totalTTC || 0);
      totalPaid += Number(inv.amountPaid || 0);
      const due = Math.max(0, Number(inv.balanceDue || 0));
      balanceDue += due;
      if (due > 0) {
        unpaidCount += 1;
        if (inv.dueDate && inv.dueDate < today) {
          overdueAmount += due;
          overdueCount += 1;
        }
      }
    });

    const creditLimit = customer ? Number(customer.creditLimit || 0) : 0;
    const availableCredit = Math.max(0, creditLimit - balanceDue);
    const creditUsagePct = creditLimit > 0 ? Math.min(100, Math.round((balanceDue / creditLimit) * 100)) : 0;

    return {
      customer,
      invoices,
      payments,
      totalInvoiced,
      totalPaid,
      balanceDue,
      overdueAmount,
      overdueCount,
      unpaidCount,
      creditLimit,
      availableCredit,
      creditUsagePct
    };
  }

  /**
   * Grand-Livre / Relevé de Compte Client chronologique (Débit Factures / Crédit Règlements / Solde progressif)
   */
  function getCustomerLedger(customerId) {
    const entries = [];
    state.invoices
      .filter(inv => inv.customerId === customerId)
      .forEach((inv) => {
        entries.push({
          date: inv.date,
          sortKey: inv.date + '_1_' + inv.number,
          type: 'invoice',
          id: inv.id,
          ref: inv.number,
          label: inv.saleType === 'credit'
            ? `Facture à crédit (éch. ${global.Gestock.Format.formatDate(inv.dueDate)})`
            : 'Vente comptant',
          debit: Number(inv.totalTTC || 0),
          credit: 0
        });
      });

    state.payments
      .filter(p => p.customerId === customerId)
      .forEach((p) => {
        const allocText = (p.allocations || []).map(a => a.invoiceNumber).join(', ');
        entries.push({
          date: p.date,
          sortKey: p.date + '_2_' + p.receiptNumber,
          type: 'payment',
          id: p.id,
          ref: p.receiptNumber,
          label: `Règlement ${p.methodLabel}${p.reference ? ' (' + p.reference + ')' : ''}${allocText ? ' — Imputé sur ' + allocText : ''}`,
          debit: 0,
          credit: Number(p.amount || 0)
        });
      });

    (state.creditNotes || [])
      .filter(cn => cn.customerId === customerId)
      .forEach((cn) => {
        entries.push({
          date: cn.date,
          sortKey: cn.date + '_3_' + cn.number,
          type: 'creditNote',
          id: cn.id,
          ref: cn.number,
          label: `Avoir / Retour sur ${cn.invoiceNumber} — ${cn.reason}`,
          debit: 0,
          credit: Number(cn.totalTTC || 0)
        });
      });

    entries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    let runningBalance = 0;
    return entries.map((e) => {
      runningBalance = runningBalance + e.debit - e.credit;
      return { ...e, balance: runningBalance };
    });
  }

  /**
   * Balance Âgée (Aging Report IFRS / Gestion du crédit client)
   */
  function getAgingReport() {
    const F = global.Gestock.Format;
    const today = F.todayISO();
    const buckets = {
      current: { label: 'Non échues', amount: 0, count: 0 },
      d1_30: { label: '1 – 30 jours', amount: 0, count: 0 },
      d31_60: { label: '31 – 60 jours', amount: 0, count: 0 },
      d61_90: { label: '61 – 90 jours', amount: 0, count: 0 },
      d90plus: { label: '+ 90 jours', amount: 0, count: 0 }
    };

    let totalReceivables = 0;
    state.invoices.forEach((inv) => {
      const due = Math.max(0, Number(inv.balanceDue || 0));
      if (due <= 0) return;
      totalReceivables += due;
      if (!inv.dueDate || inv.dueDate >= today) {
        buckets.current.amount += due;
        buckets.current.count += 1;
      } else {
        const late = F.daysBetween(inv.dueDate, today);
        if (late <= 30) { buckets.d1_30.amount += due; buckets.d1_30.count += 1; }
        else if (late <= 60) { buckets.d31_60.amount += due; buckets.d31_60.count += 1; }
        else if (late <= 90) { buckets.d61_90.amount += due; buckets.d61_90.count += 1; }
        else { buckets.d90plus.amount += due; buckets.d90plus.count += 1; }
      }
    });

    return { totalReceivables, buckets };
  }

  function normalizePhoneKey(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('225') && (digits.length === 13 || digits.length === 11)) digits = digits.slice(3);
    else if (digits.startsWith('221') && digits.length === 12) digits = digits.slice(3);
    return digits;
  }

  function isAdminUser() {
    const u = getCurrentUser();
    return Boolean(u && u.role === 'admin');
  }

  /**
   * Répertoire & Analyse des Clients par Numéro de Téléphone (Enregistrés + Clients de passage)
   * Retourne le nombre de passages, les produits achetés sur la période et le chiffre d'affaires
   */
  function getPhoneClientsDirectory({ dateFrom = '', dateTo = '', query = '' } = {}) {
    const inPeriod = (d) => {
      if (!d) return true;
      const iso = String(d).slice(0, 10);
      if (dateFrom && iso < dateFrom) return false;
      if (dateTo && iso > dateTo) return false;
      return true;
    };

    const byPhone = {};
    const custById = {};
    (state.customers || []).forEach(c => {
      custById[c.id] = c;
      if (!c.isWalkIn) {
        const pk = normalizePhoneKey(c.phone);
        if (pk) {
          byPhone[pk] = {
            phoneKey: pk,
            displayPhone: c.phone,
            displayName: c.name,
            registeredCustomerId: c.id,
            registeredCode: c.code,
            isRegistered: true,
            totalVisitsAllTime: 0,
            visitsCount: 0,
            totalCA_TTC: 0,
            totalCA_HT: 0,
            totalPaid: 0,
            balanceDue: 0,
            firstVisitDate: '',
            lastVisitDate: '',
            productMap: {},
            invoices: []
          };
        }
      }
    });

    const sortedInvs = (state.invoices || []).slice().sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    sortedInvs.forEach((inv) => {
      const cust = custById[inv.customerId];
      const rawPhone = (inv.customerPhone || (cust && !cust.isWalkIn ? cust.phone : '') || '').trim();
      const pk = inv.customerPhoneKey || normalizePhoneKey(rawPhone);
      if (!pk) return;

      if (!byPhone[pk]) {
        byPhone[pk] = {
          phoneKey: pk,
          displayPhone: rawPhone,
          displayName: (inv.customerName && inv.customerName !== 'Client Comptoir') ? inv.customerName : `Client ${rawPhone}`,
          registeredCustomerId: (cust && !cust.isWalkIn) ? cust.id : null,
          registeredCode: (cust && !cust.isWalkIn) ? cust.code : '',
          isRegistered: Boolean(cust && !cust.isWalkIn),
          totalVisitsAllTime: 0,
          visitsCount: 0,
          totalCA_TTC: 0,
          totalCA_HT: 0,
          totalPaid: 0,
          balanceDue: 0,
          firstVisitDate: '',
          lastVisitDate: '',
          productMap: {},
          invoices: []
        };
      }

      const entry = byPhone[pk];
      if (!entry.displayPhone && rawPhone) entry.displayPhone = rawPhone;
      if (!entry.isRegistered && inv.customerName && inv.customerName !== 'Client Comptoir' && entry.displayName.startsWith('Client ')) {
        entry.displayName = inv.customerName;
      }

      entry.totalVisitsAllTime += 1;
      if (!entry.firstVisitDate || inv.date < entry.firstVisitDate) entry.firstVisitDate = inv.date;
      if (!entry.lastVisitDate || inv.date > entry.lastVisitDate) entry.lastVisitDate = inv.date;

      if (!inPeriod(inv.date)) return;

      entry.visitsCount += 1;
      entry.totalCA_TTC += Number(inv.totalTTC || 0);
      entry.totalCA_HT += Number(inv.totalHT || 0);
      entry.totalPaid += Number(inv.amountPaid || 0);
      entry.balanceDue += Math.max(0, Number(inv.balanceDue || 0));
      entry.invoices.push(inv);

      (inv.items || []).forEach(it => {
        if (!entry.productMap[it.productId]) {
          entry.productMap[it.productId] = {
            productId: it.productId,
            sku: it.sku,
            name: it.name,
            unit: it.unit || 'PCE',
            buyCount: 0,
            totalQty: 0,
            totalTTC: 0,
            totalHT: 0,
            lastDate: inv.date
          };
        }
        const pm = entry.productMap[it.productId];
        pm.buyCount += 1;
        pm.totalQty += Number(it.qty || 0);
        pm.totalTTC += Number(it.totalTTC || 0);
        pm.totalHT += Number(it.netHT || 0);
        if (inv.date > pm.lastDate) pm.lastDate = inv.date;
      });
    });

    const qRaw = String(query || '').trim().toLowerCase();
    const qDigits = normalizePhoneKey(qRaw);

    return Object.values(byPhone)
      .map((e) => {
        const products = Object.values(e.productMap)
          .map(p => ({ ...p, avgPriceTTC: p.totalQty > 0 ? Math.round(p.totalTTC / p.totalQty) : 0 }))
          .sort((a, b) => b.totalTTC - a.totalTTC);
        const totalUnits = products.reduce((s, p) => s + p.totalQty, 0);
        return {
          phoneKey: e.phoneKey,
          displayPhone: e.displayPhone,
          displayName: e.displayName,
          registeredCustomerId: e.registeredCustomerId,
          registeredCode: e.registeredCode,
          isRegistered: e.isRegistered,
          totalVisitsAllTime: e.totalVisitsAllTime,
          visitsCount: e.visitsCount,
          totalCA_TTC: Math.round(e.totalCA_TTC),
          totalCA_HT: Math.round(e.totalCA_HT),
          totalPaid: Math.round(e.totalPaid),
          balanceDue: Math.round(e.balanceDue),
          avgBasket: e.visitsCount > 0 ? Math.round(e.totalCA_TTC / e.visitsCount) : 0,
          firstVisitDate: e.firstVisitDate,
          lastVisitDate: e.lastVisitDate,
          distinctProductsCount: products.length,
          totalUnits,
          products,
          invoices: e.invoices
        };
      })
      .filter((e) => {
        if (!qRaw) return true;
        if (qDigits && e.phoneKey.includes(qDigits)) return true;
        return `${e.displayPhone} ${e.displayName} ${e.registeredCode}`.toLowerCase().includes(qRaw);
      })
      .sort((a, b) => (b.visitsCount - a.visitsCount) || (b.totalCA_TTC - a.totalCA_TTC) || a.displayName.localeCompare(b.displayName));
  }

  function getClientProfileByPhone(phone, { dateFrom = '', dateTo = '' } = {}) {
    const pk = normalizePhoneKey(phone);
    if (!pk) return null;
    const all = getPhoneClientsDirectory({ dateFrom, dateTo });
    return all.find(c => c.phoneKey === pk) || null;
  }

  function searchClientsByPhone(query, limit = 8) {
    const q = String(query || '').trim();
    if (!q) return [];
    return getPhoneClientsDirectory({ query: q }).slice(0, limit);
  }

  /* ===================== VENTES EN ATTENTE (DROITS pos:hold / pos:recall) ===================== */

  function getHeldSales() {
    if (!hasPermission('pos:recall')) return [];
    return (state.heldSales || []).slice();
  }

  function holdSale({ saleType, customerId, walkInName, walkInPhone, items, paymentSplits, notes, label }) {
    if (!hasPermission('pos:hold')) {
      throw new Error('Accès refusé : vous ne disposez pas du droit de mettre une vente en attente (pos:hold).');
    }
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Le panier est vide : impossible de mettre en attente.');
    }

    let totalHT = 0, totalVAT = 0, totalTTC = 0, totalQty = 0;
    const snapshotItems = items.map((line) => {
      const p = state.products.find(x => x.id === line.productId);
      if (!p) return null;
      const qty = Math.max(1, Number(line.qty || 1));
      const disc = Math.max(0, Number(line.discountPct || 0));
      const uTTC = (line.unitPriceTTC != null && !isNaN(Number(line.unitPriceTTC))) ? Math.max(0, Number(line.unitPriceTTC)) : Number(p.salePriceTTC || 0);
      const uHT = V.htFromTtc(uTTC, p.vatRate, 2);
      const calc = V.computeLineAmounts(uHT, qty, disc, p.vatRate, dec, uTTC);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      totalQty += qty;
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        qty,
        discountPct: disc,
        unitPriceTTC: uTTC,
        unitPriceHT: uHT,
        totalTTC: calc.totalTTC
      };
    }).filter(Boolean);

    if (snapshotItems.length === 0) throw new Error('Aucun produit valide dans le panier.');

    const cust = state.customers.find(c => c.id === customerId);
    const cleanName = String(walkInName || '').trim();
    const cleanPhone = String(walkInPhone || '').trim();
    const customerDisplay = (cust && !cust.isWalkIn)
      ? cust.name
      : (cleanName || (cleanPhone ? `Client ${cleanPhone}` : 'Client Comptoir'));

    state.heldSales = state.heldSales || [];
    const seq = state.heldSales.length + 1;
    const held = {
      id: uid('hold'),
      number: `ATT-${F.todayISO().replace(/-/g, '').slice(2)}-${String(seq).padStart(2, '0')}${String(Date.now()).slice(-2)}`,
      date: F.todayISO(),
      timestamp: new Date().toISOString(),
      saleType: saleType === 'credit' ? 'credit' : 'cash',
      customerId: customerId || (saleType === 'credit' ? '' : 'cust_walkin'),
      walkInName: cleanName,
      walkInPhone: cleanPhone || (cust && !cust.isWalkIn ? (cust.phone || '') : ''),
      customerDisplay,
      label: String(label || '').trim(),
      notes: String(notes || '').trim(),
      items: snapshotItems,
      paymentSplits: Array.isArray(paymentSplits) ? paymentSplits.map(s => ({ ...s })) : [],
      totalHT: V.roundMoney(totalHT, dec),
      totalVAT: V.roundMoney(totalVAT, dec),
      totalTTC: V.roundMoney(totalTTC, dec),
      totalQty,
      user: getCurrentUser().name,
      userId: getCurrentUser().id
    };

    state.heldSales.unshift(held);
    logAudit('SALE_HELD', `Vente mise en attente ${held.number} (${customerDisplay} — ${F.formatMoney(held.totalTTC, state.settings)})`);
    notify('sale:held');
    return held;
  }

  function recallHeldSale(holdId) {
    if (!hasPermission('pos:recall')) {
      throw new Error('Accès refusé : vous ne disposez pas du droit de reprendre une vente en attente (pos:recall).');
    }
    state.heldSales = state.heldSales || [];
    const idx = state.heldSales.findIndex(h => h.id === holdId);
    if (idx === -1) throw new Error('Vente en attente introuvable.');
    const [held] = state.heldSales.splice(idx, 1);
    logAudit('SALE_RECALLED', `Rappel vente en attente ${held.number} (${held.customerDisplay})`);
    notify('sale:recalled');
    return held;
  }

  function deleteHeldSale(holdId) {
    if (!hasPermission('pos:recall')) {
      throw new Error('Accès refusé : vous ne disposez pas du droit de gérer les ventes en attente (pos:recall).');
    }
    state.heldSales = state.heldSales || [];
    const idx = state.heldSales.findIndex(h => h.id === holdId);
    if (idx === -1) throw new Error('Vente en attente introuvable.');
    const [removed] = state.heldSales.splice(idx, 1);
    logAudit('SALE_HELD_DELETED', `Suppression vente en attente ${removed.number} (${removed.customerDisplay})`);
    notify('sale:held_deleted');
    return removed;
  }

  /* ===================== VENTES (CAISSE COMPTANT & CRÉDIT) ===================== */

  function createSale({ customerId, saleType, items, paymentMethod, paymentSplits, initialPayment, paymentRef, dueDate, docType, warehouseId, notes, loyaltyDiscount = 0, walkInName = '', walkInPhone = '' }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Le panier est vide.');
    }

    const customer = state.customers.find(c => c.id === customerId) || state.customers.find(c => c.isWalkIn) || state.customers[0];
    if (saleType === 'credit' && (!customer || customer.isWalkIn)) {
      throw new Error('Veuillez sélectionner un client identifié pour une vente à crédit.');
    }

    const whId = warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';
    const methodIAS2 = state.settings.finance.valuationMethod || 'CUMP';

    // 1. Vérification stock avant transaction
    for (const line of items) {
      const prod = state.products.find(p => p.id === line.productId);
      if (!prod) throw new Error('Produit introuvable dans le catalogue.');
      if (!state.settings.pos.allowNegativeStock && prod.stockQty < Number(line.qty)) {
        throw new Error(`Stock insuffisant pour "${prod.name}" (en stock : ${prod.stockQty}).`);
      }
    }

    // 2. Calcul des lignes & totaux
    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;
    const preparedItems = items.map((line) => {
      const prod = state.products.find(p => p.id === line.productId);
      const rate = Number(line.vatRate != null ? line.vatRate : prod.vatRate);
      const hasCustomTTC = line.unitPriceTTC != null && line.unitPriceTTC !== '' && !isNaN(Number(line.unitPriceTTC));
      const effUnitHT = hasCustomTTC
        ? V.htFromTtc(Number(line.unitPriceTTC), rate, 2)
        : Number(line.unitPriceHT != null ? line.unitPriceHT : prod.salePriceHT);
      const effUnitTTC = hasCustomTTC
        ? Math.max(0, V.roundMoney(Number(line.unitPriceTTC), dec))
        : (line.unitPriceHT != null ? V.ttcFromHt(effUnitHT, rate, dec) : Number(prod.salePriceTTC || V.ttcFromHt(effUnitHT, rate, dec)));
      const calc = V.computeLineAmounts(
        effUnitHT,
        line.qty,
        line.discountPct || 0,
        rate,
        dec,
        hasCustomTTC ? effUnitTTC : null
      );
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return {
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        unit: prod.unit || 'PCE',
        qty: Number(line.qty),
        unitPriceHT: effUnitHT,
        unitPriceTTC: effUnitTTC,
        discountPct: Number(line.discountPct || 0),
        vatRate: rate,
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC,
        unitCostHT: prod.cump
      };
    });

    if (loyaltyDiscount > 0) {
      const disc = Math.min(totalTTC, Math.round(loyaltyDiscount));
      totalTTC = Math.max(0, totalTTC - disc);
    }

    totalTTC = V.roundMoney(totalTTC, dec);

    // 2b. Normalisation des règlements multi-modes (paymentSplits) & validation comptant stricte
    let normalizedSplits = [];
    if (Array.isArray(paymentSplits) && paymentSplits.length > 0) {
      normalizedSplits = paymentSplits
        .map(s => ({
          method: s.method || 'cash',
          amount: Math.max(0, V.roundMoney(Number(s.amount || 0), dec)),
          reference: (s.reference || '').trim()
        }))
        .filter(s => s.amount > 0);
    } else if (saleType === 'cash') {
      normalizedSplits = [{ method: paymentMethod || 'cash', amount: totalTTC, reference: (paymentRef || '').trim() }];
    } else if (Number(initialPayment || 0) > 0) {
      normalizedSplits = [{ method: paymentMethod || 'cash', amount: V.roundMoney(Number(initialPayment), dec), reference: (paymentRef || '').trim() }];
    }

    const totalTendered = V.roundMoney(normalizedSplits.reduce((s, p) => s + p.amount, 0), dec);

    if (saleType === 'cash' && totalTendered < totalTTC) {
      throw new Error(
        `Vente au comptant refusée : montant encaissé (${F.formatMoney(totalTendered, state.settings)}) inférieur au total de la vente (${F.formatMoney(totalTTC, state.settings)}). Manque : ${F.formatMoney(totalTTC - totalTendered, state.settings)}.`
      );
    }

    const changeDue = saleType === 'cash' ? Math.max(0, V.roundMoney(totalTendered - totalTTC, dec)) : 0;
    const paidNow = Math.min(totalTTC, totalTendered);
    const balanceDue = Math.max(0, V.roundMoney(totalTTC - paidNow, dec));

    // 3. Vérification du plafond de crédit client
    if (saleType === 'credit' && balanceDue > 0) {
      const summary = getCustomerSummary(customer.id);
      const projectedBalance = summary.balanceDue + balanceDue;
      if (state.settings.pos.strictCreditLimit && customer.creditLimit > 0 && projectedBalance > customer.creditLimit) {
        global.Gestock.EventBus.emit('credit:limit_exceeded', {
          customer,
          currentBalance: summary.balanceDue,
          requestedCredit: balanceDue,
          creditLimit: customer.creditLimit
        });
        throw new Error(
          `Plafond de crédit dépassé pour ${customer.name}. Disponible : ${F.formatMoney(summary.availableCredit, state.settings)} (demandé : ${F.formatMoney(balanceDue, state.settings)}).`
        );
      }
    }

    const saleDate = F.todayISO();
    const computedDueDate = saleType === 'credit'
      ? (dueDate || F.addDaysISO(saleDate, customer.paymentTermDays || state.settings.pos.defaultPaymentTermDays || 30))
      : saleDate;

    const chosenDocType = docType || (saleType === 'credit' ? 'invoice' : 'ticket');
    const docNumber = nextNumber(chosenDocType === 'invoice' ? 'invoice' : 'ticket');

    const opUser = getCurrentUser();

    // 4. Sortie de stock IAS 2 pour chaque ligne
    preparedItems.forEach((it) => {
      const mvt = recordStockMovement({
        productId: it.productId,
        type: 'OUT',
        qty: it.qty,
        reason: saleType === 'credit' ? `Vente à crédit (${customer.name})` : 'Vente caisse (Comptant)',
        refDoc: docNumber,
        warehouseId: whId,
        date: saleDate,
        user: opUser.name
      });
      it.unitCostHT = mvt.unitCostHT;
    });

    // 5. Création de la facture / ticket (avec détail multi-paiements et monnaie rendue)
    const paymentBreakdown = normalizedSplits.map(sp => {
      const pmObj = state.settings.pos.paymentMethods.find(m => m.id === sp.method);
      return {
        method: sp.method,
        methodLabel: pmObj ? pmObj.label : sp.method,
        amountTendered: sp.amount,
        reference: sp.reference
      };
    });

    const cleanWalkInName = String(walkInName || '').trim();
    const cleanWalkInPhone = String(walkInPhone || '').trim();
    const finalCustomerName = (customer.isWalkIn && cleanWalkInName) ? cleanWalkInName : customer.name;
    const finalCustomerPhone = cleanWalkInPhone || (!customer.isWalkIn && customer.phone ? customer.phone : '');
    const finalCustomerPhoneKey = normalizePhoneKey(finalCustomerPhone);

    const invoice = {
      id: uid('inv'),
      number: docNumber,
      docType: chosenDocType,
      date: saleDate,
      timestamp: new Date().toISOString(),
      dueDate: computedDueDate,
      customerId: customer.id,
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone,
      customerPhoneKey: finalCustomerPhoneKey,
      saleType,
      warehouseId: whId,
      user: opUser.name,
      userId: opUser.id,
      items: preparedItems,
      totalHT: V.roundMoney(totalHT, dec),
      totalVAT: V.roundMoney(totalVAT, dec),
      totalTTC: V.roundMoney(totalTTC, dec),
      amountTendered: totalTendered,
      changeDue,
      paymentBreakdown,
      amountPaid: V.roundMoney(paidNow, dec),
      balanceDue,
      status: balanceDue <= 0 ? 'paid' : (paidNow > 0 ? 'partial' : 'unpaid'),
      notes: notes || ''
    };
    state.invoices.unshift(invoice);

    // 6. Création automatique des règlements (1 reçu comptable par mode de paiement utilisé, net de la monnaie rendue)
    const createdPayments = [];
    if (paidNow > 0 && normalizedSplits.length > 0) {
      // Déduire la monnaie rendue prioritairement sur les espèces afin que la somme comptable = paidNow
      let changeToDeduct = changeDue;
      const netSplits = normalizedSplits.map(s => ({ ...s }));
      for (let i = netSplits.length - 1; i >= 0 && changeToDeduct > 0; i--) {
        if (netSplits[i].method === 'cash') {
          const take = Math.min(netSplits[i].amount, changeToDeduct);
          netSplits[i].amount = V.roundMoney(netSplits[i].amount - take, dec);
          changeToDeduct = V.roundMoney(changeToDeduct - take, dec);
        }
      }
      for (let i = netSplits.length - 1; i >= 0 && changeToDeduct > 0; i--) {
        const take = Math.min(netSplits[i].amount, changeToDeduct);
        netSplits[i].amount = V.roundMoney(netSplits[i].amount - take, dec);
        changeToDeduct = V.roundMoney(changeToDeduct - take, dec);
      }

      netSplits.filter(s => s.amount > 0).forEach((sp) => {
        const pmObj = state.settings.pos.paymentMethods.find(m => m.id === sp.method) ||
          state.settings.pos.paymentMethods[0];
        const pay = {
          id: uid('pay'),
          receiptNumber: nextNumber('payment'),
          date: saleDate,
          customerId: customer.id,
          customerName: finalCustomerName,
          amount: V.roundMoney(sp.amount, dec),
          method: pmObj ? pmObj.id : sp.method,
          methodLabel: pmObj ? pmObj.label : sp.method,
          reference: sp.reference || (saleType === 'cash' ? 'CAISSE' : 'ACOMPTE'),
          allocations: [{ invoiceId: invoice.id, invoiceNumber: invoice.number, amount: V.roundMoney(sp.amount, dec) }],
          user: opUser.name,
          userId: opUser.id,
          notes: saleType === 'credit'
            ? `Acompte (${pmObj ? pmObj.label : sp.method}) sur ${invoice.number}`
            : `Règlement comptant (${pmObj ? pmObj.label : sp.method}) ${invoice.number}`
        };
        state.payments.unshift(pay);
        createdPayments.push(pay);
      });
    }
    const payment = createdPayments[0] || null;

    logAudit('SALE_CREATED', `Vente ${invoice.number} (${saleType === 'credit' ? 'Crédit' : 'Comptant'} · ${paymentBreakdown.map(b => b.methodLabel).join(' + ') || 'Crédit'}) — ${customer.name} : ${F.formatMoney(invoice.totalTTC, state.settings)}`);
    global.Gestock.EventBus.emit('sale:created', { invoice, payment, payments: createdPayments, customer });
    notify('sale:created');
    return { invoice, payment, payments: createdPayments };
  }

  /**
   * Modification complète d'une vente existante avec régularisation automatique du stock IAS 2
   */
  function updateSale(invoiceId, { customerId, saleType, items, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    const inv = state.invoices.find(i => i.id === invoiceId);
    if (!inv) throw new Error('Vente introuvable.');
    if (!Array.isArray(items) || items.length === 0) throw new Error('Une vente doit contenir au moins un article.');

    const customer = state.customers.find(c => c.id === (customerId || inv.customerId)) || state.customers[0];
    if (saleType === 'credit' && (!customer || customer.isWalkIn)) {
      throw new Error('Sélectionnez un client identifié pour une vente à crédit.');
    }

    const opUser = getCurrentUser();
    const whId = inv.warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';

    // Calcul des deltas de quantité par produit (newQty - oldQty)
    const oldMap = {};
    inv.items.forEach(it => { oldMap[it.productId] = (oldMap[it.productId] || 0) + Number(it.qty || 0); });
    const newMap = {};
    items.forEach(it => { newMap[it.productId] = (newMap[it.productId] || 0) + Number(it.qty || 0); });

    const allProductIds = new Set([...Object.keys(oldMap), ...Object.keys(newMap)]);
    // Vérifier stock suffisant si augmentation de quantité
    for (const pid of allProductIds) {
      const deltaOut = (newMap[pid] || 0) - (oldMap[pid] || 0);
      if (deltaOut > 0 && !state.settings.pos.allowNegativeStock) {
        const prod = state.products.find(p => p.id === pid);
        if (!prod || prod.stockQty < deltaOut) {
          throw new Error(`Stock insuffisant pour "${prod ? prod.name : pid}" (besoin supplémentaire : ${deltaOut}, dispo : ${prod ? prod.stockQty : 0}).`);
        }
      }
    }

    // Recalcul des lignes
    let totalHT = 0, totalVAT = 0, totalTTC = 0;
    const preparedItems = items.map((line) => {
      const prod = state.products.find(p => p.id === line.productId);
      if (!prod) throw new Error('Produit introuvable.');
      const rate = Number(line.vatRate != null ? line.vatRate : prod.vatRate);
      const hasCustomTTC = line.unitPriceTTC != null && line.unitPriceTTC !== '' && !isNaN(Number(line.unitPriceTTC));
      const effUnitHT = hasCustomTTC
        ? V.htFromTtc(Number(line.unitPriceTTC), rate, 2)
        : Number(line.unitPriceHT != null ? line.unitPriceHT : prod.salePriceHT);
      const effUnitTTC = hasCustomTTC
        ? Math.max(0, V.roundMoney(Number(line.unitPriceTTC), dec))
        : (line.unitPriceHT != null ? V.ttcFromHt(effUnitHT, rate, dec) : Number(prod.salePriceTTC || V.ttcFromHt(effUnitHT, rate, dec)));
      const calc = V.computeLineAmounts(
        effUnitHT,
        line.qty,
        line.discountPct || 0,
        rate,
        dec,
        hasCustomTTC ? effUnitTTC : null
      );
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return {
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        unit: prod.unit || 'PCE',
        qty: Number(line.qty),
        unitPriceHT: effUnitHT,
        unitPriceTTC: effUnitTTC,
        discountPct: Number(line.discountPct || 0),
        vatRate: rate,
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC,
        unitCostHT: prod.cump
      };
    });

    // Appliquer les mouvements de régularisation stock
    allProductIds.forEach((pid) => {
      const deltaOut = (newMap[pid] || 0) - (oldMap[pid] || 0);
      if (deltaOut > 0) {
        recordStockMovement({
          productId: pid,
          type: 'OUT',
          qty: deltaOut,
          reason: `Modification vente ${inv.number} (+${deltaOut} vendu)`,
          refDoc: inv.number,
          warehouseId: whId,
          user: opUser.name
        });
      } else if (deltaOut < 0) {
        const retQty = Math.abs(deltaOut);
        const oldLine = inv.items.find(l => l.productId === pid);
        recordStockMovement({
          productId: pid,
          type: 'IN',
          qty: retQty,
          unitCostHT: oldLine ? oldLine.unitCostHT : undefined,
          reason: `Modification vente ${inv.number} (retour ${retQty} en stock)`,
          refDoc: inv.number,
          warehouseId: whId,
          user: opUser.name
        });
      }
    });

    inv.customerId = customer.id;
    inv.customerName = customer.name;
    inv.saleType = saleType || inv.saleType;
    inv.items = preparedItems;
    inv.totalHT = V.roundMoney(totalHT, dec);
    inv.totalVAT = V.roundMoney(totalVAT, dec);
    inv.totalTTC = V.roundMoney(totalTTC, dec);
    inv.notes = notes != null ? notes : inv.notes;
    inv.modifiedBy = opUser.name;
    inv.modifiedAt = new Date().toISOString();

    if (inv.saleType === 'cash') {
      inv.amountPaid = inv.totalTTC;
      inv.balanceDue = 0;
      inv.status = 'paid';
      // Mettre à jour le règlement comptant associé si unique
      const linkedPay = state.payments.find(p => p.allocations && p.allocations.length === 1 && p.allocations[0].invoiceId === inv.id);
      if (linkedPay) {
        linkedPay.amount = inv.totalTTC;
        linkedPay.customerId = customer.id;
        linkedPay.customerName = customer.name;
        linkedPay.allocations[0].amount = inv.totalTTC;
      }
    } else {
      const credited = Number(inv.creditedAmount || 0);
      inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid - credited, dec));
      inv.status = inv.balanceDue <= 0 ? 'paid' : (inv.amountPaid > 0 ? 'partial' : 'unpaid');
    }

    logAudit('SALE_UPDATED', `Modification vente ${inv.number} — Nouveau total TTC : ${F.formatMoney(inv.totalTTC, state.settings)}`);
    global.Gestock.EventBus.emit('sale:updated', { invoice: inv });
    notify('sale:updated');
    return inv;
  }

  /**
   * Suppression sécurisée d'une vente avec réintégration automatique du stock IAS 2
   */
  function deleteSale(invoiceId) {
    const F = global.Gestock.Format;
    const idx = state.invoices.findIndex(i => i.id === invoiceId);
    if (idx === -1) throw new Error('Vente introuvable.');
    const inv = state.invoices[idx];
    const opUser = getCurrentUser();
    const whId = inv.warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';

    // 1. Réintégrer tous les articles vendus en stock
    inv.items.forEach((it) => {
      const prod = state.products.find(p => p.id === it.productId);
      if (prod) {
        recordStockMovement({
          productId: it.productId,
          type: 'IN',
          qty: it.qty,
          unitCostHT: it.unitCostHT,
          reason: `Annulation / Suppression vente ${inv.number}`,
          refDoc: inv.number,
          warehouseId: whId,
          user: opUser.name
        });
      }
    });

    // 2. Nettoyer les règlements liés à cette facture
    state.payments = state.payments.filter((p) => {
      const allocs = p.allocations || [];
      const hasInv = allocs.some(a => a.invoiceId === inv.id);
      if (!hasInv) return true;
      if (allocs.length === 1) return false; // Supprimer le règlement dédié
      p.allocations = allocs.filter(a => a.invoiceId !== inv.id);
      p.amount = p.allocations.reduce((s, a) => s + Number(a.amount || 0), 0);
      return p.amount > 0;
    });

    // 3. Supprimer la vente
    state.invoices.splice(idx, 1);
    logAudit('SALE_DELETED', `Suppression vente ${inv.number} (${inv.customerName} · ${F.formatMoney(inv.totalTTC, state.settings)}) — Stock réintégré`);
    global.Gestock.EventBus.emit('sale:deleted', { invoice: inv });
    notify('sale:deleted');
    return inv;
  }

  /* ===================== CORRECTIONS DE STOCK MULTI-PRODUITS ===================== */

  function createStockCorrection({ direction, reason, warehouseId, date, notes, lines }) {
    const F = global.Gestock.Format;
    if (!reason || !reason.trim()) throw new Error('Le motif de la correction est obligatoire.');
    if (!['IN', 'OUT', 'MIXED'].includes(direction)) throw new Error('Le sens de la correction est obligatoire (Entrée, Sortie ou Entrée & Sortie).');
    if (!Array.isArray(lines) || lines.length === 0) throw new Error('Ajoutez au moins un produit dans la correction.');

    const whId = warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';
    const opUser = getCurrentUser();
    const corDate = date || F.todayISO();

    // Validation atomique préalable (stock disponible pour toutes les sorties)
    const normalized = lines.map((l) => {
      const prod = state.products.find(p => p.id === l.productId);
      if (!prod) throw new Error('Produit introuvable dans les lignes de correction.');
      const qty = Math.abs(Number(l.qty || 0));
      if (qty <= 0) throw new Error(`Quantité invalide pour ${prod.name}.`);
      const lineDir = direction === 'MIXED' ? (l.direction === 'OUT' ? 'OUT' : 'IN') : direction;
      if (lineDir === 'OUT' && !state.settings.pos.allowNegativeStock && prod.stockQty < qty) {
        throw new Error(`Stock insuffisant pour sortie correction sur "${prod.name}" (en stock : ${prod.stockQty}, demandé : ${qty}).`);
      }
      return {
        product: prod,
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        direction: lineDir,
        qty,
        unitCostHT: Number(l.unitCostHT != null && l.unitCostHT !== '' ? l.unitCostHT : (prod.cump || prod.purchasePriceHT || 0))
      };
    });

    const corNumber = nextNumber('correction');
    let totalInQty = 0, totalOutQty = 0, netValueHT = 0;
    const savedLines = [];

    normalized.forEach((l) => {
      const mvt = recordStockMovement({
        productId: l.productId,
        type: l.direction,
        qty: l.qty,
        unitCostHT: l.direction === 'IN' ? l.unitCostHT : undefined,
        reason: `Correction stock (${l.direction === 'IN' ? 'Entrée' : 'Sortie'}) : ${reason.trim()}`,
        refDoc: corNumber,
        warehouseId: whId,
        date: corDate,
        user: opUser.name
      });
      const signedVal = l.direction === 'IN' ? mvt.totalCostHT : -mvt.totalCostHT;
      if (l.direction === 'IN') totalInQty += l.qty; else totalOutQty += l.qty;
      netValueHT += signedVal;

      savedLines.push({
        productId: l.productId,
        sku: l.sku,
        productName: l.productName,
        direction: l.direction,
        qty: l.qty,
        unitCostHT: mvt.unitCostHT,
        totalValueHT: signedVal,
        stockBefore: mvt.stockBefore,
        stockAfter: mvt.stockAfter
      });
    });

    const correction = {
      id: uid('cor'),
      number: corNumber,
      date: corDate,
      timestamp: new Date().toISOString(),
      direction,
      reason: reason.trim(),
      warehouseId: whId,
      notes: (notes || '').trim(),
      user: opUser.name,
      userId: opUser.id,
      lines: savedLines,
      totalInQty,
      totalOutQty,
      netValueHT
    };

    state.stockCorrections = state.stockCorrections || [];
    state.stockCorrections.unshift(correction);
    logAudit('STOCK_CORRECTION', `Bon de correction ${corNumber} (${direction}) — ${savedLines.length} produit(s) · Motif : ${reason.trim()}`);
    global.Gestock.EventBus.emit('stock:corrected', { correction });
    notify('stock:corrected');
    return correction;
  }

  function deleteStockCorrection(correctionId) {
    state.stockCorrections = state.stockCorrections || [];
    const idx = state.stockCorrections.findIndex(c => c.id === correctionId);
    if (idx === -1) throw new Error('Correction de stock introuvable.');
    const cor = state.stockCorrections[idx];
    const opUser = getCurrentUser();

    // Contre-passation de chaque ligne
    cor.lines.forEach((l) => {
      const prod = state.products.find(p => p.id === l.productId);
      if (!prod) return;
      const reverseType = l.direction === 'IN' ? 'OUT' : 'IN';
      recordStockMovement({
        productId: l.productId,
        type: reverseType,
        qty: l.qty,
        unitCostHT: l.unitCostHT,
        reason: `Annulation correction ${cor.number}`,
        refDoc: cor.number,
        warehouseId: cor.warehouseId,
        user: opUser.name
      });
    });

    state.stockCorrections.splice(idx, 1);
    logAudit('STOCK_CORRECTION_DELETED', `Suppression & contre-passation correction ${cor.number}`);
    notify('stock:correction_deleted');
    return cor;
  }

  /**
   * Historique chronologique complet d'un produit jusqu'au stock actuel exact (Fiche de Stock IAS 2)
   */
  function getProductStockHistory(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return { product: null, rows: [], totalIn: 0, totalOut: 0, currentStock: 0 };

    // Trier du plus ancien au plus récent
    const mvts = state.stockMovements
      .filter(m => m.productId === productId)
      .slice()
      .reverse();

    // Somme algébrique des mouvements enregistrés (hors transferts qui ne changent pas le stock global)
    const netMoved = mvts.reduce((sum, m) => sum + (m.type === 'TRANSFER' ? 0 : Number(m.qty || 0)), 0);
    const openingQty = Number(product.stockQty || 0) - netMoved;

    const rows = [];
    let running = 0;
    let totalIn = 0;
    let totalOut = 0;

    if (openingQty > 0) {
      running = openingQty;
      totalIn += openingQty;
      rows.push({
        date: product.createdAt || global.Gestock.Format.todayISO(),
        number: 'OUVERTURE',
        type: 'INIT',
        reason: 'Stock d\'ouverture / Stock initial antérieur',
        refDoc: 'INIT',
        user: 'Système',
        stockBefore: 0,
        qtyIn: openingQty,
        qtyOut: 0,
        stockAfter: running,
        unitCostHT: product.purchasePriceHT || product.cump || 0,
        totalCostHT: Math.round(openingQty * (product.purchasePriceHT || product.cump || 0))
      });
    }

    mvts.forEach((m) => {
      const before = running;
      let qtyIn = 0;
      let qtyOut = 0;
      if (m.type === 'TRANSFER') {
        // Ne change pas le stock global, mais tracé
      } else if (Number(m.qty) >= 0) {
        qtyIn = Number(m.qty);
        totalIn += qtyIn;
        running += qtyIn;
      } else {
        qtyOut = Math.abs(Number(m.qty));
        totalOut += qtyOut;
        running -= qtyOut;
      }
      rows.push({
        date: m.date,
        number: m.number,
        type: m.type,
        reason: m.reason,
        refDoc: m.refDoc || '',
        lotNumber: m.lotNumber || '',
        user: m.user || 'Opérateur',
        stockBefore: before,
        qtyIn,
        qtyOut,
        stockAfter: running,
        unitCostHT: m.unitCostHT,
        totalCostHT: m.totalCostHT
      });
    });

    return {
      product,
      rows,
      totalIn,
      totalOut,
      currentStock: Number(product.stockQty || 0),
      reconciled: running === Number(product.stockQty || 0)
    };
  }

  /* ===================== RÈGLEMENTS CLIENTS ===================== */

  function recordPayment({ customerId, amount, method, reference, date, notes, allocations }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const customer = state.customers.find(c => c.id === customerId);
    if (!customer) throw new Error('Client introuvable.');

    const payAmount = V.roundMoney(Number(amount || 0), dec);
    if (payAmount <= 0) throw new Error('Le montant du règlement doit être supérieur à 0.');

    const appliedAllocations = [];

    if (Array.isArray(allocations) && allocations.length > 0) {
      // Imputation ciblée (facture précise ou répartition manuelle)
      allocations.forEach((alloc) => {
        const inv = state.invoices.find(i => i.id === alloc.invoiceId && i.customerId === customerId);
        const allocAmt = V.roundMoney(Math.min(Number(alloc.amount || 0), inv ? inv.balanceDue : 0), dec);
        if (inv && allocAmt > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + allocAmt, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: allocAmt });
        }
      });
    } else {
      // Imputation FIFO automatique sur les factures ouvertes les plus anciennes
      const openInvoices = state.invoices
        .filter(i => i.customerId === customerId && i.balanceDue > 0)
        .sort((a, b) => (a.date + a.number).localeCompare(b.date + b.number));

      let remaining = payAmount;
      for (const inv of openInvoices) {
        if (remaining <= 0) break;
        const take = V.roundMoney(Math.min(remaining, inv.balanceDue), dec);
        if (take > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + take, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: take });
          remaining = V.roundMoney(remaining - take, dec);
        }
      }
    }

    const pmObj = state.settings.pos.paymentMethods.find(m => m.id === method) ||
      state.settings.pos.paymentMethods[0];

    const payment = {
      id: uid('pay'),
      receiptNumber: nextNumber('payment'),
      date: date || F.todayISO(),
      timestamp: new Date().toISOString(),
      customerId: customer.id,
      customerName: customer.name,
      amount: payAmount,
      method: pmObj ? pmObj.id : 'cash',
      methodLabel: pmObj ? pmObj.label : 'Espèces',
      reference: (reference || '').trim(),
      allocations: appliedAllocations,
      user: getCurrentUser().name,
      userId: getCurrentUser().id,
      notes: (notes || '').trim()
    };

    state.payments.unshift(payment);
    logAudit('PAYMENT_RECORDED', `Règlement ${payment.receiptNumber} de ${F.formatMoney(payment.amount, state.settings)} (${customer.name})`);
    global.Gestock.EventBus.emit('payment:recorded', { payment, customer });
    notify('payment:recorded');
    return payment;
  }

  function updatePayment(paymentId, { amount, method, reference, date, notes, targetInvoiceId }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const payment = (state.payments || []).find(p => p.id === paymentId);
    if (!payment) throw new Error('Règlement client introuvable.');

    const newAmount = V.roundMoney(Number(amount || 0), dec);
    if (newAmount <= 0) throw new Error('Le montant du règlement doit être supérieur à 0.');

    const oldAmount = payment.amount;
    const oldMethod = payment.methodLabel;

    // 1. Annuler proprement les anciennes imputations sur les factures clients
    (payment.allocations || []).forEach((alloc) => {
      const inv = state.invoices.find(i => i.id === alloc.invoiceId);
      if (inv) {
        inv.amountPaid = Math.max(0, V.roundMoney(inv.amountPaid - Number(alloc.amount || 0), dec));
        inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
        inv.status = inv.balanceDue <= 0 ? 'paid' : (inv.amountPaid > 0 ? 'partial' : 'unpaid');
      }
    });

    // 2. Réimputer le nouveau montant (facture ciblée puis FIFO si reliquat, ou FIFO complet)
    const appliedAllocations = [];
    let remaining = newAmount;

    if (targetInvoiceId && targetInvoiceId !== 'AUTO_FIFO') {
      const targetInv = state.invoices.find(i => i.id === targetInvoiceId && i.customerId === payment.customerId);
      if (targetInv && targetInv.balanceDue > 0) {
        const take = V.roundMoney(Math.min(remaining, targetInv.balanceDue), dec);
        if (take > 0) {
          targetInv.amountPaid = V.roundMoney(targetInv.amountPaid + take, dec);
          targetInv.balanceDue = Math.max(0, V.roundMoney(targetInv.totalTTC - targetInv.amountPaid, dec));
          targetInv.status = targetInv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: targetInv.id, invoiceNumber: targetInv.number, amount: take });
          remaining = V.roundMoney(remaining - take, dec);
        }
      }
    }

    if (remaining > 0) {
      const openInvoices = state.invoices
        .filter(i => i.customerId === payment.customerId && i.balanceDue > 0)
        .sort((a, b) => (a.date + a.number).localeCompare(b.date + b.number));

      for (const inv of openInvoices) {
        if (remaining <= 0) break;
        const take = V.roundMoney(Math.min(remaining, inv.balanceDue), dec);
        if (take > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + take, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          const existingAlloc = appliedAllocations.find(a => a.invoiceId === inv.id);
          if (existingAlloc) existingAlloc.amount = V.roundMoney(existingAlloc.amount + take, dec);
          else appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: take });
          remaining = V.roundMoney(remaining - take, dec);
        }
      }
    }

    const pmObj = state.settings.pos.paymentMethods.find(m => m.id === method) || state.settings.pos.paymentMethods[0];
    payment.date = date || payment.date;
    payment.amount = newAmount;
    payment.method = pmObj ? pmObj.id : payment.method;
    payment.methodLabel = pmObj ? pmObj.label : payment.methodLabel;
    payment.reference = (reference != null ? String(reference) : payment.reference || '').trim();
    payment.notes = (notes != null ? String(notes) : payment.notes || '').trim();
    payment.allocations = appliedAllocations;
    payment.updatedAt = new Date().toISOString();
    payment.updatedBy = getCurrentUser().name;

    logAudit(
      'PAYMENT_UPDATED',
      `Modification règlement client ${payment.receiptNumber} (${payment.customerName}) : ${F.formatMoney(oldAmount, state.settings)} (${oldMethod}) → ${F.formatMoney(newAmount, state.settings)} (${payment.methodLabel})`
    );
    global.Gestock.EventBus.emit('payment:updated', { payment });
    notify('payment:updated');
    return payment;
  }

  /* ===================== FACTURES PROFORMA / DEVIS ===================== */

  function saveProforma({ id, date, validUntil, saleType, customerId, walkInName, walkInPhone, items, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Ajoutez au moins un produit à la proforma.');
    }

    const type = saleType === 'credit' ? 'credit' : 'cash';
    let customer = null;
    if (type === 'credit') {
      customer = state.customers.find(c => c.id === customerId && !c.isWalkIn);
      if (!customer) throw new Error('Veuillez sélectionner un client à crédit enregistré.');
    } else {
      customer = state.customers.find(c => c.id === customerId) || state.customers.find(c => c.isWalkIn) || state.customers[0];
    }

    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;
    const builtItems = [];

    for (const raw of items) {
      const p = state.products.find(x => x.id === raw.productId);
      if (!p) throw new Error('Produit introuvable dans la proforma.');
      const qty = Math.max(0.01, Number(raw.qty || 0));
      const disc = Math.min(state.settings.pos.maxDiscountPercent || 25, Math.max(0, Number(raw.discountPct || 0)));
      const vatRate = p.vatRate;
      const hasCustomTTC = raw.unitPriceTTC != null && raw.unitPriceTTC !== '' && !isNaN(Number(raw.unitPriceTTC));
      const unitTTC = hasCustomTTC
        ? Math.max(0, V.roundMoney(Number(raw.unitPriceTTC), dec))
        : (raw.unitPriceHT != null && Number(raw.unitPriceHT) >= 0 ? V.ttcFromHt(Number(raw.unitPriceHT), vatRate, dec) : Number(p.salePriceTTC || V.ttcFromHt(p.salePriceHT, vatRate, dec)));
      const unitHT = hasCustomTTC
        ? V.htFromTtc(unitTTC, vatRate, 2)
        : (raw.unitPriceHT != null && Number(raw.unitPriceHT) >= 0 ? Number(raw.unitPriceHT) : p.salePriceHT);
      const calc = V.computeLineAmounts(unitHT, qty, disc, vatRate, dec, hasCustomTTC ? unitTTC : null);

      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;

      builtItems.push({
        productId: p.id,
        sku: p.sku,
        productName: p.name,
        unit: p.unit,
        qty,
        unitPriceHT: unitHT,
        unitPriceTTC: unitTTC,
        discountPct: disc,
        vatRate,
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC
      });
    }

    totalHT = V.roundMoney(totalHT, dec);
    totalVAT = V.roundMoney(totalVAT, dec);
    totalTTC = V.roundMoney(totalTTC, dec);

    const custDisplayName = (type === 'cash' && walkInName && walkInName.trim())
      ? walkInName.trim()
      : (customer ? customer.name : 'Client Comptoir');
    const custPhone = (type === 'cash' && walkInPhone && walkInPhone.trim())
      ? walkInPhone.trim()
      : (customer ? (customer.phone || '') : '');

    state.proformas = state.proformas || [];
    const existing = id ? state.proformas.find(x => x.id === id) : null;
    if (existing) {
      if (existing.status === 'converted') {
        throw new Error('Cette proforma a déjà été transformée en vente et ne peut plus être modifiée.');
      }
      Object.assign(existing, {
        date: date || existing.date,
        validUntil: validUntil || existing.validUntil,
        saleType: type,
        customerId: customer ? customer.id : 'cust_walkin',
        customerName: custDisplayName,
        customerPhone: custPhone,
        items: builtItems,
        totalHT,
        totalVAT,
        totalTTC,
        notes: (notes || '').trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: getCurrentUser().name
      });
      logAudit('PROFORMA_UPDATED', `Modification proforma ${existing.number} (${custDisplayName}) — ${F.formatMoney(totalTTC, state.settings)}`);
      notify('proforma:updated');
      return existing;
    }

    const docDate = date || F.todayISO();
    const proforma = {
      id: uid('prf'),
      number: nextNumber('proforma'),
      date: docDate,
      validUntil: validUntil || F.addDaysISO(docDate, 15),
      timestamp: new Date().toISOString(),
      saleType: type,
      customerId: customer ? customer.id : 'cust_walkin',
      customerName: custDisplayName,
      customerPhone: custPhone,
      status: 'open',
      items: builtItems,
      totalHT,
      totalVAT,
      totalTTC,
      notes: (notes || '').trim(),
      user: getCurrentUser().name,
      userId: getCurrentUser().id,
      convertedInvoiceId: null,
      convertedInvoiceNumber: null,
      convertedAt: null,
      convertedBy: null
    };

    state.proformas.unshift(proforma);
    logAudit('PROFORMA_CREATED', `Création proforma ${proforma.number} (${type === 'credit' ? 'Crédit' : 'Comptant'} · ${custDisplayName}) : ${F.formatMoney(totalTTC, state.settings)}`);
    global.Gestock.EventBus.emit('proforma:created', { proforma });
    notify('proforma:created');
    return proforma;
  }

  function deleteProforma(proformaId) {
    state.proformas = state.proformas || [];
    const idx = state.proformas.findIndex(p => p.id === proformaId);
    if (idx === -1) throw new Error('Proforma introuvable.');
    const removed = state.proformas[idx];
    if (removed.status === 'converted') {
      throw new Error(`Impossible de supprimer la proforma ${removed.number} : elle est déjà liée à la vente ${removed.convertedInvoiceNumber}.`);
    }
    state.proformas.splice(idx, 1);
    logAudit('PROFORMA_DELETED', `Suppression proforma ${removed.number} (${removed.customerName})`);
    notify('proforma:deleted');
    return removed;
  }

  function convertProformaToSale(proformaId, { saleType, customerId, paymentSplits, notes } = {}) {
    state.proformas = state.proformas || [];
    const prf = state.proformas.find(p => p.id === proformaId);
    if (!prf) throw new Error('Proforma introuvable.');
    if (prf.status === 'converted') {
      throw new Error(`Cette proforma a déjà été transformée en vente (${prf.convertedInvoiceNumber}).`);
    }

    const finalType = saleType || prf.saleType || 'cash';
    const finalCustomerId = customerId || prf.customerId || 'cust_walkin';
    if (finalType === 'credit' && (!finalCustomerId || finalCustomerId === 'cust_walkin')) {
      throw new Error('Veuillez sélectionner un client à crédit avant de transformer cette proforma en vente à crédit.');
    }

    const combinedNotes = [
      `Issue de la Proforma ${prf.number}`,
      (notes || prf.notes || '').trim()
    ].filter(Boolean).join(' — ');

    const { invoice } = createSale({
      customerId: finalCustomerId,
      saleType: finalType,
      items: prf.items.map(l => ({
        productId: l.productId,
        qty: l.qty,
        discountPct: l.discountPct || 0,
        unitPriceHT: l.unitPriceHT,
        unitPriceTTC: l.unitPriceTTC
      })),
      paymentSplits: Array.isArray(paymentSplits) ? paymentSplits : [],
      docType: finalType === 'credit' ? 'invoice' : 'ticket',
      notes: combinedNotes
    });

    // Conserver le nom libre sur la facture si vente comptant avec client comptoir
    if (finalType === 'cash' && finalCustomerId === 'cust_walkin' && prf.customerName && prf.customerName !== 'Client Comptoir') {
      invoice.customerName = prf.customerName;
    }

    prf.status = 'converted';
    prf.convertedInvoiceId = invoice.id;
    prf.convertedInvoiceNumber = invoice.number;
    prf.convertedAt = new Date().toISOString();
    prf.convertedBy = getCurrentUser().name;

    logAudit('PROFORMA_CONVERTED', `Transformation proforma ${prf.number} en vente ${invoice.number} (${finalType === 'credit' ? 'Crédit' : 'Comptant'} · ${invoice.customerName})`);
    global.Gestock.EventBus.emit('proforma:converted', { proforma: prf, invoice });
    notify('proforma:converted');
    return { proforma: prf, invoice };
  }

  /* ===================== DÉPENSES & CHARGES (ACHATS & GÉNÉRALES) ===================== */

  function saveExpense({ id, date, type, category, accountCode, label, amount, method, reference, supplierId, customerId, linkedDocType, linkedDocId, beneficiary, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const expType = type === 'purchase' ? 'purchase' : (type === 'client' ? 'client' : 'general');
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel) throw new Error('Le libellé de la dépense est obligatoire.');
    const expAmount = V.roundMoney(Number(amount || 0), dec);
    if (expAmount <= 0) throw new Error('Le montant de la dépense doit être supérieur à 0.');

    const pmObj = state.settings.pos.paymentMethods.find(m => m.id === method) || state.settings.pos.paymentMethods[0];
    let sup = supplierId ? (state.suppliers || []).find(s => s.id === supplierId) : null;
    const cust = customerId ? (state.customers || []).find(c => c.id === customerId && !c.isWalkIn) : null;
    if (expType === 'client' && !cust) {
      throw new Error('Veuillez sélectionner le client concerné par cette dépense.');
    }

    let linkedNum = '';
    if (expType === 'purchase' && linkedDocId) {
      if (linkedDocType === 'po') {
        const po = (state.purchaseOrders || []).find(x => x.id === linkedDocId);
        if (po) {
          linkedNum = po.number;
          if (!sup && po.supplierId) sup = (state.suppliers || []).find(s => s.id === po.supplierId);
        }
      } else if (linkedDocType === 'supplier_invoice') {
        const si = (state.supplierInvoices || []).find(x => x.id === linkedDocId);
        if (si) {
          linkedNum = si.number;
          if (!sup && si.supplierId) sup = (state.suppliers || []).find(s => s.id === si.supplierId);
        }
      }
    }

    const typeLabel = expType === 'purchase' ? 'Achat' : (expType === 'client' ? 'Client' : 'Générale');
    const defaultCat = expType === 'purchase' ? 'Frais accessoires sur achat' : (expType === 'client' ? 'Frais liés au client' : 'Frais généraux');
    const defaultAcc = expType === 'purchase' ? '611' : (expType === 'client' ? '612' : '622');

    state.expenses = state.expenses || [];
    const existing = id ? state.expenses.find(e => e.id === id) : null;
    if (existing) {
      Object.assign(existing, {
        date: date || existing.date,
        type: expType,
        category: String(category || defaultCat).trim(),
        accountCode: String(accountCode || defaultAcc).trim(),
        label: cleanLabel,
        amount: expAmount,
        method: pmObj ? pmObj.id : 'cash',
        methodLabel: pmObj ? pmObj.label : 'Espèces',
        reference: String(reference || '').trim(),
        supplierId: expType === 'purchase' && sup ? sup.id : '',
        supplierName: expType === 'purchase' && sup ? sup.name : '',
        customerId: cust ? cust.id : '',
        customerName: cust ? cust.name : '',
        customerCode: cust ? cust.code : '',
        linkedDocType: expType === 'purchase' ? (linkedDocType || '') : '',
        linkedDocId: expType === 'purchase' ? (linkedDocId || '') : '',
        linkedDocNumber: expType === 'purchase' ? linkedNum : '',
        beneficiary: String(beneficiary || '').trim(),
        notes: String(notes || '').trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: getCurrentUser().name
      });
      logAudit('EXPENSE_UPDATED', `Modification dépense ${existing.number} (${typeLabel}${cust ? ' · ' + cust.name : ''}) : ${cleanLabel} — ${F.formatMoney(expAmount, state.settings)}`);
      notify('expense:updated');
      return existing;
    }

    const expense = {
      id: uid('exp'),
      number: nextNumber('expense'),
      date: date || F.todayISO(),
      timestamp: new Date().toISOString(),
      type: expType,
      category: String(category || defaultCat).trim(),
      accountCode: String(accountCode || defaultAcc).trim(),
      label: cleanLabel,
      amount: expAmount,
      method: pmObj ? pmObj.id : 'cash',
      methodLabel: pmObj ? pmObj.label : 'Espèces',
      reference: String(reference || '').trim(),
      supplierId: expType === 'purchase' && sup ? sup.id : '',
      supplierName: expType === 'purchase' && sup ? sup.name : '',
      customerId: cust ? cust.id : '',
      customerName: cust ? cust.name : '',
      customerCode: cust ? cust.code : '',
      linkedDocType: expType === 'purchase' ? (linkedDocType || '') : '',
      linkedDocId: expType === 'purchase' ? (linkedDocId || '') : '',
      linkedDocNumber: expType === 'purchase' ? linkedNum : '',
      beneficiary: String(beneficiary || '').trim(),
      notes: String(notes || '').trim(),
      user: getCurrentUser().name,
      userId: getCurrentUser().id
    };

    state.expenses.unshift(expense);
    logAudit('EXPENSE_CREATED', `Enregistrement dépense ${expense.number} (${typeLabel}${cust ? ' · ' + cust.name : ''}) : ${cleanLabel} — ${F.formatMoney(expAmount, state.settings)}`);
    global.Gestock.EventBus.emit('expense:created', { expense });
    notify('expense:created');
    return expense;
  }

  function deleteExpense(expenseId) {
    state.expenses = state.expenses || [];
    const idx = state.expenses.findIndex(e => e.id === expenseId);
    if (idx === -1) throw new Error('Dépense introuvable.');
    const removed = state.expenses[idx];
    state.expenses.splice(idx, 1);
    logAudit('EXPENSE_DELETED', `Suppression dépense ${removed.number} (${removed.label} — ${global.Gestock.Format.formatMoney(removed.amount, state.settings)})`);
    notify('expense:deleted');
    return removed;
  }

  /* ===================== ACHATS & COMMANDES FOURNISSEURS ===================== */

  function saveSupplier(data) {
    const isEdit = Boolean(data.id);
    const existing = isEdit ? (state.suppliers || []).find(s => s.id === data.id) : null;
    if (existing) {
      Object.assign(existing, {
        name: (data.name || existing.name).trim(),
        phone: (data.phone || '').trim(),
        email: (data.email || '').trim(),
        address: (data.address || '').trim(),
        taxId: (data.taxId || '').trim(),
        paymentTermDays: Math.max(0, Number(data.paymentTermDays || 30)),
        notes: (data.notes || '').trim()
      });
      logAudit('SUPPLIER_UPDATED', `Mise à jour fournisseur ${existing.name}`);
      notify('supplier:updated');
      return existing;
    }

    state.suppliers = state.suppliers || [];
    const supplier = {
      id: uid('sup'),
      code: (data.code || ('FRN-' + String(state.suppliers.length + 1).padStart(4, '0'))).trim(),
      name: (data.name || 'Nouveau fournisseur').trim(),
      phone: (data.phone || '').trim(),
      email: (data.email || '').trim(),
      address: (data.address || '').trim(),
      taxId: (data.taxId || '').trim(),
      paymentTermDays: Math.max(0, Number(data.paymentTermDays || 30)),
      notes: (data.notes || '').trim()
    };
    state.suppliers.push(supplier);
    logAudit('SUPPLIER_CREATED', `Création fournisseur ${supplier.name} (${supplier.code})`);
    global.Gestock.EventBus.emit('supplier:created', { supplier });
    notify('supplier:created');
    return supplier;
  }

  function createPurchaseOrder({ supplierId, warehouseId, expectedDate, items, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const supplier = (state.suppliers || []).find(s => s.id === supplierId);
    if (!supplier) throw new Error('Veuillez sélectionner un fournisseur.');
    if (!Array.isArray(items) || items.length === 0) throw new Error('Ajoutez au moins un article à la commande.');

    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;

    const prepared = items.map((line) => {
      const prod = state.products.find(p => p.id === line.productId);
      if (!prod) throw new Error('Produit introuvable.');
      const calc = V.computeLineAmounts(line.unitCostHT, line.qty, 0, line.vatRate != null ? line.vatRate : prod.vatRate, dec);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return {
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        qty: Number(line.qty),
        unitCostHT: Number(line.unitCostHT),
        vatRate: Number(line.vatRate != null ? line.vatRate : prod.vatRate),
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC
      };
    });

    const po = {
      id: uid('po'),
      number: nextNumber('po'),
      date: F.todayISO(),
      expectedDate: expectedDate || F.addDaysISO(F.todayISO(), 7),
      receivedDate: '',
      supplierId: supplier.id,
      supplierName: supplier.name,
      warehouseId: warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main',
      status: 'sent', // sent | received | cancelled
      items: prepared,
      totalHT: V.roundMoney(totalHT, dec),
      totalVAT: V.roundMoney(totalVAT, dec),
      totalTTC: V.roundMoney(totalTTC, dec),
      notes: (notes || '').trim(),
      createdBy: getCurrentUser().name
    };

    state.purchaseOrders = state.purchaseOrders || [];
    state.purchaseOrders.unshift(po);
    logAudit('PO_CREATED', `Bon de commande ${po.number} — ${supplier.name} (${F.formatMoney(po.totalTTC, state.settings)})`);
    global.Gestock.EventBus.emit('purchase_order:created', { purchaseOrder: po });
    notify('purchase_order:created');
    return po;
  }

  function updatePurchaseOrder(poId, { supplierId, warehouseId, date, expectedDate, items, notes, reactivate = false }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const po = (state.purchaseOrders || []).find(p => p.id === poId);
    if (!po) throw new Error('Bon de commande introuvable.');

    const supplier = (state.suppliers || []).find(s => s.id === (supplierId || po.supplierId));
    if (!supplier) throw new Error('Veuillez sélectionner un fournisseur.');
    if (!Array.isArray(items) || items.length === 0) throw new Error('Le bon de commande doit contenir au moins un article.');

    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;

    const prepared = items.map((line) => {
      const prod = state.products.find(p => p.id === line.productId);
      if (!prod) throw new Error('Produit introuvable.');
      const qty = Math.max(0.01, Number(line.qty || 0));
      const unitCostHT = Math.max(0, Number(line.unitCostHT || 0));
      const vatRate = Math.max(0, Number(line.vatRate != null ? line.vatRate : prod.vatRate));
      const calc = V.computeLineAmounts(unitCostHT, qty, 0, vatRate, dec);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      return {
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        qty,
        unitCostHT,
        vatRate,
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC
      };
    });

    const newTotalHT = V.roundMoney(totalHT, dec);
    const newTotalVAT = V.roundMoney(totalVAT, dec);
    const newTotalTTC = V.roundMoney(totalTTC, dec);
    const oldTotalTTC = Number(po.totalTTC || 0);
    const oldWh = po.warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';
    const newWh = warehouseId || oldWh;
    const opUser = getCurrentUser().name;

    // Si le bon de commande a déjà été réceptionné, régulariser automatiquement les écarts de stock IAS 2 et la facture fournisseur
    if (po.status === 'received') {
      const oldMap = {};
      (po.items || []).forEach(it => {
        oldMap[it.productId] = (oldMap[it.productId] || 0) + Number(it.qty || 0);
      });
      const newMap = {};
      const newCostMap = {};
      prepared.forEach(it => {
        newMap[it.productId] = (newMap[it.productId] || 0) + Number(it.qty || 0);
        newCostMap[it.productId] = it.unitCostHT;
      });

      const allPids = new Set([...Object.keys(oldMap), ...Object.keys(newMap)]);
      // Vérifier le stock disponible en cas de baisse de quantité
      for (const pid of allPids) {
        const delta = (newMap[pid] || 0) - (oldMap[pid] || 0);
        if (delta < 0 && !state.settings.pos.allowNegativeStock) {
          const prod = state.products.find(p => p.id === pid);
          if (prod && prod.stockQty < Math.abs(delta)) {
            throw new Error(`Stock insuffisant pour réduire "${prod.name}" de ${Math.abs(delta)} u. (stock actuel : ${prod.stockQty}).`);
          }
        }
      }

      allPids.forEach((pid) => {
        const oldQty = oldMap[pid] || 0;
        const newQty = newMap[pid] || 0;
        const delta = newQty - oldQty;

        // Si l'entrepôt a changé pour les quantités déjà présentes, réaffecter entre sites
        if (oldWh !== newWh) {
          const commonQty = Math.min(oldQty, newQty);
          const prod = state.products.find(p => p.id === pid);
          if (prod && commonQty > 0) {
            prod.warehouseStock = prod.warehouseStock || {};
            prod.warehouseStock[oldWh] = Math.max(0, Number(prod.warehouseStock[oldWh] || 0) - commonQty);
            prod.warehouseStock[newWh] = Number(prod.warehouseStock[newWh] || 0) + commonQty;
          }
        }

        if (delta > 0) {
          recordStockMovement({
            productId: pid,
            type: 'IN',
            qty: delta,
            unitCostHT: newCostMap[pid],
            reason: `Modification BCF réceptionné ${po.number} (+${delta} u.)`,
            refDoc: po.number,
            warehouseId: newWh,
            user: opUser
          });
        } else if (delta < 0) {
          recordStockMovement({
            productId: pid,
            type: 'OUT',
            qty: Math.abs(delta),
            reason: `Modification BCF réceptionné ${po.number} (−${Math.abs(delta)} u.)`,
            refDoc: po.number,
            warehouseId: oldWh,
            user: opUser
          });
        }
      });

      // Synchroniser la facture fournisseur générée pour ce BCF si existante
      const linkedSInv = (state.supplierInvoices || []).find(si => si.poNumber === po.number);
      if (linkedSInv) {
        linkedSInv.supplierId = supplier.id;
        linkedSInv.supplierName = supplier.name;
        linkedSInv.totalHT = newTotalHT;
        linkedSInv.totalVAT = newTotalVAT;
        linkedSInv.totalTTC = newTotalTTC;
        linkedSInv.balanceDue = Math.max(0, V.roundMoney(newTotalTTC - Number(linkedSInv.amountPaid || 0), dec));
        linkedSInv.status = linkedSInv.balanceDue <= 0 ? 'paid' : (Number(linkedSInv.amountPaid || 0) > 0 ? 'partial' : 'unpaid');
      }
    }

    if (po.status === 'cancelled' && reactivate) {
      po.status = 'sent';
    }

    po.supplierId = supplier.id;
    po.supplierName = supplier.name;
    po.warehouseId = newWh;
    if (date) po.date = date;
    po.expectedDate = expectedDate || po.expectedDate;
    po.items = prepared;
    po.totalHT = newTotalHT;
    po.totalVAT = newTotalVAT;
    po.totalTTC = newTotalTTC;
    po.notes = (notes != null ? String(notes) : po.notes || '').trim();
    po.updatedAt = new Date().toISOString();
    po.updatedBy = opUser;

    logAudit(
      'PO_UPDATED',
      `Modification bon de commande ${po.number} (${po.status}) — ${supplier.name} : ${F.formatMoney(oldTotalTTC, state.settings)} → ${F.formatMoney(newTotalTTC, state.settings)}`
    );
    global.Gestock.EventBus.emit('purchase_order:updated', { purchaseOrder: po });
    notify('purchase_order:updated');
    return po;
  }

  function receivePurchaseOrder(poId, { lotPrefix = '', expiryDate = '', warehouseId = '' } = {}) {
    const F = global.Gestock.Format;
    const po = (state.purchaseOrders || []).find(p => p.id === poId);
    if (!po) throw new Error('Bon de commande introuvable.');
    if (po.status === 'received') throw new Error('Cette commande a déjà été réceptionnée.');
    if (po.status === 'cancelled') throw new Error('Impossible de réceptionner une commande annulée.');

    const targetWh = warehouseId || po.warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';
    const user = getCurrentUser().name;

    po.items.forEach((it, idx) => {
      const lotNum = lotPrefix ? `${lotPrefix}-${idx + 1}` : `LOT-${po.number.slice(-4)}-${idx + 1}`;
      recordStockMovement({
        productId: it.productId,
        type: 'IN',
        qty: it.qty,
        unitCostHT: it.unitCostHT,
        reason: `Réception achat ${po.supplierName}`,
        refDoc: po.number,
        warehouseId: targetWh,
        lotNumber: lotNum,
        expiryDate: expiryDate || '',
        user
      });
    });

    po.status = 'received';
    po.receivedDate = F.todayISO();
    po.receivedBy = user;

    // Création automatique de la facture fournisseur dans le compte fournisseur (401)
    const supplier = (state.suppliers || []).find(s => s.id === po.supplierId);
    const termDays = (supplier && supplier.paymentTermDays != null) ? supplier.paymentTermDays : 30;
    state.supplierInvoices = state.supplierInvoices || [];
    const autoSInv = {
      id: uid('sinv'),
      number: nextNumber('supplierInvoice'),
      supplierRef: po.number,
      date: F.todayISO(),
      dueDate: F.addDaysISO(F.todayISO(), termDays),
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      poNumber: po.number,
      totalHT: po.totalHT,
      vatRate: state.settings.finance.defaultVatRate,
      totalVAT: po.totalVAT,
      totalTTC: po.totalTTC,
      amountPaid: 0,
      balanceDue: po.totalTTC,
      status: 'unpaid',
      notes: `Facture générée automatiquement à la réception de ${po.number}`
    };
    state.supplierInvoices.unshift(autoSInv);

    logAudit('PO_RECEIVED', `Réception commande ${po.number} (${po.items.length} ligne(s), stock IAS 2 & facture fournisseur ${autoSInv.number} créés)`);
    global.Gestock.EventBus.emit('purchase_order:received', { purchaseOrder: po, supplierInvoice: autoSInv });
    notify('purchase_order:received');
    return po;
  }

  function cancelPurchaseOrder(poId) {
    const po = (state.purchaseOrders || []).find(p => p.id === poId);
    if (!po || po.status === 'received') return false;
    po.status = 'cancelled';
    logAudit('PO_CANCELLED', `Annulation commande fournisseur ${po.number}`);
    notify('purchase_order:cancelled');
    return true;
  }

  /* ===================== VERSEMENTS & ÉCARTS DE CAISSE PAR OPÉRATEUR ===================== */

  function getCashierReconciliation({ dateFrom = '', dateTo = '' } = {}) {
    const inRange = (d) => {
      if (!d) return true;
      const iso = d.slice(0, 10);
      if (dateFrom && iso < dateFrom) return false;
      if (dateTo && iso > dateTo) return false;
      return true;
    };

    const map = {};
    const touch = (userName) => {
      const key = (userName || 'Opérateur Caisse').trim();
      if (!map[key]) {
        const uObj = (state.users || []).find(u => u.name === key);
        const roleKey = uObj ? uObj.role : 'cashier';
        map[key] = {
          user: key,
          role: roleKey,
          roleLabel: (ROLE_DEFINITIONS[roleKey] || {}).label || 'Opérateur',
          collectedTotal: 0,
          collectedCash: 0,
          collectedOther: 0,
          paymentsCount: 0,
          depositedTotal: 0,
          depositsCount: 0,
          variance: 0
        };
      }
      return map[key];
    };

    // Inclure tous les utilisateurs ayant le droit d'encaisser ou ayant une activité
    (state.users || []).forEach(u => {
      if (['admin', 'manager', 'cashier'].includes(u.role)) touch(u.name);
    });

    (state.payments || []).filter(p => inRange(p.date)).forEach(p => {
      const rec = touch(p.user || 'Ibrahima Koné');
      const amt = Number(p.amount || 0);
      rec.collectedTotal += amt;
      if (p.method === 'cash') rec.collectedCash += amt;
      else rec.collectedOther += amt;
      rec.paymentsCount += 1;
    });

    (state.cashDeposits || []).filter(d => inRange(d.date)).forEach(d => {
      const rec = touch(d.user);
      rec.depositedTotal += Number(d.amountDeposited || 0);
      rec.depositsCount += 1;
    });

    let totalCollected = 0, totalDeposited = 0, totalShortage = 0, totalSurplus = 0;
    const rows = Object.values(map).map(r => {
      r.variance = r.depositedTotal - r.collectedTotal; // < 0 = manquant, > 0 = excédent, 0 = conforme
      r.status = r.variance < 0 ? 'shortage' : (r.variance > 0 ? 'surplus' : 'balanced');
      totalCollected += r.collectedTotal;
      totalDeposited += r.depositedTotal;
      if (r.variance < 0) totalShortage += Math.abs(r.variance);
      if (r.variance > 0) totalSurplus += r.variance;
      return r;
    }).filter(r => r.collectedTotal > 0 || r.depositedTotal > 0 || r.role === 'cashier')
      .sort((a, b) => a.variance - b.variance); // Manquants en premier pour visibilité immédiate

    return {
      rows,
      totalCollected,
      totalDeposited,
      netVariance: totalDeposited - totalCollected,
      totalShortage,
      totalSurplus
    };
  }

  function recordCashDeposit({ user, date, amountDeposited, method, reference, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    if (!user || !user.trim()) throw new Error('Veuillez sélectionner la personne ayant tenu la caisse.');
    const depAmt = V.roundMoney(Number(amountDeposited || 0), dec);
    if (depAmt < 0) throw new Error('Le montant versé ne peut pas être négatif.');

    const depDate = date || F.todayISO();
    // Calculer le cumul encaissé & déjà versé jusqu'à cette date pour déterminer l'écart instantané
    const recon = getCashierReconciliation({});
    const person = recon.rows.find(r => r.user === user.trim()) || { collectedTotal: 0, depositedTotal: 0 };
    const remainingExpected = person.collectedTotal - person.depositedTotal;
    const instantVariance = V.roundMoney(depAmt - remainingExpected, dec);

    const deposit = {
      id: uid('dep'),
      number: nextNumber('cashDeposit'),
      date: depDate,
      timestamp: new Date().toISOString(),
      user: user.trim(),
      amountDeposited: depAmt,
      expectedAtDate: remainingExpected,
      variance: instantVariance,
      method: (method || 'Remise Coffre Espèces').trim(),
      reference: (reference || '').trim(),
      recordedBy: getCurrentUser().name,
      notes: (notes || '').trim()
    };

    state.cashDeposits = state.cashDeposits || [];
    state.cashDeposits.unshift(deposit);
    logAudit('CASH_DEPOSIT', `Versement caisse ${deposit.number} de ${deposit.user} : ${F.formatMoney(depAmt, state.settings)} (Écart : ${instantVariance >= 0 ? '+' : ''}${F.formatMoney(instantVariance, state.settings)})`);
    global.Gestock.EventBus.emit('cash_deposit:recorded', { deposit });
    notify('cash_deposit:recorded');
    return deposit;
  }

  function deleteCashDeposit(depositId) {
    state.cashDeposits = state.cashDeposits || [];
    const idx = state.cashDeposits.findIndex(d => d.id === depositId);
    if (idx === -1) throw new Error('Versement introuvable.');
    const removed = state.cashDeposits.splice(idx, 1)[0];
    logAudit('CASH_DEPOSIT_DELETED', `Suppression versement ${removed.number} (${removed.user})`);
    notify('cash_deposit:deleted');
    return removed;
  }

  /* ===================== COMPTES FOURNISSEURS, RÈGLEMENTS & RELANCES ÉCHÉANCES ===================== */

  function createSupplierInvoice({ supplierId, supplierRef, date, dueDate, totalHT, vatRate, totalTTC, poNumber, notes }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    const supplier = (state.suppliers || []).find(s => s.id === supplierId);
    if (!supplier) throw new Error('Veuillez sélectionner un fournisseur.');

    const rate = Number(vatRate != null ? vatRate : state.settings.finance.defaultVatRate);
    const ht = V.roundMoney(Math.max(0, Number(totalHT || 0)), dec);
    const ttc = totalTTC != null && Number(totalTTC) > 0 ? V.roundMoney(Number(totalTTC), dec) : V.ttcFromHt(ht, rate, dec);
    const vat = Math.max(0, V.roundMoney(ttc - ht, dec));
    if (ttc <= 0) throw new Error('Le montant TTC de la facture fournisseur doit être supérieur à 0.');

    const invDate = date || F.todayISO();
    const invDue = dueDate || F.addDaysISO(invDate, supplier.paymentTermDays || 30);

    const sinv = {
      id: uid('sinv'),
      number: nextNumber('supplierInvoice'),
      supplierRef: (supplierRef || '').trim(),
      date: invDate,
      dueDate: invDue,
      supplierId: supplier.id,
      supplierName: supplier.name,
      poNumber: (poNumber || '').trim(),
      totalHT: ht,
      vatRate: rate,
      totalVAT: vat,
      totalTTC: ttc,
      amountPaid: 0,
      balanceDue: ttc,
      status: 'unpaid',
      notes: (notes || '').trim(),
      createdBy: getCurrentUser().name
    };

    state.supplierInvoices = state.supplierInvoices || [];
    state.supplierInvoices.unshift(sinv);
    logAudit('SUPPLIER_INV_CREATED', `Facture fournisseur ${sinv.number} (${supplier.name}) : ${F.formatMoney(ttc, state.settings)} · Éch. ${F.formatDate(invDue)}`);
    global.Gestock.EventBus.emit('supplier_invoice:created', { supplierInvoice: sinv });
    notify('supplier_invoice:created');
    return sinv;
  }

  function deleteSupplierInvoice(invoiceId) {
    state.supplierInvoices = state.supplierInvoices || [];
    const idx = state.supplierInvoices.findIndex(i => i.id === invoiceId);
    if (idx === -1) throw new Error('Facture fournisseur introuvable.');
    const removed = state.supplierInvoices.splice(idx, 1)[0];
    state.supplierPayments = (state.supplierPayments || []).filter(p => {
      const allocs = p.allocations || [];
      if (!allocs.some(a => a.invoiceId === removed.id)) return true;
      if (allocs.length === 1) return false;
      p.allocations = allocs.filter(a => a.invoiceId !== removed.id);
      p.amount = p.allocations.reduce((s, a) => s + Number(a.amount || 0), 0);
      return p.amount > 0;
    });
    logAudit('SUPPLIER_INV_DELETED', `Suppression facture fournisseur ${removed.number} (${removed.supplierName})`);
    notify('supplier_invoice:deleted');
    return removed;
  }

  function recordSupplierPayment({ supplierId, amount, method, reference, date, notes, allocations }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;
    const supplier = (state.suppliers || []).find(s => s.id === supplierId);
    if (!supplier) throw new Error('Fournisseur introuvable.');

    const payAmount = V.roundMoney(Number(amount || 0), dec);
    if (payAmount <= 0) throw new Error('Le montant du règlement doit être supérieur à 0.');

    state.supplierInvoices = state.supplierInvoices || [];
    const appliedAllocations = [];

    if (Array.isArray(allocations) && allocations.length > 0) {
      allocations.forEach(alloc => {
        const inv = state.supplierInvoices.find(i => i.id === alloc.invoiceId && i.supplierId === supplierId);
        const take = V.roundMoney(Math.min(Number(alloc.amount || 0), inv ? inv.balanceDue : 0), dec);
        if (inv && take > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + take, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: take });
        }
      });
    } else {
      // Imputation FIFO automatique sur les factures les plus proches / échues d'abord
      const open = state.supplierInvoices
        .filter(i => i.supplierId === supplierId && i.balanceDue > 0)
        .sort((a, b) => (a.dueDate + a.number).localeCompare(b.dueDate + b.number));
      let rem = payAmount;
      for (const inv of open) {
        if (rem <= 0) break;
        const take = V.roundMoney(Math.min(rem, inv.balanceDue), dec);
        if (take > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + take, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: take });
          rem = V.roundMoney(rem - take, dec);
        }
      }
    }

    const pmObj = state.settings.pos.paymentMethods.find(m => m.id === method) || state.settings.pos.paymentMethods[0];
    const payment = {
      id: uid('spay'),
      receiptNumber: nextNumber('supplierPayment'),
      date: date || F.todayISO(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      amount: payAmount,
      method: pmObj ? pmObj.id : 'transfer',
      methodLabel: pmObj ? pmObj.label : 'Virement Bancaire',
      reference: (reference || '').trim(),
      allocations: appliedAllocations,
      user: getCurrentUser().name,
      notes: (notes || '').trim()
    };

    state.supplierPayments = state.supplierPayments || [];
    state.supplierPayments.unshift(payment);
    logAudit('SUPPLIER_PAYMENT', `Règlement fournisseur ${payment.receiptNumber} (${supplier.name}) : ${F.formatMoney(payAmount, state.settings)}`);
    global.Gestock.EventBus.emit('supplier_payment:recorded', { payment, supplier });
    notify('supplier_payment:recorded');
    return payment;
  }

  function updateSupplierPayment(paymentId, { amount, method, reference, date, notes, targetInvoiceId }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const payment = (state.supplierPayments || []).find(p => p.id === paymentId);
    if (!payment) throw new Error('Règlement fournisseur introuvable.');

    const newAmount = V.roundMoney(Number(amount || 0), dec);
    if (newAmount <= 0) throw new Error('Le montant du règlement doit être supérieur à 0.');

    const oldAmount = payment.amount;
    const oldMethod = payment.methodLabel;
    state.supplierInvoices = state.supplierInvoices || [];

    // 1. Annuler les anciennes imputations sur les factures fournisseurs
    (payment.allocations || []).forEach((alloc) => {
      const inv = state.supplierInvoices.find(i => i.id === alloc.invoiceId);
      if (inv) {
        inv.amountPaid = Math.max(0, V.roundMoney(inv.amountPaid - Number(alloc.amount || 0), dec));
        inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
        inv.status = inv.balanceDue <= 0 ? 'paid' : (inv.amountPaid > 0 ? 'partial' : 'unpaid');
      }
    });

    // 2. Réimputer le nouveau montant
    const appliedAllocations = [];
    let rem = newAmount;

    if (targetInvoiceId && targetInvoiceId !== 'AUTO_FIFO') {
      const targetInv = state.supplierInvoices.find(i => i.id === targetInvoiceId && i.supplierId === payment.supplierId);
      if (targetInv && targetInv.balanceDue > 0) {
        const take = V.roundMoney(Math.min(rem, targetInv.balanceDue), dec);
        if (take > 0) {
          targetInv.amountPaid = V.roundMoney(targetInv.amountPaid + take, dec);
          targetInv.balanceDue = Math.max(0, V.roundMoney(targetInv.totalTTC - targetInv.amountPaid, dec));
          targetInv.status = targetInv.balanceDue <= 0 ? 'paid' : 'partial';
          appliedAllocations.push({ invoiceId: targetInv.id, invoiceNumber: targetInv.number, amount: take });
          rem = V.roundMoney(rem - take, dec);
        }
      }
    }

    if (rem > 0) {
      const open = state.supplierInvoices
        .filter(i => i.supplierId === payment.supplierId && i.balanceDue > 0)
        .sort((a, b) => (a.dueDate + a.number).localeCompare(b.dueDate + b.number));

      for (const inv of open) {
        if (rem <= 0) break;
        const take = V.roundMoney(Math.min(rem, inv.balanceDue), dec);
        if (take > 0) {
          inv.amountPaid = V.roundMoney(inv.amountPaid + take, dec);
          inv.balanceDue = Math.max(0, V.roundMoney(inv.totalTTC - inv.amountPaid, dec));
          inv.status = inv.balanceDue <= 0 ? 'paid' : 'partial';
          const ex = appliedAllocations.find(a => a.invoiceId === inv.id);
          if (ex) ex.amount = V.roundMoney(ex.amount + take, dec);
          else appliedAllocations.push({ invoiceId: inv.id, invoiceNumber: inv.number, amount: take });
          rem = V.roundMoney(rem - take, dec);
        }
      }
    }

    const pmObj = state.settings.pos.paymentMethods.find(m => m.id === method) || state.settings.pos.paymentMethods[0];
    payment.date = date || payment.date;
    payment.amount = newAmount;
    payment.method = pmObj ? pmObj.id : payment.method;
    payment.methodLabel = pmObj ? pmObj.label : payment.methodLabel;
    payment.reference = (reference != null ? String(reference) : payment.reference || '').trim();
    payment.notes = (notes != null ? String(notes) : payment.notes || '').trim();
    payment.allocations = appliedAllocations;
    payment.updatedAt = new Date().toISOString();
    payment.updatedBy = getCurrentUser().name;

    logAudit(
      'SUPPLIER_PAYMENT_UPDATED',
      `Modification règlement fournisseur ${payment.receiptNumber} (${payment.supplierName}) : ${F.formatMoney(oldAmount, state.settings)} (${oldMethod}) → ${F.formatMoney(newAmount, state.settings)} (${payment.methodLabel})`
    );
    global.Gestock.EventBus.emit('supplier_payment:updated', { payment });
    notify('supplier_payment:updated');
    return payment;
  }

  function getSupplierSummary(supplierId) {
    const F = global.Gestock.Format;
    const today = F.todayISO();
    const soonLimit = F.addDaysISO(today, 7);
    const supplier = (state.suppliers || []).find(s => s.id === supplierId);
    const invoices = (state.supplierInvoices || [])
      .filter(i => i.supplierId === supplierId)
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
    const payments = (state.supplierPayments || [])
      .filter(p => p.supplierId === supplierId)
      .sort((a, b) => (b.date + b.receiptNumber).localeCompare(a.date + a.receiptNumber));

    let totalInvoiced = 0, totalPaid = 0, balanceDue = 0, overdueAmount = 0, overdueCount = 0, dueSoonCount = 0, unpaidCount = 0;
    invoices.forEach(inv => {
      totalInvoiced += Number(inv.totalTTC || 0);
      totalPaid += Number(inv.amountPaid || 0);
      const due = Math.max(0, Number(inv.balanceDue || 0));
      balanceDue += due;
      if (due > 0) {
        unpaidCount += 1;
        if (inv.dueDate && inv.dueDate < today) {
          overdueAmount += due;
          overdueCount += 1;
        } else if (inv.dueDate && inv.dueDate <= soonLimit) {
          dueSoonCount += 1;
        }
      }
    });

    return { supplier, invoices, payments, totalInvoiced, totalPaid, balanceDue, overdueAmount, overdueCount, dueSoonCount, unpaidCount };
  }

  function getSupplierLedger(supplierId) {
    const entries = [];
    (state.supplierInvoices || []).filter(i => i.supplierId === supplierId).forEach(inv => {
      entries.push({
        date: inv.date,
        sortKey: inv.date + '_1_' + inv.number,
        type: 'invoice',
        ref: inv.number,
        label: `Facture fournisseur ${inv.supplierRef ? '(' + inv.supplierRef + ') ' : ''}— Éch. ${global.Gestock.Format.formatDate(inv.dueDate)}`,
        credit: Number(inv.totalTTC || 0), // Compte 401 : Facture au Crédit
        debit: 0
      });
    });
    (state.supplierPayments || []).filter(p => p.supplierId === supplierId).forEach(p => {
      const allocTxt = (p.allocations || []).map(a => a.invoiceNumber).join(', ');
      entries.push({
        date: p.date,
        sortKey: p.date + '_2_' + p.receiptNumber,
        type: 'payment',
        ref: p.receiptNumber,
        label: `Règlement ${p.methodLabel}${p.reference ? ' (' + p.reference + ')' : ''}${allocTxt ? ' — ' + allocTxt : ''}`,
        credit: 0,
        debit: Number(p.amount || 0) // Compte 401 : Règlement au Débit
      });
    });

    entries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    let running = 0;
    return entries.map(e => {
      running = running + e.credit - e.debit; // Solde dû fournisseur
      return { ...e, balance: running };
    });
  }

  function recordSupplierReminder({ invoiceId, channel, note, newDueDate }) {
    const F = global.Gestock.Format;
    const inv = (state.supplierInvoices || []).find(i => i.id === invoiceId);
    if (!inv) throw new Error('Facture fournisseur introuvable.');

    let dueChangeText = '';
    if (newDueDate && newDueDate !== inv.dueDate) {
      dueChangeText = ` (Échéance reportée du ${F.formatDate(inv.dueDate)} au ${F.formatDate(newDueDate)})`;
      inv.dueDate = newDueDate;
    }

    const reminder = {
      id: uid('srem'),
      date: F.todayISO(),
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      supplierId: inv.supplierId,
      supplierName: inv.supplierName,
      channel: channel || 'Relance interne',
      note: ((note || 'Relance sur facture échue').trim()) + dueChangeText,
      user: getCurrentUser().name
    };

    state.supplierReminders = state.supplierReminders || [];
    state.supplierReminders.unshift(reminder);
    logAudit('SUPPLIER_REMINDER', `Relance échéance ${inv.number} (${inv.supplierName}) via ${reminder.channel}${dueChangeText}`);
    global.Gestock.EventBus.emit('supplier:reminder_recorded', { reminder, supplierInvoice: inv });
    notify('supplier:reminder_recorded');
    return reminder;
  }

  /* ===================== AVOIRS & RETOURS CLIENTS ===================== */

  function createCreditNote({ invoiceId, items, reason, restock = true, warehouseId }) {
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const dec = state.settings.finance.decimals;

    const inv = state.invoices.find(i => i.id === invoiceId);
    if (!inv) throw new Error('Facture d\'origine introuvable.');
    if (!Array.isArray(items) || items.length === 0) throw new Error('Sélectionnez au moins un article à retourner.');

    let totalHT = 0;
    let totalVAT = 0;
    let totalTTC = 0;
    const prepared = [];

    items.forEach((ret) => {
      const qty = Math.max(0, Number(ret.qty || 0));
      if (qty <= 0) return;
      const origLine = inv.items.find(l => l.productId === ret.productId);
      if (!origLine) return;
      const safeQty = Math.min(qty, origLine.qty);
      const calc = V.computeLineAmounts(origLine.unitPriceHT, safeQty, origLine.discountPct || 0, origLine.vatRate, dec);
      totalHT += calc.netHT;
      totalVAT += calc.vatAmount;
      totalTTC += calc.totalTTC;
      prepared.push({
        productId: origLine.productId,
        sku: origLine.sku,
        name: origLine.name,
        qty: safeQty,
        unitPriceHT: origLine.unitPriceHT,
        unitCostHT: origLine.unitCostHT,
        vatRate: origLine.vatRate,
        netHT: calc.netHT,
        vatAmount: calc.vatAmount,
        totalTTC: calc.totalTTC
      });
    });

    if (prepared.length === 0) throw new Error('Aucune quantité valide sélectionnée.');

    const cnNumber = nextNumber('creditNote');
    const user = getCurrentUser().name;
    const whId = warehouseId || inv.warehouseId || state.settings.pos.defaultWarehouseId || 'wh_main';

    // Réintégration optionnelle en stock IAS 2
    if (restock) {
      prepared.forEach((it) => {
        recordStockMovement({
          productId: it.productId,
          type: 'IN',
          qty: it.qty,
          unitCostHT: it.unitCostHT,
          reason: `Retour client (${cnNumber} / ${inv.number})`,
          refDoc: cnNumber,
          warehouseId: whId,
          user
        });
      });
    }

    const totalTTCRounded = V.roundMoney(totalTTC, dec);
    // Déduction automatique sur le solde dû de la facture d'origine
    const appliedToInvoice = Math.min(Number(inv.balanceDue || 0), totalTTCRounded);
    inv.creditedAmount = V.roundMoney(Number(inv.creditedAmount || 0) + totalTTCRounded, dec);
    inv.balanceDue = Math.max(0, V.roundMoney(Number(inv.balanceDue || 0) - appliedToInvoice, dec));
    if (inv.balanceDue <= 0) inv.status = 'paid';

    const creditNote = {
      id: uid('cn'),
      number: cnNumber,
      date: F.todayISO(),
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      customerId: inv.customerId,
      customerName: inv.customerName,
      reason: (reason || 'Retour marchandise client').trim(),
      restock: Boolean(restock),
      items: prepared,
      totalHT: V.roundMoney(totalHT, dec),
      totalVAT: V.roundMoney(totalVAT, dec),
      totalTTC: totalTTCRounded,
      appliedToInvoice,
      refundDue: Math.max(0, V.roundMoney(totalTTCRounded - appliedToInvoice, dec)),
      user
    };

    state.creditNotes = state.creditNotes || [];
    state.creditNotes.unshift(creditNote);
    logAudit('CREDIT_NOTE_CREATED', `Avoir ${cnNumber} sur ${inv.number} — ${F.formatMoney(totalTTCRounded, state.settings)} (Réintégration stock: ${restock ? 'Oui' : 'Non'})`);
    global.Gestock.EventBus.emit('credit_note:created', { creditNote, invoice: inv });
    notify('credit_note:created');
    return creditNote;
  }

  /* ===================== MULTI-UTILISATEURS & RÔLES ===================== */

  function switchUser(userId, pin) {
    const user = (state.users || []).find(u => u.id === userId && u.active !== false);
    if (!user) throw new Error('Utilisateur introuvable ou désactivé.');
    if (user.pin && String(pin || '') !== String(user.pin)) {
      throw new Error('Code PIN incorrect.');
    }
    state.currentUserId = user.id;
    setLocalUserId(user.id);
    logAudit('SESSION_SWITCH', `Connexion session ${user.name} (${ROLE_DEFINITIONS[user.role].label})`);
    global.Gestock.EventBus.emit('user:switched', { user });
    notify('user:switched');
    return user;
  }

  function saveUser(data) {
    const F = global.Gestock.Format;
    state.users = state.users || [];
    const existing = data.id ? state.users.find(u => u.id === data.id) : null;
    if (existing) {
      Object.assign(existing, {
        name: (data.name || existing.name).trim(),
        login: (data.login || existing.login).trim(),
        role: data.role || existing.role,
        pin: (data.pin != null && String(data.pin).trim() !== '') ? String(data.pin).trim() : existing.pin,
        email: (data.email || '').trim(),
        active: data.active !== false
      });
      logAudit('USER_UPDATED', `Modification compte ${existing.name} (${existing.role})`);
      notify('user:updated');
      return existing;
    }

    const user = {
      id: uid('usr'),
      name: (data.name || 'Nouvel utilisateur').trim(),
      login: (data.login || ('user' + (state.users.length + 1))).trim(),
      role: data.role || 'cashier',
      pin: String(data.pin || '0000').trim(),
      email: (data.email || '').trim(),
      active: true,
      createdAt: F.todayISO()
    };
    state.users.push(user);
    logAudit('USER_CREATED', `Création utilisateur ${user.name} (${ROLE_DEFINITIONS[user.role].label})`);
    notify('user:created');
    return user;
  }

  function deleteUser(userId) {
    if (userId === state.currentUserId) throw new Error('Impossible de supprimer l\'utilisateur actuellement connecté.');
    const admins = state.users.filter(u => u.role === 'admin' && u.id !== userId);
    const target = state.users.find(u => u.id === userId);
    if (target && target.role === 'admin' && admins.length === 0) {
      throw new Error('Il doit rester au moins un Administrateur actif.');
    }
    state.users = state.users.filter(u => u.id !== userId);
    logAudit('USER_DELETED', `Suppression utilisateur ${target ? target.name : userId}`);
    notify('user:deleted');
    return true;
  }

  /* ===================== PARAMÈTRES GÉNÉRAUX ===================== */

  function updateSettings(section, partial) {
    if (!state.settings[section]) state.settings[section] = {};
    state.settings[section] = Object.assign({}, state.settings[section], partial);

    // Si le taux de TVA par défaut ou la décimale change, garder cohérence
    if (section === 'finance') {
      const V = global.Gestock.Valuation;
      const dec = state.settings.finance.decimals;
      state.products.forEach((p) => {
        p.salePriceTTC = V.ttcFromHt(p.salePriceHT, p.vatRate, dec);
      });
    }

    global.Gestock.EventBus.emit('settings:updated', { section, settings: state.settings });
    notify('settings:updated');
    return state.settings;
  }

  function replaceState(newState) {
    if (!newState || !newState.settings || !Array.isArray(newState.products)) {
      throw new Error('Fichier de sauvegarde invalide.');
    }
    state = newState;
    notify('state:imported');
  }

  function resetToDemo() {
    state = global.Gestock.Defaults.createDemoState();
    notify('state:reset_demo');
  }

  function resetToEmpty() {
    state = global.Gestock.Defaults.createEmptyState();
    notify('state:reset_empty');
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Store = {
    PERMISSION_CATALOG,
    ROLE_DEFINITIONS,
    init,
    getState,
    subscribe,
    getCurrentUser,
    getRolePermissions,
    updateRolePermissions,
    hasPermission,
    logAudit,
    getActiveProducts,
    getDormantProducts,
    getSaleWarehouse,
    hasProductOperations,
    saveProduct,
    deleteProduct,
    setProductDormant,
    reactivateProduct,
    bulkAssignProducts,
    mergeProducts,
    importProductsBatch,
    saveWarehouse,
    setSaleWarehouse,
    createStockTransfer,
    recordStockMovement,
    transferStock,
    validateInventory,
    saveCustomer,
    getCustomerSummary,
    getCustomerLedger,
    getAgingReport,
    normalizePhoneKey,
    isAdminUser,
    getPhoneClientsDirectory,
    getClientProfileByPhone,
    searchClientsByPhone,
    getHeldSales,
    holdSale,
    recallHeldSale,
    deleteHeldSale,
    createSale,
    updateSale,
    deleteSale,
    recordPayment,
    updatePayment,
    saveProforma,
    deleteProforma,
    convertProformaToSale,
    saveExpense,
    deleteExpense,
    createStockCorrection,
    deleteStockCorrection,
    getProductStockHistory,
    saveSupplier,
    createPurchaseOrder,
    updatePurchaseOrder,
    receivePurchaseOrder,
    cancelPurchaseOrder,
    getCashierReconciliation,
    recordCashDeposit,
    deleteCashDeposit,
    createSupplierInvoice,
    deleteSupplierInvoice,
    recordSupplierPayment,
    updateSupplierPayment,
    getSupplierSummary,
    getSupplierLedger,
    recordSupplierReminder,
    createCreditNote,
    switchUser,
    saveUser,
    deleteUser,
    updateSettings,
    applyRemoteState,
    replaceState,
    resetToDemo,
    resetToEmpty
  };
})(window);
