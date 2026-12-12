# Gamigo — Google Play Store Launch Guide

Everything technical needed in the repository to ship **Gamigo** as a fullscreen Android App Bundle (`.aab`) via **Trusted Web Activity (TWA)** is ready.

## What Is Already Prepared in This Repo
- **App Icon (`512×512` PNG):** `playstore-assets/app-icon-512x512.png` (plus clean `client/public/icons/icon-192.png` & `icon-512.png`)
- **Feature Graphic (`1024×500` PNG):** `playstore-assets/feature-graphic-1024x500.png`
- **Screenshots:** `playstore-assets/phone/` and `playstore-assets/tablet/`
- **Privacy Policy:** `client/public/privacy.html` (served at `/privacy.html` and `/privacy`, linked from Home & Settings inside the app)
- **TWA Packaging Config & Build Script:** `twa-manifest.json` and `scripts/build-playstore-aab.mjs` (`npm run playstore:aab`)
- **Digital Asset Links:** `client/public/.well-known/assetlinks.json` + CORS headers in `client/public/_headers`

---

## Step-by-Step to Publish on Google Play

### Step 1 — Deploy Live to Cloudflare Workers (HTTPS)
Log in once to Cloudflare and deploy:
```bash
npx wrangler login
npm run deploy
```
Copy your live HTTPS URL (for example `https://gamito-arcade-hub.<your-subdomain>.workers.dev` or your custom domain). Verify `https://<your-domain>/manifest.json` and `https://<your-domain>/privacy.html` open cleanly.

### Step 2 — Build the Signed Android App Bundle (`.aab`)
**Option A (Fastest, zero SDK install): PWABuilder**
1. Open **https://www.pwabuilder.com** and paste `https://<your-domain>`.
2. Click **Package for Stores → Android → Generate Package**.
3. Set Package ID to `com.gamigo.arcade`, download the ZIP containing `app-release-bundle.aab`, `signing-key-info.txt`, and `assetlinks.json`.

**Option B (Local CLI via Bubblewrap)**
```bash
npm run playstore:aab -- --domain=https://<your-domain> --package=com.gamigo.arcade
```
This installs/uses `@bubblewrap/cli`, downloads Android SDK tools if needed, creates `android-keystore.jks` (**back this file + password up safely!**), and builds `app-release-bundle.aab`.

### Step 3 — Remove the Chrome URL Bar (`assetlinks.json`)
1. In **Google Play Console** → open your app → **Test and release → Setup → App signing**.
2. Copy the **App signing key certificate → SHA-256 certificate fingerprint** (and optionally the upload key SHA-256 for local APK testing).
3. Put it into `client/public/.well-known/assetlinks.json`:
```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.gamigo.arcade",
      "sha256_cert_fingerprints": ["YOUR:PLAY:SIGNING:SHA256:FINGERPRINT"]
    }
  }
]
```
4. Re-deploy so Android verifies domain ownership and launches fullscreen without the address bar:
```bash
npm run deploy
```

### Step 4 — Google Play Console Store Listing Copy
- **App Name:** `Gamigo — 45+ Multiplayer Games`
- **Short Description (≤80 chars):** `Play 45+ live multiplayer board, card, strategy & arcade games with friends!`
- **Full Description:**
  `Gamigo brings 45+ fast, real-time multiplayer games into one vibrant arcade — play instantly against AI bots, invite friends with a 6-letter room code, or challenge players worldwide with zero mandatory sign-up.`
  `Games included: DIVYASTRA: Cosmic Clash, Neon Carrom 3D, Pocket Tanks, Tank Ultra, Ludo, Chess, Checkers, Othello, Snakes & Ladders, UNO, Poker, Rummy, Teen Patti, Callbreak, Blackjack, Wordle, Crossplay, Crossword, Codenames, Mafia, Werewolf, Spyfall, Scribble, and more.`
- **Category:** Games → Arcade (or Board)
- **Privacy Policy URL:** `https://<your-domain>/privacy.html`

### Step 5 — Data Safety & Content Rating Answers
- **Account creation:** App does **not** require account creation (guest-only local nicknames/avatars).
- **Audio / Text User Interactions:** Declare optional **User-generated text chat** and **Optional peer-to-peer voice audio (WebRTC)** inside rooms; state that data is **not sold** and **no third-party ads** run in the app.
- **Target Age:** 13+ (Teen / Everyone 10+ depending on IARC questionnaire responses regarding multiplayer chat & simulated card games).
- **New Personal Developer Account Note:** Google Play requires **12+ opted-in testers** running a Closed Testing track for **14 continuous days** before applying for Production access.
