# Poseidon

Poseidon is a web app for monitoring weather, flood and wildfire risk in your own area, aimed at small municipalities, farmers, cooperatives and environmental consultancies with limited budgets.

You draw a property or region on the map and follow what affects it: satellite heat spots and forecast rain and wind, on a 2D map or 3D terrain.

**Status:** early prototype (v0.1). Built with TypeScript, MapLibre GL, Vite, Vitest and open geospatial data.

## What works

- Draw an area of interest on the map (saved in the browser)
- Satellite heat spot detections from the last 48 hours (INPE), inside and around the area
- 3-day rain and wind forecast at the area's center, with a configurable rain alert
- 2D map and 3D terrain view
- Browser notifications for new heat spots near the area and for forecast heavy rain, checked every 10 minutes while the tab is open

## Run

Requires Node.js.

```bash
npm install
npm run dev     # development server
npm test        # unit tests
npm run build   # type check and production build
```

## Roadmap

Planned for 2027. Dates are targets, and new data sources still need to be checked for access and terms of use.

| Quarter | Focus | Features |
|---|---|---|
| Q1 | Foundation and monitoring | CI, multiple areas, heat spot history, accumulated rainfall, official alerts |
| Q2 | Water | Watershed delineation, water flow paths, river levels, flood-prone areas |
| Q3 | Fire | Fire risk index, spread simulation using wind, terrain and vegetation |
| Q4 | Platform | Server, accounts, notifications with the app closed, PDF reports, mobile use |

Simulations are estimates and need to be compared with real events before anyone relies on them.

## Data sources and limitations

- Heat spots: [INPE BDQueimadas](https://terrabrasilis.dpi.inpe.br/queimadas/portal/). Brazil only. Several satellites may detect the same fire, so detections are not a count of fires.
- Forecast: [Open-Meteo](https://open-meteo.com/). The free API is for non-commercial use.
- Base map: OpenStreetMap tiles, subject to their usage policy (not for heavy or commercial traffic).
- Terrain: AWS Terrain Tiles.

Poseidon is a decision-support prototype. It does not replace official warnings from civil defense or meteorological agencies.

## License

[MIT](LICENSE). The license covers the code only; data and map tiles keep their own terms.
