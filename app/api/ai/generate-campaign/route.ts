import { NextRequest, NextResponse } from "next/server";
import { generateCampaign } from "@/lib/ai-engine";
import { ApiCredentials, PlatformId } from "@/lib/types";

const VALID_PLATFORMS = new Set<PlatformId>(["instagram", "facebook", "twitter"]);

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      prompt?: string;
      tone?: string;
      platforms?: PlatformId[];
      credentials?: Partial<ApiCredentials>;
    };

    const prompt = body.prompt?.trim() ?? "";
    if (!prompt) {
      return NextResponse.json(
        { error: "Please describe what you want to post." },
        { status: 400 }
      );
    }

    const platforms = (body.platforms ?? ["instagram", "facebook", "twitter"]).filter(
      (p): p is PlatformId => VALID_PLATFORMS.has(p)
    );
    if (platforms.length === 0) {
      return NextResponse.json(
        { error: "Select at least one platform to generate for." },
        { status: 400 }
      );
    }

    const campaign = await generateCampaign({
      prompt,
      tone: body.tone ?? "inspiring",
      platforms,
      credentials: body.credentials,
    });

    return NextResponse.json(campaign, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate campaign." },
      { status: 500 }
    );
  }
}
