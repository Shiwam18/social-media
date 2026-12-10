import { NextRequest, NextResponse } from "next/server";
import { assistPostText } from "@/lib/ai-engine";
import { ApiCredentials } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      source?: "initial-text" | "caption" | "image";
      initialText?: string;
      captionHint?: string;
      imageSummary?: string;
      imageDataUrl?: string;
      tone?: string;
      credentials?: Partial<ApiCredentials>;
    };

    const source = body.source ?? "initial-text";
    const result = await assistPostText({
      source,
      initialText: body.initialText,
      captionHint: body.captionHint,
      imageSummary: body.imageSummary,
      imageDataUrl: body.imageDataUrl,
      tone: body.tone,
      credentials: body.credentials,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate post text." },
      { status: 500 }
    );
  }
}
