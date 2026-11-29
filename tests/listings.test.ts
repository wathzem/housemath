import { describe, expect, it } from "vitest";
import { isZip, mapListings, medianPricePerSqft } from "../src/lib/listings";

describe("mapListings", () => {
  it("keeps active listings and drops rows missing an address or price", () => {
    const r = mapListings([
      { id: "a1", formattedAddress: "1 Main St, Dayton, OH 45402", city: "Dayton", price: 120000.4, bedrooms: 3, bathrooms: 1.5, squareFootage: 1300, yearBuilt: 1955, propertyType: "Single Family", listingType: "Foreclosure", status: "Active", daysOnMarket: 12, listedDate: "2026-11-16T00:00:00.000Z", history: { "2026-11-16": { event: "Sale Listing", price: 135000 }, "2026-11-20": { price: 120000 } } },
      { id: "a2", formattedAddress: "2 Main St", price: 0 },
      { id: "a3", price: 90000 },
      { id: "a4", formattedAddress: "4 Main St", price: 90000, status: "Inactive" },
      { formattedAddress: "5 Main St", price: 99000, daysOnMarket: "x" },
    ]);
    expect(r).toEqual([
      { id: "a1", address: "1 Main St, Dayton, OH 45402", city: "Dayton", price: 120000, beds: 3, baths: 1.5, sqft: 1300, yearBuilt: 1955, type: "Single Family", sale: "Foreclosure", daysOnMarket: 12, listedDate: "2026-11-16", priceCut: 15000, lat: null, lon: null },
      { id: "5 Main St", address: "5 Main St", city: null, price: 99000, beds: null, baths: null, sqft: null, yearBuilt: null, type: null, sale: null, daysOnMarket: null, listedDate: null, priceCut: null, lat: null, lon: null },
    ]);
  });
  it("returns nothing for junk", () => {
    expect(mapListings(null)).toEqual([]);
    expect(mapListings({ message: "error" })).toEqual([]);
  });
});

describe("medianPricePerSqft", () => {
  const l = (price: number, sqft: number | null, type = "Single Family") => ({ id: String(price), address: "x", city: null, price, beds: null, baths: null, sqft, yearBuilt: null, type, sale: null, daysOnMarket: null, listedDate: null, priceCut: null, lat: null, lon: null });
  it("uses the middle value and skips land and unknown sizes", () => {
    expect(medianPricePerSqft([l(100000, 1000), l(200000, 1000), l(300000, 1000), l(50000, null), l(900000, 1000, "Land")])).toBe(200);
    expect(medianPricePerSqft([l(100000, 1000), l(200000, 1000), l(300000, 1000), l(400000, 1000)])).toBe(250);
  });
  it("needs at least 3 homes", () => {
    expect(medianPricePerSqft([l(100000, 1000), l(200000, 1000)])).toBeNull();
  });
});

it("isZip", () => {
  expect(isZip("45402")).toBe(true);
  expect(isZip("4540")).toBe(false);
  expect(isZip("45402-1234")).toBe(false);
});
