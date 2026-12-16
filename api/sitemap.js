// /sitemap.xml: home, legal pages, one page per city with upcoming events, and every event page.
const { SITE, slug, rest } = require('./_seo');

module.exports = async (req, res) => {
  let rows = [];
  try { rows = await rest('events?select=id,city,starts_at,created_at,cover_url,title&order=starts_at.desc&limit=5000'); } catch (x) {}
  const now = Date.now(), day = 864e5;
  const x = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: '/', lastmod: today, freq: 'daily', pri: '1.0' },
    ...[...new Set(rows.filter(r => r.city && new Date(r.starts_at) > now).map(r => r.city))].sort()
      .map(c => ({ loc: `/city/${slug(c)}`, lastmod: today, freq: 'daily', pri: '0.8' })),
    ...rows.map(r => {
      const upcoming = new Date(r.starts_at) > now;
      return { loc: `/e/${r.id}`, lastmod: (r.created_at || r.starts_at).slice(0, 10), freq: upcoming ? 'daily' : 'yearly', pri: upcoming ? (new Date(r.starts_at) - now < 30 * day ? '0.9' : '0.7') : '0.3', img: r.cover_url, title: r.title };
    }),
    { loc: '/culturals', freq: 'daily', pri: '0.8' },
    { loc: '/hackathons', freq: 'daily', pri: '0.8' },
    { loc: '/privacy', freq: 'yearly', pri: '0.2' },
    { loc: '/terms', freq: 'yearly', pri: '0.2' }
  ];
  const body = urls.map(u => `<url><loc>${SITE}${x(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pri}</priority>${u.img && /^https?:\/\//.test(u.img) ? `<image:image><image:loc>${x(u.img)}</image:loc></image:image>` : ''}</url>`).join('\n');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`);
};
