import { ensureRasterImageDataUrl } from "./media-utils";
import { SocialPublishRequest, SocialPublishResult } from "./types";

export async function publishBatchToPlatforms(
  requests: SocialPublishRequest[]
): Promise<SocialPublishResult[]> {
  return Promise.all(
    requests.map(async (req): Promise<SocialPublishResult> => {
      try {
        let preparedReq = req;
        if (req.mediaType === "image" && req.mediaUrl?.startsWith("data:image/svg+xml")) {
          const raster = await ensureRasterImageDataUrl(req.mediaUrl);
          if (raster.convertedToPng && raster.url) {
            preparedReq = {
              ...req,
              mediaUrl: raster.url,
              mediaName: req.mediaName?.replace(/\.svg$/i, ".png") || `${req.platform}.png`,
            };
          }
        }

        const res = await fetch(`/api/social/${preparedReq.platform}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(preparedReq),
        });
        const data = (await res.json()) as SocialPublishResult;
        return data;
      } catch (err) {
        return {
          platform: req.platform,
          success: false,
          mode: "live-api",
          endpoint: `/api/social/${req.platform}`,
          httpStatus: 500,
          timestamp: new Date().toISOString(),
          requestPayload: { platform: req.platform, mediaType: req.mediaType },
          responseBody: {
            error: err instanceof Error ? err.message : "Network error",
          },
          error: err instanceof Error ? err.message : "Network error",
        };
      }
    })
  );
}
