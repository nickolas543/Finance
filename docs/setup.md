# Setup guide

The app works on one device without any of this. Follow these steps only for the parts you need.

## Cloud (accounts and sync)

You need a [Supabase](https://supabase.com) account and the [Supabase CLI](https://supabase.com/docs/guides/cli).

1. Create a project and link it: `supabase link --project-ref <ref>`.
2. Create the tables: `supabase db push`. This runs every file in `supabase/migrations/`, including the daily reminder job in `0002_cron.sql`.
3. Set your sender address in `supabase/config.toml`, then turn on the confirmation and password recovery emails with `npm run correo:activar`. It asks for a Gmail app password.
4. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key, `sb_publishable_…`). Optionally set `VITE_WHATSAPP` (country code and number, no spaces) to show a WhatsApp button for activation codes; without it only the email is shown.

## Sentence parsing in the cloud (optional)

The parser runs on the device. When it is not sure about a sentence, it can ask the `parse-entry` function, which uses a language model. Only the sentence and the category names are sent, never the history.

```bash
supabase secrets set ANTHROPIC_API_KEY=<your key>
supabase functions deploy parse-entry
```

## Web push reminders (optional)

The Android and Windows apps show their own reminders. These steps are only for the web version.

1. Create the keys: `npx web-push generate-vapid-keys`.
2. Put the public key in `.env.local` as `VITE_VAPID_PUBLIC_KEY`.
3. Save the secrets and deploy:

   ```bash
   supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> VAPID_SUBJECT=mailto:<your email> CRON_SECRET=<long random text>
   supabase functions deploy send-reminders
   ```

4. Save the project URL and the same `CRON_SECRET` in Supabase Vault, as explained at the top of `supabase/migrations/0002_cron.sql`. Reminders go out every day at 8:00 a.m. Lima time.
5. In the app, open **Ajustes → Avisos de pagos** and turn them on for each device. On an iPhone, add the app to the home screen first.

## Android and Windows builds

Both need [Rust](https://rustup.rs) and the [Tauri 2 requirements](https://v2.tauri.app/start/prerequisites/).

```bash
npm run desktop:build   # Windows installer, in src-tauri/target/release/bundle/nsis
npm run android:build   # signed APK, in release/
```

The Android build also needs a signing key and a `src-tauri/gen/android/keystore.properties` file with `storeFile`, `keyAlias` and `password`. The tool paths are at the top of `scripts/android-build.ps1`. Never commit the key or that file.

## Publish the web version

`netlify.toml` already has the build command and the redirect rule. Import the repository in Netlify and add the same `VITE_…` variables from `.env.local`.
