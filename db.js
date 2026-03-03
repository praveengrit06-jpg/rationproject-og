const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'data.sqlite');
const db = new sqlite3.Database(DB_PATH);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

async function init() {
  // Create shops table
  await run(`CREATE TABLE IF NOT EXISTS shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    owner TEXT,
    email TEXT,
    phone TEXT,
    location TEXT,
    open_time TEXT,
    close_time TEXT,
    inventory TEXT
  )`);

  // Create users table (citizens, shopkeepers, admins)
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT,
    first_name TEXT,
    last_name TEXT,
    email TEXT,
    phone TEXT,
    village TEXT,
    area_assignment TEXT,
    smart_card_id TEXT,
    shop_id INTEGER
  )`);

  // Create tokens table (citizen requests)
  await run(`CREATE TABLE IF NOT EXISTS tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_code TEXT,
    citizen_id INTEGER,
    shop_id INTEGER,
    item_details TEXT,
    quantity INTEGER,
    requested_date TEXT,
    requested_time TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TEXT,
    approved_at TEXT,
    approved_by INTEGER
  )`);

  // Notifications / approval logs
  await run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    token_id INTEGER,
    type TEXT,
    message TEXT,
    timestamp TEXT
  )`);

  // Seed a sample shop and admin user if none exists
  const countRow = await get('SELECT COUNT(*) as c FROM shops');
  if (countRow && countRow.c === 0) {
    const sampleInventory = JSON.stringify([
      { name: 'Rice', unit: '5kg', quantity: 100, price: 100 },
      { name: 'Wheat', unit: '5kg', quantity: 80, price: 90 },
      { name: 'Sugar', unit: '1kg', quantity: 50, price: 50 },
      { name: 'Oil', unit: '1L', quantity: 60, price: 150 }
    ]);

    await run(`INSERT INTO shops (name, owner, email, phone, location, open_time, close_time, inventory)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, ['Central Ration Shop', 'Suresh Kumar', 'shop@example.com', '9876543210', 'Main Street', '08:00', '17:00', sampleInventory]);
  }

  // Seed a default admin if none exists
  const userCount = await get('SELECT COUNT(*) as c FROM users');
  if (userCount && userCount.c === 0) {
    // DO NOT use plain passwords in production. This is for demo only.
    await run(`INSERT INTO users (username, password, role, first_name, last_name, email, phone) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['admin', 'adminpass', 'admin', 'System', 'Administrator', 'admin@example.com', '9000000000']);
  }
}

// Exposed DB methods
async function getShops() {
  const rows = await all('SELECT * FROM shops');
  return rows.map(r => ({ ...r, inventory: JSON.parse(r.inventory || '[]') }));
}

async function getShop(id) {
  const row = await get('SELECT * FROM shops WHERE id = ?', [id]);
  if (!row) return null;
  row.inventory = JSON.parse(row.inventory || '[]');
  return row;
}

async function createToken(payload = {}) {
  const tokenCode = `TKN-${Date.now().toString().slice(-8)}`;
  const now = new Date().toISOString();
  const itemDetails = JSON.stringify(payload.item_details || {});
  const params = [tokenCode, payload.citizen_id, payload.shop_id, itemDetails, payload.quantity || 1, payload.requested_date || now, payload.requested_time || '', 'Pending', now, null, null];
  const res = await run(`INSERT INTO tokens (token_code, citizen_id, shop_id, item_details, quantity, requested_date, requested_time, status, created_at, approved_at, approved_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, params);
  const id = res.lastID;
  return await get('SELECT * FROM tokens WHERE id = ?', [id]);
}

async function getTokensForShop(shopId) {
  const rows = await all('SELECT * FROM tokens WHERE shop_id = ? ORDER BY created_at DESC', [shopId]);
  return rows;
}

async function approveToken(id, approver) {
  const now = new Date().toISOString();
  await run('UPDATE tokens SET status = ?, approved_at = ?, approved_by = ? WHERE id = ?', ['Approved', now, approver, id]);
  // create notification for citizen
  const token = await get('SELECT * FROM tokens WHERE id = ?', [id]);
  if (token && token.citizen_id) {
    const msg = `Your token ${token.token_code} has been APPROVED. Collection: ${token.requested_date} ${token.requested_time}`;
    await run('INSERT INTO notifications (user_id, token_id, type, message, timestamp) VALUES (?, ?, ?, ?, ?)', [token.citizen_id, id, 'APPROVED', msg, now]);
  }
  return await get('SELECT * FROM tokens WHERE id = ?', [id]);
}

async function updateInventory(shopId, inventory) {
  const inventoryStr = JSON.stringify(inventory);
  await run('UPDATE shops SET inventory = ? WHERE id = ?', [inventoryStr, shopId]);
  return await getShop(shopId);
}

async function getAllTokenEvents() {
  const rows = await all('SELECT * FROM tokens ORDER BY created_at DESC');
  return rows;
}

// Users
async function createUser(data) {
  const params = [data.username, data.password, data.role, data.firstName || data.first_name || '', data.lastName || data.last_name || '', data.email || '', data.phone || '', data.village || '', data.areaAssignment || '', data.smartCardId || '', data.shopId || null];
  const res = await run('INSERT INTO users (username, password, role, first_name, last_name, email, phone, village, area_assignment, smart_card_id, shop_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', params);
  return await get('SELECT id, username, role, first_name, last_name, email, phone, village, area_assignment, smart_card_id, shop_id FROM users WHERE id = ?', [res.lastID]);
}

async function getUserByUsername(username) {
  return await get('SELECT * FROM users WHERE username = ?', [username]);
}

async function getUserById(id) {
  return await get('SELECT id, username, role, first_name, last_name, email, phone, village, area_assignment, smart_card_id, shop_id FROM users WHERE id = ?', [id]);
}

async function authenticateUser(username, password) {
  const row = await get('SELECT * FROM users WHERE username = ? AND password = ?', [username, password]);
  if (!row) return null;
  // return user without password
  delete row.password;
  return row;
}

async function getTokensForCitizen(citizenId) {
  return await all('SELECT * FROM tokens WHERE citizen_id = ? ORDER BY created_at DESC', [citizenId]);
}

async function getNotificationsForUser(userId) {
  return await all('SELECT * FROM notifications WHERE user_id = ? ORDER BY timestamp DESC', [userId]);
}

async function getAllUsers() {
  return await all('SELECT id, username, role, first_name, last_name, email, phone, shop_id FROM users');
}

// initialize DB on require
init().catch(err => console.error('DB init error', err));

module.exports = {
  getShops,
  getShop,
  createToken,
  getTokensForShop,
  approveToken,
  updateInventory,
  getAllTokenEvents,
  // user related
  createUser,
  getUserByUsername,
  getUserById,
  authenticateUser,
  getTokensForCitizen,
  getNotificationsForUser,
  getAllUsers,
};
