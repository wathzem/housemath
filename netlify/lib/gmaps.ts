import { createHmac } from "node:crypto";

/** Signs a Google Maps URL with the optional signing secret (adds &signature=). */
export function sign(url: string, secret: string) {
  if (!secret) return url;
  const u = new URL(url);
  const key = Buffer.from(secret.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const sig = createHmac("sha1", key).update(u.pathname + u.search).digest("base64").replace(/\+/g, "-").replace(/\//g, "_");
  return `${url}&signature=${sig}`;
}
