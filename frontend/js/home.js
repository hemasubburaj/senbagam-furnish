/* ---------- hero carousel ---------- */
function initHeroSlider() {
  const track = document.querySelector('[data-hc-track]');
  if (!track) return;
  const slides = [...track.children];
  const dots = document.querySelector('[data-hc-dots]');
  let idx = 0, timer;
  slides.forEach((_, i) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', 'Slide ' + (i + 1));
    b.addEventListener('click', () => go(i));
    dots.appendChild(b);
  });
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i === idx));
  function go(i) {
    idx = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[idx].offsetLeft - track.offsetLeft, behavior: 'smooth' });
    paint(); restart();
  }
  track.addEventListener('scroll', () => {
    const near = slides.findIndex(s => Math.abs(s.offsetLeft - track.offsetLeft - track.scrollLeft) < s.offsetWidth / 2);
    if (near >= 0 && near !== idx) { idx = near; paint(); }
  }, { passive: true });
  document.querySelector('[data-hc-prev]').addEventListener('click', () => go(idx - 1));
  document.querySelector('[data-hc-next]').addEventListener('click', () => go(idx + 1));
  function restart() { clearTimeout(timer); timer = setTimeout(() => go(idx + 1), 6000); }
  paint(); restart();
}

/* ---------- hero: collection cards (combos + categories) from live data ---------- */
function renderHeroCards(products, tax) {
  const track = document.querySelector('[data-hc2-track]');
  if (!track) return;
  const maxOff = (list) => Math.max(0, ...list.map(p => (p.compare_at_price && p.compare_at_price > p.price) ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0));
  const cards = [];
  products.filter(p => p.category === 'Combos').forEach(p => {
    const off = maxOff([p]), n = (p.comboItems || []).length;
    cards.push({ title: p.name.replace(/\s+[—-]\s+.*/, ''), sub: n ? `${n} pieces · swap any piece` : esc(p.category), meta: `From ${formatPrice(p.price)}`, img: p.image, href: `product.html?slug=${encodeURIComponent(p.slug)}`, off });
  });
  tax.filter(c => c.name !== 'Combos').forEach(c => {
    cards.push({ title: c.name, sub: `${c.count} product${c.count > 1 ? 's' : ''}`, meta: `From ${formatPrice(c.min)}`, img: c.image, href: catUrl(c.name), off: maxOff(c.products) });
  });
  if (!cards.length) { track.closest('.hc2').hidden = true; return; }
  track.innerHTML = cards.map(c => `
    <a class="hcard" href="${c.href}">
      <img src="${esc(c.img)}" alt="" loading="lazy">
      <div class="hcard-top"><h3>${esc(c.title)}</h3><p>${c.sub}</p></div>
      <div class="hcard-bot">${c.off ? `<span class="hcard-pill">UP TO ${c.off}% OFF</span>` : ''}
        <div class="hcard-row"><div><b>Shop now</b><small>${c.meta}</small></div><span class="hcard-go">&rarr;</span></div></div>
    </a>`).join('');
  const thumb = document.querySelector('[data-hc2-thumb]');
  const upd = () => { const w = track.scrollWidth, v = track.clientWidth; const r = v / w; thumb.style.width = Math.max(12, r * 100) + '%'; thumb.style.marginLeft = (w > v ? (track.scrollLeft / (w - v)) * (100 - Math.max(12, r * 100)) : 0) + '%'; };
  track.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
  const step = () => track.querySelector('.hcard').offsetWidth + 16;
  document.querySelector('[data-hc2-prev]').onclick = () => track.scrollBy({ left: -step() * 2, behavior: 'smooth' });
  document.querySelector('[data-hc2-next]').onclick = () => track.scrollBy({ left: step() * 2, behavior: 'smooth' });
}

/* ---------- everything driven by live product data ---------- */
async function renderHomeData() {
  let products = [];
  try { products = await getAllProducts(); } catch { /* fall through */ }
  const tax = buildTaxonomy(products);
  renderHeroCards(products, tax);

  // gold band
  const band = document.querySelector('[data-cat-band]');
  if (band && tax.length) {
    document.querySelector('[data-cat-chips]').innerHTML = tax.map(c =>
      `<a class="gchip" href="${catUrl(c.name)}"><img src="${esc(c.image)}" alt="" loading="lazy">${esc(c.name)}</a>`).join('');
    band.hidden = false;
  }

  // rooms
  const rooms = document.querySelector('[data-category-strip]');
  if (rooms) {
    rooms.innerHTML = tax.length ? tax.map(c => `
      <a class="room" href="${catUrl(c.name)}">
        <img data-parallax="0.07" src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
        <div class="room-info"><div><h3>${esc(c.name)}</h3><small>${c.count} product${c.count > 1 ? 's' : ''} &middot; from ${formatPrice(c.min)}</small></div><span class="room-go">&rarr;</span></div>
      </a>`).join('') : '<p class="lede" style="grid-column:1/-1;text-align:center">Products are loading&hellip;</p>';
  }

  // featured
  const feat = document.querySelector('[data-featured-products]');
  if (feat) {
    const f = products.filter(p => p.featured);
    const list = (f.length ? f : products).slice(0, 8);
    feat.innerHTML = list.length ? list.map(productCardHtml).join('') : '<p class="lede">Could not load products right now.</p>';
  }

  // combos panel
  const combos = products.filter(p => p.category === 'Combos');
  const panel = document.querySelector('[data-combo-panel]');
  if (panel && combos.length) {
    const labels = [...new Set(combos.flatMap(p => (p.comboItems || []).map(i => i.slotLabel)).filter(Boolean))];
    document.querySelector('[data-combo-chips]').innerHTML = labels.length
      ? labels.slice(0, 12).map(l => `<span>${esc(l)}</span>`).join('') : '';
    if (!labels.length) document.querySelector('.split-inside').hidden = true;
    const min = Math.min(...combos.map(p => p.price));
    document.querySelector('[data-combo-meta]').innerHTML = `<b>${combos.length}</b> combo${combos.length > 1 ? 's' : ''} &middot; starting at <b>${formatPrice(min)}</b>`;
    document.querySelector('[data-combo-grid]').innerHTML = combos.slice(0, 8).map(p => {
      const pct = (p.compare_at_price && p.compare_at_price > p.price) ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
      const n = (p.comboItems || []).length;
      return `<a class="mini" href="product.html?slug=${encodeURIComponent(p.slug)}">
        <div class="mini-img"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">${n ? `<span class="mini-n">${n}<small>items</small></span>` : ''}</div>
        <div class="mini-name">${esc(p.name)}</div>
        <div class="mini-row"><div><b>${formatPrice(p.price)}</b>${pct ? `<s>${formatPrice(p.compare_at_price)}</s><em>${pct}% OFF</em>` : ''}</div><span class="mini-go">&rarr;</span></div>
      </a>`;
    }).join('');
    panel.hidden = false;
  }
  initScrollReveal();
  document.querySelectorAll('.product-card').forEach(c => c.classList.add('is-visible'));
}

/* ---------- testimonials ---------- */
async function renderTestimonials() {
  const el = document.querySelector('[data-testimonials]');
  if (!el) return;
  try {
    const items = await api('/testimonials');
    el.innerHTML = items.map(t => `
      <div class="testimonial-card">
        <div class="testimonial-stars">${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)}</div>
        <p class="testimonial-quote">"${t.quote}"</p>
        <div class="testimonial-name">${t.name}</div>
        <div class="testimonial-role">${t.role}</div>
      </div>`).join('');
  } catch { /* silently skip */ }
}

/* ---------- admin-managed: banners, videos, brands ---------- */
async function renderCms() {
  const cfg = await getConfig();
  const safe = (u) => /^(https?:\/\/|\/|[\w\-./]+\.(html|jpe?g|png|webp|svg|mp4|webm))/i.test(u) ? u : '';
  const banners = (cfg.banners || []).filter(b => safe(b.image));
  if (banners.length) {
    document.querySelector('[data-banner-list]').innerHTML = banners.map(b =>
      `<a class="banner" href="${esc(b.link || 'products.html')}"><img src="${esc(b.image)}" alt="${esc(b.alt || '')}" loading="lazy"><span class="gold-btn">SHOP NOW <span>&rarr;</span></span></a>`).join('');
    document.querySelector('[data-banners]').hidden = false;
  }
  const videos = (cfg.videos || []).filter(v => safe(v.url));
  const prodBySlug = {}; if (videos.length) { try { (await getAllProducts()).forEach(p => { prodBySlug[p.slug] = p; }); } catch {} }
  if (videos.length) {
    const igCode = (u) => { const m = String(u).match(/^https:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p)\/([\w-]+)/i); return m ? m[1] : ''; };
    document.querySelector('[data-vid-list]').innerHTML = videos.map((v, i) => igCode(v.url) ? `
      <div class="vid vid-ig" data-i="${i}">
        <iframe src="https://www.instagram.com/reel/${igCode(v.url)}/embed" loading="lazy" allowfullscreen scrolling="no" title="${esc(v.title || 'Instagram reel')}"></iframe>
        ${v.product_slug ? `<div class="vid-cap vid-cap-ig"><a href="product.html?slug=${encodeURIComponent(v.product_slug)}">Tap to shop &rarr;</a></div>` : ''}
      </div>` : `
      <div class="vid" data-i="${i}">
        <video src="${esc(v.url)}" muted loop playsinline preload="metadata" ${i < 4 ? 'autoplay' : ''}></video>
        <button type="button" class="vid-snd" aria-label="Toggle sound">&#128263;</button>
        <div class="vid-cap">${(() => { const pr = prodBySlug[v.product_slug]; const off = pr && pr.compare_at_price > pr.price ? Math.round((1 - pr.price / pr.compare_at_price) * 100) : 0; return pr
          ? `<a class="vid-prod" href="product.html?slug=${encodeURIComponent(pr.slug)}"><img src="${esc(pr.image)}" alt=""><span><b>${esc(pr.name)}</b><em>${formatPrice(pr.price)}${off ? `<s>${formatPrice(pr.compare_at_price)}</s>` : ''}</em>${off ? `<u>${off}% OFF</u>` : ''}</span><i>&rarr;</i></a>`
          : (v.title ? `<b>${esc(v.title)}</b>` : '') + (v.product_slug ? `<a href="product.html?slug=${encodeURIComponent(v.product_slug)}">Tap to shop &rarr;</a>` : ''); })()}</div>
      </div>`).join('');
    const list = document.querySelector('[data-vid-list]');
    if (videos.length > 2) list.insertAdjacentHTML('beforeend', list.innerHTML.replace(/data-i=/g, 'aria-hidden="true" data-i='));
    list.addEventListener('click', e => {
      const b = e.target.closest('.vid-snd'); if (!b) return;
      const v = b.parentElement.querySelector('video'); if (!v) return; v.muted = !v.muted; b.innerHTML = v.muted ? '&#128263;' : '&#128266;'; v.play().catch(() => {});
    });
    // play only what is on screen
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(x => { const v = x.target.querySelector('video'); if (!v) return; x.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: .4 });
      list.querySelectorAll('.vid').forEach(el => io.observe(el));
    }
    document.querySelector('[data-vid-prev]').onclick = () => list.scrollBy({ left: -list.clientWidth * .8, behavior: 'smooth' });
    document.querySelector('[data-vid-next]').onclick = () => list.scrollBy({ left: list.clientWidth * .8, behavior: 'smooth' });
    // continuous "running" marquee: smooth, seamless, pauses on hover / touch
    if (videos.length > 2 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let paused = false, resume;
      const hold = () => { paused = true; clearTimeout(resume); };
      const release = (ms) => { clearTimeout(resume); resume = setTimeout(() => { paused = false; }, ms); };
      list.addEventListener('mouseenter', hold); list.addEventListener('mouseleave', () => release(300));
      list.addEventListener('touchstart', hold, { passive: true }); list.addEventListener('touchend', () => release(2500), { passive: true });
      list.addEventListener('wheel', () => { hold(); release(2000); }, { passive: true });
      const half = () => list.scrollWidth / 2;
      let pos = list.scrollLeft;
      (function step() {
        if (!paused && !document.hidden) {
          pos = list.scrollLeft + 0.8;
          if (pos >= half()) pos -= half();
          list.scrollLeft = pos;
        }
        requestAnimationFrame(step);
      })();
    }
    document.querySelector('[data-videos]').hidden = false;
  }
  // a line that is just an image link (in either field) is treated as a logo
  const isUrl = (v) => /^https?:\/\//i.test(String(v || '').trim());
  const brands = (cfg.brands || []).map(b => {
    let name = (b.name || '').trim(), logo = (b.logo || '').trim();
    if (isUrl(name) && !logo) { logo = name; name = ''; }
    else if (isUrl(name) && isUrl(logo)) { name = ''; }
    return { name, logo };
  }).filter(b => b.name || b.logo);
  if (brands.length) {
    const item = b => b.logo && safe(b.logo)
      ? `<span class="brand-i"><img src="${esc(b.logo)}" alt="${esc(b.name || 'Brand logo')}" loading="lazy" referrerpolicy="no-referrer" onerror="${b.name ? "this.parentNode.className='brand-i brand-t';this.parentNode.textContent=this.alt" : "this.parentNode.remove()"}"></span>`
      : `<span class="brand-i brand-t">${esc(b.name)}</span>`;
    const once = brands.map(item).join('');
    document.querySelector('[data-brand-list]').innerHTML = once.repeat((r => r + (r % 2))(Math.max(4, Math.ceil(16 / brands.length))));
    document.querySelector('[data-brands]').hidden = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderCms();
  renderHomeData();
  renderTestimonials();
});
