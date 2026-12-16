/**
 * One-off: re-upload media whose stored file still carries EXIF rotation, so
 * the admin image editor (crop) works on them. New uploads are normalised by
 * src/hooks/normalize-upload.ts; this catches files uploaded before it.
 *
 *   pnpm payload run scripts/normalize-media.ts           # dry run
 *   APPLY=1 pnpm payload run scripts/normalize-media.ts
 *
 * Works with either storage: it downloads each file through its public URL.
 */
import sharp from "sharp";
import { getPayload } from "payload";
import config from "@payload-config";

const apply = process.env.APPLY === "1";
const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const payload = await getPayload({ config });
const { docs } = await payload.find({
  collection: "media",
  where: { mimeType: { like: "image/" } },
  pagination: false,
  depth: 0,
});

let fixed = 0;
for (const doc of docs) {
  if (!doc.url || !doc.filename) continue;
  const res = await fetch(new URL(doc.url, base));
  if (!res.ok) {
    console.warn(`skip ${doc.id} ${doc.filename}: HTTP ${res.status}`);
    continue;
  }
  const data = Buffer.from(await res.arrayBuffer());
  const meta = await sharp(data).metadata().catch(() => null);
  if (!meta || (meta.orientation ?? 1) <= 1) continue;

  console.log(`${apply ? "fix" : "would fix"} ${doc.id} ${doc.filename} (orientation ${meta.orientation}, ${meta.width}x${meta.height})`);
  if (!apply) continue;

  await payload.update({
    collection: "media",
    id: doc.id,
    data: {},
    file: { data, mimetype: doc.mimeType!, name: doc.filename, size: data.length },
    overwriteExistingFiles: true,
    // revalidatePath() only works inside Next; restart the app afterwards instead
    context: { disableRevalidate: true },
  });
  fixed++;
}

console.log(apply ? `done, ${fixed} file(s) normalised` : "dry run — set APPLY=1 to write");
process.exit(0);
