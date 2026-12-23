// ---------------------------------------------------------
// Site chrome: header search, category mega-menu, mobile drawer,
// footer links, WhatsApp links. Built from live product data.
// ---------------------------------------------------------
const CAT_ORDER = ['Combos', 'Bedroom', 'Wardrobe', 'Dressing Table', 'Living Room', 'Dining', 'Pooja'];
const SI = {
  chev: '<svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  arrow: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  trend: '<svg class="ic" viewBox="0 0 24 24"><path d="m3 17 6-6 4 4 8-8M15 7h6v6"/></svg>'
};

let _allProducts = null;
function getAllProducts() {
  if (!_allProducts) _allProducts = api('/products').catch(() => []);
  return _allProducts;
}

function buildTaxonomy(products) {
  const cats = {};
  products.forEach(p => {
    const c = cats[p.category] || (cats[p.category] = { name: p.category, count: 0, image: p.image, min: Infinity, types: {}, products: [] });
    c.count++; c.products.push(p); c.min = Math.min(c.min, p.price);
    if (p.type) {
      const t = c.types[p.type] || (c.types[p.type] = { name: p.type, count: 0, image: p.image });
      t.count++;
    }
  });
  const rank = (n) => { const i = CAT_ORDER.indexOf(n); return i < 0 ? 99 : i; };
  return Object.values(cats)
    .map(c => ({ ...c, types: Object.values(c.types).sort((a, b) => b.count - a.count) }))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

const catUrl = (c) => `products.html?category=${encodeURIComponent(c)}`;
const typeUrl = (c, t) => `products.html?category=${encodeURIComponent(c)}&type=${encodeURIComponent(t)}`;
const prodUrl = (p) => `product.html?slug=${encodeURIComponent(p.slug)}`;
const pctOff = (p) => (p.compare_at_price && p.compare_at_price > p.price) ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;

/* ---------- WhatsApp links + numbers ---------- */
function applyWhatsApp(cfg) {
  const num = (cfg && cfg.whatsapp) || '';
  if (!num) { document.querySelectorAll('[data-wa-link]').forEach(a => { a.hidden = true; }); return; }
  const href = `https://wa.me/${num}?text=${encodeURIComponent('Hello Senbagam Furniture, I would like to know more about your products.')}`;
  document.querySelectorAll('[data-wa-link]').forEach(a => { a.href = href; });
  const bulk = `https://wa.me/${num}?text=${encodeURIComponent('Hello Senbagam Furniture, I would like to place a bulk order. Please share details.')}`;
  document.querySelectorAll('[data-bulk-link]').forEach(a => { a.href = bulk; });
  const pretty = num.length === 12 && num.startsWith('91') ? `+91 ${num.slice(2, 7)} ${num.slice(7)}` : `+${num}`;
  document.querySelectorAll('[data-wa-number]').forEach(el => { el.textContent = pretty; });
}

/* ---------- mega menu ---------- */
function initMega(tax) {
  const list = document.getElementById('nav-cats');
  const mega = document.getElementById('mega');
  const nav = document.getElementById('head-nav');
  if (!list || !mega) return;

  list.innerHTML = tax.map(c => `<li><button type="button" class="nav-cat" data-cat="${esc(c.name)}" aria-expanded="false">${esc(c.name)}${SI.chev}</button></li>`).join('');

  const tile = (img, name, sub, href) => `<a class="mega-tile" href="${href}"><img src="${esc(img)}" alt="" loading="lazy"><span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`;

  function paint(name) {
    const c = tax.find(x => x.name === name);
    if (!c) return;
    const popular = [...c.products].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, 4);
    const tiles = c.types.length
      ? c.types.slice(0, 9).map(t => tile(t.image, t.name, `${t.count} product${t.count > 1 ? 's' : ''}`, typeUrl(c.name, t.name))).join('')
      : c.products.slice(0, 9).map(p => tile(p.image, p.name, formatPrice(p.price), prodUrl(p))).join('');
    mega.innerHTML = `
      <div class="mega-in">
        <ul class="mega-side">${tax.map(x => `<li><button type="button" data-mega-cat="${esc(x.name)}" class="${x.name === name ? 'on' : ''}">${esc(x.name)}<span>›</span></button></li>`).join('')}</ul>
        <div class="mega-main">
          <div class="mega-top"><h3>Shop ${esc(c.name)}</h3><a class="pill-link" href="${catUrl(c.name)}">View all ${SI.arrow}</a></div>
          <div class="mega-tiles">${tiles}</div>
          <div class="mega-pop-title">Popular in ${esc(c.name)}</div>
          <div class="mega-pop">${popular.map(p => `
            <a class="mega-card" href="${prodUrl(p)}">
              <div class="mc-img"><img src="${esc(p.image)}" alt="" loading="lazy">${pctOff(p) ? `<span class="mc-off">${pctOff(p)}% OFF</span>` : ''}</div>
              <div class="mc-name">${esc(p.name)}</div>
              <div class="mc-price"><b>${formatPrice(p.price)}</b>${pctOff(p) ? `<s>${formatPrice(p.compare_at_price)}</s>` : ''}</div>
            </a>`).join('')}</div>
        </div>
      </div>`;
    list.querySelectorAll('.nav-cat').forEach(b => { const on = b.dataset.cat === name; b.classList.toggle('open', on); b.setAttribute('aria-expanded', on); });
  }
  const close = () => { mega.hidden = true; list.querySelectorAll('.nav-cat').forEach(b => { b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }); };
  const open = (name) => { paint(name); mega.hidden = false; };

  list.addEventListener('click', e => {
    const b = e.target.closest('.nav-cat'); if (!b) return;
    (!mega.hidden && b.classList.contains('open')) ? close() : open(b.dataset.cat);
  });
  list.addEventListener('mouseover', e => {
    const b = e.target.closest('.nav-cat');
    if (b && window.matchMedia('(hover: hover)').matches) open(b.dataset.cat);
  });
  mega.addEventListener('mouseover', e => {
    const b = e.target.closest('[data-mega-cat]');
    if (b && !b.classList.contains('on')) paint(b.dataset.megaCat);
  });
  mega.addEventListener('click', e => {
    const b = e.target.closest('[data-mega-cat]'); if (b) paint(b.dataset.megaCat);
  });
  nav.addEventListener('mouseleave', close);
  document.addEventListener('click', e => { if (!e.target.closest('#head-nav')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

/* ---------- search with suggestions ---------- */
function initSearch(tax, products) {
  const form = document.getElementById('site-search-form');
  const input = document.getElementById('site-search');
  const pop = document.getElementById('search-pop');
  if (!form || !input || !pop) return;

  const types = [...new Set(tax.flatMap(c => c.types.map(t => t.name)))];
  const popularSearches = (types.length ? types : tax.map(c => c.name)).slice(0, 6);

  // typing placeholder: "Search for Cot" …
  const words = (popularSearches.length ? popularSearches : ['furniture']);
  let wi = 0, ci = 0, dir = 1, timer;
  function tick() {
    if (document.activeElement === input || input.value) return schedule(1200);
    const w = words[wi];
    ci += dir;
    input.placeholder = 'Search for ' + w.slice(0, ci);
    if (dir === 1 && ci >= w.length) { dir = -1; return schedule(1400); }
    if (dir === -1 && ci <= 0) { dir = 1; wi = (wi + 1) % words.length; return schedule(300); }
    schedule(dir === 1 ? 90 : 45);
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(tick, ms); }
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) tick(); else input.placeholder = 'Search for furniture';

  function showDefault() {
    pop.innerHTML = `
      <div class="sp-left"><div class="sp-title">Popular searches</div>
        <div class="sp-chips">${popularSearches.map(s => `<a href="products.html?q=${encodeURIComponent(s)}">${SI.trend}${esc(s)}</a>`).join('')}</div></div>
      <div class="sp-right"><div class="sp-head"><b>Popular categories</b><a class="pill-link" href="products.html">All products</a></div>
        <div class="sp-cats">${tax.slice(0, 6).map(c => `<a href="${catUrl(c.name)}"><img src="${esc(c.image)}" alt="" loading="lazy"><span><b>${esc(c.name)}</b><small>${c.count} product${c.count > 1 ? 's' : ''}</small></span></a>`).join('')}</div></div>`;
  }
  function showMatches(q) {
    const t = q.toLowerCase();
    const hits = products.filter(p => (p.name + ' ' + p.category + ' ' + (p.type || '') + ' ' + p.material).toLowerCase().includes(t)).slice(0, 6);
    pop.innerHTML = `<div class="sp-right sp-full">${hits.length
      ? `<div class="sp-head"><b>${hits.length} suggestion${hits.length > 1 ? 's' : ''}</b><a class="pill-link" href="products.html?q=${encodeURIComponent(q)}">See all results</a></div>
         <div class="sp-list">${hits.map(p => `<a href="${prodUrl(p)}"><img src="${esc(p.image)}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(p.category)}</small></span><em>${formatPrice(p.price)}</em></a>`).join('')}</div>`
      : `<div class="sp-head"><b>No matches for “${esc(q)}”</b></div><p class="sp-none">Try a different word, or <a href="products.html">browse all products</a>.</p>`}</div>`;
  }
  const refresh = () => { input.value.trim() ? showMatches(input.value.trim()) : showDefault(); pop.hidden = false; };
  input.addEventListener('focus', refresh);
  input.addEventListener('input', refresh);
  document.addEventListener('click', e => { if (!e.target.closest('#site-search-form')) pop.hidden = true; });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { pop.hidden = true; input.blur(); } });
  form.addEventListener('submit', e => { if (!input.value.trim()) { e.preventDefault(); input.focus(); } });
}

/* ---------- mobile drawer + footer links ---------- */
function initDrawer(tax) {
  const drawer = document.getElementById('drawer');
  const toggle = document.querySelector('[data-nav-toggle]');
  if (!drawer || !toggle) return;
  drawer.querySelector('[data-drawer-cats]').innerHTML = tax.map(c => `<li><a href="${catUrl(c.name)}">${esc(c.name)} <small>${c.count}</small></a></li>`).join('');
  const set = (open) => { drawer.hidden = !open; document.body.style.overflow = open ? 'hidden' : ''; toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', () => set(drawer.hidden));
  drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('[data-drawer-close]') || e.target.closest('a')) set(false); });
}
function initFooterLinks(tax) {
  const el = document.querySelector('[data-footer-cats]');
  if (el) el.innerHTML = tax.map(c => `<li><a href="${catUrl(c.name)}">${esc(c.name)}</a></li>`).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
  const [products, cfg] = await Promise.all([getAllProducts(), getConfig()]);
  applyWhatsApp(cfg);
  if (typeof updateWishlistBadge === 'function') updateWishlistBadge();
  const tax = buildTaxonomy(products);
  initMega(tax);
  initSearch(tax, products);
  initDrawer(tax);
  initFooterLinks(tax);
});

/* ---------- slide-in cart drawer (header cart icon) ---------- */
(function cartDrawer() {
  const bg = document.createElement('div');
  bg.className = 'cd-bg'; bg.hidden = true;
  bg.innerHTML = `<aside class="cd" role="dialog" aria-label="Your cart"><div class="cd-head"><b>Your cart</b><button type="button" data-cd-close aria-label="Close cart">&times;</button></div><div class="cd-body" data-cd-body></div><div class="cd-foot" data-cd-foot></div></aside>`;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(bg));
  const body = () => bg.querySelector('[data-cd-body]'), foot = () => bg.querySelector('[data-cd-foot]');
  function paint() {
    const items = Cart.read();
    if (!items.length) {
      body().innerHTML = '<div class="cd-empty"><p>Your cart is empty.</p><a class="pill-link" href="products.html">Browse products</a></div>';
      foot().innerHTML = ''; return;
    }
    body().innerHTML = items.map(i => {
      const k = Cart.keyOf(i), opt = [i.variant, i.color, i.size].filter(Boolean).join(' · ');
      return `<div class="cd-item"><img src="${esc(i.image)}" alt=""><div class="cd-info"><a href="product.html?slug=${encodeURIComponent(i.slug)}">${esc(i.name)}</a>${opt ? `<small>${esc(opt)}</small>` : ''}<b>${formatPrice(i.price)}</b>
        <div class="cd-qty"><button type="button" data-cd-dec="${esc(k)}" aria-label="Decrease">−</button><span>${i.qty}</span><button type="button" data-cd-inc="${esc(k)}" aria-label="Increase">+</button><button type="button" class="cd-rm" data-cd-rm="${esc(k)}">Remove</button></div></div></div>`;
    }).join('');
    const inCart = new Set(items.map(i => i.slug));
    getAllProducts().then(all => {
      const more = all.filter(p => !inCart.has(p.slug) && !(p.comboItems && p.comboItems.length)).slice(0, 4);
      const box = bg.querySelector('[data-cd-body]');
      if (!more.length || !box || box.querySelector('.cd-more')) return;
      box.insertAdjacentHTML('beforeend', `<div class="cd-more"><b>You may also like</b>${more.map(p => `<a href="product.html?slug=${encodeURIComponent(p.slug)}"><img src="${esc(p.image)}" alt=""><span>${esc(p.name)}<em>${formatPrice(p.price)}</em></span></a>`).join('')}</div>`);
    });
    foot().innerHTML = `<div class="cd-total"><span>Subtotal</span><b>${formatPrice(Cart.total())}</b></div><small>Shipping &amp; coupons are applied at cart / checkout.</small>
      <a class="card-add" href="checkout.html">CHECKOUT</a><a class="cd-view" href="cart.html">View full cart</a>`;
  }
  const open = () => { paint(); bg.hidden = false; document.body.style.overflow = 'hidden'; };
  const close = () => { bg.hidden = true; document.body.style.overflow = ''; };
  window.openCartDrawer = open;
  document.addEventListener('click', e => {
    const ic = e.target.closest('.head-icons a[href="cart.html"]');
    if (ic) { e.preventDefault(); open(); return; }
    if (bg.hidden) return;
    if (e.target === bg || e.target.closest('[data-cd-close]')) return close();
    const q = (a) => e.target.closest(`[${a}]`);
    let b;
    if ((b = q('data-cd-inc'))) { const k = b.dataset.cdInc; const it = Cart.read().find(i => Cart.keyOf(i) === k); if (it) Cart.updateQty(k, it.qty + 1); paint(); }
    else if ((b = q('data-cd-dec'))) { const k = b.dataset.cdDec; const it = Cart.read().find(i => Cart.keyOf(i) === k); if (it) Cart.updateQty(k, it.qty - 1); paint(); }
    else if ((b = q('data-cd-rm'))) { Cart.remove(b.dataset.cdRm); paint(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !bg.hidden) close(); });
})();

/* ---------- home: one "Shop {category}" block per real category ---------- */
async function renderCategoryBlocks() {
  const host = document.querySelector('[data-cat-blocks]');
  if (!host) return;
  const tax = buildTaxonomy(await getAllProducts()).filter(c => c.name !== 'Combos');
  host.innerHTML = tax.map(c => {
    const pop = [...c.products].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, 4);
    const tiles = c.types.length > 1 ? `<div class="cb-tiles">${c.types.map(t => `<a href="${typeUrl(c.name, t.name)}"><img src="${esc(t.image)}" alt="" loading="lazy"><b>${esc(t.name)}</b><small>${t.count} product${t.count > 1 ? 's' : ''}</small></a>`).join('')}</div>` : '';
    return `<section class="sec sec-tight cb"><div class="wrap-wide">
      <div class="cb-head"><h2>Shop ${esc(c.name)}</h2><a class="pill-link" href="${catUrl(c.name)}">View all</a></div>
      ${tiles}<div class="cb-pop">Popular in ${esc(c.name)}</div>
      <div class="product-grid">${pop.map(productCardHtml).join('')}</div></div></section>`;
  }).join('');
  host.querySelectorAll('.product-card').forEach(c => c.classList.add('is-visible'));
}
document.addEventListener('DOMContentLoaded', () => { renderCategoryBlocks(); });


/* ---------- gentle parallax (images drift slower than the page) ---------- */
(function parallax() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let ticking = false;
  function update() {
    ticking = false;
    const vh = window.innerHeight;
    document.querySelectorAll('[data-parallax]').forEach(el => {
      const host = el.parentElement, r = host.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const speed = parseFloat(el.dataset.parallax) || 0.08;
      const d = (r.top + r.height / 2 - vh / 2) * speed;
      el.style.setProperty('--py', (-d).toFixed(1) + 'px');
    });
    // footer wordmark drifts up as it enters
    const g = document.querySelector('.foot-giant');
    if (g) { const r = g.getBoundingClientRect(); if (r.top < vh) g.style.transform = `translateY(${((r.top - vh) * 0.12).toFixed(1)}px)`; }
  }
  const on = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on);
  document.addEventListener('DOMContentLoaded', () => setTimeout(update, 400));
  window.addEventListener('load', () => setTimeout(update, 600));
})();
