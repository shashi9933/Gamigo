#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const argDomain = process.argv.find((a) => a.startsWith("--domain="))?.slice("--domain=".length);
const packageArg =
  process.argv.find((a) => a.startsWith("--package="))?.slice("--package=".length) ||
  "com.gamigo.arcade";

if (!argDomain) {
  console.error(
    "Usage: npm run playstore:aab -- --domain=https://your-gamigo-domain.workers.dev [--package=com.gamigo.arcade]"
  );
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(argDomain.startsWith("http") ? argDomain : `https://${argDomain}`);
} catch {
  console.error(`Invalid domain URL: ${argDomain}`);
  process.exit(1);
}

if (parsedUrl.protocol !== "https:") {
  console.error("Google Play TWA requires an https:// production domain.");
  process.exit(1);
}

const origin = parsedUrl.origin;
const host = parsedUrl.host;

console.log(`1/4 Verifying live PWA manifest and privacy policy at ${origin}...`);
for (const endpoint of ["/manifest.json", "/privacy.html"]) {
  const res = await fetch(`${origin}${endpoint}`);
  if (!res.ok) {
    console.error(`Failed to reach ${origin}${endpoint} (HTTP ${res.status}). Run 'npm run deploy' first.`);
    process.exit(1);
  }
}

console.log("2/4 Writing twa-manifest.json with live host...");
const twaPath = path.join(ROOT, "twa-manifest.json");
const twa = JSON.parse(fs.readFileSync(twaPath, "utf8"));
twa.packageId = packageArg;
twa.host = host;
twa.iconUrl = `${origin}/icons/icon-512.png?v=2`;
twa.maskableIconUrl = `${origin}/icons/icon-512.png?v=2`;
twa.shortcuts = (twa.shortcuts ?? []).map((s) => ({
  ...s,
  chosenIconUrl: `${origin}/icons/icon-192.png?v=2`
}));
fs.writeFileSync(twaPath, `${JSON.stringify(twa, null, 2)}\n`);

function runCmd(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log("3/4 Running Bubblewrap to generate Android project & signed .aab bundle...");
const androidDir = path.join(ROOT, "app");
if (!fs.existsSync(androidDir)) {
  runCmd("npx", ["-y", "@bubblewrap/cli", "init", `--manifest=${origin}/manifest.json`]);
} else {
  runCmd("npx", ["-y", "@bubblewrap/cli", "update"]);
}
runCmd("npx", ["-y", "@bubblewrap/cli", "build"]);

console.log("4/4 Updating .well-known/assetlinks.json if SHA-256 fingerprint is provided via --sha256=...");
const shaArg = process.argv.find((a) => a.startsWith("--sha256="))?.slice("--sha256=".length);
if (shaArg) {
  const assetLinksPath = path.join(ROOT, "client", "public", ".well-known", "assetlinks.json");
  const payload = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageArg,
        sha256_cert_fingerprints: [shaArg.trim()]
      }
    }
  ];
  fs.writeFileSync(assetLinksPath, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Updated ${assetLinksPath}. Re-run 'npm run deploy' so Chrome hides the URL bar in your Android app.`);
} else {
  console.log(
    "Bundle built! After uploading app-release-bundle.aab to Google Play Console, copy the Play App Signing SHA-256 fingerprint into client/public/.well-known/assetlinks.json and run 'npm run deploy'."
  );
}
