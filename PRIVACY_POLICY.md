# Privacy Policy — Focus Som

**Effective date:** July 14, 2026
**App:** Focus Som (`com.apdizalan.focussom`)
**Contact:** kyare4943@gmail.com

Focus Som is a productivity app that helps you run focus sessions, track goals, and block distracting apps while you work. This policy explains what information the app handles, where it goes, and the choices you have. The short version: **your data belongs to you, we don't sell it, we don't show ads, and we don't use third-party analytics or trackers.**

## 1. Information we collect

### Account information (only if you create an account)
- Email address
- Display name
- Password (handled and stored by our authentication provider, Supabase — we never see or store your plain-text password)

### App data you create
- Focus sessions (start time, duration, timer mode, completion)
- Goals (title, description, targets, deadlines, colors, icons)
- Statistics derived from your sessions (daily minutes, streaks)
- Settings (language, theme, timer durations, notification and sound preferences)

### Guest mode
You can use every feature of Focus Som **without an account**. In guest mode, all of the data above stays **only on your device** and is never transmitted anywhere.

## 2. Android permissions and how we use them

Focus Som's app-blocking feature uses sensitive Android permissions. Here is exactly what each one does:

| Permission | What it's for | Where the data goes |
|---|---|---|
| **Usage Access** (`PACKAGE_USAGE_STATS`) | Detecting which app is in the foreground **only while a focus session with a blocklist is running**, so a blocked app can be closed | Processed entirely on your device, in memory. Never stored, logged, or transmitted |
| **Display over other apps** (`SYSTEM_ALERT_WINDOW`) | Showing the full-screen "Focus Mode is active" blocking screen over a blocked app | No data involved |
| **Installed apps list** (`QUERY_ALL_PACKAGES`) | Showing your installed apps in the blocklist picker | The list is displayed on-device only and is **never uploaded**. Only the package names *you choose to block* are saved with your timer settings |
| **Notifications** | Session-end alerts, daily reminders, and the persistent notice shown while blocking is active | On-device |
| **Vibration** | Haptic feedback | No data involved |

We do **not** read your notifications, messages, browsing history, contacts, files, location, or the content of any other app. Foreground-app detection answers one question — "is a blocked app open right now?" — and nothing else.

## 3. Where your data is stored

- **On your device:** all app data is stored locally in the app's private storage.
- **In the cloud (signed-in users only):** your account information and app data are synced to our backend, hosted by **Supabase** (https://supabase.com), so you can restore your data and use it across devices. Data in transit is encrypted with HTTPS/TLS. Access is enforced per-user with row-level security — your data is only readable by your own authenticated account.

## 4. What we don't do

- No selling or renting of personal data — to anyone, ever
- No advertising or ad SDKs
- No third-party analytics or tracking SDKs
- No profiling and no automated decision-making

## 5. Sharing

We only share data in these limited cases:

- **Service providers:** Supabase hosts our database and authentication as described above.
- **Legal requirements:** if we're required to by law, court order, or to protect the rights and safety of users.

That's the whole list.

## 6. Data retention and deletion

- **Guest mode:** uninstalling the app permanently deletes all local data.
- **Signed-in users:** your data is kept until you delete it. You can delete individual goals and sessions at any time, or use **Settings → Delete account**, which permanently removes your account and all associated data from our servers immediately.
- **Don't have the app installed?** Use our [Account & Data Deletion request page](https://github.com/kyare4943-pixel/focus-som-legal/blob/main/ACCOUNT_DELETION.md) to request deletion by email.

## 7. Children

Focus Som is not directed at children under 13, and we do not knowingly collect personal information from them. If you believe a child has provided us personal information, contact us and we will delete it.

## 8. Your rights

Depending on where you live, you may have rights to access, correct, export, or delete your personal data. Focus Som gives you these directly in the app (your data is visible in the app, editable, and deletable via account deletion). For anything else, email us.

## 9. Changes to this policy

If we make material changes we will update the effective date at the top of this page and, where appropriate, notify you in the app. Continued use after changes means you accept the updated policy.

## 10. Contact

Questions or requests: **kyare4943@gmail.com**
