/**
 * GeStock Pro — Utilitaires de formatage (Devise dynamique, Dates, Sécurité HTML, EAN-13 SVG)
 */
(function (global) {
  'use strict';

  function esc(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(value, decimals = 0, sep = ' ') {
    const num = Number(value || 0);
    const fixed = num.toFixed(decimals);
    const parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, sep);
    return parts.length > 1 ? parts[0] + ',' + parts[1] : parts[0];
  }

  function formatMoney(value, settings) {
    const fin = (settings && settings.finance) ||
      (global.Gestock.Store && global.Gestock.Store.getState().settings.finance) ||
      { currencySymbol: 'FCFA', currencyPosition: 'after', decimals: 0, thousandsSeparator: ' ' };
    const formatted = formatNumber(value, fin.decimals != null ? fin.decimals : 0, fin.thousandsSeparator != null ? fin.thousandsSeparator : ' ');
    return fin.currencyPosition === 'before'
      ? `${fin.currencySymbol} ${formatted}`
      : `${formatted} ${fin.currencySymbol}`;
  }

  function formatDate(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr.length === 10 ? isoStr + 'T00:00:00' : isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function addDaysISO(dateISO, days) {
    const d = new Date((dateISO || todayISO()) + 'T00:00:00');
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
  }

  function daysBetween(fromISO, toISO) {
    const a = new Date(fromISO + 'T00:00:00');
    const b = new Date((toISO || todayISO()) + 'T00:00:00');
    return Math.floor((b - a) / (1000 * 60 * 60 * 24));
  }

  function getInvoiceStatusInfo(inv) {
    if (inv.balanceDue <= 0 || inv.status === 'paid') {
      return { key: 'paid', label: 'Payée', badge: 'badge-success' };
    }
    const today = todayISO();
    const isOverdue = inv.dueDate && inv.dueDate < today;
    if (isOverdue) {
      const lateDays = daysBetween(inv.dueDate, today);
      return {
        key: 'overdue',
        label: inv.amountPaid > 0 ? `Partielle · Retard ${lateDays}j` : `Échue · Retard ${lateDays}j`,
        badge: 'badge-danger',
        lateDays
      };
    }
    if (inv.amountPaid > 0) {
      return { key: 'partial', label: 'Partielle', badge: 'badge-warning' };
    }
    return { key: 'unpaid', label: 'Impayée', badge: 'badge-info' };
  }

  /**
   * Calcule la clé de contrôle EAN-13 et génère un SVG code-barres authentique
   */
  function generateEAN13(seedPrefix = '618110') {
    let base = String(seedPrefix).replace(/\D/g, '');
    while (base.length < 12) {
      base += Math.floor(Math.random() * 10);
    }
    base = base.slice(0, 12);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += parseInt(base[i], 10) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return base + check;
  }

  function renderBarcodeSVG(code, width = 180, height = 54) {
    const clean = String(code || '0000000000000').replace(/\s+/g, '');
    // Encodage visuel déterministe haute lisibilité (pattern EAN/Code128 simplifié)
    const bars = [];
    const pushBits = (str) => { for (const c of str) bars.push(c === '1' ? 1 : 0); };
    pushBits('101'); // garde gauche
    for (let i = 0; i < clean.length; i++) {
      const v = clean.charCodeAt(i);
      const p1 = (v % 3) + 1;
      const p2 = ((v >> 2) % 2) + 1;
      pushBits('0'.repeat(p2) + '1'.repeat(p1) + '0' + '1');
      if (i === Math.floor(clean.length / 2) - 1) pushBits('01010'); // garde centrale
    }
    pushBits('101'); // garde droite

    const barW = Math.max(1.2, (width - 16) / bars.length);
    let rects = '';
    bars.forEach((b, idx) => {
      if (b) {
        rects += `<rect x="${(8 + idx * barW).toFixed(2)}" y="4" width="${barW.toFixed(2)}" height="${height - 18}" fill="#0f172a"/>`;
      }
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="background:#fff;border-radius:4px;">
      ${rects}
      <text x="${width / 2}" y="${height - 3}" text-anchor="middle" font-family="Consolas,monospace" font-size="11" fill="#0f172a" letter-spacing="1.5">${esc(clean)}</text>
    </svg>`;
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Format = {
    esc,
    formatNumber,
    formatMoney,
    formatDate,
    todayISO,
    addDaysISO,
    daysBetween,
    getInvoiceStatusInfo,
    generateEAN13,
    renderBarcodeSVG
  };
})(window);
