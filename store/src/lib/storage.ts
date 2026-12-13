import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "./env";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "avif", "gif", "heif"]);

export const LOCAL_STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_STORAGE_DIR || "storage-local");

export class UploadError extends Error {}

export type StoredImage = { url: string; path: string };

/**
 * Auth headers for Supabase Storage. Legacy service_role keys are JWTs and go in
 * both headers; new-style secret keys (sb_secret_…) are sent as `apikey` only.
 */
function storageAuth(key: string): Record<string, string> {
  return key.startsWith("sb_secret_") ? { apikey: key } : { Authorization: `Bearer ${key}`, apikey: key };
}

function supabase() {
  const e = env();
  return e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY
    ? { url: e.SUPABASE_URL.replace(/\/+$/, ""), key: e.SUPABASE_SERVICE_ROLE_KEY, bucket: e.SUPABASE_STORAGE_BUCKET }
    : null;
}

/**
 * Validates and re-encodes an uploaded image: decodes it with sharp (rejecting
 * anything that is not a real image), auto-rotates, strips EXIF/GPS metadata,
 * caps it at 1600 px and stores it as WebP. Re-encoding also neutralises
 * polyglot/malicious files that merely claim to be images.
 */
export async function storeImage(file: File, folder: "products" | "categories" | "banners"): Promise<StoredImage> {
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose an image to upload.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Image is larger than 8 MB.");

  const input = Buffer.from(await file.arrayBuffer());
  let output: Buffer;
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000, failOn: "error", animated: false });
    const meta = await img.metadata();
    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw new UploadError("Use a JPG, PNG, WebP or AVIF image.");
    output = await img
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError("That file could not be read as an image.");
  }

  const now = new Date();
  const key = `${folder}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.webp`;

  const sb = supabase();
  if (sb) {
    const res = await fetch(`${sb.url}/storage/v1/object/${sb.bucket}/${key}`, {
      method: "POST",
      headers: {
        ...storageAuth(sb.key),
        "Content-Type": "image/webp",
        "Cache-Control": "31536000",
        "x-upsert": "false",
      },
      body: new Uint8Array(output),
    });
    if (!res.ok) throw new UploadError(`Image storage rejected the upload (${res.status}).`);
    return { url: `${sb.url}/storage/v1/object/public/${sb.bucket}/${key}`, path: key };
  }

  // Serverless hosts (Vercel) have a read-only, throwaway disk: images must go to Supabase Storage there.
  if (process.env.VERCEL) throw new UploadError("Image storage isn't set up. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the hosting settings.");
  const dest = path.join(/*turbopackIgnore: true*/ LOCAL_STORAGE_DIR, key);
  try {
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, output);
  } catch {
    throw new UploadError("Could not save the image on this server. Configure Supabase Storage.");
  }
  return { url: `/media/${key}`, path: key };
}

/** Removes a stored image. Never throws — a missing file must not block a delete. */
export async function deleteStoredImage(key: string | null | undefined) {
  if (!key || !/^[a-z]+\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/.test(key)) return;
  try {
    const sb = supabase();
    if (sb) {
      await fetch(`${sb.url}/storage/v1/object/${sb.bucket}`, {
        method: "DELETE",
        headers: { ...storageAuth(sb.key), "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [key] }),
      });
    } else {
      await unlink(path.join(/*turbopackIgnore: true*/ LOCAL_STORAGE_DIR, key));
    }
  } catch {
    // ignore
  }
}

/** Collects File entries from a form field, ignoring empty inputs. */
export function filesFrom(fd: FormData, field: string): File[] {
  return fd.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
}

/** Recovers the storage key from a URL we generated (for rows that only keep the URL). */
export function storageKeyFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/([a-z]+\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp)$/);
  return m ? m[1] : null;
}
