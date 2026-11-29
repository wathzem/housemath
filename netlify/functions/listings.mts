// GET /api/listings?zip=45402  ->  { zip, fetchedAt, listings: Listing[] }
// Homes for sale in one ZIP code from RentCast. One RentCast request returns up to 500 active
// listings, and we keep each ZIP's results for the day so repeat searches cost nothing.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { isZip, mapListings } from "../../src/lib/listings";
import { enabled, explain, ipAllowed, json, refund, RentCastError, rentcast, reserve } from "../lib/rentcast";

export default async (req: Request) => {
  if (!enabled()) return json({ error: "House search isn't turned on yet." }, 503);
  const zip = (new URL(req.url).searchParams.get("zip") ?? "").trim();
  if (!isZip(zip)) return json({ error: "Enter a 5-digit ZIP code." }, 400);

  const cache = getStore("listings");
  const key = `${zip}-${new Date().toISOString().slice(0, 10)}`;
  const hit = await cache.get(key, { type: "json" });
  if (hit) return json(hit);

  if (!ipAllowed(req, 4, "listings")) return json({ error: "You've searched a lot of new areas today. Try again tomorrow." }, 429);
  if (!(await reserve(1))) return json({ error: "This month's free house searches are used up. Areas someone already searched today still work." }, 429);

  let raw: unknown;
  try {
    raw = await rentcast("/listings/sale", { zipCode: zip, status: "Active", limit: "500" });
  } catch (e) {
    console.error("listings: RentCast call failed", e);
    if (e instanceof RentCastError && e.status !== 0 && e.status < 500) await refund(1).catch(() => {});
    return json({ error: explain(e) }, 502);
  }
  try {
    const body = { zip, fetchedAt: new Date().toISOString(), listings: mapListings(Array.isArray(raw) ? raw : []) };
    await cache.setJSON(key, body).catch((e) => console.error("listings: cache save failed", e));
    return json(body);
  } catch (e) {
    console.error("listings: reading the answer failed", e);
    return json({ error: explain(e) }, 500);
  }
};

export const config: Config = { path: "/api/listings" };
