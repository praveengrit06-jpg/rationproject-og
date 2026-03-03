const db = require('./db');

(async () => {
  try {
    const shops = await db.getShops();
    console.log('SHOPS:\n', JSON.stringify(shops, null, 2));

    const tokens = await db.getAllTokenEvents();
    console.log('\nTOKENS:\n', JSON.stringify(tokens, null, 2));
  } catch (err) {
    console.error('Error reading DB:', err);
  } finally {
    process.exit(0);
  }
})();
