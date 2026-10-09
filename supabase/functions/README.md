# Focus Som — payment Edge Functions

`sifalopay-charge` and `sifalopay-verify` proxy the SifaloPay gateway
(<https://developer.sifalopay.com>) so the secret API key is **never** shipped
in the mobile app.

## Deploy

```bash
# one-time
npx supabase link --project-ref uftcgrcmwqqgtathfevy

# set secrets — paste a FRESH api key from the SifaloPay dashboard
# (Settings → API). Do NOT commit the key anywhere.
npx supabase secrets set \
  SIFALOPAY_API_USERNAME=<paste_fresh_username> \
  SIFALOPAY_API_KEY=<paste_fresh_key> \
  SIFALOPAY_PRICE_MONTHLY=0.50 \
  SIFALOPAY_PRICE_YEARLY=15.00

# deploy
npx supabase functions deploy sifalopay-charge sifalopay-verify
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are
injected automatically by Supabase.

Optional overrides:

| Secret | Default | Purpose |
|--------|---------|---------|
| `SIFALOPAY_BASE_URL` | `https://api.sifalopay.com/gateway` | API base (no trailing slash) |
| `SIFALOPAY_GATEWAY_MAP` | `{"61":"waafi","63":"waafi","65":"edahab"}` | phone prefix → `gateway` value |

## Carriers

SifaloPay accepts a single `waafi` gateway for **ZAAD / EVC-Plus / SAHAL** and
detects the carrier from the phone number; **eDahab** is its own gateway.
Somali mobile-money numbers are 9 local digits with a carrier prefix:

| Prefix | Carrier | Network  | `gateway` |
|--------|---------|----------|-----------|
| 61     | EVC Plus | Hormuud | `waafi`   |
| 63     | ZAAD     | Telesom | `waafi`   |
| 65     | eDahab   | Somtel  | `edahab`  |

## Response codes

`601` processed · `603` pending phone approval · `604` insufficient balance ·
`600` failed. `verify.php` instead returns `status`: `success` / `failure` /
`pending`. There is no webhook — the charge call blocks while the customer
approves on their phone, and `sifalopay-verify` re-checks anything left pending.

## Schema

Run `../schema.sql` (or just the `subscriptions` section) in the SQL editor
before first use.
