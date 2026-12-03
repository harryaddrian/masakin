This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Backend setup

1. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and anon key.
2. Run migrations in `supabase/migrations/` in filename order in the Supabase SQL Editor. The generation-quota migration adds the atomic daily limit for signed-in free users.
3. In Supabase Authentication, enable the Google provider and enter its Google OAuth client ID and secret. In Google Cloud, add the app origin (for example `http://localhost:3000`) as an authorized JavaScript origin and set the authorized redirect URI to the exact callback URL shown on the Supabase Google provider page (usually `https://<project-ref>.supabase.co/auth/v1/callback`, not the Next.js callback). In Supabase URL Configuration, set the local Site URL and add `http://localhost:3000/auth/callback` to the allowed redirect URLs. If Google shows HTTP 400 before returning to the app, check that the redirect URI exactly matches the Supabase callback and that the OAuth consent screen allows the account being used.
4. Add `GEMINI_API_KEY` from Google AI Studio for recipe generation. The app uses the current `gemini-3.6-flash` model with the `@google/genai` SDK. Add the Midtrans Sandbox keys when configuring payments. Keep server keys out of client-side code.
5. Add `PREMIUM_SALES_OPEN`, `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL` to `.env.local`. `PREMIUM_SALES_OPEN` defaults to closed; set it to `true` to enable new Premium purchases. Use `MIDTRANS_IS_PRODUCTION=false` with matching Sandbox keys for local testing. In Vercel Production, set `MIDTRANS_IS_PRODUCTION=true` and configure both Production keys from the Midtrans Production dashboard, then redeploy. Never expose the Supabase service role key or Midtrans server key to the browser.
6. Run `supabase/migrations/20261111000000_midtrans_premium.sql` and `supabase/migrations/20261118000000_midtrans_snap_token.sql` in the Supabase SQL Editor.
7. Configure the Payment Notification URL in the matching Midtrans environment as `https://<your-public-host>/api/payments/notification`. Midtrans cannot call a localhost URL; use a trusted HTTPS tunnel for local tests. The app creates Snap checkout sessions in the selected environment, reuses a saved token for a still-pending order, and activates Premium only after a signed payment notification is verified.

The Premium offer is Rp29.000 for 30 days without automatic renewal.

## Recipe results

The recipe endpoint returns exactly two recipes for free users and five for premium users. The form stores the request for the current browser session and opens `/results`, where generation and its loading state are shown. On success, free results remain in the current session at `/results`; premium results are saved to `saved_recipes` and opened at `/results/[id]`. If generation fails, the user is returned to the form with an error message. Both result pages use a swipeable horizontal carousel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
