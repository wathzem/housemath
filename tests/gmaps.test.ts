import { describe, expect, it } from "vitest";
import { sign } from "../netlify/lib/gmaps";

describe("Google Maps URL signing", () => {
  it("matches Google's documented example", () => {
    const url = "https://maps.googleapis.com/maps/api/geocode/json?address=New+York&client=clientID";
    expect(sign(url, "vNIXE0xscrmjlyV-12Nj_BvUPaw=")).toBe(url + "&signature=chaRF2hTJKOScPr-RQCEhZbSzIE=");
  });
  it("leaves the URL alone without a secret", () => {
    expect(sign("https://x.test/a?b=1", "")).toBe("https://x.test/a?b=1");
  });
});
