import { readFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_STORAGE_DIR } from "@/lib/storage";

// Serves images uploaded to local disk (development, or self-hosting without
// Supabase Storage). Only keys we generate are accepted, so "../" and other
// path tricks can't reach any other file.
const KEY = /^(products|categories|banners)\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/;

export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const key = (await ctx.params).path.join("/");
  if (!KEY.test(key)) return new Response("Not found", { status: 404 });
  const file = path.join(/*turbopackIgnore: true*/ LOCAL_STORAGE_DIR, key);
  if (!file.startsWith(LOCAL_STORAGE_DIR + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(file);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/webp",
        // Keys are random UUIDs and never reused, so the file can be cached forever.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
