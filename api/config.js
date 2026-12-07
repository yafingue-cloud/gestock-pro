/**
 * Vercel Serverless Function — GET /api/config (Durcie Multi-Tenant)
 * Retourne uniquement les paramètres publics de connexion Auth Supabase (jamais de service_role key),
 * uniquement en GET same-origin. Toute donnée métier reste protégée par JWT + PostgreSQL RLS.
 */
module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  // Bloquer les appels cross-site non autorisés
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') {
    return res.status(403).json({ ok: false, error: 'Cross-site access denied' });
  }

  const rawUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const isValidUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(rawUrl);

  return res.status(200).json({
    ok: true,
    platform: 'vercel',
    multiTenant: true,
    configured: Boolean(isValidUrl && anonKey.length > 20),
    url: isValidUrl ? rawUrl : '',
    anonKey: (isValidUrl && anonKey.length > 20) ? anonKey : ''
  });
};
