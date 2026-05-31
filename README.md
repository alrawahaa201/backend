# Al-Rawhaan — Backend API

REST API for the Al-Rawhaan perfume e-commerce site.  
**Stack:** Node.js · Express · MySQL · JWT Auth

---

## Quick Start

### 1. Create the MySQL database

Open MySQL and run:
```sql
CREATE DATABASE al_rawhaan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Install & configure

```bash
npm install

cp .env.example .env
```

Edit `.env` with your MySQL credentials:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=al_rawhaan
JWT_SECRET=some_long_random_string
```

### 3. Run

```bash
npm run dev     # development (auto-restarts)
npm start       # production
```

On first run the server automatically:
- Creates all tables (users, products, orders, order_items)
- Seeds the 3 products: Azure, Noir, Bloom

---

## API Reference

### Auth

| Method | Endpoint             | Auth   | Description            |
|--------|----------------------|--------|------------------------|
| POST   | `/api/auth/register` | —      | Create account         |
| POST   | `/api/auth/login`    | —      | Login, receive JWT     |
| GET    | `/api/auth/me`       | Bearer | Get own profile        |
| PATCH  | `/api/auth/me`       | Bearer | Update name/password   |

### Products

| Method | Endpoint                | Auth  | Description         |
|--------|-------------------------|-------|---------------------|
| GET    | `/api/products`         | —     | List all products   |
| GET    | `/api/products/:slug`   | —     | Single product      |
| POST   | `/api/products`         | Admin | Create product      |
| PATCH  | `/api/products/:slug`   | Admin | Update product      |
| DELETE | `/api/products/:slug`   | Admin | Deactivate product  |

### Orders

| Method | Endpoint                    | Auth     | Description              |
|--------|-----------------------------|----------|--------------------------|
| POST   | `/api/orders`               | Optional | Place order (guest OK)   |
| GET    | `/api/orders`               | Bearer   | My orders (admin: all)   |
| GET    | `/api/orders/:id`           | Bearer   | Order detail             |
| PATCH  | `/api/orders/:id/status`    | Admin    | Update order status      |

---

## Making an Admin Account

Register normally, then promote in MySQL:
```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```
