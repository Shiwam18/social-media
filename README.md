# Onepost — Multi-Platform Social Publisher

**Onepost** is a Next.js application for logging into **Instagram**, **Facebook**, and **X (Twitter)** and publishing posts across all selected accounts in a single click—using either **AI mode** (write once, generate tailored captions + sized visuals) or **Manual mode** (custom uploads, URLs, or text-only posts with optional inline AI polish).

Live deployment: `https://social-media-wheat-seven.vercel.app`  
Privacy policy: `/privacy-policy`

---

## Quick Start

### 1. Environment Variables (`.env.local` or Vercel)

Create `.env.local` in the project root (or add these in **Vercel → Project Settings → Environment Variables**):

```env
# Database (Neon PostgreSQL) — persists OAuth sessions, temporary IG media, and publish logs
NEON_DB_URL=postgresql://...

# Session encryption secret (generate with: openssl rand -hex 32)
SESSION_SECRET=replace-with-a-random-32-char-secret

# Meta OAuth (Facebook Pages + linked Instagram Business/Creator accounts)
META_APP_ID=
META_APP_SECRET=
# Optional: only needed if your Meta App uses "Facebook Login for Business"
META_LOGIN_CONFIG_ID=

# Direct Instagram Login (recommended for Instagram Business/Creator accounts)
INSTAGRAM_APP_ID=
INSTAGRAM_APP_SECRET=

# X (Twitter) OAuth 2.0
TWITTER_CLIENT_ID=
TWITTER_CLIENT_SECRET=

# Optional AI Keys (can also be entered in the UI under "AI Keys")
# OPENAI_API_KEY is used for DALL-E 3 image generation + GPT-4o mini copy
OPENAI_API_KEY=
# GEMINI_API_KEY is used for Gemini 2.0 Flash text/caption generation
GEMINI_API_KEY=
```

### 2. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Run with Docker

```bash
docker compose up --build
```

This builds the standalone Next.js production image from `Dockerfile` and starts the app on port `3000` using `.env.local`.

---

## OAuth Callback URLs (Meta, Instagram & X Developer Portals)

Register the callback URLs that match your environment (`http://localhost:3000` for local dev or `https://social-media-wheat-seven.vercel.app` for production):

| Platform | Callback / Redirect URI |
| :--- | :--- |
| **Meta (Facebook & IG Business)** | `<ORIGIN>/api/auth/meta/callback` |
| **Instagram Login** | `<ORIGIN>/api/auth/instagram/callback` |
| **X (Twitter)** | `<ORIGIN>/api/auth/twitter/callback` |

Also set your **Privacy Policy URL** in Meta / X developer portals to:
`<ORIGIN>/privacy-policy`

---

## How to Log In & Connect Your Accounts

1. Open the **Connected accounts** pane on the right side of the studio (or click **`X accounts connected`** in the top-right header).
2. Connect each platform using **either**:
   - **OAuth Login:** Click **Log in with Instagram**, **Log in with Facebook**, or **Log in with X**.
     - If multiple Facebook Pages are found on your Meta account, choose which Page (and linked Instagram Business account) to post from directly in the pane.
   - **Direct Access Token:** Click **connect with access token** / **Or paste an Access Token directly** inside any platform card to verify an existing token live against the Meta or X API.
   - *(Optional)* Expand **OAuth App Setup (Client ID & Secret)** in the pane if you want to save OAuth App credentials in your encrypted browser session instead of `.env.local`.

---

## How to Post to All Platforms in One Click

### Option 1: AI Mode
1. Make sure **AI mode** is selected in the top toggle.
2. Enter what you want to post in **What should the post say?**.
3. Select target platforms under **Post to** (`Instagram`, `Facebook`, `X`) and pick a **Tone**.
4. *(Optional)* Click **AI Keys** in the header to add an `OPENAI_API_KEY` (for real **DALL·E 3** images + **GPT-4o mini** captions) or `GEMINI_API_KEY` (for **Gemini 2.0 Flash** captions). Without an AI key, the built-in studio generates styled PNG cards and captions automatically.
5. Click **Generate for N accounts →**.
6. Review or edit the master caption and per-platform captions, or discard any platform you don't want.
7. Click **Preview & Post**, inspect the final cards, and click **Publish to N Accounts** to send live requests simultaneously.

### Option 2: Manual Mode
1. Switch the top toggle to **Manual mode**.
2. Under **1. Accounts & Media Type**, enable each platform you want (`Instagram`, `Facebook`, `X`) and choose `image`, `video`, or `no-image`.
3. Upload a file or paste a public HTTPS media URL (you can click **Sync media to enabled accounts** to reuse one upload across platforms).
4. Under **2. Write Post**, write your post text—or use **From Initial Text**, **From Caption**, or **From Uploaded Image** to polish copy inline.
5. Click **Publish to N accounts →**.

---

## Platform Media Notes

- **Instagram:** Instagram Graph API requires an image or video (text-only posts are rejected) and requires Meta's servers to fetch a publicly reachable `https://` URL. When deployed on a public HTTPS domain with `NEON_DB_URL` configured, uploaded/AI images are hosted temporarily at `/api/media/[id]` via Neon so Instagram can fetch them automatically. On `http://localhost`, paste a public HTTPS `image_url`/`video_url`.
- **Facebook:** Supports text-only posts, public media URLs, and direct binary uploads (`multipart/form-data`) from local files or AI-generated PNGs.
- **X (Twitter):** Supports text posts (up to 280 chars) and image uploads (`api.x.com/2/media/upload` + `api.x.com/2/tweets`). Requires the `media.write` scope on your X OAuth app when attaching images.

---

## Useful Scripts

- `npm run dev` — Start local development server
- `npm run lint` — Run ESLint
- `npm run build` — Create production Next.js build
- `npm run start` — Start production Next.js server
