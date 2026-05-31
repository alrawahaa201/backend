const express  = require('express');
const { pool } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/products ────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE active = 1 ORDER BY id');
    res.json({ products: rows.map(parse) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/products/:slug ──────────────────────────────────────────────────
router.get('/:slug', async (req, res) => {
  try {
    const [[product]] = await pool.query(
      'SELECT * FROM products WHERE slug = ? AND active = 1',
      [req.params.slug]
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ product: parse(product) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/products ───────────────────────────────────────────────────────
router.post('/', requireAdmin, async (req, res) => {
  const { slug, name, tagline, description, notes, price_pkr, size_ml, stock, image } = req.body;
  if (!slug || !name || !price_pkr)
    return res.status(400).json({ error: 'slug, name and price_pkr are required' });

  try {
    const [[existing]] = await pool.query('SELECT id FROM products WHERE slug = ?', [slug]);
    if (existing) return res.status(409).json({ error: 'A product with this slug already exists' });

    const [result] = await pool.query(
      `INSERT INTO products (slug, name, tagline, description, notes, price_pkr, size_ml, stock, image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [slug, name, tagline || null, description || null,
       notes ? JSON.stringify(notes) : null,
       price_pkr, size_ml || 50, stock ?? 100, image || null]
    );
    const [[product]] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json({ product: parse(product) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── PATCH /api/products/:slug ────────────────────────────────────────────────
router.patch('/:slug', requireAdmin, async (req, res) => {
  try {
    const [[product]] = await pool.query('SELECT * FROM products WHERE slug = ?', [req.params.slug]);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const allowed = ['name','tagline','description','price_pkr','size_ml','stock','image','active'];
    const updates = [], params = [];

    for (const key of allowed) {
      if (req.body[key] !== undefined) { updates.push(`${key} = ?`); params.push(req.body[key]); }
    }
    if (req.body.notes !== undefined) { updates.push('notes = ?'); params.push(JSON.stringify(req.body.notes)); }
    if (!updates.length) return res.status(400).json({ error: 'Nothing to update' });

    params.push(req.params.slug);
    await pool.query(`UPDATE products SET ${updates.join(', ')} WHERE slug = ?`, params);
    const [[updated]] = await pool.query('SELECT * FROM products WHERE slug = ?', [req.params.slug]);
    res.json({ product: parse(updated) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── DELETE /api/products/:slug ───────────────────────────────────────────────
router.delete('/:slug', requireAdmin, async (req, res) => {
  try {
    const [[product]] = await pool.query('SELECT id FROM products WHERE slug = ?', [req.params.slug]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    await pool.query('UPDATE products SET active = 0 WHERE slug = ?', [req.params.slug]);
    res.json({ message: 'Product deactivated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Helper ───────────────────────────────────────────────────────────────────
function parse(p) {
  return {
    ...p,
    notes:  typeof p.notes === 'string' ? JSON.parse(p.notes) : (p.notes || []),
    active: Boolean(p.active),
  };
}

module.exports = router;
