# PIYO Kitchen, Live Rider GPS & Automatic SMS API (Cloudflare Workers + D1)

Free-tier serverless backend that connects the PIYO Grill & Restaurant website to the live `/kitchen/` tablet dashboard, `/rider/` delivery GPS app, and **automatic Philippine customer SMS notifications via Semaphore**.

## 5-Minute Deployment Steps

1. **Install dependencies & sign in to Cloudflare:**
   ```bash
   cd kitchen-api
   npm install
   npx wrangler login
   ```

2. **Create the free Cloudflare D1 database:**
   ```bash
   npx wrangler d1 create piyo-kitchen-orders
   ```
   Copy the returned `database_id` into `kitchen-api/wrangler.jsonc`, then initialize tables:
   ```bash
   npm run db:init:remote
   ```

3. **Set your Staff PIN & Automatic Customer SMS (Semaphore PH):**
   ```bash
   npx wrangler secret put KITCHEN_PIN

   # Automatic Customer SMS (Semaphore — https://semaphore.co, ~₱0.50/SMS, Globe/Smart/DITO):
   npx wrangler secret put SEMAPHORE_API_KEY
   # Optional approved sender ID (e.g. PIYOGRILL):
   npx wrangler secret put SEMAPHORE_SENDER_NAME

   # Optional instant Telegram alerts to PIYO counter/manager phone:
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_CHAT_ID
   ```

4. **Deploy the Worker:**
   ```bash
   npm run deploy
   ```
   Copy your live Worker URL (e.g. `https://piyo-kitchen-api.<your-subdomain>.workers.dev`).

5. **Connect the PIYO Website Frontend:**
   Create `.env.local` (or `.env.production`) in the root `piyo-grill-app` folder:
   ```env
   VITE_ORDER_API_URL=https://piyo-kitchen-api.<your-subdomain>.workers.dev
   ```
   Rebuild/deploy the frontend — orders, live rider GPS coordinates, and automatic customer SMS notifications now run in real time across any customer, kitchen, or rider phone!

## Automatic Customer SMS Milestones (Semaphore PH)
Whenever `SEMAPHORE_API_KEY` is configured, customers automatically receive an SMS on their required mobile number (`09XX XXX XXXX`) when an order transitions to:
- **New Order Received** (`new`) — Order ref, total & live tracking link
- **Payment Verified & Confirmed** (`accepted`) — Kitchen preparing confirmation
- **Packed / Ready** (`ready`) — Ready for Pick-up at Km. 64 or Rider assigning
- **Rider Dispatched** (`out_for_delivery`) — Rider name, mobile number & live map link
- **Delivered / Completed** (`completed`) — Thank-you confirmation
- **Cancelled** (`cancelled`) — Cancellation notice + PIYO contact number

> Live rider GPS pings do **not** send duplicate texts — automatic SMS only triggers on genuine status changes (or when staff taps **Auto SMS** / **SMS Customer**).
