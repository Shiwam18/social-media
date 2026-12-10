import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ai: {
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    },
    platforms: {
      instagramConfigured: Boolean(
        process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_BUSINESS_ID
      ),
      facebookConfigured: Boolean(
        process.env.FACEBOOK_PAGE_TOKEN && process.env.FACEBOOK_PAGE_ID
      ),
      twitterConfigured: Boolean(process.env.TWITTER_BEARER_TOKEN),
    },
  });
}
