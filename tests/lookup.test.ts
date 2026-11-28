import { describe, expect, it } from "vitest";
import { looksLikeAddress, mapLookup } from "../src/lib/lookup";

describe("mapLookup", () => {
  it("maps RentCast value and rent responses", () => {
    const r = mapLookup(
      {
        price: 241500.4, priceRangeLow: 210000, priceRangeHigh: 270000,
        subjectProperty: { formattedAddress: "1 Main St, Dayton, OH 45402", squareFootage: 1450, bedrooms: 3, bathrooms: 2, yearBuilt: 1962 },
        comparables: [
          { formattedAddress: "5 Oak St", price: 250000, squareFootage: 1500, bedrooms: 3, listedDate: "2026-09-01T00:00:00Z", distance: 0.234 },
          { formattedAddress: "", price: 1 },
          { formattedAddress: "9 Elm St", price: null },
        ],
      },
      { rent: 1650 },
    );
    expect(r).toMatchObject({ address: "1 Main St, Dayton, OH 45402", sqft: 1450, beds: 3, baths: 2, yearBuilt: 1962, value: 241500, valueLow: 210000, valueHigh: 270000, rent: 1650 });
    expect(r.comps).toEqual([{ address: "5 Oak St", price: 250000, sqft: 1500, beds: 3, date: "2026-09-01", distance: 0.23 }]);
  });
  it("copes with missing data and never invents values", () => {
    expect(mapLookup(null, { rent: "x" })).toEqual({ address: null, sqft: null, beds: null, baths: null, yearBuilt: null, value: null, valueLow: null, valueHigh: null, rent: null, comps: [] });
  });
});

describe("looksLikeAddress", () => {
  it("needs a number and a street name", () => {
    expect(looksLikeAddress("123 Main St, Dayton, OH")).toBe(true);
    expect(looksLikeAddress("Dayton")).toBe(false);
    expect(looksLikeAddress("12345678")).toBe(false);
  });
});
