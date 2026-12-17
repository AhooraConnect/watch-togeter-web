# WatchTogether Web (Standalone)

Self-contained React + TypeScript web app for **WatchTogether**, synced in real time with the Android WatchTogether app via the same Firebase project and named Firestore database.

- **Firebase Project ID:** `gen-lang-client-0659233137`
- **Firestore Database ID:** `ai-studio-android-watchtog-781d1206-1325-4e7c-8992-84b89e84d202`

You can copy this `web/` folder into its own separate repository or folder—it has zero dependency on the Android project.

## Local Development

```bash
npm install
npm run dev
```

## Build & Test

```bash
npm test
npm run build
```

## Deploy (Standalone)

### Firebase Hosting
```bash
npm run build
firebase login
firebase deploy --only hosting
```

### Vercel / Netlify / Cloudflare Pages
Deploy this folder directly with build command `npm run build` and output directory `dist`. SPA rewrites for `/room/:roomCode` are already configured (`vercel.json` and `public/_redirects`).

> Remember to add your deployed domain under **Firebase Console -> Authentication -> Settings -> Authorized domains** so Google Sign-In works on your live URL.
