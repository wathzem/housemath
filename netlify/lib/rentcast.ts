// Shared RentCast helpers for the Netlify functions.
// RentCast has no hard usage cap and bills overages, so every call goes through our own
// monthly counter (RENTCAST_MONTHLY_LIMIT, default 48, inside the free plan's 50 requests).
import { getStore } from "@netlify/blobs";

const BASE = "https://api.rentcast.io/v1";

export const enabled = () => Boolean(process.env.RENTCAST_API_KEY);

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const month = () => new Date().toISOString().slice(0, 7);

export async function usage() {
  const store = getStore("usage");
  const used = Number((await store.get(`rentcast-${month()}`)) ?? 0);
  const limit = Number(process.env.RENTCAST_MONTHLY_LIMIT ?? 48);
  return { used, limit, left: Math.max(0, limit - used) };
}

/** Reserves `n` requests from this month's allowance. Returns false when there isn't room. */
export async function reserve(n: number) {
  const store = getStore("usage");
  const { used, limit } = await usage();
  if (used + n > limit) return false;
  await store.set(`rentcast-${month()}`, String(used + n));
  return true;
}

const ipHits = new Map<string, { n: number; reset: number }>();
export function ipAllowed(req: Request, perDay: number, bucket: string) {
  const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const b = ipHits.get(key);
  if (!b || b.reset < now) {
    ipHits.set(key, { n: 1, reset: now + 24 * 3600e3 });
    return true;
  }
  b.n++;
  return b.n <= perDay;
}

export async function rentcast(path: string, params: Record<string, string>) {
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
    headers: { Accept: "application/json", "X-Api-Key": process.env.RENTCAST_API_KEY! },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`RentCast ${res.status}`);
  return res.json();
}
