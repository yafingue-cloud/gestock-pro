/**
 * GeStock Pro — Moteur de valorisation des stocks (Norme IAS 2 / IFRS) & Calculs TVA
 * Supporte CUMP (Coût Unitaire Moyen Pondéré) et FIFO (Premier Entré, Premier Sorti)
 */
(function (global) {
  'use strict';

  function roundMoney(value, decimals = 0) {
    const factor = Math.pow(10, decimals);
    return Math.round((Number(value || 0) + Number.EPSILON) * factor) / factor;
  }

  function ttcFromHt(ht, vatRate, decimals = 0) {
    return roundMoney(Number(ht || 0) * (1 + Number(vatRate || 0) / 100), decimals);
  }

  function htFromTtc(ttc, vatRate, decimals = 2) {
    const divisor = 1 + Number(vatRate || 0) / 100;
    return roundMoney(Number(ttc || 0) / divisor, decimals);
  }

  /**
   * Calcule les montants d'une ligne de facture / caisse / proforma
   * Si overrideUnitTTC est fourni (>= 0), le calcul TTC reste exact sans dérive d'arrondi (1 FCFA)
   */
  function computeLineAmounts(unitPriceHT, qty, discountPct, vatRate, decimals = 0, overrideUnitTTC = null) {
    const q = Math.max(0, Number(qty || 0));
    const disc = Math.min(100, Math.max(0, Number(discountPct || 0)));
    const rate = Math.max(0, Number(vatRate || 0));

    if (overrideUnitTTC != null && overrideUnitTTC !== '' && !isNaN(Number(overrideUnitTTC))) {
      const uTTC = Math.max(0, Number(overrideUnitTTC));
      const grossTTC = uTTC * q;
      const totalTTC = roundMoney(grossTTC * (1 - disc / 100), decimals);
      const divisor = 1 + rate / 100;
      const netHT = roundMoney(totalTTC / divisor, decimals);
      const vatAmount = roundMoney(totalTTC - netHT, decimals);
      const grossHT = roundMoney(grossTTC / divisor, decimals);
      const discountAmount = roundMoney(Math.max(0, grossHT - netHT), decimals);
      return {
        grossHT,
        discountAmount,
        netHT,
        vatAmount,
        totalTTC
      };
    }

    const pHT = Math.max(0, Number(unitPriceHT || 0));
    const grossHT = pHT * q;
    const discountAmount = grossHT * (disc / 100);
    const netHT = roundMoney(grossHT - discountAmount, decimals);
    const vatAmount = roundMoney(netHT * (rate / 100), decimals);
    const totalTTC = roundMoney(netHT + vatAmount, decimals);

    return {
      grossHT: roundMoney(grossHT, decimals),
      discountAmount: roundMoney(discountAmount, decimals),
      netHT,
      vatAmount,
      totalTTC
    };
  }

  /**
   * Calcule le nouveau CUMP et ajoute une couche FIFO lors d'une entrée en stock (IAS 2)
   */
  function applyInboundValuation(product, qtyIn, unitCostHT, meta = {}) {
    const q = Math.max(0, Number(qtyIn || 0));
    const cost = Math.max(0, Number(unitCostHT != null ? unitCostHT : product.purchasePriceHT || 0));
    const oldQty = Math.max(0, Number(product.stockQty || 0));
    const oldCump = Number(product.cump || product.purchasePriceHT || 0);

    const newQty = oldQty + q;
    const newCump = newQty > 0
      ? Math.round((((oldQty * oldCump) + (q * cost)) / newQty) * 100) / 100
      : cost;

    const layers = Array.isArray(product.fifoLayers) ? product.fifoLayers.map(l => ({ ...l })) : [];
    if (q > 0) {
      layers.push({
        id: 'lay_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        date: meta.date || new Date().toISOString().slice(0, 10),
        qty: q,
        unitCostHT: cost,
        ref: meta.ref || '',
        lotNumber: meta.lotNumber || ''
      });
    }

    return {
      newQty,
      newCump,
      fifoLayers: layers,
      entryValue: q * cost
    };
  }

  /**
   * Calcule le coût de sortie (COGS / CMV) selon la méthode IAS 2 choisie (CUMP ou FIFO)
   */
  function applyOutboundValuation(product, qtyOut, method = 'CUMP') {
    const q = Math.max(0, Number(qtyOut || 0));
    const layers = Array.isArray(product.fifoLayers) ? product.fifoLayers.map(l => ({ ...l })) : [];
    const fallbackCost = Number(product.cump || product.purchasePriceHT || 0);

    // Consommation FIFO des couches pour garder la traçabilité cohérente quelle que soit la méthode
    let remaining = q;
    let fifoCogs = 0;
    const consumedLayers = [];

    for (let i = 0; i < layers.length && remaining > 0; i++) {
      const layer = layers[i];
      if (layer.qty <= 0) continue;
      const take = Math.min(layer.qty, remaining);
      layer.qty -= take;
      remaining -= take;
      fifoCogs += take * layer.unitCostHT;
      consumedLayers.push({ qty: take, unitCostHT: layer.unitCostHT, lotNumber: layer.lotNumber });
    }
    if (remaining > 0) {
      fifoCogs += remaining * fallbackCost;
    }

    const updatedLayers = layers.filter(l => l.qty > 0);
    const cumpCogs = q * fallbackCost;

    const totalCost = method === 'FIFO' ? fifoCogs : cumpCogs;
    const unitCostApplied = q > 0 ? Math.round((totalCost / q) * 100) / 100 : fallbackCost;

    return {
      newQty: Number(product.stockQty || 0) - q,
      totalCost,
      unitCostApplied,
      fifoLayers: updatedLayers,
      consumedLayers
    };
  }

  /**
   * Valeur comptable du stock d'un produit selon IAS 2 (au plus bas du coût et de la VNR)
   */
  function getProductStockValue(product, method = 'CUMP') {
    const qty = Math.max(0, Number(product.stockQty || 0));
    if (qty === 0) return 0;

    if (method === 'FIFO' && Array.isArray(product.fifoLayers) && product.fifoLayers.length > 0) {
      let layerQty = 0;
      let layerVal = 0;
      product.fifoLayers.forEach((l) => {
        layerQty += Number(l.qty || 0);
        layerVal += Number(l.qty || 0) * Number(l.unitCostHT || 0);
      });
      if (layerQty < qty) {
        layerVal += (qty - layerQty) * Number(product.cump || product.purchasePriceHT || 0);
      }
      return Math.round(layerVal);
    }

    return Math.round(qty * Number(product.cump || product.purchasePriceHT || 0));
  }

  function getMarginMetrics(product) {
    const cost = Number(product.cump || product.purchasePriceHT || 0);
    const sellHT = Number(product.salePriceHT || 0);
    const marginAmount = sellHT - cost;
    const marginPct = sellHT > 0 ? (marginAmount / sellHT) * 100 : 0;
    const markupPct = cost > 0 ? (marginAmount / cost) * 100 : 0;
    const coef = cost > 0 ? sellHT / cost : 0;
    return {
      cost,
      sellHT,
      marginAmount,
      marginPct: Math.round(marginPct * 10) / 10,
      markupPct: Math.round(markupPct * 10) / 10,
      coef: Math.round(coef * 100) / 100
    };
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Valuation = {
    roundMoney,
    ttcFromHt,
    htFromTtc,
    computeLineAmounts,
    applyInboundValuation,
    applyOutboundValuation,
    getProductStockValue,
    getMarginMetrics
  };
})(window);
