// Homes for sale from RentCast's /listings/sale endpoint, trimmed to what the site shows.
// Pure functions so they can be unit tested without calling the API.

export type Listing = {
  id: string;
  address: string;
  city: string | null;
  price: number;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  yearBuilt: number | null;
  type: string | null; // Single Family, Condo, Townhouse, Multi-Family, Manufactured, Land
  sale: string | null; // Standard, Foreclosure, Short Sale, New Construction
  daysOnMarket: number | null;
  listedDate: string | null;
  priceCut: number | null; // dollars below the highest earlier asking price in the listing history
  lat: number | null;
  lon: number | null;
};

type Obj = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});

export function mapListings(json: unknown): Listing[] {
  const rows = Array.isArray(json) ? json : [];
  const out: Listing[] = [];
  for (const r of rows.map(obj)) {
    const address = str(r.formattedAddress);
    const price = num(r.price);
    if (!address || !price) continue;
    if (str(r.status) && str(r.status) !== "Active") continue;
    const dom = typeof r.daysOnMarket === "number" && r.daysOnMarket >= 0 ? Math.round(r.daysOnMarket) : null;
    out.push({
      id: str(r.id) ?? address,
      address,
      city: str(r.city),
      price: Math.round(price),
      beds: num(r.bedrooms),
      baths: num(r.bathrooms),
      sqft: num(r.squareFootage) ? Math.round(num(r.squareFootage)!) : null,
      yearBuilt: num(r.yearBuilt) ? Math.round(num(r.yearBuilt)!) : null,
      type: str(r.propertyType),
      sale: str(r.listingType),
      daysOnMarket: dom,
      listedDate: str(r.listedDate)?.slice(0, 10) ?? null,
      priceCut: priceCut(r.history, price),
      lat: coord(r.latitude, 90),
      lon: coord(r.longitude, 180),
    });
  }
  return out;
}

const coord = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max && v !== 0 ? v : null);

function priceCut(history: unknown, price: number): number | null {
  const prices = Object.values(obj(history)).map((h) => num(obj(h).price)).filter((p): p is number => p != null);
  const top = prices.length ? Math.max(...prices) : 0;
  return top > price ? Math.round(top - price) : null;
}

/** Median asking price per square foot of homes in the list (ignores land and homes with no size). */
export function medianPricePerSqft(list: Listing[]): number | null {
  const v = list
    .filter((l) => l.sqft && l.sqft >= 400 && l.type !== "Land")
    .map((l) => l.price / l.sqft!)
    .sort((a, b) => a - b);
  if (v.length < 3) return null;
  const m = Math.floor(v.length / 2);
  return Math.round(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2);
}

export const isZip = (z: string) => /^\d{5}$/.test(z.trim());
