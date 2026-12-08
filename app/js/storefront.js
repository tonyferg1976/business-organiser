/* Builds the public online store as one self-contained HTML page from the app's data.
   Only items marked "Sell on the online store", published pages, chosen reviews and the website
   details are included; no other business data goes into the page. Global: STOREFRONT */
(function () {
  const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : '';
  const safeEmail = (m) => /^[^@\s"'<>]+@[^@\s"'<>]+\.[^@\s"'<>]+$/.test(String(m || '').trim()) ? String(m).trim() : '';
  const money = (v) => '$' + (Number(v) || 0).toLocaleString('en-AU', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const hex = (c, f) => /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : f;
  function onColour(bg) {
    const n = parseInt(bg.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const L = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    const lum = 0.2126 * L(r) + 0.7152 * L(g) + 0.0722 * L(b);
    return lum > 0.4 ? '#111827' : '#FFFFFF';
  }

  /** Very small text format: blank line = paragraph, "## " = heading, "- " = bullet. */
  function prose(text) {
    const blocks = String(text || '').replace(/\r/g, '').split(/\n{2,}/);
    return blocks.map((b) => {
      const lines = b.split('\n').filter((l) => l.trim());
      if (!lines.length) return '';
      let out = '', list = [];
      const flush = () => { if (list.length) { out += '<ul>' + list.map((l) => '<li>' + e(l) + '</li>').join('') + '</ul>'; list = []; } };
      let para = [];
      const flushP = () => { if (para.length) { out += '<p>' + para.map(e).join('<br>') + '</p>'; para = []; } };
      lines.forEach((l) => {
        if (/^##\s+/.test(l)) { flushP(); flush(); out += '<h3>' + e(l.replace(/^##\s+/, '')) + '</h3>'; }
        else if (/^-\s+/.test(l)) { flushP(); list.push(l.replace(/^-\s+/, '')); }
        else { flush(); para.push(l); }
      });
      flushP(); flush();
      return out;
    }).join('');
  }

  function placeholder(name, colour) {
    const initials = String(name || '?').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="' + colour + '"/><circle cx="330" cy="60" r="120" fill="#fff" fill-opacity=".08"/><circle cx="60" cy="280" r="90" fill="#fff" fill-opacity=".06"/><text x="200" y="172" text-anchor="middle" font-family="Arial, sans-serif" font-size="88" font-weight="700" fill="#fff" fill-opacity=".9">' + e(initials) + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function build(d, opts) {
    const o = opts || {};
    const s = d.site || {};
    const brand = hex(s.brandColor, '#0F766E'), accent = hex(s.accentColor, '#F59E0B');
    const onBrand = onColour(brand), onAccent = onColour(accent);
    const name = s.storeName || d.settings.businessName || 'Our store';
    const email = safeEmail(s.email);
    const siteUrl = safeUrl(s.siteUrl);
    const items = d.products.filter((p) => p.online === 'Yes').sort((a, b) => String(a.category || '').localeCompare(String(b.category || '')) || a.name.localeCompare(b.name));
    const cats = Array.from(new Set(items.map((p) => p.category || 'Other')));
    const pages = d.pages.filter((p) => p.published === 'Yes').sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    const menuPages = pages.filter((p) => p.menu === 'Yes');
    const footPages = pages.filter((p) => p.menu !== 'Yes');
    const shown = d.reviews.filter((r) => r.showOnSite === 'Yes').sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 6);
    const avg = d.reviews.length ? d.reviews.reduce((t, r) => t + (Number(r.rating) || 0), 0) / d.reviews.length : 0;
    const today = U.offset(0);
    const promos = d.discounts.filter((z) => z.showOnSite === 'Yes' && (!z.startDate || z.startDate <= today) && (!z.endDate || z.endDate >= today));
    const socials = [['Facebook', s.facebook], ['Instagram', s.instagram], ['LinkedIn', s.linkedin], ['Google reviews', s.google]].map(([l, u]) => [l, safeUrl(u)]).filter((x) => x[1]);
    const year = new Date().getFullYear();

    const kindLabel = { 'Physical product': 'Product', 'Service': 'Service', 'Booking or quote': 'Book or quote', 'Digital product': 'Instant download' };
    const priceHtml = (p) => (p.priceLabel ? e(p.priceLabel) : money(p.price)) + (Number(p.compareAtPrice) > Number(p.price) ? ' <s>' + money(p.compareAtPrice) + '</s>' : '');
    function action(p, big) {
      const cls = 'btn' + (big ? ' big' : '');
      const link = safeUrl(p.stripeLink);
      if (p.type === 'Booking or quote') return '<button type="button" class="' + cls + '" data-enquire="' + e(p.id) + '" data-type="' + (/quote/i.test(p.priceLabel || '') || Number(p.price) > 1000 ? 'Quote' : 'Booking') + '">' + (Number(p.price) > 1000 ? 'Get a quote' : 'Book now') + '</button>';
      if (p.type === 'Physical product' && (Number(p.stockQty) || 0) <= 0) return '<button type="button" class="' + cls + ' ghost" data-enquire="' + e(p.id) + '" data-type="Question">Out of stock · ask when it is back</button>';
      if (link) return '<a class="' + cls + '" href="' + e(link) + '" target="_blank" rel="noopener">Buy now</a>';
      return '<button type="button" class="' + cls + ' ghost" data-enquire="' + e(p.id) + '" data-type="Question">Ask about this</button>';
    }
    const img = (p) => p.image && /^data:image\/(jpeg|png|webp|gif);base64,/.test(p.image) ? p.image : placeholder(p.name, brand);

    const cards = items.map((p) => '<article class="card" data-cat="' + e(p.category || 'Other') + '" data-search="' + e((p.name + ' ' + (p.summary || '') + ' ' + (p.category || '')).toLowerCase()) + '">' +
      '<button type="button" class="card-img" data-detail="' + e(p.id) + '" aria-label="More about ' + e(p.name) + '"><img src="' + img(p) + '" alt="' + e(p.name) + '" loading="lazy"></button>' +
      '<div class="card-body"><span class="kind">' + e(kindLabel[p.type] || '') + '</span><h3><button type="button" class="linkish" data-detail="' + e(p.id) + '">' + e(p.name) + '</button></h3>' +
      (p.summary ? '<p>' + e(p.summary) + '</p>' : '') +
      '<div class="card-foot"><span class="price">' + priceHtml(p) + '</span>' + action(p) + '</div>' +
      (p.type === 'Physical product' && Number(p.stockQty) > 0 && Number(p.stockQty) <= 5 ? '<span class="low">Only ' + Number(p.stockQty) + ' left</span>' : '') +
      '</div></article>').join('');

    const details = items.map((p) => '<template id="d-' + e(p.id) + '"><img class="detail-img" src="' + img(p) + '" alt="' + e(p.name) + '"><span class="kind">' + e(kindLabel[p.type] || '') + '</span><h2>' + e(p.name) + '</h2><p class="price big">' + priceHtml(p) + '</p>' +
      prose(p.description || p.summary) + (p.type === 'Physical product' && s.shippingNote ? '<p class="muted">' + e(s.shippingNote) + '</p>' : '') + '<div class="detail-act">' + action(p, true) + '</div></template>').join('');

    const ldBusiness = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name, description: s.metaDescription || s.tagline || '', telephone: s.phone || undefined, email: email || undefined, address: s.address || undefined, areaServed: s.serviceArea || undefined, url: siteUrl || undefined };
    if (d.reviews.length) ldBusiness.aggregateRating = { '@type': 'AggregateRating', ratingValue: avg.toFixed(1), reviewCount: d.reviews.length };
    const ldItems = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': p.type === 'Physical product' || p.type === 'Digital product' ? 'Product' : 'Service', name: p.name, description: p.seoDescription || p.summary || '', offers: { '@type': 'Offer', price: Number(p.price) || 0, priceCurrency: 'AUD', availability: p.type === 'Physical product' && (Number(p.stockQty) || 0) <= 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' } } })) };
    const jsonLd = (obj) => '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
    const config = { email, endpoint: safeUrl(s.enquiryEndpoint), name, products: items.map((p) => ({ id: p.id, name: p.name })) };

    const title = name + (s.tagline ? ' | ' + s.tagline : '');
    const desc = s.metaDescription || s.tagline || '';

    return '<!doctype html>\n<html lang="en-AU">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + e(title) + '</title>\n<meta name="description" content="' + e(desc) + '">\n' +
      (siteUrl ? '<link rel="canonical" href="' + e(siteUrl) + '">\n<meta property="og:url" content="' + e(siteUrl) + '">\n' : '') +
      '<meta property="og:type" content="website">\n<meta property="og:title" content="' + e(title) + '">\n<meta property="og:description" content="' + e(desc) + '">\n' +
      '<meta name="generator" content="Business Command Centre">\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">\n' +
      jsonLd(ldBusiness) + '\n' + jsonLd(ldItems) + '\n' +
      '<style>\n:root{--brand:' + brand + ';--on-brand:' + onBrand + ';--accent:' + accent + ';--on-accent:' + onAccent + ';--ink:#111827;--muted:#4B5563;--line:#E5E7EB;--bg:#FAFAF9}\n' +
      '*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font:16px/1.6 Inter,system-ui,sans-serif;color:var(--ink);background:var(--bg)}a{color:var(--brand)}img{max-width:100%;display:block}\n' +
      'h1,h2,h3{font-family:"Space Grotesk",Inter,sans-serif;line-height:1.15;margin:0 0 .4em}h1{font-size:clamp(32px,5vw,52px)}h2{font-size:clamp(26px,3.4vw,36px)}h3{font-size:19px}\n' +
      '.wrap{max-width:1180px;margin:0 auto;padding:0 20px}.muted{color:var(--muted)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}\n' +
      '.bar{background:var(--accent);color:var(--on-accent);text-align:center;font-size:14px;font-weight:600;padding:8px 16px}\n' +
      'header.top{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.96);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}\n' +
      '.top .wrap{display:flex;align-items:center;gap:20px;min-height:68px;flex-wrap:wrap}.logo{font-family:"Space Grotesk",sans-serif;font-weight:700;font-size:21px;color:var(--ink);text-decoration:none;margin-right:auto}\n' +
      'nav.menu{display:flex;gap:18px;flex-wrap:wrap}nav.menu a{color:var(--ink);text-decoration:none;font-weight:500;font-size:15px;white-space:nowrap}nav.menu a:hover{color:var(--brand)}\n' +
      '.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:10px 18px;border-radius:10px;border:0;background:var(--brand);color:var(--on-brand);font:600 15px Inter,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap}.btn:hover{filter:brightness(1.08)}\n' +
      '.btn.ghost{background:#fff;color:var(--brand);border:1.5px solid var(--brand)}.btn.big{min-height:52px;font-size:16px;padding:12px 24px}.btn.light{background:#fff;color:var(--brand)}\n' +
      '.hero{background:var(--brand);color:var(--on-brand);padding:clamp(48px,8vw,96px) 0}.hero p{font-size:19px;max-width:620px;opacity:.92;margin:0 0 26px}.hero .acts{display:flex;gap:12px;flex-wrap:wrap}.hero .btn.ghost{background:transparent;color:var(--on-brand);border-color:currentColor}\n' +
      '.trust{display:flex;gap:28px;flex-wrap:wrap;margin-top:30px;font-size:14px;opacity:.9}.trust b{font-size:18px}\n' +
      'section{padding:64px 0}.head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:22px}\n' +
      '.filters{display:flex;gap:8px;flex-wrap:wrap}.chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;font:500 14px Inter,sans-serif;cursor:pointer;min-height:38px}.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}\n' +
      '.search{border:1px solid var(--line);border-radius:10px;height:42px;padding:0 14px;font:15px Inter,sans-serif;min-width:220px}\n' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:22px}\n' +
      '.card{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}.card-img{border:0;padding:0;background:none;cursor:pointer;aspect-ratio:4/3;overflow:hidden}.card-img img{width:100%;height:100%;object-fit:cover}\n' +
      '.card-body{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px;flex:1}.card-body p{margin:0;color:var(--muted);font-size:15px}.kind{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--brand)}\n' +
      '.linkish{background:none;border:0;padding:0;font:inherit;color:inherit;text-align:left;cursor:pointer}.linkish:hover{text-decoration:underline}\n' +
      '.card-foot{margin-top:auto;padding-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.price{font-weight:700;font-size:18px}.price s{font-weight:400;color:var(--muted);font-size:15px;margin-left:4px}.price.big{font-size:24px}\n' +
      '.low{font-size:13px;color:#B45309;font-weight:600}.empty{padding:30px;text-align:center;color:var(--muted)}\n' +
      '.reviews{background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.stars{color:#F59E0B;letter-spacing:2px}.rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:18px}.review{border:1px solid var(--line);border-radius:14px;padding:18px;background:var(--bg)}.review p{margin:8px 0}\n' +
      '.page{max-width:760px}.page ul{padding-left:20px}\n' +
      '.contact{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:36px}.contact dl{margin:0}.contact dt{font-weight:600;margin-top:12px}.contact dd{margin:2px 0 0}\n' +
      'form.enq{display:grid;gap:12px}form.enq label{display:grid;gap:4px;font-size:14px;font-weight:600}form.enq input,form.enq select,form.enq textarea{font:16px Inter,sans-serif;border:1px solid #D1D5DB;border-radius:10px;padding:10px 12px;min-height:44px;background:#fff}\n' +
      '.ok{background:#ECFDF5;color:#065F46;padding:12px 14px;border-radius:10px}.err{background:#FEF2F2;color:#991B1B;padding:12px 14px;border-radius:10px}\n' +
      'dialog{border:0;border-radius:18px;padding:0;width:min(640px,calc(100vw - 24px));max-height:calc(100vh - 32px)}dialog::backdrop{background:rgba(17,24,39,.55)}.dlg{padding:24px;overflow:auto;max-height:calc(100vh - 32px)}.close{float:right;border:0;background:#F3F4F6;border-radius:999px;width:40px;height:40px;font-size:18px;cursor:pointer}\n' +
      '.detail-img{border-radius:12px;margin-bottom:16px;aspect-ratio:4/3;object-fit:cover;width:100%}.detail-act{margin-top:20px}\n' +
      'footer{background:#111827;color:#D1D5DB;padding:40px 0;font-size:14px}footer a{color:#fff}footer .wrap{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}footer nav{display:flex;gap:16px;flex-wrap:wrap}\n' +
      ':focus-visible{outline:3px solid var(--accent);outline-offset:2px}@media (max-width:1180px){.call-num{display:none}}@media (max-width:640px){.top .wrap{gap:10px 16px;padding-top:10px}nav.menu{order:3;width:100%;overflow-x:auto;flex-wrap:nowrap;padding-bottom:10px;gap:20px}.trust{gap:8px 20px}.search{min-width:0;width:100%}}\n' +
      '@media (prefers-reduced-motion:reduce){*{transition:none!important}}\n</style>\n</head>\n<body>\n' +
      (o.preview ? '<div style="background:#111827;color:#fff;text-align:center;font-size:13px;padding:6px">Preview · buttons that open Stripe or email still work</div>\n' : '') +
      (s.announcement || promos.length ? '<div class="bar">' + e(s.announcement || '') + (s.announcement && promos.length ? ' · ' : '') + promos.map((z) => 'Use code ' + e(z.code) + ' for ' + (z.kind === 'Amount' ? money(z.value) : (Number(z.value) || 0) + '%') + ' off' + (z.endDate ? ' until ' + e(U.fmtDate(z.endDate).replace(/ \d{4}$/, '')) : '')).join(' · ') + '</div>\n' : '') +
      '<header class="top"><div class="wrap"><a class="logo" href="#top">' + e(name) + '</a><nav class="menu" aria-label="Main"><a href="#shop">Shop and book</a>' + (shown.length ? '<a href="#reviews">Reviews</a>' : '') + menuPages.map((p) => '<a href="#' + e(slug(p.slug || p.title)) + '">' + e(p.title) + '</a>').join('') + '<a href="#contact">Contact</a></nav>' +
      (s.phone ? '<a class="btn" href="tel:' + e(String(s.phone).replace(/[^0-9+]/g, '')) + '" aria-label="Call ' + e(s.phone) + '">Call<span class="call-num">&nbsp;' + e(s.phone) + '</span></a>' : '') + '</div></header>\n' +
      '<main id="top">\n<div class="hero"><div class="wrap"><h1>' + e(s.heroTitle || name) + '</h1>' + (s.heroText ? '<p>' + e(s.heroText) + '</p>' : '') +
      '<div class="acts"><a class="btn big light" href="#shop">Shop and book</a><a class="btn big ghost" href="#contact">Ask a question</a></div>' +
      '<div class="trust">' + (d.reviews.length ? '<span><b>' + avg.toFixed(1) + ' ★</b> from ' + d.reviews.length + ' reviews</span>' : '') + (s.serviceArea ? '<span>' + e(s.serviceArea) + '</span>' : '') + (s.licence ? '<span>' + e(s.licence) + '</span>' : '') + '</div></div></div>\n' +
      '<section id="shop"><div class="wrap"><div class="head"><div><h2>Shop and book</h2><p class="muted" style="margin:0">Buy online, book a visit or ask for a fixed quote.</p></div>' +
      '<label><span class="sr">Search</span><input class="search" type="search" id="q" placeholder="Search"></label></div>' +
      (cats.length > 1 ? '<div class="filters" role="group" aria-label="Categories"><button type="button" class="chip on" data-cat="">All</button>' + cats.map((c) => '<button type="button" class="chip" data-cat="' + e(c) + '">' + e(c) + '</button>').join('') + '</div><div style="height:18px"></div>' : '') +
      (items.length ? '<div class="grid" id="grid">' + cards + '</div><p class="empty" id="none" hidden>Nothing matches your search.</p>' : '<p class="empty">Products and services are coming soon.</p>') +
      '</div></section>\n' +
      (shown.length ? '<section class="reviews" id="reviews"><div class="wrap"><div class="head"><h2>What customers say</h2><p class="muted" style="margin:0"><span class="stars">★★★★★</span> ' + avg.toFixed(1) + ' average from ' + d.reviews.length + ' reviews</p></div><div class="rgrid">' +
        shown.map((r) => '<figure class="review" style="margin:0"><span class="stars" aria-label="' + Number(r.rating) + ' out of 5">' + '★'.repeat(Number(r.rating) || 0) + '</span><blockquote style="margin:0"><p>' + e(r.text) + '</p></blockquote><figcaption class="muted">' + e(r.customer) + ' · ' + e(r.platform) + '</figcaption></figure>').join('') + '</div></div></section>\n' : '') +
      pages.map((p) => '<section id="' + e(slug(p.slug || p.title)) + '"' + (p.menu !== 'Yes' ? ' style="padding:40px 0;border-top:1px solid var(--line)"' : '') + '><div class="wrap page"><h2>' + e(p.title) + '</h2>' + prose(p.body) + '</div></section>').join('\n') + '\n' +
      '<section id="contact" style="background:#fff;border-top:1px solid var(--line)"><div class="wrap contact"><div><h2>Contact us</h2><dl>' +
        (s.phone ? '<dt>Phone</dt><dd><a href="tel:' + e(String(s.phone).replace(/[^0-9+]/g, '')) + '">' + e(s.phone) + '</a></dd>' : '') +
        (email ? '<dt>Email</dt><dd><a href="mailto:' + e(email) + '">' + e(email) + '</a></dd>' : '') +
        (s.address ? '<dt>Address</dt><dd>' + e(s.address) + ' · <a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(s.address) + '" target="_blank" rel="noopener">Map</a></dd>' : '') +
        (s.hours ? '<dt>Hours</dt><dd>' + e(s.hours) + '</dd>' : '') + (s.serviceArea ? '<dt>Service area</dt><dd>' + e(s.serviceArea) + '</dd>' : '') +
        (socials.length ? '<dt>Follow us</dt><dd>' + socials.map(([l, u]) => '<a href="' + e(u) + '" target="_blank" rel="noopener">' + e(l) + '</a>').join(' · ') + '</dd>' : '') +
      '</dl></div><div><h3>Send us a message</h3>' + enquiryForm('contact', items) + '</div></div></section>\n</main>\n' +
      '<footer><div class="wrap"><div>© ' + year + ' ' + e(name) + (s.abn ? ' · ABN ' + e(s.abn) : '') + (s.licence ? '<br>' + e(s.licence) : '') + '<br>Card payments are processed securely by Stripe.</div><nav aria-label="Policies">' + footPages.map((p) => '<a href="#' + e(slug(p.slug || p.title)) + '">' + e(p.title) + '</a>').join('') + '</nav></div></footer>\n' +
      '<dialog id="dlg" aria-label="Details"><div class="dlg"><button type="button" class="close" aria-label="Close" data-close>✕</button><div id="dlg-body"></div></div></dialog>\n' +
      details + '\n<template id="enq-tpl"><h2 id="enq-title">Request a booking</h2><p class="muted" id="enq-sub"></p>' + enquiryForm('dialog', items) + '</template>\n' +
      '<script type="application/json" id="cfg">' + JSON.stringify(config).replace(/</g, '\\u003c') + '</script>\n' +
      '<script>\n' + STORE_JS + '\n</script>\n</body>\n</html>\n';
  }

  function enquiryForm(where, items) {
    return '<form class="enq" data-where="' + where + '" novalidate>' +
      '<label>Your name<input name="name" autocomplete="name" required></label>' +
      '<label>Email<input name="email" type="email" autocomplete="email" required></label>' +
      '<label>Phone<input name="phone" type="tel" autocomplete="tel"></label>' +
      '<label>What is it about?<select name="type"><option>Question</option><option>Booking</option><option>Quote</option></select></label>' +
      '<label>Product or service<select name="product"><option value="">General</option>' + items.map((p) => '<option value="' + e(p.id) + '">' + e(p.name) + '</option>').join('') + '</select></label>' +
      '<label>Preferred date (optional)<input name="date" type="date"></label>' +
      '<label>Message<textarea name="message" rows="4"></textarea></label>' +
      '<div class="msg" role="status"></div><button type="submit" class="btn big">Send</button></form>';
  }

  // Runs inside the published store page.
  const STORE_JS = "(function(){var cfg=JSON.parse(document.getElementById('cfg').textContent);var dlg=document.getElementById('dlg'),body=document.getElementById('dlg-body');" +
    "function openDlg(node){body.innerHTML='';body.appendChild(node);if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');}" +
    "function closeDlg(){if(dlg.close)dlg.close();else dlg.removeAttribute('open');}" +
    "function enquire(id,type){var t=document.getElementById('enq-tpl').content.cloneNode(true);var p=cfg.products.filter(function(x){return x.id===id})[0];t.getElementById('enq-title').textContent=type==='Quote'?'Get a quote':type==='Booking'?'Request a booking':'Ask a question';t.getElementById('enq-sub').textContent=p?p.name:'';var f=t.querySelector('form');f.elements.type.value=type||'Question';if(p)f.elements.product.value=p.id;openDlg(t);var n=dlg.querySelector('input');if(n)n.focus();}" +
    "document.addEventListener('click',function(ev){var b=ev.target.closest('[data-detail],[data-enquire],[data-close],.chip');if(!b)return;" +
    "if(b.hasAttribute('data-close')){closeDlg();return;}" +
    "if(b.hasAttribute('data-enquire')){enquire(b.getAttribute('data-enquire'),b.getAttribute('data-type'));return;}" +
    "if(b.hasAttribute('data-detail')){var tp=document.getElementById('d-'+b.getAttribute('data-detail'));if(tp)openDlg(tp.content.cloneNode(true));return;}" +
    "if(b.classList.contains('chip')){document.querySelectorAll('.chip').forEach(function(c){c.classList.toggle('on',c===b)});filter();}});" +
    "dlg.addEventListener('click',function(ev){if(ev.target===dlg)closeDlg();});" +
    "var q=document.getElementById('q');function filter(){var on=document.querySelector('.chip.on');var cat=on?on.getAttribute('data-cat'):'';var term=(q&&q.value||'').toLowerCase().trim();var shown=0;document.querySelectorAll('#grid .card').forEach(function(c){var ok=(!cat||c.getAttribute('data-cat')===cat)&&(!term||c.getAttribute('data-search').indexOf(term)>=0);c.hidden=!ok;if(ok)shown++;});var none=document.getElementById('none');if(none)none.hidden=shown>0;}if(q)q.addEventListener('input',filter);" +
    "document.addEventListener('submit',function(ev){var f=ev.target;if(!f.classList.contains('enq'))return;ev.preventDefault();var E=f.elements;var m=f.querySelector('.msg');m.className='msg';m.textContent='';" +
    "if(!E.name.value.trim()||!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(E.email.value.trim())){m.className='msg err';m.textContent='Please add your name and a valid email.';return;}" +
    "var prod=E.product.options[E.product.selectedIndex].text;var lines=['Name: '+E.name.value,'Email: '+E.email.value,'Phone: '+E.phone.value,'Type: '+E.type.value,'About: '+prod,'Preferred date: '+E.date.value,'','Message:',E.message.value];" +
    "if(cfg.endpoint){var fd=new FormData(f);fd.append('product_name',prod);fd.append('_subject',E.type.value+' request: '+prod);fetch(cfg.endpoint,{method:'POST',body:fd,headers:{Accept:'application/json'}}).then(function(r){if(!r.ok)throw 0;m.className='msg ok';m.textContent='Thanks, we have your message and will reply soon.';f.reset();}).catch(function(){m.className='msg err';m.textContent='Sorry, that did not send. Please call or email us.';});return;}" +
    "if(cfg.email){location.href='mailto:'+cfg.email+'?subject='+encodeURIComponent(E.type.value+' request: '+prod)+'&body='+encodeURIComponent(lines.join('\\n'));m.className='msg ok';m.textContent='Your email app should open with the message ready to send. If it does not, email '+cfg.email+'.';return;}" +
    "m.className='msg err';m.textContent='Online messages are not set up yet. Please call us.';});})();";

  (typeof window !== 'undefined' ? window : globalThis).STOREFRONT = { build, prose, placeholder };
})();
