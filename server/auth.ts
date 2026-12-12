export interface AuthEnv {
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM_NUMBER?: string;
  OTP_WEBHOOK_URL?: string;
  OTP_WEBHOOK_TOKEN?: string;
  ALLOW_DEV_OTP?: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function normalizePhoneE164(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "").trim();
  const normalized = cleaned.startsWith("00") ? `+${cleaned.slice(2)}` : cleaned;
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function maskPhoneDisplay(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 4)}••••${phone.slice(-4)}`;
}

export function randomSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const num = 100_000 + (buf[0]! % 900_000);
  return String(num);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export interface VerifiedSessionPayload {
  playerId: string;
  iat: number;
  exp: number;
}

const SESSION_TTL_MS = 180 * 24 * 60 * 60 * 1000;

export async function signAuthSessionToken(
  playerId: string,
  secret: string
): Promise<string> {
  const now = Date.now();
  const payload: VerifiedSessionPayload = {
    playerId,
    iat: now,
    exp: now + SESSION_TTL_MS
  };
  const bodyB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(bodyB64));
  return `${bodyB64}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifyAuthSessionToken(
  token: string,
  secret: string
): Promise<VerifiedSessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [bodyB64, sigB64] = parts as [string, string];
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);
    const ok = await crypto.subtle.verify("HMAC", key, sigBuffer, enc.encode(bodyB64));
    if (!ok) return null;
    const parsed = JSON.parse(dec.decode(fromBase64Url(bodyB64))) as VerifiedSessionPayload;
    if (!parsed?.playerId || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId?: string
): Promise<{ ok: true; user: VerifiedGoogleIdentity } | { ok: false; error: string }> {
  if (!idToken || idToken.length < 40) {
    return { ok: false, error: "Missing Google credential token" };
  }
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    const data = (await res.json()) as {
      sub?: string;
      aud?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      picture?: string;
      exp?: string;
      error_description?: string;
    };
    if (!res.ok || !data.sub) {
      return { ok: false, error: data.error_description || "Invalid Google token" };
    }
    if (expectedClientId && data.aud !== expectedClientId) {
      return { ok: false, error: "Google token audience mismatch" };
    }
    const verified = data.email_verified === true || data.email_verified === "true";
    if (!data.email || !verified) {
      return { ok: false, error: "Google account email is not verified" };
    }
    return {
      ok: true,
      user: {
        sub: data.sub,
        email: data.email,
        ...(data.name ? { name: data.name } : {}),
        ...(data.picture ? { picture: data.picture } : {})
      }
    };
  } catch {
    return { ok: false, error: "Unable to verify Google token online" };
  }
}

export async function exchangeGoogleAuthCode(params: {
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<{ ok: true; user: VerifiedGoogleIdentity } | { ok: false; error: string }> {
  try {
    const form = new URLSearchParams({
      code: params.code,
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code"
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString()
    });
    const data = (await res.json()) as {
      id_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!res.ok || !data.id_token) {
      return {
        ok: false,
        error: data.error_description || data.error || "Google code exchange failed"
      };
    }
    return verifyGoogleIdToken(data.id_token, params.clientId);
  } catch {
    return { ok: false, error: "Google OAuth token exchange unreachable" };
  }
}

export interface SmsDispatchResult {
  delivered: boolean;
  mode: "twilio" | "webhook" | "dev-preview" | "unconfigured";
  devPreviewCode?: string;
  error?: string;
}

export async function dispatchSmsOtp(params: {
  phone: string;
  code: string;
  env: AuthEnv;
  isLocalhost: boolean;
}): Promise<SmsDispatchResult> {
  const { phone, code, env, isLocalhost } = params;

  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER) {
    try {
      const form = new URLSearchParams({
        To: phone,
        From: env.TWILIO_FROM_NUMBER,
        Body: `Your Gamigo verification code is ${code}. Expires in 5 minutes.`
      });
      const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: form.toString()
        }
      );
      if (!res.ok) {
        const text = await res.text();
        return { delivered: false, mode: "twilio", error: `SMS send failed: ${text.slice(0, 120)}` };
      }
      return { delivered: true, mode: "twilio" };
    } catch {
      return { delivered: false, mode: "twilio", error: "Failed to reach Twilio SMS service" };
    }
  }

  if (env.OTP_WEBHOOK_URL) {
    try {
      const res = await fetch(env.OTP_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(env.OTP_WEBHOOK_TOKEN ? { Authorization: `Bearer ${env.OTP_WEBHOOK_TOKEN}` } : {})
        },
        body: JSON.stringify({ phone, code, app: "Gamigo" })
      });
      if (!res.ok) {
        return { delivered: false, mode: "webhook", error: `OTP webhook failed (HTTP ${res.status})` };
      }
      return { delivered: true, mode: "webhook" };
    } catch {
      return { delivered: false, mode: "webhook", error: "Failed to reach OTP webhook" };
    }
  }

  if (isLocalhost || env.ALLOW_DEV_OTP === "1") {
    return {
      delivered: true,
      mode: "dev-preview",
      devPreviewCode: code
    };
  }

  return {
    delivered: false,
    mode: "unconfigured",
    error: "SMS gateway is not configured on the server (set TWILIO_* or OTP_WEBHOOK_URL secrets)."
  };
}
