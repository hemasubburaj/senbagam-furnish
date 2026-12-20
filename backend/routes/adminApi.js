const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const NewsletterSubscriber = require('../models/NewsletterSubscriber');
const ContactMessage = require('../models/ContactMessage');
const Setting = require('../models/Setting');
const Coupon = require('../models/Coupon');
const { pickExtras } = require('../utils/productFields');
const requireAdmin = require('../middleware/requireAdmin');

router.use(requireAdmin);

/* ---------- products (full CRUD) ---------- */
router.get('/products', async (req, res) => {
  try {
    const products = await Product.find().sort({ created_at: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Could not load products.' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const { slug, name, category, material, description, price, compare_at_price, image, featured, stock, type, comboItems } = req.body;
    if (!slug || !name || !category || !material || !description || price == null) {
      return res.status(400).json({ error: 'Missing required product fields.' });
    }
    const product = await Product.create({
      slug, name, category, material, description, price,
      compare_at_price: compare_at_price || null,
      image: image || '/images/products/placeholder.svg',
      featured: !!featured,
      stock: stock ?? 20,
      type: type || undefined,
      comboItems: Array.isArray(comboItems) && comboItems.length > 0 ? comboItems : undefined,
      ...pickExtras(req.body)
    });
    res.status(201).json(product);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'A product with that slug already exists.' });
    res.status(500).json({ error: 'Could not create product.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Product not found.' });
    const updates = { ...req.body };
    if ('featured' in updates) updates.featured = !!updates.featured;
    Object.assign(updates, pickExtras(req.body));
    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    res.json(product);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'A product with that slug already exists.' });
    res.status(500).json({ error: 'Could not update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Product not found.' });
    const result = await Product.findByIdAndDelete(req.params.id);
    if (!result) return res.status(404).json({ error: 'Product not found.' });
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete product.' });
  }
});

/* ---------- store settings (whatsapp, shipping, default policies) ---------- */
router.get('/settings', async (req, res) => {
  try {
    res.json((await Setting.findOne({ key: 'main' })) || {});
  } catch (err) {
    res.status(500).json({ error: 'Could not load settings.' });
  }
});

const cleanList = (arr, keys) => (Array.isArray(arr) ? arr : []).slice(0, 40).map(o => {
  const r = {}; keys.forEach(k => { r[k] = String((o && o[k]) || '').trim().slice(0, 500); }); return r;
});

router.put('/settings', async (req, res) => {
  try {
    const b = req.body || {};
    const num = (v) => Math.max(0, Number(v) || 0);
    const doc = await Setting.findOneAndUpdate({ key: 'main' }, {
      key: 'main',
      whatsapp_number: String(b.whatsapp_number || '').replace(/[^\d]/g, ''),
      shipping_flat: num(b.shipping_flat),
      free_shipping_above: num(b.free_shipping_above),
      delivery_info: String(b.delivery_info || '').trim(),
      shipping_policy: String(b.shipping_policy || '').trim(),
      return_policy: String(b.return_policy || '').trim(),
      brands: cleanList(b.brands, ['name', 'logo']).filter(x => x.name),
      videos: cleanList(b.videos, ['url', 'title', 'product_slug']).filter(x => x.url),
      banners: cleanList(b.banners, ['image', 'link', 'alt']).filter(x => x.image)
    }, { new: true, upsert: true, setDefaultsOnInsert: true });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: 'Could not save settings.' });
  }
});

/* ---------- coupons ---------- */
function couponFields(b) {
  return {
    code: String(b.code || '').trim().toUpperCase(),
    type: b.type === 'flat' ? 'flat' : 'percent',
    value: Math.max(0, Number(b.value) || 0),
    min_order: Math.max(0, Number(b.min_order) || 0),
    max_discount: Math.max(0, Number(b.max_discount) || 0),
    active: b.active !== false,
    expires_at: b.expires_at ? new Date(b.expires_at) : null
  };
}

router.get('/coupons', async (req, res) => {
  try {
    res.json(await Coupon.find().sort({ created_at: -1 }));
  } catch (err) {
    res.status(500).json({ error: 'Could not load coupons.' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const f = couponFields(req.body);
    if (!/^[A-Z0-9_-]{3,20}$/.test(f.code)) return res.status(400).json({ error: 'Code must be 3-20 letters/numbers.' });
    if (!f.value) return res.status(400).json({ error: 'Enter a discount value.' });
    if (f.type === 'percent' && f.value > 100) return res.status(400).json({ error: 'Percent cannot exceed 100.' });
    res.status(201).json(await Coupon.create(f));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'That coupon code already exists.' });
    res.status(500).json({ error: 'Could not create coupon.' });
  }
});

router.put('/coupons/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Coupon not found.' });
    const c = await Coupon.findByIdAndUpdate(req.params.id, { active: req.body.active !== false }, { new: true });
    if (!c) return res.status(404).json({ error: 'Coupon not found.' });
    res.json(c);
  } catch (err) {
    res.status(500).json({ error: 'Could not update coupon.' });
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Coupon not found.' });
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ message: 'Coupon deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete coupon.' });
  }
});

/* ---------- orders (read + status update) ---------- */
router.get('/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ created_at: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: 'Could not load orders.' });
  }
});

router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Order not found.' });
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ message: 'Status updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Could not update order status.' });
  }
});

/* ---------- newsletter subscribers (read only) ---------- */
router.get('/newsletter', async (req, res) => {
  try {
    const rows = await NewsletterSubscriber.find().sort({ created_at: -1 });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Could not load subscribers.' });
  }
});

/* ---------- contact messages (read only) ---------- */
router.get('/messages', async (req, res) => {
  try {
    const rows = await ContactMessage.find().sort({ created_at: -1 });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Could not load messages.' });
  }
});

/* ---------- quick stats for dashboard header ---------- */


router.get('/stats', async (req, res) => {
  try {
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [productCount, orderCount, subscriberCount, revenueAgg, ordersByDay, statusBreakdown] = await Promise.all([
      Product.countDocuments(),
      Order.countDocuments(),
      NewsletterSubscriber.countDocuments(),
      Order.aggregate([{ $group: { _id: null, total: { $sum: '$total' } } }]),
      Order.aggregate([
        { $match: { created_at: { $gte: fourteenDaysAgo } } },
        { $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } },
            count: { $sum: 1 },
            revenue: { $sum: '$total' }
        }},
        { $sort: { _id: 1 } }
      ]),
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ])
    ]);

    res.json({
      productCount,
      orderCount,
      subscriberCount,
      revenue: revenueAgg[0]?.total || 0,
      ordersByDay,
      statusBreakdown
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not load stats.' });
  }
});

module.exports = router;

