# Ration Project (backend)

This adds a simple Express backend with an SQLite database for the Ration Shop project.

Quick start

1. Install dependencies:

```bash
npm install
```

2. Run the server:

```bash
npm start
```

The server runs on http://localhost:5000 by default. Frontend files in the project root are served statically.

Available API (basic)

- `GET /api/health` - health check
- `GET /api/shops` - list shops
- `GET /api/shops/:id` - get shop details
- `POST /api/tokens` - create a citizen token (body: shop_id, citizen_name, phone, email, smart_card, requested_date, requested_time)
- `GET /api/tokens/shop/:shopId` - get tokens for a shop
- `POST /api/tokens/:id/approve` - approve a token (body: approver)
- `POST /api/shops/:id/inventory` - update inventory (body: inventory array)
- `GET /api/admin/notifications` - admin view of token events

Notes

- The DB file is created at `data.sqlite` in the project root.
- The backend is intentionally simple to be integrated with the existing frontend. You can replace the storage layer later with another DB.
