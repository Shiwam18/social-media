import crypto from "crypto";
import { cookies } from "next/headers";
import {
  ConnectedAccount,
  OAuthAppConfig,
  PendingMetaPage,
  PlatformId,
} from "./types";

const TOKENS_COOKIE = "sp_social_tokens_v1";
const APPS_COOKIE = "sp_oauth_apps_v1";
const OAUTH_STATE_COOKIE = "sp_oauth_state_v1";
const META_PENDING_COOKIE = "sp_meta_pending_v1";

export interface StoredPlatformToken {
  platform: PlatformId;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  accountId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  authMethod: "oauth" | "token";
  apiBase?: "facebook" | "instagram";
}

export type StoredTokensMap = Partial<Record<PlatformId, StoredPlatformToken>>;

export interface StoredMetaPageWithToken extends PendingMetaPage {
  pageAccessToken: string;
}

export interface OAuthStatePayload {
  state: string;
  platform: "meta" | "instagram" | "twitter";
  target?: "facebook" | "instagram" | "both";
  codeVerifier?: string;
  origin: string;
  createdAt: number;
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    `${process.cwd()}::social-poster-local-key-v1`;
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptJson(data: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

function decryptJson<T>(token: string | undefined): T | null {
  if (!token) return null;
  try {
    const buf = Buffer.from(token, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
    secure: process.env.NODE_ENV === "production",
  };
}

export async function getStoredTokens(): Promise<StoredTokensMap> {
  const store = await cookies();
  return decryptJson<StoredTokensMap>(store.get(TOKENS_COOKIE)?.value) ?? {};
}

export async function setStoredToken(token: StoredPlatformToken): Promise<void> {
  const store = await cookies();
  const current = await getStoredTokens();
  current[token.platform] = token;
  store.set(TOKENS_COOKIE, encryptJson(current), cookieOptions(60 * 60 * 24 * 30));
}

export async function removeStoredToken(platform: PlatformId): Promise<void> {
  const store = await cookies();
  const current = await getStoredTokens();
  delete current[platform];
  if (Object.keys(current).length === 0) {
    store.delete(TOKENS_COOKIE);
  } else {
    store.set(TOKENS_COOKIE, encryptJson(current), cookieOptions(60 * 60 * 24 * 30));
  }
}

export async function getSavedOAuthApps(): Promise<OAuthAppConfig> {
  const store = await cookies();
  return decryptJson<OAuthAppConfig>(store.get(APPS_COOKIE)?.value) ?? {};
}

export async function setSavedOAuthApps(config: OAuthAppConfig): Promise<void> {
  const store = await cookies();
  store.set(APPS_COOKIE, encryptJson(config), cookieOptions(60 * 60 * 24 * 90));
}

export async function getEffectiveOAuthApps(): Promise<OAuthAppConfig> {
  const saved = await getSavedOAuthApps();
  return {
    metaAppId: process.env.META_APP_ID || saved.metaAppId || undefined,
    metaAppSecret: process.env.META_APP_SECRET || saved.metaAppSecret || undefined,
    instagramAppId:
      process.env.INSTAGRAM_APP_ID || saved.instagramAppId || undefined,
    instagramAppSecret:
      process.env.INSTAGRAM_APP_SECRET || saved.instagramAppSecret || undefined,
    twitterClientId:
      process.env.TWITTER_CLIENT_ID || saved.twitterClientId || undefined,
    twitterClientSecret:
      process.env.TWITTER_CLIENT_SECRET || saved.twitterClientSecret || undefined,
  };
}

export async function setOAuthState(payload: OAuthStatePayload): Promise<void> {
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, encryptJson(payload), cookieOptions(60 * 10));
}

export async function consumeOAuthState(): Promise<OAuthStatePayload | null> {
  const store = await cookies();
  const raw = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);
  const parsed = decryptJson<OAuthStatePayload>(raw);
  if (!parsed) return null;
  if (Date.now() - parsed.createdAt > 10 * 60 * 1000) return null;
  return parsed;
}

export async function setPendingMetaPages(
  pages: StoredMetaPageWithToken[]
): Promise<void> {
  const store = await cookies();
  if (pages.length === 0) {
    store.delete(META_PENDING_COOKIE);
    return;
  }
  store.set(META_PENDING_COOKIE, encryptJson(pages), cookieOptions(60 * 15));
}

export async function getPendingMetaPages(): Promise<StoredMetaPageWithToken[]> {
  const store = await cookies();
  return (
    decryptJson<StoredMetaPageWithToken[]>(store.get(META_PENDING_COOKIE)?.value) ??
    []
  );
}

export async function clearPendingMetaPages(): Promise<void> {
  const store = await cookies();
  store.delete(META_PENDING_COOKIE);
}

export async function getConnectedAccountsSummary(): Promise<
  Record<PlatformId, ConnectedAccount | null>
> {
  const stored = await getStoredTokens();

  const fromEnv = (platform: PlatformId): ConnectedAccount | null => {
    if (
      platform === "instagram" &&
      process.env.INSTAGRAM_ACCESS_TOKEN &&
      process.env.INSTAGRAM_BUSINESS_ID
    ) {
      return {
        platform: "instagram",
        connected: true,
        accountId: process.env.INSTAGRAM_BUSINESS_ID,
        displayName: `IG Account ${process.env.INSTAGRAM_BUSINESS_ID}`,
        authMethod: "env",
        apiBase: "facebook",
      };
    }
    if (
      platform === "facebook" &&
      process.env.FACEBOOK_PAGE_TOKEN &&
      process.env.FACEBOOK_PAGE_ID
    ) {
      return {
        platform: "facebook",
        connected: true,
        accountId: process.env.FACEBOOK_PAGE_ID,
        displayName: `FB Page ${process.env.FACEBOOK_PAGE_ID}`,
        authMethod: "env",
      };
    }
    if (platform === "twitter" && process.env.TWITTER_BEARER_TOKEN) {
      return {
        platform: "twitter",
        connected: true,
        accountId: "env-twitter",
        displayName: "X (Server Token)",
        authMethod: "env",
      };
    }
    return null;
  };

  const toAccount = (t?: StoredPlatformToken): ConnectedAccount | null => {
    if (!t) return null;
    return {
      platform: t.platform,
      connected: true,
      accountId: t.accountId,
      displayName: t.displayName,
      username: t.username,
      avatarUrl: t.avatarUrl,
      authMethod: t.authMethod,
      apiBase: t.apiBase,
      expiresAt: t.expiresAt,
    };
  };

  return {
    instagram: toAccount(stored.instagram) ?? fromEnv("instagram"),
    facebook: toAccount(stored.facebook) ?? fromEnv("facebook"),
    twitter: toAccount(stored.twitter) ?? fromEnv("twitter"),
  };
}
