const express = require('express');
const router = express.Router();
const Setting = require('../models/Setting');

// Fallback = the shop's existing contact number from the Contact page,
// used only until a WhatsApp number is saved in Admin > Settings.
const CONTACT_PAGE_PHONE = '918778438283';

function normalisePhone(v) {
  const d = String(v || '').replace(/[^\d]/g, '');
  if (d.length === 10) return '91' + d;
  return d;
}

// GET /api/config — public, non-secret storefront settings
router.get('/', async (req, res) => {
  try {
    const s = (await Setting.findOne({ key: 'main' })) || {};
    res.json({
      whatsapp: normalisePhone(s.whatsapp_number || process.env.WHATSAPP_NUMBER) || CONTACT_PAGE_PHONE,
      shipping_flat: s.shipping_flat || 0,
      free_shipping_above: s.free_shipping_above || 0,
      delivery_info: s.delivery_info || '',
      shipping_policy: s.shipping_policy || '',
      return_policy: s.return_policy || '',
      brands: s.brands || [],
      videos: s.videos || [],
      banners: s.banners || []
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not load settings.' });
  }
});

module.exports = router;
