# PIYO Grill & Restaurant — Live Supabase + PayMongo PH Backend

Turns the static website into a **100% real live transaction system**:
- **Supabase Postgres + Realtime WebSockets** — Instant `<150ms` order & reservation sync between any customer phone and the PIYO Kitchen tablet (`/kitchen/`).
- **PayMongo PH Checkout Sessions + Verified HMAC Webhooks** — Real **GCash, Maya, QR Ph, and Visa/Mastercard** payments verified cryptographically before orders ever ring the kitchen bell.
- **Semaphore PH Automatic SMS** — Optional hands-free customer texts on payment confirmation, pick-up ready, and table booking confirmation.

---

## 5-Minute Live Activation Steps

### 1. Create Free Supabase Project & Push Schema
1. Sign up free at https://supabase.com and create a project (choose **Singapore `ap-southeast-1`** for fastest Philippines latency).
2. Link and push the database migration:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

### 2. Set Server Secrets (Never Put These in Frontend `.env`)
```bash
npx supabase secrets set \
  KITCHEN_PIN=2025 \
  PUBLIC_SITE_URL=https://mediqtechsupport-byte.github.io/PIYO-website \
  ALLOWED_ORIGINS=http://localhost:5174,https://mediqtechsupport-byte.github.io,https://piyogrill.com \
  PAYMONGO_SECRET_KEY=sk_test_YOUR_PAYMONGO_SECRET_KEY \
  PAYMONGO_WEBHOOK_SECRET=whsk_YOUR_PAYMONGO_WEBHOOK_SECRET

# Optional — Automatic Philippine SMS via Semaphore (https://semaphore.co):
npx supabase secrets set \
  SEMAPHORE_API_KEY=YOUR_SEMAPHORE_API_KEY \
  SEMAPHORE_SENDER_NAME=PIYOGRILL
```
*(Switch `sk_test_...` to `sk_live_...` once your PayMongo merchant account is approved!)*

### 3. Deploy the 3 Edge Functions
```bash
npx supabase functions deploy create-checkout --no-verify-jwt
npx supabase functions deploy paymongo-webhook --no-verify-jwt
npx supabase functions deploy kitchen-api --no-verify-jwt
```

### 4. Register the PayMongo Webhook
In your **PayMongo Dashboard → Developers → Webhooks → Create Webhook**:
- **Endpoint URL:** `https://YOUR_PROJECT_REF.supabase.co/functions/v1/paymongo-webhook`
- **Events:** `checkout_session.payment.paid` (and optionally `payment.failed`)
- Copy the generated Webhook Secret (`whsk_...`) into `PAYMONGO_WEBHOOK_SECRET` above.

### 5. Connect the PIYO Website Frontend
Create `.env.production` (and `.env.local` for local testing) in the root `piyo-grill-app/` folder:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY_HERE
```
Rebuild and deploy (`git push origin main`) — the website automatically switches from local preview mode into **Real Live Supabase + PayMongo PH** mode!
