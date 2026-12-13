import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  attachUser,
  clearSessionCookie,
  requireAuth,
  requireOwner,
  setSessionCookie,
  toPublicUser,
  verifyCsrfProtection,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  db,
  generateOrderCode,
  hashPassword,
  initDatabase,
  UPLOADS_DIR,
  verifyPassword,
  type DbNotification,
  type DbOrder,
  type DbProduct,
  type DbUser,
} from './server/db.ts';
import { realtimeHub } from './server/realtime.ts';
import {
  SELLER_USERNAMES,
  type AppNotification,
  type Order,
  type OrderStatus,
  type Product,
  type SellerUsername,
} from './src/types.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(attachUser);
app.use('/api', verifyCsrfProtection);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // GIF
  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function mapProduct(row: DbProduct & { creator_username?: string }): Product {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    imageUrl: row.image_url,
    description: row.description,
    createdBy: row.created_by,
    createdByUsername: row.creator_username,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrder(row: DbOrder): Order {
  return {
    id: row.id,
    productId: row.product_id,
    petName: row.pet_name,
    petImage: row.pet_image,
    price: row.price,
    buyerId: row.buyer_id,
    buyerEmail: row.buyer_email,
    buyerAdoptMeUsername: row.buyer_adopt_me_username,
    sellerUsername: row.seller_username || row.recipient_username,
    recipientUsername: row.recipient_username,
    status: row.status,
    claimedById: row.claimed_by_id,
    claimedByUsername: row.claimed_by_username,
    claimedAt: row.claimed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNotification(row: DbNotification): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    orderId: row.order_id,
    isRead: row.is_read === 1,
    createdAt: row.created_at,
  };
}

function isValidImageUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/api/images/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/images/')
  );
}

function createNotification(params: {
  userId: string;
  type: string;
  title: string;
  message: string;
  orderId: string | null;
}): AppNotification {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO notifications (id, user_id, type, title, message, order_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
  ).run(id, params.userId, params.type, params.title, params.message, params.orderId, now);

  return {
    id,
    userId: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    orderId: params.orderId,
    isRead: false,
    createdAt: now,
  };
}

function getAllOwners(): Array<{ id: string; username: string; email: string }> {
  return db
    .prepare("SELECT id, username, email FROM users WHERE role = 'owner'")
    .all() as Array<{ id: string; username: string; email: string }>;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Serve pet images stored in the database
app.get('/api/images/:id', (req, res) => {
  const imageId = req.params.id;
  if (!/^[a-fA-F0-9-]{36}$/.test(imageId)) {
    res.status(400).json({ error: 'Invalid image ID.' });
    return;
  }

  const row = db
    .prepare('SELECT mime_type, data FROM product_images WHERE id = ?')
    .get(imageId) as { mime_type: string; data: Buffer } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(row.data);
});

// Safe legacy uploaded image serving
app.get('/uploads/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(resolved);
});

// Auth routes
app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user ?? null });
});

app.post('/api/auth/register', (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 128) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }

  const existingEmail = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)')
    .get(rawEmail);
  if (existingEmail) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const baseHandle = rawEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'buyer';
  let candidateUsername = baseHandle;
  if (
    candidateUsername.toLowerCase() === 'linux' ||
    candidateUsername.toLowerCase() === 'piz'
  ) {
    candidateUsername = `${candidateUsername}_${crypto.randomInt(100, 999)}`;
  }

  while (
    db
      .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
      .get(candidateUsername)
  ) {
    candidateUsername = `${baseHandle}_${crypto.randomInt(100, 9999)}`;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(rawPassword);

  // Role is strictly hardcoded to 'buyer' on public registration
  db.prepare(
    "INSERT INTO users (id, username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'buyer', ?)"
  ).run(id, candidateUsername, rawEmail, passwordHash, now);

  const user = db
    .prepare('SELECT id, username, email, password_hash, role, created_at FROM users WHERE id = ?')
    .get(id) as DbUser;

  setSessionCookie(req, res, user.id);
  res.status(201).json({ user: toPublicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const rawIdentifier =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier.trim()
      : typeof req.body?.email === 'string'
      ? req.body.email.trim()
      : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawIdentifier || !rawPassword) {
    res.status(400).json({ error: 'Username or email and password are required.' });
    return;
  }

  const user = db
    .prepare(
      'SELECT id, username, email, password_hash, role, created_at FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)'
    )
    .get(rawIdentifier, rawIdentifier) as DbUser | undefined;

  if (!user || !verifyPassword(rawPassword, user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  setSessionCookie(req, res, user.id);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// Upload image directly into the database (Owner only)
app.post('/api/uploads', requireOwner, upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file to upload.' });
    return;
  }

  const detected = detectImageExtension(req.file.buffer);
  if (!detected) {
    res.status(400).json({ error: 'Only valid PNG, JPG, WEBP, or GIF images are supported.' });
    return;
  }

  const imageId = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO product_images (id, mime_type, data, created_at) VALUES (?, ?, ?, ?)'
  ).run(imageId, detected.mime, req.file.buffer, now);

  res.status(201).json({ url: `/api/images/${imageId}` });
});

// Products (always read fresh from database on page load)
app.get('/api/products', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const rows = db
    .prepare(
      `SELECT p.*, u.username as creator_username
       FROM products p
       LEFT JOIN users u ON p.created_by = u.id
       ORDER BY p.created_at DESC`
    )
    .all() as Array<DbProduct & { creator_username?: string }>;

  res.json({ products: rows.map(mapProduct) });
});

app.post('/api/products', requireOwner, (req: AuthenticatedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const priceNum = Number(req.body?.price);
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';

  if (!name || name.length > 80) {
    res.status(400).json({ error: 'Pet name must be between 1 and 80 characters.' });
    return;
  }
  if (!Number.isInteger(priceNum) || priceNum < 0 || priceNum > 100000000) {
    res.status(400).json({ error: 'Price must be a valid whole number in Adopt Me Bucks.' });
    return;
  }
  if (!isValidImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Please upload a valid pet image.' });
    return;
  }
  if (description.length > 500) {
    res.status(400).json({ error: 'Description must be 500 characters or fewer.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO products (id, name, price, image_url, description, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, name, priceNum, imageUrl, description, req.user!.id, now, now);

  const created = db
    .prepare(
      `SELECT p.*, u.username as creator_username
       FROM products p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`
    )
    .get(id) as DbProduct & { creator_username?: string };

  const product = mapProduct(created);
  realtimeHub.broadcastAll({ type: 'product:created', product });
  res.status(201).json({ product });
});

app.put('/api/products/:id', requireOwner, (req: AuthenticatedRequest, res) => {
  const productId = req.params.id;
  const existing = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(productId) as DbProduct | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const priceNum = Number(req.body?.price);
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';

  if (!name || name.length > 80) {
    res.status(400).json({ error: 'Pet name must be between 1 and 80 characters.' });
    return;
  }
  if (!Number.isInteger(priceNum) || priceNum < 0 || priceNum > 100000000) {
    res.status(400).json({ error: 'Price must be a valid whole number in Adopt Me Bucks.' });
    return;
  }
  if (!isValidImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Please provide a valid pet image.' });
    return;
  }
  if (description.length > 500) {
    res.status(400).json({ error: 'Description must be 500 characters or fewer.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE products SET name = ?, price = ?, image_url = ?, description = ?, updated_at = ? WHERE id = ?'
  ).run(name, priceNum, imageUrl, description, now, productId);

  const updatedRow = db
    .prepare(
      `SELECT p.*, u.username as creator_username
       FROM products p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`
    )
    .get(productId) as DbProduct & { creator_username?: string };

  const product = mapProduct(updatedRow);
  realtimeHub.broadcastAll({ type: 'product:updated', product });
  res.json({ product });
});

app.delete('/api/products/:id', requireOwner, (req, res) => {
  const productId = req.params.id;
  const existing = db
    .prepare('SELECT id, image_url FROM products WHERE id = ?')
    .get(productId) as { id: string; image_url: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(productId);

  if (existing.image_url.startsWith('/api/images/')) {
    const imageId = existing.image_url.slice('/api/images/'.length);
    const stillUsedByProducts = db
      .prepare('SELECT 1 FROM products WHERE image_url = ? LIMIT 1')
      .get(existing.image_url);
    const stillUsedByOrders = db
      .prepare('SELECT 1 FROM orders WHERE pet_image = ? LIMIT 1')
      .get(existing.image_url);
    if (!stillUsedByProducts && !stillUsedByOrders) {
      db.prepare('DELETE FROM product_images WHERE id = ?').run(imageId);
    }
  }

  realtimeHub.broadcastAll({ type: 'product:deleted', productId });
  res.json({ ok: true });
});

// Orders
app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const rows =
    user.role === 'owner'
      ? (db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as DbOrder[])
      : (db
          .prepare('SELECT * FROM orders WHERE buyer_id = ? ORDER BY created_at DESC')
          .all(user.id) as DbOrder[]);

  res.json({ orders: rows.map(mapOrder) });
});

app.post('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
  const buyerAdoptMeUsername =
    typeof req.body?.buyerAdoptMeUsername === 'string'
      ? req.body.buyerAdoptMeUsername.trim()
      : '';
  const sellerUsername =
    typeof req.body?.sellerUsername === 'string'
      ? req.body.sellerUsername.trim()
      : '';

  if (!productId) {
    res.status(400).json({ error: 'Product ID is required.' });
    return;
  }
  if (!buyerAdoptMeUsername || buyerAdoptMeUsername.length > 60) {
    res.status(400).json({ error: 'Please enter your Adopt Me username.' });
    return;
  }
  if (!SELLER_USERNAMES.includes(sellerUsername as SellerUsername)) {
    res.status(400).json({
      error: 'Please select a valid seller username (Petsgomarkett or Adoptthepetsgo).',
    });
    return;
  }

  const product = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(productId) as DbProduct | undefined;

  if (!product) {
    res.status(404).json({ error: 'This pet listing is no longer available.' });
    return;
  }

  let orderId = generateOrderCode();
  while (db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId)) {
    orderId = generateOrderCode();
  }

  const now = new Date().toISOString();

  const createTx = db.transaction(() => {
    db.prepare(
      `INSERT INTO orders (
        id, product_id, pet_name, pet_image, price,
        buyer_id, buyer_email, buyer_adopt_me_username, seller_username, recipient_username,
        status, claimed_by_id, claimed_by_username, claimed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', NULL, NULL, NULL, ?, ?)`
    ).run(
      orderId,
      product.id,
      product.name,
      product.image_url,
      product.price,
      user.id,
      user.email,
      buyerAdoptMeUsername,
      sellerUsername,
      sellerUsername,
      now,
      now
    );

    const owners = getAllOwners();
    const ownerNotifications: AppNotification[] = [];

    for (const owner of owners) {
      const notif = createNotification({
        userId: owner.id,
        type: 'order_placed',
        title: `New Order ${orderId}`,
        message: `${buyerAdoptMeUsername} (${user.email}) ordered ${product.name} for ${product.price.toLocaleString()} Bucks. Seller username: ${sellerUsername}.`,
        orderId,
      });
      ownerNotifications.push(notif);
    }

    return ownerNotifications;
  });

  const ownerNotifications = createTx();

  const createdOrderRow = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(orderId) as DbOrder;
  const order = mapOrder(createdOrderRow);

  realtimeHub.sendToOwners({ type: 'order:created', order });
  realtimeHub.sendToUser(user.id, { type: 'order:created', order });

  for (const notif of ownerNotifications) {
    realtimeHub.sendToUser(notif.userId, { type: 'notification:new', notification: notif });
  }

  res.status(201).json({ order });
});

app.post('/api/orders/:id/claim', requireOwner, (req: AuthenticatedRequest, res) => {
  const owner = req.user!;
  const orderId = req.params.id;

  const existing = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(orderId) as DbOrder | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (existing.status === 'Cancelled' || existing.status === 'Completed') {
    res.status(400).json({
      error: `Cannot claim an order that is already ${existing.status}.`,
    });
    return;
  }

  if (existing.status === 'Claimed') {
    res.status(409).json({
      error: `This order has already been claimed by ${existing.claimed_by_username || 'an owner'}.`,
    });
    return;
  }

  const now = new Date().toISOString();

  const claimTx = db.transaction(() => {
    db.prepare(
      `UPDATE orders
       SET status = 'Claimed', claimed_by_id = ?, claimed_by_username = ?, claimed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(owner.id, owner.username, now, now, orderId);

    const orderSeller = existing.seller_username || existing.recipient_username;

    return createNotification({
      userId: existing.buyer_id,
      type: 'order_claimed',
      title: `Order ${orderId} Claimed`,
      message: `${owner.username} claimed your order for ${existing.pet_name} (${existing.price.toLocaleString()} Bucks). Seller username: ${orderSeller}.`,
      orderId,
    });
  });

  const buyerNotif = claimTx();
  const updatedRow = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(orderId) as DbOrder;
  const order = mapOrder(updatedRow);

  realtimeHub.sendToOwners({ type: 'order:updated', order });
  realtimeHub.sendToUser(order.buyerId, { type: 'order:updated', order });
  realtimeHub.sendToUser(order.buyerId, {
    type: 'notification:new',
    notification: buyerNotif,
  });

  res.json({ order });
});

app.patch('/api/orders/:id/status', requireOwner, (req: AuthenticatedRequest, res) => {
  const owner = req.user!;
  const orderId = req.params.id;
  const nextStatus = req.body?.status as OrderStatus;

  const allowedStatuses: OrderStatus[] = [
    'Pending',
    'Claimed',
    'Completed',
    'Cancelled',
  ];
  if (!allowedStatuses.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(orderId) as DbOrder | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (existing.status === nextStatus) {
    res.json({ order: mapOrder(existing) });
    return;
  }

  const now = new Date().toISOString();

  const statusTx = db.transaction(() => {
    let claimedById = existing.claimed_by_id;
    let claimedByUsername = existing.claimed_by_username;
    let claimedAt = existing.claimed_at;

    if (nextStatus === 'Claimed' && !claimedById) {
      claimedById = owner.id;
      claimedByUsername = owner.username;
      claimedAt = now;
    } else if (nextStatus === 'Pending') {
      claimedById = null;
      claimedByUsername = null;
      claimedAt = null;
    }

    db.prepare(
      `UPDATE orders
       SET status = ?, claimed_by_id = ?, claimed_by_username = ?, claimed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextStatus, claimedById, claimedByUsername, claimedAt, now, orderId);

    const notificationsToSend: AppNotification[] = [];

    const orderSeller = existing.seller_username || existing.recipient_username;

    const buyerNotif = createNotification({
      userId: existing.buyer_id,
      type:
        nextStatus === 'Completed'
          ? 'order_completed'
          : nextStatus === 'Cancelled'
          ? 'order_cancelled'
          : nextStatus === 'Claimed'
          ? 'order_claimed'
          : 'order_status_changed',
      title: `Order ${orderId} ${nextStatus}`,
      message:
        nextStatus === 'Completed'
          ? `Your order for ${existing.pet_name} (Seller: ${orderSeller}) has been completed by ${owner.username}.`
          : nextStatus === 'Cancelled'
          ? `Your order for ${existing.pet_name} (${existing.price.toLocaleString()} Bucks · Seller: ${orderSeller}) was cancelled by ${owner.username}.`
          : nextStatus === 'Claimed'
          ? `${owner.username} claimed your order for ${existing.pet_name} (Seller: ${orderSeller}).`
          : `Your order for ${existing.pet_name} (Seller: ${orderSeller}) status changed to ${nextStatus}.`,
      orderId,
    });
    notificationsToSend.push(buyerNotif);

    if (nextStatus === 'Cancelled') {
      const owners = getAllOwners();
      for (const o of owners) {
        const ownerNotif = createNotification({
          userId: o.id,
          type: 'order_cancelled',
          title: `Order ${orderId} Cancelled`,
          message: `${owner.username} marked order ${orderId} (${existing.pet_name} · ${existing.price.toLocaleString()} Bucks · Buyer: ${existing.buyer_adopt_me_username} · Seller: ${orderSeller}) as Cancelled.`,
          orderId,
        });
        notificationsToSend.push(ownerNotif);
      }
    }

    return notificationsToSend;
  });

  const sentNotifications = statusTx();
  const updatedRow = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(orderId) as DbOrder;
  const order = mapOrder(updatedRow);

  realtimeHub.sendToOwners({ type: 'order:updated', order });
  realtimeHub.sendToUser(order.buyerId, { type: 'order:updated', order });

  for (const notif of sentNotifications) {
    realtimeHub.sendToUser(notif.userId, {
      type: 'notification:new',
      notification: notif,
    });
  }

  res.json({ order });
});

// Notifications
app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const rows = db
    .prepare(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
    )
    .all(user.id) as DbNotification[];

  const notifications = rows.map(mapNotification);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  res.json({ notifications, unreadCount });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const notifId = req.params.id;

  const result = db
    .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(notifId, user.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }

  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(
    user.id
  );
  res.json({ ok: true });
});

// Error handler (including multer file size error)
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  }
);

async function startServer() {
  const server = http.createServer(app);
  realtimeHub.attach(server);

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Petsgo server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Petsgo server:', err);
  process.exit(1);
});
