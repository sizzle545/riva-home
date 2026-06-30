// server.js — Riva Home backend
// Full e-commerce API: products (CRUD + discounts), orders, coupon codes, admin auth.
// Storage: local JSON file via db.js (no native deps / no external DB needed).
//
// Run:
//   npm install
//   node server.js
// Server starts on http://localhost:3000
//
// Admin auth: simple header-based token for demo purposes.
//   Header: x-admin-key: <ADMIN_KEY>
//   Default ADMIN_KEY is "riva-admin-2025" — change via env var ADMIN_KEY.

const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');
const { computeProductPrice, findCoupon, applyCoupon } = require('./pricing');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'riva-admin-2025';

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ───────────────────────── helpers ─────────────────────────

function requireAdmin(req, res, next) {
  const key = req.headers['x-admin-key'];
  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: 'غير مصرح. مطلوب مفتاح الأدمن (x-admin-key).' });
  }
  next();
}

function serializeProduct(p) {
  const priced = computeProductPrice(p);
  return {
    ...p,
    price: priced.originalPrice,
    finalPrice: priced.finalPrice,
    hasDiscount: !!priced.discountApplied,
    discountLabel: priced.discountApplied?.label || null
  };
}

function genOrderRef() {
  return 'RV-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
}

// ───────────────────────── PRODUCTS (public) ─────────────────────────

// GET /api/products?category=living&search=...
app.get('/api/products', (req, res) => {
  const { category, search, available } = req.query;
  let list = db.raw.products;

  if (category && category !== 'all') {
    list = list.filter(p => p.category === category);
  }
  if (available === 'true') {
    list = list.filter(p => p.available !== false);
  }
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.material || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  }

  res.json(list.map(serializeProduct));
});

// GET /api/products/:id
app.get('/api/products/:id', (req, res) => {
  const p = db.raw.products.find(p => p.id === Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'المنتج غير موجود' });
  res.json(serializeProduct(p));
});

// ───────────────────────── PRODUCTS (admin) ─────────────────────────

// POST /api/admin/products — create
app.post('/api/admin/products', requireAdmin, (req, res) => {
  const { name, category, material, description, price, image, available, tag } = req.body;

  if (!name || !category || price == null) {
    return res.status(400).json({ error: 'الاسم والفئة والسعر مطلوبين' });
  }

  const product = {
    id: db.nextId('product'),
    name,
    category,                 // 'living' | 'side' | 'storage'
    material: material || '',
    description: description || '',
    price: Number(price),
    image: image || '',
    available: available !== false,
    tag: tag || null,
    discount: null,
    createdAt: new Date().toISOString()
  };

  db.raw.products.push(product);
  db.persist();
  res.status(201).json(serializeProduct(product));
});

// PUT /api/admin/products/:id — update fields
app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const product = db.raw.products.find(p => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  const allowed = ['name', 'category', 'material', 'description', 'price', 'image', 'available', 'tag'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) product[key] = req.body[key];
  }
  product.updatedAt = new Date().toISOString();

  db.persist();
  res.json(serializeProduct(product));
});

// DELETE /api/admin/products/:id
app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const idx = db.raw.products.findIndex(p => p.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'المنتج غير موجود' });
  db.raw.products.splice(idx, 1);
  db.persist();
  res.json({ success: true });
});

// POST /api/admin/products/:id/discount — set/update a discount on a product
// body: { type: 'percent'|'fixed', value: number, label?, startsAt?, endsAt?, active? }
app.post('/api/admin/products/:id/discount', requireAdmin, (req, res) => {
  const product = db.raw.products.find(p => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  const { type, value, label, startsAt, endsAt, active } = req.body;
  if (!['percent', 'fixed'].includes(type) || value == null) {
    return res.status(400).json({ error: 'نوع الخصم يجب أن يكون percent أو fixed مع قيمة' });
  }

  product.discount = {
    type,
    value: Number(value),
    label: label || (type === 'percent' ? `خصم ${value}%` : `خصم ${value} جنيه`),
    startsAt: startsAt || null,
    endsAt: endsAt || null,
    active: active !== false
  };
  product.updatedAt = new Date().toISOString();

  db.persist();
  res.json(serializeProduct(product));
});

// DELETE /api/admin/products/:id/discount — remove discount
app.delete('/api/admin/products/:id/discount', requireAdmin, (req, res) => {
  const product = db.raw.products.find(p => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });
  product.discount = null;
  db.persist();
  res.json(serializeProduct(product));
});

// ───────────────────────── COUPON DISCOUNTS (admin) ─────────────────────────

// GET /api/admin/discounts
app.get('/api/admin/discounts', requireAdmin, (req, res) => {
  res.json(db.raw.discounts);
});

// POST /api/admin/discounts — create a coupon code
// body: { code, type:'percent'|'fixed', value, appliesTo?: number[], minOrderValue?, startsAt?, endsAt?, active? }
app.post('/api/admin/discounts', requireAdmin, (req, res) => {
  const { code, type, value, appliesTo, minOrderValue, startsAt, endsAt, active } = req.body;
  if (!code || !['percent', 'fixed'].includes(type) || value == null) {
    return res.status(400).json({ error: 'الكود والنوع والقيمة مطلوبين' });
  }
  if (db.raw.discounts.some(d => d.code.toUpperCase() === String(code).toUpperCase())) {
    return res.status(409).json({ error: 'هذا الكود مستخدم بالفعل' });
  }

  const discount = {
    id: db.nextId('discount'),
    code: String(code).toUpperCase(),
    type,
    value: Number(value),
    appliesTo: Array.isArray(appliesTo) ? appliesTo : null,
    minOrderValue: minOrderValue != null ? Number(minOrderValue) : null,
    startsAt: startsAt || null,
    endsAt: endsAt || null,
    active: active !== false,
    createdAt: new Date().toISOString()
  };

  db.raw.discounts.push(discount);
  db.persist();
  res.status(201).json(discount);
});

// PUT /api/admin/discounts/:id
app.put('/api/admin/discounts/:id', requireAdmin, (req, res) => {
  const d = db.raw.discounts.find(d => d.id === Number(req.params.id));
  if (!d) return res.status(404).json({ error: 'الكوبون غير موجود' });
  const allowed = ['type', 'value', 'appliesTo', 'minOrderValue', 'startsAt', 'endsAt', 'active'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) d[key] = req.body[key];
  }
  db.persist();
  res.json(d);
});

// DELETE /api/admin/discounts/:id
app.delete('/api/admin/discounts/:id', requireAdmin, (req, res) => {
  const idx = db.raw.discounts.findIndex(d => d.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'الكوبون غير موجود' });
  db.raw.discounts.splice(idx, 1);
  db.persist();
  res.json({ success: true });
});

// ───────────────────────── CART PRICING / COUPON CHECK (public) ─────────────────────────

// POST /api/cart/price — given items [{productId, qty}] and optional couponCode,
// returns priced breakdown without creating an order. Used live in the cart drawer.
app.post('/api/cart/price', (req, res) => {
  const { items = [], couponCode } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'السلة فارغة' });
  }

  const lineItems = [];
  for (const item of items) {
    const product = db.raw.products.find(p => p.id === Number(item.productId));
    if (!product) continue;
    if (product.available === false) continue;
    const priced = computeProductPrice(product);
    lineItems.push({
      productId: product.id,
      name: product.name,
      image: product.image,
      qty: Math.max(1, Number(item.qty) || 1),
      unitPrice: priced.finalPrice,
      originalUnitPrice: priced.originalPrice,
      lineTotal: 0
    });
  }
  lineItems.forEach(li => { li.lineTotal = li.qty * li.unitPrice; });

  const subtotal = lineItems.reduce((s, li) => s + li.lineTotal, 0);

  let couponResult = null;
  if (couponCode) {
    const coupon = findCoupon(db.raw.discounts, couponCode);
    couponResult = applyCoupon(
      coupon,
      lineItems.map(li => ({ productId: li.productId, qty: li.qty, unitPrice: li.unitPrice }))
    );
  }

  const total = couponResult && couponResult.valid ? couponResult.total : subtotal;

  res.json({
    items: lineItems,
    subtotal: Math.round(subtotal * 100) / 100,
    coupon: couponResult,
    total: Math.round(total * 100) / 100
  });
});

// ───────────────────────── ORDERS (public create, admin manage) ─────────────────────────

// POST /api/orders — place an order (checkout)
// body: { items:[{productId, qty}], couponCode?, customer:{name, phone, address, notes?} }
app.post('/api/orders', (req, res) => {
  const { items, couponCode, customer } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'السلة فارغة' });
  }
  if (!customer || !customer.name || !customer.phone || !customer.address) {
    return res.status(400).json({ error: 'الاسم ورقم الهاتف والعنوان مطلوبين' });
  }

  const lineItems = [];
  for (const item of items) {
    const product = db.raw.products.find(p => p.id === Number(item.productId));
    if (!product) {
      return res.status(400).json({ error: `منتج غير موجود: ${item.productId}` });
    }
    if (product.available === false) {
      return res.status(400).json({ error: `المنتج "${product.name}" غير متاح حالياً` });
    }
    const priced = computeProductPrice(product);
    const qty = Math.max(1, Number(item.qty) || 1);
    lineItems.push({
      productId: product.id,
      name: product.name,
      image: product.image,
      material: product.material,
      qty,
      unitPrice: priced.finalPrice,
      originalUnitPrice: priced.originalPrice,
      lineTotal: Math.round(priced.finalPrice * qty * 100) / 100
    });
  }

  const subtotal = lineItems.reduce((s, li) => s + li.lineTotal, 0);

  let couponResult = null;
  if (couponCode) {
    const coupon = findCoupon(db.raw.discounts, couponCode);
    couponResult = applyCoupon(
      coupon,
      lineItems.map(li => ({ productId: li.productId, qty: li.qty, unitPrice: li.unitPrice }))
    );
    if (!couponResult.valid) {
      return res.status(400).json({ error: couponResult.reason });
    }
  }

  const total = couponResult && couponResult.valid
    ? couponResult.total
    : Math.round(subtotal * 100) / 100;

  const order = {
    id: db.nextId('order'),
    ref: genOrderRef(),
    items: lineItems,
    subtotal: Math.round(subtotal * 100) / 100,
    couponCode: couponResult && couponResult.valid ? couponResult.code : null,
    discountAmount: couponResult && couponResult.valid ? couponResult.discountAmount : 0,
    total,
    customer: {
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      notes: customer.notes || ''
    },
    status: 'pending', // pending -> confirmed -> shipped -> delivered (or cancelled)
    createdAt: new Date().toISOString()
  };

  db.raw.orders.push(order);
  db.persist();

  res.status(201).json(order);
});

// GET /api/orders/:ref — track order by reference (public, customer-facing)
app.get('/api/orders/track/:ref', (req, res) => {
  const order = db.raw.orders.find(o => o.ref === req.params.ref);
  if (!order) return res.status(404).json({ error: 'لم يتم العثور على الطلب' });
  res.json(order);
});

// GET /api/admin/orders — list all orders
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { status } = req.query;
  let list = db.raw.orders;
  if (status) list = list.filter(o => o.status === status);
  res.json([...list].reverse());
});

// PUT /api/admin/orders/:id/status — update order status
app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const order = db.raw.orders.find(o => o.id === Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود' });

  const allowedStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  if (!allowedStatuses.includes(req.body.status)) {
    return res.status(400).json({ error: 'حالة غير صالحة' });
  }
  order.status = req.body.status;
  order.updatedAt = new Date().toISOString();
  db.persist();
  res.json(order);
});

// ───────────────────────── ADMIN: stats ─────────────────────────

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const orders = db.raw.orders;
  const revenue = orders
    .filter(o => o.status !== 'cancelled')
    .reduce((s, o) => s + o.total, 0);

  res.json({
    totalProducts: db.raw.products.length,
    availableProducts: db.raw.products.filter(p => p.available !== false).length,
    totalOrders: orders.length,
    pendingOrders: orders.filter(o => o.status === 'pending').length,
    totalRevenue: Math.round(revenue * 100) / 100,
    activeDiscounts: db.raw.discounts.filter(d => d.active !== false).length
  });
});

// ───────────────────────── catch-all ─────────────────────────

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Riva Home server running → http://localhost:${PORT}`);
  console.log(`Admin panel             → http://localhost:${PORT}/admin.html`);
  console.log(`Admin key (x-admin-key) → ${ADMIN_KEY}`);
});
