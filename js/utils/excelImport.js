/**
 * GeStock Pro — Lecteur Excel (.xlsx / .csv / .tsv) 100% hors-ligne (sans dépendance externe)
 * Décompresse les fichiers .xlsx nativement via DecompressionStream('deflate-raw') du navigateur.
 */
(function (global) {
  'use strict';

  function parseCSVText(text) {
    const clean = text.replace(/^\uFEFF/, '');
    const lines = [];
    let current = [];
    let cell = '';
    let inQuotes = false;

    // Détection automatique du séparateur (; ou , ou tab)
    const firstLine = clean.split(/\r?\n/)[0] || '';
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const delim = tabCount > semiCount && tabCount > commaCount ? '\t' : (semiCount >= commaCount ? ';' : ',');

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { cell += '"'; i++; }
          else inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === delim) { current.push(cell.trim()); cell = ''; }
        else if (ch === '\r') { /* ignore */ }
        else if (ch === '\n') { current.push(cell.trim()); if (current.some(v => v !== '')) lines.push(current); current = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length > 0 || current.length > 0) {
      current.push(cell.trim());
      if (current.some(v => v !== '')) lines.push(current);
    }
    return lines;
  }

  async function inflateRaw(uint8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Votre navigateur ne supporte pas DecompressionStream. Veuillez enregistrer le fichier Excel au format CSV UTF-8.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(uint8);
    writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder('utf-8').decode(out);
  }

  async function unzipXlsxEntries(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);

    // Trouver End of Central Directory (signature 0x06054b50)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) throw new Error('Fichier .xlsx invalide (archive ZIP non reconnue).');

    const cdEntries = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);
    const files = {};

    for (let i = 0; i < cdEntries; i++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const compression = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);

      const name = new TextDecoder('utf-8').decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      cdOffset += 46 + nameLen + extraLen + commentLen;

      if (name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet1\.xml$/i.test(name)) {
        const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const slice = bytes.subarray(dataStart, dataStart + compSize);
        if (compression === 0) {
          files[name.toLowerCase()] = new TextDecoder('utf-8').decode(slice);
        } else if (compression === 8) {
          files[name.toLowerCase()] = await inflateRaw(slice);
        }
      }
    }
    return files;
  }

  function colRefToIndex(ref) {
    const letters = (ref || '').replace(/\d+/g, '').toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  }

  async function parseXlsxFile(file) {
    const buf = await file.arrayBuffer();
    const files = await unzipXlsxEntries(buf);
    const sheetXml = files['xl/worksheets/sheet1.xml'];
    if (!sheetXml) throw new Error('Aucune feuille de calcul (sheet1.xml) trouvée dans ce fichier Excel.');

    const parser = new DOMParser();
    const sharedStrings = [];
    if (files['xl/sharedstrings.xml']) {
      const ssDoc = parser.parseFromString(files['xl/sharedstrings.xml'], 'application/xml');
      const sis = ssDoc.getElementsByTagName('si');
      for (let i = 0; i < sis.length; i++) {
        const ts = sis[i].getElementsByTagName('t');
        let str = '';
        for (let j = 0; j < ts.length; j++) str += ts[j].textContent || '';
        sharedStrings.push(str);
      }
    }

    const shDoc = parser.parseFromString(sheetXml, 'application/xml');
    const rowNodes = shDoc.getElementsByTagName('row');
    const rows = [];

    for (let r = 0; r < rowNodes.length; r++) {
      const cellNodes = rowNodes[r].getElementsByTagName('c');
      const rowArr = [];
      for (let c = 0; c < cellNodes.length; c++) {
        const cell = cellNodes[c];
        const ref = cell.getAttribute('r') || '';
        const colIdx = ref ? colRefToIndex(ref) : c;
        const type = cell.getAttribute('t') || '';
        let val = '';

        if (type === 's') {
          const vNode = cell.getElementsByTagName('v')[0];
          const si = vNode ? parseInt(vNode.textContent, 10) : -1;
          val = sharedStrings[si] != null ? sharedStrings[si] : '';
        } else if (type === 'inlineStr') {
          const tNode = cell.getElementsByTagName('t')[0];
          val = tNode ? tNode.textContent : '';
        } else {
          const vNode = cell.getElementsByTagName('v')[0];
          val = vNode ? vNode.textContent : '';
        }

        while (rowArr.length < colIdx) rowArr.push('');
        rowArr[colIdx] = String(val || '').trim();
      }
      if (rowArr.some(v => v !== '')) rows.push(rowArr);
    }
    return rows;
  }

  /**
   * Normalise un nom de colonne Excel/CSV vers les champs de la fiche produit GeStock Pro
   */
  function normalizeHeader(h) {
    const s = String(h || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

    if (/^(nom|designation|produit|libelle|article|name|title)$/.test(s)) return 'name';
    if (/^(sku|ref|reference|code|codeproduit|codearticle)$/.test(s)) return 'sku';
    if (/^(codebarres|codebarre|ean|ean13|barcode|upc)$/.test(s)) return 'barcode';
    if (/^(categorie|category|cat)$/.test(s)) return 'category';
    if (/^(famille|family|souscategorie)$/.test(s)) return 'family';
    if (/^(marque|brand|fabricant)$/.test(s)) return 'brand';
    if (/^(unite|unit|uom|mesure)$/.test(s)) return 'unit';
    if (/^(prixachat|prixachatht|achat|achatht|cout|cump|purchaseprice|purchasepriceht)$/.test(s)) return 'purchasePriceHT';
    if (/^(prixventeht|venteht|pvht|salepriceht|prixht)$/.test(s)) return 'salePriceHT';
    if (/^(prixventettc|ventettc|pvttc|prixttc|prix|price|salepricettc|tarif)$/.test(s)) return 'salePriceTTC';
    if (/^(prixgros|prixgrosht|gros|wholesale)$/.test(s)) return 'wholesalePriceHT';
    if (/^(tva|tauxtva|vat|vatrate|taxe)$/.test(s)) return 'vatRate';
    if (/^(stock|quantite|qte|qty|stockinitial|stockqty)$/.test(s)) return 'stockQty';
    if (/^(seuilmin|stockmin|min|minstock|alerte)$/.test(s)) return 'minStock';
    if (/^(stockmax|max|maxstock)$/.test(s)) return 'maxStock';
    if (/^(emplacement|rayon|location|allee|emplacementrayon)$/.test(s)) return 'location';
    if (/^(fournisseur|supplier|vendor)$/.test(s)) return 'supplier';
    if (/^(reffournisseur|supplierref)$/.test(s)) return 'supplierRef';
    if (/^(poids|weight|weightkg)$/.test(s)) return 'weightKg';
    if (/^(dimensions|dim)$/.test(s)) return 'dimensions';
    if (/^(description|desc|notes)$/.test(s)) return 'description';
    return null;
  }

  function parseNumber(val, fallback = 0) {
    if (val == null || val === '') return fallback;
    const clean = String(val).replace(/\s+/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const n = Number(clean);
    return isNaN(n) ? fallback : n;
  }

  async function parseProductFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let matrix = [];

    if (ext === 'xlsx') {
      matrix = await parseXlsxFile(file);
    } else if (ext === 'csv' || ext === 'txt' || ext === 'tsv') {
      const text = await file.text();
      matrix = parseCSVText(text);
    } else {
      throw new Error('Format non supporté. Utilisez un fichier Excel (.xlsx) ou CSV (.csv).');
    }

    if (matrix.length < 2) {
      throw new Error('Le fichier doit contenir une ligne d\'en-têtes et au moins une ligne de produit.');
    }

    const rawHeaders = matrix[0];
    const mappedKeys = rawHeaders.map(normalizeHeader);
    const settings = global.Gestock.Store.getState().settings;
    const defVat = settings.finance.defaultVatRate;
    const V = global.Gestock.Valuation;

    const records = [];
    for (let i = 1; i < matrix.length; i++) {
      const row = matrix[i];
      const obj = {};
      mappedKeys.forEach((key, colIdx) => {
        if (key && row[colIdx] !== undefined && row[colIdx] !== '') {
          obj[key] = row[colIdx];
        }
      });

      if (!obj.name && !obj.sku) continue;

      const vatRate = obj.vatRate != null ? parseNumber(obj.vatRate, defVat) : defVat;
      const purchasePriceHT = parseNumber(obj.purchasePriceHT, 0);
      let salePriceHT = obj.salePriceHT != null ? parseNumber(obj.salePriceHT, 0) : null;
      let salePriceTTC = obj.salePriceTTC != null ? parseNumber(obj.salePriceTTC, 0) : null;

      if (salePriceHT == null && salePriceTTC != null) {
        salePriceHT = V.htFromTtc(salePriceTTC, vatRate, 2);
      } else if (salePriceHT != null && salePriceTTC == null) {
        salePriceTTC = V.ttcFromHt(salePriceHT, vatRate, settings.finance.decimals);
      } else if (salePriceHT == null && salePriceTTC == null) {
        salePriceHT = Math.round(purchasePriceHT * 1.25);
        salePriceTTC = V.ttcFromHt(salePriceHT, vatRate, settings.finance.decimals);
      }

      records.push({
        name: obj.name || ('Produit ' + (obj.sku || i)),
        sku: obj.sku || '',
        barcode: obj.barcode || '',
        category: obj.category || settings.referentials.categories[0] || 'Général',
        family: obj.family || '',
        brand: obj.brand || '',
        unit: (obj.unit || 'PCE').toUpperCase(),
        purchasePriceHT,
        salePriceHT,
        salePriceTTC,
        wholesalePriceHT: parseNumber(obj.wholesalePriceHT, 0),
        vatRate,
        stockQty: Math.max(0, Math.round(parseNumber(obj.stockQty, 0))),
        minStock: Math.max(0, Math.round(parseNumber(obj.minStock, 5))),
        maxStock: Math.max(0, Math.round(parseNumber(obj.maxStock, 100))),
        location: obj.location || '',
        supplier: obj.supplier || '',
        supplierRef: obj.supplierRef || '',
        weightKg: parseNumber(obj.weightKg, 0),
        dimensions: obj.dimensions || '',
        description: obj.description || ''
      });
    }

    return { rawHeaders, mappedKeys, records };
  }

  function downloadTemplate() {
    global.Gestock.CsvExport.downloadCSV(
      'modele-import-produits-gestock.csv',
      ['SKU', 'CodeBarres', 'Nom', 'Categorie', 'Famille', 'Marque', 'Unite', 'PrixAchatHT', 'PrixVenteTTC', 'TVA', 'Stock', 'SeuilMin', 'StockMax', 'Emplacement', 'Fournisseur', 'Description'],
      [
        ['AGR-SUC-50K', '6181100100209', 'Sucre Cristallisé Sac 50 kg', 'Agroalimentaire', 'Céréales & Farines', 'CSS', 'SAC', '26000', '32500', '18', '20', '5', '60', 'Allée A · Rack 01', 'Import Céréales Ouest SA', 'Sac de sucre blanc 50 kg'],
        ['BOI-SOD-24C', '6181100100216', 'Boisson Gazeuse Pack 24×33cl', 'Boissons', 'Eaux & Jus', 'FreshCola', 'PACK', '5200', '7200', '18', '35', '10', '100', 'Allée B · Zone Boissons', 'Sources & Boissons UEMOA', 'Pack 24 canettes 33cl']
      ]
    );
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.ExcelImport = { parseProductFile, downloadTemplate };
})(window);
