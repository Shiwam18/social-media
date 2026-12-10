import {
  ApiCredentials,
  GeneratedCampaign,
  GeneratedPlatformAsset,
  PLATFORM_CONFIG,
  PlatformId,
} from "./types";

interface Palette {
  bg1: string;
  bg2: string;
  accent: string;
  accentSoft: string;
  text: string;
  subtext: string;
}

const TONE_PALETTES: Record<string, Palette> = {
  inspiring: {
    bg1: "#0f172a",
    bg2: "#312e81",
    accent: "#38bdf8",
    accentSoft: "#a855f7",
    text: "#f8fafc",
    subtext: "#cbd5e1",
  },
  bold: {
    bg1: "#18181b",
    bg2: "#7f1d1d",
    accent: "#fb7185",
    accentSoft: "#f59e0b",
    text: "#fafafa",
    subtext: "#e4e4e7",
  },
  minimal: {
    bg1: "#f8fafc",
    bg2: "#e2e8f0",
    accent: "#0f172a",
    accentSoft: "#6366f1",
    text: "#0f172a",
    subtext: "#475569",
  },
  playful: {
    bg1: "#1e1b4b",
    bg2: "#047857",
    accent: "#34d399",
    accentSoft: "#f472b6",
    text: "#ffffff",
    subtext: "#d1fae5",
  },
  professional: {
    bg1: "#090d16",
    bg2: "#1e3a5f",
    accent: "#60a5fa",
    accentSoft: "#2dd4bf",
    text: "#f1f5f9",
    subtext: "#94a3b8",
  },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxCharsPerLine - 1))}…`;
  }
  return lines;
}

function extractKeywords(prompt: string): string[] {
  const stopWords = new Set([
    "about", "after", "around", "create", "for", "from", "have", "into", "just",
    "make", "more", "post", "share", "that", "their", "this", "want", "with", "your",
    "announcing", "announcement", "launch", "launching", "new",
  ]);
  const tokens = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  return Array.from(new Set(tokens)).slice(0, 4);
}

function buildHashtags(prompt: string, tone: string, platform: PlatformId): string[] {
  const keywords = extractKeywords(prompt).map(
    (k) => `#${k.charAt(0).toUpperCase()}${k.slice(1)}`
  );
  const defaults = ["#LaunchDay", "#CreativeStudio", "#SocialPulse"];
  const combined = Array.from(new Set([...keywords, ...defaults]));
  if (platform === "twitter") return combined.slice(0, 2);
  if (platform === "facebook") return combined.slice(0, 3);
  return combined.slice(0, tone === "minimal" ? 3 : 5);
}

function buildSvgArtwork(params: {
  platform: PlatformId;
  prompt: string;
  tone: string;
  modelName: string;
}): string {
  const { platform, prompt, tone, modelName } = params;
  const meta = PLATFORM_CONFIG[platform];
  const { width, height } = meta;
  const palette = TONE_PALETTES[tone] ?? TONE_PALETTES.inspiring;
  const seed = hashSeed(`${prompt}:${platform}:${tone}`);

  const cx1 = Math.round((0.2 + ((seed % 30) / 100)) * width);
  const cy1 = Math.round((0.22 + (((seed >> 4) % 25) / 100)) * height);
  const cx2 = Math.round((0.72 + (((seed >> 8) % 20) / 100)) * width);
  const cy2 = Math.round((0.68 + (((seed >> 12) % 22) / 100)) * height);
  const r1 = Math.round(Math.min(width, height) * 0.42);
  const r2 = Math.round(Math.min(width, height) * 0.34);

  const isPortrait = height > width;
  const headlineSize = isPortrait ? 64 : 52;
  const maxLineChars = isPortrait ? 20 : 32;
  const headlineLines = wrapLines(prompt || "Next-Gen Creative Release", maxLineChars, 3);
  const headlineStartY = isPortrait ? Math.round(height * 0.44) : Math.round(height * 0.43);
  const lineHeight = Math.round(headlineSize * 1.22);

  const badgeX = 64;
  const badgeY = 64;
  const footerY = height - 64;

  // Different visual motif per AI model / platform
  const motif =
    platform === "instagram"
      ? `<rect x="${width - 280}" y="64" width="216" height="216" rx="48" fill="none" stroke="${palette.accent}" stroke-opacity="0.35" stroke-width="3"/>
         <rect x="${width - 245}" y="99" width="146" height="146" rx="32" fill="${palette.accentSoft}" fill-opacity="0.16"/>`
      : platform === "facebook"
        ? `<path d="M ${width - 340} 0 L ${width} 0 L ${width} ${height} L ${width - 180} ${height} Z" fill="${palette.accent}" fill-opacity="0.09"/>
           <circle cx="${width - 150}" cy="${Math.round(height * 0.5)}" r="120" fill="none" stroke="${palette.accentSoft}" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="10 10"/>`
        : `<polygon points="${width - 380},${height} ${width},${Math.round(height * 0.25)} ${width},${height}" fill="${palette.accent}" fill-opacity="0.16"/>
           <line x1="64" y1="${headlineStartY - 56}" x2="220" y2="${headlineStartY - 56}" stroke="${palette.accent}" stroke-width="6" stroke-linecap="round"/>`;

  const tspanXml = headlineLines
    .map(
      (line, idx) =>
        `<tspan x="64" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg-${platform}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.bg1}"/>
      <stop offset="100%" stop-color="${palette.bg2}"/>
    </linearGradient>
    <radialGradient id="orb1-${platform}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orb2-${platform}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${palette.accentSoft}" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="${palette.accentSoft}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid-${platform}" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="${palette.text}" stroke-opacity="0.05" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg-${platform})"/>
  <rect width="${width}" height="${height}" fill="url(#grid-${platform})"/>
  <circle cx="${cx1}" cy="${cy1}" r="${r1}" fill="url(#orb1-${platform})"/>
  <circle cx="${cx2}" cy="${cy2}" r="${r2}" fill="url(#orb2-${platform})"/>
  ${motif}
  <rect x="${badgeX}" y="${badgeY}" width="320" height="44" rx="22" fill="${palette.text}" fill-opacity="0.1" stroke="${palette.text}" stroke-opacity="0.22"/>
  <text x="${badgeX + 22}" y="${badgeY + 28}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="600" fill="${palette.accent}">${escapeXml(meta.name.toUpperCase())} · ${width}×${height}</text>
  <text x="64" y="${headlineStartY}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="${headlineSize}" font-weight="800" letter-spacing="-0.02em" fill="${palette.text}">${tspanXml}</text>
  <text x="64" y="${footerY - 30}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="500" fill="${palette.subtext}">Generated by ${escapeXml(modelName)}</text>
  <text x="64" y="${footerY + 2}" font-family="monospace" font-size="18" fill="${palette.accent}">${escapeXml(meta.aspectLabel)} · ${escapeXml(tone.toUpperCase())} EDITION</text>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;
}

function buildLocalCopy(prompt: string, tone: string): {
  masterParagraph: string;
  captions: Record<PlatformId, string>;
} {
  const cleanPrompt = prompt.trim();
  const openers: Record<string, string> = {
    inspiring: "Big ideas start with a single bold step.",
    bold: "Stop scrolling — this changes the game.",
    minimal: "Designed with intention. Built to stand out.",
    playful: "Okay, we could not keep this under wraps any longer!",
    professional: "Proud to share our latest milestone with the community.",
  };
  const opener = openers[tone] ?? openers.inspiring;

  const masterParagraph = `${opener} ${cleanPrompt.charAt(0).toUpperCase()}${cleanPrompt.slice(1)}${cleanPrompt.endsWith(".") || cleanPrompt.endsWith("!") ? "" : "."} Crafted for creators and teams ready to move faster without compromising quality. Tell us what you think below!`;

  const igHashtags = buildHashtags(cleanPrompt, tone, "instagram").join(" ");
  const fbHashtags = buildHashtags(cleanPrompt, tone, "facebook").join(" ");
  const xHashtags = buildHashtags(cleanPrompt, tone, "twitter").join(" ");

  const xBase = `${opener} ${cleanPrompt}`;
  const maxXBody = 280 - xHashtags.length - 1;
  const xTrimmed =
    xBase.length > maxXBody ? `${xBase.slice(0, Math.max(0, maxXBody - 1)).trimEnd()}…` : xBase;

  return {
    masterParagraph,
    captions: {
      instagram: `${masterParagraph}\n\n${igHashtags}`,
      facebook: `${masterParagraph}\n\nLearn more and share your thoughts in the comments. ${fbHashtags}`,
      twitter: `${xTrimmed} ${xHashtags}`.trim(),
    },
  };
}

async function tryOpenAICopy(
  prompt: string,
  tone: string,
  apiKey: string
): Promise<{ masterParagraph: string; captions: Record<PlatformId, string> } | null> {
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a social media copywriter. Return strict JSON with keys: masterParagraph (string), instagram (string), facebook (string), twitter (string, strictly under 275 chars including hashtags).",
          },
          {
            role: "user",
            content: `Topic: ${prompt}\nTone: ${tone}\nCreate one cohesive master paragraph and platform-tailored versions for Instagram, Facebook, and X (Twitter).`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed.masterParagraph || !parsed.instagram || !parsed.facebook || !parsed.twitter) {
      return null;
    }
    return {
      masterParagraph: parsed.masterParagraph,
      captions: {
        instagram: parsed.instagram,
        facebook: parsed.facebook,
        twitter: parsed.twitter.slice(0, 280),
      },
    };
  } catch {
    return null;
  }
}

async function tryOpenAIImage(
  prompt: string,
  platform: PlatformId,
  apiKey: string
): Promise<string | null> {
  const size = platform === "instagram" ? "1024x1792" : "1792x1024";
  const styleHint = PLATFORM_CONFIG[platform].aiStyle;
  try {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt: `${prompt}. Visual style for ${PLATFORM_CONFIG[platform].name}: ${styleHint}. No garbled text.`,
        n: 1,
        size,
        response_format: "b64_json",
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = data.data?.[0]?.b64_json;
    return b64 ? `data:image/png;base64,${b64}` : null;
  } catch {
    return null;
  }
}

async function tryGeminiCopy(
  prompt: string,
  tone: string,
  apiKey: string
): Promise<{ masterParagraph: string; captions: Record<PlatformId, string> } | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Return ONLY valid JSON (no markdown fences) with keys masterParagraph, instagram, facebook, twitter (twitter <= 275 chars). Topic: ${prompt}. Tone: ${tone}.`,
                },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const cleaned = raw.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, string>;
    if (!parsed.masterParagraph || !parsed.instagram || !parsed.facebook || !parsed.twitter) {
      return null;
    }
    return {
      masterParagraph: parsed.masterParagraph,
      captions: {
        instagram: parsed.instagram,
        facebook: parsed.facebook,
        twitter: parsed.twitter.slice(0, 280),
      },
    };
  } catch {
    return null;
  }
}

export async function generateCampaign(params: {
  prompt: string;
  tone: string;
  platforms: PlatformId[];
  credentials?: Partial<ApiCredentials>;
}): Promise<GeneratedCampaign> {
  const { prompt, tone, platforms, credentials } = params;
  const openaiKey = credentials?.openaiApiKey || process.env.OPENAI_API_KEY;
  const geminiKey = credentials?.geminiApiKey || process.env.GEMINI_API_KEY;

  let provider: GeneratedCampaign["provider"] = "built-in-studio";
  let copy = buildLocalCopy(prompt, tone);

  if (openaiKey) {
    const aiCopy = await tryOpenAICopy(prompt, tone, openaiKey);
    if (aiCopy) {
      copy = aiCopy;
      provider = "openai";
    }
  } else if (geminiKey) {
    const aiCopy = await tryGeminiCopy(prompt, tone, geminiKey);
    if (aiCopy) {
      copy = aiCopy;
      provider = "gemini";
    }
  }

  const allPlatforms: PlatformId[] = ["instagram", "facebook", "twitter"];
  const assetEntries = await Promise.all(
    allPlatforms.map(async (platform): Promise<[PlatformId, GeneratedPlatformAsset]> => {
      const meta = PLATFORM_CONFIG[platform];
      const liveImage =
        openaiKey && platforms.includes(platform)
          ? await tryOpenAIImage(prompt, platform, openaiKey)
          : null;

      const imageDataUrl =
        liveImage ??
        buildSvgArtwork({
          platform,
          prompt,
          tone,
          modelName: meta.aiModel,
        });

      return [
        platform,
        {
          platform,
          modelUsed: liveImage ? `${meta.aiModel} (Live API)` : meta.aiModel,
          width: meta.width,
          height: meta.height,
          aspectLabel: meta.aspectLabel,
          imageDataUrl,
          caption: copy.captions[platform],
          hashtags: buildHashtags(prompt, tone, platform),
          discarded: !platforms.includes(platform),
        },
      ];
    })
  );

  return {
    id: `camp_${Date.now()}`,
    prompt,
    tone,
    masterParagraph: copy.masterParagraph,
    assets: Object.fromEntries(assetEntries) as Record<PlatformId, GeneratedPlatformAsset>,
    provider,
    createdAt: new Date().toISOString(),
  };
}

export async function assistPostText(params: {
  source: "initial-text" | "caption" | "image";
  initialText?: string;
  captionHint?: string;
  imageSummary?: string;
  imageDataUrl?: string;
  tone?: string;
  credentials?: Partial<ApiCredentials>;
}): Promise<{ text: string; provider: string }> {
  const {
    source,
    initialText = "",
    captionHint = "",
    imageSummary = "",
    imageDataUrl,
    tone = "engaging",
    credentials,
  } = params;

  const openaiKey = credentials?.openaiApiKey || process.env.OPENAI_API_KEY;
  const geminiKey = credentials?.geminiApiKey || process.env.GEMINI_API_KEY;

  const contextPrompt =
    source === "image"
      ? `Write a social media post based on the uploaded image. Image details: ${imageSummary || "uploaded visual asset"}. Caption hint: ${captionHint || "none"}. Initial draft: ${initialText || "none"}.`
      : source === "caption"
        ? `Write a full engaging social media post from this short caption/topic: "${captionHint || initialText}".`
        : `Polish and expand this initial draft into a ready-to-publish social media post: "${initialText}".`;

  if (openaiKey) {
    try {
      const contentParts: Array<Record<string, unknown>> = [
        { type: "text", text: `${contextPrompt} Tone: ${tone}. Keep it concise (under 260 chars if possible) with 2-3 relevant hashtags.` },
      ];
      if (source === "image" && imageDataUrl?.startsWith("data:image/")) {
        contentParts.push({
          type: "image_url",
          image_url: { url: imageDataUrl },
        });
      }
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: "Return only the final social media post text." },
            { role: "user", content: contentParts },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { text, provider: "OpenAI GPT-4o mini" };
      }
    } catch {
      // Fall back to built-in assistant
    }
  }

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `${contextPrompt} Tone: ${tone}. Return only the ready-to-post social paragraph with 2-3 hashtags.`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { text, provider: "Gemini 2.0 Flash" };
      }
    } catch {
      // Fall back to built-in assistant
    }
  }

  // Built-in deterministic/context-aware post generator
  const seedText = (captionHint || initialText || imageSummary || "our newest release").trim();
  const hashtags = buildHashtags(seedText, tone, "facebook").join(" ");

  if (source === "image") {
    const visualNote = imageSummary
      ? `Capturing the vibe (${imageSummary})`
      : "Fresh off the studio roll";
    const extra = captionHint || initialText;
    const body = extra
      ? `${visualNote} — ${extra}. Swipe in, take a closer look, and let us know your favorite detail!`
      : `${visualNote} — bringing new energy to your feed today. What caught your eye first?`;
    return {
      text: `${body} ${hashtags}`.trim(),
      provider: "Built-in Vision & Copy Assistant",
    };
  }

  if (source === "caption") {
    return {
      text: `✨ ${seedText.charAt(0).toUpperCase()}${seedText.slice(1)} — built to spark conversation and deliver real value from day one. Drop your thoughts below! ${hashtags}`.trim(),
      provider: "Built-in Caption Assistant",
    };
  }

  const base = initialText.trim() || "Excited to share something new with you all today";
  return {
    text: `${base.charAt(0).toUpperCase()}${base.slice(1)}${base.endsWith(".") || base.endsWith("!") ? "" : "."} Ready to hear what you think — join the conversation! ${hashtags}`.trim(),
    provider: "Built-in Draft Polisher",
  };
}
