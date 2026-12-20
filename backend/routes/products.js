const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// GET /api/products?category=Seating&featured=1&q=chair&type=Cot
router.get('/', async (req, res) => {
  try {
    const { category, featured, q, type } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (type) filter.type = type;
    if (featured) filter.featured = true;
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } }
      ];
    }
    const products = await Product.find(filter).sort({ created_at: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Could not load products.' });
  }
});

// GET /api/products/categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json(categories.sort());
  } catch (err) {
    res.status(500).json({ error: 'Could not load categories.' });
  }
});

// GET /api/products/by-slugs?slugs=a,b,c  (wishlist / recently viewed)
router.get('/by-slugs', async (req, res) => {
  try {
    const slugs = String(req.query.slugs || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 30);
    const found = await Product.find({ slug: { $in: slugs } });
    found.sort((a, b) => slugs.indexOf(a.slug) - slugs.indexOf(b.slug));
    res.json(found);
  } catch (err) {
    res.status(500).json({ error: 'Could not load products.' });
  }
});

// GET /api/products/:slug/related  — hand-picked first, then same category / shared tags
router.get('/:slug/related', async (req, res) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const picked = product.related && product.related.length
      ? await Product.find({ slug: { $in: product.related, $ne: product.slug } }) : [];
    picked.sort((a, b) => product.related.indexOf(a.slug) - product.related.indexOf(b.slug));
    const exclude = [product.slug, ...picked.map(x => x.slug)];
    const filler = await Product.find({
      slug: { $nin: exclude },
      $or: [{ category: product.category }, ...(product.tags && product.tags.length ? [{ tags: { $in: product.tags } }] : [])]
    }).sort({ featured: -1, created_at: -1 }).limit(8);
    res.json([...picked, ...filler].slice(0, 8));
  } catch (err) {
    res.status(500).json({ error: 'Could not load related products.' });
  }
});

// GET /api/products/:slug
router.get('/:slug', async (req, res) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: 'Could not load product.' });
  }
});

module.exports = router;
