require('dotenv').config();

const express        = require('express');
const cors           = require('cors');
const { initDB }     = require('./db/database');
const authRoutes     = require('./routes/auth');
const productRoutes  = require('./routes/products');
const orderRoutes    = require('./routes/orders');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET','POST','PATCH','DELETE'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────────────────────
app.get('/', (_, res) => res.json({ name: 'Al-Rawhaan API', version: '1.0.0', db: 'MySQL' }));
app.use('/api/auth',     authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders',   orderRoutes);

// ── 404 / Error ──────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });

// ── Boot ─────────────────────────────────────────────────────────────────────
async function start() {
  try {
    await initDB();   // connect + run migrations + seed
    app.listen(PORT, () => {
      console.log(`\n🌸  Al-Rawhaan API  →  http://localhost:${PORT}`);
      console.log(`    Database: MySQL  (${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'al_rawhaan'})\n`);
    });
  } catch (err) {
    console.error('\n❌  Could not connect to MySQL:', err.message);
    console.error('    Check DB_HOST, DB_USER, DB_PASSWORD and DB_NAME in your .env file\n');
    process.exit(1);
  }
}

start();
