import type { LngLat } from "./geo";

export interface Fire {
  position: LngLat;
  time: Date;
  satellite: string;
  city: string;
  state: string;
}

const BASE = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/Brasil/";

export function parseCsv(text: string): Fire[] {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const columns = header.split(",").map((c) => c.trim());
  const index = (name: string) => {
    const i = columns.indexOf(name);
    if (i < 0) throw new Error(`Coluna ausente no CSV do INPE: ${name}`);
    return i;
  };
  const lat = index("lat");
  const lon = index("lon");
  const time = index("data_hora_gmt");
  const satellite = index("satelite");
  const city = index("municipio");
  const state = index("estado");

  const fires: Fire[] = [];
  for (const line of lines) {
    const cells = line.split(",").map((c) => c.trim());
    const position: LngLat = [Number.parseFloat(cells[lon]), Number.parseFloat(cells[lat])];
    const date = new Date(`${cells[time]?.replace(" ", "T")}Z`);
    if (!position.every(Number.isFinite) || Number.isNaN(date.getTime())) continue;
    fires.push({
      position,
      time: date,
      satellite: cells[satellite],
      city: cells[city],
      state: cells[state],
    });
  }
  return fires;
}

/** Names of the daily files (GMT dates) that cover the last 48 hours. */
export function dailyFiles(now: Date): string[] {
  return [0, 1, 2].map((daysAgo) => {
    const day = new Date(now.getTime() - daysAgo * 86_400_000);
    return `focos_diario_br_${day.toISOString().slice(0, 10).replaceAll("-", "")}.csv`;
  });
}

export async function loadRecentFires(now = new Date()) {
  const results = await Promise.allSettled(
    dailyFiles(now).map(async (file) => {
      const response = await fetch(BASE + file);
      if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
      return parseCsv(await response.text());
    }),
  );
  const loaded = results.filter((r) => r.status === "fulfilled");
  if (loaded.length === 0) throw new Error("Nenhum arquivo do INPE disponível");
  const since = now.getTime() - 48 * 3_600_000;
  return {
    fires: loaded.flatMap((r) => r.value).filter((f) => f.time.getTime() >= since),
    missing: results.length - loaded.length,
  };
}
