import type { Feature, FeatureCollection } from "geojson";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";
import { loadRecentFires, type Fire } from "./fires";
import { center, distanceToPolygonKm, type LngLat } from "./geo";
import { compass, loadForecast, type DayForecast } from "./weather";

maplibregl.setWorkerUrl(workerUrl);

const STORAGE_KEY = "poseidon.area";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const drawButton = $<HTMLButtonElement>("draw");
const finishButton = $<HTMLButtonElement>("finish");
const radiusInput = $<HTMLInputElement>("radius");
const thresholdInput = $<HTMLInputElement>("threshold");

let area: LngLat[] = loadArea();
let drawing = false;
let fires: Fire[] = [];
let fireStatus: "loading" | "ready" | "error" = "loading";
let missingFiles = 0;
let forecast: DayForecast[] = [];
let forecastRequest: AbortController | undefined;

const terrainTiles = {
  type: "raster-dem" as const,
  tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  encoding: "terrarium" as const,
  tileSize: 256,
  maxzoom: 14,
  attribution: "Relevo: Mapzen / AWS Terrain Tiles",
};

const map = new maplibregl.Map({
  container: "map",
  center: [-47.9, -15.8],
  zoom: 4,
  maxPitch: 75,
  style: {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap",
      },
      terrain: terrainTiles,
      shade: terrainTiles,
    },
    layers: [
      { id: "osm", type: "raster", source: "osm" },
      { id: "shade", type: "hillshade", source: "shade", layout: { visibility: "none" } },
    ],
  },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));

function loadArea(): LngLat[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    const valid =
      Array.isArray(saved) &&
      saved.length >= 3 &&
      saved.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
    return valid ? (saved as LngLat[]) : [];
  } catch {
    return [];
  }
}

function areaData(): FeatureCollection {
  const features: Feature[] = area.map((coordinates) => ({
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates },
  }));
  if (area.length >= 2) {
    const closed = !drawing && area.length >= 3;
    features.push({
      type: "Feature",
      properties: {},
      geometry: closed
        ? { type: "Polygon", coordinates: [[...area, area[0]]] }
        : { type: "LineString", coordinates: area },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Redraws the map layers and the panel from the current state. */
function render() {
  const ready = !drawing && area.length >= 3;
  const radius = Number(radiusInput.value);
  const nearby = ready ? fires.filter((f) => distanceToPolygonKm(f.position, area) <= radius) : [];
  const shown = ready ? nearby : fires;

  (map.getSource("area") as maplibregl.GeoJSONSource | undefined)?.setData(areaData());
  (map.getSource("fires") as maplibregl.GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features: shown.map((f) => ({
      type: "Feature",
      properties: {
        label: `${f.city} (${f.state}) · ${f.satellite} · ${f.time.toLocaleString("pt-BR")}`,
      },
      geometry: { type: "Point", coordinates: f.position },
    })),
  });

  $("radius-value").textContent = String(radius);
  finishButton.disabled = !(drawing && area.length >= 3);
  $("area-info").textContent = drawing
    ? `${area.length} vértice(s). Marque ao menos 3 e clique em Concluir.`
    : ready
      ? "Área salva neste navegador."
      : "Clique em Desenhar e marque os vértices no mapa.";

  let text: string;
  if (fireStatus === "loading") text = "Carregando dados do INPE…";
  else if (fireStatus === "error") text = "Não foi possível carregar os dados do INPE.";
  else if (ready) {
    const inside = nearby.filter((f) => distanceToPolygonKm(f.position, area) === 0).length;
    text = `${inside} detecção(ões) dentro da área e ${nearby.length - inside} no entorno.`;
  } else text = `${fires.length.toLocaleString("pt-BR")} detecções no Brasil.`;
  if (missingFiles > 0) text += " Atenção: dados incompletos.";
  $("fires-info").textContent = text;

  renderForecast();
}

function renderForecast() {
  const box = $("weather");
  if (forecast.length === 0) return;
  const threshold = Number(thresholdInput.value);
  box.replaceChildren(
    ...forecast.map((day) => {
      const row = document.createElement("div");
      row.className = day.rainMm >= threshold ? "day alert" : "day";
      const [, month, date] = day.date.split("-");
      for (const value of [
        `${date}/${month}`,
        `${day.rainMm.toFixed(0)} mm`,
        `${day.windKmh.toFixed(0)} km/h de ${compass(day.windFromDegrees)}`,
      ]) {
        const cell = document.createElement("span");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }),
  );
}

async function updateForecast() {
  forecastRequest?.abort();
  forecast = [];
  const box = $("weather");
  if (drawing || area.length < 3) {
    box.textContent = "Desenhe uma área.";
    return;
  }
  const request = (forecastRequest = new AbortController());
  box.textContent = "Carregando…";
  try {
    forecast = await loadForecast(center(area), request.signal);
    renderForecast();
  } catch (error) {
    if (!request.signal.aborted) {
      console.error(error);
      box.textContent = "Não foi possível carregar a previsão.";
    }
  }
}

function fitArea() {
  const bounds = new maplibregl.LngLatBounds();
  area.forEach((p) => bounds.extend(p));
  map.fitBounds(bounds, { padding: 80, maxZoom: 12 });
}

drawButton.onclick = () => {
  drawing = true;
  area = [];
  map.getCanvas().style.cursor = "crosshair";
  render();
  void updateForecast();
};

finishButton.onclick = () => {
  drawing = false;
  map.getCanvas().style.cursor = "";
  localStorage.setItem(STORAGE_KEY, JSON.stringify(area));
  render();
  void updateForecast();
};

$<HTMLButtonElement>("clear").onclick = () => {
  drawing = false;
  area = [];
  localStorage.removeItem(STORAGE_KEY);
  map.getCanvas().style.cursor = "";
  render();
  void updateForecast();
};

radiusInput.oninput = render;
thresholdInput.oninput = renderForecast;

$<HTMLButtonElement>("toggle-3d").onclick = (event) => {
  const enable = !map.getTerrain();
  map.setTerrain(enable ? { source: "terrain", exaggeration: 1.5 } : null);
  map.setLayoutProperty("shade", "visibility", enable ? "visible" : "none");
  map.easeTo({ pitch: enable ? 65 : 0, bearing: enable ? -20 : 0 });
  (event.target as HTMLButtonElement).textContent = enable ? "Ver em 2D" : "Ver em 3D";
};

map.on("load", () => {
  map.addSource("area", { type: "geojson", data: areaData() });
  map.addSource("fires", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "area-fill",
    type: "fill",
    source: "area",
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "fill-color": "#1e90ff", "fill-opacity": 0.2 },
  });
  map.addLayer({
    id: "area-line",
    type: "line",
    source: "area",
    paint: { "line-color": "#0b5fb0", "line-width": 2 },
  });
  map.addLayer({
    id: "area-points",
    type: "circle",
    source: "area",
    filter: ["==", ["geometry-type"], "Point"],
    paint: { "circle-radius": 4, "circle-color": "#0b5fb0" },
  });
  map.addLayer({
    id: "fires",
    type: "circle",
    source: "fires",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2, 12, 7],
      "circle-color": "#ff4d1a",
      "circle-opacity": 0.85,
    },
  });

  map.on("click", (event) => {
    if (drawing) {
      area.push([event.lngLat.lng, event.lngLat.lat]);
      render();
      return;
    }
    const [hit] = map.queryRenderedFeatures(event.point, { layers: ["fires"] });
    if (hit) {
      new maplibregl.Popup().setLngLat(event.lngLat).setText(hit.properties.label).addTo(map);
    }
  });

  if (area.length >= 3) fitArea();
  render();
  void updateForecast();
});

loadRecentFires()
  .then((result) => {
    fires = result.fires;
    missingFiles = result.missing;
    fireStatus = "ready";
  })
  .catch((error) => {
    console.error(error);
    fireStatus = "error";
  })
  .finally(render);
