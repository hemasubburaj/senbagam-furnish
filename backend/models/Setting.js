const mongoose = require('mongoose');
const schemaOptions = require('./schemaOptions');

// Single document (key: 'main') holding store-wide settings.
const settingSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  whatsapp_number: { type: String, default: '' },
  shipping_flat: { type: Number, default: 0, min: 0 },          // 0 = free shipping
  free_shipping_above: { type: Number, default: 0, min: 0 },    // 0 = no free-shipping threshold
  delivery_info: { type: String, default: '' },
  shipping_policy: { type: String, default: '' },
  return_policy: { type: String, default: '' },
  brands:  [{ _id: false, name: String, logo: String }],
  videos:  [{ _id: false, url: String, title: String, product_slug: String }],
  banners: [{ _id: false, image: String, link: String, alt: String }]
}, schemaOptions);

module.exports = mongoose.model('Setting', settingSchema);
