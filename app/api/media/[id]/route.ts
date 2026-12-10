import { NextRequest, NextResponse } from "next/server";
import { getTempMedia } from "@/lib/temp-media";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const media = await getTempMedia(id);
  if (!media) {
    return NextResponse.json({ error: "Media not found or expired." }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      "Content-Type": media.mime,
      "Cache-Control": "public, max-age=300",
    },
  });
}
