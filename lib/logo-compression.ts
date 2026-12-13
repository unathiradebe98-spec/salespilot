export const LOGO_UPLOAD_LIMIT = 1024 * 1024;
export const MAX_SOURCE_LOGO_SIZE = 20 * 1024 * 1024;

export function formatFileSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + " MB"
    : Math.max(1, Math.round(bytes / 1024)) + " KB";
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("We couldn't prepare this image. Please choose another logo.")),
      type,
      quality,
    );
  });
}

/**
 * Compress a browser-selected logo to the storage limit.
 * Small files are left untouched. Large files are resized and exported as WebP,
 * with a white-backed JPEG fallback for browsers that cannot export WebP.
 */
export async function prepareLogo(file: File): Promise<File> {
  if (file.size <= LOGO_UPLOAD_LIMIT) return file;
  if (file.size > MAX_SOURCE_LOGO_SIZE) {
    throw new Error("This image is larger than 20 MB. Please choose a smaller logo file.");
  }

  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("We couldn't open this image. Please try another logo."));
      element.src = sourceUrl;
    });

    const maxDimension = 1800;
    let scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const qualities = [0.9, 0.84, 0.78, 0.72, 0.66, 0.6, 0.54];
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser couldn't prepare this image. Please try another logo.");

    for (let resizeAttempt = 0; resizeAttempt < 9; resizeAttempt += 1) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of qualities) {
        let blob = await canvasToBlob(canvas, "image/webp", quality);
        if (blob.type !== "image/webp" && blob.size > LOGO_UPLOAD_LIMIT) {
          context.save();
          context.globalCompositeOperation = "destination-over";
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.restore();
          blob = await canvasToBlob(canvas, "image/jpeg", quality);
        }

        if (blob.size <= LOGO_UPLOAD_LIMIT) {
          const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/png" ? "png" : "webp";
          const baseName = file.name.replace(/\.[^.]+$/, "") || "company-logo";
          return new File([blob], baseName + "-optimised." + extension, {
            type: blob.type || "image/webp",
            lastModified: Date.now(),
          });
        }
      }
      scale *= 0.82;
    }

    throw new Error("We couldn't reduce this logo enough. Please try a smaller or simpler image.");
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}
