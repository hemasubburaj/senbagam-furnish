async function renderOrderSummary() {
  const items = Cart.read();
  const linesEl = document.getElementById('order-lines');
  linesEl.innerHTML = items.map(i => {
    const opts = [i.variant, i.color, i.size].filter(Boolean).join(' · ');
    return `<div class="order-line"><span>${esc(i.name)}${opts ? `<br><small style="color:var(--taupe)">${esc(opts)}</small>` : ''} × ${i.qty}</span><span>${formatPrice(i.price * i.qty)}</span></div>`;
  }).join('');
  document.getElementById('sum-subtotal').textContent = formatPrice(Cart.total());
  document.getElementById('order-total').textContent = formatPrice(Cart.total());

  // final numbers come from the server (DB prices + coupon + shipping rules)
  try {
    let q;
    try { q = await fetchQuote(CouponStore.get()); }
    catch (err) { if (!CouponStore.get()) throw err; CouponStore.clear(); q = await fetchQuote(''); }
    document.getElementById('sum-subtotal').textContent = formatPrice(q.subtotal);
    document.getElementById('sum-discount-row').style.display = q.discount > 0 ? 'flex' : 'none';
    document.getElementById('sum-discount').textContent = `− ${formatPrice(q.discount)}`;
    document.getElementById('sum-coupon').textContent = q.coupon ? `(${q.coupon})` : '';
    document.getElementById('sum-shipping').textContent = q.shipping > 0 ? formatPrice(q.shipping) : 'Free';
    document.getElementById('order-total').textContent = formatPrice(q.total);
  } catch (err) {
    document.getElementById('sum-note').textContent = err.message || 'Could not calculate shipping right now.';
  }
}

function showSuccess(order, customerName, customerEmail) {
  Cart.clear();
  CouponStore.clear();
  document.getElementById('checkout-form-wrap').style.display = 'none';
  document.getElementById('checkout-success').style.display = 'block';
  document.getElementById('success-name').textContent = customerName;
  document.getElementById('success-id').textContent = order.orderId;
  document.getElementById('success-email').textContent = customerEmail;
}

document.addEventListener('DOMContentLoaded', () => {
  if (Cart.read().length === 0) {
    window.location.href = 'cart.html';
    return;
  }
  renderOrderSummary();

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('checkout-error');
    errorEl.textContent = '';

    const payload = {
      customer_name: document.getElementById('customer_name').value.trim(),
      customer_email: document.getElementById('customer_email').value.trim(),
      customer_phone: document.getElementById('customer_phone').value.trim(),
      address: document.getElementById('address').value.trim(),
      city: document.getElementById('city').value.trim(),
      state: document.getElementById('state').value.trim(),
      pincode: document.getElementById('pincode').value.trim(),
      coupon: CouponStore.get(),
      payment_method: 'COD',
      items: cartPayloadItems()
    };

    if (!/^\d{10}$/.test(payload.customer_phone)) { errorEl.textContent = 'Please enter a valid 10-digit mobile number.'; return; }
    if (!/^\d{6}$/.test(payload.pincode)) { errorEl.textContent = 'Please enter a valid 6-digit PIN code.'; return; }

    const btn = document.getElementById('place-order-btn');
    btn.disabled = true;
    btn.textContent = 'Placing order…';

    try {
      const order = await api('/orders', { method: 'POST', body: JSON.stringify(payload) });
      showSuccess(order, payload.customer_name, payload.customer_email);
    } catch (err) {
      errorEl.textContent = err.message || 'Could not place order.';
      btn.disabled = false;
      btn.textContent = 'Place order';
    }
  });
});
