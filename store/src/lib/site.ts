/** Public base URL of the store (no trailing slash). Safe to use on server and in metadata. */
export function siteUrl(): string {
  const raw = process.env.SITE_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
