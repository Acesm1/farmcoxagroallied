# FARMCOX AGRO-ALLIED LTD

Official website for **FARMCOX AGRO-ALLIED LTD** — a Nigerian agro-allied company focused on veterinary pharmaceutical and animal-health products for poultry and livestock production.

## Development

This is a responsive React website built with Vite.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to create the production site in `dist/`.

## Customer enquiries (Vercel)

The website enquiry form submits to `/api/enquiries`. The Vercel function stores each enquiry in a Vercel KV / Upstash Redis database and sends an email notification using Resend. The admin dashboard has a **Customer enquiries inbox** link at the bottom of the page; the inbox is also available at `/inbox.html`.

Configure these environment variables in the Vercel project (and redeploy):

- `RESEND_API_KEY` — secret Resend API key with permission to send email.
- `RESEND_FROM_EMAIL` — a sender address verified for your Resend account, for example `FARMCOX <enquiries@your-verified-domain.com>`.
- `ENQUIRY_TO_EMAIL` — the mailbox that should receive enquiry notifications.
- `KV_REST_API_URL` and `KV_REST_API_TOKEN` — REST URL and read/write token for a Vercel KV or Upstash Redis database.
- `ADMIN_INBOX_TOKEN` — a long, unique secret used to open the enquiry inbox. Keep it private; the inbox asks for it and stores it only for the current browser session.

The Resend API key and database credentials are used only by the serverless function and must never be placed in frontend code. The function retains up to 500 recent submissions. The inbox displays up to the latest 100.

## Website workspace, store, and staff portal

The admin dashboard at `/admin.html` manages the homepage, themed pages, blog posts, employee profiles, products, prices, stock, customer enquiries, orders, and employee access. Public pages use `/store`, `/blog`, `/team`, `/account`, `/staff`, `/pages/<slug>`, and `/posts/<slug>`. The shared FARMCOX logo is fixed by the site code and is not editable in the CMS.

Configure these Vercel Environment Variables before enabling the workspace and account features:

- `ADMIN_EMAIL` — administrator email used for server-side authorization. Also set this value for the Vercel build so the admin sign-in screen can identify the account.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase project URL and public publishable/anon key, used for customer and employee authentication. The server may also use `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` — shared admin content and order storage. `KV_REST_API_URL` and `KV_REST_API_TOKEN` are also accepted.
- `MONNIFY_API_KEY`, `MONNIFY_SECRET_KEY`, and `MONNIFY_CONTRACT_CODE` — server-only Monnify credentials. For test mode set `MONNIFY_BASE_URL` to the Monnify sandbox API endpoint; production defaults to `https://api.monnify.com`.
- `PUBLIC_SITE_URL` — canonical HTTPS site origin used as the hosted checkout return URL. `VERCEL_URL` is used as a fallback on Vercel.

Enable email confirmation in Supabase and add the customer account and staff portal callback URLs to the Supabase Auth redirect allowlist. Employees can create an account and request access, but cannot access store management until an administrator approves them. Payment details are withheld from staff unless the administrator enables that permission. Customers can only view their own orders.

Checkout redirects to Monnify's hosted payment page. FARMCOX does not collect or store card numbers, security codes, or card data. Payment is marked paid only after the server verifies the order references, currency, and amount with Monnify. A live payment cannot be tested until Monnify merchant credentials and the required environment variables are configured.

**Resend Inbox note:** sending an email notification with Resend delivers it to `ENQUIRY_TO_EMAIL` and records an outbound message in Resend. It does not automatically place website form submissions in Resend's inbound Inbox. Resend Inbox is for received email; using that feature requires configuring inbound email/domain receiving separately. All website submissions are available in the FARMCOX admin customer inbox.

## Pre-launch requirements

- Configure and test the Vercel environment variables above, including the verified Resend sender and KV database.
- Confirm all four NAFDAC registration numbers against the original certificates.
- Confirm the Lagos address and 08069684794 telephone number.
- Replace placeholders only with the approved FARMCOX logo and current product-pack photographs.
- Verify every product name and claim against the approved label.
- Add and test a working WhatsApp contact button.
- Before enabling checkout, configure the Supabase, Upstash, Monnify, and canonical site URL environment variables above and test using Monnify sandbox credentials.
