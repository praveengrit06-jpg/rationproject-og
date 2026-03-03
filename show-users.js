const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'data.sqlite');
const db = new sqlite3.Database(DB_PATH);

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

(async () => {
  try {
    const users = await all(`SELECT id, username, role, first_name, last_name, email, phone, village, area_assignment, smart_card_id, shop_id FROM users ORDER BY id`);
    console.log('USERS:\n', JSON.stringify(users, null, 2));
  } catch (err) {
    console.error('Error reading users:', err);
  } finally {
    db.close(() => process.exit(0));
  }
})();
