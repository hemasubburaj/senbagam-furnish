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

/* ---------- everything driven by live product data ---------- */
async function renderHomeData() {
  let products = [];
  try { products = await getAllProducts(); } catch { /* fall through */ }
  const tax = buildTaxonomy(products);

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
        <img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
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
    document.querySelector('[data-combo-grid]').innerHTML = combos.slice(0, 4).map(productCardHtml).join('');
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

document.addEventListener('DOMContentLoaded', () => {
  initHeroSlider();
  renderHomeData();
  renderTestimonials();
});
