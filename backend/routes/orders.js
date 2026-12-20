const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');

const Setting = require('../models/Setting');
const Coupon = require('../models/Coupon');
const { resolveLine, applyCoupon, totals } = require('../utils/pricing');

async function getSettings() {
  return (await Setting.findOne({ key: 'main' })) || {};
}

// Builds priced lines + totals from DB data. Returns { error } or { lines, t, coupon }
async function buildQuote(items, couponCode) {
  if (!Array.isArray(items) || items.length === 0) return { error: 'Your cart is empty.' };
  const lines = [];
  for (const item of items) {
    const product = await Product.findOne({ slug: String(item.slug || '') });
    if (!product) return { error: `Unknown product: ${item.slug}` };
    const r = resolveLine(product, item);
    if (r.error) return { error: r.error };
    lines.push(r.line);
  }
  const settings = await getSettings();
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let couponResult = null;
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase() });
    couponResult = applyCoupon(coupon, subtotal);
    if (!couponResult.ok) return { error: couponResult.error };
  }
  return { lines, t: totals(lines, settings, couponResult), coupon: couponResult && couponResult.code };
}

// POST /api/orders/quote  { items: [{slug, qty, variant?, color?, size?}], coupon? }
router.post('/quote', async (req, res) => {
  try {
    const q = await buildQuote(req.body.items, req.body.coupon);
    if (q.error) return res.status(400).json({ error: q.error });
    res.json({ ...q.t, coupon: q.coupon || '' });
  } catch (err) {
    res.status(500).json({ error: 'Could not calculate the total.' });
  }
});

// POST /api/orders
router.post('/', async (req, res) => {
  try {
    const { customer_name, customer_email, customer_phone, address, city, state, pincode, items, payment_method, coupon } = req.body;

    if (!customer_name || !customer_email || !customer_phone || !address || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Missing customer details or an empty cart.' });
    }
    if (!/^\d{10}$/.test(customer_phone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (!city || !String(city).trim() || !state || !String(state).trim()) {
      return res.status(400).json({ error: 'Please enter your city and state.' });
    }
    if (!/^\d{6}$/.test(String(pincode || ''))) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit PIN code.' });
    }

    const q = await buildQuote(items, coupon);
    if (q.error) return res.status(400).json({ error: q.error });

    const order = await Order.create({
      customer_name, customer_email, customer_phone, address,
      city: String(city).trim(), state: String(state).trim(), pincode: String(pincode),
      items: q.lines,
      subtotal: q.t.subtotal, discount: q.t.discount, shipping: q.t.shipping,
      coupon_code: q.coupon || '',
      total: q.t.total,
      payment_method: ['COD', 'UPI'].includes(payment_method) ? payment_method : 'COD'
    });

    res.status(201).json({
      orderId: order.id,
      total: q.t.total,
      subtotal: q.t.subtotal, discount: q.t.discount, shipping: q.t.shipping,
      items: q.lines,
      message: 'Order placed successfully.'
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not place order right now.' });
  }
});

// GET /api/orders/:id?email=customer@example.com
// (order tracking lookup — email required so a stranger can't view someone
// else's order just by guessing or sharing the order ID)
router.get('/:id', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) {
      return res.status(400).json({ error: 'Email is required to look up an order.' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'No order found with that ID and email.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order || order.customer_email.toLowerCase() !== email.trim().toLowerCase()) {
      return res.status(404).json({ error: 'No order found with that ID and email.' });
    }
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: 'Could not load order.' });
  }
});

module.exports = router;