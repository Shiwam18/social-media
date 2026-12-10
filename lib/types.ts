export type PlatformId = "instagram" | "facebook" | "twitter";

export type MediaType = "image" | "video" | "no-image";

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  handle: string;
  aspectLabel: string;
  width: number;
  height: number;
  maxChars: number;
  aiModel: string;
  aiStyle: string;
}

export const PLATFORM_CONFIG: Record<PlatformId, PlatformMeta> = {
  instagram: {
    id: "instagram",
    name: "Instagram",
    handle: "Not connected",
    aspectLabel: "4:5 Portrait",
    width: 1080,
    height: 1350,
    maxChars: 2200,
    aiModel: "Flux.1 Pro · Editorial Visual",
    aiStyle: "Warm editorial lighting, bold framing",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    handle: "Not connected",
    aspectLabel: "1.91:1 Landscape",
    width: 1200,
    height: 630,
    maxChars: 63206,
    aiModel: "Imagen 3 · Story Banner",
    aiStyle: "Clean narrative composition, vibrant contrast",
  },
  twitter: {
    id: "twitter",
    name: "X (Twitter)",
    handle: "Not connected",
    aspectLabel: "16:9 Widescreen",
    width: 1600,
    height: 900,
    maxChars: 280,
    aiModel: "DALL·E 3 · High-Impact Card",
    aiStyle: "Sharp geometric focal point, crisp typography",
  },
};

export interface GeneratedPlatformAsset {
  platform: PlatformId;
  modelUsed: string;
  width: number;
  height: number;
  aspectLabel: string;
  imageDataUrl: string;
  caption: string;
  hashtags: string[];
  discarded: boolean;
}

export interface GeneratedCampaign {
  id: string;
  prompt: string;
  tone: string;
  masterParagraph: string;
  assets: Record<PlatformId, GeneratedPlatformAsset>;
  provider: "openai" | "gemini" | "built-in-studio";
  createdAt: string;
}

export interface ManualPlatformConfig {
  enabled: boolean;
  mediaType: MediaType;
  mediaUrl: string;
  mediaName: string;
  mediaMime: string;
  imageSummary?: string;
}

export interface ApiCredentials {
  openaiApiKey?: string;
  geminiApiKey?: string;
  instagramAccessToken?: string;
  instagramBusinessId?: string;
  facebookPageToken?: string;
  facebookPageId?: string;
  twitterBearerToken?: string;
}

export interface ConnectedAccount {
  platform: PlatformId;
  connected: boolean;
  accountId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  authMethod: "oauth" | "token" | "env";
  apiBase?: "facebook" | "instagram";
  expiresAt?: string;
}

export interface OAuthAppConfig {
  metaAppId?: string;
  metaAppSecret?: string;
  metaConfigId?: string;
  instagramAppId?: string;
  instagramAppSecret?: string;
  twitterClientId?: string;
  twitterClientSecret?: string;
}

export interface PendingMetaPage {
  pageId: string;
  pageName: string;
  pageAvatarUrl?: string;
  instagramBusinessId?: string;
  instagramUsername?: string;
  instagramName?: string;
  instagramAvatarUrl?: string;
}

export interface AuthSessionSummary {
  accounts: Record<PlatformId, ConnectedAccount | null>;
  oauthReady: {
    facebook: boolean;
    instagram: boolean;
    instagramDirect: boolean;
    twitter: boolean;
  };
  oauthAppSaved: {
    metaAppId: string;
    hasMetaAppSecret: boolean;
    metaConfigId: string;
    instagramAppId: string;
    hasInstagramAppSecret: boolean;
    twitterClientId: string;
    hasTwitterClientSecret: boolean;
  };
  pendingMetaPages: PendingMetaPage[];
}

export interface SocialPublishRequest {
  platform: PlatformId;
  text: string;
  mediaType: MediaType;
  mediaUrl?: string;
  mediaName?: string;
  mode: "ai" | "manual";
  aiModel?: string;
  dimensions?: string;
  credentials?: Partial<ApiCredentials>;
}

export interface SocialPublishResult {
  platform: PlatformId;
  success: boolean;
  mode: "live-api";
  endpoint: string;
  httpStatus: number;
  postId?: string;
  permalink?: string;
  timestamp: string;
  requestPayload: Record<string, unknown>;
  responseBody: Record<string, unknown>;
  warning?: string;
  error?: string;
}
