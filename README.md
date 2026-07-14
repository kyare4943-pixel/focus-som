# Focus Som

A premium, offline-first focus & productivity app built with **Expo (React Native)**, **TypeScript**, **Supabase**, and **NativeWind**.

- 🎯 Goals with daily/weekly targets, deadlines, colors, icons
- ⏱️ Pomodoro / Deep Work / Custom timer with background-safe scheduling
- 🔒 Strict focus lock: sessions run to 0:00 — no pause, no cancel
- 🚫 App blocking (Android): blocked apps are closed instantly and covered with a full-screen overlay during focus sessions
- 📊 Statistics: streaks, trends, daily/weekly/monthly charts
- 📅 Calendar with focus history and intensity heat-dots
- 🌍 English, Soomaali, العربية (RTL) — switchable instantly in Settings
- 🌓 Light / Dark / System themes
- 🔌 Offline-first: everything works locally; syncs to Supabase when signed in

📄 [Privacy Policy](PRIVACY_POLICY.md) · [Terms of Service](TERMS_OF_SERVICE.md)

## Quick start

```bash
npm install
npm run web      # or: npm start, then press a / i for Android / iOS
```

The app runs fully **without Supabase** (guest mode, local-only storage). To enable accounts + cloud sync:

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. This creates all tables (`profiles`, `goals`, `focus_sessions`, `statistics`, `user_settings`, `notifications`) with **Row Level Security** so each user only sees their own data, plus realtime and the account-deletion function.
3. Copy your keys from **Project Settings → API** into `.env`:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
   ```

4. Restart the dev server. Auth screens now talk to your project.

### Email verification

Enabled by default in Supabase (**Authentication → Providers → Email → Confirm email**). The app routes new sign-ups to a "verify your email" screen and supports resending the link.

### Google Sign-In

1. **Authentication → Providers → Google** in the Supabase dashboard, toggle it on.
2. Create OAuth credentials in Google Cloud Console; add the Supabase callback URL shown in the dashboard.
3. For native builds, the app uses the `focusapp://` scheme (already configured in `app.json`) via `expo-auth-session`.

### Password reset

Uses Supabase's built-in reset email. The link redirects back to the app scheme / site URL — set **Authentication → URL Configuration** accordingly.

## Architecture

```
app/                    Expo Router routes
  (auth)/               sign-in, sign-up, forgot-password, verify-email
  (tabs)/               home, timer, goals, stats, calendar
  goal-form.tsx         create/edit goal (modal)
  settings.tsx          language, theme, timer, notifications, account
src/
  components/           UI kit (Button, Card, ProgressRing, …) + charts
  stores/               Zustand stores persisted to MMKV (settings, goals,
                        sessions, timer, auth)
  sync/                 offline queue + push/pull/realtime engine
  lib/                  supabase client, notifications, sound, haptics, stats
  i18n/                 en / so / ar dictionaries + RTL handling
supabase/schema.sql     database schema + RLS policies
```

### Offline-first sync

All data is written to local MMKV storage first and the UI reads only local state. Every mutation is also appended to a persisted **sync queue**, which drains to Supabase whenever the device is online **and** a user is signed in (NetInfo + auth listeners trigger flushes). On sign-in the app pulls remote rows and merges by `updatedAt` (last-write-wins), and Supabase **Realtime** keeps other devices live.

### Timer correctness in the background

The timer stores an absolute `endsAt` timestamp instead of counting ticks, so it stays correct when the app is backgrounded or killed. On start, an **end-of-session notification** is scheduled (sound + vibration); on resume the store reconciles the clock and records any phases that completed while away — including auto-started breaks/sessions.

### Notes

- **MMKV needs a dev build** (`npx expo run:android|ios` or EAS). In Expo Go the app falls back to in-memory storage (works, but doesn't persist). On web it uses localStorage.
- Full RTL layout on native applies after an app restart (React Native limitation); web flips instantly.
- Reminder times: daily goal 09:00, streak protection 20:00, deadline reminders at 09:00 on the due date.
