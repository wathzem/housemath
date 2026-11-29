// GET /api/lookup?address=...  ->  size, beds, baths, value estimate, rent estimate, nearby sales.
// GET /api/lookup?status=1     ->  { enabled, remaining, searchesLeft } so the page knows what to show.
// Data: RentCast API (https://developers.rentcast.io), which allows commercial use and showing data to end users.
import type { Config } from "@netlify/functions";
import { looksLikeAddress, mapLookup } from "../../src/lib/lookup";
import { enabled, explain, ipAllowed, json, rentcast, reserve, usage } from "../lib/rentcast";

const PER_LOOKUP = 2; // value + rent

export default async (req: Request) => {
  const url = new URL(req.url);
  if (url.searchParams.has("status")) {
    const photos = { google: Boolean((process.env.GOOGLE_MAPS_API_KEY ?? "").trim()), mapillary: Boolean((process.env.MAPILLARY_TOKEN ?? "").trim()) };
    if (!enabled()) return json({ enabled: false, remaining: 0, searchesLeft: 0, photos });
    const { left } = await usage();
    return json({ enabled: true, remaining: Math.floor(left / PER_LOOKUP), searchesLeft: left, photos });
  }
  if (!enabled()) return json({ error: "Address lookup isn't turned on yet." }, 503);

  const address = (url.searchParams.get("address") ?? "").trim();
  if (!looksLikeAddress(address)) return json({ error: "Enter the full address, like 123 Main St, Dayton, OH 45402." }, 400);
  if (!ipAllowed(req, 5, "lookup")) return json({ error: "You've used today's free lookups. Try again tomorrow, or type the numbers in." }, 429);
  if (!(await reserve(PER_LOOKUP))) return json({ error: "This month's free lookups are used up. You can still type the numbers in." }, 429);

  try {
    const [value, rent] = await Promise.all([
      rentcast("/avm/value", { address, compCount: "8" }),
      rentcast("/avm/rent/long-term", { address, compCount: "5" }),
    ]);
    if (!value && !rent) return json({ error: "We couldn't find that address. Check the spelling and include the city, state and ZIP." }, 404);
    return json(mapLookup(value, rent));
  } catch (e) {
    console.error("lookup failed", e);
    return json({ error: explain(e) }, 502);
  }
};

export const config: Config = { path: "/api/lookup" };
