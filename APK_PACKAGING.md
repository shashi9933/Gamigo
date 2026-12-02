# Android APK & TWA Packaging Guide (Gamigo)

Your web app is pre-configured with a valid Web App Manifest ([`client/public/manifest.json`](client/public/manifest.json)), maskable + standard icons (`192x192` and `512x512`), offline Workbox service worker, and Digital Asset Links endpoint ([`client/public/.well-known/assetlinks.json`](client/public/.well-known/assetlinks.json)) so you can package it into a shareable Android `.apk`.

## Fastest Method: PWABuilder (Zero Android Studio Required)

1. Deploy the latest build to Cloudflare Workers so your live HTTPS URL is up to date.
2. Open [https://www.pwabuilder.com](https://www.pwabuilder.com) and enter your live Gamigo URL.
3. Click **Package for Stores -> Android -> Generate Package**.
4. In package options:
   - **Package ID:** e.g. `com.gamigo.arcade`
   - **Display Mode:** `Standalone`
   - **Fallback:** Custom Tabs
   - **Include source code / signing key:** Save the generated `signing.keystore` and `assetlinks.json` snippet.
5. Download the zip containing your installable `.apk` (for direct WhatsApp / file sharing) and `.aab` (for Google Play).

## Remove the Chrome Address Bar (Trusted Web Activity Verification)

1. Open the `assetlinks.json` file generated inside your PWABuilder download (or extract the SHA-256 fingerprint of your keystore).
2. Replace the contents of [`client/public/.well-known/assetlinks.json`](client/public/.well-known/assetlinks.json) with that JSON array:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.gamigo.arcade",
      "sha256_cert_fingerprints": ["AA:BB:CC:..."]
    }
  }
]
```

3. Push & redeploy. Once `/.well-known/assetlinks.json` is live on your domain, the installed APK opens completely full-screen without any browser bar.
