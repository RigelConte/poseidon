# Poseidon

Weather, flood and wildfire risk monitoring for your own area, with 2D maps and 3D terrain.

**Status:** early prototype (v0.1).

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

- Notifications with the app closed (needs a server)
- Watershed delineation and water flow paths
- Fire spread simulation on 3D terrain
- Historical reports
- Accounts and multiple areas

## Data sources and limitations

- Heat spots: [INPE BDQueimadas](https://terrabrasilis.dpi.inpe.br/queimadas/portal/). Brazil only. Several satellites may detect the same fire, so detections are not a count of fires.
- Forecast: [Open-Meteo](https://open-meteo.com/). The free API is for non-commercial use.
- Base map: OpenStreetMap tiles, subject to their usage policy (not for heavy or commercial traffic).
- Terrain: AWS Terrain Tiles.

Poseidon is a decision-support prototype. It does not replace official warnings from civil defense or meteorological agencies.
