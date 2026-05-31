const express  = require('express');
const { pool } = require('../db/database');
const { requireAuth, requireAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// ── POST /api/orders ─────────────────────────────────────────────────────────
router.post('/', optionalAuth, async (req, res) => {
  const { name, email, phone, address, city, notes, items } = req.body;

  if (!name || !email || !address || !city)
    return res.status(400).json({ error: 'name, email, address and city are required' });
  if (!items || !Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'Order must contain at least one item' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Validate items & compute total
    let total = 0;
    const resolvedItems = [];

    for (const item of items) {
      if (!item.slug || !item.quantity || item.quantity < 1) {
        await conn.rollback();
        return res.status(400).json({ error: 'Each item needs a valid slug and quantity' });
      }

      const [[product]] = await conn.query(
        'SELECT * FROM products WHERE slug = ? AND active = 1',
        [item.slug]
      );
      if (!product) {
        await conn.rollback();
        return res.status(404).json({ error: `Product "${item.slug}" not found` });
      }
      if (product.stock < item.quantity) {
        await conn.rollback();
        return res.status(400).json({ error: `Not enough stock for "${product.name}"` });
      }

      total += product.price_pkr * item.quantity;
      resolvedItems.push({ product, quantity: item.quantity });
    }

    // Insert order
    const [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, total_pkr, name, email, phone, address, city, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user?.id ?? null, total, name, email, phone || null, address, city, notes || null]
    );
    const orderId = orderResult.insertId;

    // Insert items & decrement stock
    for (const { product, quantity } of resolvedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, product_name, price_pkr, quantity)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, product.id, product.name, product.price_pkr, quantity]
      );
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, product.id]);
    }

    await conn.commit();

    const order = await getOrderById(orderId);
    res.status(201).json({ message: 'Order placed successfully', order });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// ── GET /api/orders ──────────────────────────────────────────────────────────
router.get('/', requireAuth, async (req, res) => {
  try {
    let rows;
    if (req.user.role === 'admin') {
      [rows] = await pool.query(`
        SELECT o.*, COUNT(oi.id) AS item_count
        FROM orders o
        LEFT JOIN order_items oi ON oi.order_id = o.id
        GROUP BY o.id
        ORDER BY o.created_at DESC
      `);
    } else {
      [rows] = await pool.query(`
        SELECT o.*, COUNT(oi.id) AS item_count
        FROM orders o
        LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE o.user_id = ?
        GROUP BY o.id
        ORDER BY o.created_at DESC
      `, [req.user.id]);
    }
    res.json({ orders: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/orders/:id ──────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const order = await getOrderById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (req.user.role !== 'admin' && order.user_id !== req.user.id)
      return res.status(403).json({ error: 'Access denied' });
    res.json({ order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── PATCH /api/orders/:id/status ─────────────────────────────────────────────
router.patch('/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body;
  const valid = ['pending','confirmed','processing','shipped','delivered','cancelled'];
  if (!valid.includes(status))
    return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });

  try {
    const [[order]] = await pool.query('SELECT id FROM orders WHERE id = ?', [req.params.id]);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ order: await getOrderById(req.params.id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Helper ───────────────────────────────────────────────────────────────────
async function getOrderById(id) {
  const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) return null;
  const [items] = await pool.query(`
    SELECT oi.*, p.slug, p.image
    FROM order_items oi
    LEFT JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
  `, [id]);
  order.items = items;
  return order;
}

module.exports = router;
