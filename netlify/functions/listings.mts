// GET /api/listings?zip=45402  ->  { zip, fetchedAt, listings: Listing[] }
// Homes for sale in one ZIP code from RentCast. One RentCast request returns up to 500 active
// listings, and we keep each ZIP's results for the day so repeat searches cost nothing.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { isZip, mapListings } from "../../src/lib/listings";
import { enabled, ipAllowed, json, rentcast, reserve } from "../lib/rentcast";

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

  try {
    const raw = await rentcast("/listings/sale", { zipCode: zip, status: "Active", limit: "500" });
    const body = { zip, fetchedAt: new Date().toISOString(), listings: mapListings(raw ?? []) };
    await cache.setJSON(key, body);
    return json(body);
  } catch (e) {
    console.error("listings failed", e);
    return json({ error: "The listing service didn't answer. Try again in a minute." }, 502);
  }
};

export const config: Config = { path: "/api/listings" };
