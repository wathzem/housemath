// GET /api/photo?src=google&address=...        ->  302 to a Google Street View picture, or 404.
// GET /api/photo?src=mapillary&lat=..&lon=..     ->  302 to the nearest free Mapillary street photo facing the house, or 404.
// Uses the Street View Static API. The metadata check is free, so we only ask for (and pay for) a picture
// when Google actually has one. A monthly counter keeps us inside Google's free monthly allowance.
// Pictures aren't stored by us: the browser loads them straight from Google, as Google's terms ask.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { sign } from "../lib/gmaps";

const KEY = () => (process.env.GOOGLE_MAPS_API_KEY ?? "").trim();
const LIMIT = () => Number(process.env.STREETVIEW_MONTHLY_LIMIT ?? 9000);
const none = (why: string) => new Response(null, { status: 404, headers: { "x-photo": why, "cache-control": why === "off" ? "no-store" : "public, max-age=3600" } });

const MLY = () => (process.env.MAPILLARY_TOKEN ?? "").trim();

/** Compass bearing in degrees from point a to point b. */
export function bearing(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180, y = Math.sin((bLon - aLon) * r) * Math.cos(bLat * r);
  const x = Math.cos(aLat * r) * Math.sin(bLat * r) - Math.sin(aLat * r) * Math.cos(bLat * r) * Math.cos((bLon - aLon) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

type Img = { id: string; thumb_1024_url?: string; compass_angle?: number; is_pano?: boolean; geometry?: { coordinates?: [number, number] } };

/** Picks the closest photo whose camera points at the house (within 50 degrees). Panoramas always qualify. */
export function pickFacing(imgs: Img[], lat: number, lon: number) {
  let best: Img | null = null, bestD = Infinity;
  for (const i of imgs) {
    const c = i.geometry?.coordinates; if (!c || !i.thumb_1024_url) continue;
    const [ilon, ilat] = c;
    const d = Math.hypot((ilat - lat) * 111320, (ilon - lon) * 111320 * Math.cos(lat * Math.PI / 180));
    if (d < 6 || d > 45) continue; // standing on top of it or too far away
    if (!i.is_pano) {
      const off = Math.abs(((bearing(ilat, ilon, lat, lon) - (i.compass_angle ?? -999)) + 540) % 360 - 180);
      if (off > 50) continue;
    }
    if (d < bestD) { best = i; bestD = d; }
  }
  return best;
}

async function mapillary(url: URL) {
  if (!MLY()) return none("off");
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return none("bad-location");
  const dy = 45 / 111320, dx = 45 / (111320 * Math.cos(lat * Math.PI / 180));
  const q = new URLSearchParams({
    access_token: MLY(), fields: "id,thumb_1024_url,compass_angle,is_pano,geometry", limit: "60",
    bbox: [lon - dx, lat - dy, lon + dx, lat + dy].map((n) => n.toFixed(6)).join(","),
  });
  try {
    const r = await fetch(`https://graph.mapillary.com/images?${q}`, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) return none(`mapillary-${r.status}`);
    const j = (await r.json()) as { data?: Img[] };
    const pick = pickFacing(j.data ?? [], lat, lon);
    if (!pick) return none("no-photo");
    // Mapillary's picture links expire after a while, so the browser keeps this answer for an hour only.
    return new Response(null, { status: 302, headers: { location: pick.thumb_1024_url!, "cache-control": "private, max-age=3600", "x-mapillary-id": pick.id } });
  } catch {
    return none("mapillary-failed");
  }
}

export default async (req: Request) => {
  const url = new URL(req.url);
  if (url.searchParams.get("src") === "mapillary") return mapillary(url);
  if (!KEY()) return none("off");
  const address = (url.searchParams.get("address") ?? "").trim().slice(0, 200);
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
