# Tögrög Wallet mobile

Expo SDK 58 + React Native 0.88 + TypeScript, styled with Tailwind classes through [Uniwind](https://uniwind.dev) (Tailwind CSS 4, compiled at build time). Same API as the web app.

- **Tokens in the device keychain** (`expo-secure-store`), never in AsyncStorage.
- **One refresh at a time:** if several requests hit an expired token together, they share a single refresh. The API rotates refresh tokens and treats a reused one as theft, so two parallel refreshes would sign the user out. A unit test guards this.
- **Safe retries:** a payment keeps its idempotency key until it succeeds, so retrying after a dropped connection never charges twice.
- **Protected routes** with Expo Router's `Stack.Protected`; the splash screen stays up until the saved session is checked.

## Run it

```bash
bun install
echo "EXPO_PUBLIC_API_URL=http://YOUR-COMPUTER-IP:4000" > .env.local   # the API from apps/api
bun run start          # scan the QR code with Expo Go, or press a for an Android emulator
bun run test           # unit + screen tests
```

On the Android emulator the default API address is `http://10.0.2.2:4000` (your computer's localhost).

## Publish to Google Play

1. Deploy the API somewhere public over HTTPS and put its URL in `eas.json` (`EXPO_PUBLIC_API_URL` under `production`).
2. `bunx eas-cli login`, then `bunx eas-cli init` to link the project to your Expo account.
3. `bunx eas-cli build --platform android --profile production` builds a signed `.aab` in the cloud; EAS creates and stores the upload key for you.
4. In the [Google Play Console](https://play.google.com/console) (one-time US$25 registration), create the app, fill in the store listing and data-safety form, and upload the `.aab` to the **Internal testing** track. Or run `bunx eas-cli submit --platform android` with a Play service account key.
5. For a quick install on your own phone, `--profile preview` builds an `.apk` you can sideload.
