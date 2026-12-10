# Onepost — Project Architecture

This document describes the architecture, data flows, security model, database schema, and deployment layout of **Onepost** (`social-poster`), built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **Tailwind CSS v4**, and **Neon Serverless PostgreSQL**.

---

## 1. High-Level System Diagram

```mermaid
flowchart TB
    subgraph Client["Browser (React 19 Client Components)"]
        UI["SocialStudio.tsx\n(Header, Mode Toggle, Layout)"]
        AI["AiModePanel.tsx\n(Prompt -> Campaign Review -> Preview)"]
        MAN["ManualModePanel.tsx\n(Per-platform Media + Inline AI Assist)"]
        LOGIN["SocialLoginPane.tsx\n(OAuth Buttons, Page Picker, Token Connect)"]
        RES["PublishResultsPanel.tsx\n(Live API Status, Links, JSON Inspector)"]
        RASTER["lib/client-publish.ts + lib/media-utils.ts\n(SVG -> PNG Rasterizer + Parallel Fetch)"]
    end

    subgraph Server["Next.js App Router API (app/api/*)"]
        AUTH["OAuth & Session Routes\n/api/auth/meta/*\n/api/auth/instagram/*\n/api/auth/twitter/*\n/api/auth/session"]
        AIAPI["AI Routes\n/api/ai/generate-campaign\n/api/ai/assist-text"]
        PUBAPI["Publish & History Routes\n/api/social/[platform]\n/api/social/history"]
        MEDIAAPI["Media Hosting Route\n/api/media/[id]"]
        STATUS["Status Route\n/api/status"]
    end

    subgraph Lib["Server Libraries (lib/*)"]
        SESSION["lib/auth-session.ts\n(AES-256-GCM Cookie + DB Session Store)"]
        PUBLISHER["lib/social-publishers.ts\n(Live Meta & X Publishers)"]
        AIE["lib/ai-engine.ts\n(OpenAI / Gemini / Built-in Card Generator)"]
        DB["lib/db.ts + lib/temp-media.ts + lib/publish-logs.ts\n(@neondatabase/serverless)"]
    end

    subgraph External["External Services"]
        NEON[("Neon PostgreSQL\nsocial_sessions\nmedia_objects\npublish_logs")]
        META["Meta / Instagram Graph API v21.0\n(graph.facebook.com / graph.instagram.com)"]
        XAPI["X API v2\n(api.x.com/2/tweets & /2/media/upload)"]
        LLM["OpenAI (GPT-4o mini, DALL-E 3)\nGoogle Gemini (Gemini 2.0 Flash)"]
    end

    UI --> AI & MAN & LOGIN & RES
    AI & MAN --> RASTER --> PUBAPI
    AI --> AIAPI
    MAN --> AIAPI
    LOGIN --> AUTH

    AUTH <--> SESSION <--> NEON
    AIAPI --> AIE --> LLM
    PUBAPI --> SESSION
    PUBAPI --> PUBLISHER
    PUBLISHER --> META & XAPI
    PUBLISHER --> DB --> NEON
    META -. fetches image_url .-> MEDIAAPI --> DB
```

---

## 2. Directory & File Structure

```text
app/
├── page.tsx                              # Entry page rendering <SocialStudio />
├── layout.tsx                            # Root layout, Geist fonts, metadata
├── globals.css                           # Tailwind v4 + warm cream (#F5F3EE) theme
├── privacy-policy/page.tsx               # Static Privacy Policy page (/privacy-policy)
└── api/
    ├── status/route.ts                   # Server env readiness (Neon DB, AI, platform tokens)
    ├── media/[id]/route.ts               # Serves temporary uploaded/AI media by ID
    ├── ai/
    │   ├── generate-campaign/route.ts    # Multi-platform AI copy + visual generation
    │   └── assist-text/route.ts          # Inline Manual Mode copy generator
    ├── auth/
    │   ├── session/route.ts              # GET session, POST token/OAuth setup/page select, DELETE logout
    │   ├── meta/login/route.ts           # Meta OAuth 2.0 redirect (supports config_id & target scopes)
    │   ├── meta/callback/route.ts        # Exchanges Meta code, fetches Pages + IG Business accounts
    │   ├── instagram/login/route.ts      # Direct Instagram Login (falls back to Meta Login if unset)
    │   ├── instagram/callback/route.ts   # Exchanges IG code for long-lived IG token & profile
    │   ├── twitter/login/route.ts        # X OAuth 2.0 PKCE (S256) authorization redirect
    │   └── twitter/callback/route.ts     # Exchanges X code + verifier, stores access & refresh tokens
    └── social/
        ├── [platform]/route.ts           # Live publish endpoint for instagram | facebook | twitter
        └── history/route.ts              # GET / DELETE persisted publish logs for current session

components/
├── SocialStudio.tsx                      # Top bar, mode switcher, grid layout, state coordination
├── SocialLoginPane.tsx                   # Persistent sidebar login panel (OAuth, tokens, app setup)
├── AiModePanel.tsx                       # AI prompt composer, platform selector, review & preview modal
├── ManualModePanel.tsx                   # Per-platform media uploader/URL + in-box AI text tools
├── PublishResultsPanel.tsx               # Live HTTP status, post links, payload/response JSON inspector
├── AccountSettingsModal.tsx              # Optional browser-local OpenAI & Gemini API key manager
└── PlatformIcons.tsx                     # SVG brand badges & UI icons

lib/
├── types.ts                              # Shared TypeScript interfaces & PLATFORM_CONFIG
├── db.ts                                 # Neon HTTP SQL client & idempotent DDL schema bootstrap
├── auth-session.ts                       # AES-256-GCM encryption, httpOnly cookies, Neon session persistence
├── oauth-helpers.ts                      # Request origin & redirect URL helpers
├── ai-engine.ts                          # OpenAI / Gemini integrations + built-in SVG generator
├── image-analyzer.ts                     # Client-side file reader & metadata summary
├── media-utils.ts                        # Browser canvas SVG -> PNG rasterizer
├── client-publish.ts                     # Parallel batch publish client helper
├── temp-media.ts                         # Temporary media storage (Neon DB primary, memory fallback)
├── publish-logs.ts                       # Publish log persistence (Neon DB)
└── social-publishers.ts                  # Live Instagram, Facebook, and X API v2 publishers
```

---

## 3. Core Flows

### A. Authentication & Session Security (`lib/auth-session.ts`)
1. **OAuth 2.0 Flows:**
   - **Meta / Facebook (`/api/auth/meta/*`):** Uses CSRF `state` stored in a short-lived `httpOnly` cookie (`sp_oauth_state_v1`), exchanges the authorization code, attempts long-lived token exchange, and fetches `/me/accounts` with linked `instagram_business_account` metadata. If multiple Pages exist, they are held in `sp_meta_pending_v1` until the user selects one in `SocialLoginPane`.
   - **Instagram Direct (`/api/auth/instagram/*`):** Uses `api.instagram.com/oauth/authorize` when `INSTAGRAM_APP_ID` + `INSTAGRAM_APP_SECRET` are configured; otherwise delegates seamlessly to `/api/auth/meta/login?target=instagram`.
   - **X / Twitter (`/api/auth/twitter/*`):** Uses OAuth 2.0 Authorization Code Flow with **PKCE (`S256`)** and `offline.access` + `media.write` scopes. Expired tokens are automatically refreshed in `app/api/social/[platform]/route.ts`.
2. **Token Storage & Encryption:**
   - Every token payload is encrypted with **AES-256-GCM** using a key derived from `SESSION_SECRET` (or `AUTH_SECRET`).
   - Browser identity is tracked via an opaque `httpOnly`, `sameSite=lax` session cookie (`sp_sid_v1`).
   - When `NEON_DB_URL` is configured, encrypted tokens are stored in Neon's `social_sessions` table (avoiding cookie size limits); otherwise they fall back to an encrypted cookie (`sp_social_tokens_v1`).
   - Raw social access tokens are never returned by `/api/auth/session`—only sanitized display metadata (`accountId`, `displayName`, `username`, `avatarUrl`, `authMethod`).

### B. One-Click Multi-Platform Publishing Pipeline
1. **Client Pre-flight & Rasterization (`AiModePanel` / `ManualModePanel` → `lib/client-publish.ts`):**
   - Verifies each selected platform has a connected account; if not, prompts the user and focuses `SocialLoginPane`.
   - Converts any AI-generated SVG (`data:image/svg+xml`) to PNG via `<canvas>` (`ensureRasterImageDataUrl` in `lib/media-utils.ts`) because social APIs require raster images.
   - Fires parallel `POST /api/social/[platform]` requests via `Promise.all`.
2. **Server Dispatch (`app/api/social/[platform]/route.ts` → `lib/social-publishers.ts`):**
   - Resolves credentials in priority order: **OAuth/verified session** → **request credentials** → **server environment variables**.
   - Returns HTTP `401` immediately if a platform is not connected (no simulation fallback).
   - **Facebook (`publishToFacebookLive`):** Sends `multipart/form-data` binary `source` for `data:` uploads or `url`/`file_url` for HTTPS links to `/{pageId}/photos` or `/videos`, or `message` to `/feed`.
   - **X (`publishToTwitterLive`):** Uploads image bytes to `https://api.x.com/2/media/upload` (`media_category=tweet_image`) when an image is attached, then creates the post at `https://api.x.com/2/tweets` (trimmed to 280 chars).
   - **Instagram (`publishToInstagramLive`):** Uses `graph.facebook.com/v21.0` or `graph.instagram.com/v21.0`. On a public `https://` origin (such as Vercel), `data:` images are saved to Neon (`media_objects`) and passed as `https://<origin>/api/media/<id>`. Polls container `status_code` before calling `media_publish`.
   - Records every result in Neon (`publish_logs`) via `recordPublishLog`.

---

## 4. Database Schema (Neon PostgreSQL)

Schema is bootstrapped automatically on first query by `ensureSchema()` in `lib/db.ts`:

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `social_sessions` | Encrypted per-session platform tokens | `(session_id, platform)` PK, `encrypted_payload`, `updated_at` |
| `media_objects` | Temporary public image storage for Instagram Graph API fetches (60-min TTL) | `id` PK, `mime`, `data_base64`, `expires_at` |
| `publish_logs` | Persistent publish activity & API debug payloads per session | `id` PK, `session_id`, `platform`, `success`, `http_status`, `post_id`, `permalink`, `request_payload`, `response_body`, `created_at` |

---

## 5. Deployment Targets

- **Vercel (Serverless):**
  - Uses `@neondatabase/serverless` over HTTPS so `/api/media/[id]`, OAuth sessions, and publish logs work consistently across stateless serverless invocations.
  - Requires `NEON_DB_URL`, `SESSION_SECRET`, and OAuth credentials in Vercel Environment Variables.
- **Docker (`Dockerfile` + `docker-compose.yml`):**
  - Multi-stage Node 22 Alpine build with `NEXT_OUTPUT_STANDALONE=1` (`output: "standalone"` in `next.config.ts`), running as non-root `nextjs` user on port `3000` with a `/api/status` healthcheck.
