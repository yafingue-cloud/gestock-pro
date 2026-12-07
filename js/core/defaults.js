/**
 * GeStock Pro — Paramètres Généraux par défaut (FCFA / XOF, TVA 18%, IAS 2 / SYSCOHADA)
 * et Jeu de données de démonstration réaliste
 */
(function (global) {
  'use strict';

  function daysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  }

  function daysFromNow(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  const DEFAULT_COMPANY_LOGO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e40af"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs>' +
    '<rect width="120" height="120" rx="22" fill="url(#g)"/>' +
    '<path d="M26 78 L60 28 L94 78 L78 78 L60 50 L42 78 Z" fill="#ffffff"/>' +
    '<rect x="44" y="84" width="32" height="10" rx="5" fill="#93c5fd"/>' +
    '</svg>'
  );

  function createDefaultSettings() {
    return {
      company: {
        name: 'AFRIQUE DISTRIBUTION SARL',
        tradeName: 'GeStock Pro',
        tagline: 'Négoce, Distribution & Approvisionnement',
        logoDataUrl: DEFAULT_COMPANY_LOGO,
        address: 'Avenue Léopold Sédar Senghor, Immeuble Horizon',
        city: 'Dakar / Abidjan',
        country: 'Zone UEMOA',
        phone: '+221 33 821 45 60',
        email: 'contact@afrique-distribution.com',
        website: 'www.afrique-distribution.com',
        rccm: 'SN-DKR-2024-B-14820',
        taxId: 'NINEA 009482716 2G3',
        capital: '10 000 000 FCFA',
        invoiceFooter: 'En cas de retard de paiement, une pénalité légale pourra être appliquée. Marchandise vendue et livrée conforme — Normes SYSCOHADA / IAS 2.',
        ticketFooter: 'Merci de votre confiance ! Conservez votre ticket pour tout échange sous 7 jours.'
      },
      finance: {
        currencyCode: 'XOF',
        currencySymbol: 'FCFA',
        currencyPosition: 'after', // 'before' | 'after'
        decimals: 0,
        thousandsSeparator: ' ',
        accountingStandard: 'SYSCOHADA / IFRS (IAS 2)',
        valuationMethod: 'CUMP', // 'CUMP' | 'FIFO'
        defaultVatRate: 18,
        vatRates: [
          { id: 'vat_18', label: 'TVA Normale (18%)', rate: 18, isDefault: true },
          { id: 'vat_0', label: 'Exonéré (0%)', rate: 0, isDefault: false },
          { id: 'vat_9', label: 'Taux Réduit (9%)', rate: 9, isDefault: false }
        ],
        fiscalYearStart: '01-01'
      },
      numbering: {
        invoicePrefix: 'FAC-2026-',
        nextInvoiceNumber: 5,
        ticketPrefix: 'TKT-2026-',
        nextTicketNumber: 3,
        paymentPrefix: 'REG-2026-',
        nextPaymentNumber: 4,
        movementPrefix: 'MVT-2026-',
        nextMovementNumber: 12,
        poPrefix: 'BCF-2026-',
        nextPoNumber: 3,
        creditNotePrefix: 'AVR-2026-',
        nextCreditNoteNumber: 2,
        correctionPrefix: 'COR-2026-',
        nextCorrectionNumber: 2,
        cashDepositPrefix: 'VRS-2026-',
        nextCashDepositNumber: 3,
        supplierInvPrefix: 'FFR-2026-',
        nextSupplierInvNumber: 4,
        supplierPayPrefix: 'RGF-2026-',
        nextSupplierPayNumber: 3,
        transferPrefix: 'TRF-2026-',
        nextTransferNumber: 2,
        proformaPrefix: 'PRF-2026-',
        nextProformaNumber: 2,
        expensePrefix: 'DEP-2026-',
        nextExpenseNumber: 3,
        padding: 4
      },
      pos: {
        allowNegativeStock: false,
        strictCreditLimit: true,
        defaultPaymentTermDays: 30,
        defaultCreditLimit: 500000,
        maxDiscountPercent: 25,
        autoPrintReceipt: false,
        defaultWarehouseId: 'wh_main',
        paymentMethods: [
          { id: 'cash', label: 'Espèces', enabled: true, accountCode: '571' },
          { id: 'mobile', label: 'Mobile Money (Wave / OM)', enabled: true, accountCode: '5211' },
          { id: 'card', label: 'Carte Bancaire', enabled: true, accountCode: '5212' },
          { id: 'transfer', label: 'Virement Bancaire', enabled: true, accountCode: '521' },
          { id: 'check', label: 'Chèque', enabled: true, accountCode: '513' }
        ]
      },
      referentials: {
        categories: [
          'Électronique & Bureautique',
          'Agroalimentaire',
          'Boissons',
          'Hygiène & Entretien',
          'Fournitures & Papeterie',
          'Matériaux & Quincaillerie'
        ],
        families: [
          'Céréales & Farines',
          'Huiles & Condiments',
          'Produits Laitiers',
          'Eaux & Jus',
          'Matériel Caisse & IT',
          'Entretien Professionnel',
          'Papeterie Bureau'
        ],
        locations: [
          'Allée A · Rack 01',
          'Allée A · Rack 03',
          'Allée A · Rayon 04',
          'Allée A · Palette 02',
          'Allée B · Zone Boissons',
          'Allée C · Bureautique',
          'Allée D · Hygiène',
          'Zone Tech · Vitrine 02'
        ],
        units: [
          { code: 'PCE', label: 'Pièce (PCE)' },
          { code: 'CARTON', label: 'Carton (CTN)' },
          { code: 'SAC', label: 'Sac' },
          { code: 'PACK', label: 'Pack' },
          { code: 'KG', label: 'Kilogramme (KG)' },
          { code: 'L', label: 'Litre (L)' },
          { code: 'M', label: 'Mètre (M)' },
          { code: 'BOITE', label: 'Boîte' }
        ],
        warehouses: [
          { id: 'wh_main', code: 'ENT-01', name: 'Magasin Principal', location: 'Siège / Boutique', type: 'sale', isDefault: true },
          { id: 'wh_depot', code: 'ENT-02', name: 'Dépôt Zone Industrielle', location: 'Entrepôt Central', type: 'storage', isDefault: false }
        ]
      },
      extensions: {
        'ext-lots-fefo': { enabled: true, config: { warningDays: 45 } },
        'ext-warehouses': { enabled: true, config: {} },
        'ext-accounting': { enabled: true, config: { salesAccount: '701', vatAccount: '4431', clientAccount: '411' } },
        'ext-barcodes': { enabled: true, config: { showPrice: true } },
        'ext-webhooks': { enabled: true, config: { endpointUrl: 'https://api.exemple.com/webhooks/gestock', secret: 'whsec_demo_2026' } },
        'ext-loyalty': { enabled: true, config: { pointsPerAmount: 1000, pointValue: 10 } }
      }
    };
  }

  function createDefaultUsers() {
    return [
      { id: 'usr_admin', name: 'Moussa Coulibaly', login: 'admin', role: 'admin', pin: '1234', active: true, email: 'direction@afrique-distribution.com', createdAt: daysAgo(60) },
      { id: 'usr_manager', name: 'Aminata Ndiaye', login: 'gerant', role: 'manager', pin: '2222', active: true, email: 'gestion@afrique-distribution.com', createdAt: daysAgo(50) },
      { id: 'usr_cashier', name: 'Ibrahima Koné', login: 'caisse1', role: 'cashier', pin: '1111', active: true, email: 'caisse1@afrique-distribution.com', createdAt: daysAgo(45) },
      { id: 'usr_warehouse', name: 'Fatou Diop', login: 'stock1', role: 'warehouse', pin: '3333', active: true, email: 'magasin@afrique-distribution.com', createdAt: daysAgo(40) }
    ];
  }

  function createEmptyState() {
    return {
      version: 2,
      settings: createDefaultSettings(),
      products: [],
      customers: [
        {
          id: 'cust_walkin',
          code: 'CLI-0000',
          name: 'Client Comptoir (Passage)',
          type: 'particulier',
          phone: '',
          email: '',
          address: '',
          taxId: '',
          creditLimit: 0,
          paymentTermDays: 0,
          isWalkIn: true,
          loyaltyPoints: 0,
          notes: 'Client anonyme pour ventes comptant à la caisse.',
          createdAt: daysAgo(1)
        }
      ],
      suppliers: [],
      purchaseOrders: [],
      supplierInvoices: [],
      supplierPayments: [],
      supplierReminders: [],
      cashDeposits: [],
      invoices: [],
      proformas: [],
      expenses: [],
      payments: [],
      creditNotes: [],
      stockCorrections: [],
      stockTransfers: [],
      stockMovements: [],
      inventories: [],
      users: createDefaultUsers(),
      currentUserId: 'usr_admin',
      auditLogs: []
    };
  }

  function createDemoState() {
    const settings = createDefaultSettings();

    const products = [
      {
        id: 'prod_1',
        sku: 'AGR-RIZ-25K',
        barcode: '6181100100018',
        name: 'Riz Parfumé Brisé 25 kg',
        category: 'Agroalimentaire',
        brand: 'Royal Thaï',
        unit: 'SAC',
        description: 'Sac de 25 kg de riz parfumé qualité supérieure, calibre fin, conditionnement export.',
        purchasePriceHT: 13500,
        cump: 13750,
        salePriceHT: 15254,
        vatRate: 18,
        salePriceTTC: 18000,
        wholesalePriceHT: 14407,
        stockQty: 48,
        minStock: 15,
        maxStock: 120,
        warehouseStock: { wh_main: 18, wh_depot: 30 },
        location: 'Allée A · Rack 01',
        supplier: 'Import Céréales Ouest SA',
        supplierRef: 'ICO-R25',
        weightKg: 25,
        dimensions: '65 × 42 × 15 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_1a', date: daysAgo(35), qty: 20, unitCostHT: 13500, ref: 'MVT-2026-0001', lotNumber: 'LOT-RZ-2601' },
          { id: 'lay_1b', date: daysAgo(10), qty: 28, unitCostHT: 13928, ref: 'MVT-2026-0006', lotNumber: 'LOT-RZ-2602' }
        ],
        lots: [
          { lotNumber: 'LOT-RZ-2601', qty: 20, mfgDate: daysAgo(90), expiryDate: daysFromNow(240), warehouseId: 'wh_main' },
          { lotNumber: 'LOT-RZ-2602', qty: 28, mfgDate: daysAgo(30), expiryDate: daysFromNow(330), warehouseId: 'wh_depot' }
        ],
        createdAt: daysAgo(40)
      },
      {
        id: 'prod_2',
        sku: 'AGR-HUI-05L',
        barcode: '6181100100025',
        name: 'Huile Végétale Raffinée Bidon 5L',
        category: 'Agroalimentaire',
        brand: 'Soleil d’Or',
        unit: 'PCE',
        description: 'Bidon de 5 litres d’huile végétale raffinée enrichie en vitamine A, sans cholestérol.',
        purchasePriceHT: 4800,
        cump: 4800,
        salePriceHT: 5932,
        vatRate: 18,
        salePriceTTC: 7000,
        wholesalePriceHT: 5508,
        stockQty: 65,
        minStock: 20,
        maxStock: 150,
        warehouseStock: { wh_main: 25, wh_depot: 40 },
        location: 'Allée A · Rack 03',
        supplier: 'Huileries Modernes SA',
        supplierRef: 'HM-5L',
        weightKg: 4.8,
        dimensions: '18 × 14 × 29 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_2a', date: daysAgo(22), qty: 65, unitCostHT: 4800, ref: 'MVT-2026-0002', lotNumber: 'LOT-HV-091' }
        ],
        lots: [
          { lotNumber: 'LOT-HV-091', qty: 65, mfgDate: daysAgo(60), expiryDate: daysFromNow(180), warehouseId: 'wh_main' }
        ],
        createdAt: daysAgo(38)
      },
      {
        id: 'prod_3',
        sku: 'BOI-EAU-12P',
        barcode: '6181100100032',
        name: 'Eau Minérale Naturelle Pack 12×1.5L',
        category: 'Boissons',
        brand: 'Source Pure',
        unit: 'PACK',
        description: 'Pack filmé de 12 bouteilles d’eau minérale naturelle 1.5L faiblement minéralisée.',
        purchasePriceHT: 2100,
        cump: 2100,
        salePriceHT: 2966,
        vatRate: 18,
        salePriceTTC: 3500,
        wholesalePriceHT: 2627,
        stockQty: 92,
        minStock: 25,
        maxStock: 200,
        warehouseStock: { wh_main: 42, wh_depot: 50 },
        location: 'Allée B · Zone Boissons',
        supplier: 'Sources & Boissons UEMOA',
        supplierRef: 'SB-1215',
        weightKg: 18.4,
        dimensions: '38 × 28 × 33 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_3a', date: daysAgo(14), qty: 92, unitCostHT: 2100, ref: 'MVT-2026-0003', lotNumber: 'LOT-EA-44' }
        ],
        lots: [
          { lotNumber: 'LOT-EA-44', qty: 92, mfgDate: daysAgo(25), expiryDate: daysFromNow(300), warehouseId: 'wh_main' }
        ],
        createdAt: daysAgo(35)
      },
      {
        id: 'prod_4',
        sku: 'AGR-LAI-400',
        barcode: '6181100100049',
        name: 'Lait en Poudre Entier Boîte 400g',
        category: 'Agroalimentaire',
        brand: 'Vitalait',
        unit: 'BOITE',
        description: 'Boîte métallique hermétique de lait entier instantané 400g riche en calcium.',
        purchasePriceHT: 1850,
        cump: 1850,
        salePriceHT: 2373,
        vatRate: 18,
        salePriceTTC: 2800,
        wholesalePriceHT: 2119,
        stockQty: 9,
        minStock: 15,
        maxStock: 80,
        warehouseStock: { wh_main: 9, wh_depot: 0 },
        location: 'Allée A · Rayon 04',
        supplier: 'Lacto Distribution',
        supplierRef: 'LD-400',
        weightKg: 0.48,
        dimensions: '10 × 10 × 13 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_4a', date: daysAgo(50), qty: 9, unitCostHT: 1850, ref: 'MVT-2026-0004', lotNumber: 'LOT-LA-118' }
        ],
        lots: [
          { lotNumber: 'LOT-LA-118', qty: 9, mfgDate: daysAgo(150), expiryDate: daysFromNow(22), warehouseId: 'wh_main' }
        ],
        createdAt: daysAgo(50)
      },
      {
        id: 'prod_5',
        sku: 'ELE-IMP-TH80',
        barcode: '6181100100056',
        name: 'Imprimante Thermique Ticket 80mm USB/LAN',
        category: 'Électronique & Bureautique',
        brand: 'EpsonPro',
        unit: 'PCE',
        description: 'Imprimante de caisse thermique haute vitesse 250 mm/s, massicot automatique, interface USB & Ethernet.',
        purchasePriceHT: 58000,
        cump: 58000,
        salePriceHT: 76271,
        vatRate: 18,
        salePriceTTC: 90000,
        wholesalePriceHT: 70000,
        stockQty: 14,
        minStock: 5,
        maxStock: 30,
        warehouseStock: { wh_main: 6, wh_depot: 8 },
        location: 'Zone Tech · Vitrine 02',
        supplier: 'TechImport Afrique',
        supplierRef: 'TIA-TM80',
        weightKg: 1.7,
        dimensions: '19 × 14 × 14 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_5a', date: daysAgo(18), qty: 14, unitCostHT: 58000, ref: 'MVT-2026-0005', lotNumber: 'SER-2026-A' }
        ],
        lots: [],
        createdAt: daysAgo(30)
      },
      {
        id: 'prod_6',
        sku: 'ELE-SCA-2D',
        barcode: '6181100100063',
        name: 'Lecteur Code-Barres Laser 1D/2D Sans Fil',
        category: 'Électronique & Bureautique',
        brand: 'ScanMax',
        unit: 'PCE',
        description: 'Douchette code-barres USB + Bluetooth, lecture EAN-13 et QR Code, autonomie 24h.',
        purchasePriceHT: 22000,
        cump: 22000,
        salePriceHT: 31780,
        vatRate: 18,
        salePriceTTC: 37500,
        wholesalePriceHT: 28000,
        stockQty: 19,
        minStock: 5,
        maxStock: 40,
        warehouseStock: { wh_main: 11, wh_depot: 8 },
        location: 'Zone Tech · Vitrine 02',
        supplier: 'TechImport Afrique',
        supplierRef: 'TIA-SC2D',
        weightKg: 0.35,
        dimensions: '17 × 9 × 7 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_6a', date: daysAgo(20), qty: 19, unitCostHT: 22000, ref: 'MVT-2026-0005', lotNumber: 'SER-2026-B' }
        ],
        lots: [],
        createdAt: daysAgo(30)
      },
      {
        id: 'prod_7',
        sku: 'FOU-RAM-A4',
        barcode: '6181100100070',
        name: 'Carton 5 Rames Papier A4 80g',
        category: 'Fournitures & Papeterie',
        brand: 'Double A',
        unit: 'CARTON',
        description: 'Carton de 5 rames de 500 feuilles A4 80g/m² haute blancheur pour impression laser et jet d’encre.',
        purchasePriceHT: 11500,
        cump: 11500,
        salePriceHT: 14831,
        vatRate: 18,
        salePriceTTC: 17500,
        wholesalePriceHT: 13559,
        stockQty: 34,
        minStock: 10,
        maxStock: 100,
        warehouseStock: { wh_main: 14, wh_depot: 20 },
        location: 'Allée C · Bureautique',
        supplier: 'Papeterie Centrale',
        supplierRef: 'PC-A480',
        weightKg: 12.5,
        dimensions: '31 × 22 × 27 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_7a', date: daysAgo(15), qty: 34, unitCostHT: 11500, ref: 'MVT-2026-0007', lotNumber: '' }
        ],
        lots: [],
        createdAt: daysAgo(28)
      },
      {
        id: 'prod_8',
        sku: 'HYG-DET-05L',
        barcode: '6181100100087',
        name: 'Détergent Multi-Usages Bidon 5L Citron',
        category: 'Hygiène & Entretien',
        brand: 'CleanPro',
        unit: 'PCE',
        description: 'Nettoyant désinfectant concentré parfum citron pour sols et surfaces professionnelles.',
        purchasePriceHT: 2900,
        cump: 2900,
        salePriceHT: 3814,
        vatRate: 18,
        salePriceTTC: 4500,
        wholesalePriceHT: 3390,
        stockQty: 4,
        minStock: 12,
        maxStock: 60,
        warehouseStock: { wh_main: 4, wh_depot: 0 },
        location: 'Allée D · Hygiène',
        supplier: 'Chimie Propre SARL',
        supplierRef: 'CP-DET5',
        weightKg: 5.2,
        dimensions: '19 × 14 × 29 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_8a', date: daysAgo(28), qty: 4, unitCostHT: 2900, ref: 'MVT-2026-0008', lotNumber: 'LOT-CP-08' }
        ],
        lots: [
          { lotNumber: 'LOT-CP-08', qty: 4, mfgDate: daysAgo(80), expiryDate: daysFromNow(280), warehouseId: 'wh_main' }
        ],
        createdAt: daysAgo(28)
      },
      {
        id: 'prod_9',
        sku: 'BOI-JUS-12B',
        barcode: '6181100100094',
        name: 'Nectar de Mangue Carton 12×1L',
        category: 'Boissons',
        brand: 'TropiFruit',
        unit: 'CARTON',
        description: 'Carton de 12 briques 1 litre de nectar de mangue naturelle sans conservateurs.',
        purchasePriceHT: 7200,
        cump: 7200,
        salePriceHT: 9322,
        vatRate: 18,
        salePriceTTC: 11000,
        wholesalePriceHT: 8475,
        stockQty: 26,
        minStock: 10,
        maxStock: 80,
        warehouseStock: { wh_main: 12, wh_depot: 14 },
        location: 'Allée B · Zone Boissons',
        supplier: 'Sources & Boissons UEMOA',
        supplierRef: 'SB-MNG12',
        weightKg: 12.8,
        dimensions: '32 × 24 × 22 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_9a', date: daysAgo(12), qty: 26, unitCostHT: 7200, ref: 'MVT-2026-0009', lotNumber: 'LOT-TF-305' }
        ],
        lots: [
          { lotNumber: 'LOT-TF-305', qty: 26, mfgDate: daysAgo(40), expiryDate: daysFromNow(35), warehouseId: 'wh_main' }
        ],
        createdAt: daysAgo(25)
      },
      {
        id: 'prod_10',
        sku: 'AGR-FAR-50K',
        barcode: '6181100100100',
        name: 'Farine de Blé Boulangère Sac 50 kg (Exonéré)',
        category: 'Agroalimentaire',
        brand: 'Grands Moulins',
        unit: 'SAC',
        description: 'Farine de blé type T55 pour boulangerie et pâtisserie. Produit de première nécessité exonéré de TVA (0%).',
        purchasePriceHT: 18500,
        cump: 18500,
        salePriceHT: 21500,
        vatRate: 0,
        salePriceTTC: 21500,
        wholesalePriceHT: 20500,
        stockQty: 22,
        minStock: 10,
        maxStock: 80,
        warehouseStock: { wh_main: 7, wh_depot: 15 },
        location: 'Allée A · Palette 02',
        supplier: 'Grands Moulins Locaux',
        supplierRef: 'GML-50',
        weightKg: 50,
        dimensions: '80 × 50 × 20 cm',
        active: true,
        fifoLayers: [
          { id: 'lay_10a', date: daysAgo(9), qty: 22, unitCostHT: 18500, ref: 'MVT-2026-0010', lotNumber: 'LOT-GM-77' }
        ],
        lots: [
          { lotNumber: 'LOT-GM-77', qty: 22, mfgDate: daysAgo(15), expiryDate: daysFromNow(165), warehouseId: 'wh_depot' }
        ],
        createdAt: daysAgo(20)
      }
    ];

    const customers = [
      {
        id: 'cust_walkin',
        code: 'CLI-0000',
        name: 'Client Comptoir (Passage)',
        type: 'particulier',
        phone: '',
        email: '',
        address: '',
        taxId: '',
        creditLimit: 0,
        paymentTermDays: 0,
        isWalkIn: true,
        loyaltyPoints: 0,
        notes: 'Client par défaut pour les ventes comptant rapides en caisse.',
        createdAt: daysAgo(60)
      },
      {
        id: 'cust_1',
        code: 'CLI-0001',
        name: 'Établissements Diallo & Frères',
        type: 'entreprise',
        phone: '+221 77 542 18 90',
        email: 'compta@diallo-freres.sn',
        address: 'Zone Commerciale Liberté 6, Lot 14',
        taxId: 'NINEA 004128945 1A2',
        creditLimit: 1000000,
        paymentTermDays: 30,
        isWalkIn: false,
        loyaltyPoints: 420,
        notes: 'Client grossiste fidèle. Paiement par virement ou Wave sous 30 jours.',
        createdAt: daysAgo(55)
      },
      {
        id: 'cust_2',
        code: 'CLI-0002',
        name: 'Hôtel Le Baobab SARL',
        type: 'entreprise',
        phone: '+221 33 860 12 40',
        email: 'achats@hotel-baobab.com',
        address: 'Route de la Corniche Ouest',
        taxId: 'NINEA 007815230 2B1',
        creditLimit: 750000,
        paymentTermDays: 30,
        isWalkIn: false,
        loyaltyPoints: 310,
        notes: 'Commandes mensuelles agroalimentaire & boissons.',
        createdAt: daysAgo(50)
      },
      {
        id: 'cust_3',
        code: 'CLI-0003',
        name: 'Supermarché Horizon',
        type: 'entreprise',
        phone: '+225 07 48 92 10 33',
        email: 'direction@supermarche-horizon.ci',
        address: 'Boulevard Latrille, Cocody',
        taxId: 'CC 2401892-K',
        creditLimit: 1500000,
        paymentTermDays: 45,
        isWalkIn: false,
        loyaltyPoints: 680,
        notes: 'Compte clé grands volumes. Suivi échéances strict.',
        createdAt: daysAgo(45)
      },
      {
        id: 'cust_4',
        code: 'CLI-0004',
        name: 'Boulangerie Patisserie Soleil',
        type: 'entreprise',
        phone: '+221 76 310 44 22',
        email: 'soleil.boulangerie@gmail.com',
        address: 'Avenue Blaise Diagne',
        taxId: 'NINEA 006541209 1C4',
        creditLimit: 400000,
        paymentTermDays: 15,
        isWalkIn: false,
        loyaltyPoints: 150,
        notes: 'Achats réguliers de farine et huile.',
        createdAt: daysAgo(40)
      }
    ];

    // Factures réalistes : 1 échue impayée, 1 partiellement payée, 1 crédit en cours, 1 payée comptant
    const invoices = [
      {
        id: 'inv_1',
        number: 'FAC-2026-0001',
        docType: 'invoice',
        date: daysAgo(42),
        dueDate: daysAgo(12), // Échue depuis 12 jours !
        customerId: 'cust_1',
        customerName: 'Établissements Diallo & Frères',
        saleType: 'credit',
        warehouseId: 'wh_main',
        user: 'Ibrahima Koné',
        userId: 'usr_cashier',
        items: [
          { productId: 'prod_1', sku: 'AGR-RIZ-25K', name: 'Riz Parfumé Brisé 25 kg', qty: 15, unitPriceHT: 15254, discountPct: 0, vatRate: 18, netHT: 228810, vatAmount: 41186, totalTTC: 269996, unitCostHT: 13500 },
          { productId: 'prod_2', sku: 'AGR-HUI-05L', name: 'Huile Végétale Raffinée Bidon 5L', qty: 20, unitPriceHT: 5932, discountPct: 0, vatRate: 18, netHT: 118640, vatAmount: 21355, totalTTC: 139995, unitCostHT: 4800 }
        ],
        totalHT: 347450,
        totalVAT: 62541,
        totalTTC: 409991,
        amountPaid: 150000,
        balanceDue: 259991,
        status: 'partial',
        notes: 'Livraison bon N° BL-2026-014 — Acompte versé à la livraison.'
      },
      {
        id: 'inv_2',
        number: 'FAC-2026-0002',
        docType: 'invoice',
        date: daysAgo(18),
        dueDate: daysFromNow(12),
        customerId: 'cust_2',
        customerName: 'Hôtel Le Baobab SARL',
        saleType: 'credit',
        warehouseId: 'wh_main',
        user: 'Aminata Ndiaye',
        userId: 'usr_manager',
        items: [
          { productId: 'prod_3', sku: 'BOI-EAU-12P', name: 'Eau Minérale Naturelle Pack 12×1.5L', qty: 30, unitPriceHT: 2966, discountPct: 0, vatRate: 18, netHT: 88980, vatAmount: 16016, totalTTC: 104996, unitCostHT: 2100 },
          { productId: 'prod_9', sku: 'BOI-JUS-12B', name: 'Nectar de Mangue Carton 12×1L', qty: 15, unitPriceHT: 9322, discountPct: 0, vatRate: 18, netHT: 139830, vatAmount: 25169, totalTTC: 164999, unitCostHT: 7200 }
        ],
        totalHT: 228810,
        totalVAT: 41185,
        totalTTC: 269995,
        amountPaid: 0,
        balanceDue: 269995,
        status: 'unpaid',
        notes: 'Commande approvisionnement restaurant & séminaires.'
      },
      {
        id: 'inv_3',
        number: 'FAC-2026-0003',
        docType: 'invoice',
        date: daysAgo(8),
        dueDate: daysFromNow(37),
        customerId: 'cust_3',
        customerName: 'Supermarché Horizon',
        saleType: 'credit',
        warehouseId: 'wh_main',
        user: 'Moussa Coulibaly',
        userId: 'usr_admin',
        items: [
          { productId: 'prod_5', sku: 'ELE-IMP-TH80', name: 'Imprimante Thermique Ticket 80mm USB/LAN', qty: 3, unitPriceHT: 76271, discountPct: 5, vatRate: 18, netHT: 217372, vatAmount: 39127, totalTTC: 256499, unitCostHT: 58000 },
          { productId: 'prod_6', sku: 'ELE-SCA-2D', name: 'Lecteur Code-Barres Laser 1D/2D Sans Fil', qty: 4, unitPriceHT: 31780, discountPct: 5, vatRate: 18, netHT: 120764, vatAmount: 21738, totalTTC: 142502, unitCostHT: 22000 }
        ],
        totalHT: 338136,
        totalVAT: 60865,
        totalTTC: 399001,
        amountPaid: 200000,
        balanceDue: 199001,
        status: 'partial',
        notes: 'Équipement 3 nouvelles caisses. Acompte 50% réglé par virement.'
      },
      {
        id: 'inv_4',
        number: 'FAC-2026-0004',
        docType: 'invoice',
        date: daysAgo(3),
        dueDate: daysAgo(3),
        customerId: 'cust_4',
        customerName: 'Boulangerie Patisserie Soleil',
        saleType: 'cash',
        warehouseId: 'wh_main',
        user: 'Ibrahima Koné',
        userId: 'usr_cashier',
        items: [
          { productId: 'prod_10', sku: 'AGR-FAR-50K', name: 'Farine de Blé Boulangère Sac 50 kg (Exonéré)', qty: 10, unitPriceHT: 21500, discountPct: 0, vatRate: 0, netHT: 215000, vatAmount: 0, totalTTC: 215000, unitCostHT: 18500 }
        ],
        totalHT: 215000,
        totalVAT: 0,
        totalTTC: 215000,
        amountPaid: 215000,
        balanceDue: 0,
        status: 'paid',
        notes: 'Règlement comptant à l’enlèvement.'
      }
    ];

    const payments = [
      {
        id: 'pay_1',
        receiptNumber: 'REG-2026-0001',
        date: daysAgo(40),
        customerId: 'cust_1',
        customerName: 'Établissements Diallo & Frères',
        amount: 150000,
        method: 'mobile',
        methodLabel: 'Mobile Money (Wave / OM)',
        reference: 'WV-26018492',
        allocations: [{ invoiceId: 'inv_1', invoiceNumber: 'FAC-2026-0001', amount: 150000 }],
        user: 'Ibrahima Koné',
        notes: 'Acompte sur facture FAC-2026-0001'
      },
      {
        id: 'pay_2',
        receiptNumber: 'REG-2026-0002',
        date: daysAgo(7),
        customerId: 'cust_3',
        customerName: 'Supermarché Horizon',
        amount: 200000,
        method: 'transfer',
        methodLabel: 'Virement Bancaire',
        reference: 'VIR-SGBS-88412',
        allocations: [{ invoiceId: 'inv_3', invoiceNumber: 'FAC-2026-0003', amount: 200000 }],
        user: 'Aminata Ndiaye',
        notes: 'Acompte 50% matériel caisse'
      },
      {
        id: 'pay_3',
        receiptNumber: 'REG-2026-0003',
        date: daysAgo(3),
        customerId: 'cust_4',
        customerName: 'Boulangerie Patisserie Soleil',
        amount: 215000,
        method: 'cash',
        methodLabel: 'Espèces',
        reference: 'CAISSE-01',
        allocations: [{ invoiceId: 'inv_4', invoiceNumber: 'FAC-2026-0004', amount: 215000 }],
        user: 'Ibrahima Koné',
        notes: 'Paiement comptant caisse'
      }
    ];

    const stockMovements = [
      { id: 'mvt_1', number: 'MVT-2026-0001', date: daysAgo(35), type: 'IN', reason: 'Achat fournisseur', productId: 'prod_1', productName: 'Riz Parfumé Brisé 25 kg', sku: 'AGR-RIZ-25K', qty: 35, unitCostHT: 13500, totalCostHT: 472500, stockBefore: 0, stockAfter: 35, warehouseId: 'wh_main', refDoc: 'BL-ICO-402', lotNumber: 'LOT-RZ-2601', user: 'Admin' },
      { id: 'mvt_2', number: 'MVT-2026-0002', date: daysAgo(22), type: 'IN', reason: 'Achat fournisseur', productId: 'prod_2', productName: 'Huile Végétale Raffinée Bidon 5L', sku: 'AGR-HUI-05L', qty: 85, unitCostHT: 4800, totalCostHT: 408000, stockBefore: 0, stockAfter: 85, warehouseId: 'wh_depot', refDoc: 'BL-HM-119', lotNumber: 'LOT-HV-091', user: 'Admin' },
      { id: 'mvt_3', number: 'MVT-2026-0006', date: daysAgo(10), type: 'IN', reason: 'Réapprovisionnement', productId: 'prod_1', productName: 'Riz Parfumé Brisé 25 kg', sku: 'AGR-RIZ-25K', qty: 28, unitCostHT: 13928, totalCostHT: 389984, stockBefore: 20, stockAfter: 48, warehouseId: 'wh_depot', refDoc: 'BL-ICO-518', lotNumber: 'LOT-RZ-2602', user: 'Admin' },
      { id: 'mvt_4', number: 'MVT-2026-0008', date: daysAgo(42), type: 'OUT', reason: 'Vente client (Crédit)', productId: 'prod_1', productName: 'Riz Parfumé Brisé 25 kg', sku: 'AGR-RIZ-25K', qty: -15, unitCostHT: 13500, totalCostHT: 202500, stockBefore: 35, stockAfter: 20, warehouseId: 'wh_main', refDoc: 'FAC-2026-0001', lotNumber: 'LOT-RZ-2601', user: 'Caisse 01' },
      { id: 'mvt_5', number: 'MVT-2026-0009', date: daysAgo(18), type: 'OUT', reason: 'Vente client (Crédit)', productId: 'prod_3', productName: 'Eau Minérale Naturelle Pack 12×1.5L', sku: 'BOI-EAU-12P', qty: -30, unitCostHT: 2100, totalCostHT: 63000, stockBefore: 122, stockAfter: 92, warehouseId: 'wh_main', refDoc: 'FAC-2026-0002', lotNumber: 'LOT-EA-44', user: 'Caisse 01' },
      { id: 'mvt_6', number: 'MVT-2026-0010', date: daysAgo(8), type: 'OUT', reason: 'Vente client (Crédit)', productId: 'prod_5', productName: 'Imprimante Thermique Ticket 80mm USB/LAN', sku: 'ELE-IMP-TH80', qty: -3, unitCostHT: 58000, totalCostHT: 174000, stockBefore: 17, stockAfter: 14, warehouseId: 'wh_main', refDoc: 'FAC-2026-0003', lotNumber: 'SER-2026-A', user: 'Caisse 01' },
      { id: 'mvt_7', number: 'MVT-2026-0011', date: daysAgo(3), type: 'OUT', reason: 'Vente client (Comptant)', productId: 'prod_10', productName: 'Farine de Blé Boulangère Sac 50 kg (Exonéré)', sku: 'AGR-FAR-50K', qty: -10, unitCostHT: 18500, totalCostHT: 185000, stockBefore: 32, stockAfter: 22, warehouseId: 'wh_main', refDoc: 'FAC-2026-0004', lotNumber: 'LOT-GM-77', user: 'Caisse 01' }
    ];

    const suppliers = [
      { id: 'sup_1', code: 'FRN-0001', name: 'Import Céréales Ouest SA', phone: '+221 33 849 11 20', email: 'commandes@ico-cereales.com', address: 'Port Autonome, Zone Nord', taxId: 'NINEA 003190412 2G1', paymentTermDays: 30, notes: 'Fournisseur principal riz & céréales.' },
      { id: 'sup_2', code: 'FRN-0002', name: 'Sources & Boissons UEMOA', phone: '+221 33 832 54 00', email: 'commercial@sb-uemoa.com', address: 'Zone Industrielle SODIDA', taxId: 'NINEA 005218490 1B2', paymentTermDays: 30, notes: 'Livraison franco dès 50 packs.' },
      { id: 'sup_3', code: 'FRN-0003', name: 'TechImport Afrique', phone: '+225 27 22 41 88 10', email: 'b2b@techimport-afrique.ci', address: 'Plateau, Rue du Commerce', taxId: 'CC 1904821-T', paymentTermDays: 45, notes: 'Matériel POS, imprimantes & scanners.' },
      { id: 'sup_4', code: 'FRN-0004', name: 'Chimie Propre SARL', phone: '+221 77 615 20 90', email: 'ventes@chimiepropre.sn', address: 'Route de Rufisque Km 12', taxId: 'NINEA 008142900 1A9', paymentTermDays: 15, notes: 'Produits hygiène & détergents.' }
    ];

    const purchaseOrders = [
      {
        id: 'po_1',
        number: 'BCF-2026-0001',
        date: daysAgo(12),
        expectedDate: daysAgo(10),
        receivedDate: daysAgo(10),
        supplierId: 'sup_1',
        supplierName: 'Import Céréales Ouest SA',
        warehouseId: 'wh_depot',
        status: 'received',
        items: [
          { productId: 'prod_1', sku: 'AGR-RIZ-25K', name: 'Riz Parfumé Brisé 25 kg', qty: 28, unitCostHT: 13928, vatRate: 18, netHT: 389984, vatAmount: 70197, totalTTC: 460181 }
        ],
        totalHT: 389984,
        totalVAT: 70197,
        totalTTC: 460181,
        notes: 'Réapprovisionnement stock dépôt central — Réceptionné conforme.'
      },
      {
        id: 'po_2',
        number: 'BCF-2026-0002',
        date: daysAgo(2),
        expectedDate: daysFromNow(3),
        receivedDate: '',
        supplierId: 'sup_4',
        supplierName: 'Chimie Propre SARL',
        warehouseId: 'wh_main',
        status: 'sent',
        items: [
          { productId: 'prod_8', sku: 'HYG-DET-05L', name: 'Détergent Multi-Usages Bidon 5L Citron', qty: 30, unitCostHT: 2950, vatRate: 18, netHT: 88500, vatAmount: 15930, totalTTC: 104430 }
        ],
        totalHT: 88500,
        totalVAT: 15930,
        totalTTC: 104430,
        notes: 'Commande urgente suite alerte stock minimum — Prête à réceptionner.'
      }
    ];

    const creditNotes = [
      {
        id: 'cn_1',
        number: 'AVR-2026-0001',
        date: daysAgo(15),
        invoiceId: 'inv_2',
        invoiceNumber: 'FAC-2026-0002',
        customerId: 'cust_2',
        customerName: 'Hôtel Le Baobab SARL',
        reason: '2 cartons abîmés lors du transport',
        restock: false,
        items: [
          { productId: 'prod_9', sku: 'BOI-JUS-12B', name: 'Nectar de Mangue Carton 12×1L', qty: 2, unitPriceHT: 9322, vatRate: 18, netHT: 18644, vatAmount: 3356, totalTTC: 22000 }
        ],
        totalHT: 18644,
        totalVAT: 3356,
        totalTTC: 22000,
        appliedToInvoice: 22000,
        user: 'Aminata Ndiaye'
      }
    ];

    // Ajuster balanceDue de inv_2 pour cohérence avec l'avoir AVR-2026-0001
    const inv2 = invoices.find(i => i.id === 'inv_2');
    if (inv2) {
      inv2.balanceDue = Math.max(0, inv2.balanceDue - 22000);
      inv2.creditedAmount = 22000;
    }

    const auditLogs = [
      { id: 'aud_1', timestamp: new Date().toISOString(), user: 'Moussa Coulibaly', role: 'admin', action: 'SYSTEM_INIT', details: 'Initialisation environnement SYSCOHADA / IAS 2 (FCFA · TVA 18%)' },
      { id: 'aud_2', timestamp: new Date().toISOString(), user: 'Aminata Ndiaye', role: 'manager', action: 'CREDIT_NOTE', details: 'Émission avoir AVR-2026-0001 sur FAC-2026-0002 (22 000 FCFA)' },
      { id: 'aud_3', timestamp: new Date().toISOString(), user: 'Fatou Diop', role: 'warehouse', action: 'PO_SENT', details: 'Création bon de commande fournisseur BCF-2026-0002 (Chimie Propre SARL)' }
    ];

    const stockCorrections = [
      {
        id: 'cor_1',
        number: 'COR-2026-0001',
        date: daysAgo(5),
        direction: 'MIXED',
        reason: 'Régularisation contrôle rayon hebdomadaire',
        warehouseId: 'wh_main',
        notes: 'Casse 1 bidon détergent et surplus 2 packs eau constatés en rayon.',
        user: 'Fatou Diop',
        lines: [
          { productId: 'prod_3', sku: 'BOI-EAU-12P', productName: 'Eau Minérale Naturelle Pack 12×1.5L', direction: 'IN', qty: 2, unitCostHT: 2100, totalValueHT: 4200, stockBefore: 90, stockAfter: 92 },
          { productId: 'prod_8', sku: 'HYG-DET-05L', productName: 'Détergent Multi-Usages Bidon 5L Citron', direction: 'OUT', qty: 1, unitCostHT: 2900, totalValueHT: -2900, stockBefore: 5, stockAfter: 4 }
        ],
        totalInQty: 2,
        totalOutQty: 1,
        netValueHT: 1300
      }
    ];

    const cashDeposits = [
      {
        id: 'dep_1',
        number: 'VRS-2026-0001',
        date: daysAgo(3),
        user: 'Ibrahima Koné',
        amountDeposited: 360000,
        expectedAtDate: 365000,
        variance: -5000,
        method: 'Remise Coffre Espèces / Wave',
        reference: 'BRD-CAISSE-01',
        recordedBy: 'Moussa Coulibaly',
        notes: 'Versement arrêté caisse — Manquant de 5 000 FCFA constaté au comptage.'
      },
      {
        id: 'dep_2',
        number: 'VRS-2026-0002',
        date: daysAgo(6),
        user: 'Aminata Ndiaye',
        amountDeposited: 202000,
        expectedAtDate: 200000,
        variance: 2000,
        method: 'Dépôt Banque / Virement',
        reference: 'BRD-BNQ-114',
        recordedBy: 'Moussa Coulibaly',
        notes: 'Versement caisse gérance — Excédent de 2 000 FCFA constaté.'
      }
    ];

    const supplierInvoices = [
      {
        id: 'sinv_1',
        number: 'FFR-2026-0001',
        supplierRef: 'ICO-FA-2026-402',
        date: daysAgo(38),
        dueDate: daysAgo(8), // ÉCHUE depuis 8 jours !
        supplierId: 'sup_1',
        supplierName: 'Import Céréales Ouest SA',
        poNumber: 'BCF-2026-0001',
        totalHT: 389984,
        vatRate: 18,
        totalVAT: 70197,
        totalTTC: 460181,
        amountPaid: 200000,
        balanceDue: 260181,
        status: 'partial',
        notes: 'Approvisionnement Riz 25kg dépôt central — Solde échu à régler en priorité.'
      },
      {
        id: 'sinv_2',
        number: 'FFR-2026-0002',
        supplierRef: 'SB-2026-089',
        date: daysAgo(26),
        dueDate: daysFromNow(4), // Échéance proche dans 4 jours !
        supplierId: 'sup_2',
        supplierName: 'Sources & Boissons UEMOA',
        poNumber: '',
        totalHT: 295000,
        vatRate: 18,
        totalVAT: 53100,
        totalTTC: 348100,
        amountPaid: 0,
        balanceDue: 348100,
        status: 'unpaid',
        notes: 'Livraison Eau minérale & Nectars mangue.'
      },
      {
        id: 'sinv_3',
        number: 'FFR-2026-0003',
        supplierRef: 'TIA-INV-992',
        date: daysAgo(15),
        dueDate: daysFromNow(30),
        supplierId: 'sup_3',
        supplierName: 'TechImport Afrique',
        poNumber: '',
        totalHT: 650000,
        vatRate: 18,
        totalVAT: 117000,
        totalTTC: 767000,
        amountPaid: 400000,
        balanceDue: 367000,
        status: 'partial',
        notes: 'Lot imprimantes thermiques & lecteurs 2D.'
      }
    ];

    const supplierPayments = [
      {
        id: 'spay_1',
        receiptNumber: 'RGF-2026-0001',
        date: daysAgo(20),
        supplierId: 'sup_1',
        supplierName: 'Import Céréales Ouest SA',
        amount: 200000,
        method: 'transfer',
        methodLabel: 'Virement Bancaire',
        reference: 'VIR-ECOBANK-4412',
        allocations: [{ invoiceId: 'sinv_1', invoiceNumber: 'FFR-2026-0001', amount: 200000 }],
        user: 'Moussa Coulibaly',
        notes: 'Acompte sur facture ICO-FA-2026-402'
      },
      {
        id: 'spay_2',
        receiptNumber: 'RGF-2026-0002',
        date: daysAgo(10),
        supplierId: 'sup_3',
        supplierName: 'TechImport Afrique',
        amount: 400000,
        method: 'check',
        methodLabel: 'Chèque',
        reference: 'CHQ-SGBS-00918',
        allocations: [{ invoiceId: 'sinv_3', invoiceNumber: 'FFR-2026-0003', amount: 400000 }],
        user: 'Aminata Ndiaye',
        notes: 'Règlement partiel matériel POS'
      }
    ];

    const supplierReminders = [
      {
        id: 'srem_1',
        date: daysAgo(2),
        invoiceId: 'sinv_1',
        invoiceNumber: 'FFR-2026-0001',
        supplierId: 'sup_1',
        supplierName: 'Import Céréales Ouest SA',
        channel: 'Relance interne / Direction',
        note: 'Facture échue depuis 8j — Virement de solde 260 181 FCFA programmé pour cette semaine.',
        user: 'Aminata Ndiaye'
      }
    ];

    const stockTransfers = [
      {
        id: 'trf_1',
        number: 'TRF-2026-0001',
        date: daysAgo(6),
        timestamp: new Date(Date.now() - 6 * 86400000).toISOString(),
        fromWarehouseId: 'wh_depot',
        fromWarehouseName: 'Dépôt Zone Industrielle',
        toWarehouseId: 'wh_main',
        toWarehouseName: 'Magasin Principal',
        reason: 'Réapprovisionnement rayon vente boutique',
        user: 'Fatou Diop',
        lines: [
          { productId: 'prod_1', sku: 'AGR-RIZ-25K', productName: 'Riz Parfumé Brisé 25 kg', qty: 10, unitCostHT: 13750, totalValueHT: 137500 }
        ],
        totalQty: 10,
        totalValueHT: 137500
      }
    ];

    const proformas = [
      {
        id: 'prf_1',
        number: 'PRF-2026-0001',
        date: daysAgo(1),
        validUntil: daysFromNow(14),
        timestamp: new Date(Date.now() - 86400000).toISOString(),
        saleType: 'credit',
        customerId: 'cust_1',
        customerName: 'Supermarché Le Soleil SARL',
        customerPhone: '+221 77 412 88 00',
        status: 'open', // 'open' | 'converted'
        items: [
          { productId: 'prod_1', sku: 'AGR-RIZ-25K', productName: 'Riz Parfumé Brisé 25 kg', unit: 'SAC', qty: 10, unitPriceHT: 14831, unitPriceTTC: 17500, discountPct: 0, vatRate: 18, netHT: 148310, vatAmount: 26696, totalTTC: 175006 },
          { productId: 'prod_2', sku: 'AGR-HUI-20L', productName: 'Huile Végétale Raffinée Bidon 20L', unit: 'PCE', qty: 4, unitPriceHT: 16525, unitPriceTTC: 19500, discountPct: 0, vatRate: 18, netHT: 66100, vatAmount: 11898, totalTTC: 77998 }
        ],
        totalHT: 214410,
        totalVAT: 38594,
        totalTTC: 253004,
        notes: 'Offre valable 15 jours — Livraison magasin incluse.',
        user: 'Aminata Ndiaye',
        convertedInvoiceId: null,
        convertedInvoiceNumber: null,
        convertedAt: null,
        convertedBy: null
      }
    ];

    const expenses = [
      {
        id: 'exp_1',
        number: 'DEP-2026-0001',
        date: daysAgo(5),
        timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
        type: 'purchase',
        category: 'Transport & Fret Achat',
        accountCode: '611',
        label: 'Transport et manutention livraison Riz & Huile (BCF-2026-0001)',
        amount: 45000,
        method: 'cash',
        methodLabel: 'Espèces',
        reference: 'REC-TR-014',
        supplierId: 'sup_1',
        supplierName: 'Import Céréales Ouest SA',
        linkedDocType: 'po',
        linkedDocId: 'po_1',
        linkedDocNumber: 'BCF-2026-0001',
        beneficiary: 'Transporteur Diallo Express',
        notes: 'Frais d\'acheminement port -> dépôt',
        user: 'Aminata Ndiaye'
      },
      {
        id: 'exp_2',
        number: 'DEP-2026-0002',
        date: daysAgo(3),
        timestamp: new Date(Date.now() - 3 * 86400000).toISOString(),
        type: 'general',
        category: 'Loyer & Charges Locatives',
        accountCode: '622',
        label: 'Loyer mensuel magasin principal',
        amount: 185000,
        method: 'transfer',
        methodLabel: 'Virement Bancaire',
        reference: 'VIR-LOY-12',
        supplierId: '',
        supplierName: '',
        linkedDocType: '',
        linkedDocId: '',
        linkedDocNumber: '',
        beneficiary: 'SCI Immobilière Plateau',
        notes: 'Échéance mensuelle boutique',
        user: 'Moussa Coulibaly'
      }
    ];

    return {
      version: 7,
      settings,
      products,
      customers,
      suppliers,
      purchaseOrders,
      supplierInvoices,
      supplierPayments,
      supplierReminders,
      cashDeposits,
      invoices,
      proformas,
      expenses,
      payments,
      creditNotes,
      stockCorrections,
      stockTransfers,
      stockMovements,
      inventories: [],
      users: createDefaultUsers(),
      currentUserId: 'usr_admin',
      auditLogs
    };
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Defaults = {
    DEFAULT_COMPANY_LOGO,
    createDefaultSettings,
    createDefaultUsers,
    createEmptyState,
    createDemoState
  };
})(window);
