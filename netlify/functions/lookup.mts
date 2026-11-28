// GET /api/lookup?address=...  ->  size, beds, baths, value estimate, rent estimate, nearby listings.
// GET /api/lookup?status=1     ->  { enabled, remaining } so the page knows whether to show the button.
//
// Data: RentCast API (https://developers.rentcast.io), which allows commercial use and showing
// data to end users. Needs RENTCAST_API_KEY. RentCast has no hard usage cap and bills overages,
// so we keep our own monthly cap (RENTCAST_MONTHLY_LIMIT, default 48 requests = 24 lookups,
// inside the free plan's 50).
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { looksLikeAddress, mapLookup } from "../../src/lib/lookup";

const BASE = "https://api.rentcast.io/v1";
const PER_LOOKUP = 2; // value + rent
const ipHits = new Map<string, { n: number; reset: number }>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function month() {
  return new Date().toISOString().slice(0, 7);
}

async function usage() {
  const store = getStore("usage");
  const used = Number((await store.get(`rentcast-${month()}`)) ?? 0);
  const limit = Number(process.env.RENTCAST_MONTHLY_LIMIT ?? 48);
  return { store, used, limit };
}

function ipAllowed(ip: string) {
  const now = Date.now();
  const b = ipHits.get(ip);
  if (!b || b.reset < now) {
    ipHits.set(ip, { n: 1, reset: now + 24 * 3600e3 });
    return true;
  }
  b.n++;
  return b.n <= 5;
}

async function rentcast(path: string, params: Record<string, string>) {
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
    headers: { Accept: "application/json", "X-Api-Key": process.env.RENTCAST_API_KEY! },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`RentCast ${res.status}`);
  return res.json();
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const enabled = Boolean(process.env.RENTCAST_API_KEY);
  if (url.searchParams.has("status")) {
    if (!enabled) return json({ enabled: false, remaining: 0 });
    const { used, limit } = await usage();
    return json({ enabled: true, remaining: Math.max(0, Math.floor((limit - used) / PER_LOOKUP)) });
  }
  if (!enabled) return json({ error: "Address lookup isn't turned on yet." }, 503);

  const address = (url.searchParams.get("address") ?? "").trim();
  if (!looksLikeAddress(address)) return json({ error: "Enter the full address, like 123 Main St, Dayton, OH 45402." }, 400);
  const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (!ipAllowed(ip)) return json({ error: "You've used today's free lookups. Try again tomorrow, or type the numbers in." }, 429);

  const { store, used, limit } = await usage();
  if (used + PER_LOOKUP > limit) return json({ error: "This month's free lookups are used up. You can still type the numbers in." }, 429);
  await store.set(`rentcast-${month()}`, String(used + PER_LOOKUP));

  try {
    const [value, rent] = await Promise.all([
      rentcast("/avm/value", { address, compCount: "8" }),
      rentcast("/avm/rent/long-term", { address, compCount: "5" }),
    ]);
    if (!value && !rent) return json({ error: "We couldn't find that address. Check the spelling and include the city, state and ZIP." }, 404);
    return json(mapLookup(value, rent));
  } catch (e) {
    console.error("lookup failed", e);
    return json({ error: "The property data service didn't answer. Try again in a minute." }, 502);
  }
};

export const config: Config = { path: "/api/lookup" };
