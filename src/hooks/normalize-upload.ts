import sharp from "sharp";
import type { CollectionBeforeOperationHook } from "payload";

// Longest side we keep for originals. The site never renders anything wider
// than the 1920px "hero" size; 24 MP phone photos only make the admin image
// editor crawl.
const MAX_SIDE = 2560;

const RASTER = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/tiff"]);

/**
 * Bakes EXIF orientation into the pixels (and caps the size) before Payload
 * stores an upload.
 *
 * Payload's crop runs sharp `extract()` on the raw, un-rotated pixels, while
 * the admin crop UI works on the upright image the browser shows. For phone
 * photos (EXIF orientation 5–8) the two disagree and sharp fails with
 * "extract_area: bad extract area", which the admin reports as
 * "There was a problem while uploading the file".
 */
export const normalizeUpload: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  if (operation !== "create" && operation !== "update") return args;

  const file = req.file;
  if (!file?.data?.length || !RASTER.has(file.mimetype)) return args;

  const meta = await sharp(file.data).metadata();
  const rotated = (meta.orientation ?? 1) > 1;
  const tooBig = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_SIDE;

  // Crop coordinates sent with this same request are in the pixels of the
  // file the editor saw, so only rotate (to match its upright view) then —
  // downscaling would shift them.
  const edits = req.query?.uploadEdits as { crop?: unknown } | undefined;
  const resize = tooBig && !edits?.crop;

  if (!rotated && !resize) return args;

  let pipeline = sharp(file.data).rotate();
  if (resize) {
    pipeline = pipeline.resize({
      width: MAX_SIDE,
      height: MAX_SIDE,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  // Keep colour profile, drop the orientation tag now that pixels are upright.
  const data = await pipeline.keepIccProfile().toBuffer();

  req.file = { ...file, data, size: data.length };
  return args;
};
