// Turns RentCast value and rent estimates into the few facts the calculator needs.
// Pure functions so they can be unit tested without calling the API.

export type LookupResult = {
  address: string | null;
  sqft: number | null;
  beds: number | null;
  baths: number | null;
  yearBuilt: number | null;
  value: number | null;
  valueLow: number | null;
  valueHigh: number | null;
  rent: number | null;
  comps: { address: string; price: number; sqft: number | null; beds: number | null; date: string | null; distance: number | null }[];
};

type Obj = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});

export function mapLookup(valueJson: unknown, rentJson: unknown): LookupResult {
  const v = obj(valueJson);
  const r = obj(rentJson);
  const subject = obj(v.subjectProperty);
  const comps = (Array.isArray(v.comparables) ? v.comparables : [])
    .map(obj)
    .map((c) => ({
      address: str(c.formattedAddress) ?? "",
      price: Math.round(num(c.price) ?? 0),
      sqft: num(c.squareFootage),
      beds: num(c.bedrooms),
      date: (str(c.removedDate) ?? str(c.listedDate))?.slice(0, 10) ?? null,
      distance: num(c.distance) ? Math.round(num(c.distance)! * 100) / 100 : null,
    }))
    .filter((c) => c.address && c.price > 0)
    .slice(0, 8);
  const round = (x: number | null) => (x == null ? null : Math.round(x));
  return {
    address: str(subject.formattedAddress),
    sqft: round(num(subject.squareFootage)),
    beds: num(subject.bedrooms),
    baths: num(subject.bathrooms),
    yearBuilt: round(num(subject.yearBuilt)),
    value: round(num(v.price)),
    valueLow: round(num(v.priceRangeLow)),
    valueHigh: round(num(v.priceRangeHigh)),
    rent: round(num(r.rent)),
    comps,
  };
}

/** Basic sanity check before spending an API call on an address. */
export function looksLikeAddress(a: string) {
  const t = a.trim();
  return t.length >= 8 && t.length <= 200 && /\d/.test(t) && /[a-z]/i.test(t);
}
