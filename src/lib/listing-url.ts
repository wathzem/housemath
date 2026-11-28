// Pulls the street address out of a listing link (Zillow, Redfin, Realtor.com, Trulia and similar).
// We only read the link text itself. We never download the listing page, so no site gets scraped.

const STATES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR".split(" "));
const SUFFIX = new Set("st street ave avenue rd road dr drive ln lane ct court blvd boulevard way pl place cir circle ter terrace pkwy parkway hwy highway trl trail sq square loop run row pike xing crossing aly alley pt point cv cove bnd bend crk creek holw hollow hts heights mnr manor pass path walk vw view grv grove hl hill hls hills ests estates".split(" "));
const UNIT = new Set(["apt", "unit", "ste", "suite", "#", "lot", "bldg"]);

const cap = (w: string) => (/^\d/.test(w) ? w.toUpperCase() : w.length <= 2 && /^[nsew]{1,2}$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
const words = (s: string) => s.split(/[-_+\s]+/).filter(Boolean);

/** Splits "123 main st dayton" into street and city at the last street suffix (and any unit after it). */
function splitStreetCity(tokens: string[]): [string[], string[]] | null {
  let cut = -1;
  for (let i = 1; i < tokens.length - 1; i++) if (SUFFIX.has(tokens[i].toLowerCase())) cut = i;
  if (cut < 0) return null;
  let end = cut + 1;
  if (UNIT.has((tokens[end] || "").toLowerCase()) && tokens[end + 1]) end += 2;
  if (end >= tokens.length) return null;
  return [tokens.slice(0, end), tokens.slice(end)];
}

function fmt(street: string[], city: string[], state: string, zip?: string) {
  return `${street.map(cap).join(" ")}, ${city.map(cap).join(" ")}, ${state.toUpperCase()}${zip ? " " + zip : ""}`;
}

/** Turns a slug like "123-Main-St-Dayton-OH-45402" into "123 Main St, Dayton, OH 45402". */
function fromSlug(slug: string): string | null {
  const t = words(decodeURIComponent(slug));
  let z = t.length - 1;
  const zip = /^\d{5}$/.test(t[z] || "") ? t[z] : undefined;
  if (zip) z--;
  const state = (t[z] || "").toUpperCase();
  if (!STATES.has(state) || !/^\d/.test(t[0] || "")) return null;
  const parts = splitStreetCity(t.slice(0, z));
  return parts ? fmt(parts[0], parts[1], state, zip) : null;
}

export function addressFromListingUrl(input: string): string | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const seg = u.pathname.split("/").filter(Boolean).map((x) => decodeURIComponent(x));

  if (host.endsWith("redfin.com")) {
    // /OH/Dayton/123-Main-St-45402/home/123456
    const [state, city, street] = seg;
    if (state && city && street && STATES.has(state.toUpperCase())) {
      const t = words(street), zip = /^\d{5}$/.test(t[t.length - 1]) ? t.pop() : undefined;
      if (t.length && /^\d/.test(t[0])) return fmt(t, words(city), state, zip);
    }
  }
  if (host.endsWith("realtor.com")) {
    // /realestateandhomes-detail/123-Main-St_Dayton_OH_45402_M12345-67890
    const d = seg.find((x) => x.includes("_"));
    if (d) {
      const [street, city, state, zip] = d.split("_");
      if (street && city && state && STATES.has(state.toUpperCase())) return fmt(words(street), words(city), state, /^\d{5}$/.test(zip || "") ? zip : undefined);
    }
  }
  // Zillow (/homedetails/<slug>/<id>_zpid/), Trulia (/home/<slug>-<id>), Homes.com and others: try every path part.
  for (const part of seg) {
    const clean = part.replace(/-\d{6,}$/, "").replace(/_zpid$/, "");
    const a = fromSlug(clean);
    if (a) return a;
  }
  return null;
}

export const looksLikeUrl = (s: string) => /^https?:\/\//i.test(s.trim());
