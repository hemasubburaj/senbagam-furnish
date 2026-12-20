const rupee = (n) => formatPrice(n);

function setCouponMsg(text, kind) {
  const el = document.getElementById('coupon-msg');
  el.textContent = text || '';
  el.className = 'coupon-msg' + (kind ? ' ' + kind : '');
}

// Totals always come from the server (DB prices, coupon rules, shipping settings)
async function refreshSummary() {
  const items = Cart.read();
  if (!items.length) return;
  const sub = Cart.total();
  document.getElementById('cart-subtotal').textContent = rupee(sub);
  document.getElementById('cart-total').textContent = rupee(sub);
  document.getElementById('cart-note').textContent = '';
  let code = CouponStore.get();
  document.getElementById('coupon-input').value = code;

  let q;
  try {
    q = await fetchQuote(code);
  } catch (err) {
    if (code) {   // bad / expired coupon → drop it and re-quote without
      CouponStore.clear();
      document.getElementById('coupon-input').value = '';
      setCouponMsg(err.message, 'err');
      code = '';
      try { q = await fetchQuote(''); } catch (e2) { return showQuoteError(e2); }
    } else return showQuoteError(err);
  }
  document.getElementById('cart-subtotal').textContent = rupee(q.subtotal);
  document.getElementById('row-discount').style.display = q.discount > 0 ? 'flex' : 'none';
  document.getElementById('cart-discount').textContent = `− ${rupee(q.discount)}`;
  document.getElementById('coupon-tag').textContent = q.coupon ? `(${q.coupon})` : '';
  document.getElementById('cart-shipping').textContent = q.shipping > 0 ? rupee(q.shipping) : 'Free';
  document.getElementById('cart-total').textContent = rupee(q.total);
  if (q.coupon) setCouponMsg(`Coupon ${q.coupon} applied — you saved ${rupee(q.discount)}.`, 'ok');
  document.getElementById('coupon-apply').textContent = q.coupon ? 'Remove' : 'Apply';
}

function showQuoteError(err) {
  const n = document.getElementById('cart-note');
  n.textContent = err.message || 'Could not calculate shipping right now.';
  n.className = 'coupon-msg err';
  document.getElementById('cart-shipping').textContent = 'Calculated at checkout';
}

function renderCart() {
  const items = Cart.read();
  const hasItems = document.getElementById('cart-has-items');
  const empty = document.getElementById('cart-empty');
  const rows = document.getElementById('cart-rows');

  if (items.length === 0) {
    hasItems.style.display = 'none';
    empty.style.display = 'block';
    return;
  }
  hasItems.style.display = 'block';
  empty.style.display = 'none';

  rows.innerHTML = items.map(i => {
    const opts = [i.variant, i.color, i.size].filter(Boolean).join(' · ');
    return `
    <tr data-key="${esc(Cart.keyOf(i))}">
      <td>
        <div class="cart-item-info">
          <img src="${esc(i.image)}" alt="${esc(i.name)}">
          <div>
            <div class="name">${esc(i.name)}</div>
            ${opts ? `<div class="opts">${esc(opts)}</div>` : ''}
            <div class="material"><a href="product.html?slug=${encodeURIComponent(i.slug)}">View product</a></div>
          </div>
        </div>
      </td>
      <td>${formatPrice(i.price)}</td>
      <td>
        <div class="qty-inline">
          <button type="button" data-qty-minus aria-label="Decrease quantity">−</button>
          <input type="text" value="${i.qty}" readonly>
          <button type="button" data-qty-plus aria-label="Increase quantity">+</button>
        </div>
      </td>
      <td>${formatPrice(i.price * i.qty)}</td>
      <td><button type="button" class="remove-link" data-remove>✕ Remove</button></td>
    </tr>`;
  }).join('');

  refreshSummary();
}

document.addEventListener('DOMContentLoaded', () => {
  renderCart();

  document.getElementById('cart-rows').addEventListener('click', (e) => {
    const row = e.target.closest('tr');
    if (!row) return;
    const key = row.dataset.key;
    const item = Cart.read().find(i => Cart.keyOf(i) === key);
    if (!item) return;

    if (e.target.matches('[data-qty-plus]')) Cart.updateQty(key, item.qty + 1);
    if (e.target.matches('[data-qty-minus]')) Cart.updateQty(key, item.qty - 1);
    if (e.target.matches('[data-remove]')) Cart.remove(key);

    renderCart();
  });

  document.getElementById('coupon-apply').addEventListener('click', async () => {
    if (CouponStore.get()) {            // acts as "Remove" once a coupon is applied
      CouponStore.clear();
      document.getElementById('coupon-input').value = '';
      setCouponMsg('');
      return refreshSummary();
    }
    const code = document.getElementById('coupon-input').value.trim().toUpperCase();
    if (!code) return setCouponMsg('Enter a coupon code.', 'err');
    try {
      await fetchQuote(code);           // validates against the server
      CouponStore.set(code);
      refreshSummary();
    } catch (err) {
      setCouponMsg(err.message, 'err');
    }
  });
  document.getElementById('coupon-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('coupon-apply').click(); }
  });
});
