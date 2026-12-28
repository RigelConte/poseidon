import { describe, expect, it } from "vitest";
import { checkAlerts } from "../src/alerts";
import { dailyFiles, parseCsv, type Fire } from "../src/fires";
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

describe("alerts", () => {
  const now = new Date("2026-12-28T12:00:00Z");
  const fire = (minute: number): Fire => ({
    position: [-58, -12],
    time: new Date(now.getTime() - minute * 60_000),
    satellite: "GOES-19",
    city: "SAPEZAL",
    state: "MATO GROSSO",
  });
  const day = (date: string, rainMm: number) => ({ date, rainMm, windKmh: 10, windFromDegrees: 0 });
  const input = { scope: "a", fires: [fire(60)], days: null, thresholdMm: 50, now };

  it("announces only detections that appear after the first load", () => {
    const first = checkAlerts(null, input);
    expect(first.newFires).toHaveLength(0);
    const second = checkAlerts(first.state, { ...input, fires: [fire(60), fire(10)] });
    expect(second.newFires).toEqual([fire(10)]);
  });
  it("does not repeat detections after a failed or partial load", () => {
    const first = checkAlerts(null, input);
    const failed = checkAlerts(first.state, { ...input, fires: null });
    const empty = checkAlerts(failed.state, { ...input, fires: [] });
    expect(checkAlerts(empty.state, input).newFires).toHaveLength(0);
  });
  it("starts over when the area or radius changes", () => {
    const first = checkAlerts(null, input);
    expect(checkAlerts(first.state, { ...input, scope: "b", fires: [fire(5)] }).newFires).toHaveLength(0);
  });
  it("announces heavy rain once per date", () => {
    const days = [day("2026-12-28", 10), day("2026-12-29", 80)];
    const first = checkAlerts(null, { ...input, days });
    expect(first.rain.map((d) => d.date)).toEqual(["2026-12-29"]);
    expect(checkAlerts(first.state, { ...input, days }).rain).toHaveLength(0);
  });
});
