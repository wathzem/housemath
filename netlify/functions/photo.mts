// GET /api/photo?address=...  ->  302 to a Google Street View picture of the house, or 404 when there isn't one.
// Uses the Street View Static API. The metadata check is free, so we only ask for (and pay for) a picture
// when Google actually has one. A monthly counter keeps us inside Google's free monthly allowance.
// Pictures aren't stored by us: the browser loads them straight from Google, as Google's terms ask.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { sign } from "../lib/gmaps";

const KEY = () => (process.env.GOOGLE_MAPS_API_KEY ?? "").trim();
const LIMIT = () => Number(process.env.STREETVIEW_MONTHLY_LIMIT ?? 9000);
const none = (why: string) => new Response(null, { status: 404, headers: { "x-photo": why, "cache-control": why === "off" ? "no-store" : "public, max-age=3600" } });

export default async (req: Request) => {
  if (!KEY()) return none("off");
  const address = (new URL(req.url).searchParams.get("address") ?? "").trim().slice(0, 200);
  if (!/\d/.test(address)) return none("bad-address");

  const q = new URLSearchParams({ location: address, source: "outdoor", key: KEY() });
  const secret = (process.env.GOOGLE_MAPS_SIGNING_SECRET ?? "").trim();
  try {
    const meta = await fetch(sign(`https://maps.googleapis.com/maps/api/streetview/metadata?${q}`, secret), { signal: AbortSignal.timeout(6000) });
    const m = (await meta.json()) as { status?: string };
    if (m.status !== "OK") return none(m.status ?? "no-photo");
  } catch {
    return none("meta-failed");
  }

  const store = getStore("usage");
  const k = `streetview-${new Date().toISOString().slice(0, 7)}`;
  const used = Number((await store.get(k)) ?? 0);
  if (used >= LIMIT()) return none("monthly-limit");
  await store.set(k, String(used + 1));

  q.set("size", "640x400");
  q.set("fov", "75");
  q.set("return_error_code", "true");
  const img = sign(`https://maps.googleapis.com/maps/api/streetview?${q}`, secret);
  return new Response(null, { status: 302, headers: { location: img, "cache-control": "private, max-age=86400" } });
};

export const config: Config = { path: "/api/photo" };
