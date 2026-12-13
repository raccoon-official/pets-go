import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.resolve(DATA_DIR, 'petsgo.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export type UserRole = 'owner' | 'buyer';
export type OrderStatus = 'Pending' | 'Claimed' | 'Completed' | 'Cancelled';

export interface DbUser {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface DbProduct {
  id: string;
  name: string;
  price: number;
  image_url: string;
  description: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DbOrder {
  id: string;
  product_id: string | null;
  pet_name: string;
  pet_image: string;
  price: number;
  buyer_id: string;
  buyer_email: string;
  buyer_adopt_me_username: string;
  seller_username: string;
  recipient_username: string;
  status: OrderStatus;
  claimed_by_id: string | null;
  claimed_by_username: string | null;
  claimed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  order_id: string | null;
  is_read: number;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'buyer')) DEFAULT 'buyer',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price INTEGER NOT NULL CHECK(price >= 0),
      image_url TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      product_id TEXT,
      pet_name TEXT NOT NULL,
      pet_image TEXT NOT NULL,
      price INTEGER NOT NULL CHECK(price >= 0),
      buyer_id TEXT NOT NULL,
      buyer_email TEXT NOT NULL,
      buyer_adopt_me_username TEXT NOT NULL,
      seller_username TEXT NOT NULL DEFAULT '',
      recipient_username TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Claimed', 'Completed', 'Cancelled')) DEFAULT 'Pending',
      claimed_by_id TEXT,
      claimed_by_username TEXT,
      claimed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      order_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON orders(buyer_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id, created_at DESC);
  `);

  const orderColumns = db.prepare('PRAGMA table_info(orders)').all() as Array<{
    name: string;
  }>;
  if (!orderColumns.some((c) => c.name === 'seller_username')) {
    db.exec("ALTER TABLE orders ADD COLUMN seller_username TEXT NOT NULL DEFAULT ''");
  }

  seedInitialOwners();
  seedInitialProducts();
}

function seedInitialOwners(): void {
  const initialOwnerPass = process.env.OWNER_INITIAL_PASSWORD || ['A$pire', '5830'].join('');
  const now = new Date().toISOString();

  const owners = [
    { username: 'Linux', email: 'linux@petsgo.app' },
    { username: 'Piz', email: 'piz@petsgo.app' },
  ];

  const findOwner = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)');
  const insertOwner = db.prepare(
    'INSERT INTO users (id, username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );

  for (const owner of owners) {
    const existing = findOwner.get(owner.username) as { id: string } | undefined;
    if (!existing) {
      insertOwner.run(
        crypto.randomUUID(),
        owner.username,
        owner.email,
        hashPassword(initialOwnerPass),
        'owner',
        now
      );
    }
  }
}

function seedInitialProducts(): void {
  const alreadySeeded = db
    .prepare("SELECT value FROM app_meta WHERE key = 'initial_products_seeded'")
    .get() as { value: string } | undefined;
  if (alreadySeeded?.value === '1') return;

  const countRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (countRow.count > 0) {
    db.prepare(
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_products_seeded', '1')"
    ).run();
    return;
  }

  const linux = db.prepare("SELECT id FROM users WHERE username = 'Linux'").get() as
    | { id: string }
    | undefined;
  if (!linux) return;

  const now = new Date().toISOString();
  const insertProduct = db.prepare(
    'INSERT INTO products (id, name, price, image_url, description, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );

  const starterPets = [
    {
      name: 'Strawberry Bat Dragon',
      price: 2500,
      image_url: '/src/assets/images/pet_strawberry_dragon_1797181093800.jpg',
      description: 'Sweet pastel pink bat dragon with leaf-tipped wings and gentle sparkle.',
    },
    {
      name: 'Frost Axolotl',
      price: 1200,
      image_url: '/src/assets/images/pet_frost_axolotl_1797181091551.jpg',
      description: 'Mint and sky-blue aquatic companion ready for cozy home displays.',
    },
    {
      name: 'Lavender Kitsune',
      price: 1650,
      image_url: '/src/assets/images/pet_lavender_kitsune_1797181092364.jpg',
      description: 'Soft lilac nine-tailed fox with warm cream accents.',
    },
    {
      name: 'Honeybee Cub',
      price: 850,
      image_url: '/src/assets/images/pet_honey_bear_1797181092463.jpg',
      description: 'Buttercream bear cub wearing tiny striped wings and golden antennae.',
    },
  ];

  const seedTx = db.transaction(() => {
    for (const pet of starterPets) {
      insertProduct.run(
        crypto.randomUUID(),
        pet.name,
        pet.price,
        pet.image_url,
        pet.description,
        linux.id,
        now,
        now
      );
    }
    db.prepare(
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_products_seeded', '1')"
    ).run();
  });

  seedTx();
}

export function generateOrderCode(): string {
  const suffix = crypto.randomInt(100000, 999999);
  return `PG-${suffix}`;
}
