/**
 * GeStock Pro — Centre d'États & Impressions A4 Normalisées
 * 3 Familles complètes : Gestion de Stock (IAS 2), Comptabilité (SYSCOHADA / IFRS),
 * et Performance des Opérateurs & Utilisateurs.
 */
(function (global) {
  'use strict';

  const filters = {
    family: 'stock', // 'stock' | 'accounting' | 'operators'
    reportId: 'stock_valuation',
    dateFrom: '',
    dateTo: '',
    productId: '',
    // Critères du Listing Produits Multi-Critères
    lstIncludeStock: true,
    lstShowCost: false,
    lstShowBarcode: false,
    lstStockLevel: 'ALL', // 'ALL' | 'in_stock' | 'out' | 'low' | 'normal' | 'over'
    lstDormantMode: 'active', // 'active' | 'all' | 'dormant'
    lstGroupBy: 'location', // 'none' | 'location' | 'family' | 'category' | 'supplier' | 'stock_level' | 'brand'
    lstCategory: 'ALL',
    lstFamily: 'ALL',
    lstLocation: 'ALL',
    lstSupplier: 'ALL',
    lstSort: 'name' // 'name' | 'sku' | 'price_desc' | 'stock_asc' | 'stock_desc' | 'value_desc'
  };

  const CATALOG = [
    // A. GESTION DE STOCK
    { id: 'stock_custom_listing', family: 'stock', title: 'Listing Produits Multi-Critères Personnalisable', desc: 'Catalogue / listing A4 avec ou sans stock, filtre par niveau de stock et regroupement (emplacement, famille, catégorie, fournisseur, marque).' },
    { id: 'stock_valuation', family: 'stock', title: 'État Général du Stock & Valorisation IAS 2', desc: 'Tous produits, quantités, CUMP, valeur CUMP vs FIFO, valeur de vente et marge potentielle.' },
    { id: 'stock_alerts', family: 'stock', title: 'État des Alertes & Réapprovisionnement', desc: 'Produits sous le seuil minimum ou en rupture avec quantités recommandées et coût estimé.' },
    { id: 'stock_movements', family: 'stock', title: 'Journal des Mouvements de Stock', desc: 'Toutes les entrées, sorties, ventes, corrections et transferts sur la période.' },
    { id: 'stock_product_card', family: 'stock', title: 'Fiche de Stock Chronologique Produit', desc: 'Historique complet d\'un produit de l\'ouverture jusqu\'au stock actuel exact.' },
    { id: 'stock_lots', family: 'stock', title: 'État des Lots & Péremptions (FEFO)', desc: 'Suivi des DLC/DLUO, jours restants et lots à écouler en priorité.' },
    { id: 'stock_warehouses', family: 'stock', title: 'État Multi-Entrepôts / Sites', desc: 'Répartition détaillée des stocks actifs par site de vente et sites de stockage.' },
    { id: 'stock_transfers', family: 'stock', title: 'Journal des Transferts Inter-Sites', desc: 'Traçabilité complète de tous les transferts de stock entre sites.' },
    { id: 'stock_corrections', family: 'stock', title: 'État des Corrections de Stock & Inventaires', desc: 'Synthèse des bons de correction multi-produits et inventaires physiques validés.' },
    { id: 'stock_dormant', family: 'stock', title: 'Liste des Produits en Veille', desc: 'Tous les produits mis en veille (stock = 0) avec la date de mise en veille, l\'opérateur et le motif.' },

    // B. COMPTABILITÉ & FINANCES
    { id: 'acc_sales_vat', family: 'accounting', title: 'Journal des Ventes & Ventilation TVA', desc: 'Factures et tickets sur période, base HT, TVA ventilée (18% / 0% / autres), TTC et encaissements.' },
    { id: 'acc_treasury', family: 'accounting', title: 'Journal de Caisse & Trésorerie par Mode', desc: 'Synthèse et détail des encaissements par compte (Espèces 571, Mobile Money 5211, Carte, Virement, Chèque).' },
    { id: 'acc_clients_balance', family: 'accounting', title: 'Balance des Comptes Clients (Compte 411)', desc: 'Total facturé, réglé, avoirs, solde dû et plafond de crédit de chaque client.' },
    { id: 'acc_phone_clients', family: 'accounting', title: 'Fréquentation & CA Clients par Téléphone', desc: 'Nombre de passages, produits achetés et chiffre d\'affaires sur la période par numéro de téléphone (clients enregistrés & de passage).' },
    { id: 'acc_aging', family: 'accounting', title: 'Balance Âgée Détaillée des Créances', desc: 'Ancienneté des créances par client (Non échues, 1-30j, 31-60j, 61-90j, +90j).' },
    { id: 'acc_margins', family: 'accounting', title: 'État des Marges par Produit & Résultat Net', desc: 'CA HT, Coût de revient IAS 2, marge brute, taux de marge par produit et résultat net après dépenses.' },
    { id: 'acc_sales_margin_detail', family: 'accounting', title: 'Marge Détaillée sur les Ventes (Factures / Tickets)', desc: 'Marge brute (FCFA et %) dégagée sur chaque vente de la période avec synthèse CA, CMV, Dépenses et Résultat Net.' },
    { id: 'acc_expenses', family: 'accounting', title: 'État des Dépenses & Charges (Achats, Clients & Générales)', desc: 'Détail des frais accessoires liés aux achats, dépenses liées aux clients et frais généraux sur la période.' },
    { id: 'acc_expenses_client_nature', family: 'accounting', title: 'Récapitulatif Dépenses par Client & par Nature', desc: 'Synthèse croisée des dépenses par client, par nature (Achat, Client, Générale) et par catégorie comptable.' },
    { id: 'acc_syscohada', family: 'accounting', title: 'Brouillard Comptable SYSCOHADA / IFRS', desc: 'Écritures comptables équilibrées Débit / Crédit (411, 701, 4431, 571, 521).' },
    { id: 'acc_purchases_cn', family: 'accounting', title: 'État des Achats Fournisseurs & Avoirs', desc: 'Synthèse des bons de commande fournisseurs (BCF) et notes de crédit clients (AVR).' },
    { id: 'acc_suppliers_balance', family: 'accounting', title: 'Balance des Comptes Fournisseurs (401)', desc: 'Total facturé, réglé, solde dû et montants échus par fournisseur.' },

    // C. PERFORMANCE OPÉRATEURS & UTILISATEURS
    { id: 'op_sales_perf', family: 'operators', title: 'Performance Commerciale des Opérateurs', desc: 'Nombre de ventes, CA HT/TTC, panier moyen, marge générée et part de CA par vendeur/caissier.' },
    { id: 'op_cash_variances', family: 'operators', title: 'Versements & Écarts de Caisse par Personne', desc: 'Rapprochement encaissements vs versements par caissier (manquants et excédents).' },
    { id: 'op_collections', family: 'operators', title: 'Activité d\'Encaissement par Opérateur', desc: 'Montants encaissés et répartition par mode de règlement pour chaque opérateur.' },
    { id: 'op_stock_activity', family: 'operators', title: 'Activité Stock, Corrections & Réceptions', desc: 'Mouvements de stock, bons de correction, réceptions fournisseurs et avoirs par utilisateur.' },
    { id: 'op_audit_report', family: 'operators', title: 'Rapport d\'Audit & Traçabilité Utilisateurs', desc: 'Journal officiel des opérations sensibles, connexions, modifications et suppressions.' }
  ];

  function inPeriod(dateStr) {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (filters.dateFrom && d < filters.dateFrom) return false;
    if (filters.dateTo && d > filters.dateTo) return false;
    return true;
  }

  function buildReportData(reportId, state) {
    const Store = global.Gestock.Store;
    const V = global.Gestock.Valuation;
    const F = global.Gestock.Format;
    const fmt = (v) => F.formatMoney(v, state.settings);
    const method = state.settings.finance.valuationMethod || 'CUMP';
    const meta = CATALOG.find(r => r.id === reportId) || CATALOG[0];
    const periodLabel = (filters.dateFrom || filters.dateTo)
      ? `Période : ${filters.dateFrom ? F.formatDate(filters.dateFrom) : 'Début'} au ${filters.dateTo ? F.formatDate(filters.dateTo) : 'Aujourd\'hui'}`
      : 'Période : Toutes dates confondues';

    let headers = [];
    let rows = [];
    let summaryCards = [];
    let subtitle = periodLabel;

    if (reportId === 'stock_custom_listing') {
      const getStockLevelLabel = (p) => {
        if (p.dormant) return 'En veille (stock = 0)';
        if (p.stockQty <= 0) return 'Rupture (= 0)';
        if (p.stockQty <= p.minStock) return 'Critique (≤ min)';
        if (p.maxStock > 0 && p.stockQty >= p.maxStock) return 'Surstock (≥ max)';
        return 'Stock Normal';
      };

      let list = (state.products || []).filter(p => {
        if (filters.lstDormantMode === 'active' && (p.dormant || !p.active)) return false;
        if (filters.lstDormantMode === 'dormant' && !p.dormant) return false;
        if (filters.lstCategory !== 'ALL' && p.category !== filters.lstCategory) return false;
        if (filters.lstFamily !== 'ALL' && (p.family || '') !== filters.lstFamily) return false;
        if (filters.lstLocation !== 'ALL' && (p.location || '') !== filters.lstLocation) return false;
        if (filters.lstSupplier !== 'ALL' && (p.supplier || '') !== filters.lstSupplier) return false;
        if (filters.lstStockLevel === 'in_stock' && p.stockQty <= 0) return false;
        if (filters.lstStockLevel === 'out' && p.stockQty > 0) return false;
        if (filters.lstStockLevel === 'low' && p.stockQty > p.minStock) return false;
        if (filters.lstStockLevel === 'normal' && (p.stockQty <= p.minStock || (p.maxStock > 0 && p.stockQty >= p.maxStock))) return false;
        if (filters.lstStockLevel === 'over' && !(p.maxStock > 0 && p.stockQty >= p.maxStock)) return false;
        return true;
      });

      list.sort((a, b) => {
        if (filters.lstSort === 'sku') return (a.sku || '').localeCompare(b.sku || '');
        if (filters.lstSort === 'price_desc') return (b.salePriceTTC || 0) - (a.salePriceTTC || 0);
        if (filters.lstSort === 'stock_asc') return (a.stockQty || 0) - (b.stockQty || 0);
        if (filters.lstSort === 'stock_desc') return (b.stockQty || 0) - (a.stockQty || 0);
        if (filters.lstSort === 'value_desc') return V.getProductStockValue(b, method) - V.getProductStockValue(a, method);
        return (a.name || '').localeCompare(b.name || '');
      });

      headers = ['SKU', 'Désignation'];
      if (filters.lstShowBarcode) headers.push('Code-barres');
      headers.push('Catégorie', 'Famille', 'Emplacement', 'Fournisseur');
      if (filters.lstShowCost) headers.push('CUMP / Achat HT');
      headers.push('Prix Vente TTC');
      if (filters.lstIncludeStock) headers.push('Stock', 'Niveau', 'Valeur IAS 2');

      const buildRow = (p) => {
        const r = [p.sku, p.name];
        if (filters.lstShowBarcode) r.push(p.barcode || '—');
        r.push(p.category || '—', p.family || '—', p.location || 'Non affecté', p.supplier || '—');
        if (filters.lstShowCost) r.push(fmt(p.cump || p.purchasePriceHT || 0));
        r.push(fmt(p.salePriceTTC));
        if (filters.lstIncludeStock) {
          r.push(`${p.stockQty} ${p.unit}`, getStockLevelLabel(p), fmt(V.getProductStockValue(p, method)));
        }
        return r;
      };

      let totalUnits = 0;
      let totalVal = 0;
      list.forEach(p => {
        totalUnits += Number(p.stockQty || 0);
        totalVal += V.getProductStockValue(p, method);
      });

      const groupLabels = {
        none: 'Sans regroupement',
        location: 'Emplacement rayon',
        family: 'Famille produit',
        category: 'Catégorie',
        supplier: 'Fournisseur',
        stock_level: 'Niveau de stock',
        brand: 'Marque'
      };

      if (filters.lstGroupBy === 'none') {
        rows = list.map(buildRow);
      } else {
        const groups = new Map();
        list.forEach(p => {
          let gk = 'Non renseigné';
          if (filters.lstGroupBy === 'location') gk = p.location || 'Sans emplacement';
          else if (filters.lstGroupBy === 'family') gk = p.family || 'Sans famille';
          else if (filters.lstGroupBy === 'category') gk = p.category || 'Sans catégorie';
          else if (filters.lstGroupBy === 'supplier') gk = p.supplier || 'Sans fournisseur';
          else if (filters.lstGroupBy === 'brand') gk = p.brand || 'Sans marque';
          else if (filters.lstGroupBy === 'stock_level') gk = getStockLevelLabel(p);
          if (!groups.has(gk)) groups.set(gk, []);
          groups.get(gk).push(p);
        });
        const sortedKeys = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
        rows = [];
        sortedKeys.forEach(gk => {
          const items = groups.get(gk);
          const gQty = items.reduce((s, x) => s + Number(x.stockQty || 0), 0);
          const gVal = items.reduce((s, x) => s + V.getProductStockValue(x, method), 0);
          const groupTitle = filters.lstIncludeStock
            ? `${groupLabels[filters.lstGroupBy]} : ${gk} — ${items.length} article(s) · Stock : ${gQty} u. · Valeur : ${fmt(gVal)}`
            : `${groupLabels[filters.lstGroupBy]} : ${gk} — ${items.length} article(s)`;
          rows.push({ __groupHeader: true, text: groupTitle });
          items.forEach(p => rows.push(buildRow(p)));
        });
      }

      const levelLabels = { ALL: 'Tous niveaux', in_stock: 'En stock (>0)', out: 'En rupture (=0)', low: 'Stock critique (≤min)', normal: 'Stock normal', over: 'Surstock (≥max)' };
      subtitle = `Groupé par : ${groupLabels[filters.lstGroupBy]} · Stock : ${filters.lstIncludeStock ? 'Inclus (' + levelLabels[filters.lstStockLevel] + ')' : 'Masqué (Tarif seul)'}`;
      summaryCards = [
        { label: 'Articles listés', val: String(list.length) },
        { label: 'Regroupement', val: groupLabels[filters.lstGroupBy] },
        ...(filters.lstIncludeStock
          ? [
              { label: 'Total Unités', val: String(totalUnits) },
              { label: `Valeur Stock (${method})`, val: fmt(totalVal) }
            ]
          : [
              { label: 'Mode d\'édition', val: 'Catalogue sans stock' }
            ])
      ];
    } else if (reportId === 'stock_valuation') {
      headers = ['SKU', 'Produit', 'Catégorie', 'Emplacement', 'Stock', 'CUMP HT', 'Val. CUMP', 'Val. FIFO', 'Val. Vente HT'];
      let totC = 0, totF = 0, totV = 0;
      const active = Store.getActiveProducts();
      rows = active.map(p => {
        const vc = V.getProductStockValue(p, 'CUMP');
        const vf = V.getProductStockValue(p, 'FIFO');
        const vn = Math.round(p.stockQty * p.salePriceHT);
        totC += vc; totF += vf; totV += vn;
        return [p.sku, p.name, p.category, p.location || '—', `${p.stockQty} ${p.unit}`, fmt(p.cump), fmt(vc), fmt(vf), fmt(vn)];
      });
      summaryCards = [
        { label: 'Références actives', val: String(active.length) },
        { label: 'Valeur CUMP', val: fmt(totC) },
        { label: 'Valeur FIFO', val: fmt(totF) },
        { label: 'Valeur Vente HT', val: fmt(totV) }
      ];
    } else if (reportId === 'stock_alerts') {
      headers = ['SKU', 'Produit', 'Fournisseur', 'Stock Actuel', 'Seuil Min', 'Stock Max', 'Qté à Commander', 'Coût Estimé HT'];
      const low = Store.getActiveProducts().filter(p => p.stockQty <= p.minStock);
      let estCost = 0;
      rows = low.map(p => {
        const need = Math.max(1, (p.maxStock || p.minStock * 3) - p.stockQty);
        const cost = Math.round(need * (p.purchasePriceHT || p.cump || 0));
        estCost += cost;
        return [p.sku, p.name, p.supplier || '—', `${p.stockQty} ${p.unit}`, p.minStock, p.maxStock, need, fmt(cost)];
      });
      summaryCards = [
        { label: 'Produits en alerte', val: String(low.length) },
        { label: 'En rupture totale', val: String(low.filter(p => p.stockQty <= 0).length) },
        { label: 'Budget Réappro HT', val: fmt(estCost) }
      ];
    } else if (reportId === 'stock_movements') {
      headers = ['N° Mvt', 'Date', 'Type', 'Produit', 'Motif / Réf', 'Opérateur', 'Qté', 'Coût Unit.', 'Valeur HT', 'Solde Après'];
      const mvts = state.stockMovements.filter(m => inPeriod(m.date));
      let sumIn = 0, sumOut = 0;
      rows = mvts.map(m => {
        if (m.qty > 0 && m.type !== 'TRANSFER') sumIn += m.qty;
        if (m.qty < 0) sumOut += Math.abs(m.qty);
        return [m.number, F.formatDate(m.date), m.type, m.productName, `${m.reason}${m.refDoc ? ' (' + m.refDoc + ')' : ''}`, m.user || '—', m.qty > 0 ? '+' + m.qty : m.qty, fmt(m.unitCostHT), fmt(m.totalCostHT), m.stockAfter];
      });
      summaryCards = [
        { label: 'Mouvements', val: String(mvts.length) },
        { label: 'Unités Entrées', val: '+' + sumIn },
        { label: 'Unités Sorties', val: '−' + sumOut }
      ];
    } else if (reportId === 'stock_product_card') {
      const pid = filters.productId || (state.products[0] && state.products[0].id);
      const hist = Store.getProductStockHistory(pid);
      subtitle = hist.product ? `Produit : ${hist.product.name} (${hist.product.sku}) — Stock actuel : ${hist.currentStock} ${hist.product.unit}` : 'Aucun produit';
      headers = ['Date', 'N° Pièce', 'Type', 'Opération / Motif', 'Opérateur', 'Stock Avant', 'Entrée (+)', 'Sortie (−)', 'Stock Cumulé', 'Coût Unit.'];
      rows = hist.rows.map(r => [
        F.formatDate(r.date), r.number, r.type, `${r.reason}${r.refDoc && r.refDoc !== r.number ? ' [' + r.refDoc + ']' : ''}`,
        r.user, r.stockBefore, r.qtyIn ? '+' + r.qtyIn : '—', r.qtyOut ? '−' + r.qtyOut : '—', r.stockAfter, fmt(r.unitCostHT)
      ]);
      summaryCards = [
        { label: 'Total Entrées', val: '+' + hist.totalIn },
        { label: 'Total Sorties', val: '−' + hist.totalOut },
        { label: 'Stock Actuel Réconcilié', val: `${hist.currentStock} ${hist.product ? hist.product.unit : ''}` }
      ];
    } else if (reportId === 'stock_lots') {
      headers = ['Produit', 'SKU', 'N° Lot', 'Fabrication', 'Péremption', 'Jours Restants', 'Quantité'];
      const today = F.todayISO();
      state.products.forEach(p => (p.lots || []).forEach(l => {
        const d = l.expiryDate ? F.daysBetween(today, l.expiryDate) : null;
        rows.push([p.name, p.sku, l.lotNumber, F.formatDate(l.mfgDate), F.formatDate(l.expiryDate), d != null ? (d < 0 ? `Expiré (${Math.abs(d)}j)` : `${d}j`) : '—', `${l.qty} ${p.unit}`]);
      }));
      summaryCards = [{ label: 'Lots actifs suivis', val: String(rows.length) }];
    } else if (reportId === 'stock_warehouses') {
      const whs = state.settings.referentials.warehouses || [];
      const active = Store.getActiveProducts();
      headers = ['SKU', 'Produit', ...whs.map(w => `${w.name} (${w.type === 'sale' ? 'Vente' : 'Stock'})`), 'Total Global', 'Valeur IAS 2'];
      rows = active.map(p => [
        p.sku, p.name, ...whs.map(w => (p.warehouseStock && p.warehouseStock[w.id]) || 0),
        `${p.stockQty} ${p.unit}`, fmt(V.getProductStockValue(p, method))
      ]);
      summaryCards = [{ label: 'Sites actifs', val: String(whs.length) }, { label: 'Références actives', val: String(active.length) }];
    } else if (reportId === 'stock_transfers') {
      headers = ['N° Bon', 'Date', 'Site Source', 'Site Destination', 'Motif', 'Opérateur', 'Produits / Qté', 'Valeur IAS 2'];
      const trfs = (state.stockTransfers || []).filter(t => inPeriod(t.date));
      let tv = 0;
      rows = trfs.map(t => {
        tv += Number(t.totalValueHT || 0);
        return [t.number, F.formatDate(t.date), t.fromWarehouseName, t.toWarehouseName, t.reason, t.user || '—', `${(t.lines || []).length} art. (${t.totalQty} u.)`, fmt(t.totalValueHT)];
      });
      summaryCards = [{ label: 'Transferts réalisés', val: String(trfs.length) }, { label: 'Valeur transférée', val: fmt(tv) }];
    } else if (reportId === 'stock_dormant') {
      headers = ['SKU', 'Produit', 'Catégorie', 'Famille', 'Emplacement', 'Date Mise en Veille', 'Opérateur', 'Motif'];
      const dorm = Store.getDormantProducts();
      rows = dorm.map(p => [p.sku, p.name, p.category, p.family || '—', p.location || '—', F.formatDate(p.dormantDate), p.dormantBy || '—', p.dormantReason || '—']);
      summaryCards = [{ label: 'Produits en veille (stock = 0)', val: String(dorm.length) }];
    } else if (reportId === 'stock_corrections') {
      headers = ['N° Bon', 'Date', 'Sens', 'Motif Obligatoire', 'Opérateur', 'Produits', 'Entrées', 'Sorties', 'Impact Valeur'];
      const cors = (state.stockCorrections || []).filter(c => inPeriod(c.date));
      let net = 0;
      rows = cors.map(c => {
        net += Number(c.netValueHT || 0);
        return [c.number, F.formatDate(c.date), c.direction === 'IN' ? 'Entrée' : (c.direction === 'OUT' ? 'Sortie' : 'Entrée & Sortie'), c.reason, c.user || '—', c.lines.length, '+' + c.totalInQty, '−' + c.totalOutQty, fmt(c.netValueHT)];
      });
      summaryCards = [{ label: 'Bons de correction', val: String(cors.length) }, { label: 'Inventaires validés', val: String((state.inventories || []).length) }, { label: 'Impact Net Valeur', val: fmt(net) }];
    } else if (reportId === 'acc_sales_vat') {
      headers = ['N° Pièce', 'Date', 'Client', 'Mode', 'Total HT', 'TVA', 'Total TTC', 'Réglé', 'Reste Dû'];
      const invs = state.invoices.filter(i => inPeriod(i.date));
      let sHT = 0, sVAT = 0, sTTC = 0, sPaid = 0;
      rows = invs.map(i => {
        sHT += i.totalHT; sVAT += i.totalVAT; sTTC += i.totalTTC; sPaid += i.amountPaid;
        return [i.number, F.formatDate(i.date), i.customerName, i.saleType === 'credit' ? 'Crédit' : 'Comptant', fmt(i.totalHT), fmt(i.totalVAT), fmt(i.totalTTC), fmt(i.amountPaid), fmt(i.balanceDue)];
      });
      summaryCards = [
        { label: 'Chiffre d\'Affaires HT', val: fmt(sHT) },
        { label: 'Total TVA Facturée', val: fmt(sVAT) },
        { label: 'Chiffre d\'Affaires TTC', val: fmt(sTTC) },
        { label: 'Encaissé', val: fmt(sPaid) }
      ];
    } else if (reportId === 'acc_treasury') {
      headers = ['N° Reçu', 'Date', 'Client', 'Mode de Règlement', 'Compte', 'Référence', 'Opérateur', 'Montant Encaissé'];
      const pays = state.payments.filter(p => inPeriod(p.date));
      const byMethod = {};
      let tot = 0;
      rows = pays.map(p => {
        const pm = state.settings.pos.paymentMethods.find(m => m.id === p.method);
        const acc = (pm && pm.accountCode) || '571';
        byMethod[p.methodLabel] = (byMethod[p.methodLabel] || 0) + Number(p.amount || 0);
        tot += Number(p.amount || 0);
        return [p.receiptNumber, F.formatDate(p.date), p.customerName, p.methodLabel, acc, p.reference || '—', p.user || '—', fmt(p.amount)];
      });
      summaryCards = [{ label: 'Total Trésorerie Encaissée', val: fmt(tot) }, ...Object.entries(byMethod).slice(0, 3).map(([k, v]) => ({ label: k, val: fmt(v) }))];
    } else if (reportId === 'acc_clients_balance') {
      headers = ['Code', 'Client', 'Plafond Crédit', 'Total Facturé', 'Total Réglé', 'Solde Dû', 'Dont Échu', 'Statut'];
      const clients = state.customers.filter(c => !c.isWalkIn);
      let tInv = 0, tPaid = 0, tDue = 0;
      rows = clients.map(c => {
        const s = Store.getCustomerSummary(c.id);
        tInv += s.totalInvoiced; tPaid += s.totalPaid; tDue += s.balanceDue;
        return [c.code, c.name, fmt(c.creditLimit), fmt(s.totalInvoiced), fmt(s.totalPaid), fmt(s.balanceDue), fmt(s.overdueAmount), s.overdueCount > 0 ? 'En retard' : (s.balanceDue > 0 ? 'En cours' : 'Soldé')];
      });
      summaryCards = [{ label: 'Total Facturé', val: fmt(tInv) }, { label: 'Total Réglé', val: fmt(tPaid) }, { label: 'Total Créances (411)', val: fmt(tDue) }];
    } else if (reportId === 'acc_aging') {
      headers = ['Client', 'Non Échues', '1 – 30 jours', '31 – 60 jours', '61 – 90 jours', '+ 90 jours', 'Total Dû'];
      const today = F.todayISO();
      const clients = state.customers.filter(c => !c.isWalkIn);
      let grand = 0;
      clients.forEach(c => {
        const b = { c0: 0, c30: 0, c60: 0, c90: 0, c90p: 0 };
        state.invoices.filter(i => i.customerId === c.id && i.balanceDue > 0).forEach(inv => {
          const due = Number(inv.balanceDue);
          if (!inv.dueDate || inv.dueDate >= today) b.c0 += due;
          else {
            const late = F.daysBetween(inv.dueDate, today);
            if (late <= 30) b.c30 += due; else if (late <= 60) b.c60 += due; else if (late <= 90) b.c90 += due; else b.c90p += due;
          }
        });
        const tot = b.c0 + b.c30 + b.c60 + b.c90 + b.c90p;
        if (tot > 0) {
          grand += tot;
          rows.push([c.name, fmt(b.c0), fmt(b.c30), fmt(b.c60), fmt(b.c90), fmt(b.c90p), fmt(tot)]);
        }
      });
      summaryCards = [{ label: 'Total Créances Ouvertes', val: fmt(grand) }, { label: 'Comptes Débiteurs', val: String(rows.length) }];
    } else if (reportId === 'acc_margins') {
      headers = ['SKU', 'Produit', 'Qté Vendue', 'CA Net HT', 'Coût Revient IAS 2', 'Marge Brute HT', 'Taux Marge %'];
      const map = {};
      state.invoices.filter(i => inPeriod(i.date)).forEach(inv => {
        inv.items.forEach(it => {
          if (!map[it.productId]) map[it.productId] = { sku: it.sku, name: it.name, qty: 0, rev: 0, cost: 0 };
          map[it.productId].qty += Number(it.qty || 0);
          map[it.productId].rev += Number(it.netHT || 0);
          map[it.productId].cost += Math.round(Number(it.qty || 0) * Number(it.unitCostHT || 0));
        });
      });
      let totRev = 0, totCost = 0;
      rows = Object.values(map).sort((a, b) => b.rev - a.rev).map(r => {
        const m = r.rev - r.cost;
        const pct = r.rev > 0 ? Math.round((m / r.rev) * 1000) / 10 : 0;
        totRev += r.rev; totCost += r.cost;
        return [r.sku, r.name, r.qty, fmt(r.rev), fmt(r.cost), fmt(m), `${pct}%`];
      });
      const gm = totRev - totCost;
      const periodExpenses = (state.expenses || []).filter(e => inPeriod(e.date));
      const totExp = periodExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
      const netProfit = gm - totExp;
      summaryCards = [
        { label: 'CA Net HT', val: fmt(totRev) },
        { label: 'Marge Brute (' + (totRev > 0 ? Math.round((gm / totRev) * 1000) / 10 : 0) + '%)', val: fmt(gm) },
        { label: 'Dépenses Période', val: '−' + fmt(totExp) },
        { label: 'Résultat Net Exploitat.', val: fmt(netProfit) }
      ];
    } else if (reportId === 'acc_sales_margin_detail') {
      headers = ['Date', 'N° Vente', 'Type', 'Client', 'Opérateur', 'CA Net HT', 'Coût Revient IAS 2', 'Marge Brute HT', 'Marge %'];
      const periodInvs = state.invoices.filter(i => inPeriod(i.date)).sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
      let totRev = 0, totCost = 0;
      rows = periodInvs.map(inv => {
        const rev = Number(inv.totalHT || 0);
        const cost = (inv.items || []).reduce((s, it) => s + Math.round(Number(it.qty || 0) * Number(it.unitCostHT || 0)), 0);
        const margin = rev - cost;
        const pct = rev > 0 ? Math.round((margin / rev) * 1000) / 10 : 0;
        totRev += rev; totCost += cost;
        return [F.formatDate(inv.date), inv.number, inv.saleType === 'credit' ? 'Crédit' : 'Comptant', inv.customerName, inv.user || '—', fmt(rev), fmt(cost), fmt(margin), `${pct}%`];
      });
      const gm = totRev - totCost;
      const periodExp = (state.expenses || []).filter(e => inPeriod(e.date));
      const expTotal = periodExp.reduce((s, e) => s + Number(e.amount || 0), 0);
      summaryCards = [
        { label: 'CA Net HT (' + periodInvs.length + ' ventes)', val: fmt(totRev) },
        { label: 'Coût Revient IAS 2', val: fmt(totCost) },
        { label: 'Marge Brute (' + (totRev > 0 ? Math.round((gm / totRev) * 1000) / 10 : 0) + '%)', val: fmt(gm) },
        { label: 'Résultat Net (après dépenses)', val: fmt(gm - expTotal) }
      ];
    } else if (reportId === 'acc_expenses') {
      headers = ['N° Pièce', 'Date', 'Nature', 'Catégorie (Cpte)', 'Client / Lien Achat', 'Libellé', 'Mode', 'Montant'];
      const list = (state.expenses || []).filter(e => inPeriod(e.date)).sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
      let totAll = 0, totPur = 0, totCli = 0, totGen = 0;
      rows = list.map(e => {
        const a = Number(e.amount || 0);
        totAll += a;
        if (e.type === 'purchase') totPur += a;
        else if (e.type === 'client') totCli += a;
        else totGen += a;
        const natLbl = e.type === 'purchase' ? 'Liée Achat' : (e.type === 'client' ? 'Liée Client' : 'Générale');
        const linkLbl = [e.customerName ? 'Client: ' + e.customerName : '', e.linkedDocNumber ? e.linkedDocNumber : '', e.supplierName || ''].filter(Boolean).join(' · ') || '—';
        return [e.number, F.formatDate(e.date), natLbl, `${e.category} (${e.accountCode || '62'})`, linkLbl, e.label, e.methodLabel || 'Espèces', fmt(a)];
      });
      summaryCards = [
        { label: 'Total Dépenses', val: fmt(totAll) },
        { label: 'Liées Clients', val: fmt(totCli) },
        { label: 'Liées Achats', val: fmt(totPur) },
        { label: 'Générales', val: fmt(totGen) }
      ];
    } else if (reportId === 'acc_expenses_client_nature') {
      headers = ['Regroupement / Client', 'Nature', 'Catégorie (Cpte)', 'Nb Pièces', 'Montant Total', 'Part %'];
      const list = (state.expenses || []).filter(e => inPeriod(e.date));
      const recap = global.Gestock.Modules.Expenses.buildRecapData(list);
      rows = [];
      if (recap.byClient.length > 0) {
        rows.push({ __groupHeader: true, text: `1. RÉCAPITULATIF PAR CLIENT (${recap.byClient.length} ligne(s))` });
        recap.byClient.forEach(r => {
          const pct = recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0;
          rows.push([
            r.customerName + (r.customerCode ? ` (${r.customerCode})` : ''),
            'Tous types',
            `Client: ${fmt(r.totalClient)} · Achat: ${fmt(r.totalPurchase)} · Gén.: ${fmt(r.totalGeneral)}`,
            String(r.count),
            fmt(r.total),
            pct + '%'
          ]);
        });
      }
      if (recap.byNature.length > 0) {
        rows.push({ __groupHeader: true, text: `2. RÉCAPITULATIF PAR NATURE & CATÉGORIE (${recap.byNature.length} poste(s))` });
        recap.byNature.forEach(r => {
          const pct = recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0;
          rows.push([
            r.linkedClientAmount > 0 ? `Dont clients : ${fmt(r.linkedClientAmount)}` : 'Charges globales',
            r.natureLabel,
            `${r.category} (${r.accountCode})`,
            String(r.count),
            fmt(r.total),
            pct + '%'
          ]);
        });
      }
      if (recap.crossList.length > 0) {
        rows.push({ __groupHeader: true, text: `3. VENTILATION CROISÉE CLIENT × NATURE (${recap.crossList.length} ligne(s))` });
        recap.crossList.forEach(r => {
          const pct = recap.totalAll > 0 ? Math.round((r.total / recap.totalAll) * 1000) / 10 : 0;
          rows.push([
            r.customerName,
            r.natureLabel,
            r.category,
            String(r.count),
            fmt(r.total),
            pct + '%'
          ]);
        });
      }
      const totLinked = list.filter(e => Boolean(e.customerId)).reduce((s, e) => s + Number(e.amount || 0), 0);
      summaryCards = [
        { label: 'Total Dépenses', val: fmt(recap.totalAll) },
        { label: 'Rattachées Clients', val: fmt(totLinked) },
        { label: 'Clients concernés', val: String(recap.byClient.filter(x => x.customerId).length) },
        { label: 'Postes de charges', val: String(recap.byNature.length) }
      ];
    } else if (reportId === 'acc_phone_clients') {
      headers = ['Téléphone', 'Nom du Client', 'Statut', 'Passages (Période)', 'Passages (Total)', 'Produits Distincts', 'Unités', 'CA TTC', 'Panier Moyen', 'Dernier Passage'];
      const rawList = Store.getPhoneClientsDirectory({ dateFrom: filters.dateFrom, dateTo: filters.dateTo });
      const list = (filters.dateFrom || filters.dateTo) ? rawList.filter(x => x.visitsCount > 0) : rawList;
      let totV = 0, totCA = 0, totU = 0;
      rows = list.map(p => {
        totV += p.visitsCount;
        totCA += p.totalCA_TTC;
        totU += p.totalUnits;
        return [
          p.displayPhone,
          p.displayName,
          p.isRegistered ? 'Enregistré' : 'Passage',
          String(p.visitsCount),
          String(p.totalVisitsAllTime),
          String(p.distinctProductsCount),
          String(p.totalUnits),
          fmt(p.totalCA_TTC),
          fmt(p.avgBasket),
          p.lastVisitDate ? F.formatDate(p.lastVisitDate) : '—'
        ];
      });
      summaryCards = [
        { label: 'Clients identifiés', val: String(list.length) },
        { label: 'Passages (Période)', val: String(totV) },
        { label: 'Unités vendues', val: String(totU) },
        { label: 'CA TTC Cumulé', val: fmt(totCA) }
      ];
    } else if (reportId === 'acc_syscohada') {
      headers = ['Date', 'Jnl', 'Pièce', 'Compte', 'Tiers', 'Libellé', 'Débit', 'Crédit'];
      const entries = [];
      state.invoices.filter(i => inPeriod(i.date)).forEach(inv => {
        entries.push([inv.date, 'VT', inv.number, '411', inv.customerName, `Facture ${inv.number}`, inv.totalTTC, 0]);
        entries.push([inv.date, 'VT', inv.number, '701', '', `Ventes ${inv.number}`, 0, inv.totalHT]);
        if (inv.totalVAT > 0) entries.push([inv.date, 'VT', inv.number, '4431', '', `TVA 18% ${inv.number}`, 0, inv.totalVAT]);
      });
      state.payments.filter(p => inPeriod(p.date)).forEach(pay => {
        const pm = state.settings.pos.paymentMethods.find(m => m.id === pay.method);
        const acc = (pm && pm.accountCode) || '571';
        entries.push([pay.date, acc.startsWith('57') ? 'CA' : 'BQ', pay.receiptNumber, acc, '', `Encaissement ${pay.methodLabel}`, pay.amount, 0]);
        entries.push([pay.date, acc.startsWith('57') ? 'CA' : 'BQ', pay.receiptNumber, '411', pay.customerName, `Règlement ${pay.receiptNumber}`, 0, pay.amount]);
      });
      (state.creditNotes || []).filter(c => inPeriod(c.date)).forEach(cn => {
        entries.push([cn.date, 'VT', cn.number, '701', '', `Avoir ${cn.number}`, cn.totalHT, 0]);
        if (cn.totalVAT > 0) entries.push([cn.date, 'VT', cn.number, '4431', '', `TVA avoir ${cn.number}`, cn.totalVAT, 0]);
        entries.push([cn.date, 'VT', cn.number, '411', cn.customerName, `Crédit client ${cn.number}`, 0, cn.totalTTC]);
      });
      entries.sort((a, b) => a[0].localeCompare(b[0]));
      let td = 0, tc = 0;
      rows = entries.map(e => { td += e[6]; tc += e[7]; return [F.formatDate(e[0]), e[1], e[2], e[3], e[4], e[5], e[6] ? fmt(e[6]) : '', e[7] ? fmt(e[7]) : '']; });
      summaryCards = [{ label: 'Total Débit', val: fmt(td) }, { label: 'Total Crédit', val: fmt(tc) }, { label: 'Équilibre', val: td === tc ? 'Équilibré (0)' : 'Écart' }];
    } else if (reportId === 'acc_purchases_cn') {
      headers = ['Type', 'N° Pièce', 'Date', 'Tiers (Fournisseur / Client)', 'Statut / Motif', 'Total HT', 'TVA', 'Total TTC'];
      let totPO = 0, totCN = 0;
      (state.purchaseOrders || []).filter(p => inPeriod(p.date)).forEach(p => {
        totPO += p.totalTTC;
        rows.push(['Achat (BCF)', p.number, F.formatDate(p.date), p.supplierName, p.status === 'received' ? 'Réceptionnée' : p.status, fmt(p.totalHT), fmt(p.totalVAT), fmt(p.totalTTC)]);
      });
      (state.creditNotes || []).filter(c => inPeriod(c.date)).forEach(c => {
        totCN += c.totalTTC;
        rows.push(['Avoir (AVR)', c.number, F.formatDate(c.date), c.customerName, c.reason, '-' + fmt(c.totalHT), '-' + fmt(c.totalVAT), '-' + fmt(c.totalTTC)]);
      });
      summaryCards = [{ label: 'Total Achats TTC', val: fmt(totPO) }, { label: 'Total Avoirs Clients TTC', val: fmt(totCN) }];
    } else if (reportId === 'acc_suppliers_balance') {
      headers = ['Code', 'Fournisseur', 'Total Facturé TTC', 'Total Réglé', 'Solde Dû (401)', 'Dont Échu', 'Statut'];
      const sups = state.suppliers || [];
      let tF = 0, tR = 0, tD = 0, tE = 0;
      rows = sups.map(sup => {
        const s = Store.getSupplierSummary(sup.id);
        tF += s.totalInvoiced; tR += s.totalPaid; tD += s.balanceDue; tE += s.overdueAmount;
        return [sup.code, sup.name, fmt(s.totalInvoiced), fmt(s.totalPaid), fmt(s.balanceDue), fmt(s.overdueAmount), s.overdueCount > 0 ? `${s.overdueCount} échue(s)` : (s.balanceDue > 0 ? 'En cours' : 'Soldé')];
      });
      summaryCards = [{ label: 'Total Facturé', val: fmt(tF) }, { label: 'Total Réglé', val: fmt(tR) }, { label: 'Total Dettes (401)', val: fmt(tD) }, { label: 'Dont Échu', val: fmt(tE) }];
    } else if (reportId === 'op_cash_variances') {
      headers = ['Opérateur', 'Rôle', 'Encaissé Espèces', 'Autres Modes', 'Total Encaissé', 'Total Versé', 'Écart (Versé − Encaissé)', 'Statut'];
      const rec = Store.getCashierReconciliation({ dateFrom: filters.dateFrom, dateTo: filters.dateTo });
      rows = rec.rows.map(r => [
        r.user, r.roleLabel, fmt(r.collectedCash), fmt(r.collectedOther), fmt(r.collectedTotal), fmt(r.depositedTotal),
        (r.variance > 0 ? '+' : '') + fmt(r.variance),
        r.variance < 0 ? 'Manquant' : (r.variance > 0 ? 'Excédent' : 'Conforme')
      ]);
      summaryCards = [
        { label: 'Total Encaissé', val: fmt(rec.totalCollected) },
        { label: 'Total Versé', val: fmt(rec.totalDeposited) },
        { label: 'Manquants (−)', val: '−' + fmt(rec.totalShortage) },
        { label: 'Écart Net', val: (rec.netVariance > 0 ? '+' : '') + fmt(rec.netVariance) }
      ];
    } else if (reportId === 'op_sales_perf') {
      headers = ['Opérateur', 'Rôle', 'Nb Ventes', 'Comptant / Crédit', 'CA HT', 'CA TTC', 'Panier Moyen', 'Marge Brute HT', 'Part CA %'];
      const map = {};
      (state.users || []).forEach(u => {
        map[u.name] = { name: u.name, role: (Store.ROLE_DEFINITIONS[u.role] || {}).label || u.role, count: 0, cash: 0, credit: 0, ht: 0, ttc: 0, margin: 0 };
      });
      let grandTTC = 0;
      state.invoices.filter(i => inPeriod(i.date)).forEach(inv => {
        const key = inv.user || 'Non attribué';
        if (!map[key]) map[key] = { name: key, role: 'Opérateur', count: 0, cash: 0, credit: 0, ht: 0, ttc: 0, margin: 0 };
        map[key].count += 1;
        if (inv.saleType === 'credit') map[key].credit += 1; else map[key].cash += 1;
        map[key].ht += Number(inv.totalHT || 0);
        map[key].ttc += Number(inv.totalTTC || 0);
        const cost = inv.items.reduce((s, it) => s + Math.round(Number(it.qty || 0) * Number(it.unitCostHT || 0)), 0);
        map[key].margin += (Number(inv.totalHT || 0) - cost);
        grandTTC += Number(inv.totalTTC || 0);
      });
      const list = Object.values(map).sort((a, b) => b.ttc - a.ttc);
      rows = list.map(u => [
        u.name, u.role, u.count, `${u.cash} / ${u.credit}`, fmt(u.ht), fmt(u.ttc),
        fmt(u.count > 0 ? Math.round(u.ttc / u.count) : 0), fmt(u.margin),
        (grandTTC > 0 ? Math.round((u.ttc / grandTTC) * 1000) / 10 : 0) + '%'
      ]);
      const top = list[0];
      summaryCards = [
        { label: 'Opérateurs suivis', val: String(list.length) },
        { label: 'CA Total Période', val: fmt(grandTTC) },
        { label: 'Meilleur Opérateur', val: top && top.ttc > 0 ? `${top.name} (${fmt(top.ttc)})` : '—' }
      ];
    } else if (reportId === 'op_collections') {
      headers = ['Opérateur', 'Nb Encaissements', 'Espèces', 'Mobile Money', 'Carte / Virement / Autres', 'Total Encaissé'];
      const map = {};
      let grand = 0;
      state.payments.filter(p => inPeriod(p.date)).forEach(p => {
        const key = p.user || 'Caisse';
        if (!map[key]) map[key] = { name: key, count: 0, cash: 0, mobile: 0, other: 0, total: 0 };
        map[key].count += 1;
        const amt = Number(p.amount || 0);
        if (p.method === 'cash') map[key].cash += amt;
        else if (p.method === 'mobile') map[key].mobile += amt;
        else map[key].other += amt;
        map[key].total += amt;
        grand += amt;
      });
      rows = Object.values(map).sort((a, b) => b.total - a.total).map(u => [u.name, u.count, fmt(u.cash), fmt(u.mobile), fmt(u.other), fmt(u.total)]);
      summaryCards = [{ label: 'Total Encaissé Tous Opérateurs', val: fmt(grand) }];
    } else if (reportId === 'op_stock_activity') {
      headers = ['Utilisateur', 'Mouvements Stock', 'Corrections Créées', 'Réceptions Achats', 'Avoirs Émis', 'Total Opérations'];
      const map = {};
      const touch = (name) => {
        const k = name || 'Système';
        if (!map[k]) map[k] = { name: k, mvts: 0, cors: 0, pos: 0, cns: 0 };
        return map[k];
      };
      (state.users || []).forEach(u => touch(u.name));
      state.stockMovements.filter(m => inPeriod(m.date)).forEach(m => { touch(m.user).mvts += 1; });
      (state.stockCorrections || []).filter(c => inPeriod(c.date)).forEach(c => { touch(c.user).cors += 1; });
      (state.purchaseOrders || []).filter(p => p.status === 'received' && inPeriod(p.receivedDate || p.date)).forEach(p => { touch(p.receivedBy || p.createdBy || 'Admin').pos += 1; });
      (state.creditNotes || []).filter(c => inPeriod(c.date)).forEach(c => { touch(c.user).cns += 1; });
      rows = Object.values(map).map(u => [u.name, u.mvts, u.cors, u.pos, u.cns, u.mvts + u.cors + u.pos + u.cns]).sort((a, b) => b[5] - a[5]);
      summaryCards = [{ label: 'Utilisateurs actifs', val: String(rows.length) }];
    } else if (reportId === 'op_audit_report') {
      headers = ['Date & Heure', 'Utilisateur', 'Rôle', 'Code Action', 'Détail de l\'Opération'];
      const logs = (state.auditLogs || []).filter(l => inPeriod(l.timestamp));
      rows = logs.map(l => [l.timestamp.replace('T', ' ').slice(0, 19), l.user, (Store.ROLE_DEFINITIONS[l.role] || {}).label || l.role, l.action, l.details]);
      summaryCards = [{ label: 'Événements d\'audit tracés', val: String(logs.length) }];
    }

    return { meta, subtitle, headers, rows, summaryCards };
  }

  function printReportA4(reportData, settings) {
    const F = global.Gestock.Format;
    const c = settings.company;
    const u = global.Gestock.Store.getCurrentUser();

    const html = `
      <div class="print-doc">
        ${global.Gestock.Print.renderCompanyHeader(settings, {
          title: reportData.meta.title.toUpperCase(),
          metaHtml: `${F.esc(reportData.subtitle)}<br>Devise : <strong>${F.esc(settings.finance.currencySymbol)}</strong> · Norme : <strong>${F.esc(settings.finance.valuationMethod)}</strong>`
        })}

        ${reportData.summaryCards.length > 0 ? `
          <div style="display:grid;grid-template-columns:repeat(${Math.min(4, reportData.summaryCards.length)},1fr);gap:10px;margin-bottom:14px;">
            ${reportData.summaryCards.map(sc => `
              <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">${F.esc(sc.label)}</div>
                <div style="font-size:14px;font-weight:800;margin-top:2px;">${F.esc(sc.val)}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <table class="print-table" style="font-size:11px;">
          <thead>
            <tr>${reportData.headers.map(h => `<th>${F.esc(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${reportData.rows.length === 0
              ? `<tr><td colspan="${reportData.headers.length}" style="text-align:center;color:#64748b;padding:18px;">Aucune donnée pour les critères sélectionnés.</td></tr>`
              : reportData.rows.map(r => r && r.__groupHeader
                ? `<tr style="background:#e2e8f0;font-weight:800;"><td colspan="${reportData.headers.length}" style="padding:6px 8px;color:#0f172a;">${F.esc(r.text)}</td></tr>`
                : `<tr>${r.map(cell => `<td>${F.esc(cell)}</td>`).join('')}</tr>`
              ).join('')
            }
          </tbody>
        </table>

        ${global.Gestock.Print.renderPrintFooter({ operatorName: u.name, operationDateTime: new Date().toISOString(), settings })}
      </div>
    `;
    global.Gestock.Print.triggerPrint(html);
  }

  function render(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();

    const canStock = Store.hasPermission('reports:stock');
    const canAcc = Store.hasPermission('reports:accounting');
    const canOps = Store.hasPermission('reports:operators');
    const allowedFamilies = [
      ...(canStock ? ['stock'] : []),
      ...(canAcc ? ['accounting'] : []),
      ...(canOps ? ['operators'] : [])
    ];
    if (allowedFamilies.length > 0 && !allowedFamilies.includes(filters.family)) {
      filters.family = allowedFamilies[0];
    }

    const familyReports = CATALOG.filter(r => r.family === filters.family);
    if (!familyReports.find(r => r.id === filters.reportId)) {
      filters.reportId = familyReports[0].id;
    }

    const reportData = buildReportData(filters.reportId, state);

    container.innerHTML = `
      <div class="stack-md">
        <!-- Sélecteur de Famille d'États A4 -->
        <div class="tabs">
          ${canStock ? `<button class="tab-btn ${filters.family === 'stock' ? 'active' : ''}" data-rfam="stock">Gestion de Stock (${CATALOG.filter(x => x.family === 'stock').length})</button>` : ''}
          ${canAcc ? `<button class="tab-btn ${filters.family === 'accounting' ? 'active' : ''}" data-rfam="accounting">Comptabilité, Marges & Dépenses (${CATALOG.filter(x => x.family === 'accounting').length})</button>` : ''}
          ${canOps ? `<button class="tab-btn ${filters.family === 'operators' ? 'active' : ''}" data-rfam="operators">Performance Opérateurs (${CATALOG.filter(x => x.family === 'operators').length})</button>` : ''}
        </div>

        <div class="grid-12">
          <!-- Liste des états disponibles dans la famille -->
          <div class="col-4 stack-sm">
            ${familyReports.map(r => `
              <button class="card card-body-tight text-left" data-rep-id="${F.esc(r.id)}" style="cursor:pointer;border-color:${r.id === filters.reportId ? 'var(--primary)' : 'var(--border)'};background:${r.id === filters.reportId ? 'var(--primary-soft)' : 'var(--bg-surface)'};">
                <div class="font-bold" style="font-size:13.5px;color:${r.id === filters.reportId ? 'var(--primary)' : 'var(--text-main)'};">${F.esc(r.title)}</div>
                <div class="text-muted" style="font-size:12px;margin-top:3px;">${F.esc(r.desc)}</div>
              </button>
            `).join('')}
          </div>

          <!-- Aperçu en direct & Contrôles d'Impression A4 -->
          <div class="col-8 stack-md">
            <div class="card card-body-tight">
              <div class="row-between" style="flex-wrap:wrap;gap:10px;">
                <div class="row" style="flex-wrap:wrap;">
                  <label class="form-label" style="margin:0;">Du :</label>
                  <input type="date" class="input" id="rep-from" value="${F.esc(filters.dateFrom)}" style="width:142px;padding:6px 8px;" />
                  <label class="form-label" style="margin:0;">Au :</label>
                  <input type="date" class="input" id="rep-to" value="${F.esc(filters.dateTo)}" style="width:142px;padding:6px 8px;" />
                  ${filters.reportId === 'stock_product_card' ? `
                    <select class="select" id="rep-prod" style="width:220px;padding:6px 8px;">
                      ${state.products.map(p => `<option value="${F.esc(p.id)}" ${(filters.productId || (state.products[0] && state.products[0].id)) === p.id ? 'selected' : ''}>${F.esc(p.name)}</option>`).join('')}
                    </select>
                  ` : ''}
                </div>
                <div class="row">
                  <button class="btn btn-secondary btn-sm" id="rep-export-csv">Exporter CSV</button>
                  <button class="btn btn-primary" id="rep-print-a4">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                    Imprimer l'État en A4
                  </button>
                </div>
              </div>
            </div>

            ${filters.reportId === 'stock_custom_listing' ? `
              <!-- Panneau Multi-Critères du Listing Produits -->
              <div class="card card-body-tight stack-sm" style="background:var(--bg-subtle);">
                <div class="font-bold" style="font-size:13px;">Critères du Listing Produits Personnalisable</div>
                <div class="form-grid-3" style="gap:8px;">
                  <div class="form-group">
                    <label class="form-label">Regrouper par</label>
                    <select class="select" id="lst-groupby">
                      <option value="none" ${filters.lstGroupBy === 'none' ? 'selected' : ''}>Aucun (liste simple)</option>
                      <option value="location" ${filters.lstGroupBy === 'location' ? 'selected' : ''}>Emplacement rayon</option>
                      <option value="family" ${filters.lstGroupBy === 'family' ? 'selected' : ''}>Famille produit</option>
                      <option value="category" ${filters.lstGroupBy === 'category' ? 'selected' : ''}>Catégorie</option>
                      <option value="supplier" ${filters.lstGroupBy === 'supplier' ? 'selected' : ''}>Fournisseur</option>
                      <option value="stock_level" ${filters.lstGroupBy === 'stock_level' ? 'selected' : ''}>Niveau de stock</option>
                      <option value="brand" ${filters.lstGroupBy === 'brand' ? 'selected' : ''}>Marque</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Filtre Niveau de stock</label>
                    <select class="select" id="lst-level">
                      <option value="ALL" ${filters.lstStockLevel === 'ALL' ? 'selected' : ''}>Tous les niveaux</option>
                      <option value="in_stock" ${filters.lstStockLevel === 'in_stock' ? 'selected' : ''}>En stock (&gt; 0)</option>
                      <option value="out" ${filters.lstStockLevel === 'out' ? 'selected' : ''}>En rupture (= 0)</option>
                      <option value="low" ${filters.lstStockLevel === 'low' ? 'selected' : ''}>Stock critique (≤ min)</option>
                      <option value="normal" ${filters.lstStockLevel === 'normal' ? 'selected' : ''}>Stock normal</option>
                      <option value="over" ${filters.lstStockLevel === 'over' ? 'selected' : ''}>Surstock (≥ max)</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Tri des produits</label>
                    <select class="select" id="lst-sort">
                      <option value="name" ${filters.lstSort === 'name' ? 'selected' : ''}>Nom (A → Z)</option>
                      <option value="sku" ${filters.lstSort === 'sku' ? 'selected' : ''}>SKU / Référence</option>
                      <option value="price_desc" ${filters.lstSort === 'price_desc' ? 'selected' : ''}>Prix Vente TTC décroissant</option>
                      <option value="stock_asc" ${filters.lstSort === 'stock_asc' ? 'selected' : ''}>Stock croissant</option>
                      <option value="stock_desc" ${filters.lstSort === 'stock_desc' ? 'selected' : ''}>Stock décroissant</option>
                      <option value="value_desc" ${filters.lstSort === 'value_desc' ? 'selected' : ''}>Valeur stock décroissante</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Catégorie</label>
                    <select class="select" id="lst-cat">
                      <option value="ALL">Toutes catégories</option>
                      ${(state.settings.referentials.categories || []).map(c => `<option value="${F.esc(c)}" ${filters.lstCategory === c ? 'selected' : ''}>${F.esc(c)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Famille</label>
                    <select class="select" id="lst-fam">
                      <option value="ALL">Toutes familles</option>
                      ${(state.settings.referentials.families || []).map(f => `<option value="${F.esc(f)}" ${filters.lstFamily === f ? 'selected' : ''}>${F.esc(f)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Emplacement rayon</label>
                    <select class="select" id="lst-loc">
                      <option value="ALL">Tous emplacements</option>
                      ${(state.settings.referentials.locations || []).map(l => `<option value="${F.esc(l)}" ${filters.lstLocation === l ? 'selected' : ''}>${F.esc(l)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Fournisseur</label>
                    <select class="select" id="lst-sup">
                      <option value="ALL">Tous fournisseurs</option>
                      ${Array.from(new Set(state.products.map(p => p.supplier).filter(Boolean))).sort().map(s => `<option value="${F.esc(s)}" ${filters.lstSupplier === s ? 'selected' : ''}>${F.esc(s)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Produits en veille</label>
                    <select class="select" id="lst-dorm">
                      <option value="active" ${filters.lstDormantMode === 'active' ? 'selected' : ''}>Actifs uniquement</option>
                      <option value="all" ${filters.lstDormantMode === 'all' ? 'selected' : ''}>Actifs + En veille</option>
                      <option value="dormant" ${filters.lstDormantMode === 'dormant' ? 'selected' : ''}>En veille uniquement</option>
                    </select>
                  </div>
                </div>
                <div class="row-wrap" style="gap:14px;padding-top:4px;font-size:12.5px;">
                  <label class="row" style="gap:6px;cursor:pointer;"><input type="checkbox" id="lst-inc-stock" ${filters.lstIncludeStock ? 'checked' : ''} /> <strong>Prendre en compte / afficher le Stock & Valeur</strong></label>
                  <label class="row" style="gap:6px;cursor:pointer;"><input type="checkbox" id="lst-show-cost" ${filters.lstShowCost ? 'checked' : ''} /> Afficher Prix Achat / CUMP</label>
                  <label class="row" style="gap:6px;cursor:pointer;"><input type="checkbox" id="lst-show-bar" ${filters.lstShowBarcode ? 'checked' : ''} /> Afficher Code-barres EAN</label>
                </div>
              </div>
            ` : ''}

            <!-- Synthèse KPI de l'état -->
            ${reportData.summaryCards.length > 0 ? `
              <div class="grid-4">
                ${reportData.summaryCards.map(sc => `
                  <div class="kpi-card">
                    <div class="kpi-label">${F.esc(sc.label)}</div>
                    <div class="kpi-value money" style="font-size:16.5px;">${F.esc(sc.val)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <!-- Tableau aperçu -->
            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">${F.esc(reportData.meta.title)}</div>
                  <div class="text-muted" style="font-size:12px;">${F.esc(reportData.subtitle)} · ${reportData.rows.filter(r => !(r && r.__groupHeader)).length} ligne(s)</div>
                </div>
                <span class="badge badge-info">Format A4 prêt</span>
              </div>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>${reportData.headers.map(h => `<th>${F.esc(h)}</th>`).join('')}</tr>
                  </thead>
                  <tbody>
                    ${reportData.rows.length === 0
                      ? `<tr><td colspan="${reportData.headers.length}" class="text-center text-muted" style="padding:28px;">Aucune donnée pour les filtres actuels.</td></tr>`
                      : reportData.rows.map(r => r && r.__groupHeader
                        ? `<tr style="background:var(--primary-soft);font-weight:700;"><td colspan="${reportData.headers.length}" style="color:var(--primary-dark);">${F.esc(r.text)}</td></tr>`
                        : `<tr>${r.map(cell => `<td>${F.esc(cell)}</td>`).join('')}</tr>`
                      ).join('')
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-rfam]').forEach(b => b.addEventListener('click', () => { filters.family = b.dataset.rfam; render(container); }));
    container.querySelectorAll('[data-rep-id]').forEach(b => b.addEventListener('click', () => { filters.reportId = b.dataset.repId; render(container); }));
    container.querySelector('#rep-from').addEventListener('change', (e) => { filters.dateFrom = e.target.value; render(container); });
    container.querySelector('#rep-to').addEventListener('change', (e) => { filters.dateTo = e.target.value; render(container); });
    const rp = container.querySelector('#rep-prod');
    if (rp) {
      global.Gestock.App.enhanceProductSelect(rp, {
        products: state.products,
        includeDormant: true,
        priceMode: 'sale',
        compact: true,
        placeholder: 'Rechercher un produit (nom, SKU)...'
      });
      rp.addEventListener('change', (e) => { filters.productId = e.target.value; render(container); });
    }

    // Handlers des critères du Listing Produits Multi-Critères
    const bindLst = (id, key, isBool) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', (e) => {
        filters[key] = isBool ? e.target.checked : e.target.value;
        render(container);
      });
    };
    bindLst('#lst-groupby', 'lstGroupBy', false);
    bindLst('#lst-level', 'lstStockLevel', false);
    bindLst('#lst-sort', 'lstSort', false);
    bindLst('#lst-cat', 'lstCategory', false);
    bindLst('#lst-fam', 'lstFamily', false);
    bindLst('#lst-loc', 'lstLocation', false);
    bindLst('#lst-sup', 'lstSupplier', false);
    bindLst('#lst-dorm', 'lstDormantMode', false);
    bindLst('#lst-inc-stock', 'lstIncludeStock', true);
    bindLst('#lst-show-cost', 'lstShowCost', true);
    bindLst('#lst-show-bar', 'lstShowBarcode', true);

    container.querySelector('#rep-print-a4').addEventListener('click', () => printReportA4(reportData, state.settings));
    container.querySelector('#rep-export-csv').addEventListener('click', () => {
      const csvRows = reportData.rows.filter(r => !(r && r.__groupHeader));
      global.Gestock.CsvExport.downloadCSV(`etat-${filters.reportId}-${F.todayISO()}.csv`, reportData.headers, csvRows);
      global.Gestock.App.toast('État exporté en CSV.', 'success');
    });
  }

  function openCustomProductListing() {
    filters.family = 'stock';
    filters.reportId = 'stock_custom_listing';
    global.Gestock.App.navigate('reports');
  }

  function printProductCardA4(productId) {
    const state = global.Gestock.Store.getState();
    filters.productId = productId;
    const data = buildReportData('stock_product_card', state);
    printReportA4(data, state.settings);
  }

  function printDormantProductsA4() {
    const state = global.Gestock.Store.getState();
    const data = buildReportData('stock_dormant', state);
    printReportA4(data, state.settings);
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Reports = { render, openCustomProductListing, printProductCardA4, printDormantProductsA4 };
})(window);
