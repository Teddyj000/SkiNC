# SkiNC — North Carolina Snow Dashboard

**North Carolina snow forecasting and history, mountains to coast.** https://skincnow.com

## Winter redesign (v4)

All pages share the navigation, favorites, search, forecast components and responsive styles. The homepage opens on Beech Mountain for new visitors, then remembers the most recent location in local storage. Use `/?place=oak-island` to link to a specific place. `/#snow-map` opens the statewide comparison. Press / to find a location.

- The forecast includes calendar-day weather and rolling hourly modeled snow for 32 points. Daily tiles open details. Snow animation starts at 3 inches forecast anywhere in 72 hours and increases at 6 inches. Reduced motion settings take precedence.
- The snow map uses local terrain, state and county geometry, and clustered markers. The highest available estimate anchors each snowy group. Region and period controls also filter the adjacent list.
- `/mountains/` compares five resorts. Individual resort pages link to official reports and cameras, show dated operations where available and separate modeled, station and third-party seasonal information.
- `/trail-maps/?place=sugar` opens the Sugar Mountain run explorer. Trail layers and terrain are served locally, independent of Overpass and public tile servers.
- `/snowfall/` offers monthly, daily and hourly history, annual comparisons from 1940, seven independent NOAA stations and CSV downloads. The archive keeps complete totals and partial sums separate.

- `/api/snow-grid`: batched point forecasts and retrospective recent estimates, with hourly boundaries in UTC and display in Eastern time. Cache per completed hour; missing intervals remain null.
- `/api/snow-archive?kind=year&place=boone&year=1993`: ERA5 daily/monthly data. `kind=annual` requests annual summaries from 1940. `kind=hourly&date=1993-03-13` requests one date. Recent hourly data uses recent models, not reanalysis. `kind=season` uses the existing strict season-total helper. `kind=station&station=rdu-airport&year=1993` reads NOAA GHCN-Daily SNOW records, not hourly observations.
- The daily and annual archive may be rate-limited by the upstream provider, especially long queries. Public free-tier API is for non-commercial use; review the provider terms before monetization. Partial / unavailable data stays explicitly marked.
- Verify root and archive pages, their endpoints, original resort pages and trail maps after a Cloudflare deployment. This repository does not authenticate to Cloudflare.

## Deploy to Cloudflare Pages

This is a **static site** with **Cloudflare Pages Functions**; there is **no frontend compilation step**.

1. Connect `Teddyj000/SkiNC`, production branch `main`.
2. Framework preset: **None**. Build command: **leave blank**. Build output directory: **`.` (repository root)**. Root directory: `/`.
3. Make sure Pages Functions are enabled/supported on the Pages project and deployed from `/functions`. These endpoints are necessary for cached weather, history and NOAA observations. If a deploy is a static-only upload, `/api/...` will not work (forecast UI falls back to direct Open-Meteo, historical data does not).
4. Add custom domain `skincnow.com` in Cloudflare Pages only after the deployment preview works.
5. Verify `/`, `/snowfall/`, `/resorts/beech-mountain/`, `/api/forecast`, `/api/observations?station=beech`, `/api/history?place=beech`, `/api/trails?resort=beech`, `/api/resorts`.
6. Avoid publishing a branch with only README and `/snow-dashboard/index.html`: it **is not the full production website**.

**To preview static UI locally:** `python3 -m http.server 8080` and browse http://localhost:8080. Cloudflare Functions require a Pages runtime, e.g. `npx wrangler pages dev .` (Wrangler may need to be installed).

## Endpoints

| Endpoint | Provider | Cache | Meaning |
| --- | --- | --- | --- |
| `/api/forecast` | Open-Meteo Forecast API | 15 minutes shared | Forecast model, not observed snow |
| `/api/snow-totals` | Open-Meteo historical and recent hourly models | 15 minutes shared | Past 24h/72h/168h and Oct–Apr season estimates; not measured snow, missing hours return null |
| `/api/history?place=beech` | Open-Meteo Historical Weather API | 12 hours shared | Retrospective model/reanalysis, **not measurements** |
| `/api/observations?station=beech` | NOAA NCEI GHCN-Daily (.dly) | 12 hours shared | Observations at the specific station, **not a ski resort** |
| `/api/resorts` | NCSAA snow-reports page | 15 minutes shared | Freshness-checked operating status when parseable |
| `/api/listings` | SkiSoutheast snow-report page | 30 minutes shared | Unverified third-party season snowfall listing, separately labeled |
| `/api/trails?resort=beech` | OSM Overpass (legacy API only) | 24 hours shared | Community-mapped piste and aerialway geometry, not trail status |

**Data-integrity rules**: Never conflate observed station snow, retrospective modeled snowfall, forecast accumulation, resort-reported natural snow or artificial snowmaking. Missing observation days do not count as zero. Reports older than 48h must not be treated as current. On a data-provider failure, show explicit unavailability, not placeholders represented as real numbers.

## Known limitations (visible to users)

- Official *season-to-date resort-reported natural snowfall* is not reliably machine-readable across all resorts. If a SkiSoutheast season listing is retrievable, it is shown as a **third-party aggregator listing**, not a verified resort or NOAA measurement. Otherwise the field shows a dash.
- OpenStreetMap coverage of the resorts is not guaranteed to be complete; use official trail maps to navigate.
- NC mountains have highly variable weather, especially with elevation. Summit-point model estimates are not actual trail observations.
- NOAA station data can have missing/quality-flagged values and its publication may lag.
- No browser access to Cloudflare account is included; a green GitHub commit alone does not prove `skincnow.com` is updated.

## Test

`npm test` (uses Node's built-in test runner; no dependencies).

## Licensing/attribution

The winter panorama is generated artwork. Weather data comes from Open-Meteo, NOAA/NCEI, NCSAA and SkiSoutheast. The data sources page describes the different products. Leaflet is bundled under its BSD license. DM Sans and Manrope are bundled under the SIL Open Font License. See the license files beside the assets.

The state and county outlines use the Census Bureau’s cartographic boundaries from us-atlas v3. Shaded relief and 25-meter contour lines were derived from AWS Terrain Tiles (Terrarium encoding). The terrain layers use Web Mercator and the bounds in `assets/trails/bounds.json`.

The five resort JSON extracts in `assets/trails/` are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source data from [OpenSkiData](https://openskidata.org/) / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who’s On First, © Mapterhorn. The December 13, 2026 extracts include mapped operating run and lift line features, grouped by ski area, in [latitude, longitude] order. They describe physical infrastructure. Check official resort maps for closures and current trail ratings.
