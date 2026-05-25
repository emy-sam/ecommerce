const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('public'));

// ── MongoDB Connection ──────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB');
    seedDatabase();
  })
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ── Schemas & Models ────────────────────────────────────────────────────────
const productSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  description: { type: String },
  price:       { type: Number, required: true },
  image:       { type: String },
  category:    { type: String },
  stock:       { type: Number, default: 10 },
  createdAt:   { type: Date, default: Date.now }
});

const orderSchema = new mongoose.Schema({
  items: [{
    product:  { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name:     String,
    price:    Number,
    quantity: Number
  }],
  total:     { type: Number, required: true },
  customer:  { name: String, email: String, address: String },
  status:    { type: String, default: 'pending', enum: ['pending', 'confirmed', 'shipped', 'delivered'] },
  createdAt: { type: Date, default: Date.now }
});

const Product = mongoose.model('Product', productSchema);
const Order   = mongoose.model('Order', orderSchema);

// ── Seed Data ───────────────────────────────────────────────────────────────
async function seedDatabase() {
  const count = await Product.countDocuments();
  if (count > 0) return;

  const products = [
    { name: 'Casque Audio Pro',     description: 'Casque sans fil haute fidélité avec réduction de bruit active.',   price: 149.99, category: 'Électronique', stock: 15, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80' },
    { name: 'Montre Connectée',     description: 'Smartwatch avec suivi santé, GPS intégré et autonomie 7 jours.',   price: 229.99, category: 'Électronique', stock: 8,  image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80' },
    { name: 'Sac à Dos Premium',    description: 'Sac à dos 30L imperméable, ergonomique, pour laptop 15".',          price: 79.99,  category: 'Mode',        stock: 20, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&q=80' },
    { name: 'Lampe de Bureau LED',  description: 'Lampe architecturale avec 5 niveaux de luminosité et port USB-C.', price: 59.99,  category: 'Maison',      stock: 25, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&q=80' },
    { name: 'Sneakers Urban',       description: 'Baskets tendance semelle ergonomique, disponibles en 3 coloris.',   price: 119.99, category: 'Mode',        stock: 12, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80' },
    { name: 'Carnet Moleskine',     description: 'Carnet premium A5 pages ivoire, couverture rigide noire.',          price: 24.99,  category: 'Papeterie',   stock: 50, image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&q=80' },
    { name: 'Plante Succulente',    description: 'Trio de plantes grasses en pot céramique scandinave.',              price: 34.99,  category: 'Maison',      stock: 18, image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&q=80' },
    { name: 'Thermos Inox 500ml',   description: 'Gourde isotherme 24h froid / 12h chaud, couvercle tasse inclus.',  price: 39.99,  category: 'Sport',       stock: 30, image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&q=80' },
  ];

  await Product.insertMany(products);
  console.log('🌱 Database seeded with', products.length, 'products');
}

// ── API Routes ───────────────────────────────────────────────────────────────

// GET all products (with optional category filter)
app.get('/api/products', async (req, res) => {
  try {
    const filter = req.query.category ? { category: req.query.category } : {};
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single product
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Produit non trouvé' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create product
app.post('/api/products', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE product
app.delete('/api/products/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: 'Produit supprimé' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create order
app.post('/api/orders', async (req, res) => {
  try {
    const order = new Order(req.body);
    await order.save();

    // Decrement stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity } });
    }

    res.status(201).json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET all orders
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET categories list
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
