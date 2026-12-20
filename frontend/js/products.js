const QS = new URLSearchParams(location.search);
const S = { cat: QS.get('category') || '', type: QS.get('type') || '', q: QS.get('q') || '', max: null, stock: false, offer: false, sort: '', shown: 12 };
const STEP = 12;
let ALL = [];
const $ = (id) => document.getElementById(id);
const off = (p) => (p.compare_at_price && p.compare_at_price > p.price) ? 1 - p.price / p.compare_at_price : 0;

function skeleton() {
  $('product-list-sk') || null;
  document.querySelector('[data-product-list]').innerHTML = Array(8).fill('<div class="sk-card"><div class="sk-img"></div><div class="sk-l"></div><div class="sk-l s"></div></div>').join('');
}

function matches(p, skip) {
  if (skip !== 'cat' && S.cat && p.category !== S.cat) return false;
  if (S.type && p.type !== S.type) return false;
  if (S.q) {
    const t = S.q.toLowerCase();
    if (!(`${p.name} ${p.category} ${p.type || ''} ${p.material || ''}`.toLowerCase().includes(t))) return false;
  }
  if (S.max != null && p.price > S.max) return false;
  if (S.stock && !(p.stock > 0)) return false;
  if (S.offer && !off(p)) return false;
  return true;
}

function sorted(list) {
  const l = [...list];
  if (S.sort === 'plh') l.sort((a, b) => a.price - b.price);
  else if (S.sort === 'phl') l.sort((a, b) => b.price - a.price);
  else if (S.sort === 'az') l.sort((a, b) => a.name.localeCompare(b.name));
  else if (S.sort === 'disc') l.sort((a, b) => off(b) - off(a));
  else l.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  return l;
}

function renderSide() {
  const cats = {};
  ALL.filter(p => matches(p, 'cat')).forEach(p => { cats[p.category] = (cats[p.category] || 0) + 1; });
  const total = Object.values(cats).reduce((a, b) => a + b, 0);
  $('cat-list').innerHTML = `<label class="opt"><input type="radio" name="cat" value="" ${S.cat ? '' : 'checked'}> All <em>${total}</em></label>` +
    [...new Set(ALL.map(p => p.category))].map(c => `<label class="opt"><input type="radio" name="cat" value="${esc(c)}" ${S.cat === c ? 'checked' : ''}> ${esc(c)} <em>${cats[c] || 0}</em></label>`).join('');
  const types = {};
  ALL.filter(p => !S.cat || p.category === S.cat).forEach(p => { if (p.type) types[p.type] = (types[p.type] || 0) + 1; });
  const tk = Object.keys(types);
  $('type-box').hidden = tk.length < 2;
  $('type-list').innerHTML = `<label class="opt"><input type="radio" name="type" value="" ${S.type ? '' : 'checked'}> All types</label>` +
    tk.map(t => `<label class="opt"><input type="radio" name="type" value="${esc(t)}" ${S.type === t ? 'checked' : ''}> ${esc(t)} <em>${types[t]}</em></label>`).join('');
}

function render() {
  const list = sorted(ALL.filter(p => matches(p)));
  const grid = document.querySelector('[data-product-list]');
  grid.innerHTML = list.slice(0, S.shown).map(productCardHtml).join('');
  document.querySelectorAll('.product-card').forEach(c => c.classList.add('is-visible'));
  $('empty-state').style.display = list.length ? 'none' : 'block';
  $('result-count').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
  $('load-more').hidden = list.length <= S.shown;
  $('pg-title').textContent = S.q ? `Results for “${S.q}”` : (S.type || S.cat || 'Every piece we make');
  document.title = `${$('pg-title').textContent} — Senbagam Furniture`;
  const chips = [];
  if (S.cat) chips.push(['cat', S.cat]); if (S.type) chips.push(['type', S.type]); if (S.q) chips.push(['q', `Search: ${S.q}`]);
  if (S.max != null && S.max < maxPrice) chips.push(['max', `Under ${formatPrice(S.max)}`]);
  if (S.stock) chips.push(['stock', 'In stock']); if (S.offer) chips.push(['offer', 'On offer']);
  $('active-filters').innerHTML = chips.map(([k, t]) => `<button type="button" data-clear="${k}">${esc(t)} ✕</button>`).join('');
  renderSide();
}

let maxPrice = 0;
function sync() { // push state to URL so links are shareable
  const p = new URLSearchParams();
  if (S.cat) p.set('category', S.cat); if (S.type) p.set('type', S.type); if (S.q) p.set('q', S.q);
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
}
function change() { S.shown = STEP; sync(); render(); }

document.addEventListener('DOMContentLoaded', async () => {
  skeleton();
  try { ALL = await getAllProducts(); } catch { ALL = []; }
  maxPrice = Math.ceil(Math.max(0, ...ALL.map(p => p.price)) / 500) * 500 || 1000;
  const pr = $('price-range'); pr.max = maxPrice; pr.value = maxPrice; S.max = maxPrice;
  const paintPrice = () => { $('price-max').textContent = 'Up to ' + formatPrice(+pr.value); };
  paintPrice();
  if ($('search-input') && S.q) $('search-input').value = S.q;
  pr.addEventListener('input', () => { S.max = +pr.value; paintPrice(); change(); });
  $('sort').addEventListener('change', e => { S.sort = e.target.value; change(); });
  $('in-stock').addEventListener('change', e => { S.stock = e.target.checked; change(); });
  $('on-offer').addEventListener('change', e => { S.offer = e.target.checked; change(); });
  let t; $('search-input').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value.trim(); change(); }, 200); });
  $('cat-list').addEventListener('change', e => { if (e.target.name === 'cat') { S.cat = e.target.value; S.type = ''; change(); } });
  $('type-list').addEventListener('change', e => { if (e.target.name === 'type') { S.type = e.target.value; change(); } });
  $('load-more').addEventListener('click', () => { S.shown += STEP; render(); });
  const reset = (k) => {
    if (k === 'cat') { S.cat = ''; S.type = ''; } else if (k === 'type') S.type = ''; else if (k === 'q') { S.q = ''; $('search-input').value = ''; }
    else if (k === 'max') { S.max = maxPrice; pr.value = maxPrice; paintPrice(); }
    else if (k === 'stock') { S.stock = false; $('in-stock').checked = false; } else if (k === 'offer') { S.offer = false; $('on-offer').checked = false; }
  };
  $('active-filters').addEventListener('click', e => { const b = e.target.closest('[data-clear]'); if (b) { reset(b.dataset.clear); change(); } });
  $('clear-all').addEventListener('click', () => { ['cat', 'q', 'max', 'stock', 'offer'].forEach(reset); S.sort = ''; $('sort').value = ''; change(); });
  const side = $('pl-side'), bg = $('side-bg');
  const tog = (o) => { side.classList.toggle('open', o); bg.hidden = !o; };
  $('open-filters').addEventListener('click', () => tog(true)); $('close-filters').addEventListener('click', () => tog(false)); bg.addEventListener('click', () => tog(false));
  render();
});
