import { describe, expect, it } from "vitest";
import { addressFromListingUrl } from "../src/lib/listing-url";

describe("addressFromListingUrl", () => {
  it("reads Zillow links", () => {
    expect(addressFromListingUrl("https://www.zillow.com/homedetails/123-Main-St-Dayton-OH-45402/34983485_zpid/")).toBe("123 Main St, Dayton, OH 45402");
    expect(addressFromListingUrl("https://www.zillow.com/homedetails/45-N-Oak-Ave-APT-2-Los-Angeles-CA-90012/1234_zpid/?utm=x")).toBe("45 N Oak Ave Apt 2, Los Angeles, CA 90012");
  });
  it("reads Redfin links", () => {
    expect(addressFromListingUrl("https://www.redfin.com/OH/Dayton/123-Main-St-45402/home/12345678")).toBe("123 Main St, Dayton, OH 45402");
    expect(addressFromListingUrl("https://www.redfin.com/TX/San-Antonio/9-Elm-Dr-78201/home/1")).toBe("9 Elm Dr, San Antonio, TX 78201");
  });
  it("reads Realtor.com links", () => {
    expect(addressFromListingUrl("https://www.realtor.com/realestateandhomes-detail/123-Main-St_Dayton_OH_45402_M38492-12345")).toBe("123 Main St, Dayton, OH 45402");
  });
  it("reads Trulia links", () => {
    expect(addressFromListingUrl("https://www.trulia.com/home/123-main-st-dayton-oh-45402-12345678")).toBe("123 Main St, Dayton, OH 45402");
  });
  it("returns null when there's no address in the link", () => {
    expect(addressFromListingUrl("https://www.zillow.com/dayton-oh/")).toBeNull();
    expect(addressFromListingUrl("not a link")).toBeNull();
    expect(addressFromListingUrl("javascript:alert(1)")).toBeNull();
  });
});
