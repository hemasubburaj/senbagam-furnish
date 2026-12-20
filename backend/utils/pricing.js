// Server-side price calculation. The browser's numbers are for display only —
// every total is recomputed here from database prices.

const round2 = (n) => Math.round(n * 100) / 100;

// Resolve the unit price + validate the customer's variant/colour/size choice.
function resolveLine(product, sel = {}) {
  const qty = Math.max(1, parseInt(sel.qty, 10) || 1);
  const variantName = String(sel.variant || '').trim();
  const color = String(sel.color || '').trim();
  const size = String(sel.size || '').trim();

  let price = product.price;
  let stock = product.stock;
  let variant = '';

  if (variantName) {
    const v = (product.variants || []).find(x => x.name === variantName);
    if (!v) return { error: `"${variantName}" is not available for ${product.name}.` };
    variant = v.name;
    if (v.price != null) price = v.price;
    if (v.stock != null) stock = v.stock;
  } else if ((product.variants || []).length) {
    return { error: `Please choose a variant for ${product.name}.` };
  }
  if (color && !(product.colors || []).includes(color)) return { error: `Colour "${color}" is not available for ${product.name}.` };
  if (size && !(product.sizes || []).includes(size)) return { error: `Size "${size}" is not available for ${product.name}.` };
  if ((product.colors || []).length && !color) return { error: `Please choose a colour for ${product.name}.` };
  if ((product.sizes || []).length && !size) return { error: `Please choose a size for ${product.name}.` };

  if (stock != null && stock <= 0) return { error: `${product.name} is out of stock.` };
  if (stock != null && qty > stock) return { error: `Only ${stock} of ${product.name} left in stock.` };

  return { line: { slug: product.slug, name: product.name, price, qty, variant, color, size } };
}

function shippingFor(subtotalAfterDiscount, settings) {
  const flat = (settings && settings.shipping_flat) || 0;
  const freeAbove = (settings && settings.free_shipping_above) || 0;
  if (!flat) return 0;
  if (freeAbove > 0 && subtotalAfterDiscount >= freeAbove) return 0;
  return flat;
}

// Returns { ok:true, discount, code } or { ok:false, error }
function applyCoupon(coupon, subtotal, now = new Date()) {
  if (!coupon || !coupon.active) return { ok: false, error: 'This coupon code is not valid.' };
  if (coupon.expires_at && new Date(coupon.expires_at) < now) return { ok: false, error: 'This coupon has expired.' };
  if (subtotal < (coupon.min_order || 0)) {
    return { ok: false, error: `This coupon needs a minimum order of ₹${Math.round(coupon.min_order).toLocaleString('en-IN')}.` };
  }
  let discount = coupon.type === 'percent' ? subtotal * (coupon.value / 100) : coupon.value;
  if (coupon.type === 'percent' && coupon.max_discount > 0) discount = Math.min(discount, coupon.max_discount);
  discount = round2(Math.min(discount, subtotal));
  return { ok: true, discount, code: coupon.code };
}

function totals(lines, settings, couponResult) {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const discount = couponResult && couponResult.ok ? couponResult.discount : 0;
  const shipping = shippingFor(subtotal - discount, settings);
  return { subtotal, discount, shipping, total: round2(subtotal - discount + shipping) };
}

module.exports = { resolveLine, applyCoupon, shippingFor, totals, round2 };
