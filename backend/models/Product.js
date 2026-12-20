const mongoose = require('mongoose');
const schemaOptions = require('./schemaOptions');

// For combo-type products: each slot represents one "piece" inside the
// package (e.g. Cot, Wardrobe, Sofa). `defaultSlug` points at the
// individual product shown by default; the storefront lets shoppers swap
// it for any other product of the same `optionType` (a narrow grouping
// like "Cot" or "Wardrobe" — NOT the broad Bedroom/Living Room/Pooja
// category, which would incorrectly offer a wardrobe as a cot swap).
const comboSlotSchema = new mongoose.Schema({
  slotLabel: { type: String, required: true },   // e.g. "Cot", "Wardrobe"
  optionType: { type: String, required: true },   // narrow group used to find valid swaps
  defaultSlug: { type: String, required: true }   // Product.slug shown by default
}, { _id: false });

// ---- detail-page content (all optional, admin-managed) ----
const specSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  value: { type: String, required: true, trim: true }
}, { _id: false });

// One physical item inside a multi-piece set (e.g. "Steel plate" x 6)
const includedItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  qty: { type: Number, default: 1, min: 1 },
  category: { type: String, default: 'Other', trim: true },
  image: { type: String, default: '' }
}, { _id: false });

// price / stock are optional: blank = use the product's own price / stock
const variantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, default: null },
  stock: { type: Number, default: null }
}, { _id: false });

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  answer: { type: String, required: true, trim: true }
}, { _id: false });

const productSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },  // broad: Bedroom / Living Room / Pooja / Combos
  type: { type: String, trim: true },                       // narrow: Cot / Wardrobe / Sofa / etc — used for combo swaps
  material: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  compare_at_price: { type: Number, default: null },
  image: { type: String, required: true },
  featured: { type: Boolean, default: false },
  stock: { type: Number, default: 20 },
  comboItems: { type: [comboSlotSchema], default: undefined },

  sku: { type: String, trim: true, default: '' },
  images: { type: [String], default: [] },          // extra gallery images (main `image` is always first)
  video: { type: String, trim: true, default: '' }, // direct .mp4/.webm URL or YouTube link
  highlights: { type: [String], default: [] },
  specs: { type: [specSchema], default: [] },
  includedItems: { type: [includedItemSchema], default: [] },
  variants: { type: [variantSchema], default: [] },
  colors: { type: [String], default: [] },
  sizes: { type: [String], default: [] },
  delivery_info: { type: String, default: '' },
  shipping_policy: { type: String, default: '' },
  return_policy: { type: String, default: '' },
  faqs: { type: [faqSchema], default: [] },
  related: { type: [String], default: [] },         // slugs of hand-picked related products
  tags: { type: [String], default: [] },
  rating: { type: Number, default: null, min: 0, max: 5 },
  review_count: { type: Number, default: 0, min: 0 }
}, schemaOptions);

module.exports = mongoose.model('Product', productSchema);
