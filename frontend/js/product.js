// ---------------------------------------------------------
// Product detail page — gallery, options, tabs, item breakdown,
// combo customiser, WhatsApp enquiry, related / recently viewed.
// ---------------------------------------------------------
let P = null;               // current product
let CFG = {};               // public store config (whatsapp, shipping, policies)
let qty = 1;
const sel = { variant: '', color: '', size: '' };

// gallery
let gItems = [];            // [{type:'img'|'video', src}]
let gIndex = 0;

// combo state
let comboCategoryProducts = {};   // optionType -> [products]
let comboSelections = {};          // slotLabel -> product object

const $ = (id) => document.getElementById(id);
const isCombo = () => !!(P && Array.isArray(P.comboItems) && P.comboItems.length > 0);

/* ======================= helpers ======================= */
function activeVariant() {
  return (P.variants || []).find(v => v.name === sel.variant) || null;
}
function unitPrice() {
  const v = activeVariant();
  return v && v.price != null ? v.price : P.price;
}
function availableStock() {
  const v = activeVariant();
  return v && v.stock != null ? v.stock : P.stock;
}
function hasOptions() {
  return (P.variants || []).length || (P.colors || []).length || (P.sizes || []).length;
}
function shortText(t, n = 220) {
  t = (t || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 120)) + '…';
}
function youtubeEmbed(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : '';
}
function showMsg(id, text, ms = 2800) {
  const el = $(id);
  el.textContent = text;
  if (ms) setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, ms);
}

/* ======================= load ======================= */
async function loadProduct() {
  const slug = new URLSearchParams(location.search).get('slug');
  if (!slug) return showError('We couldn\'t find that product.', false);
  try {
    // product + store config + related + recently viewed in parallel (no duplicate calls)
    const recentSlugs = Recent.read().filter(s => s !== slug).slice(0, 8);
    const [prod, cfg, related, recent] = await Promise.all([
      api(`/products/${encodeURIComponent(slug)}`),
      getConfig(),
      api(`/products/${encodeURIComponent(slug)}/related`).catch(() => []),
      recentSlugs.length ? api(`/products/by-slugs?slugs=${encodeURIComponent(recentSlugs.join(','))}`).catch(() => []) : Promise.resolve([])
    ]);
    P = prod; CFG = cfg || {};
    renderProduct();
    renderProductCards('related-wrap', 'related-list', related);
    renderProductCards('recent-wrap', 'recent-list', recent);
    Recent.push(P.slug);
  } catch (err) {
    const notFound = /not found/i.test(err.message);
    showError(notFound ? 'We couldn\'t find that product.' : 'Could not load this product right now. Please check your connection and try again.', !notFound);
  }
}

function showError(msg, retry) {
  $('pd-loading').style.display = 'none';
  const el = $('pd-error');
  el.style.display = 'block';
  el.innerHTML = `${esc(msg)} ${retry ? '<a href="" onclick="location.reload();return false;" style="color:var(--brass);text-decoration:underline;">Try again</a> · ' : ''}<a href="products.html" style="color:var(--brass);text-decoration:underline;">Back to all products</a>`;
}

function renderProductCards(wrapId, listId, products) {
  if (!products || !products.length) return;
  $(listId).innerHTML = products.map(productCardHtml).join('');
  $(wrapId).style.display = 'block';
  initScrollReveal();
}

/* ======================= main render ======================= */
function renderProduct() {
  const p = P;
  document.title = `${p.name} — Senbagam Furniture`;
  const md = document.querySelector('meta[name="description"]') || document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'description' }));
  md.content = shortText(p.description, 155);
  seoMeta(p);

  $('crumbs').innerHTML = `<a href="index.html">Home</a> / <a href="products.html">Products</a> / <a href="products.html?category=${encodeURIComponent(p.category)}">${esc(p.category)}</a> / <span>${esc(p.name)}</span>`;
  $('pd-category').textContent = p.category;
  $('pd-name').textContent = p.name;
  $('mbar-name').textContent = p.name;
  if (p.image) $('mbar-img').src = p.image;
  $('pd-short').textContent = shortText(p.description);

  if (p.rating != null && p.rating > 0) {
    const full = Math.round(p.rating);
    $('pd-rating').style.display = 'flex';
    $('pd-rating').innerHTML = `<span class="stars" aria-hidden="true">${'★'.repeat(full)}${'☆'.repeat(5 - full)}</span><span>${p.rating.toFixed(1)}${p.review_count ? ` · ${p.review_count} review${p.review_count > 1 ? 's' : ''}` : ''}</span>`;
  }

  const hl = p.highlights || [];
  if (hl.length) {
    $('pd-highlights').style.display = 'grid';
    $('pd-highlights').innerHTML = hl.slice(0, 5).map(h => `<li>${esc(h)}</li>`).join('');
  }

  buildGallery();
  buildOptions();
  buildDeliverBox();
  buildTabs();
  refreshPurchaseState();

  $('pd-loading').style.display = 'none';
  $('pd-content').style.display = 'block';

  if (isCombo()) {
    $('pd-buy-block').style.display = 'none';
    $('pd-options').style.display = 'none';
    initComboBuilder(p.comboItems).catch(() => {
      $('combo-builder').style.display = 'block';
      $('combo-slots').innerHTML = '<p class="lede">Could not load the combo options right now. Please refresh.</p>';
    });
  } else {
    initMobileBar();
  }
  bindWishlist();
  updateWhatsApp();
}

/* price / stock / availability — called on every selection change */
function refreshPurchaseState() {
  const price = unitPrice();
  const v = activeVariant();
  const overridden = v && v.price != null && v.price !== P.price;
  const showCompare = !overridden && P.compare_at_price && P.compare_at_price > price;
  $('pd-price').textContent = formatPrice(price);
  $('pd-compare').textContent = showCompare ? formatPrice(P.compare_at_price) : '';
  const pct = showCompare ? Math.round((1 - price / P.compare_at_price) * 100) : 0;
  $('pd-discount').style.display = pct ? 'inline-block' : 'none';
  $('pd-discount').textContent = `${pct}% OFF`;
  $('mbar-price').textContent = formatPrice(price);

  const stock = availableStock();
  const stockHtml = stock <= 0 ? '<span class="out">Out of stock</span>'
    : stock <= 5 ? `<span class="low">Only ${stock} left</span>` : '<span class="ok">In stock</span>';
  const dispatch = P.delivery_info || CFG.delivery_info || '';
  $('pd-meta').innerHTML = `<div class="stock-line">${stockHtml}${dispatch ? `<span class="dispatch">· ${esc(dispatch)}</span>` : ''}</div><div class="sku-line">SKU: ${esc(P.sku || P.id)} · ${esc(P.material)}</div>`;
  $('pd-save').textContent = showCompare ? `You save ${formatPrice(P.compare_at_price - price)}` : '';

  const out = stock <= 0;
  ['pd-add-btn', 'pd-buy-btn', 'mbar-add'].forEach(id => { $(id).disabled = out; });
  $('pd-add-btn').textContent = out ? 'Out of stock' : 'Add to cart';
  if (qty > Math.max(stock, 1)) setQty(Math.max(stock, 1));
}

function setQty(n) {
  const max = Math.max(availableStock(), 1);
  qty = Math.min(Math.max(1, n), max);
  $('pd-qty-value').value = qty;
  updateWhatsApp();
}

/* ======================= gallery ======================= */
function buildGallery() {
  const imgs = [P.image, ...(P.images || [])].filter(Boolean);
  gItems = [...new Set(imgs)].map(src => ({ type: 'img', src }));
  if (P.video) gItems.push({ type: 'video', src: P.video });
  gIndex = 0;
  $('g-thumbs').innerHTML = gItems.map((it, i) => `
    <button class="g-thumb ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Show ${it.type === 'video' ? 'video' : 'image ' + (i + 1)}">
      ${it.type === 'img' ? `<img src="${esc(it.src)}" alt="" loading="lazy">` : `<img src="${esc(gItems[0].src)}" alt=""><span class="play">▶</span>`}
    </button>`).join('');
  const multi = gItems.length > 1;
  $('g-prev').style.display = $('g-next').style.display = multi ? '' : 'none';
  $('g-thumbs').style.display = multi ? '' : 'none';
  showSlide(0);

  $('g-thumbs').addEventListener('click', e => {
    const b = e.target.closest('.g-thumb'); if (b) showSlide(+b.dataset.i);
  });
  $('g-prev').addEventListener('click', e => { e.stopPropagation(); showSlide(gIndex - 1); });
  $('g-next').addEventListener('click', e => { e.stopPropagation(); showSlide(gIndex + 1); });
  $('g-full').addEventListener('click', e => { e.stopPropagation(); openLightbox(); });

  const main = $('g-main');
  main.addEventListener('click', e => {
    if (e.target.closest('button') || gItems[gIndex].type === 'video') return;
    openLightbox();
  });
  // hover zoom (mouse only)
  main.addEventListener('mousemove', e => {
    const img = main.querySelector('img');
    if (!img || gItems[gIndex].type !== 'img' || !window.matchMedia('(hover: hover)').matches) return;
    const r = main.getBoundingClientRect();
    img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    main.classList.add('zooming');
  });
  main.addEventListener('mouseleave', () => main.classList.remove('zooming'));
  // swipe (touch)
  addSwipe(main, d => showSlide(gIndex + d));
}

function addSwipe(el, onSwipe) {
  let x0 = null;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) onSwipe(dx < 0 ? 1 : -1);
    x0 = null;
  });
}

function showSlide(i) {
  if (!gItems.length) return;
  gIndex = (i + gItems.length) % gItems.length;
  const it = gItems[gIndex];
  const main = $('g-main');
  main.classList.remove('zooming');
  main.classList.toggle('is-video', it.type === 'video');
  if (it.type === 'img') {
    $('g-stage').innerHTML = `<img src="${esc(it.src)}" alt="${esc(P.name)} — image ${gIndex + 1}" ${gIndex === 0 ? '' : 'loading="lazy"'}>`;
  } else {
    const yt = youtubeEmbed(it.src);
    $('g-stage').innerHTML = yt
      ? `<iframe src="${esc(yt)}" title="${esc(P.name)} video" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
      : `<video src="${esc(it.src)}" controls playsinline preload="metadata"></video>`;
  }
  $('g-count').textContent = gItems.length > 1 ? `${gIndex + 1} / ${gItems.length}` : '';
  document.querySelectorAll('.g-thumb').forEach((t, k) => t.classList.toggle('active', k === gIndex));
  const active = document.querySelector('.g-thumb.active');
  if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ----- full-screen preview ----- */
let lbList = [], lbIndex = 0;
function openLightbox() {
  lbList = gItems.filter(i => i.type === 'img');
  if (!lbList.length) return;
  const cur = gItems[gIndex];
  lbIndex = Math.max(0, lbList.findIndex(i => i.src === cur.src));
  $('lb').classList.add('open');
  document.body.style.overflow = 'hidden';
  drawLightbox();
}
function closeLightbox() { $('lb').classList.remove('open'); document.body.style.overflow = ''; }
function drawLightbox() {
  $('lb-stage').innerHTML = `<img src="${esc(lbList[lbIndex].src)}" alt="${esc(P.name)}">`;
  $('lb-count').textContent = `${lbIndex + 1} / ${lbList.length}`;
  const multi = lbList.length > 1;
  $('lb-prev').style.display = $('lb-next').style.display = multi ? '' : 'none';
}
function lbStep(d) { lbIndex = (lbIndex + d + lbList.length) % lbList.length; drawLightbox(); }
function initLightbox() {
  $('lb-close').addEventListener('click', closeLightbox);
  $('lb-prev').addEventListener('click', () => lbStep(-1));
  $('lb-next').addEventListener('click', () => lbStep(1));
  $('lb-stage').addEventListener('click', e => {
    if (e.target.tagName === 'IMG') e.target.classList.toggle('zoomed');
    else closeLightbox();
  });
  addSwipe($('lb-stage'), d => lbStep(d));
  document.addEventListener('keydown', e => {
    if (!$('lb').classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') lbStep(-1);
    if (e.key === 'ArrowRight') lbStep(1);
  });
}

/* ======================= options (variant / colour / size) ======================= */
function buildOptions() {
  const groups = [
    ['variant', 'Variant', (P.variants || []).map(v => ({ value: v.name, disabled: v.stock != null && v.stock <= 0 }))],
    ['color', 'Colour', (P.colors || []).map(c => ({ value: c }))],
    ['size', 'Size', (P.sizes || []).map(s => ({ value: s }))]
  ].filter(g => g[2].length);

  $('pd-options').innerHTML = groups.map(([key, label, opts]) => `
    <div class="opt-group" data-opt-group="${key}">
      <div class="opt-label"><span>${label}</span><b data-opt-chosen="${key}"></b></div>
      <div class="chips">${opts.map(o => `<button type="button" class="chip" data-opt="${key}" data-value="${esc(o.value)}" ${o.disabled ? 'disabled' : ''}>${esc(o.value)}</button>`).join('')}</div>
    </div>`).join('');

  // a single choice is selected automatically
  groups.forEach(([key, , opts]) => {
    const usable = opts.filter(o => !o.disabled);
    if (usable.length === 1 && opts.length === 1) sel[key] = usable[0].value;
  });
  paintOptions();

  $('pd-options').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip || chip.disabled) return;
    const key = chip.dataset.opt;
    sel[key] = sel[key] === chip.dataset.value ? '' : chip.dataset.value;
    paintOptions();
    $('pd-err').textContent = '';
    refreshPurchaseState();
    updateWhatsApp();
  });
}
function paintOptions() {
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', sel[c.dataset.opt] === c.dataset.value));
  document.querySelectorAll('[data-opt-chosen]').forEach(b => { b.textContent = sel[b.dataset.optChosen] || ''; });
  document.querySelectorAll('.opt-group').forEach(g => g.classList.remove('invalid'));
}
// true when every required option is chosen; otherwise highlights what's missing
function validateSelection() {
  const missing = [];
  if ((P.variants || []).length && !sel.variant) missing.push('variant');
  if ((P.colors || []).length && !sel.color) missing.push('color');
  if ((P.sizes || []).length && !sel.size) missing.push('size');
  if (!missing.length) return true;
  missing.forEach(k => { const g = document.querySelector(`[data-opt-group="${k}"]`); if (g) g.classList.add('invalid'); });
  const names = { variant: 'variant', color: 'colour', size: 'size' };
  showMsg('pd-err', `Please select ${missing.map(m => names[m]).join(' and ')}.`, 4000);
  const first = document.querySelector(`[data-opt-group="${missing[0]}"]`);
  if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return false;
}

/* ======================= delivery box ======================= */
function shippingSentence() {
  const flat = CFG.shipping_flat || 0, free = CFG.free_shipping_above || 0;
  if (!flat) return 'Free shipping';
  return free ? `Shipping ${formatPrice(flat)} · free above ${formatPrice(free)}` : `Shipping ${formatPrice(flat)}`;
}
function buildDeliverBox() {
  const delivery = P.delivery_info || CFG.delivery_info || '';
  const rows = [];
  if (delivery) rows.push(`<div><span class="ic">🚚</span><span><b>Estimated delivery:</b> ${esc(delivery)}</span></div>`);
  rows.push(`<div><span class="ic">📦</span><span>${esc(shippingSentence())}</span></div>`);
  rows.push('<div><span class="ic">💵</span><span>Cash on Delivery available</span></div>');
  const ret = P.return_policy || CFG.return_policy;
  if (ret) rows.push(`<div><span class="ic">↩</span><span>${esc(shortText(ret, 110))}</span></div>`);
  $('pd-deliver').innerHTML = rows.join('');
}

/* ======================= tabs ======================= */
function buildTabs() {
  const p = P, tabs = [];
  tabs.push({ id: 'desc', label: 'Description', html: `<p>${esc(p.description)}</p>` });

  if ((p.highlights || []).length) {
    tabs.push({ id: 'feat', label: 'Key features', html: `<ul class="feat-list">${p.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` });
  }

  const specRows = [['Category', p.category], ['Material', p.material], ...(p.type ? [['Type', p.type]] : []), ...(p.specs || []).map(s => [s.label, s.value])];
  tabs.push({ id: 'spec', label: 'Specifications', html: `<div class="table-scroll"><table class="spec-table"><tbody>${specRows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>` });

  if ((p.includedItems || []).length) {
    tabs.push({ id: 'inc', label: `What's included (${p.includedItems.reduce((s, i) => s + i.qty, 0)})`, html: '<div id="inc-root"></div>' });
  }

  if ((p.variants || []).length || (p.colors || []).length || (p.sizes || []).length) {
    let h = '';
    if ((p.variants || []).length) {
      h += `<div class="table-scroll"><table class="var-table"><thead><tr><th>Variant</th><th>Price</th><th>Availability</th></tr></thead><tbody>${p.variants.map(v => {
        const st = v.stock != null ? v.stock : p.stock;
        return `<tr><td>${esc(v.name)}</td><td>${formatPrice(v.price != null ? v.price : p.price)}</td><td>${st <= 0 ? 'Out of stock' : st <= 5 ? `Only ${st} left` : 'In stock'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    }
    if ((p.colors || []).length) h += `<p style="margin-top:18px;"><b>Colours:</b> ${p.colors.map(esc).join(', ')}</p>`;
    if ((p.sizes || []).length) h += `<p><b>Sizes:</b> ${p.sizes.map(esc).join(', ')}</p>`;
    tabs.push({ id: 'var', label: 'Variants', html: h });
  }

  const ship = [];
  const delivery = p.delivery_info || CFG.delivery_info;
  if (delivery) ship.push(`<p><b>Estimated delivery:</b> ${esc(delivery)}</p>`);
  ship.push(`<p><b>Shipping charges:</b> ${esc(shippingSentence())}</p>`);
  const sp = p.shipping_policy || CFG.shipping_policy;
  if (sp) ship.push(`<p>${esc(sp)}</p>`);
  tabs.push({ id: 'ship', label: 'Shipping & delivery', html: ship.join('') });

  const rp = p.return_policy || CFG.return_policy;
  if (rp) tabs.push({ id: 'ret', label: 'Returns & exchange', html: `<p>${esc(rp)}</p>` });

  if ((p.faqs || []).length) {
    tabs.push({ id: 'faq', label: 'FAQ', html: p.faqs.map(f => `<details class="faq"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('') });
  }

  $('tab-panels').innerHTML = tabs.map((t, i) => `<details class="sec" id="tab-${t.id}" ${i === 0 ? 'open' : ''}><summary>${esc(t.label)}</summary><div class="sec-body">${t.html}</div></details>`).join('');
  if ((p.includedItems || []).length) initIncluded();
}

/* ======================= what's included — item breakdown ======================= */
function initIncluded() {
  const items = P.includedItems.map((it, i) => ({ ...it, sn: i + 1 }));
  const totalPieces = items.reduce((s, i) => s + i.qty, 0);
  const cats = [];
  items.forEach(i => { let c = cats.find(x => x.name === i.category); if (!c) cats.push(c = { name: i.category, lines: 0, pieces: 0 }); c.lines++; c.pieces += i.qty; });
  const hasImgs = items.some(i => i.image);

  $('inc-root').innerHTML = `
    <div class="inc-summary">
      <div class="inc-total">${totalPieces} <small>pieces · ${items.length} item types · ${cats.length} categor${cats.length === 1 ? 'y' : 'ies'}</small></div>
    </div>
    <div class="inc-tools">
      <input type="search" id="inc-search" placeholder="Search items in this set…" aria-label="Search included items">
      <button class="btn btn-outline" id="inc-expand" type="button">Expand all</button>
      <button class="btn btn-outline" id="inc-collapse" type="button">Collapse all</button>
      <button class="btn btn-outline" id="inc-csv" type="button">⬇ Download list</button>
    </div>
    <div id="inc-list"></div>`;

  const draw = (q = '') => {
    const term = q.trim().toLowerCase();
    const shown = term ? items.filter(i => i.name.toLowerCase().includes(term) || i.category.toLowerCase().includes(term)) : items;
    if (!shown.length) { $('inc-list').innerHTML = `<div class="inc-empty">No items match “${esc(q)}”.</div>`; return; }
    $('inc-list').innerHTML = cats.map((c, ci) => {
      const rows = shown.filter(i => i.category === c.name);
      if (!rows.length) return '';
      const piecesShown = rows.reduce((s, i) => s + i.qty, 0);
      return `<details class="inc-cat" ${term || ci === 0 ? 'open' : ''}>
        <summary><span>${esc(c.name)}</span><span class="cnt">${term ? `${piecesShown} of ${c.pieces}` : c.pieces} piece${c.pieces === 1 ? '' : 's'} · ${rows.length} item${rows.length === 1 ? '' : 's'}</span></summary>
        <div class="table-scroll"><table class="inc-table">
          <thead><tr><th>S.No</th>${hasImgs ? '<th></th>' : ''}<th>Item</th><th>Qty</th><th class="col-cat">Category</th></tr></thead>
          <tbody>${rows.map(i => `<tr><td>${i.sn}</td>${hasImgs ? `<td>${i.image ? `<img class="inc-thumb" src="${esc(i.image)}" alt="" loading="lazy">` : ''}</td>` : ''}<td>${esc(i.name)}</td><td>${i.qty}</td><td class="col-cat">${esc(i.category)}</td></tr>`).join('')}</tbody>
        </table></div></details>`;
    }).join('');
  };
  draw();

  let t;
  $('inc-search').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => draw(e.target.value), 150); });
  $('inc-expand').addEventListener('click', () => document.querySelectorAll('.inc-cat').forEach(d => d.open = true));
  $('inc-collapse').addEventListener('click', () => document.querySelectorAll('.inc-cat').forEach(d => d.open = false));
  $('inc-csv').addEventListener('click', () => {
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const csv = ['S.No,Item,Qty,Category', ...items.map(i => [i.sn, q(i.name), i.qty, q(i.category)].join(','))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${P.slug}-items.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

/* ======================= purchase actions ======================= */
function opts() { return { variant: sel.variant, color: sel.color, size: sel.size }; }

function addToCart() {
  if (!P) return false;
  if (!validateSelection()) return false;
  if (availableStock() <= 0) { showMsg('pd-err', 'This option is out of stock.', 4000); return false; }
  Cart.add(P.slug, P.name, unitPrice(), P.image, qty, opts());
  const label = [sel.variant, sel.color, sel.size].filter(Boolean).join(' / ');
  showMsg('pd-added-msg', `Added ${qty} × ${P.name}${label ? ` (${label})` : ''} to your cart.`);
  toast('Added to cart');
  return true;
}

function comboToCart() {
  const prods = Object.values(comboSelections).filter(Boolean);
  if (!prods.length) return false;
  prods.forEach(product => Cart.add(product.slug, product.name, product.price, product.image, 1));
  showMsg('pd-added-msg', `Added your customized ${P.name} to the cart (${prods.length} items).`, 3000);
  toast('Combo added to cart');
  return true;
}

function bindWishlist() {
  const btns = [$('pd-wish-btn'), $('combo-wish-btn')];
  const paint = () => btns.forEach(b => {
    const on = Wishlist.has(P.slug);
    b.classList.toggle('on', on);
    b.textContent = on ? '♥' : '♡';
    b.setAttribute('aria-label', on ? 'Remove from wishlist' : 'Add to wishlist');
  });
  btns.forEach(b => b.addEventListener('click', () => {
    const on = Wishlist.toggle(P.slug);
    paint();
    toast(on ? 'Saved to wishlist' : 'Removed from wishlist');
  }));
  paint();
}

/* ======================= WhatsApp enquiry ======================= */
function updateWhatsApp() {
  const a = $('pd-wa-btn');
  if (!CFG.whatsapp) { a.style.display = 'none'; return; }   // no number configured → no dead button
  const lines = ['Hello Senbagam Furniture, I would like to enquire about this product:', '', `*${P.name}*`, `Product ID: ${P.sku || P.id}`];
  if (isCombo()) {
    const chosen = Object.entries(comboSelections).filter(([, v]) => v).map(([k, v]) => `${k}: ${v.name}`);
    if (chosen.length) lines.push('Selected items:', ...chosen.map(c => `• ${c}`));
  } else {
    if (sel.variant) lines.push(`Variant: ${sel.variant}`);
    if (sel.color) lines.push(`Colour: ${sel.color}`);
    if (sel.size) lines.push(`Size: ${sel.size}`);
    lines.push(`Quantity: ${qty}`);
  }
  lines.push(`Link: ${location.origin}${location.pathname}?slug=${encodeURIComponent(P.slug)}`, '', 'My enquiry: ');
  a.href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/* sticky "Add to cart" bar on phones once the main buttons scroll away */
function initMobileBar() {
  if (!('IntersectionObserver' in window)) return;
  const bar = $('mbar');
  new IntersectionObserver(([en]) => {
    const below = !en.isIntersecting && en.boundingClientRect.top < 0;
    bar.classList.toggle('show', below);
    document.body.classList.toggle('has-mbar', below);
  }).observe($('pd-actions'));
  $('mbar-add').addEventListener('click', addToCart);
}

/* ======================= combo customiser (swap items, live total) ======================= */
async function initComboBuilder(slots) {
  const builder = $('combo-builder');
  const slotsEl = $('combo-slots');
  builder.style.display = 'block';

  // fetch each distinct option type once (a Cot slot only ever offers other cots)
  const types = [...new Set(slots.map(s => s.optionType))];
  await Promise.all(types.map(async (t) => {
    if (!comboCategoryProducts[t]) comboCategoryProducts[t] = await api(`/products?type=${encodeURIComponent(t)}`);
  }));

  slotsEl.innerHTML = slots.map((slot, i) => `
    <div class="combo-slot" data-slot="${esc(slot.slotLabel)}">
      <span class="combo-slot-label">${esc(slot.slotLabel)}</span>
      <select class="combo-slot-select" data-slot-select="${i}" aria-label="${esc(slot.slotLabel)}"></select>
      <span class="combo-slot-price" data-slot-price="${i}"></span>
    </div>`).join('');

  slots.forEach((slot, i) => {
    const options = comboCategoryProducts[slot.optionType] || [];
    const select = slotsEl.querySelector(`[data-slot-select="${i}"]`);
    select.innerHTML = options.map(opt =>
      `<option value="${esc(opt.slug)}" ${opt.slug === slot.defaultSlug ? 'selected' : ''}>${esc(opt.name)} — ${formatPrice(opt.price)}</option>`
    ).join('');
    const def = options.find(o => o.slug === slot.defaultSlug) || options[0];
    comboSelections[slot.slotLabel] = def;
    updateSlotPrice(i, def);
    select.addEventListener('change', () => {
      const chosen = options.find(o => o.slug === select.value);
      comboSelections[slot.slotLabel] = chosen;
      updateSlotPrice(i, chosen);
      updateComboTotal();
      updateWhatsApp();
      renderComboVisual(slots);
    });
  });
  updateComboTotal();
  updateWhatsApp();
  renderComboVisual(slots);
  // add every default item's photo to the main gallery (real product images only)
  extendGallery(slots.map(s => (comboSelections[s.slotLabel] || {}).image).filter(Boolean));
  $('combo-visual').addEventListener('click', e => {
    const c = e.target.closest('[data-vslot]'); if (!c) return;
    openSwapModal(slots, +c.dataset.vslot);
  });
}
/* "Choose your {piece}" modal — photo tiles, sold-out disabled, Confirm Selection */
function openSwapModal(slots, i) {
  const slot = slots[i];
  const options = comboCategoryProducts[slot.optionType] || [];
  const current = comboSelections[slot.slotLabel];
  let pick = current && current.slug;
  document.getElementById('swap-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'swap-modal'; m.className = 'sw-bg';
  const draw = () => {
    const base = current ? current.price : 0;
    m.innerHTML = `<div class="sw" role="dialog" aria-modal="true" aria-label="Choose your ${esc(slot.slotLabel)}">
      <button type="button" class="sw-x" aria-label="Close">&times;</button>
      <h3>Choose your ${esc(slot.slotLabel)}</h3>
      <p>Pick the ${esc(slot.slotLabel.toLowerCase())} you want in this combo. The combo total updates automatically.</p>
      <div class="sw-grid">${options.map(o => {
        const out = !(o.stock > 0), d = o.price - base;
        return `<button type="button" class="sw-opt ${o.slug === pick ? 'on' : ''} ${out ? 'out' : ''}" data-slug="${esc(o.slug)}" ${out ? 'disabled' : ''}>
          <span class="sw-img">${o.image ? `<img src="${esc(o.image)}" alt="" loading="lazy">` : ''}${out ? '<em>SOLD OUT</em>' : ''}<i class="sw-tick">&#10003;</i></span>
          <b>${esc(o.name)}</b><span class="sw-p">${formatPrice(o.price)}${o.slug !== (current && current.slug) && !out ? `<small>${d >= 0 ? '+' : '−'}${formatPrice(Math.abs(d))}</small>` : ''}</span></button>`;
      }).join('')}</div>
      <button type="button" class="btn btn-primary sw-ok">Confirm Selection</button></div>`;
  };
  const close = () => { m.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc_); };
  const esc_ = (e) => { if (e.key === 'Escape') close(); };
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('.sw-x')) return close();
    const o = e.target.closest('.sw-opt');
    if (o && !o.disabled) { pick = o.dataset.slug; draw(); return; }
    if (e.target.closest('.sw-ok')) {
      const sel = document.querySelector(`[data-slot-select="${i}"]`);
      if (sel && pick) { sel.value = pick; sel.dispatchEvent(new Event('change')); }
      close();
    }
  });
  draw(); document.body.appendChild(m); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', esc_);
}

/* every piece in the combo, with its photo — updates live when a piece is swapped */
function renderComboVisual(slots) {
  const box = $('combo-visual'); if (!box) return;
  box.innerHTML = `<div class="cv-head"><b>What&rsquo;s in this combo</b><span>${slots.length} pieces &middot; tap a piece to change it</span></div>
    <div class="cv-grid">${slots.map((s, i) => {
      const p = comboSelections[s.slotLabel] || {};
      return `<button type="button" class="cv-card" data-vslot="${i}"><span class="cv-img">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name || s.slotLabel)}" loading="lazy">` : ''}</span><span class="cv-label">${esc(s.slotLabel)}</span><span class="cv-name">${esc(p.name || '')}</span><span class="cv-price">${p.price != null ? formatPrice(p.price) : ''}</span><span class="cv-change">Change</span></button>`;
    }).join('')}</div>`;
}
function extendGallery(srcs) {
  const have = new Set(gItems.map(g => g.src));
  const fresh = [...new Set(srcs)].filter(s => !have.has(s));
  if (!fresh.length) return;
  const vid = gItems.filter(g => g.type === 'video');
  gItems = [...gItems.filter(g => g.type === 'img'), ...fresh.map(src => ({ type: 'img', src })), ...vid];
  $('g-thumbs').innerHTML = gItems.map((it, i) => `
    <button class="g-thumb ${i === gIndex ? 'active' : ''}" data-i="${i}" aria-label="Show ${it.type === 'video' ? 'video' : 'image ' + (i + 1)}">
      ${it.type === 'img' ? `<img src="${esc(it.src)}" alt="" loading="lazy">` : `<img src="${esc(gItems[0].src)}" alt=""><span class="play">▶</span>`}
    </button>`).join('');
  $('g-prev').style.display = $('g-next').style.display = '';
  $('g-thumbs').style.display = '';
}
function updateSlotPrice(index, product) {
  const el = document.querySelector(`[data-slot-price="${index}"]`);
  if (el && product) el.textContent = formatPrice(product.price);
}
function updateComboTotal() {
  const total = Object.values(comboSelections).reduce((sum, p) => sum + (p ? p.price : 0), 0);
  $('combo-total').textContent = formatPrice(total);
  $('mbar-price').textContent = formatPrice(total);
}

/* ======================= boot ======================= */
document.addEventListener('DOMContentLoaded', () => {
  initLightbox();
  loadProduct();

  $('pd-qty-minus').addEventListener('click', () => setQty(qty - 1));
  $('pd-qty-plus').addEventListener('click', () => {
    if (qty >= availableStock()) showMsg('pd-err', `Only ${availableStock()} available.`, 2500);
    setQty(qty + 1);
  });
  $('pd-add-btn').addEventListener('click', addToCart);
  $('pd-buy-btn').addEventListener('click', () => { if (addToCart()) location.href = 'checkout.html'; });
  $('combo-add-btn').addEventListener('click', comboToCart);
  $('combo-buy-btn').addEventListener('click', () => { if (comboToCart()) location.href = 'checkout.html'; });
});

/* ---- SEO: Open Graph + Product structured data (real fields only) ---- */
function seoMeta(p) {
  const set = (prop, val) => { if (!val) return; let m = document.querySelector(`meta[property="${prop}"]`); if (!m) { m = document.createElement('meta'); m.setAttribute('property', prop); document.head.appendChild(m); } m.content = val; };
  set('og:title', `${p.name} — Senbagam Furniture`); set('og:type', 'product'); set('og:description', shortText(p.description, 155)); set('og:image', new URL(p.image || '', location.href).href); set('og:url', location.href);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: [p.image, ...(p.images || [])].filter(Boolean).map(u => new URL(u, location.href).href), description: shortText(p.description, 300), category: p.category, brand: { '@type': 'Brand', name: 'Senbagam Furniture' },
    offers: { '@type': 'Offer', priceCurrency: 'INR', price: String(p.price), availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: location.href } };
  if (p.sku) ld.sku = p.sku;
  let s = document.getElementById('ld-product'); if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld-product'; document.head.appendChild(s); }
  s.textContent = JSON.stringify(ld);
}
