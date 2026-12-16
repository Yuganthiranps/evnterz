// Serves index.html for public pages with page-specific title, description, canonical URL,
// social preview tags and schema.org data, so search engines and link previews see real content.
// Routes (see vercel.json): /e/:id, /city/:slug, /privacy, /terms, /hackathons
const fs = require('fs');
const path = require('path');
const { SITE, COUNTRY, esc, clip, slug, rest, headBlock } = require('./_seo');

let TEMPLATE = null;
const template = () => TEMPLATE || (TEMPLATE = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8'));

const show = (html, view) => html
  .replace('<main id="v-discover">', '<main id="v-discover" class="hide">')
  .replace(`<main id="v-${view}" class="hide">`, `<main id="v-${view}">`);

const crumbs = items => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p }))
});

const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

async function eventPage(html, id) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { html, status: 404, head: notFound(`/e/${id}`) };
  const [e] = await rest(`events?id=eq.${id}&select=*`);
  if (!e) return { html, status: 404, head: notFound(`/e/${id}`) };
  let tickets = [];
  try { tickets = await rest(`ticket_types?event_id=eq.${id}&select=name,price_inr,quantity,sales_start,sales_end&order=sort`); } catch (x) {}

  const p = `/e/${e.id}`, url = SITE + p, where = [e.venue, e.city].filter(Boolean).join(', ');
  const start = new Date(e.starts_at), end = e.ends_at ? new Date(e.ends_at) : new Date(+start + 3 * 36e5);
  const past = end < new Date();
  const title = `${e.title} · ${[e.city, fmtDate(e.starts_at)].filter(Boolean).join(' · ')} | Evnterz`;
  const price = e.price_inr > 0 ? `Tickets from ₹${e.price_inr}` : 'Free entry';
  const desc = clip(`${String(e.description || e.title).trim().replace(/[.!\s]+$/, '')}. ${where ? where + '. ' : ''}${fmtDate(e.starts_at)}. ${price}. Book on Evnterz.`, 300);
  const mode = e.mode === 'online' ? 'Online' : e.mode === 'hybrid' ? 'Mixed' : 'Offline';
  const place = { '@type': 'Place', name: e.venue || e.city, address: { '@type': 'PostalAddress', addressLocality: e.city, addressCountry: COUNTRY[e.city] || 'IN' } };
  const virt = { '@type': 'VirtualLocation', url };
  const prices = (tickets.length ? tickets.map(t => t.price_inr || 0) : [e.price_inr || 0]);
  const offer = (name, pr, t) => ({
    '@type': 'Offer', name, url, price: pr, priceCurrency: 'INR',
    availability: past ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    validFrom: (t && t.sales_start) || e.created_at, ...(t && t.sales_end ? { validThrough: t.sales_end } : {})
  });
  const ld = {
    '@context': 'https://schema.org', '@type': 'Event', '@id': url + '#event',
    name: e.title, description: clip(e.description || e.title, 5000), url,
    startDate: start.toISOString(), endDate: end.toISOString(),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: `https://schema.org/${mode}EventAttendanceMode`,
    location: mode === 'Online' ? virt : mode === 'Mixed' ? [place, virt] : place,
    image: [e.cover_url || SITE + '/og.png'],
    organizer: { '@type': 'Organization', name: e.organiser_name || 'Evnterz community', url: SITE },
    offers: tickets.length > 1
      ? { '@type': 'AggregateOffer', url, priceCurrency: 'INR', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: tickets.length, offers: tickets.map(t => offer(t.name, t.price_inr || 0, t)) }
      : offer(tickets[0]?.name || 'General admission', prices[0], tickets[0]),
    ...(e.capacity ? { maximumAttendeeCapacity: e.capacity } : {}),
    ...(Array.isArray(e.speakers) && e.speakers.length ? { performer: e.speakers.filter(s => s && s.name).map(s => ({ '@type': 'Person', name: s.name })) } : {}),
    ...(e.tags && e.tags.length ? { keywords: e.tags.join(', ') } : {})
  };
  const bc = crumbs([['Events', '/'], ...(e.city ? [[`Events in ${e.city}`, `/city/${slug(e.city)}`]] : []), [e.title, p]]);
  html = show(html, 'event')
    .replace('<h1 id="eTitle"></h1>', `<h1 id="eTitle">${esc(e.title)}</h1>`)
    .replace('<p id="eDesc" style="margin:0;white-space:pre-line"></p>', `<p id="eDesc" style="margin:0;white-space:pre-line">${esc(e.description || '')}</p>`);
  return { html, status: 200, head: headBlock({ title, desc, path: p, image: e.cover_url, type: 'website', ld: [ld, bc] }) };
}

function notFound(p) {
  return headBlock({ title: 'Event not found | Evnterz', desc: 'This event is no longer available. Discover other events near you on Evnterz.', path: p, noindex: true });
}

async function cityPage(html, s) {
  let rows = [];
  try { rows = await rest(`events?select=id,title,city,starts_at&starts_at=gte.${new Date().toISOString()}&order=starts_at&limit=400`); } catch (x) {}
  const name = (rows.find(r => slug(r.city) === s) || {}).city || Object.keys(COUNTRY).concat(['Bengaluru','Chennai','Coimbatore','Hyderabad','Kochi','Kolkata','New Delhi','Mumbai','Ahmedabad','Goa','Jaipur','Lucknow','Madurai','Mysuru','Pondicherry','Pune','Tiruchirappalli','Visakhapatnam']).find(n => slug(n) === s);
  if (!name) return { html, status: 404, head: headBlock({ title: 'City not found | Evnterz', desc: 'Discover events near you on Evnterz.', path: `/city/${s}`, noindex: true }) };
  const list = rows.filter(r => r.city === name);
  const seen = new Set(), uniq = list.filter(r => { const k = r.title + r.starts_at; if (seen.has(k)) return false; seen.add(k); return true; });
  const p = `/city/${slug(name)}`;
  const title = `Events in ${name} · Concerts, runs, workshops & meetups | Evnterz`;
  const desc = clip(`${uniq.length ? uniq.length + ' upcoming events' : 'Upcoming events'} in ${name}: ${uniq.slice(0, 4).map(r => r.title).join(', ') || 'concerts, runs, comedy, workshops and meetups'}. Book tickets in a tap on Evnterz.`, 300);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `Events in ${name}`, url: SITE + p, isPartOf: { '@id': SITE + '/#website' },
      mainEntity: { '@type': 'ItemList', itemListElement: uniq.slice(0, 30).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/e/${r.id}`, name: r.title })) } },
    crumbs([['Events', '/'], [`Events in ${name}`, p]])
  ];
  return { html, status: 200, head: headBlock({ title, desc, path: p, ld }) };
}

const LEGAL = {
  privacy: ['Privacy policy | Evnterz by Intecalic Groups', 'How Evnterz by Intecalic Groups collects, uses and protects your personal data when you browse, book and host events.'],
  culturals: ['College culturals · Book fest passes with no platform fee | Evnterz', 'Book passes for college fests, culturals, concerts and dance nights on Evnterz. No platform fee: you pay only the ticket price, and track your booking to the gate.'],
  hackathons: ['College hackathons · Register your team | Evnterz', 'Find college hackathons across India, register your team in minutes, or post your own hackathon as an approved college organiser on Evnterz.'],
  terms: ['Terms and conditions | Evnterz by Intecalic Groups', 'The terms for using Evnterz by Intecalic Groups to discover, book and host events, including tickets, refunds and organiser responsibilities.']
};

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const t = q.get('t'), id = (q.get('id') || '').toLowerCase();
  let html = template(), out;
  try {
    if (t === 'event') out = await eventPage(html, id);
    else if (t === 'city') out = await cityPage(html, id);
    else if (LEGAL[t]) {
      const [title, desc] = LEGAL[t];
      out = { html: show(html, t), status: 200, head: headBlock({ title, desc, path: '/' + t, ld: [crumbs([['Evnterz', '/'], [title.split(' |')[0], '/' + t]])] }) };
    }
  } catch (err) { out = null; }
  if (out) html = out.html.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, out.head);
  res.statusCode = out ? out.status : 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
  res.end(html);
};
