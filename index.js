const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files from project root
app.use(express.static(path.join(__dirname)));

// Basic health
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Simple auth: register & login
app.post('/api/auth/register', async (req, res) => {
  try {
    const user = await db.createUser(req.body);
    res.status(201).json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await db.authenticateUser(username, password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Role-check middleware - simple, uses x-user-id header
async function requireRole(role) {
  return async (req, res, next) => {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Missing user id header (x-user-id)' });
    const user = await db.getUserById(userId);
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    if (Array.isArray(role) ? !role.includes(user.role) : user.role !== role) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    req.currentUser = user;
    next();
  };
}

// List shops
app.get('/api/shops', async (req, res) => {
  try {
    const shops = await db.getShops();
    res.json(shops);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get users (admin)
app.get('/api/admin/users', async (req, res) => {
  try {
    const users = await db.getAllUsers();
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get one shop
app.get('/api/shops/:id', async (req, res) => {
  try {
    const shop = await db.getShop(req.params.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    res.json(shop);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create token (citizen books a slot)
app.post('/api/tokens', async (req, res) => {
  try {
    // expect body: citizen_id, shop_id, item_details, quantity, requested_date, requested_time
    const token = await db.createToken(req.body);
    res.status(201).json(token);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create token' });
  }
});

// Get tokens for a shop
// Get tokens for a shop (shopkeeper/admin)
app.get('/api/tokens/shop/:shopId', async (req, res) => {
  try {
    const tokens = await db.getTokensForShop(req.params.shopId);
    res.json(tokens);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get tokens for citizen
app.get('/api/tokens/citizen/:citizenId', async (req, res) => {
  try {
    const tokens = await db.getTokensForCitizen(req.params.citizenId);
    res.json(tokens);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve token
// Approve token (shopkeeper)
app.post('/api/tokens/:id/approve', async (req, res) => {
  try {
    // expect body.approver_id or header x-user-id
    const approverId = req.body.approver_id || req.headers['x-user-id'];
    if (!approverId) return res.status(400).json({ error: 'Missing approver id' });
    const updated = await db.approveToken(req.params.id, approverId);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to approve token' });
  }
});

// Update shop inventory (shopkeeper)
app.post('/api/shops/:id/inventory', async (req, res) => {
  try {
    const inventory = req.body.inventory;
    if (!inventory) return res.status(400).json({ error: 'Missing inventory in body' });
    const updated = await db.updateInventory(req.params.id, inventory);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update inventory' });
  }
});

// Admin: get all notifications / token events
// Admin: get all notifications / token events
app.get('/api/admin/notifications', async (req, res) => {
  try {
    const list = await db.getAllTokenEvents();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get notifications for user
app.get('/api/notifications/user/:userId', async (req, res) => {
  try {
    const list = await db.getNotificationsForUser(req.params.userId);
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Fallback - serve a frontend file when route not matched
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  // prefer index.html if present, otherwise fall back to login.html
  const indexPath = path.join(__dirname, 'index.html');
  const fallback = path.join(__dirname, 'login.html');
  if (fs.existsSync(indexPath)) return res.sendFile(indexPath);
  if (fs.existsSync(fallback)) return res.sendFile(fallback);
  // no frontend file found
  res.status(404).send('Not Found');
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
