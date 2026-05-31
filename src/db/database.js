const mysql = require('mysql2/promise');

// ── CONNECTION POOL ──────────────────────────────────────────────────────────

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '3306'),
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'al_rawhaan',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone: '+00:00',
});

// ── SCHEMA MIGRATION ─────────────────────────────────────────────────────────

async function initDB() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id         INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name       VARCHAR(120) NOT NULL,
        email      VARCHAR(200) NOT NULL UNIQUE,
        password   VARCHAR(255) NOT NULL,
        role       ENUM('customer','admin') NOT NULL DEFAULT 'customer',
        created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS products (
        id          INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        slug        VARCHAR(80)  NOT NULL UNIQUE,
        name        VARCHAR(120) NOT NULL,
        tagline     VARCHAR(255),
        description TEXT,
        notes       JSON,
        price_pkr   INT          NOT NULL,
        size_ml     INT          NOT NULL DEFAULT 50,
        stock       INT          NOT NULL DEFAULT 100,
        image       VARCHAR(255),
        active      TINYINT(1)   NOT NULL DEFAULT 1,
        created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id         INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id    INT,
        status     ENUM('pending','confirmed','processing','shipped','delivered','cancelled')
                               NOT NULL DEFAULT 'pending',
        total_pkr  INT          NOT NULL,
        name       VARCHAR(120) NOT NULL,
        email      VARCHAR(200) NOT NULL,
        phone      VARCHAR(30),
        address    VARCHAR(400) NOT NULL,
        city       VARCHAR(100) NOT NULL,
        notes      TEXT,
        created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id           INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
        order_id     INT          NOT NULL,
        product_id   INT          NOT NULL,
        product_name VARCHAR(120) NOT NULL,
        price_pkr    INT          NOT NULL,
        quantity     INT          NOT NULL,
        FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // ── SEED PRODUCTS (skip if already exist) ────────────────────────────────
    await conn.query(`
      INSERT IGNORE INTO products (slug, name, tagline, description, notes, price_pkr, size_ml, stock, image)
      VALUES
        ('azure', 'Azure', 'A breath of endless sky',
         'Azure opens with a rush of sea air and bergamot, settling into a heart of iris and white musk.',
         '["Bergamot","Sea Air","Iris","White Musk","Ambergris"]',
         4800, 50, 100, 'azure.png'),
        ('noir', 'Noir', 'The weight of midnight',
         'Noir descends into oud, black amber, and smoky vetiver. An introspective fragrance that lingers like a memory.',
         '["Black Oud","Vetiver","Dark Amber","Leather","Sandalwood"]',
         5200, 50, 100, 'noir.png'),
        ('bloom', 'Bloom', 'Petals in first light',
         'Bloom captures the fleeting tenderness of a rose garden at dawn — jasmine, pink pepper, and warm musk intertwined.',
         '["Jasmine","Rose","Pink Pepper","Peony","Warm Musk"]',
         4500, 50, 100, 'bloom.png')
    `);

    console.log('✓ MySQL connected — tables ready');
  } finally {
    conn.release();
  }
}

module.exports = { pool, initDB };
