# Focus Som — payment server

SifaloPay only accepts API calls from a **whitelisted IP**. This tiny service
(zero dependencies, Node 18+) runs on the machine whose public IP is whitelisted
and is the only thing that talks to `api.sifalopay.com`.

```
App (paywall) ──HTTPS──▶ this server ──▶ SifaloPay
                              │
                              └──▶ Supabase REST (writes the subscriptions row)
```

## Run

```bash
cd payment-server
cp .env.example .env      # fill in SIFALOPAY_API_KEY + the two Supabase keys
node server.mjs
```

`GET http://localhost:8787/health` → `{ "ok": true }`

## Endpoints

| Method | Path      | Body                | Auth                        |
|--------|-----------|---------------------|-----------------------------|
| POST   | `/charge` | `{ plan, account }` | `Authorization: Bearer <supabase jwt>` |
| POST   | `/verify` | `{}`                | `Authorization: Bearer <supabase jwt>` |

`plan` = `"monthly"` \| `"yearly"`. `account` = the payer's mobile-money number
(9 local digits, prefix 61 / 63 / 65). The server verifies the JWT against
Supabase, derives the gateway (`waafi` for 61/63, `edahab` for 65), calls
SifaloPay, and upserts `public.subscriptions`.

## Point the app at it

Set in `eas.json` (the direct-APK build profiles):

```json
"env": {
  "EXPO_PUBLIC_PAYMENTS_ENABLED": "1",
  "EXPO_PUBLIC_PAYMENTS_API_URL": "https://pay.yourdomain.com"
}
```

The app must reach this URL over the internet, so for anything past local
testing it needs a public HTTPS address:

- **Production:** put this on a small always-on VPS (Hetzner / DigitalOcean /
  Vultr, ~$4–5/mo) with a **static IP**, whitelist that IP with SifaloPay,
  and put it behind HTTPS (Caddy / nginx, or a Cloudflare Tunnel).
- **Local testing only:** run `node server.mjs` here and expose it with
  `cloudflared tunnel --url http://localhost:8787` — but this machine's home
  IP can change and the PC isn't always on, so it's not for real users.

## Schema

Run `../supabase/schema.sql` once (creates `public.subscriptions`). The Edge
Functions in `../supabase/functions/` are now unused — kept only in case
SifaloPay later allows key-based (non-IP) access.
