import { isPublicHttpsOrigin, saveTempDataUri } from "./temp-media";
import {
  PLATFORM_CONFIG,
  PlatformId,
  SocialPublishRequest,
  SocialPublishResult,
} from "./types";

export interface ResolvedPlatformAuth {
  token?: string;
  accountId?: string;
  username?: string;
  apiBase?: "facebook" | "instagram";
}

export interface PublishPlatformOptions {
  auth?: Partial<Record<PlatformId, ResolvedPlatformAuth>>;
  publicOrigin?: string;
}

function summarizeMedia(mediaUrl?: string, mediaName?: string) {
  if (!mediaUrl) return undefined;
  if (mediaUrl.startsWith("data:")) {
    const [header] = mediaUrl.split(",", 1);
    return `${header} (${Math.round(mediaUrl.length / 1024)} KB)${mediaName ? ` · ${mediaName}` : ""}`;
  }
  return mediaUrl;
}

function dataUriToBlob(dataUri: string): { blob: Blob; ext: string } | null {
  const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const bytes = Buffer.from(match[2], "base64");
  const ext = mime.split("/")[1]?.split("+")[0] || "bin";
  return {
    blob: new Blob([bytes], { type: mime }),
    ext,
  };
}

function extractApiError(
  json: Record<string, unknown>,
  fallback: string
): string {
  const nested = json.error as { message?: string } | string | undefined;
  if (typeof nested === "string" && nested) return nested;
  if (nested && typeof nested === "object" && nested.message) {
    return nested.message;
  }
  if (typeof json.detail === "string" && json.detail) return json.detail;
  if (typeof json.title === "string" && json.title) return json.title;
  return fallback;
}

async function waitForIgContainerReady(
  graphBase: string,
  containerId: string,
  token: string
): Promise<void> {
  for (let i = 0; i < 6; i++) {
    const statusUrl = new URL(`${graphBase}/${containerId}`);
    statusUrl.searchParams.set("fields", "status_code");
    statusUrl.searchParams.set("access_token", token);
    const res = await fetch(statusUrl);
    if (!res.ok) return;
    const json = (await res.json()) as { status_code?: string };
    if (json.status_code === "FINISHED" || !json.status_code) return;
    if (json.status_code === "ERROR" || json.status_code === "EXPIRED") {
      throw new Error(`Instagram media processing returned status: ${json.status_code}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

async function publishToInstagramLive(
  req: SocialPublishRequest,
  token: string,
  igUserId: string,
  apiBase: "facebook" | "instagram" = "facebook",
  publicOrigin?: string
): Promise<SocialPublishResult> {
  const graphBase =
    apiBase === "instagram"
      ? "https://graph.instagram.com/v21.0"
      : "https://graph.facebook.com/v21.0";
  const endpoint = `${graphBase}/${igUserId}/media`;
  const timestamp = new Date().toISOString();

  if (req.mediaType === "no-image" || !req.mediaUrl) {
    return {
      platform: "instagram",
      success: false,
      mode: "live-api",
      endpoint,
      httpStatus: 400,
      timestamp,
      requestPayload: {
        caption: req.text,
        mediaType: req.mediaType,
      },
      responseBody: {
        error: {
          message:
            "Instagram Graph API requires an image or video (text-only posts are not supported on Instagram).",
        },
      },
      error: "Instagram requires an image or video to publish.",
    };
  }

  let resolvedMediaUrl = req.mediaUrl;
  if (resolvedMediaUrl.startsWith("data:")) {
    if (isPublicHttpsOrigin(publicOrigin) && publicOrigin) {
      const saved = await saveTempDataUri(resolvedMediaUrl);
      if (saved) {
        resolvedMediaUrl = `${publicOrigin}/api/media/${saved.id}`;
      }
    } else {
      return {
        platform: "instagram",
        success: false,
        mode: "live-api",
        endpoint,
        httpStatus: 400,
        timestamp,
        requestPayload: {
          caption: req.text,
          mediaType: req.mediaType,
          media: summarizeMedia(req.mediaUrl, req.mediaName),
        },
        responseBody: {
          error: {
            message:
              "Instagram Graph API fetches media from a publicly reachable HTTPS URL. Localhost / inline data URIs cannot be fetched by Meta servers. Paste a public HTTPS image/video URL (or host the app on a public HTTPS domain).",
          },
        },
        error:
          "Instagram live API requires a public HTTPS media URL (Meta servers cannot fetch localhost data URIs).",
      };
    }
  }

  const containerParams = new URLSearchParams({
    caption: req.text,
    access_token: token,
  });
  if (req.mediaType === "video") {
    containerParams.set("media_type", "REELS");
    containerParams.set("video_url", resolvedMediaUrl);
  } else {
    containerParams.set("image_url", resolvedMediaUrl);
  }

  const containerRes = await fetch(endpoint, {
    method: "POST",
    body: containerParams,
  });
  const containerJson = (await containerRes.json()) as Record<string, unknown>;
  if (!containerRes.ok || !containerJson.id) {
    return {
      platform: "instagram",
      success: false,
      mode: "live-api",
      endpoint,
      httpStatus: containerRes.status,
      timestamp,
      requestPayload: {
        caption: req.text,
        mediaType: req.mediaType,
        mediaUrl: resolvedMediaUrl,
      },
      responseBody: containerJson,
      error: extractApiError(
        containerJson,
        "Failed to create Instagram media container."
      ),
    };
  }

  try {
    await waitForIgContainerReady(graphBase, String(containerJson.id), token);
  } catch (err) {
    return {
      platform: "instagram",
      success: false,
      mode: "live-api",
      endpoint,
      httpStatus: 400,
      timestamp,
      requestPayload: { creation_id: containerJson.id },
      responseBody: { error: err instanceof Error ? err.message : "Media error" },
      error:
        err instanceof Error
          ? err.message
          : "Instagram media container failed processing.",
    };
  }

  const publishEndpoint = `${graphBase}/${igUserId}/media_publish`;
  const publishRes = await fetch(publishEndpoint, {
    method: "POST",
    body: new URLSearchParams({
      creation_id: String(containerJson.id),
      access_token: token,
    }),
  });
  const publishJson = (await publishRes.json()) as Record<string, unknown>;

  let permalink: string | undefined;
  if (publishRes.ok && publishJson.id) {
    try {
      const pUrl = new URL(`${graphBase}/${String(publishJson.id)}`);
      pUrl.searchParams.set("fields", "permalink");
      pUrl.searchParams.set("access_token", token);
      const pRes = await fetch(pUrl);
      if (pRes.ok) {
        const pJson = (await pRes.json()) as { permalink?: string };
        permalink = pJson.permalink;
      }
    } catch {
      // Ignore permalink lookup failure
    }
  }

  return {
    platform: "instagram",
    success: publishRes.ok,
    mode: "live-api",
    endpoint: publishEndpoint,
    httpStatus: publishRes.status,
    postId: publishJson.id ? String(publishJson.id) : undefined,
    permalink,
    timestamp,
    requestPayload: {
      creation_id: containerJson.id,
      caption: req.text,
      mediaType: req.mediaType,
    },
    responseBody: publishJson,
    error: publishRes.ok
      ? undefined
      : extractApiError(publishJson, "Instagram media publish failed."),
  };
}

async function publishToFacebookLive(
  req: SocialPublishRequest,
  token: string,
  pageId: string
): Promise<SocialPublishResult> {
  const timestamp = new Date().toISOString();
  const hasMedia = req.mediaType !== "no-image" && Boolean(req.mediaUrl);
  const isDataUri = Boolean(req.mediaUrl?.startsWith("data:"));

  const endpoint =
    req.mediaType === "image" && hasMedia
      ? `https://graph.facebook.com/v21.0/${pageId}/photos`
      : req.mediaType === "video" && hasMedia
        ? `https://graph.facebook.com/v21.0/${pageId}/videos`
        : `https://graph.facebook.com/v21.0/${pageId}/feed`;

  let res: Response;

  if (hasMedia && req.mediaUrl && isDataUri) {
    const converted = dataUriToBlob(req.mediaUrl);
    if (!converted) {
      return {
        platform: "facebook",
        success: false,
        mode: "live-api",
        endpoint,
        httpStatus: 400,
        timestamp,
        requestPayload: {
          message: req.text,
          mediaType: req.mediaType,
          media: summarizeMedia(req.mediaUrl, req.mediaName),
        },
        responseBody: { error: "Invalid base64 media data URI." },
        error: "Invalid uploaded media encoding.",
      };
    }

    const form = new FormData();
    form.append("access_token", token);
    form.append(
      "source",
      converted.blob,
      req.mediaName || `upload.${converted.ext}`
    );
    if (req.mediaType === "video") {
      form.append("description", req.text);
    } else {
      form.append("caption", req.text);
    }
    res = await fetch(endpoint, { method: "POST", body: form });
  } else {
    const body = new URLSearchParams({ access_token: token });
    if (req.mediaType === "image" && req.mediaUrl) {
      body.set("url", req.mediaUrl);
      body.set("caption", req.text);
    } else if (req.mediaType === "video" && req.mediaUrl) {
      body.set("file_url", req.mediaUrl);
      body.set("description", req.text);
    } else {
      body.set("message", req.text);
    }
    res = await fetch(endpoint, { method: "POST", body });
  }

  const json = (await res.json()) as Record<string, unknown>;
  const postId = json.post_id
    ? String(json.post_id)
    : json.id
      ? String(json.id)
      : undefined;

  return {
    platform: "facebook",
    success: res.ok,
    mode: "live-api",
    endpoint,
    httpStatus: res.status,
    postId,
    permalink: postId ? `https://www.facebook.com/${postId}` : undefined,
    timestamp,
    requestPayload: {
      message: req.text,
      mediaType: req.mediaType,
      media: summarizeMedia(req.mediaUrl, req.mediaName),
    },
    responseBody: json,
    error: res.ok
      ? undefined
      : extractApiError(json, "Facebook Graph API request failed."),
  };
}

async function publishToTwitterLive(
  req: SocialPublishRequest,
  bearerToken: string,
  username?: string
): Promise<SocialPublishResult> {
  const endpoint = "https://api.x.com/2/tweets";
  const timestamp = new Date().toISOString();
  const text = req.text.slice(0, PLATFORM_CONFIG.twitter.maxChars);

  const payload: { text: string; media?: { media_ids: string[] } } = { text };

  if (req.mediaType !== "no-image" && req.mediaUrl) {
    if (req.mediaType === "video") {
      return {
        platform: "twitter",
        success: false,
        mode: "live-api",
        endpoint,
        httpStatus: 400,
        timestamp,
        requestPayload: { text, mediaType: req.mediaType },
        responseBody: {
          error:
            "X API v2 direct video chunked upload is not enabled in this endpoint; switch X to 'image' or 'no-image'.",
        },
        error:
          "X live posting currently supports text or image uploads (switch X media type to image or no-image).",
      };
    }

    let mediaBlob: Blob | null = null;
    let fileName = req.mediaName || "image.png";

    if (req.mediaUrl.startsWith("data:")) {
      const converted = dataUriToBlob(req.mediaUrl);
      if (converted) {
        mediaBlob = converted.blob;
        if (!req.mediaName) fileName = `upload.${converted.ext}`;
      }
    } else if (/^https?:\/\//i.test(req.mediaUrl)) {
      const mediaFetch = await fetch(req.mediaUrl);
      if (mediaFetch.ok) {
        const arr = await mediaFetch.arrayBuffer();
        const ct = mediaFetch.headers.get("content-type") || "image/png";
        mediaBlob = new Blob([arr], { type: ct });
      }
    }

    if (!mediaBlob) {
      return {
        platform: "twitter",
        success: false,
        mode: "live-api",
        endpoint: "https://api.x.com/2/media/upload",
        httpStatus: 400,
        timestamp,
        requestPayload: { text, mediaType: req.mediaType },
        responseBody: { error: "Could not read image bytes for X media upload." },
        error: "Could not prepare image for X media upload.",
      };
    }

    const uploadForm = new FormData();
    uploadForm.append("media", mediaBlob, fileName);
    uploadForm.append("media_category", "tweet_image");

    const uploadRes = await fetch("https://api.x.com/2/media/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
      body: uploadForm,
    });
    const uploadJson = (await uploadRes.json()) as Record<string, unknown> & {
      data?: { id?: string };
    };

    if (!uploadRes.ok || !uploadJson.data?.id) {
      return {
        platform: "twitter",
        success: false,
        mode: "live-api",
        endpoint: "https://api.x.com/2/media/upload",
        httpStatus: uploadRes.status,
        timestamp,
        requestPayload: {
          text,
          mediaType: req.mediaType,
          media: summarizeMedia(req.mediaUrl, req.mediaName),
        },
        responseBody: uploadJson,
        error: extractApiError(
          uploadJson,
          "X media upload failed (ensure your X OAuth app has the media.write scope)."
        ),
      };
    }

    payload.media = { media_ids: [uploadJson.data.id] };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${bearerToken}`,
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json()) as Record<string, unknown> & {
    data?: { id?: string };
  };
  const tweetId = json.data?.id;

  return {
    platform: "twitter",
    success: res.ok,
    mode: "live-api",
    endpoint,
    httpStatus: res.status,
    postId: tweetId,
    permalink: tweetId
      ? username
        ? `https://x.com/${username}/status/${tweetId}`
        : `https://x.com/i/web/status/${tweetId}`
      : undefined,
    timestamp,
    requestPayload: {
      ...payload,
      mediaType: req.mediaType,
    },
    responseBody: json,
    warning:
      req.text.length > PLATFORM_CONFIG.twitter.maxChars
        ? "Text exceeded 280 characters and was trimmed for X."
        : undefined,
    error: res.ok
      ? undefined
      : extractApiError(json, "X API v2 request failed."),
  };
}

function unauthenticatedResult(platform: PlatformId): SocialPublishResult {
  const label = PLATFORM_CONFIG[platform].name;
  return {
    platform,
    success: false,
    mode: "live-api",
    endpoint: `/api/social/${platform}`,
    httpStatus: 401,
    timestamp: new Date().toISOString(),
    requestPayload: { platform },
    responseBody: {
      error: `${label} account is not logged in.`,
    },
    error: `${label} is not connected. Log in to ${label} in the Connected Accounts pane before posting.`,
  };
}

export async function publishToPlatform(
  req: SocialPublishRequest,
  options?: PublishPlatformOptions
): Promise<SocialPublishResult> {
  if (!req.text.trim()) {
    return {
      platform: req.platform,
      success: false,
      mode: "live-api",
      endpoint: `/api/social/${req.platform}`,
      httpStatus: 400,
      timestamp: new Date().toISOString(),
      requestPayload: { platform: req.platform, mediaType: req.mediaType },
      responseBody: { error: "Post text cannot be empty." },
      error: "Post text cannot be empty.",
    };
  }

  const creds = req.credentials ?? {};
  const sessionAuth = options?.auth?.[req.platform];

  if (req.platform === "instagram") {
    const token =
      sessionAuth?.token ||
      creds.instagramAccessToken ||
      process.env.INSTAGRAM_ACCESS_TOKEN;
    const bizId =
      sessionAuth?.accountId ||
      creds.instagramBusinessId ||
      process.env.INSTAGRAM_BUSINESS_ID;
    if (!token || !bizId) {
      return unauthenticatedResult("instagram");
    }
    return publishToInstagramLive(
      req,
      token,
      bizId,
      sessionAuth?.apiBase ?? "facebook",
      options?.publicOrigin
    );
  }

  if (req.platform === "facebook") {
    const token =
      sessionAuth?.token ||
      creds.facebookPageToken ||
      process.env.FACEBOOK_PAGE_TOKEN;
    const pageId =
      sessionAuth?.accountId ||
      creds.facebookPageId ||
      process.env.FACEBOOK_PAGE_ID;
    if (!token || !pageId) {
      return unauthenticatedResult("facebook");
    }
    return publishToFacebookLive(req, token, pageId);
  }

  if (req.platform === "twitter") {
    const bearer =
      sessionAuth?.token ||
      creds.twitterBearerToken ||
      process.env.TWITTER_BEARER_TOKEN;
    if (!bearer) {
      return unauthenticatedResult("twitter");
    }
    return publishToTwitterLive(req, bearer, sessionAuth?.username);
  }

  return unauthenticatedResult(req.platform);
}
