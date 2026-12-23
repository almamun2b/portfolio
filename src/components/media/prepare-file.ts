// What the browser does to a file before it is sent: shrink big pictures, drop
// hidden data such as where a photo was taken, and measure it.

const MAX_SIDE = 2560;
const QUALITY = 0.9;
/** The formats a canvas can write. */
const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);
const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface PreparedFile {
  file: File;
  width?: number;
  height?: number;
  /** Seconds. */
  duration?: number;
}

/** A canvas would keep only the first frame of these. */
async function isAnimated(file: File): Promise<boolean> {
  const start = new TextDecoder("latin1").decode(
    await file.slice(0, 4096).arrayBuffer(),
  );
  return start.includes("ANIM") || start.includes("acTL");
}

async function redraw(file: File, bitmap: ImageBitmap): Promise<PreparedFile> {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare the picture.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, file.type, QUALITY);
  });
  if (!blob) throw new Error("This browser can't prepare the picture.");
  // A browser that can't write WebP answers with a PNG, so the name follows the result.
  const name = `${file.name.replace(/\.[^.]+$/, "")}.${EXTENSION[blob.type] ?? "png"}`;
  return { file: new File([blob], name, { type: blob.type }), width, height };
}

async function prepareImage(
  file: File,
  keepOriginal: boolean,
): Promise<PreparedFile> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This picture can't be opened. It may be damaged.");
  }
  try {
    return keepOriginal || !RESIZABLE.has(file.type) || (await isAnimated(file))
      ? { file, width: bitmap.width, height: bitmap.height }
      : await redraw(file, bitmap);
  } finally {
    bitmap.close();
  }
}

/** Length (and size) of a video or sound, when the browser can read it. */
function measure(file: File): Promise<PreparedFile> {
  const url = URL.createObjectURL(file);
  const player = document.createElement(
    file.type.startsWith("video/") ? "video" : "audio",
  );
  return new Promise<PreparedFile>((resolve) => {
    const done = () => {
      const { duration } = player;
      const size =
        player instanceof HTMLVideoElement && player.videoWidth > 0
          ? { width: player.videoWidth, height: player.videoHeight }
          : {};
      resolve({
        file,
        ...size,
        ...(Number.isFinite(duration)
          ? { duration: Math.round(duration) }
          : {}),
      });
    };
    player.onloadedmetadata = done;
    player.onerror = done;
    // Some files never answer; the length is only nice to have.
    setTimeout(done, 5000);
    player.preload = "metadata";
    player.src = url;
  }).finally(() => {
    player.removeAttribute("src");
    URL.revokeObjectURL(url);
  });
}

export function prepareFile(
  file: File,
  keepOriginal: boolean,
): Promise<PreparedFile> {
  if (file.type.startsWith("image/")) return prepareImage(file, keepOriginal);
  if (/^(?:video|audio)\//.test(file.type)) return measure(file);
  return Promise.resolve({ file });
}
