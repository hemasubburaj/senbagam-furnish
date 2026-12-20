// ---------------------------------------------------------
// Furnish — shared front-end logic
// ---------------------------------------------------------
const API_BASE = "https://senbagam-furnish.onrender.com/api";
const CART_KEY = "furnish_cart_v1";

/* ---------- API helper ---------- */
async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

/* ---------- cart (localStorage) ---------- */
const Cart = {
  keyOf(i) { return i.key || i.slug; },
  read() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
    catch { return []; }
  },
  write(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge();
  },
  // opts = { variant, color, size } — same product with different options = separate cart line
  add(slug, name, price, image, qty = 1, opts = {}) {
    const items = Cart.read();
    const { variant = '', color = '', size = '' } = opts;
    const key = (variant || color || size) ? [slug, variant, color, size].join('|') : slug;
    const existing = items.find(i => Cart.keyOf(i) === key);
    if (existing) { existing.qty += qty; existing.price = price; }
    else items.push({ key, slug, name, price, image, qty, variant, color, size });
    Cart.write(items);
  },
  updateQty(key, qty) {
    let items = Cart.read();
    if (qty <= 0) items = items.filter(i => Cart.keyOf(i) !== key);
    else items = items.map(i => Cart.keyOf(i) === key ? { ...i, qty } : i);
    Cart.write(items);
  },
  remove(key) {
    Cart.write(Cart.read().filter(i => Cart.keyOf(i) !== key));
  },
  clear() { Cart.write([]); },
  total() {
    return Cart.read().reduce((sum, i) => sum + i.price * i.qty, 0);
  },
  count() {
    return Cart.read().reduce((sum, i) => sum + i.qty, 0);
  }
};

/* ---------- small shared helpers ---------- */
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Store-wide public settings (whatsapp number, shipping rule, default policies) — fetched once per page
let _configPromise = null;
function getConfig() {
  if (!_configPromise) _configPromise = api('/config').catch(() => ({}));
  return _configPromise;
}

function readList(key) {
  try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function writeList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch {}
}

/* ---------- wishlist (localStorage) ---------- */
const Wishlist = {
  KEY: 'furnish_wishlist_v1',
  read() { return readList(Wishlist.KEY); },
  has(slug) { return Wishlist.read().includes(slug); },
  toggle(slug) {
    const list = Wishlist.read();
    const i = list.indexOf(slug);
    if (i >= 0) list.splice(i, 1); else list.unshift(slug);
    writeList(Wishlist.KEY, list);
    updateWishlistBadge();
    return i < 0;   // true = now in wishlist
  }
};

/* ---------- recently viewed (localStorage) ---------- */
const Recent = {
  KEY: 'furnish_recent_v1',
  read() { return readList(Recent.KEY); },
  push(slug) {
    const list = Recent.read().filter(s => s !== slug);
    list.unshift(slug);
    writeList(Recent.KEY, list.slice(0, 12));
  }
};

function updateWishlistBadge() {
  document.querySelectorAll('[data-wish-count]').forEach(el => {
    const n = Wishlist.read().length;
    el.textContent = n;
    el.style.display = n ? '' : 'none';
  });
}

/* ---------- coupon + server-side price quote (cart & checkout) ---------- */
const CouponStore = {
  KEY: 'furnish_coupon_v1',
  get() { try { return localStorage.getItem(CouponStore.KEY) || ''; } catch { return ''; } },
  set(c) { try { localStorage.setItem(CouponStore.KEY, c); } catch {} },
  clear() { try { localStorage.removeItem(CouponStore.KEY); } catch {} }
};
function cartPayloadItems() {
  return Cart.read().map(i => ({ slug: i.slug, qty: i.qty, variant: i.variant || '', color: i.color || '', size: i.size || '' }));
}
// -> { subtotal, discount, shipping, total, coupon } from the server (never trust browser maths)
function fetchQuote(coupon) {
  return api('/orders/quote', { method: 'POST', body: JSON.stringify({ items: cartPayloadItems(), coupon: coupon || '' }) });
}

/* ---------- toast ---------- */
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

function updateCartBadge() {
  document.querySelectorAll('[data-cart-count]').forEach(el => {
    el.textContent = Cart.count();
  });
}

/* ---------- nav mobile toggle ---------- */
function initNav() {
  const toggle = document.querySelector('[data-nav-toggle]');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => {
    const open = links.style.display === 'flex';
    links.style.display = open ? 'none' : 'flex';
    links.style.flexDirection = 'column';
    links.style.position = 'absolute';
    links.style.top = 'var(--nav-h)';
    links.style.left = 0;
    links.style.right = 0;
    links.style.background = 'var(--linen)';
    links.style.padding = '20px 28px';
    links.style.borderBottom = '1px solid var(--line)';
  });
}

/* ---------- material rail (fills marquee content) ---------- */
function initMaterialRail() {
  const track = document.querySelector('[data-material-rail]');
  if (!track) return;
  const materials = ['Solid Mahogany', 'Brass Vilakku', 'Cotton Bed Spread', 'Engineered Wood Wardrobe', 'Fabric Sofa', 'Foam Mattress', 'Solid Teakwood', 'Brass Pooja Items'];
  const loopContent = materials.concat(materials).map(m => `<span>${m}</span>`).join('');
  track.innerHTML = loopContent;
}

/* ---------- scroll reveal (Intersection Observer) ---------- */
function initScrollReveal() {
  const targets = document.querySelectorAll('.product-card, .cat-card');
  if (!('IntersectionObserver' in window) || targets.length === 0) {
    targets.forEach(t => t.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  targets.forEach(t => observer.observe(t));
}

/* ---------- newsletter form (footer, present on every page) ---------- */
function initNewsletterForm() {
  const form = document.querySelector('[data-newsletter-form]');
  if (!form) return;
  const msg = form.parentElement.querySelector('.form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.querySelector('input[type="email"]').value.trim();
    msg.textContent = '';
    msg.className = 'form-msg';
    try {
      const data = await api('/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
      msg.textContent = data.message;
      msg.classList.add('ok');
      form.reset();
    } catch (err) {
      msg.textContent = err.message;
      msg.classList.add('err');
    }
  });
}

/* ---------- price formatting (INR) ---------- */
function formatPrice(n) {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

/* ---------- product card renderer (home, products, related, wishlist) ---------- */
function discountPct(p) {
  return p.compare_at_price && p.compare_at_price > p.price
    ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
}
function needsOptions(p) {
  return (p.variants && p.variants.length) || (p.colors && p.colors.length) || (p.sizes && p.sizes.length);
}
function productCardHtml(p) {
  const pct = discountPct(p);
  const out = p.stock <= 0;
  const addBtn = (needsOptions(p) || out)
    ? `<a href="product.html?slug=${encodeURIComponent(p.slug)}" title="${out ? 'View details' : 'Choose options'}" class="card-round">${out ? '→' : '⚙'}</a>`
    : `<button type="button" title="Add to cart" data-add-to-cart='${esc(JSON.stringify({ slug: p.slug, name: p.name, price: p.price, image: p.image }))}'>+</button>`;
  return `
  <article class="product-card">
    <div class="product-media">
      ${out ? '<span class="product-tag tag-out">Out of stock</span>' : (pct ? `<span class="product-tag">${pct}% off</span>` : '')}
      <a href="product.html?slug=${encodeURIComponent(p.slug)}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></a>
      <div class="product-quick">
        ${addBtn}
        <button type="button" title="Quick view" data-quick-view="${esc(p.slug)}">👁</button>
        <a href="product.html?slug=${encodeURIComponent(p.slug)}" title="View details" class="card-round">→</a>
      </div>
    </div>
    <div class="product-body">
      <div class="product-cat">${esc(p.category)} · ${esc(p.material)}</div>
      <h3 class="product-name"><a href="product.html?slug=${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3>
      <div class="product-price">
        <span class="price-now">${formatPrice(p.price)}</span>
        ${pct ? `<span class="price-was">${formatPrice(p.compare_at_price)}</span><span class="off-txt">${pct}% OFF</span>` : ''}
      </div>
      ${(needsOptions(p) || out)
        ? `<a class="card-add" href="product.html?slug=${encodeURIComponent(p.slug)}">${out ? 'SOLD OUT' : 'CHOOSE OPTIONS'}</a>`
        : `<button type="button" class="card-add" data-add-to-cart='${esc(JSON.stringify({ slug: p.slug, name: p.name, price: p.price, image: p.image }))}'>ADD</button>`}
    </div>
  </article>`;
}

/* ---------- quick view modal ---------- */
async function openQuickView(slug) {
  let bg = document.getElementById('qv-bg');
  if (!bg) {
    bg = document.createElement('div');
    bg.id = 'qv-bg';
    bg.className = 'qv-bg';
    bg.innerHTML = '<div class="qv" role="dialog" aria-modal="true"><button class="qv-close" aria-label="Close">×</button><div id="qv-body"></div></div>';
    document.body.appendChild(bg);
    bg.addEventListener('click', (e) => { if (e.target === bg || e.target.classList.contains('qv-close')) bg.classList.remove('open'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') bg.classList.remove('open'); });
  }
  const body = document.getElementById('qv-body');
  body.innerHTML = '<p class="lede" style="padding:30px;">Loading…</p>';
  bg.classList.add('open');
  try {
    const p = await api(`/products/${encodeURIComponent(slug)}`);
    const pct = discountPct(p);
    const out = p.stock <= 0;
    const simple = !needsOptions(p) && !(p.comboItems && p.comboItems.length);
    body.innerHTML = `
      <div class="qv-grid">
        <img src="${esc(p.image)}" alt="${esc(p.name)}">
        <div>
          <span class="eyebrow">${esc(p.category)}</span>
          <h3 style="margin:8px 0 10px;">${esc(p.name)}</h3>
          <div class="product-price" style="margin-bottom:10px;"><span class="price-now" style="font-size:22px;">${formatPrice(p.price)}</span>
            ${pct ? `<span class="price-was">${formatPrice(p.compare_at_price)}</span> <span class="pd-badge">${pct}% off</span>` : ''}</div>
          <p class="lede" style="font-size:14px;">${esc((p.description || '').slice(0, 180))}${(p.description || '').length > 180 ? '…' : ''}</p>
          <p style="font-size:13px;color:var(--taupe);">${out ? 'Out of stock' : `${p.stock} in stock`}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
            ${simple && !out ? '<button class="btn btn-primary" id="qv-add">Add to cart</button>' : ''}
            <a class="btn btn-outline" href="product.html?slug=${encodeURIComponent(p.slug)}">${simple && !out ? 'Full details' : 'Choose options'}</a>
          </div>
        </div>
      </div>`;
    const add = document.getElementById('qv-add');
    if (add) add.addEventListener('click', () => { Cart.add(p.slug, p.name, p.price, p.image, 1); toast(`Added ${p.name} to cart`); bg.classList.remove('open'); });
  } catch {
    body.innerHTML = '<p class="lede" style="padding:30px;">Could not load this product right now.</p>';
  }
}

/* delegate add-to-cart + quick-view clicks anywhere on the page */
function initAddToCartDelegation() {
  document.body.addEventListener('click', (e) => {
    const qv = e.target.closest('[data-quick-view]');
    if (qv) { openQuickView(qv.dataset.quickView); return; }
    const btn = e.target.closest('[data-add-to-cart]');
    if (!btn) return;
    const { slug, name, price, image } = JSON.parse(btn.dataset.addToCart);
    Cart.add(slug, name, price, image, 1);
    const old = btn.textContent;
    btn.textContent = '✓';
    toast(`Added ${name} to cart`);
    setTimeout(() => { btn.textContent = old; }, 900);
  });
}

/* heart icon in every page header (links to wishlist.html) */
function initWishlistNav() {
  const actions = document.querySelector('.nav-actions');
  if (!actions || actions.querySelector('[data-wish-link]')) return;
  const a = document.createElement('a');
  a.className = 'icon-btn';
  a.href = 'wishlist.html';
  a.setAttribute('aria-label', 'Wishlist');
  a.setAttribute('data-wish-link', '');
  a.innerHTML = '♡<span class="cart-count" data-wish-count style="display:none">0</span>';
  actions.insertBefore(a, actions.firstChild);
  updateWishlistBadge();
}

document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initMaterialRail();
  updateCartBadge();
  initNewsletterForm();
  initAddToCartDelegation();
  initWishlistNav();
  initScrollReveal();
});
