// Normalises the optional "detail page" fields coming from the admin panel
// so bad/empty input can't reach the database. Only keys that are actually
// present in `body` are returned, so a partial PUT never wipes other fields.

const str = (v) => (v == null ? '' : String(v).trim());
const strList = (v) => (Array.isArray(v) ? v : []).map(str).filter(Boolean);
const numOrNull = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function pickExtras(body) {
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);

  ['sku', 'video', 'delivery_info', 'shipping_policy', 'return_policy'].forEach(k => {
    if (has(k)) out[k] = str(body[k]);
  });
  ['images', 'highlights', 'colors', 'sizes', 'related', 'tags'].forEach(k => {
    if (has(k)) out[k] = strList(body[k]);
  });
  if (has('specs')) {
    out.specs = (Array.isArray(body.specs) ? body.specs : [])
      .map(s => ({ label: str(s && s.label), value: str(s && s.value) }))
      .filter(s => s.label && s.value);
  }
  if (has('includedItems')) {
    out.includedItems = (Array.isArray(body.includedItems) ? body.includedItems : [])
      .map(i => ({
        name: str(i && i.name),
        qty: Math.max(1, parseInt(i && i.qty, 10) || 1),
        category: str(i && i.category) || 'Other',
        image: str(i && i.image)
      }))
      .filter(i => i.name);
  }
  if (has('variants')) {
    out.variants = (Array.isArray(body.variants) ? body.variants : [])
      .map(v => ({ name: str(v && v.name), price: numOrNull(v && v.price), stock: numOrNull(v && v.stock) }))
      .filter(v => v.name);
  }
  if (has('faqs')) {
    out.faqs = (Array.isArray(body.faqs) ? body.faqs : [])
      .map(f => ({ question: str(f && f.question), answer: str(f && f.answer) }))
      .filter(f => f.question && f.answer);
  }
  if (has('rating')) {
    const r = numOrNull(body.rating);
    out.rating = r == null ? null : Math.min(5, Math.max(0, r));
  }
  if (has('review_count')) out.review_count = Math.max(0, parseInt(body.review_count, 10) || 0);
  return out;
}

module.exports = { pickExtras };
