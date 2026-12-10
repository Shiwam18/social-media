export async function ensureRasterImageDataUrl(
  mediaUrl?: string
): Promise<{ url?: string; convertedToPng: boolean }> {
  if (!mediaUrl || !mediaUrl.startsWith("data:image/svg+xml")) {
    return { url: mediaUrl, convertedToPng: false };
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return { url: mediaUrl, convertedToPng: false };
  }

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to load SVG image"));
      img.src = mediaUrl;
    });

    const width = img.naturalWidth || 1080;
    const height = img.naturalHeight || 1080;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { url: mediaUrl, convertedToPng: false };

    ctx.drawImage(img, 0, 0, width, height);
    return {
      url: canvas.toDataURL("image/png"),
      convertedToPng: true,
    };
  } catch {
    return { url: mediaUrl, convertedToPng: false };
  }
}
