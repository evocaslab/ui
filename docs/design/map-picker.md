# Map base, point picker and address search

Decided 2026-12-14. What `@evocaslab/ui/map` and `UiAddressSearch` are built on and why.

## Choice: Leaflet 1.9, as an optional peer

- `leaflet` `^1.9.4` (BSD-2-Clause), with `@types/leaflet` for consumers who type-check, both optional peers. The library
  imports it only from the `./map` entry, so the core entry gains no map dependency (`tests/entryPoints.test.ts`).
- 1.9.4 (May 2023) is the latest stable release. The maintained work is on 2.0, which is a beta (beta.6, December 2026)
  with breaking changes; move when 2.0 is stable.
- It draws raster tiles from a URL template the app gives, which is the whole need; no runtime dependencies, about 40 KB
  gzipped.
- Accessibility: the map container and markers take the keyboard by default (arrows pan, `+` and `-` zoom, Shift makes a
  step three times longer). Leaflet does not tell the user which keys exist, so the components say it in visible text,
  name the map and announce a chosen point.

## Alternatives

| Library | Version checked | Why not |
| --- | --- | --- |
| MapLibre GL JS (BSD-3-Clause) | 6.22.0 | Vector tiles and WebGL: several times the weight, and a style document instead of a tile URL. The choice if an app needs vector maps. |
| OpenLayers `ol` (BSD-2-Clause) | 10.11.0 | A GIS toolkit (projections, many formats) far beyond a picker, much heavier. |
| Leaflet 2.0 | 2.0.0-beta.6 | Not stable yet. |
| An embedded provider map (iframe or SDK) | n/a | Fixes the provider, needs a key, and sends data off the app's control. |

## Rules

- No tile provider in the library: the app gives `tileUrl` and the `credit` its provider's terms ask for. Tests and the
  demo use inline `data:` tiles and fetch nothing.
- No geocoder either: `UiAddressSearch` calls the app's `search(query, signal)`. It lives in the core entry, as it needs
  no map. The app's geocoder terms (rate limits, autocomplete rules, credit) are the app's to meet; the component waits
  before it searches (`delay`, `minLength`) and has a `credit` slot.
- Dark mode: an app-given `darkTileUrl`, else a CSS filter on the tiles only.

## Sources

- <https://leafletjs.com/>
- <https://leafletjs.com/examples/accessibility/>
- <https://github.com/Leaflet/Leaflet/releases>
- <https://leafletjs.com/2025/05/18/leaflet-2.0.0-alpha.html>
- <https://www.geoapify.com/map-libraries-comparison-leaflet-vs-maplibre-gl-vs-openlayers-trends-and-statistics/>
- <https://blog.jawg.io/maplibre-gl-vs-leaflet-choosing-the-right-tool-for-your-interactive-map/>
- npm registry (`npm view <name> version time license`), 2026-12-14
