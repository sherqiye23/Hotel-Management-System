# East Hotel

A Next.js and TypeScript practice project for hotel reservations. Guests can browse rooms, pay a deposit through Stripe and view their bookings. Admins manage the catalog and reservations, record cash or terminal payments at reception, and check guests in and out.

## Run locally

1. Install Node.js 22 or later and start MongoDB.
2. Copy `.env.example` to `.env` and fill in the settings below. Keep `.env` private.
3. Run `npm ci`, then `npm run dev`.
4. Open [the hotel site](http://localhost:3000). The [API reference](http://localhost:3000/reference) lists the available endpoints.

| Settings | Purpose |
| --- | --- |
| `MONGO_URL`, `JWT_SECRET` | MongoDB connection and a randomly generated session secret. |
| `NEXT_PUBLIC_CLOUDINARY_*` | Cloudinary cloud name, API key and secret for room photos. The API secret is read by server code. |
| `GMAIL_USER`, `GMAIL_PASS` | Gmail address and app password for password reset and booking emails. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe test-mode keys and the webhook signing secret. |

For the first admin, register a local account, then set `isAdmin` to `true` for its document in the `users` collection. Sign in again and open the admin panel from the menu. Add a room with a photo to populate the home page and catalog.

## Test a booking

Run `stripe listen --forward-to localhost:3000/api/webhooks` and copy the signing secret it prints into `STRIPE_WEBHOOK_SECRET`. Restart the app, sign in as a guest and reserve a room using Stripe's test card `4242 4242 4242 4242`. Once the webhook confirms the deposit, use an admin account to record the remaining balance and run check-in and check-out for a booking with an eligible arrival date.

Run `npm run build` and `npm start` to check the production build locally. Keep MongoDB running during the build.
