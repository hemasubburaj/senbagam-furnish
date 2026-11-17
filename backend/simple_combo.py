path = "backend/admin-views/dashboard.html"
with open(path) as f:
    c = f.read()

if 'simple-combo-bg' in c:
    raise SystemExit("Already patched.")

block = r'''
<div class="modal-bg" id="simple-combo-bg">
  <div class="modal" style="max-width:520px;">
    <h3>New combo</h3>
    <form id="simple-combo-form">
      <div class="field"><label>Combo name</label><input type="text" id="sc-name" required placeholder="e.g. Rajarajan Combo 4"></div>
      <div class="field">
        <label>Tick the products in this combo</label>
        <div id="sc-products" style="max-height:260px; overflow:auto; border:1px solid var(--line); padding:8px 12px;"></div>
      </div>
      <div class="row2">
        <div class="field"><label>Combo price (\u20b9)</label><input type="number" id="sc-price" required></div>
        <div class="field"><label>Items total</label><div id="sc-total" style="padding:10px 0; font-weight:700;">\u20b90</div></div>
      </div>
      <div class="field"><label>Image path (optional)</label><input type="text" id="sc-image" placeholder="/images/combos/your-photo.jpeg"></div>
      <div id="sc-error" style="color:#B23A3A; font-size:12px; min-height:16px;"></div>
      <div class="modal-actions">
        <button type="button" class="btn" id="sc-cancel">Cancel</button>
        <button type="submit" class="btn primary">Save combo</button>
      </div>
    </form>
  </div>
</div>
<script>
(function () {
  const oldBtn = document.getElementById('new-combo-btn');
  const btn = oldBtn.cloneNode(true);
  oldBtn.replaceWith(btn);

  const bg = document.getElementById('simple-combo-bg');
  const listEl = document.getElementById('sc-products');
  const fmt = n => '\u20b9' + Number(n).toLocaleString('en-IN');

  function recalc() {
    const checked = [...listEl.querySelectorAll('input:checked')];
    const total = checked.reduce((s, i) => s + Number(i.dataset.price), 0);
    document.getElementById('sc-total').textContent = fmt(total);
    document.getElementById('sc-price').value = total || '';
  }

  btn.addEventListener('click', async () => {
    document.getElementById('simple-combo-form').reset();
    document.getElementById('sc-error').textContent = '';
    document.getElementById('sc-total').textContent = fmt(0);
    const all = await api('/products');
    const singles = all.filter(p => p.category !== 'Combos' && p.type);
    const groups = {};
    singles.forEach(p => { (groups[p.category] = groups[p.category] || []).push(p); });
    listEl.innerHTML = '';
    Object.keys(groups).forEach(cat => {
      const h = document.createElement('div');
      h.textContent = cat;
      h.style.cssText = 'font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:var(--taupe); margin:10px 0 4px;';
      listEl.appendChild(h);
      groups[cat].forEach(p => {
        const row = document.createElement('label');
        row.style.cssText = 'display:flex; align-items:center; gap:8px; padding:4px 0; font-size:13px; cursor:pointer;';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = p.slug;
        cb.dataset.price = p.price;
        cb.dataset.type = p.type;
        cb.dataset.name = p.name;
        cb.style.width = 'auto';
        cb.addEventListener('change', recalc);
        const txt = document.createElement('span');
        txt.textContent = p.name + ' \u2014 ' + fmt(p.price);
        row.appendChild(cb);
        row.appendChild(txt);
        listEl.appendChild(row);
      });
    });
    bg.classList.add('open');
  });

  document.getElementById('sc-cancel').addEventListener('click', () => bg.classList.remove('open'));

  document.getElementById('simple-combo-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('sc-error');
    errEl.textContent = '';
    const checked = [...listEl.querySelectorAll('input:checked')];
    if (!checked.length) { errEl.textContent = 'Tick at least one product.'; return; }
    const name = document.getElementById('sc-name').value.trim();
    const payload = {
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
      category: 'Combos',
      material: 'Combo set',
      description: 'Includes: ' + checked.map(i => i.dataset.name).join(', ') + '. You can swap any item to customise this combo.',
      price: Number(document.getElementById('sc-price').value),
      image: document.getElementById('sc-image').value.trim() || '/images/products/placeholder.svg',
      featured: false,
      stock: 20,
      comboItems: checked.map(i => ({ slotLabel: i.dataset.type, optionType: i.dataset.type, defaultSlug: i.value }))
    };
    try {
      await api('/products', { method: 'POST', body: JSON.stringify(payload) });
      bg.classList.remove('open');
      loadProducts();
    } catch (err) {
      errEl.textContent = err.message;
    }
  });
})();
</script>
'''

i = c.rindex('</body>')
c = c[:i] + block + c[i:]
with open(path, 'w') as f:
    f.write(c)
print("Done - simple combo form added.")
