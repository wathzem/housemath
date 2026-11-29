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

/** Gives back requests reserved for a call that failed before RentCast counted it. */
export async function refund(n: number) {
  const store = getStore("usage");
  const { used } = await usage();
  await store.set(`rentcast-${month()}`, String(Math.max(0, used - n)));
}

export class RentCastError extends Error {
  constructor(public status: number, public detail: string) {
    super(`RentCast ${status}: ${detail}`);
  }
}

export async function rentcast(path: string, params: Record<string, string>) {
  const key = (process.env.RENTCAST_API_KEY ?? "").trim().replace(/^["']|["']$/g, "");
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
      headers: { Accept: "application/json", "X-Api-Key": key },
      signal: AbortSignal.timeout(9000),
    });
  } catch (e) {
    throw new RentCastError(0, e instanceof Error && e.name === "TimeoutError" ? "timed out" : String(e));
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = (await res.text().catch(() => "")).slice(0, 300);
    let detail = text;
    try { const j = JSON.parse(text); detail = j.message || j.error || text; } catch {}
    throw new RentCastError(res.status, detail || res.statusText);
  }
  return res.json();
}

/** Plain-English reason for a failed RentCast call, plus the raw code so we can diagnose it. */
export function explain(e: unknown) {
  if (!(e instanceof RentCastError)) return `Something went wrong on our side (${String(e).slice(0, 120)}).`;
  const why =
    e.status === 401 || e.status === 403 ? "The RentCast key wasn't accepted. Check the key in Netlify matches the one in your RentCast dashboard."
    : e.status === 429 ? "RentCast says we've hit a limit. Check usage in your RentCast dashboard."
    : e.status === 402 ? "RentCast says the plan or billing needs attention. Check your RentCast dashboard."
    : e.status === 0 ? "RentCast took too long to answer. Try again in a minute."
    : "The listing service had a problem. Try again in a minute.";
  return `${why} (RentCast ${e.status || "no answer"}: ${e.detail.slice(0, 160)})`;
}
