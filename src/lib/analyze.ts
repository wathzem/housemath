// Investment deal math: rehab, after-repair value (ARV), flip profit, rental
// cash flow and maximum offer. Pure functions, no I/O, so every number the
// app shows can be traced back to an input and a formula.
//
// Everything here is an ESTIMATE. The UI must say so, and the agent or
// investor must verify costs with contractors and values with real comps.

export type Condition = "turnkey" | "cosmetic" | "moderate" | "heavy" | "gut";

export const CONDITIONS: { id: Condition; label: string; hint: string; perSqft: [number, number] }[] = [
  { id: "turnkey", label: "Move-in ready", hint: "Paint touch-ups and cleaning only", perSqft: [0, 5] },
  { id: "cosmetic", label: "Cosmetic", hint: "Paint, flooring, fixtures, landscaping", perSqft: [15, 30] },
  { id: "moderate", label: "Moderate", hint: "Kitchen and baths refresh plus cosmetic work", perSqft: [30, 60] },
  { id: "heavy", label: "Heavy", hint: "Roof, HVAC or systems plus full interior", perSqft: [60, 100] },
  { id: "gut", label: "Full gut", hint: "Down to the studs, structural or major systems", perSqft: [100, 175] },
];

/** Typical US cost ranges for common repair items, before the regional factor.
 *  Checked Nov 2026 against Angi cost guides and Remodeling magazine Cost vs Value 2025. */
export const REPAIR_ITEMS: { id: string; label: string; low: number; high: number; unit?: "sqft" }[] = [
  { id: "paint_interior", label: "Interior paint", low: 2, high: 4, unit: "sqft" },
  { id: "flooring", label: "Flooring", low: 4, high: 9, unit: "sqft" },
  { id: "kitchen", label: "Kitchen remodel", low: 15000, high: 40000 },
  { id: "bathroom", label: "Bathroom remodel (each)", low: 8000, high: 25000 },
  { id: "roof", label: "Roof replacement", low: 7000, high: 20000 },
  { id: "hvac", label: "HVAC replacement", low: 6000, high: 15000 },
  { id: "water_heater", label: "Water heater", low: 1200, high: 3000 },
  { id: "electrical", label: "Electrical update", low: 3000, high: 12000 },
  { id: "plumbing", label: "Plumbing repairs", low: 2000, high: 10000 },
  { id: "windows", label: "Windows", low: 6000, high: 22000 },
  { id: "foundation", label: "Foundation repair", low: 3000, high: 25000 },
  { id: "exterior_paint", label: "Exterior paint or siding repair", low: 3500, high: 10000 },
  { id: "landscaping", label: "Landscaping and curb appeal", low: 1500, high: 6000 },
  { id: "appliances", label: "Appliances", low: 3000, high: 7000 },
  { id: "permits", label: "Permits and dumpsters", low: 1000, high: 4000 },
];

export type RepairLine = { label: string; low: number; high: number; note?: string };

export type Comp = {
  address: string;
  price: number;
  sqft?: number | null;
  beds?: number | null;
  baths?: number | null;
  date?: string | null;
  status?: "sold" | "listed" | null;
  source?: string | null;
};

export type DealInputs = {
  sqft?: number | null;
  purchasePrice: number;
  // Rehab
  condition?: Condition | null;
  repairItems?: { id: string; qty?: number }[];
  customRepairs?: RepairLine[]; // from AI photo review or the user
  regionalFactor?: number; // 1.0 = US average
  contingencyPct?: number; // default 10
  // ARV
  arv?: number | null; // user override wins
  comps?: Comp[];
  // Flip assumptions
  buyClosingPct?: number; // default 2
  sellCostPct?: number; // agent commissions + seller closing, default 8
  holdMonths?: number; // default 6
  annualTaxes?: number | null;
  annualInsurance?: number | null;
  monthlyUtilities?: number | null; // default 250
  // Financing (flip)
  financed?: boolean;
  loanToCostPct?: number; // share of purchase financed, default 90
  financeRehab?: boolean; // default true
  interestRatePct?: number; // default 12 (hard money)
  pointsPct?: number; // default 2
  // Rental
  monthlyRent?: number | null;
  vacancyPct?: number; // default 8
  managementPct?: number; // default 10
  maintenancePct?: number; // default 5
  capexPct?: number; // default 5
  monthlyHoa?: number | null;
  downPaymentPct?: number; // default 25
  mortgageRatePct?: number; // default 7
  mortgageYears?: number; // default 30
  // Offer
  maxOfferRulePct?: number; // default 70
};

export type Range = { low: number; mid: number; high: number };

const n = (v: number | null | undefined, d: number) => (v == null || !Number.isFinite(v) ? d : v);
const round = (v: number) => Math.round(v);

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function quantile(xs: number[], q: number) {
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/* ---------- Rehab ---------- */

export function estimateRehab(i: DealInputs): { lines: RepairLine[]; subtotal: Range; contingency: number; total: Range; method: string } {
  const factor = n(i.regionalFactor, 1);
  const sqft = n(i.sqft, 0);
  const lines: RepairLine[] = [];
  let method: string;

  const picked = (i.repairItems ?? []).map((p) => ({ p, item: REPAIR_ITEMS.find((r) => r.id === p.id) })).filter((x) => x.item);
  if (picked.length || (i.customRepairs?.length ?? 0) > 0) {
    method = "Itemized repairs";
    for (const { p, item } of picked) {
      const qty = Math.max(1, n(p.qty, 1));
      const mult = item!.unit === "sqft" ? sqft : qty;
      lines.push({
        label: item!.unit === "sqft" ? `${item!.label} (${sqft.toLocaleString()} sq ft)` : qty > 1 ? `${item!.label} × ${qty}` : item!.label,
        low: item!.low * mult * factor,
        high: item!.high * mult * factor,
      });
    }
    for (const c of i.customRepairs ?? []) lines.push({ ...c, low: Math.max(0, c.low), high: Math.max(c.low, c.high) });
  } else if (i.condition && sqft > 0) {
    const c = CONDITIONS.find((x) => x.id === i.condition)!;
    method = `${c.label} condition × ${sqft.toLocaleString()} sq ft`;
    lines.push({ label: `${c.label} rehab (${c.hint.toLowerCase()})`, low: c.perSqft[0] * sqft * factor, high: c.perSqft[1] * sqft * factor });
  } else {
    method = "No repairs entered";
  }

  const low = lines.reduce((s, l) => s + l.low, 0);
  const high = lines.reduce((s, l) => s + l.high, 0);
  const subtotal = { low: round(low), mid: round((low + high) / 2), high: round(high) };
  const pct = n(i.contingencyPct, 15) / 100;
  const contingency = round(subtotal.mid * pct);
  return {
    lines: lines.map((l) => ({ ...l, low: round(l.low), high: round(l.high) })),
    subtotal,
    contingency,
    total: { low: round(subtotal.low * (1 + pct)), mid: subtotal.mid + contingency, high: round(subtotal.high * (1 + pct)) },
    method,
  };
}

/* ---------- ARV ---------- */

export function estimateArv(i: DealInputs): { value: number | null; range: Range | null; method: string; compsUsed: number; pricePerSqft: number | null } {
  const comps = (i.comps ?? []).filter((c) => c.price > 0);
  const sqft = n(i.sqft, 0);
  const withSqft = comps.filter((c) => (c.sqft ?? 0) > 0);

  let fromComps: { range: Range; method: string; ppsf: number | null } | null = null;
  if (withSqft.length && sqft > 0) {
    const ppsf = withSqft.map((c) => c.price / c.sqft!);
    const mid = median(ppsf);
    fromComps = {
      ppsf: round(mid),
      method: `Median $/sq ft of ${withSqft.length} comp${withSqft.length > 1 ? "s" : ""} × ${sqft.toLocaleString()} sq ft`,
      range: { low: round(quantile(ppsf, 0.25) * sqft), mid: round(mid * sqft), high: round(quantile(ppsf, 0.75) * sqft) },
    };
  } else if (comps.length) {
    const prices = comps.map((c) => c.price);
    fromComps = {
      ppsf: null,
      method: `Median price of ${comps.length} comp${comps.length > 1 ? "s" : ""} (add square footage for a better estimate)`,
      range: { low: round(quantile(prices, 0.25)), mid: round(median(prices)), high: round(quantile(prices, 0.75)) },
    };
  }

  if (i.arv && i.arv > 0) {
    return { value: round(i.arv), range: fromComps?.range ?? null, method: "Your after-repair value", compsUsed: comps.length, pricePerSqft: fromComps?.ppsf ?? null };
  }
  if (fromComps) return { value: fromComps.range.mid, range: fromComps.range, method: fromComps.method, compsUsed: comps.length, pricePerSqft: fromComps.ppsf };
  return { value: null, range: null, method: "Add comparable sales or your own after-repair value", compsUsed: 0, pricePerSqft: null };
}

/* ---------- Mortgage ---------- */

export function monthlyPayment(principal: number, annualRatePct: number, years: number) {
  if (principal <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const k = years * 12;
  if (r === 0) return principal / k;
  return (principal * r) / (1 - Math.pow(1 + r, -k));
}

/* ---------- Full analysis ---------- */

export type FlipResult = {
  arv: number;
  purchase: number;
  rehab: number;
  buyClosing: number;
  holding: number;
  financing: number;
  selling: number;
  totalCost: number;
  profit: number;
  cashNeeded: number;
  roiPct: number; // profit / cash invested
  annualizedRoiPct: number;
  marginPct: number; // profit / ARV
};

export type RentalResult = {
  rent: number;
  operatingExpenses: number; // monthly, excluding mortgage
  noiMonthly: number;
  mortgage: number;
  cashFlowMonthly: number;
  capRatePct: number;
  cashOnCashPct: number;
  cashNeeded: number;
  dscr: number | null;
  onePercentRule: boolean;
};

export type Verdict = { grade: "strong" | "maybe" | "pass" | "incomplete"; label: string; reasons: string[] };

export type Analysis = {
  rehab: ReturnType<typeof estimateRehab>;
  arv: ReturnType<typeof estimateArv>;
  maxOffer: number | null;
  maxOfferRulePct: number;
  flip: FlipResult | null;
  flipWorstCase: FlipResult | null;
  rental: RentalResult | null;
  verdict: Verdict;
  warnings: string[];
};

function flipMath(i: DealInputs, arv: number, rehab: number): FlipResult {
  const purchase = i.purchasePrice;
  const months = Math.max(0, n(i.holdMonths, 6));
  const buyClosing = purchase * (n(i.buyClosingPct, 2) / 100);
  const taxes = n(i.annualTaxes, purchase * 0.009);
  const insurance = n(i.annualInsurance, purchase * 0.008);
  const holding = (taxes / 12 + insurance / 12 + n(i.monthlyUtilities, 250)) * months;

  let financing = 0;
  let loan = 0;
  if (i.financed) {
    loan = purchase * (n(i.loanToCostPct, 90) / 100) + (i.financeRehab === false ? 0 : rehab);
    // Rehab draws come in over time; charge interest on purchase loan for the full term
    // and on rehab for roughly half of it.
    const purchaseLoan = purchase * (n(i.loanToCostPct, 90) / 100);
    const rehabLoan = i.financeRehab === false ? 0 : rehab;
    const rate = n(i.interestRatePct, 11) / 100 / 12;
    financing = purchaseLoan * rate * months + rehabLoan * rate * months * 0.5 + loan * (n(i.pointsPct, 2) / 100);
  }
  const selling = arv * (n(i.sellCostPct, 8) / 100);
  const totalCost = purchase + rehab + buyClosing + holding + financing + selling;
  const profit = arv - totalCost;
  // Cash out of pocket before the sale: everything except the loan and the selling costs (paid from proceeds).
  const cashNeeded = Math.max(0, purchase + rehab + buyClosing + holding + financing - loan);
  const roi = cashNeeded > 0 ? (profit / cashNeeded) * 100 : 0;
  const annualized = months > 0 && cashNeeded > 0 ? (Math.pow(1 + profit / cashNeeded, 12 / months) - 1) * 100 : roi;
  return {
    arv: round(arv),
    purchase: round(purchase),
    rehab: round(rehab),
    buyClosing: round(buyClosing),
    holding: round(holding),
    financing: round(financing),
    selling: round(selling),
    totalCost: round(totalCost),
    profit: round(profit),
    cashNeeded: round(cashNeeded),
    roiPct: Math.round(roi * 10) / 10,
    annualizedRoiPct: Number.isFinite(annualized) ? Math.round(annualized * 10) / 10 : 0,
    marginPct: arv > 0 ? Math.round((profit / arv) * 1000) / 10 : 0,
  };
}

function rentalMath(i: DealInputs, rehab: number): RentalResult | null {
  const rent = n(i.monthlyRent, 0);
  if (rent <= 0) return null;
  const purchase = i.purchasePrice;
  const taxes = n(i.annualTaxes, purchase * 0.009) / 12;
  const insurance = n(i.annualInsurance, purchase * 0.008) / 12;
  const variable = rent * ((n(i.vacancyPct, 8) + n(i.managementPct, 10) + n(i.maintenancePct, 5) + n(i.capexPct, 5)) / 100);
  const opex = taxes + insurance + variable + n(i.monthlyHoa, 0);
  const noi = rent - opex;
  const down = purchase * (n(i.downPaymentPct, 25) / 100);
  const loan = purchase - down;
  const mortgage = monthlyPayment(loan, n(i.mortgageRatePct, 8), n(i.mortgageYears, 30));
  const cashFlow = noi - mortgage;
  const cashNeeded = down + rehab + purchase * (n(i.buyClosingPct, 2) / 100);
  const allIn = purchase + rehab;
  return {
    rent: round(rent),
    operatingExpenses: round(opex),
    noiMonthly: round(noi),
    mortgage: round(mortgage),
    cashFlowMonthly: round(cashFlow),
    capRatePct: allIn > 0 ? Math.round(((noi * 12) / allIn) * 1000) / 10 : 0,
    cashOnCashPct: cashNeeded > 0 ? Math.round(((cashFlow * 12) / cashNeeded) * 1000) / 10 : 0,
    cashNeeded: round(cashNeeded),
    dscr: mortgage > 0 ? Math.round((noi / mortgage) * 100) / 100 : null,
    onePercentRule: rent >= allIn * 0.01,
  };
}

export function analyzeDeal(i: DealInputs): Analysis {
  const rehab = estimateRehab(i);
  const arv = estimateArv(i);
  const warnings: string[] = [];
  const rulePct = n(i.maxOfferRulePct, 70);

  if (!i.sqft) warnings.push("Square footage is missing, so rehab and ARV estimates are rough.");
  if (rehab.method === "No repairs entered") warnings.push("No repairs entered. Pick a condition or list repairs.");
  if (arv.value == null) warnings.push("No after-repair value yet. Add comparable sales or your own estimate.");
  if (arv.compsUsed > 0 && arv.compsUsed < 3) warnings.push("Fewer than 3 comps. Lenders and appraisers usually want at least 3 recent sales.");
  if ((i.comps ?? []).some((c) => c.status === "listed")) warnings.push("Some comps are asking prices, not closed sales. Closed sales are more reliable.");
  if (i.annualTaxes == null) warnings.push("Property taxes are estimated at 0.9% of price a year (the US average). Many states are higher. Check the county tax record.");
  if (i.annualInsurance == null) warnings.push("Insurance is estimated at 0.8% of price a year. Vacant homes under repair often cost more. Get a quote.");

  const maxOffer = arv.value != null ? round(arv.value * (rulePct / 100) - rehab.total.mid) : null;
  const flip = arv.value != null ? flipMath(i, arv.value, rehab.total.mid) : null;
  const flipWorstCase = arv.value != null ? flipMath(i, arv.range ? Math.min(arv.range.low, arv.value) : arv.value, rehab.total.high) : null;
  const rental = rentalMath(i, rehab.total.mid);

  return { rehab, arv, maxOffer, maxOfferRulePct: rulePct, flip, flipWorstCase, rental, verdict: verdictFor(i, maxOffer, flip, flipWorstCase, rental), warnings };
}

function verdictFor(i: DealInputs, maxOffer: number | null, flip: FlipResult | null, worst: FlipResult | null, rental: RentalResult | null): Verdict {
  const reasons: string[] = [];
  if (!flip && !rental) return { grade: "incomplete", label: "Needs more info", reasons: ["Add an after-repair value or monthly rent to score this deal."] };
  let points = 0;
  if (maxOffer != null) {
    if (i.purchasePrice <= maxOffer) {
      points += 2;
      reasons.push(`Price is at or under the ${n(i.maxOfferRulePct, 70)}% rule max offer.`);
    } else {
      reasons.push(`Price is ${Math.round(((i.purchasePrice - maxOffer) / i.purchasePrice) * 100)}% above the ${n(i.maxOfferRulePct, 70)}% rule max offer.`);
    }
  }
  if (flip) {
    if (flip.marginPct >= 15) {
      points += 2;
      reasons.push(`Flip margin of ${flip.marginPct}% of ARV leaves room for surprises.`);
    } else if (flip.marginPct >= 8) {
      points += 1;
      reasons.push(`Flip margin of ${flip.marginPct}% of ARV is thin.`);
    } else {
      reasons.push(`Flip margin of ${flip.marginPct}% of ARV is too thin for most investors.`);
    }
    if (worst && worst.profit < 0) reasons.push("With high-end repairs and low-end ARV this flip loses money.");
    else if (worst) points += 1;
  }
  if (rental) {
    if (rental.cashFlowMonthly >= 200) {
      points += 2;
      reasons.push(`Rental cash flow of about $${rental.cashFlowMonthly}/month after all expenses.`);
    } else if (rental.cashFlowMonthly >= 0) {
      points += 1;
      reasons.push("Rental roughly breaks even after expenses.");
    } else {
      reasons.push("Rental loses money each month at this price and rent.");
    }
  }
  const max = (maxOffer != null ? 2 : 0) + (flip ? 3 : 0) + (rental ? 2 : 0);
  const ratio = max ? points / max : 0;
  if (ratio >= 0.7) return { grade: "strong", label: "Worth a closer look", reasons };
  if (ratio >= 0.4) return { grade: "maybe", label: "Maybe, at the right price", reasons };
  return { grade: "pass", label: "Numbers don't work yet", reasons };
}

/* ---------- Listing text parsing (deterministic, never guesses) ---------- */

export type ParsedFacts = { price?: number; beds?: number; baths?: number; sqft?: number; yearBuilt?: number; rent?: number; taxes?: number; hoa?: number };

const num = (s: string) => Number(s.replace(/[,$\s]/g, ""));
const kmult = (s: string, k?: string) => num(s) * (k && /k/i.test(k) ? 1000 : k && /m/i.test(k) ? 1_000_000 : 1);

/** Pull only facts that are literally written in pasted listing text. */
export function parseListingText(text: string): ParsedFacts {
  const t = text.replace(/ /g, " ");
  const out: ParsedFacts = {};
  const beds = t.match(/(\d+(?:\.\d)?)\s*(?:bd|beds?|bedrooms?|br)\b/i);
  if (beds) out.beds = Number(beds[1]);
  const baths = t.match(/(\d+(?:\.\d+)?)\s*(?:ba|baths?|bathrooms?)\b/i);
  if (baths) out.baths = Number(baths[1]);
  const sqft = t.match(/([\d,]{3,7})\s*(?:sq\.?\s*ft|sqft|square\s*feet|sf)\b/i);
  if (sqft) out.sqft = num(sqft[1]);
  const year = t.match(/(?:built\s*(?:in)?|year\s*built:?)\s*(1[89]\d\d|20\d\d)/i);
  if (year) out.yearBuilt = Number(year[1]);
  const rent = t.match(/(?:rent(?:s|ed)?\s*(?:for|at)?|rental\s*income:?)\s*\$\s*([\d,]+)/i);
  if (rent) out.rent = num(rent[1]);
  const taxes = t.match(/(?:annual\s*)?(?:property\s*)?tax(?:es)?:?\s*\$\s*([\d,]+)/i);
  if (taxes) out.taxes = num(taxes[1]);
  const hoa = t.match(/hoa(?:\s*fees?)?:?\s*\$\s*([\d,]+)/i);
  if (hoa) out.hoa = num(hoa[1]);
  // Price: prefer a labelled price, else the largest $ amount that looks like a home price.
  const labelled = t.match(/(?:price|list(?:ed|ing)?\s*(?:price|at|for)|asking)\s*:?\s*\$\s*([\d,.]+)\s*([km])?\b/i);
  if (labelled) out.price = kmult(labelled[1], labelled[2]);
  else {
    const amounts = [...t.matchAll(/\$\s*([\d,.]+)\s*([km])?\b/gi)].map((m) => kmult(m[1], m[2])).filter((v) => v >= 10000 && v <= 50_000_000);
    if (amounts.length) out.price = Math.max(...amounts);
  }
  for (const k of Object.keys(out) as (keyof ParsedFacts)[]) if (!Number.isFinite(out[k]!) || out[k]! <= 0) delete out[k];
  return out;
}

/* ---------- Buying a home to live in ---------- */

export type HomeBuyerResult = {
  downPayment: number;
  closingCosts: number;
  repairs: number;
  cashToClose: number; // down payment + closing + repairs
  loan: number;
  principalAndInterest: number;
  taxes: number;
  insurance: number;
  hoa: number;
  pmi: number;
  monthlyTotal: number;
  valueAfterRepairs: number | null;
  equityAfterRepairs: number | null; // value after repairs - (price + repairs)
};

/** Monthly cost and cash needed for someone buying a home to live in. */
export function homeBuyerMath(i: DealInputs & { downPaymentPct?: number }, rehabTotal: number, arv: number | null): HomeBuyerResult {
  const price = i.purchasePrice;
  const downPct = n(i.downPaymentPct, 10);
  const down = price * (downPct / 100);
  const loan = price - down;
  const pi = monthlyPayment(loan, n(i.mortgageRatePct, 7.3), n(i.mortgageYears, 30));
  const taxes = n(i.annualTaxes, price * 0.009) / 12;
  const insurance = n(i.annualInsurance, price * 0.008) / 12;
  const hoa = n(i.monthlyHoa, 0);
  // Private mortgage insurance usually applies under 20% down; ~0.5%/yr of the loan is a common middle estimate.
  const pmi = downPct < 20 ? (loan * 0.005) / 12 : 0;
  const closing = price * (n(i.buyClosingPct, 3) / 100);
  return {
    downPayment: round(down),
    closingCosts: round(closing),
    repairs: round(rehabTotal),
    cashToClose: round(down + closing + rehabTotal),
    loan: round(loan),
    principalAndInterest: round(pi),
    taxes: round(taxes),
    insurance: round(insurance),
    hoa: round(hoa),
    pmi: round(pmi),
    monthlyTotal: round(pi + taxes + insurance + hoa + pmi),
    valueAfterRepairs: arv,
    equityAfterRepairs: arv != null ? round(arv - price - rehabTotal) : null,
  };
}

/* ---------- Commercial buildings (income property) ---------- */

export type CommercialInputs = {
  price: number;
  grossRentYear: number; // all rent if fully leased, per year
  vacancyPct?: number; // default 10
  expensesYear?: number | null; // taxes, insurance, repairs, management, utilities the owner pays
  expensePct?: number; // used when expensesYear is empty, % of collected rent, default 35
  repairs?: number; // money needed up front to fix it
  marketCapRatePct?: number; // what similar buildings sell at, default 7.5
  downPaymentPct?: number; // default 25
  ratePct?: number; // default 7.5
  years?: number; // amortization, default 25
};

export type CommercialResult = {
  collectedRent: number;
  expenses: number;
  noi: number; // net operating income per year
  capRatePct: number; // NOI / (price + repairs)
  valueAtMarketCap: number; // what the building is worth at the market cap rate
  maxOffer: number; // value at market cap rate minus repairs
  loan: number;
  debtServiceYear: number;
  cashFlowYear: number;
  cashNeeded: number;
  cashOnCashPct: number;
  dscr: number | null;
  grade: "strong" | "maybe" | "pass" | "incomplete";
};

export function commercialMath(c: CommercialInputs): CommercialResult {
  const collected = c.grossRentYear * (1 - n(c.vacancyPct, 10) / 100);
  const expenses = c.expensesYear != null && c.expensesYear > 0 ? c.expensesYear : collected * (n(c.expensePct, 35) / 100);
  const noi = collected - expenses;
  const repairs = n(c.repairs, 0);
  const allIn = c.price + repairs;
  const cap = n(c.marketCapRatePct, 7.5) / 100;
  const value = cap > 0 ? noi / cap : 0;
  const down = c.price * (n(c.downPaymentPct, 25) / 100);
  const loan = c.price - down;
  const debt = monthlyPayment(loan, n(c.ratePct, 7.5), n(c.years, 25)) * 12;
  const cashFlow = noi - debt;
  const cashNeeded = down + repairs + c.price * 0.03;
  const maxOffer = value - repairs;
  const grade: CommercialResult["grade"] =
    c.price <= 0 || c.grossRentYear <= 0 ? "incomplete" : c.price <= maxOffer && cashFlow > 0 ? "strong" : c.price <= maxOffer * 1.1 && cashFlow >= 0 ? "maybe" : "pass";
  return {
    collectedRent: round(collected),
    expenses: round(expenses),
    noi: round(noi),
    capRatePct: allIn > 0 ? Math.round((noi / allIn) * 1000) / 10 : 0,
    valueAtMarketCap: round(value),
    maxOffer: round(maxOffer),
    loan: round(loan),
    debtServiceYear: round(debt),
    cashFlowYear: round(cashFlow),
    cashNeeded: round(cashNeeded),
    cashOnCashPct: cashNeeded > 0 ? Math.round((cashFlow / cashNeeded) * 1000) / 10 : 0,
    dscr: debt > 0 ? Math.round((noi / debt) * 100) / 100 : null,
    grade,
  };
}
