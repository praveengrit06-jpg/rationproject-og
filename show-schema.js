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
    const objects = await all("SELECT name, type, sql FROM sqlite_master WHERE type IN ('table','view','index') AND name NOT LIKE 'sqlite_%' ORDER BY type, name;");
    for (const obj of objects) {
      console.log(`\n=== ${obj.type.toUpperCase()}: ${obj.name} ===`);
      if (obj.sql) console.log(obj.sql.trim());

      if (obj.type === 'table') {
        const cols = await all(`PRAGMA table_info(${obj.name})`);
        console.log('\nColumns:');
        cols.forEach(c => {
          console.log(` - ${c.name}: ${c.type}${c.notnull ? ' NOT NULL' : ''}${c.pk ? ' PRIMARY KEY' : ''}${c.dflt_value !== null ? ' DEFAULT=' + c.dflt_value : ''}`);
        });
      }
    }

    if (objects.length === 0) console.log('No tables, views, or indexes found.');
  } catch (err) {
    console.error('Error reading schema:', err);
  } finally {
    db.close(() => process.exit(0));
  }
})();
