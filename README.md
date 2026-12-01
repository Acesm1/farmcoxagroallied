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

**Resend Inbox note:** sending an email notification with Resend delivers it to `ENQUIRY_TO_EMAIL` and records an outbound message in Resend. It does not automatically place website form submissions in Resend's inbound Inbox. Resend Inbox is for received email; using that feature requires configuring inbound email/domain receiving separately. All website submissions are available in the FARMCOX admin customer inbox.

## Pre-launch requirements

- Configure and test the Vercel environment variables above, including the verified Resend sender and KV database.
- Confirm all four NAFDAC registration numbers against the original certificates.
- Confirm the Lagos address and 08069684794 telephone number.
- Replace placeholders only with the approved FARMCOX logo and current product-pack photographs.
- Verify every product name and claim against the approved label.
- Add and test a working WhatsApp contact button.
