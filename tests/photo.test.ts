import { describe, expect, it } from "vitest";
import { bearing, pickFacing } from "../netlify/functions/photo.mts";

describe("street photo picking", () => {
  it("measures compass bearing", () => {
    expect(Math.round(bearing(42, -83, 42.001, -83))).toBe(0);
    expect(Math.round(bearing(42, -83, 42, -82.999))).toBe(90);
  });
  it("picks the closest photo pointed at the house", () => {
    const house = { lat: 42.4, lon: -83.0 };
    const south = 42.4 - 20 / 111320; // 20 m south of the house
    const imgs = [
      { id: "away", thumb_1024_url: "a", compass_angle: 180, geometry: { coordinates: [-83.0, south] as [number, number] } },
      { id: "facing", thumb_1024_url: "f", compass_angle: 10, geometry: { coordinates: [-83.0, south] as [number, number] } },
      { id: "far", thumb_1024_url: "x", compass_angle: 0, geometry: { coordinates: [-83.0, 42.4 - 200 / 111320] as [number, number] } },
    ];
    expect(pickFacing(imgs, house.lat, house.lon)?.id).toBe("facing");
    expect(pickFacing([imgs[0], imgs[2]], house.lat, house.lon)).toBeNull();
  });
});
