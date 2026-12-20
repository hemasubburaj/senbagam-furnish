const mongoose = require('mongoose');
const schemaOptions = require('./schemaOptions');

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  type: { type: String, enum: ['percent', 'flat'], required: true },
  value: { type: Number, required: true, min: 0 },
  min_order: { type: Number, default: 0, min: 0 },
  max_discount: { type: Number, default: 0, min: 0 },   // cap for percent coupons, 0 = no cap
  active: { type: Boolean, default: true },
  expires_at: { type: Date, default: null }
}, schemaOptions);

module.exports = mongoose.model('Coupon', couponSchema);
