import { describe, expect, it } from "vitest";
import { analyzeDeal, commercialMath, estimateArv, homeBuyerMath, estimateRehab, monthlyPayment, parseListingText } from "../src/lib/analyze";

describe("estimateRehab", () => {
  it("uses condition × sqft × regional factor with a 15% contingency", () => {
    const r = estimateRehab({ purchasePrice: 100000, sqft: 1000, condition: "moderate", regionalFactor: 1.2 });
    expect(r.subtotal).toEqual({ low: 36000, mid: 54000, high: 72000 });
    expect(r.contingency).toBe(8100);
    expect(r.total.mid).toBe(62100);
  });
  it("prefers itemized repairs and multiplies per-sqft items by size", () => {
    const r = estimateRehab({ purchasePrice: 1, sqft: 1000, condition: "gut", repairItems: [{ id: "flooring" }, { id: "bathroom", qty: 2 }], contingencyPct: 0 });
    expect(r.method).toBe("Itemized repairs");
    expect(r.subtotal.low).toBe(4000 + 16000);
    expect(r.subtotal.high).toBe(9000 + 50000);
  });
  it("returns zero when nothing is entered", () => {
    expect(estimateRehab({ purchasePrice: 1 }).total.mid).toBe(0);
  });
});

describe("estimateArv", () => {
  it("uses median price per sqft of comps", () => {
    const a = estimateArv({
      purchasePrice: 1,
      sqft: 1500,
      comps: [
        { address: "a", price: 300000, sqft: 1500 }, // 200
        { address: "b", price: 330000, sqft: 1500 }, // 220
        { address: "c", price: 270000, sqft: 1500 }, // 180
      ],
    });
    expect(a.value).toBe(300000);
    expect(a.pricePerSqft).toBe(200);
    expect(a.range!.low).toBeLessThan(a.range!.high);
  });
  it("lets the user's ARV win", () => {
    expect(estimateArv({ purchasePrice: 1, arv: 250000, comps: [{ address: "a", price: 1e6 }] }).value).toBe(250000);
  });
  it("never invents a value with no comps and no ARV", () => {
    expect(estimateArv({ purchasePrice: 1, sqft: 1000 }).value).toBeNull();
  });
});

describe("analyzeDeal", () => {
  const base = { purchasePrice: 150000, sqft: 1400, condition: "moderate" as const, arv: 300000, annualTaxes: 2400, annualInsurance: 1200, monthlyUtilities: 250, holdMonths: 6 };

  it("computes the 70% rule max offer", () => {
    const a = analyzeDeal(base);
    // rehab mid = 45 * 1400 = 63000, +15% = 72450
    expect(a.rehab.total.mid).toBe(72450);
    expect(a.maxOffer).toBe(300000 * 0.7 - 72450);
  });

  it("computes cash flip profit from every cost line", () => {
    const f = analyzeDeal(base).flip!;
    expect(f.buyClosing).toBe(3000);
    expect(f.holding).toBe((200 + 100 + 250) * 6);
    expect(f.selling).toBe(24000);
    expect(f.financing).toBe(0);
    expect(f.profit).toBe(300000 - (150000 + 72450 + 3000 + 3300 + 24000));
    expect(f.cashNeeded).toBe(150000 + 72450 + 3000 + 3300);
  });

  it("adds hard money interest and points and lowers cash needed", () => {
    const cash = analyzeDeal(base).flip!;
    const fin = analyzeDeal({ ...base, financed: true }).flip!;
    expect(fin.financing).toBeGreaterThan(0);
    expect(fin.profit).toBeLessThan(cash.profit);
    expect(fin.cashNeeded).toBeLessThan(cash.cashNeeded);
  });

  it("computes rental cash flow with a standard mortgage", () => {
    const r = analyzeDeal({ ...base, monthlyRent: 2300 }).rental!;
    expect(r.mortgage).toBe(Math.round(monthlyPayment(112500, 8, 30)));
    expect(r.cashFlowMonthly).toBe(r.noiMonthly - r.mortgage);
    expect(r.onePercentRule).toBe(true);
  });

  it("uses US-average taxes (0.9%) and insurance (0.8%) when they're blank", () => {
    const f = analyzeDeal({ purchasePrice: 200000, sqft: 1000, condition: "cosmetic", arv: 300000, holdMonths: 12, monthlyUtilities: 0 }).flip!;
    expect(f.holding).toBe(1800 + 1600);
  });

  it("matches the 2025 national flip numbers: about $66k gross is thin once repairs and costs come out", () => {
    // ATTOM 2025 year-end report: median buy $259,019, resale $325,000, gross profit $65,981.
    const a = analyzeDeal({ purchasePrice: 259019, arv: 325000, sqft: 1600, condition: "moderate", holdMonths: 6 });
    expect(a.arv.value! - 259019).toBe(65981);
    // 45 × 1,600 × 1.15 = $82,800 of repairs, 2% to buy, 8% to sell, six months of holding.
    expect(a.rehab.total.mid).toBe(82800);
    expect(a.flip!.profit).toBeLessThan(0);
    expect(a.verdict.grade).toBe("pass");
    // Buying at the 70% rule max offer leaves a real profit on the same house.
    const atMax = analyzeDeal({ purchasePrice: a.maxOffer!, arv: 325000, sqft: 1600, condition: "moderate", holdMonths: 6 }).flip!;
    expect(atMax.profit).toBeGreaterThan(25000);
  });

  it("grades a deal under the max offer as strong and an overpriced one as pass", () => {
    expect(analyzeDeal({ ...base, purchasePrice: 120000 }).verdict.grade).toBe("strong");
    expect(analyzeDeal({ ...base, purchasePrice: 260000 }).verdict.grade).toBe("pass");
    expect(analyzeDeal({ purchasePrice: 100000 }).verdict.grade).toBe("incomplete");
  });

  it("warns when key data is estimated or missing", () => {
    const a = analyzeDeal({ purchasePrice: 100000, comps: [{ address: "a", price: 200000, status: "listed" }] });
    expect(a.warnings.join(" ")).toMatch(/Square footage is missing/);
    expect(a.warnings.join(" ")).toMatch(/asking prices/);
    expect(a.warnings.join(" ")).toMatch(/Fewer than 3 comps/);
  });
});

describe("parseListingText", () => {
  it("extracts facts that are written in the text", () => {
    const p = parseListingText("Charming 3 bd / 2 ba bungalow, 1,450 sq ft, built in 1962. Listed at $189,900. HOA: $45. Annual taxes: $2,310");
    expect(p).toEqual({ beds: 3, baths: 2, sqft: 1450, yearBuilt: 1962, price: 189900, hoa: 45, taxes: 2310 });
  });
  it("handles k shorthand and leaves out what isn't there", () => {
    expect(parseListingText("Asking $215k, needs work")).toEqual({ price: 215000 });
    expect(parseListingText("Nice house")).toEqual({});
  });
});

describe("homeBuyerMath", () => {
  it("adds PMI under 20% down and totals the monthly payment", () => {
    const r = homeBuyerMath({ purchasePrice: 200000, downPaymentPct: 10, annualTaxes: 2400, annualInsurance: 1200, mortgageRatePct: 7, mortgageYears: 30 }, 10000, 240000);
    expect(r.downPayment).toBe(20000);
    expect(r.closingCosts).toBe(6000);
    expect(r.cashToClose).toBe(36000);
    expect(r.pmi).toBe(75);
    expect(r.principalAndInterest).toBe(Math.round(monthlyPayment(180000, 7, 30)));
    expect(r.monthlyTotal).toBe(r.principalAndInterest + 200 + 100 + 75);
    expect(r.equityAfterRepairs).toBe(30000);
  });
  it("drops PMI at 20% down", () => {
    expect(homeBuyerMath({ purchasePrice: 200000, downPaymentPct: 20 }, 0, null).pmi).toBe(0);
  });
});

describe("commercialMath", () => {
  it("computes NOI, cap rate and value at the market cap rate", () => {
    const r = commercialMath({ price: 800000, grossRentYear: 120000, vacancyPct: 10, expensesYear: 38000, marketCapRatePct: 8 });
    expect(r.collectedRent).toBe(108000);
    expect(r.noi).toBe(70000);
    expect(r.capRatePct).toBe(8.8);
    expect(r.valueAtMarketCap).toBe(875000);
    expect(r.maxOffer).toBe(875000);
    expect(r.debtServiceYear).toBe(Math.round(monthlyPayment(600000, 7.5, 25) * 12));
    expect(r.cashFlowYear).toBe(r.noi - r.debtServiceYear);
  });
  it("uses an expense percentage when expenses are blank and subtracts repairs from the max offer", () => {
    const r = commercialMath({ price: 500000, grossRentYear: 60000, vacancyPct: 0, expensePct: 40, repairs: 50000, marketCapRatePct: 7.2 });
    expect(r.noi).toBe(36000);
    expect(r.valueAtMarketCap).toBe(500000);
    expect(r.maxOffer).toBe(450000);
    expect(r.grade).toBe("pass");
  });
});
