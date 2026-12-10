export interface AnalyzedMedia {
  dataUrl: string;
  name: string;
  mime: string;
  summary: string;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export async function analyzeUploadedMedia(file: File): Promise<AnalyzedMedia> {
  const dataUrl = await readFileAsDataUrl(file);
  const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");

  if (!file.type.startsWith("image/")) {
    return {
      dataUrl,
      name: file.name,
      mime: file.type,
      summary: `video clip "${baseName}" (${Math.max(1, Math.round(file.size / 1024))} KB)`,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 1080;
      const height = img.naturalHeight || 1080;
      const orientation =
        width > height ? "landscape" : height > width ? "portrait" : "square";

      let toneDesc = "balanced tones";
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, 24, 24);
          const pixels = ctx.getImageData(0, 0, 24, 24).data;
          let r = 0;
          let g = 0;
          let b = 0;
          const count = pixels.length / 4;
          for (let i = 0; i < pixels.length; i += 4) {
            r += pixels[i];
            g += pixels[i + 1];
            b += pixels[i + 2];
          }
          r /= count;
          g /= count;
          b /= count;
          const brightness = (r + g + b) / 3;
          const mood = brightness > 155 ? "bright" : brightness < 90 ? "moody" : "balanced";
          const warmth = r > b + 18 ? "warm-toned" : b > r + 18 ? "cool-toned" : "neutral";
          toneDesc = `${mood}, ${warmth} palette`;
        }
      } catch {
        // Ignore canvas errors on unusual formats
      }

      resolve({
        dataUrl,
        name: file.name,
        mime: file.type,
        summary: `${orientation} ${width}×${height} image "${baseName}" with a ${toneDesc}`,
      });
    };
    img.onerror = () => {
      resolve({
        dataUrl,
        name: file.name,
        mime: file.type,
        summary: `image "${baseName}"`,
      });
    };
    img.src = dataUrl;
  });
}
