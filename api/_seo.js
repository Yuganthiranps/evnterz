// Shared helpers for the server-rendered SEO pages and the sitemap.
// Only the public (publishable) Supabase key is used here; row-level security applies.
const SITE = 'https://evnterz.intecalic.in';
const SB = 'https://kmxzzfgtukywvtrnjrei.supabase.co';
const KEY = 'sb_publishable_nSbZU33I7kUTXwYxiNN4Rw_VjNBoWsN';

const COUNTRY = {
  'New York': 'US', 'San Francisco': 'US', 'Los Angeles': 'US', Chicago: 'US', Seattle: 'US', Austin: 'US', Boston: 'US', Dallas: 'US',
  Atlanta: 'US', Houston: 'US', Miami: 'US', 'San Jose': 'US',
  Dubai: 'AE', 'Abu Dhabi': 'AE', Sharjah: 'AE', Ajman: 'AE', 'Ras Al Khaimah': 'AE', Fujairah: 'AE',
  Singapore: 'SG', 'Kuala Lumpur': 'MY', Penang: 'MY', 'Johor Bahru': 'MY',
  Bangkok: 'TH', Phuket: 'TH', 'Chiang Mai': 'TH', Pattaya: 'TH',
  London: 'GB', Paris: 'FR', Berlin: 'DE', Amsterdam: 'NL', Barcelona: 'ES', Dublin: 'IE',
  Sydney: 'AU', Melbourne: 'AU', Brisbane: 'AU', Perth: 'AU'
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const slug = n => String(n || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function rest(path) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error('supabase ' + r.status);
  return r.json();
}

function headBlock({ title, desc, path, image, type = 'website', ld = [], noindex = false }) {
  const url = SITE + path, img = image || SITE + '/og.png';
  return `<!--SEO-->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Evnterz">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
${image ? '' : '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
<!--/SEO-->`;
}

module.exports = { SITE, COUNTRY, esc, clip, slug, rest, headBlock };
