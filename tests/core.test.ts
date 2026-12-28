import { describe, expect, it } from "vitest";
import { dailyFiles, parseCsv } from "../src/fires";
import { center, distanceToPolygonKm, isInside, type LngLat } from "../src/geo";
import { compass } from "../src/weather";

const square: LngLat[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

describe("geo", () => {
  it("detects points inside and outside", () => {
    expect(isInside([0.5, 0.5], square)).toBe(true);
    expect(isInside([1.5, 0.5], square)).toBe(false);
  });
  it("measures distance to the nearest edge", () => {
    expect(distanceToPolygonKm([0.5, 0.5], square)).toBe(0);
    // one degree of latitude is about 111 km
    expect(distanceToPolygonKm([0.5, 2], square)).toBeCloseTo(111.2, 0);
  });
  it("averages the vertices", () => {
    expect(center(square)).toEqual([0.5, 0.5]);
  });
});

describe("fires", () => {
  it("parses INPE rows and skips invalid ones", () => {
    const csv = [
      "id,lat,lon,data_hora_gmt,satelite,municipio,estado",
      "a, -12.8638, -58.4689,2026-12-27 01:30:00,GOES-19,SAPEZAL,MATO GROSSO",
      "b,,,2026-12-27 00:00:00,GOES-19,X,Y",
    ].join("\n");
    const fires = parseCsv(csv);
    expect(fires).toHaveLength(1);
    expect(fires[0].position).toEqual([-58.4689, -12.8638]);
    expect(fires[0].time.toISOString()).toBe("2026-12-27T01:30:00.000Z");
  });
  it("lists the files across a year boundary", () => {
    expect(dailyFiles(new Date("2027-01-01T12:00:00Z"))).toEqual([
      "focos_diario_br_20270101.csv",
      "focos_diario_br_20261231.csv",
      "focos_diario_br_20261230.csv",
    ]);
  });
});

describe("weather", () => {
  it("converts degrees to compass points", () => {
    expect(compass(0)).toBe("N");
    expect(compass(90)).toBe("L");
    expect(compass(350)).toBe("N");
  });
});
